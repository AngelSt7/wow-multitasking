// src/a_remaster/legacy/modules/slot-template-actions/handlers.ts

import { CacheCodesService } from '../../../../services/cache-codes.service';
import { SgcService } from '../../../../services/sgc.service';

type ServiceType = 'INS' | 'SST';
interface BtnConfig {
  serviceType: ServiceType;
  type: string | null;
  label: string;
  reporte: string;
  color: string;
  slot: HTMLElement;
  customAction?: () => Promise<string | void>;
}

const getCurrentTime = (): string =>
  new Date().toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit', hour12: false });

const getDepartamento = (): string => {
  const sel = document.querySelector<HTMLElement>(
    'mat-select[formcontrolname="departament_code"] .mat-select-value-text span'
  );
  return sel?.textContent?.trim() || 'TODOS';
};

const getCode = (slot: HTMLElement): string => {
  const sp = slot.querySelector<HTMLElement>('span.cursor-pointer');
  return sp?.textContent?.trim() || 'SIN CODIGO';
};

const getTypeJob = (slot: HTMLElement): string => {
  const el = slot.querySelector<HTMLElement>('[class*="slot-"] > div:first-child > div:first-child');
  return el?.textContent?.trim() || 'SIN TIPO';
};

const getTecnicoRelativo = (btn: HTMLButtonElement): string => {
  const fila = btn.closest<HTMLElement>('.card');
  if (!fila) return 'NO ENCONTRADO';

  const elTecnico = fila.querySelector<HTMLElement>('[data-copy-technician="true"]');
  if (!elTecnico) return 'SIN ASIGNAR';

  const temp = elTecnico.cloneNode(true) as HTMLElement;
  const badge = temp.querySelector('span');
  if (badge) badge.remove();

  return temp.textContent?.trim() || 'SIN NOMBRE';
};

const copyText = async (text: string): Promise<boolean> => {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    } else {
      const textArea = document.createElement('textarea');
      textArea.value = text;
      textArea.style.position = 'fixed';
      textArea.style.left = '-999999px';
      document.body.appendChild(textArea);
      textArea.focus();
      textArea.select();
      const ok = document.execCommand('copy');
      textArea.remove();
      return ok;
    }
  } catch (err) {
    console.error('Clipboard error:', err);
    return false;
  }
};

const triggerFeedback = (
  btn: HTMLButtonElement,
  okText: string,
  okColor: string,
  defaultColor: string
) => {
  const originalText = btn.textContent;
  btn.textContent = okText;
  btn.style.background = okColor;
  setTimeout(() => {
    btn.textContent = originalText;
    btn.style.background = defaultColor;
    btn.disabled = false;
  }, 1000);
};

const getMessage = (type: string) => {
  switch (type) {
    case '## SSTT-PLANTILLA DE GEOLOCALIZACIÓN':
      return 'BRINDAR GEOLOCALIZACIÓN DEL CLIENTE';
    case '## SSTT-PLANTILLA DE CAMBIO DE ONT':
      return 'ONT PRESENTA ';
    default:
      return '';
  }
}

const makeBtn = ({
  serviceType,
  type,
  label,
  reporte,
  color,
  slot,
  customAction,
}: BtnConfig): HTMLButtonElement => {
  const btn = document.createElement('button');
  btn.textContent = label;
  btn.type = 'button';
  btn.style.cssText = `background:${color};color:#fff;border:none;border-radius:20px;font-weight:700;padding:2px 8px;font-size:0.62rem;cursor:pointer;transition:opacity 0.15s;`;

  btn.addEventListener('click', async (e: MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();

    if (customAction) {
      btn.disabled = true;
      btn.textContent = '...';
      try {
        const customMessage = await customAction();
        if (customMessage) {
          await copyText(customMessage);
          triggerFeedback(btn, 'OK', '#10b981', color);
        } else {
          triggerFeedback(btn, 'ERR', '#ef4444', color);
        }
      } catch (error) {
        console.error(error);
        triggerFeedback(btn, 'ERR', '#ef4444', color);
      }
      return;
    }

    const codigo = getCode(slot);
    const tecnico = getTecnicoRelativo(btn);
    const depto = getDepartamento();
    const hora = getCurrentTime();

    let lines: string[] = [];

    if (serviceType === 'INS') {
      // ── PLANTILLAS INSTALACIÓN (Sin TIPO) ──
      lines = [
        `*CODIGO:* ${codigo}`,
        `*DEPARTAMENTO:* ${depto}`,
        `*TECNICO:* ${tecnico.toUpperCase()}`,
        `*HORA:* ${hora}`,
        `*REPORTE:* ${reporte}`,
        `*OBSERVACIÓN:* `,
      ];
    } else {
      // ── PLANTILLAS NO INSTALACIÓN (Con TIPO) ──
      if (type === 'REPROGRAMADA') {
        lines = [
          `*TIPO:* ${type}`,
          `*CODIGO:* ${codigo}`,
          `*DEPARTAMENTO:* ${depto}`,
          `*TECNICO:* ${tecnico.toUpperCase()}`,
          `*HORA:* ${hora}`,
          `*MOTIVO:* ${reporte}`,
          `*NUEVO HORARIO:* `,
          `*OBSERVACIÓN:* `,
        ];
      } else if(type?.includes("##")) {
        lines = [
          `${type}`,
          `*CODIGO:* ${codigo}`,
          `*DEPARTAMENTO:* ${depto}`,
          `*TECNICO:* ${tecnico.toUpperCase()}`,
          `*OBSERVACIÓN:* ${getMessage(type)}`,
        ]
      } else {
        lines = [
          `*TIPO:* ${type}`,
          `*CODIGO:* ${codigo}`,
          `*DEPARTAMENTO:* ${depto}`,
          `*TECNICO:* ${tecnico.toUpperCase()}`,
          `*HORA:* ${hora}`,
          `*REPORTE:* ${reporte}`,
          `*OBSERVACIÓN:* `,
        ];
      }
    }

    const success = await copyText(lines.join('\n'));
    if (success) {
      triggerFeedback(btn, 'OK', '#10b981', color);
    }
  });

  return btn;
};

export function injectSlotTemplateButtons(slotElement: Element): void {
  const slot = slotElement as HTMLElement;

  if (slot.querySelector('.custom-btns')) return;

  const innerSlot = slot.querySelector<HTMLElement>('.slot-pendiente, .slot-proceso');
  if (!innerSlot) return;

  const codigo = getCode(slot);
  if (codigo === 'SIN CODIGO') return;

  const tipoEl = innerSlot.querySelector<HTMLElement>('div > div:first-child');
  const esInstalacion =
    (tipoEl?.firstChild?.textContent ?? '').trim().toLowerCase() === 'instalación de servicio';

  const container = document.createElement('div');
  container.className = 'custom-btns';
  container.style.cssText =
    'display:flex;gap:4px;margin-top:6px;justify-content:center;border-top:1px solid rgba(0,0,0,0.05);padding-top:4px;flex-wrap:wrap;';

  const serviceType: ServiceType = esInstalacion ? 'INS' : 'SST';

  if (esInstalacion) {

    container.appendChild(
      makeBtn({
        serviceType: 'INS',
        type: null,
        label: 'REP',
        reporte: '',
        color: '#690e16',
        slot,
      })
    );

       container.appendChild(
     makeBtn({
       serviceType,
       type: null,
       label: 'COP',
       reporte: 'COPIAR PLANTILLA',
       color: '#55aa41',
       slot,
       customAction: async () => {
         const targetId = CacheCodesService.getItem(codigo);
         return await SgcService.buildMessage(targetId.csgId, getTypeJob(slot));
       },
     })
   );
} else {
    // 1. Botón unificado Reportada / Imposibilidad Técnica
    container.appendChild(
      makeBtn({
        serviceType: 'SST',
        type: 'REPORTADA / IMPOSIBILIDAD TÉCNICA',
        label: 'REP',
        reporte: '',
        color: '#690e16',
        slot,
      })
    );

    // 2. Botón Geolocalización (con etiqueta GEO y color distinto)
    container.appendChild(
      makeBtn({
        serviceType: 'SST',
        type: '## SSTT-PLANTILLA DE GEOLOCALIZACIÓN',
        label: 'GEO',
        reporte: '',
        color: '#243754', // Azulito para diferenciar
        slot,
      })
    );

    // 3. Botón Cambio de ONT (con etiqueta ONT y color distinto)
    container.appendChild(
      makeBtn({
        serviceType: 'SST',
        type: '## SSTT-PLANTILLA DE CAMBIO DE ONT',
        label: 'ONT',
        reporte: '',
        color: '#d97706', // Naranja/ambar para diferenciar
        slot,
      })
    );
  }

  // container.appendChild(
  //   makeBtn({
  //     serviceType,
  //     type: null,
  //     label: 'CI',
  //     reporte: 'COPIAR INFO',
  //     color: '#679AB5',
  //     slot,
  //     customAction: async () => {
  //       const targetId = CacheCodesService.getItem(codigo);
  //       return await SgcService.buildMessage(targetId, getTypeJob(slot));
  //     },
  //   })
  // );

  innerSlot.appendChild(container);
}