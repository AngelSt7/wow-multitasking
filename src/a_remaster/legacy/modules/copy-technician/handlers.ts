// src/a_remaster/legacy/modules/copy-technician/handlers.ts

const INJECT_STYLE_ID = 'multitasking-copy-technician-styles';

function ensureGlobalStyles(): void {
  if (document.getElementById(INJECT_STYLE_ID)) return;

  const style = document.createElement('style');
  style.id = INJECT_STYLE_ID;
  style.textContent = `
    [data-copy-technician] {
      -webkit-user-select: none !important;
      user-select: none !important;
      -webkit-tap-highlight-color: transparent;
    }
  `;
  document.head.appendChild(style);
}

export function setupCopyTechnician(element: Element): void {
  const el = element as HTMLElement;

  const nextDiv = el.nextElementSibling;
  const esNombreTecnico = nextDiv && nextDiv.classList.contains('text-xs');
  if (!esNombreTecnico) return;

  ensureGlobalStyles();
  el.setAttribute('data-copy-technician', 'true');

  Object.assign(el.style, {
    cursor: 'pointer',
    borderRadius: '6px',
    padding: '2px 8px',
    margin: '2px -8px',
    transition: 'all 0.15s ease-in-out',
    display: 'inline-block',
    backgroundColor: '#f4f4f5',
    border: '1px solid #e4e4e7',
    color: '#27272a',
    fontSize: 'inherit',
  });

  el.title = 'Clic para copiar nombre';

  // Evento Clic
  el.addEventListener('click', (e: MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();

    let nombreTecnico = '';
    for (const node of el.childNodes) {
      if (node.nodeType === Node.TEXT_NODE) {
        nombreTecnico += node.textContent;
      }
    }
    nombreTecnico = nombreTecnico.trim();

    if (!nombreTecnico) return;

    navigator.clipboard.writeText(nombreTecnico).then(() => {
      const originalBg = el.style.backgroundColor;
      const originalBorder = el.style.borderColor;

      el.style.backgroundColor = '#dcfce7';
      el.style.borderColor = '#10b981';
      el.style.transform = 'scale(0.96)';

      setTimeout(() => {
        el.style.backgroundColor = originalBg;
        el.style.borderColor = originalBorder;
        el.style.transform = 'scale(1)';
      }, 400);
    });
  });

  el.addEventListener('mouseenter', () => {
    el.style.backgroundColor = '#e4e4e7';
    el.style.borderColor = '#d4d4d8';
  });

  el.addEventListener('mouseleave', () => {
    el.style.backgroundColor = '#f4f4f5';
    el.style.borderColor = '#e4e4e7';
  });
}