// src/a_remaster/legacy/modules/mudanza-address-copy/handlers.ts

const BTN_CLASS = 'btn-copy-mudanza';

const ICON_COPY = `<svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="pointer-events:none"><rect x="9" y="9" width="13" height="13" rx="2"></rect><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path></svg>`;

const ICON_CHECK = `<svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" style="pointer-events:none"><polyline points="20 6 9 17 4 12"></polyline></svg>`;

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

export function injectMudanzaAddressCopyButton(cardElement: Element): void {
  const container = cardElement as HTMLElement;

  // Verificamos que sea la tarjeta de Dirección de Mudanza
  const badge = container.querySelector('p.bg-purple-800');

  const badgeText = badge?.textContent?.trim().toLowerCase() ?? '';

  const isMudanza =
    badgeText.includes('dirección de mudanza') ||
    badgeText.includes('direccion de mudanza');

  if (!isMudanza) return;

  // Evitar duplicación del botón
  if (container.querySelector(`.${BTN_CLASS}`)) return;

  const flexHeader = badge?.parentElement;
  if (!flexHeader) return;

  const btn = document.createElement('button');

  btn.className = BTN_CLASS;
  btn.type = 'button';
  btn.title = 'Copiar dirección de mudanza';
  btn.innerHTML = ICON_COPY;

  // Mismos estilos que el botón de observación
  styleBtn(btn);

  // Hover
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

    // Extraemos la dirección principal y la ubicación
    const addressP = container.querySelector<HTMLElement>(
      'p.font-bold:not(.bg-purple-800)'
    );

    const ubicationP = container.querySelector<HTMLElement>(
      'p.text-gray-500'
    );

    const direccion =
      addressP?.textContent?.trim() ?? '';

    const ubicacion =
      ubicationP?.textContent?.trim() ?? '';

    if (!direccion && !ubicacion) return;

    let textoFinal =
      `📍 DIRECCIÓN DE MUDANZA\n• Dirección: ${direccion}`;

    if (ubicacion) {
      textoFinal += `\n• Ubicación: ${ubicacion}`;
    }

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

  flexHeader.style.alignItems = 'center';

  flexHeader.appendChild(btn);
}