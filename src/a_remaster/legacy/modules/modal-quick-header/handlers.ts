// src/a_remaster/legacy/modules/modal-quick-header/handlers.ts

interface TecnicoInfo {
  nombre: string;
  tipoVisita: string;
  horario: string;
}

const HEADER_ID = 'vex-quick-header';

function getTecnicoInfo(codigoCliente: string): TecnicoInfo | null {
  const codigo = (codigoCliente || '').replace(/\D/g, '');
  if (!codigo) return null;

  const spans = document.querySelectorAll<HTMLElement>(
    '[data-rule-service-code-quick-actions="true"] span.cursor-pointer'
  );

  for (const span of spans) {
    if (span.closest('mat-dialog-container')) continue;
    if ((span.textContent ?? '').replace(/\D/g, '') !== codigo) continue;

    const row = span.closest<HTMLElement>('.card.grid-cols-9:not(.caption)');
    if (!row) continue;

    // Horario
    let celda: HTMLElement | null = span;
    while (celda && celda.parentElement !== row) {
      celda = celda.parentElement;
    }

    let horario = '—';
    if (celda) {
      const indexColumna = Array.from(row.children).indexOf(celda);
      const headerRow = document.querySelector<HTMLElement>('.card.grid-cols-9.caption');
      const colCabecera = headerRow?.children[indexColumna] as HTMLElement | undefined;
      const textoCabecera = colCabecera?.textContent?.trim() ?? '';

      if (celda.classList.contains('col-span-2')) {
        const slotActual = span.closest<HTMLElement>('vex-calendario-slot');
        const slots = Array.from(celda.querySelectorAll<HTMLElement>(':scope > vex-calendario-slot'));
        const n = slotActual ? slots.indexOf(slotActual) + 1 : 0;
        horario = n > 0 ? `Adicional ${n}` : textoCabecera || 'Adicional';
      } else {
        horario = textoCabecera || '—';
      }
    }

    // Técnico
    const tecnicoEl = row.querySelector<HTMLElement>('[data-copy-technician="true"]');
    let nombre = '—';
    if (tecnicoEl) {
      const soloNombre = Array.from(tecnicoEl.childNodes)
        .filter((n) => n.nodeType === Node.TEXT_NODE)
        .map((n) => n.textContent?.trim() ?? '')
        .join(' ')
        .trim();
      const grupo = tecnicoEl.querySelector('span')?.textContent?.trim() ?? '';
      nombre = `${soloNombre} ${grupo}`.trim() || '—';
    }

    // Tipo de visita
    const bloqueCodigo = span.closest<HTMLElement>('[data-rule-service-code-quick-actions="true"]');
    const tipoVisita =
      (bloqueCodigo?.previousElementSibling as HTMLElement | null)?.textContent?.trim() || '—';

    return { nombre, tipoVisita, horario };
  }

  return null;
}

function getVal(dialog: HTMLElement, labelText: string): string {
  const wanted = labelText.trim().toLowerCase();
  const labels = dialog.querySelectorAll<HTMLElement>('.label');
  for (const label of labels) {
    // startsWith evita que "Cliente:" coincida con "Código de cliente:"
    if (!label.innerText.trim().toLowerCase().startsWith(wanted)) continue;
    let node: ChildNode | null = label.nextSibling;
    while (node) {
      if (node.nodeType === Node.TEXT_NODE && node.textContent?.trim()) {
        return node.textContent.trim();
      }
      if (node.nodeType === Node.ELEMENT_NODE && (node as HTMLElement).innerText?.trim()) {
        return (node as HTMLElement).innerText.trim();
      }
      node = node.nextSibling;
    }
    return label.parentElement?.innerText?.replace(label.innerText, '').trim() ?? '—';
  }
  return '—';
}

function normalizarFono(v: string): string {
  let d = v.replace(/\D/g, '');
  if (d.length === 11 && d.startsWith('51')) d = d.slice(2);
  return d;
}

function getFonos(dialog: HTMLElement): string[] {
  const campos = ['Celular:', 'T. Fijo:', 'Celular Nro 2:', 'Whatsapp:'];
  const mapa = new Map<string, string>();
  for (const labelText of campos) {
    const valor = getVal(dialog, labelText).trim();
    const clave = normalizarFono(valor);
    if (!clave) continue;
    if (!mapa.has(clave)) mapa.set(clave, valor);
  }
  return Array.from(mapa.values());
}

function chip(text: string, bg: string, color: string): string {
  return `<span style="display:inline-block;padding:2px 10px;border-radius:999px;background:${bg};color:${color};font-weight:700;font-size:12.5px;white-space:nowrap">${text}</span>`;
}

function block(label: string, inner: string, grow = 0): string {
  return `
    <div style="flex:${grow} 1 auto;min-width:0">
      <div style="font-size:10px;color:#888;text-transform:uppercase;letter-spacing:.5px;margin-bottom:3px">${label}</div>
      ${inner}
    </div>
  `;
}

export function injectModalQuickHeader(dialogElement: Element): void {
  const dialog = dialogElement as HTMLElement;

  if (dialog.querySelector(`#${HEADER_ID}`)) return;
  if (!dialog.innerText.includes('Cliente:')) return;

  const cliente = getVal(dialog, 'Cliente:');
  const codigo = getVal(dialog, 'Código de cliente:');
  const depto = getVal(dialog, 'Departamento:');
  const provincia = getVal(dialog, 'Provincia:');
  const distrito = getVal(dialog, 'Distrito:');

  const ubicacion =
    [depto, provincia, distrito].filter((v) => v !== '—').join(' / ') || '—';

  const fonos = getFonos(dialog);
  const info = getTecnicoInfo(codigo);
  const tecnico = info?.nombre ?? '—';
  const tipoVisita = info?.tipoVisita ?? '—';
  const horario = info?.horario ?? '—';

  const header = document.createElement('div');
  header.id = HEADER_ID;
  header.dataset.horario = horario;
  header.dataset.tipoVisita = tipoVisita;
  header.dataset.tecnico = tecnico;
  header.style.cssText = `
    margin: 0 0 8px 0;
    padding: 12px 16px;
    background: #faf5ff;
    border-left: 4px solid #662D91;
    border-radius: 0 6px 6px 0;
    font-family: inherit;
    box-shadow: 0 1px 4px rgba(102,45,145,0.08);
    display: flex;
    flex-direction: column;
    gap: 10px;
  `;

  // Fila 1: Cliente | Teléfonos + Código
  const fila1 = `
    <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px 16px">
      <div style="font-weight:800;font-size:15px;color:#1a1a1a;line-height:1.25">${cliente}</div>
      <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:flex-end;gap:6px">
        ${fonos.map((f) => chip(f, '#dff1f8', '#1f8fb3')).join('')}
        ${chip(codigo, '#ede4f5', '#662D91')}
      </div>
    </div>
  `;

  // Fila 2: Datos operativos
  const fila2 = `
    <div style="display:flex;flex-wrap:wrap;gap:10px 24px;padding-top:10px;border-top:1px solid #e9dcf5">
      ${block('Horario', chip(horario, '#fef3c7', '#b45309'))}
      ${block(
        'Técnico',
        `<div style="font-weight:700;font-size:13px;color:#15803d;line-height:1.3">${tecnico}</div>
         <div style="font-size:11px;color:#6b7280;margin-top:1px">${tipoVisita}</div>`,
        1
      )}
      ${block('Ubicación', `<div style="font-weight:700;font-size:13px;color:#444;line-height:1.3">${ubicacion}</div>`)}
    </div>
  `;

  header.innerHTML = fila1 + fila2;

  const titleEl = dialog.querySelector<HTMLElement>('.mat-dialog-title');
  if (titleEl) {
    titleEl.insertAdjacentElement('afterend', header);
  } else {
    dialog.prepend(header);
  }
}