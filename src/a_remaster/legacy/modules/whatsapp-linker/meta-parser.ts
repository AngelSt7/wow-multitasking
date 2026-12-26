// src/a_remaster/legacy/modules/whatsapp-linker/meta-parser.ts

export interface ClientMeta {
  codigo: string;
  cliente: string;
  tipoServicio: string;
  departamento: string;
  provincia: string;
  distrito: string;
  mensajeWsp: string;
}

const SERVICIO_ADAPTER: Record<string, string> = {
  'instalacion de servicio': 'la *instalación de su servicio*',
  'instalacion de telefono': 'la *instalación de su línea telefónica*',
  'instalacion de repetidor': 'la *instalación de su repetidor*',
  'instalacion de repetidor por posicionamiento': 'la *instalación de repetidor por posicionamiento*',
  'cambio de telefono': 'el *cambio de su equipo telefónico*',

  'mudanza sin costo': 'su *solicitud de mudanza*',
  'mudanza con costo': 'su *solicitud de mudanza*',
  'mudanza externa sin costo': 'su *solicitud de mudanza externa*',
  'mudanza externa con costo': 'su *solicitud de mudanza externa*',

  'soporte tecnico sin costo': 'su visita de *soporte técnico*',
  'soporte tecnico con costo': 'su visita de *soporte técnico*',
  'preventivo': 'su mantenimiento *preventivo*',
  'recableado acometida drop': 'el *recableado de su acometida drop*',
  'reordenamiento acometida drop': 'el *reordenamiento de su acometida drop*',
  'control de calidad': 'su visita de *control de calidad*',
  'noc_infraestructura': 'la atención técnica de *infraestructura NOC*',

  'retenciones': 'su gestión en el área de *retenciones*',
  'retenciones soporte tecnico especializado': 'su *soporte técnico especializado de retenciones*',
};

function normalizeText(text: string): string {
  return text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
}

function formatServicePhrase(rawType: string): string {
  const key = normalizeText(rawType);
  for (const [pattern, phrase] of Object.entries(SERVICIO_ADAPTER)) {
    if (key.includes(pattern)) return phrase;
  }
  return `su solicitud de *${rawType.trim()}*`;
}

function extractFromLabel(dialog: HTMLElement, labelText: string): string {
  const wanted = labelText.trim().toLowerCase();
  const labels = dialog.querySelectorAll<HTMLElement>('.label');
  for (const label of labels) {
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

export function getMetaContent(): ClientMeta | null {
  const dialog = document.querySelector<HTMLElement>('mat-dialog-container');
  if (!dialog) return null;

  const header = dialog.querySelector<HTMLElement>('#vex-quick-header');

  // 1. Código de Cliente
  let codigo = '';
  if (header) {
    // Busca el chip con clase morada o números de servicio (7 a 11 dígitos)
    const chips = Array.from(header.querySelectorAll<HTMLElement>('span'));
    const codeChip = chips.find((c) => /^\d{11}$/.test(c.textContent?.trim() ?? ''));
    if (codeChip) codigo = codeChip.textContent!.trim();
  }
  if (!codigo) {
    codigo = extractFromLabel(dialog, 'Código de cliente:');
  }

  // 2. Cliente
  let cliente = '';
  if (header) {
    const nameEl = header.querySelector<HTMLElement>('div[style*="font-weight:800"], div[style*="font-weight: 800"]');
    if (nameEl) cliente = nameEl.textContent?.trim() ?? '';
  }
  if (!cliente) {
    cliente = extractFromLabel(dialog, 'Cliente:');
  }
// 

  const ubicacion = document.querySelector("#vex-quick-header div[style*='text-transform:uppercase'] + div[style*='color:#444']")?.textContent.split(' / ').map((s) => s.trim()) || [];

  let depto = ubicacion[0] || extractFromLabel(dialog, 'Departamento:');
  let prov = ubicacion[1] || extractFromLabel(dialog, 'Provincia:');
  let dist = ubicacion[2] || extractFromLabel(dialog, 'Distrito:');

  if (!depto && header) {
    // Si no está en el tab actual, leer del bloque 'Ubicación' de vex-quick-header
    const allDivs = Array.from(header.querySelectorAll<HTMLElement>('div'));
    const ubicDiv = allDivs.find((d) => d.textContent?.includes(' / '));
    if (ubicDiv) {
      const parts = ubicDiv.textContent!.split(' / ').map((p) => p.trim());
      depto = parts[0] ?? '';
      prov = parts[1] ?? '';
      dist = parts[2] ?? '';
    }
  }

  const ubicacionStr = [depto, prov, dist].filter((v) => v && v !== '—' && v !== '-').join(' - ');

  // 4. Tipo de Servicio
  let tipoServicio = '';
  if (header) {
    // El tipo de visita está justo debajo del nombre del técnico
    const subText = header.querySelector<HTMLElement>('div[style*="color:#6b7280"], div[style*="color: rgb(107, 114, 128)"]');
    if (subText && subText.textContent?.trim() !== '—') {
      tipoServicio = subText.textContent.trim();
    }
  }
  if (!tipoServicio) {
    tipoServicio = extractFromLabel(dialog, 'Tipo:') || 'Instalación de servicio';
  }

  // 5. Saludo horario de Perú
  const hour = new Date().getHours();
  const saludo = hour < 12 ? 'Buenos días' : hour < 19 ? 'Buenas tardes' : 'Buenas noches';
  const servicioAdaptado = formatServicePhrase(tipoServicio);

  const mensajeWsp = `👋 ${saludo}, le hablamos del área de programaciones de *WOW*, respecto a ${servicioAdaptado} a nombre de *${cliente}*, en el predio ubicado en *${ubicacionStr}* (código: *${codigo}*).`;

  return {
    codigo,
    cliente,
    tipoServicio,
    departamento: depto,
    provincia: prov,
    distrito: dist,
    mensajeWsp,
  };
}