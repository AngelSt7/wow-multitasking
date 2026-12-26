// src/a_remaster/legacy/modules/garantias-banner/handlers.ts

type Visita = {
  fechaVisita: Date;
  fechaSolicitud: Date | null;
  tecnico: string;
  cuadrilla: string;
  tipo: string;
};

type Caso = 'verde' | 'ambar' | 'rojo-fuerte' | 'rojo-suave' | 'no-garantia';

type Theme = {
  border: string;
  headBg: string;
  headColor: string;
  diasColor: string;
  barColor: string;
  icon: string;
  label: string;
};

type ResultadoGarantia = {
  esGarantia: boolean;
  anterior: Visita;
  regla: string;
  motivo: string;
};

type BannerModel = {
  caso: Caso;
  actual: Visita;
  anterior: Visita;
  ventana: Visita[]; // visitas previas dentro de los 30 días
  dias: number | null;
  regla: string | null;
  motivo: string | null;
};

const BANNER_ID = 'garantia-banner-v2';
const TAB_VISITAS = 'Lista de visitas';
const VENTANA_DIAS = 30;

const MESES: Record<string, number> = {
  enero: 0, febrero: 1, marzo: 2, abril: 3, mayo: 4, junio: 5,
  julio: 6, agosto: 7, septiembre: 8, octubre: 9, noviembre: 10, diciembre: 11,
};

const THEMES: Record<Caso, Theme> = {
  verde: { border: '#3B6D11', headBg: '#EAF3DE', headColor: '#1A4A08', diasColor: '#1A4A08', barColor: '#3B6D11', icon: '✓', label: 'SIN REINCIDENCIA' },
  ambar: { border: '#BA7517', headBg: '#FFF3D6', headColor: '#633806', diasColor: '#BA7517', barColor: '#BA7517', icon: '⚠', label: 'MISMO TÉCNICO' },
  'rojo-fuerte': { border: '#A32D2D', headBg: '#A32D2D', headColor: '#ffffff', diasColor: '#A32D2D', barColor: '#A32D2D', icon: '✕', label: 'MISMA CUADRILLA' },
  'rojo-suave': { border: '#E24B4A', headBg: '#FDEDED', headColor: '#7B1F1F', diasColor: '#E24B4A', barColor: '#E24B4A', icon: '✕', label: 'REINCIDENCIA EXTERNA' },
  'no-garantia': { border: '#64748b', headBg: '#f1f5f9', headColor: '#334155', diasColor: '#64748b', barColor: '#94a3b8', icon: 'ℹ', label: 'NO CONSIDERADO GARANTÍA' },
};

/* ────────────────────────────── Utilidades ────────────────────────────── */

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function fmtFecha(d: Date | null): string {
  return d
    ? `${d.getDate().toString().padStart(2, '0')}/${(d.getMonth() + 1).toString().padStart(2, '0')}/${d.getFullYear()}`
    : '-';
}

function norm(s: string | null | undefined): string {
  return (s ?? '').trim().toLowerCase();
}

function parseFecha(str: string): Date | null {
  if (!str) return null;
  const m = str.match(/(\d+)\s+de\s+(\w+)\s+de\s+(\d{4})(?:\s+(\d+):(\d+)\s*(AM|PM)?)?/i);
  if (m) {
    const mes = MESES[m[2].toLowerCase()] ?? 0;
    let hh = m[4] ? Number(m[4]) : 0;
    const mm = m[5] ? Number(m[5]) : 0;
    const meridiem = m[6]?.toUpperCase();
    if (hh <= 12) {
      if (meridiem === 'PM' && hh !== 12) hh += 12;
      if (meridiem === 'AM' && hh === 12) hh = 0;
    }
    return new Date(Number(m[3]), mes, Number(m[1]), hh, mm, 0);
  }
  if (/^\d{4}-\d{2}-\d{2}/.test(str)) {
    return new Date(str.substring(0, 10) + 'T00:00:00');
  }
  return null;
}

function getField(card: Element, labelText: string): string {
  const labels = card.querySelectorAll<HTMLElement>('.label');
  for (const lbl of labels) {
    const txt = lbl.textContent?.trim() ?? '';
    if (!txt.startsWith(labelText)) continue;
    const span = lbl.parentElement?.querySelector<HTMLSpanElement>('span');
    if (span?.textContent?.trim()) return span.textContent.trim();
    let node: ChildNode | null = lbl.nextSibling;
    while (node) {
      const t = node.textContent?.trim() ?? '';
      if (t) return t;
      node = node.nextSibling;
    }
  }
  return '';
}

function isValidVisita(card: Element): boolean {
  const estado = getField(card, 'Estado:').toLowerCase();
  if (estado === 'anulado') return false;
  const tecnico = getField(card, 'Asignado a:').trim();
  if (!tecnico || tecnico.toLowerCase().includes('sin asignacion')) return false;
  return true;
}

/** Minúsculas, sin tildes, "_" → espacio, espacios colapsados. */
function cleanTipo(t: string): string {
  return t
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/_/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/* ─────────────────── Grupos de tipificaciones (normalizadas) ─────────────────── */

const SOPORTE_TECNICO = new Set([
  'retenciones',
  'retenciones soporte tecnico especializado',
  'soporte tecnico con costo',
  'soporte tecnico sin costo',
]);

const MUDANZA_INTERNA = new Set([
  'mudanza con costo',
  'mudanza sin costo',
]);

const ORIGEN_INSTALACION = new Set([
  'mudanza externa con costo',
  'mudanza externa sin costo',
  'instalacion de servicio',
]);

const INSTALACIONES = new Set([
  ...ORIGEN_INSTALACION,
  'instalacion de repetidor',
  'instalacion de repetidor por posicionamiento',
  'instalacion de telefono',
  'cambio de telefono',
]);

const NUNCA_GARANTIA = new Set([
  'noc infraestructura',
  'control de calidad',
  'preventivo',
  'recableado acometida drop',
  'reordenamiento acometida drop',
]);

/* ────────────────────────────── Reglas de garantía ────────────────────────────── */

type ReglaPar = { regla: string; garantia: boolean; texto: string };

/** Regla que aplica a un par (anterior → actual). null si no hay ninguna. */
function reglaPar(anteriorTipo: string, actualTipo: string): ReglaPar | null {
  const prev = cleanTipo(anteriorTipo);
  const act = cleanTipo(actualTipo);

  // B: Instalación / Mudanza externa → Soporte
  if (ORIGEN_INSTALACION.has(prev) && SOPORTE_TECNICO.has(act)) {
    return { regla: 'B', garantia: true, texto: 'Instalación → Soporte dentro de 30 días' };
  }
  // C: Instalación / Mudanza externa → Mudanza
  if (ORIGEN_INSTALACION.has(prev) && MUDANZA_INTERNA.has(act)) {
    return { regla: 'C', garantia: false, texto: 'Instalación → Mudanza no genera garantía' };
  }
  // D: Mudanza → Mudanza
  if (MUDANZA_INTERNA.has(prev) && MUDANZA_INTERNA.has(act)) {
    return { regla: 'D', garantia: true, texto: 'Mudanza → Mudanza dentro de 30 días' };
  }
  // E: Instalación → Instalación
  if (INSTALACIONES.has(prev) && INSTALACIONES.has(act)) {
    return { regla: 'E', garantia: false, texto: 'Instalación → Instalación no genera garantía' };
  }
  // F: Soporte → Soporte
  if (SOPORTE_TECNICO.has(prev) && SOPORTE_TECNICO.has(act)) {
    return { regla: 'F', garantia: true, texto: 'Soporte → Soporte dentro de 30 días' };
  }
  return null;
}

/**
 * @param actual  visita más reciente
 * @param previas visitas anteriores dentro de la ventana de 30 días (de más reciente a más antigua, no vacío)
 */
function evaluarGarantia(actual: Visita, previas: Visita[]): ResultadoGarantia {
  // Regla A: prioridad absoluta (incluye la visita actual)
  if (NUNCA_GARANTIA.has(cleanTipo(actual.tipo))) {
    return {
      esGarantia: false,
      anterior: previas[0],
      regla: 'A',
      motivo: `La atención actual (${actual.tipo}) nunca es garantía`,
    };
  }
  const bloqueante = previas.find((p) => NUNCA_GARANTIA.has(cleanTipo(p.tipo)));
  if (bloqueante) {
    return {
      esGarantia: false,
      anterior: bloqueante,
      regla: 'A',
      motivo: `Hay una atención "${bloqueante.tipo}" dentro de los 30 días, que nunca es garantía y tiene prioridad`,
    };
  }

  // B, D, F: garantía si alguna previa cumple
  for (const p of previas) {
    const r = reglaPar(p.tipo, actual.tipo);
    if (r?.garantia) {
      return { esGarantia: true, anterior: p, regla: r.regla, motivo: r.texto };
    }
  }

  // C, E: no garantía explícita
  for (const p of previas) {
    const r = reglaPar(p.tipo, actual.tipo);
    if (r && !r.garantia) {
      return { esGarantia: false, anterior: p, regla: r.regla, motivo: r.texto };
    }
  }

  return {
    esGarantia: false,
    anterior: previas[0],
    regla: '-',
    motivo: 'Esta combinación de tipificaciones no tiene regla de garantía',
  };
}

/* ────────────────────────────── UI del banner ────────────────────────────── */

function buildAlertaDilacion(fechaSolicitud: Date): HTMLDivElement {
  const horasDesde = (Date.now() - fechaSolicitud.getTime()) / 36e5;

  const fmtTiempo = (h: number): string => {
    if (h < 1) return `${Math.floor(h * 60)}min`;
    if (h < 24) {
      const hh = Math.floor(h);
      const mm = Math.floor((h - hh) * 60);
      return mm > 0 ? `${hh}h ${mm}min` : `${hh}h`;
    }
    return `${Math.floor(h / 24)}d ${Math.floor(h % 24)}h`;
  };

  const getNivel = (h: number) => {
    if (h <= 2) return { nivel: 1, label: 'Excelente', bg: '#dcfce7', color: '#14532d', badge: '#86efac', mostrarRegenerar: false };
    if (h <= 24) return { nivel: 2, label: 'Buena', bg: '#fef9c3', color: '#713f12', badge: '#fde047', mostrarRegenerar: false };
    if (h <= 48) return { nivel: 3, label: 'Moderada', bg: '#fed7aa', color: '#7c2d12', badge: '#fb923c', mostrarRegenerar: false };
    if (h <= 72) return { nivel: 4, label: 'Medianamente grave', bg: '#fca5a5', color: '#7f1d1d', badge: '#f87171', mostrarRegenerar: false };
    return { nivel: 5, label: 'Crítica', bg: '#fecaca', color: '#7f1d1d', badge: '#ef4444', mostrarRegenerar: true };
  };

  const n = getNivel(horasDesde);
  const alerta = document.createElement('div');
  alerta.style.cssText = `background:${n.bg};color:${n.color};padding:6px 14px;font-size:11px;font-weight:700;display:flex;align-items:center;justify-content:space-between;gap:8px;`;

  const regenerarBadge = n.mostrarRegenerar
    ? `<span style="background:rgba(255,255,255,0.4);border-radius:4px;padding:2px 8px;font-size:10px;white-space:nowrap">⚠️ REGENERAR ORDEN</span>`
    : '';

  alerta.innerHTML = `
    <span style="display:flex;align-items:center;gap:6px">
      <span>⏰</span> Solicitud hace <b>${fmtTiempo(horasDesde)}</b> ·
      <span style="background:${n.badge};color:${n.color};border-radius:3px;padding:1px 6px;font-size:10px">N${n.nivel} — ${n.label}</span>
    </span>
    ${regenerarBadge}
  `;
  return alerta;
}

function buildBanner(model: BannerModel): HTMLDivElement {
  const { caso, actual, anterior, ventana, dias, regla, motivo } = model;
  const t = THEMES[caso];
  const esVerde = caso === 'verde';
  const esGarantia = caso === 'ambar' || caso === 'rojo-fuerte' || caso === 'rojo-suave';

  const div = document.createElement('div');
  div.id = BANNER_ID;
  div.style.cssText = `margin:8px 0 12px 0;border:2px solid ${t.border};border-radius:8px;overflow:hidden;font-family:inherit;font-size:13px;`;

  /* Encabezado */
  const head = document.createElement('div');
  head.style.cssText = `background:${t.headBg};color:${t.headColor};padding:8px 14px;font-weight:700;display:flex;align-items:center;gap:8px;`;
  const prefijo = esGarantia ? 'GARANTÍA — ' : '';
  const labelExtra =
    caso === 'rojo-fuerte'
      ? ` — DEBES MOVER ESTA GARANTÍA A "${escapeHtml(anterior.tecnico)}"`
      : '';
  head.innerHTML = `<span style="font-size:16px">${t.icon}</span> ${prefijo}${t.label}${labelExtra}`;
  div.appendChild(head);

  /* Alerta de dilación: solo cuando hay una garantía real por atender */
  if (esGarantia && actual.fechaSolicitud) {
    div.appendChild(buildAlertaDilacion(actual.fechaSolicitud));
  }

  /* Cuerpo */
  const body = document.createElement('div');
  body.style.cssText = 'padding:10px 14px;background:#fff;';

  // Motivo (regla aplicada)
  const motivoHtml =
    motivo && !esVerde
      ? `
      <div style="margin-bottom:8px;padding:7px 10px;background:#f8fafc;border-left:4px solid ${t.border};color:#334155;font-size:11px;line-height:1.4">
        <b>Motivo${regla && regla !== '-' ? ` (Regla ${regla})` : ''}:</b> ${escapeHtml(motivo)}
      </div>`
      : '';

  // Días transcurridos + barra de progreso sobre los 30 días
  let diasHtml = '';
  if (dias !== null) {
    const nota = actual.fechaSolicitud
      ? `F. visita anterior (${fmtFecha(anterior.fechaVisita)}) → F. solicitud actual (${fmtFecha(actual.fechaSolicitud)})`
      : '';
    if (esVerde) {
      diasHtml = `
        <div style="margin-bottom:2px;color:#334155">
          Última visita previa hace <b style="color:${t.diasColor}">${dias} días</b>
          <span style="color:#64748b">(fuera de la ventana de ${VENTANA_DIAS} días)</span>
        </div>
        ${nota ? `<div style="margin-bottom:8px;color:#94a3b8;font-size:11px">${nota}</div>` : ''}`;
    } else {
      const pct = Math.max(0, Math.min(100, (dias / VENTANA_DIAS) * 100));
      diasHtml = `
        <div style="margin-bottom:4px;color:#334155;display:flex;align-items:center;justify-content:space-between;gap:8px">
          <span>Tiempo transcurrido: <b style="color:${t.diasColor}">${dias} de ${VENTANA_DIAS} días</b></span>
        </div>
        <div style="height:6px;background:#e2e8f0;border-radius:999px;overflow:hidden;margin-bottom:4px">
          <div style="height:100%;width:${pct}%;background:${t.barColor};border-radius:999px"></div>
        </div>
        ${nota ? `<div style="margin-bottom:8px;color:#94a3b8;font-size:11px">${nota}</div>` : ''}`;
    }
  }

  // Filas de la tabla: actual + (ventana de 30 días | solo la anterior en verde)
  const filas: { v: Visita; label: string; causa: boolean }[] = [
    { v: actual, label: 'Actual', causa: false },
    ...(esVerde ? [anterior] : ventana).map((v) => ({
      v,
      label: 'Anterior',
      causa: !esVerde && ventana.length > 1 && v === anterior,
    })),
  ];

  const rows = filas
    .map(({ v, label, causa }, i) => {
      const bg = causa ? '#fefce8' : i === 0 ? '#f8fafc' : '#fff';
      const etiquetaCausa = causa
        ? ` <span style="background:${t.border};color:#fff;border-radius:3px;padding:1px 5px;font-size:9px;font-weight:700;vertical-align:middle">CAUSA</span>`
        : '';
      return `
      <tr style="background:${bg};border-bottom:1px solid #e2e8f0">
        <td style="padding:6px 8px;font-weight:${i === 0 ? '700' : '400'};white-space:nowrap">${label}${etiquetaCausa}</td>
        <td style="padding:6px 8px;white-space:nowrap">${fmtFecha(v.fechaVisita)}</td>
        <td style="padding:6px 8px"><span style="background:#f1f5f9;padding:2px 6px;border-radius:4px;font-weight:600">${escapeHtml(v.tipo)}</span></td>
        <td style="padding:6px 8px">${escapeHtml(v.tecnico)}</td>
        <td style="padding:6px 8px">${escapeHtml(v.cuadrilla)}</td>
      </tr>`;
    })
    .join('');

  body.innerHTML = `
    ${motivoHtml}
    ${diasHtml}
    <table style="width:100%;border-collapse:collapse;font-size:12px;margin-top:4px">
      <thead>
        <tr style="background:#f1f5f9;color:#475569;font-size:11px;text-transform:uppercase">
          <th style="padding:6px 8px;text-align:left">Visita</th>
          <th style="padding:6px 8px;text-align:left">F. Visita</th>
          <th style="padding:6px 8px;text-align:left">Tipo Servicio</th>
          <th style="padding:6px 8px;text-align:left">Técnico</th>
          <th style="padding:6px 8px;text-align:left">Cuadrilla</th>
        </tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>
  `;

  div.appendChild(body);
  return div;
}

/* ────────────────────────────── Integración con el DOM ────────────────────────────── */

function isVisitasTabActive(tabGroup: Element): boolean {
  const label = tabGroup.querySelector<HTMLElement>('.mat-tab-label-active .mat-tab-label-content');
  return label?.textContent?.trim() === TAB_VISITAS;
}

/** Contenido de la pestaña activa, resuelto por aria-controls (no depende de clases de animación). */
function getActiveTabContent(tabGroup: Element): Element | null {
  const label = tabGroup.querySelector<HTMLElement>('.mat-tab-label-active');
  const bodyId = label?.getAttribute('aria-controls');
  if (!bodyId) return null;
  return document.getElementById(bodyId)?.querySelector('.mat-tab-body-content') ?? null;
}

/** Calcula y pinta el banner. Devuelve sin hacer nada si no aplica. */
function renderBanner(tabGroup: Element): void {
  if (tabGroup.querySelector('#' + BANNER_ID)) return;

  const bodyWrapper = tabGroup.querySelector<HTMLElement>('.mat-tab-body-wrapper');
  const tabContent = getActiveTabContent(tabGroup);
  if (!bodyWrapper || !tabContent) return;

  const cards = Array.from(tabContent.querySelectorAll('.bg-white.shadow'));
  if (cards.length < 2) return;

  const visitas: Visita[] = [];

  for (const card of cards) {
    if (!isValidVisita(card)) continue;
    const tecnico = getField(card, 'Asignado a:');
    const cuadrilla = getField(card, 'Cuadrilla:');
    const tipo = getField(card, 'Tipo:');
    const fechaVisita = parseFecha(getField(card, 'F. Visita:') || getField(card, 'F. completado:'));
    const fechaSolicitud = parseFecha(getField(card, 'F. Solicitud:'));

    if (fechaVisita && tecnico) {
      visitas.push({ fechaVisita, fechaSolicitud, tecnico, cuadrilla, tipo });
    }
  }

  if (visitas.length < 2) return;

  // Más reciente primero
  visitas.sort((a, b) => b.fechaVisita.getTime() - a.fechaVisita.getTime());

  const v1 = visitas[0]; // actual

  // Solo se evalúa si la visita actual NO es instalación de servicio
  if (cleanTipo(v1.tipo).includes('instalacion de servicio')) return;

  const diasEntre = (prev: Visita): number | null =>
    v1.fechaSolicitud
      ? Math.round((v1.fechaSolicitud.getTime() - prev.fechaVisita.getTime()) / 86400000)
      : null;

  // Visitas previas dentro de la ventana de 30 días
  const ventana = visitas.slice(1).filter((p) => {
    const d = diasEntre(p);
    return d !== null && d <= VENTANA_DIAS;
  });

  let model: BannerModel;

  if (ventana.length === 0) {
    const anterior = visitas[1];
    model = {
      caso: 'verde',
      actual: v1,
      anterior,
      ventana: [],
      dias: diasEntre(anterior),
      regla: null,
      motivo: null,
    };
  } else {
    const res = evaluarGarantia(v1, ventana);
    const anterior = res.anterior;

    let caso: Caso;
    if (!res.esGarantia) {
      caso = 'no-garantia';
    } else if (norm(v1.tecnico) === norm(anterior.tecnico)) {
      caso = 'ambar';
    } else if (norm(v1.cuadrilla) === norm(anterior.cuadrilla)) {
      caso = 'rojo-fuerte';
    } else {
      caso = 'rojo-suave';
    }

    model = {
      caso,
      actual: v1,
      anterior,
      ventana,
      dias: diasEntre(anterior),
      regla: res.regla,
      motivo: res.motivo,
    };
  }

  tabGroup.insertBefore(buildBanner(model), bodyWrapper);
}

function removeBanner(tabGroup: Element): void {
  tabGroup.querySelector('#' + BANNER_ID)?.remove();
}

/** Sincroniza el banner con la pestaña activa: lo crea al entrar y lo quita al salir. */
function syncBanner(tabGroup: Element): void {
  if (isVisitasTabActive(tabGroup)) renderBanner(tabGroup);
  else removeBanner(tabGroup);
}

/** Un solo observer por tabGroup, vive mientras exista el diálogo. */
function watchTabs(tabGroup: HTMLElement): void {
  if (tabGroup.dataset.garantiaBannerWatch) return;
  tabGroup.dataset.garantiaBannerWatch = '1';

  const header = tabGroup.querySelector('mat-tab-header') ?? tabGroup;

  const obs = new MutationObserver(() => {
    if (!tabGroup.isConnected) {
      obs.disconnect();
      return;
    }
    syncBanner(tabGroup);
  });

  obs.observe(header, {
    attributes: true,
    subtree: true,
    attributeFilter: ['class', 'aria-selected'],
  });
}

export function evaluateGarantiaBanner(cardElement: Element): void {
  const tabGroup = cardElement.closest<HTMLElement>('mat-dialog-container mat-tab-group');
  if (!tabGroup) return;

  watchTabs(tabGroup);
  syncBanner(tabGroup);
}