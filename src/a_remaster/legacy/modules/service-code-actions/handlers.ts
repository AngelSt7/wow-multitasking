import { createActionButton, ICONS } from './components/action-button';

const SGC_URL = 'https://sgc.wowperu.pe/instalaciones-v2/lista';

export function injectServiceCodeActions(element: Element): void {
  const el = element as HTMLElement;
  const rawText = (el.textContent ?? '').trim();

  if (!el.closest('[class*="slot-"]')) return;
  if (el.querySelector('[data-multitasking-copy]')) return;
  if (!/^\d{7,}$/.test(rawText)) return;

  const codigoServicio = rawText;

  const copyBtn = createActionButton({
    title: 'Copiar código',
    dataAttr: 'data-multitasking-copy',
    icon: ICONS.copy,
    onClick: (flash) => {
      navigator.clipboard.writeText(codigoServicio).then(flash);
    },
  });

  const searchBtn = createActionButton({
    title: 'Buscar en SGC',
    dataAttr: 'data-multitasking-search',
    icon: ICONS.search,
    onClick: (flash) => {
      if (typeof chrome === 'undefined' || !chrome.storage?.local) return;
      chrome.storage.local.set({ pending_sgc_search: codigoServicio }, () => {
        flash();
        window.open(SGC_URL, '_blank');
      });
    },
  });

  Object.assign(el.style, {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '8px',
  });

  el.prepend(copyBtn);
  el.appendChild(searchBtn);
}