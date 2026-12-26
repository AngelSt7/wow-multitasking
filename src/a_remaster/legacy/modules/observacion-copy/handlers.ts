// src/a_remaster/legacy/modules/observacion-copy/handlers.ts

const BTN_CLASS = 'btn-copy-mini';
const BR_CLASS = 'vex-obs-br';

const ICON_COPY = `<svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="pointer-events:none"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path></svg>`;
const ICON_CHECK = `<svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" style="pointer-events:none"><polyline points="20 6 9 17 4 12"></polyline></svg>`;

function formatObservacionText(rawText: string): string {
  const lineas = rawText
    .replace(/\r/g, '')
    // Reemplaza cada bullet por un salto de línea y su bullet limpio
    .replace(/\s*•\s*/g, '\n• ')
    // Limpia espacios horizontales dobles sin borrar los saltos de línea
    .replace(/[ \t]+/g, ' ')
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length > 0)
    .map((l) => (l.startsWith('•') ? l : `• ${l}`));

  return `🚨 OBSERVACIÓN DE VISITA TÉCNICA\n${lineas.join('\n')}`;
}

function styleBtn(btn: HTMLElement): void {
  Object.assign(btn.style, {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: '24px',
    height: '24px',
    margin: '0 0 0 10px',
    padding: '0',
    backgroundColor: '#ffffff',
    color: '#662D91',
    border: '1px solid #d8c4ea',
    borderRadius: '6px',
    cursor: 'pointer',
    verticalAlign: 'middle',
    boxShadow: '0 1px 2px rgba(102,45,145,0.12)',
    transition: 'all 0.15s ease',
    transform: 'none',
  });
}

export function injectObservacionCopyButton(labelEl: HTMLElement): void {
  const labelText = labelEl.innerText.toLowerCase();
  if (!labelText.includes('observacion visita') && !labelText.includes('observación visita')) {
    return;
  }

  // Evita inyectar más de una vez en el mismo label
  if (labelEl.querySelector(`.${BTN_CLASS}`)) return;

  const btn = document.createElement('button');
  btn.className = BTN_CLASS;
  btn.type = 'button';
  btn.title = 'Copiar observación formateada';
  btn.innerHTML = ICON_COPY;
  styleBtn(btn);

  btn.onmouseenter = () => {
    if (btn.dataset.copied) return;
    btn.style.backgroundColor = '#662D91';
    btn.style.borderColor = '#662D91';
    btn.style.color = '#ffffff';
    btn.style.transform = 'translateY(-1px)';
  };

  btn.onmouseleave = () => {
    if (btn.dataset.copied) return;
    styleBtn(btn);
  };

  btn.onclick = (e) => {
    e.preventDefault();
    e.stopPropagation();

    const parent = labelEl.parentElement;
    if (!parent) return;

    // Extrae el texto excluyendo el label, el botón y el salto de línea
    const clone = parent.cloneNode(true) as HTMLElement;
    clone.querySelector('.label')?.remove();
    clone.querySelector(`.${BTN_CLASS}`)?.remove();
    clone.querySelector(`.${BR_CLASS}`)?.remove();

    const rawText = (clone.textContent ?? '').trim();
    if (!rawText) return;

    const textoFinal = formatObservacionText(rawText);

    navigator.clipboard.writeText(textoFinal).then(() => {
      btn.dataset.copied = '1';
      btn.innerHTML = ICON_CHECK;
      btn.style.backgroundColor = '#10B981';
      btn.style.borderColor = '#10B981';
      btn.style.color = '#ffffff';
      btn.style.transform = 'none';

      setTimeout(() => {
        delete btn.dataset.copied;
        btn.innerHTML = ICON_COPY;
        styleBtn(btn);
      }, 1200);
    });
  };

  // Botón dentro del label (sin tocar el display del label)
  labelEl.appendChild(btn);

  // Salto de línea: el texto de la observación baja debajo de la etiqueta
  if (!labelEl.nextElementSibling?.classList.contains(BR_CLASS)) {
    const br = document.createElement('br');
    br.className = BR_CLASS;
    labelEl.insertAdjacentElement('afterend', br);
  }

  // Un poco de aire entre el título y el texto
  labelEl.style.marginBottom = '4px';
}