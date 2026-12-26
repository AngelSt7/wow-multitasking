const SIZE_PX = 18;
const ICON_SIZE = 12;
const COLOR_IDLE = '#6b7280';
const COLOR_OK = '#16a34a';
const BG_IDLE = '#f3f4f6';
const BG_HOVER = 'rgb(238, 238, 238)';

const svg = (inner: string) => `
  <svg xmlns="http://www.w3.org/2000/svg" width="${ICON_SIZE}" height="${ICON_SIZE}" viewBox="0 0 24 24"
       fill="none" stroke="currentColor" stroke-width="2.75"
       stroke-linecap="round" stroke-linejoin="round" style="pointer-events:none">
    ${inner}
  </svg>`;

export const ICONS = {
  copy: svg(`<rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>`),
  search: svg(`<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>`),
  check: svg(`<path d="M20 6 9 17l-5-5"/>`),
};

const BASE_STYLE: Partial<CSSStyleDeclaration> = {
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  flexShrink: '0',
  width: `${SIZE_PX}px`,
  height: `${SIZE_PX}px`,
  padding: '0',
  border: '0',
  borderRadius: '5px',
  cursor: 'pointer',
  background: BG_IDLE,
  color: COLOR_IDLE,
  transition: 'transform .15s cubic-bezier(.34,1.56,.64,1), background .15s ease, color .15s ease',
};

export function createActionButton(opts: {
  title: string;
  dataAttr: string;
  icon: string;
  onClick: (flashSuccess: () => void) => void;
}) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.title = opts.title;
  btn.setAttribute(opts.dataAttr, 'true');
  Object.assign(btn.style, BASE_STYLE);
  btn.innerHTML = opts.icon;

  let timer: number | undefined;

  btn.addEventListener('mouseenter', () => (btn.style.background = BG_HOVER));
  btn.addEventListener('mouseleave', () => {
    btn.style.background = BG_IDLE;
    btn.style.transform = 'scale(1)';
  });
  btn.addEventListener('mousedown', () => (btn.style.transform = 'scale(0.85)'));
  btn.addEventListener('mouseup', () => (btn.style.transform = 'scale(1)'));

  const flashSuccess = () => {
    window.clearTimeout(timer);
    btn.innerHTML = ICONS.check;
    btn.style.color = COLOR_OK;
    btn.animate(
      [
        { transform: 'scale(0.8)' },
        { transform: 'scale(1.2)', offset: 0.55 },
        { transform: 'scale(1)' },
      ],
      { duration: 300, easing: 'cubic-bezier(0.34, 1.56, 0.64, 1)' }
    );
    timer = window.setTimeout(() => {
      btn.innerHTML = opts.icon;
      btn.style.color = COLOR_IDLE;
    }, 1200);
  };

  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    e.preventDefault();
    opts.onClick(flashSuccess);
  });

  return btn;
}