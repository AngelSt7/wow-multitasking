import type { UserPreferences } from "../../interfaces";
import { ProntoUiService } from "../../services/pronto-ui.service";
import type { TecnicoResumen } from "../../types/wow";

const MULTITASKING_KEY = 'multitasking';

export const runSearchScript = () => {  

  const nativeSearchButton = document.querySelector(
    'button.mat-fab.bg-primary-800, button[mat-fab].mat-accent'
  ) as HTMLButtonElement;

  if (nativeSearchButton) {
    nativeSearchButton.click();
  } else {
    const altButton = document.querySelector('ic-icon[ng-reflect-icon*="object"]')?.closest('button');
    if (altButton) {
      (altButton as HTMLButtonElement).click();
    }
  }

  if (typeof chrome !== 'undefined' && chrome.storage?.local) {
    chrome.storage.local.get([MULTITASKING_KEY, 'userPrefs'], (result) => {
      const userRaw: UserPreferences = result['userPrefs'] as UserPreferences;

      const isAutoSearchActive = userRaw?.autoSearchPronto === true

      if (isAutoSearchActive) {
        ProntoUiService.updateProntoAlerts();
      }
    });
  }
};

(function initSGCAutoSearch() {
  if (!window.location.href.includes("instalaciones-v2/lista")) return;

  // 1. Usamos una función que no espere a timeouts si el elemento ya existe
  function fastSearch(codigo: string) {
    const input = document.querySelector<HTMLInputElement>('input[formcontrolname="search_input"]');

    if (!input) {
      // Si no está el input, usamos RequestAnimationFrame para chequear en el próximo frame
      // Es mucho más rápido que setTimeout(500)
      requestAnimationFrame(() => fastSearch(codigo));
      return;
    }


    // Inyección inmediata
    input.value = codigo;

    // Disparamos eventos en cadena sin esperar
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
    input.dispatchEvent(new Event('blur', { bubbles: true })); // A veces Angular valida al perder foco

    // Intentamos el click YA, sin setTimeout largo
    // Usamos un microtask (queueMicrotask) para dejar que Angular procese el binding
    queueMicrotask(() => {
      const searchIcon = input.closest('div')?.querySelector<HTMLElement>('ic-icon') ||
        input.parentElement?.querySelector<HTMLElement>('ic-icon');

      if (searchIcon) {
        searchIcon.click();
      } else {
        const form = input.closest('form');
        if (form) form.dispatchEvent(new Event('submit', { bubbles: true }));
      }

      // Estética en segundo plano
      input.style.backgroundColor = "#e0e7ff";
      setTimeout(() => input.style.backgroundColor = "", 500);
    });
  }

  // Leemos el storage inmediatamente
  chrome.storage.local.get(['pending_sgc_search'], (result) => {
    const codigo = result.pending_sgc_search;
    if (codigo) {
      chrome.storage.local.remove('pending_sgc_search');
      fastSearch(codigo as string);
    }
  });
})();


(function initWowPopover(): void {
  'use strict';

  if ((window as any).__wowPopoverV6) return;
  (window as any).__wowPopoverV6 = true;

  // Si prefieres, impórtalo de '../components/SpeedDeal/types'
  type PopoverVariant = 'purple' | 'type' | 'blue' | 'gold' | 'glass' | 'glassLight';

  interface SlotData {
    hora: string;
    contrata: string;
    tecnico: string;
    tipo: string;
    isBlocked: boolean;
    isEmpty: boolean;
    codigo: string | null;
    estado: string | null;
    ciudadFull: string | null;
    esAG: boolean;
    esCa: boolean;
    ts: string | null;
      avatarText: string | null;
  avatarBg: string | null;
  avatarFg: string | null;
    tipoServicio: string | null;
  }

interface Theme {
  bg: string;
  border: string;
  html: string;
  glass?: boolean;   // activa backdrop-filter
  shadow?: string;   // sombra propia; si no, usa la por defecto
}

  type StorageData = Record<string, unknown>;
  type StorageChanges = Record<string, chrome.storage.StorageChange>;

  const MT_KEY = 'multitasking';
  const TOGGLE_KEY = 'wow_mostrar_popover';
  const VARIANTS: PopoverVariant[] = ['purple', 'type', 'blue', 'gold', 'glass', 'glassLight'];


  const SLOTS: Record<number, string> = {
    1: '06:30 - 08:00',
    2: '08:00 - 10:00',
    3: '10:00 - 12:00',
    4: '12:00 - 14:00',
    5: '14:00 - 16:00',
    6: '16:00 - 18:00',
  };

  const ESTADO_COLORS: Record<string, string> = {
    Completado: 'background:#dcfce7;color:#15803d',
    Reportado: 'background:#fef3c7;color:#92400e',
  };

  // ── Grupos de tipificación (mismos que las reglas de garantía) ────────────
  type Grupo = 'soporte' | 'instalacion' | 'mudanza' | 'nunca' | 'otro';

  const G_SOPORTE = new Set([
    'retenciones',
    'retenciones soporte tecnico especializado',
    'soporte tecnico con costo',
    'soporte tecnico sin costo',
  ]);
  const G_MUDANZA = new Set(['mudanza con costo', 'mudanza sin costo']);
  const G_INSTALACION = new Set([
    'mudanza externa con costo',
    'mudanza externa sin costo',
    'instalacion de servicio',
    'instalacion de repetidor',
    'instalacion de repetidor por posicionamiento',
    'instalacion de telefono',
    'cambio de telefono',
  ]);
  const G_NUNCA = new Set([
    'noc infraestructura',
    'control de calidad',
    'preventivo',
    'recableado acometida drop',
    'reordenamiento acometida drop',
  ]);

  const GRUPO_COLORS: Record<Grupo, { strip: string; pillBg: string; pillFg: string }> = {
    soporte: { strip: '#34D399', pillBg: '#064E3B', pillFg: '#A7F3D0' },
    instalacion: { strip: '#60A5FA', pillBg: '#1E3A8A', pillFg: '#BFDBFE' },
    mudanza: { strip: '#FBBF24', pillBg: '#78350F', pillFg: '#FDE68A' },
    nunca: { strip: '#9CA3AF', pillBg: '#374151', pillFg: '#E5E7EB' },
    otro: { strip: '#A78BFA', pillBg: '#4C1D95', pillFg: '#DDD6FE' },
  };

  // ── Utilidades ────────────────────────────────────────────────────────────
  const esc = (s: string): string =>
    s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  const norm = (s: string): string =>
    s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/_/g, ' ').replace(/\s+/g, ' ').trim();

  function grupoDe(tipoServicio: string | null): Grupo {
    if (!tipoServicio) return 'otro';
    const k = norm(tipoServicio);
    if (G_NUNCA.has(k)) return 'nunca';
    if (G_SOPORTE.has(k)) return 'soporte';
    if (G_MUDANZA.has(k)) return 'mudanza';
    if (G_INSTALACION.has(k)) return 'instalacion';
    return 'otro';
  }

  /** "ANCASH - SANTA - NUEVO CHIMBOTE" → "Ancash · Santa · Nuevo Chimbote" */
  function prettyCity(s: string): string {
    return s
      .split(' - ')
      .map((p) => p.trim().toLowerCase().replace(/(^|\s)\S/g, (c) => c.toUpperCase()))
      .join(' · ');
  }

  /** Nombre + primer apellido: "Carlos Enrique Baigorria Robles" → "CB" */
  function initials(name: string): string {
    const w = name.split(/\s+/).filter(Boolean);
    if (w.length === 0) return '?';
    if (w.length >= 3) return (w[0][0] + w[w.length - 2][0]).toUpperCase();
    return (w[0][0] + (w[1]?.[0] ?? '')).toUpperCase();
  }

  const svg = (inner: string, color: string, size = 13, sw = 2.25): string =>
    `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0">${inner}</svg>`;

  const ICON = {
    clock: (c: string, s = 13) => svg('<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>', c, s),
    pin: (c: string, s = 13) => svg('<path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/>', c, s),
    copy: (c: string, s = 12) =>
      svg('<rect x="9" y="9" width="13" height="13" rx="2" ry="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>', c, s),
  };

  // ── Extracción ────────────────────────────────────────────────────────────
  function extractTipoServicio(vex: HTMLElement): string | null {
    const primary = vex.querySelector<HTMLElement>('.border-2 > div:first-child > div:first-child');
    const t1 = primary?.textContent?.trim();
    if (t1 && !/^\d{11}$/.test(t1)) return t1;

    const codeRow = vex.querySelector<HTMLElement>('[data-rule-service-code-quick-actions], .font-semibold');
    const t2 = (codeRow?.previousElementSibling as HTMLElement | null)?.textContent?.trim();
    return t2 || null;
  }

  function extractAvatar(infoCol: HTMLElement | undefined): { text: string | null; bg: string | null; fg: string | null } {
  const none = { text: null, bg: null, fg: null };
  if (!infoCol) return none;

  const leaf = Array.from(infoCol.querySelectorAll<HTMLElement>('*')).find(
    (n) => n.children.length === 0 && /^[A-ZÁÉÍÓÚÑ]{1,3}$/.test(n.textContent?.trim() ?? '')
  );
  if (!leaf) return none;

  const circle = leaf.closest<HTMLElement>('[class*="rounded-full"]') ?? leaf.parentElement ?? leaf;
  const isClear = (c: string) => !c || c === 'transparent' || c === 'rgba(0, 0, 0, 0)';
  const csBg = getComputedStyle(circle).backgroundColor;
  const csFg = getComputedStyle(leaf).color;

  return {
    text: leaf.textContent!.trim(),
    bg: isClear(csBg) ? null : csBg,
    fg: isClear(csFg) ? null : csFg,
  };
}

  function findVex(el: HTMLElement): HTMLElement | null {
    let cur: HTMLElement | null = el;
    for (let i = 0; i < 25; i++) {
      if (!cur) return null;
      if (cur.tagName?.toLowerCase() === 'vex-calendario-slot') return cur;
      cur = cur.parentElement;
    }
    return null;
  }

  function extract(vex: HTMLElement): SlotData | null {
    const parent = vex.parentElement;
    if (!parent) return null;

    const row: HTMLElement | null = parent.className?.includes('col-span-2') ? parent.parentElement : parent;
    if (!row) return null;

    const kids = Array.from(row.children) as HTMLElement[];
    let col = kids.indexOf(vex);
    if (col === -1) {
      const cp2 = vex.parentElement;
      if (cp2) col = kids.indexOf(cp2);
    }
    const hora = SLOTS[col] ?? (col >= 7 ? 'Adicional' : '—');

    const infoCol = kids[0] as HTMLElement | undefined;
    const av = extractAvatar(infoCol);
    const contrata = infoCol?.querySelector('.uppercase.font-medium')?.textContent?.trim() ?? 'N/A';

    let tecnico = 'Sin asignar';
    let tipo = '';

    if (infoCol) {
      const ngDiv = infoCol.querySelector<HTMLElement>('[class*="ng-tns"]');
      if (ngDiv) {
        const clone = ngDiv.cloneNode(true) as HTMLElement;
        clone.querySelectorAll('span').forEach((s) => s.remove());
        tecnico = clone.textContent?.replace(/\s+/g, ' ').trim() || tecnico;
      }
      infoCol.querySelectorAll<HTMLElement>('.text-xs').forEach((d) => {
        const t = d.textContent?.trim() ?? '';
        if (t.startsWith('(') && t.endsWith(')')) tipo = t;
      });
    }

    const isBlocked = !!vex.querySelector('.bg-gray-300');
    const isEmpty = !!vex.querySelector('.border-dashed');

const base = {
  hora, contrata, tecnico, tipo,
  codigo: null, estado: null, ciudadFull: null,
  esAG: false, esCa: false, ts: null, tipoServicio: null,
  avatarText: av.text, avatarBg: av.bg, avatarFg: av.fg,
};
    if (isBlocked) return { ...base, isBlocked: true, isEmpty: false };
    if (isEmpty) return { ...base, isBlocked: false, isEmpty: true };

    // Código: por atributo del multitasking, o por la fila del código (11 dígitos)
    const codigoEl = vex.querySelector<HTMLElement>('[data-multitasking-ready="true"] span');
    const codigo =
      codigoEl?.textContent?.trim() ||
      vex.querySelector<HTMLElement>('.font-semibold')?.textContent?.match(/\d{11}/)?.[0] ||
      null;

    const parts: string[] = [];
    const repEl = vex.querySelector<HTMLElement>('.reportado');
    const estEl = vex.querySelector<HTMLElement>('.estado');
    if (repEl) parts.push(repEl.textContent?.trim() ?? '');
    if (estEl) parts.push(estEl.textContent?.trim() ?? '');
    const estado = parts.filter(Boolean).join(' · ') || null;

    let ciudadFull: string | null = null;
    let ts: string | null = null;

    vex.querySelectorAll<HTMLElement>('[ng-reflect-message]').forEach((tip) => {
      const msg = tip.getAttribute('ng-reflect-message') ?? '';
      if (/\d{2}\/\d{2}\/\d{4}/.test(msg)) ts = `${tip.textContent?.trim()} · ${msg}`;
      else if (msg.includes(' - ')) ciudadFull = msg.trim();
    });

    const textTag = vex.querySelector('.absolute.top-0.right-0')?.textContent?.trim() || null;

    return {
  hora, contrata, tecnico, tipo,
  isBlocked: false, isEmpty: false,
  codigo, estado, ciudadFull,
  esAG: textTag === 'A',
  esCa: textTag === 'C',
  ts,
  tipoServicio: extractTipoServicio(vex),
  avatarText: av.text, avatarBg: av.bg, avatarFg: av.fg,
    };
  }

  // ── Piezas de render compartidas ──────────────────────────────────────────

  function badgesHtml(estado: string | null, outlineColor?: string): string {
    if (!estado) return '';
    return estado
      .split(' · ')
      .map((p) => {
        const style = outlineColor
          ? `border:1px solid ${outlineColor};color:${outlineColor};background:transparent`
          : (ESTADO_COLORS[p] ?? 'background:#e0e7ff;color:#3730a3');
        return `<span style="font-size:10px;padding:1px 8px;border-radius:999px;font-weight:600;${style}">${esc(p)}</span>`;
      })
      .join(' ');
  }

  const rol = (d: SlotData): string => d.tipo.replace(/^\(|\)$/g, '').trim();
  const subline = (d: SlotData): string => [rol(d), d.contrata !== 'N/A' ? d.contrata : ''].filter(Boolean).join(' · ');

  function codeRow(d: SlotData, iconColor: string, badges: string): string {
    if (!d.codigo) return '';
    return `<div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-top:10px">
      ${ICON.copy(iconColor)}
      <span style="font-family:ui-monospace,monospace;font-size:12px;font-weight:600">${esc(d.codigo)}</span>
      ${badges}
    </div>`;
  }

  function cityRow(d: SlotData, iconColor: string, color: string): string {
    if (!d.ciudadFull) return '';
    return `<div style="display:flex;align-items:flex-start;gap:6px;margin-top:10px;font-size:12px;color:${color}">
      <span style="margin-top:2px;display:flex">${ICON.pin(iconColor)}</span>
      <span>${esc(prettyCity(d.ciudadFull))}</span>
    </div>`;
  }

  function tsRow(d: SlotData, color: string, borderColor: string): string {
    if (!d.ts) return '';
    return `<div style="margin-top:10px;padding-top:8px;border-top:1px solid ${borderColor};font-size:11px;color:${color}">${esc(d.ts)}</div>`;
  }

function renderIdle(d: SlotData): Theme {
  const bg = d.isBlocked ? '#1e293b' : '#334155';
  const accent = d.isBlocked ? '#475569' : '#64748b';
  return {
    bg,
    border: 'none',
    html: `
<div style="background:${accent};padding:8px 14px;display:flex;align-items:center;gap:6px;color:#fff">
  ${ICON.clock('#fff')}<span style="font-weight:600;font-size:13px">${esc(d.hora)}</span>
</div>
<div style="padding:12px 14px;color:#fff;display:flex;align-items:center;gap:10px">
  ${avatar(d, '#64748b', '#fff', 34)}
  <div style="min-width:0">
    <div style="font-size:10px;opacity:.6;text-transform:uppercase;letter-spacing:.06em">${esc(d.contrata)}</div>
    <div style="font-weight:600;font-size:14px;line-height:1.25">${esc(d.tecnico)}</div>
    <div style="opacity:.6;font-size:12px;margin-top:2px">${d.isBlocked ? 'Este horario está bloqueado' : 'Clic para asignar una visita'}</div>
  </div>
</div>`,
  };
}

// ── Variante 1 · Morado ───────────────────────────────────────────────────
function renderPurple(d: SlotData): Theme {
  const soft = 'rgba(255,255,255,.6)';
  return {
    bg: '#3a0766',
    border: 'none',
    html: `
<div style="background:#7b3aec;padding:10px 14px;color:#fff">
  <div style="display:flex;align-items:center;gap:8px">
    ${ICON.clock('#fff', 15)}
    <span style="font-size:15px;font-weight:700;flex:1">${esc(d.hora)}</span>
    ${tagsHtml(d, { bg: '#f59e0b', fg: '#451a03', radius: '4px', weight: 800, upper: true })}
  </div>
</div>
<div style="padding:12px 14px;color:#fff">
  <div style="display:flex;align-items:center;gap:10px">
    ${avatar(d, '#a78bfa', '#2e1065', 40)}
    <div style="min-width:0">
      <div style="opacity:.5;font-size:10px;text-transform:uppercase;letter-spacing:.8px">${esc(d.contrata)}</div>
      <div style="font-weight:700;font-size:15px;line-height:1.25">${esc(d.tecnico)}</div>
      ${d.tipo ? `<div style="opacity:.6;font-size:12px;font-style:italic">${esc(d.tipo)}</div>` : ''}
    </div>
  </div>
  <div style="height:1px;background:rgba(255,255,255,.12);margin:10px 0 2px"></div>
  ${codeRow(d, soft, badgesHtml(d.estado))}
  ${cityRow(d, soft, 'rgba(255,255,255,.85)')}
  ${tsRow(d, 'rgba(255,255,255,.4)', 'rgba(255,255,255,.12)')}
</div>`,
  };
}

// ── Variante 2 · Oscuro neutro, color por tipo ────────────────────────────
function renderType(d: SlotData): Theme {
  const c = GRUPO_COLORS[grupoDe(d.tipoServicio)];
  return {
    bg: '#1F2937',
    border: 'none',
    html: `
<div style="height:4px;background:${c.strip}"></div>
<div style="padding:12px 14px;color:#F3F4F6">
  <div style="display:flex;align-items:center;justify-content:space-between;gap:8px">
    <span style="font-size:13px;font-weight:600;color:#E5E7EB;display:flex;align-items:center;gap:5px;white-space:nowrap">${ICON.clock('#9CA3AF', 13)}${esc(d.hora)}</span>
    ${tagsHtml(d, { bg: c.pillBg, fg: c.pillFg })}
  </div>
  <div style="margin-top:10px">
  </div>
  <div style="display:flex;align-items:center;gap:10px;margin-top:12px">
    ${avatar(d, c.pillBg, c.pillFg, 38)}
    <div style="min-width:0">
      <div style="font-size:15px;font-weight:600;line-height:1.25">${esc(d.tecnico)}</div>
      <div style="font-size:12px;color:#9CA3AF">${esc(subline(d))}</div>
    </div>
  </div>
  ${codeRow(d, '#9CA3AF', badgesHtml(d.estado))}
  ${cityRow(d, c.strip, '#E5E7EB')}
  ${tsRow(d, '#6B7280', '#374151')}
</div>`,
  };
}

// ── Variante 3 · Azul, horario destacado ──────────────────────────────────
function renderBlue(d: SlotData): Theme {
  return {
    bg: '#0F2A4A',
    border: 'none',
    html: `
<div style="padding:12px 14px;border-bottom:1px solid #1E4E8C;display:flex;align-items:flex-start;justify-content:space-between;gap:8px;color:#EFF6FF">
  <div>
    <div style="font-size:20px;font-weight:600;line-height:1.2;margin-top:2px">${esc(d.hora)}</div>
  </div>
  ${tagsHtml(d)}
</div>
<div style="padding:12px 14px;color:#EFF6FF">
  <div style="display:flex;align-items:center;gap:10px">
    ${avatar(d, '#1E4E8C', '#DBEAFE', 38)}
    <div style="min-width:0">
      <div style="font-size:14px;font-weight:600;line-height:1.25">${esc(d.tecnico)}</div>
      <div style="font-size:12px;color:#93C5FD">${esc(subline(d))}</div>
    </div>
  </div>
  ${codeRow(d, '#93C5FD', badgesHtml(d.estado))}
  ${cityRow(d, '#93C5FD', '#DBEAFE')}
  ${tsRow(d, '#60A5FA', '#1E4E8C')}
</div>`,
  };
}

// ── Variante 4 · Negro y dorado ───────────────────────────────────────────
function renderGold(d: SlotData): Theme {
  const GOLD = '#D4AF37';
  return {
    bg: '#121212',
    border: '1px solid #3A3226',
    html: `
<div style="padding:14px 16px;color:#EDE6D6">
  <div style="display:flex;align-items:center;justify-content:space-between;gap:8px">
    <span style="font-size:13px;color:${GOLD};display:flex;align-items:center;gap:6px;font-weight:600">${ICON.clock(GOLD)}${esc(d.hora)}</span>
    ${tagsHtml(d, { bg: GOLD, outline: true })}
  </div>
  <div style="height:1px;background:#2A2A2A;margin:12px 0"></div>
  <div style="display:flex;align-items:center;gap:10px">
    ${avatar(d, '#1E1A12', GOLD, 40, false, `border:1px solid ${GOLD};box-sizing:border-box;`)}
    <div style="min-width:0">
      <div style="font-size:16px;font-weight:600;line-height:1.25;color:#F5EFE0">${esc(d.tecnico)}</div>
      <div style="font-size:12px;color:#A39E90">${esc(subline(d))}</div>
    </div>
  </div>
  ${codeRow(d, GOLD, badgesHtml(d.estado, GOLD))}
  ${cityRow(d, GOLD, '#D9D2C0')}
  ${tsRow(d, '#7D7869', '#2A2A2A')}
</div>`,
  };
}

// ── Variante 5 · Liquid glass oscuro ──────────────────────────────────────
function renderGlass(d: SlotData): Theme {
  const soft = 'rgba(255,255,255,.7)';
  return {
    bg: 'rgba(24,20,40,.45)',
    border: '1px solid rgba(255,255,255,.28)',
    glass: true,
    shadow:
      'inset 0 1px 0 rgba(255,255,255,.45), inset 0 -1px 0 rgba(255,255,255,.08), 0 14px 34px rgba(30,20,60,.28)',
    html: `
<div style="padding:14px 16px;color:#fff">
  <div style="display:flex;align-items:center;justify-content:space-between;gap:8px">
    <span style="font-size:14px;font-weight:600;display:flex;align-items:center;gap:6px">${ICON.clock('#fff', 14)}${esc(d.hora)}</span>
    ${tagsHtml(d, { bg: 'rgba(255,255,255,.45)', fg: '#fff', outline: true })}
  </div>
  <div style="display:flex;align-items:center;gap:10px;margin-top:8px">
    ${avatar(d, 'rgba(255,255,255,.22)', '#fff', 40, false, 'border:1px solid rgba(255,255,255,.5);box-shadow:inset 0 1px 0 rgba(255,255,255,.5);box-sizing:border-box;')}
    <div style="min-width:0">
      <div style="font-size:15px;font-weight:600;line-height:1.25">${esc(d.tecnico)}</div>
      <div style="font-size:12px;color:${soft}">${esc(subline(d))}</div>
    </div>
  </div>
  ${codeRow(d, soft, badgesHtml(d.estado, 'rgba(255,255,255,.7)'))}
  ${cityRow(d, soft, 'rgba(255,255,255,.9)')}
  ${tsRow(d, 'rgba(255,255,255,.6)', 'rgba(255,255,255,.2)')}
</div>`,
  };
}

// ── Variante 6 · Liquid glass claro ───────────────────────────────────────
function renderGlassLight(d: SlotData): Theme {
  const soft = '#57534e';
  return {
    bg: 'rgba(255,255,255,.5)',
    border: '1px solid rgba(255,255,255,.7)',
    glass: true,
    shadow: 'inset 0 1px 0 rgba(255,255,255,.9), 0 14px 34px rgba(60,40,20,.18)',
    html: `
<div style="padding:14px 16px;color:#1c1917">
  <div style="display:flex;align-items:center;justify-content:space-between;gap:8px">
    <span style="font-size:14px;font-weight:600;display:flex;align-items:center;gap:6px">${ICON.clock('#1c1917', 14)}${esc(d.hora)}</span>
    ${tagsHtml(d, { bg: 'rgba(245,158,11,.4)', fg: '#78350f' })}
  </div>
  <div style="display:flex;align-items:center;gap:10px;margin-top:8px">
    ${avatar(d, 'rgba(255,255,255,.65)', '#44403c', 40, false, 'border:1px solid rgba(255,255,255,.95);box-shadow:inset 0 1px 0 #fff,0 1px 3px rgba(0,0,0,.08);box-sizing:border-box;')}
    <div style="min-width:0">
      <div style="font-size:15px;font-weight:600;line-height:1.25">${esc(d.tecnico)}</div>
      <div style="font-size:12px;color:${soft}">${esc(subline(d))}</div>
    </div>
  </div>
  ${codeRow(d, soft, badgesHtml(d.estado, '#57534e'))}
  ${cityRow(d, soft, '#292524')}
  ${tsRow(d, '#78716c', 'rgba(0,0,0,.1)')}
</div>`,
  };
}


const RENDERERS: Record<PopoverVariant, (d: SlotData) => Theme> = {
  purple: renderPurple,
  type: renderType,
  blue: renderBlue,
  gold: renderGold,
  glass: renderGlass,
  glassLight: renderGlassLight,
};

  // ── Popover ───────────────────────────────────────────────────────────────
  document.getElementById('wow-pop-v6')?.remove();

  const pop = document.createElement('div');
  pop.id = 'wow-pop-v6';
  Object.assign(pop.style, {
    position: 'fixed',
    pointerEvents: 'none',
    zIndex: '2147483647',
    display: 'none',
    width: '310px',
    boxSizing: 'border-box',
    fontFamily: 'system-ui, -apple-system, sans-serif',
    fontSize: '12px',
    lineHeight: '1.5',
    borderRadius: '12px',
    overflow: 'hidden',
    boxShadow: '0 12px 32px rgba(0,0,0,0.45), 0 2px 8px rgba(0,0,0,0.25)',
  } satisfies Partial<CSSStyleDeclaration>);

  document.documentElement.appendChild(pop);

  // Variante activa (preferencia del usuario)
  let variant: PopoverVariant = 'purple';

  function parseVariant(raw: unknown): PopoverVariant {
    const v = (raw as { popover?: string } | undefined)?.popover;
    return VARIANTS.includes(v as PopoverVariant) ? (v as PopoverVariant) : 'purple';
  }

  const TAG_ICON = {
  zap: (c: string) => svg('<polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>', c, 11, 2.5),
  calendar: (c: string) =>
    svg('<rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>', c, 11, 2.5),
};

interface TagOpts {
  bg?: string;
  fg?: string;
  outline?: boolean;
  radius?: string;
  weight?: number;
  upper?: boolean;
}

function tagsHtml(d: SlotData, o: TagOpts = {}): string {
  if (!d.esAG && !d.esCa) return '';
  const { bg = '#f59e0b', fg = '#451a03', outline = false, radius = '999px', weight = 700, upper = false } = o;
  const iconColor = outline ? bg : fg;
  const look = outline
    ? `border:1px solid ${bg};color:${bg};background:transparent`
    : `background:${bg};color:${fg}`;

  const mk = (icon: string, text: string): string =>
    `<span style="${look};font-size:10px;font-weight:${weight};border-radius:${radius};padding:2px 8px;white-space:nowrap;display:inline-flex;align-items:center;gap:4px;${upper ? 'text-transform:uppercase;letter-spacing:.03em;' : ''}">${icon}${text}</span>`;

  return `<span style="display:inline-flex;gap:4px;flex-shrink:0">${
    (d.esAG ? mk(TAG_ICON.zap(iconColor), 'Autogestión') : '') +
    (d.esCa ? mk(TAG_ICON.calendar(iconColor), 'Calendario') : '')
  }</span>`;
}

function avatar(d: SlotData, fbBg: string, fbFg: string, size = 38, useDom = true, ring = ''): string {
  const bg = useDom && d.avatarBg ? d.avatarBg : fbBg;
  const fg = useDom && d.avatarFg ? d.avatarFg : fbFg;
  const text = d.avatarText || initials(d.tecnico);
  return `<div style="width:${size}px;height:${size}px;border-radius:50%;background:${bg};color:${fg};${ring}display:flex;align-items:center;justify-content:center;font-size:${Math.round(size * 0.36)}px;font-weight:700;flex-shrink:0">${esc(text)}</div>`;
}


const SHADOW_DEFAULT = '0 12px 32px rgba(0,0,0,0.45), 0 2px 8px rgba(0,0,0,0.25)';

function render(d: SlotData): void {
  const theme = d.isBlocked || d.isEmpty ? renderIdle(d) : RENDERERS[variant](d);

  pop.style.background = theme.bg;
  pop.style.border = theme.border;
  pop.style.boxShadow = theme.shadow ?? SHADOW_DEFAULT;
  pop.style.borderRadius = theme.glass ? '18px' : '12px';

  const blur = theme.glass ? 'blur(22px) saturate(180%)' : '';
  pop.style.backdropFilter = blur;
  pop.style.setProperty('-webkit-backdrop-filter', blur);

  pop.innerHTML = theme.html;
  pop.style.display = 'block';
}

  function move(e: MouseEvent): void {
    const w = pop.offsetWidth || 288;
    const h = pop.offsetHeight || 220;
    const x = e.clientX + 20;
    const y = e.clientY - 10;
    pop.style.left = `${x + w + 8 > window.innerWidth ? e.clientX - w - 20 : x}px`;
    pop.style.top = `${Math.max(8, Math.min(y, window.innerHeight - h - 8))}px`;
  }

  // ── Mouse handlers ────────────────────────────────────────────────────────
  let lastVex: HTMLElement | null = null;

  const hide = (): void => {
    pop.style.display = 'none';
    lastVex = null;
  };

  const onMove = (e: MouseEvent): void => {
    const t = e.target as HTMLElement | null;
    if (!t?.tagName) return;

    const multitaskingArea = t.closest('[data-multitasking-ready="true"]');
    const isCodeRow = t.classList.contains('font-semibold') || t.closest('.font-semibold');
    const isCopyButtons = t.closest('.custom-btns') || t.closest('.custom-copy-btns');

    if (t.id === 'wow-pop-v6' || t.closest('#wow-nav, .wow-main-trigger') || multitaskingArea || isCodeRow || isCopyButtons) {
      hide();
      return;
    }

    const vex = findVex(t);
    if (!vex) {
      hide();
      return;
    }

    if (lastVex !== vex) {
      lastVex = vex;
      const d = extract(vex);
      if (!d) {
        hide();
        return;
      }
      render(d);
    } else if (pop.style.display === 'none') {
      pop.style.display = 'block';
    }

    move(e);
  };

  // ── Activación + preferencias ─────────────────────────────────────────────
  function activate(on: boolean): void {
    document.removeEventListener('mousemove', onMove);
    document.removeEventListener('mouseleave', hide);
    if (on) {
      document.addEventListener('mousemove', onMove, { passive: true });
      document.addEventListener('mouseleave', hide);
    } else {
      hide();
    }
  }

  try {
    chrome.storage.local.get([TOGGLE_KEY, MT_KEY], (data: StorageData) => {
      variant = parseVariant(data[MT_KEY]);
      activate(data[TOGGLE_KEY] === undefined ? true : !!data[TOGGLE_KEY]);
    });

    chrome.storage.onChanged.addListener((changes: StorageChanges, area: string) => {
      if (area !== 'local') return;
      if (MT_KEY in changes) {
        variant = parseVariant(changes[MT_KEY].newValue);
        lastVex = null; // fuerza re-render en el siguiente hover
      }
      if (TOGGLE_KEY in changes) activate(!!changes[TOGGLE_KEY].newValue);
    });
  } catch (_) {
    activate(true);
  }
})();







(async function injectUbigeosToUI(): Promise<void> {
  const dataStorage = await chrome.storage.local.get(['listTechnicians']) as { listTechnicians?: TecnicoResumen[] };
  const tecnicosData: TecnicoResumen[] = dataStorage.listTechnicians || [];

  if (tecnicosData.length === 0) {
    console.warn('⚠️ No se encontró data de técnicos en el storage.');
    return;
  }

  const tecnicoCards: NodeListOf<HTMLDivElement> = document.querySelectorAll('div.card.p-5.grid.grid-cols-9');

  tecnicoCards.forEach((card: HTMLDivElement) => {
    const nameContainer = card.querySelector<HTMLDivElement>('[data-copy-Technician="true"]');
    if (!nameContainer) return;

    const rawName: string = nameContainer.textContent?.trim() || "";
    const cleanName: string = rawName.split(' (')[0].trim().toUpperCase();

    const match: TecnicoResumen | undefined = tecnicosData.find(
      (t: TecnicoResumen) => t.nombre.toUpperCase() === cleanName
    );

    if (match) {
      if (card.querySelector('.wow-ui-ubigeos')) return;

      const ubigeoBox: HTMLDivElement = document.createElement('div');
      ubigeoBox.className = 'wow-ui-ubigeos';

      const boxStyles: Partial<CSSStyleDeclaration> = {
        marginTop: '10px',
        padding: '8px',
        backgroundColor: '#f8fafc',
        border: '1px solid #e2e8f0',
        borderRadius: '6px',
        fontSize: '11px',
        color: '#475569',
        boxShadow: '0 1px 2px rgba(0,0,0,0.05)',
        lineHeight: '1.4',
        pointerEvents: 'auto'
      };
      Object.assign(ubigeoBox.style, boxStyles);

      // Título
      const title: HTMLDivElement = document.createElement('div');
      title.innerHTML = `<strong>📍 UBIGEOS ASIGNADOS:</strong>`;
      title.style.color = '#0f172a';
      title.style.marginBottom = '4px';
      title.style.fontSize = '10px';
      ubigeoBox.appendChild(title);

      const uniqueZones: string[] = [...new Set(match.zonasBase)];
      uniqueZones.forEach((zona: string) => {
        const zoneItem: HTMLDivElement = document.createElement('div');
        zoneItem.textContent = `• ${zona}`;
        zoneItem.style.paddingLeft = '4px';
        ubigeoBox.appendChild(zoneItem);
      });

      if (nameContainer.parentElement) {
        nameContainer.parentElement.appendChild(ubigeoBox);
      }
    }
  });

})();