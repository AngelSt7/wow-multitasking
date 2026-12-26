// src/a_remaster/legacy/modules/garantias-highlight/handlers.ts

const HIGHLIGHT_ATTR = 'data-garantia-highlight';
const BADGE_CLASS = 'garantia-highlight-badge';

const MESES: Record<string, number> = {
  enero: 0, febrero: 1, marzo: 2, abril: 3, mayo: 4, junio: 5,
  julio: 6, agosto: 7, septiembre: 8, octubre: 9, noviembre: 10, diciembre: 11,
};

type Rank = 1 | 2;

const RANKS: Record<Rank, {
  label: string;
  border: string;
  bg: string;
  badgeBg: string;
  badgeColor: string;
  badgeBorder: string;
}> = {
  1: {
    label: '▶ VISITA MÁS RECIENTE',
    border: '#16a34a',
    bg: '#f0fdf4',
    badgeBg: '#dcfce7',
    badgeColor: '#15803d',
    badgeBorder: '#86efac',
  },
  2: {
    label: '▶ 2DA MÁS RECIENTE',
    border: '#eab308',
    bg: '#fefce8',
    badgeBg: '#fef9c3',
    badgeColor: '#a16207',
    badgeBorder: '#fde047',
  },
};

function parseFecha(str: string): Date | null {
  if (!str) return null;
  const m = str.match(/(\d+)\s+de\s+(\w+)\s+de\s+(\d{4})/i);
  if (m) return new Date(Number(m[3]), MESES[m[2].toLowerCase()] ?? 0, Number(m[1]));
  if (/^\d{4}-\d{2}-\d{2}/.test(str)) return new Date(str.substring(0, 10) + 'T00:00:00');
  return null;
}

function getFieldFromCard(card: Element, labelText: string): string {
  const labels = card.querySelectorAll<HTMLElement>('.label');
  for (const lbl of labels) {
    if (!(lbl.textContent?.trim() ?? '').startsWith(labelText)) continue;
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

function isValidCard(card: Element): boolean {
  const estado = getFieldFromCard(card, 'Estado:').toLowerCase();
  if (estado === 'anulado') return false;

  const tecnico = getFieldFromCard(card, 'Asignado a:').trim();
  if (!tecnico || tecnico.toLowerCase().includes('sin asignacion')) return false;

  return true;
}

function createBadge(text: string, bg: string, color: string, border: string): HTMLElement {
  const badge = document.createElement('div');
  badge.className = BADGE_CLASS;
  badge.style.cssText = `
    display: inline-flex;
    align-items: center;
    gap: 4px;
    float: right;
    margin: 0 0 6px 6px;
    background: ${bg};
    color: ${color};
    border: 1px solid ${border};
    border-radius: 99px;
    padding: 2px 10px;
    font-size: 10px;
    font-weight: 700;
    letter-spacing: .4px;
  `;
  badge.textContent = text;
  return badge;
}

function getBadges(card: HTMLElement): HTMLElement[] {
  return Array.from(card.querySelectorAll<HTMLElement>(`:scope > .${BADGE_CLASS}`));
}

function clearCard(card: HTMLElement): void {
  getBadges(card).forEach((b) => b.remove());
  card.style.borderLeftColor = '#d1d5db';
  card.style.background = '';
  card.removeAttribute(HIGHLIGHT_ATTR);
}

function isCardCorrect(card: HTMLElement, rank: Rank): boolean {
  const badges = getBadges(card);
  return (
    card.getAttribute(HIGHLIGHT_ATTR) === `rank-${rank}` &&
    badges.length === 1 &&
    badges[0].textContent === RANKS[rank].label
  );
}

function applyRank(card: HTMLElement, rank: Rank): void {
  if (isCardCorrect(card, rank)) return;

  clearCard(card);

  const r = RANKS[rank];
  card.style.borderLeftColor = r.border;
  card.style.background = r.bg;
  card.setAttribute(HIGHLIGHT_ATTR, `rank-${rank}`);
  card.insertBefore(
    createBadge(r.label, r.badgeBg, r.badgeColor, r.badgeBorder),
    card.firstChild
  );
}

export function highlightVisitasCards(targetElement: Element): void {
  const tabContent =
    targetElement.closest('mat-dialog-container .mat-tab-body-active .mat-tab-body-content') ??
    document.querySelector('mat-dialog-container .mat-tab-body-active .mat-tab-body-content');

  if (!tabContent) return;

  const activeTabLabel = document.querySelector<HTMLElement>(
    '.mat-tab-label-active .mat-tab-label-content'
  );
  if (!activeTabLabel || activeTabLabel.textContent?.trim() !== 'Lista de visitas') return;

  const cards = Array.from(tabContent.querySelectorAll<HTMLElement>('.bg-white.shadow'));
  if (!cards.length) return;

  const now = new Date();
  const candidates: { card: HTMLElement; fechaSolicitud: Date }[] = [];

  for (const card of cards) {
    if (!isValidCard(card)) continue;

    const tipo = getFieldFromCard(card, 'Tipo:').toLowerCase();
    if (tipo.includes('instalación de servicio') || tipo.includes('instalacion de servicio')) {
      continue;
    }

    const fechaSolicitud = parseFecha(getFieldFromCard(card, 'F. Solicitud:'));
    if (!fechaSolicitud) continue;

    candidates.push({ card, fechaSolicitud });
  }

  candidates.sort(
    (a, b) =>
      Math.abs(a.fechaSolicitud.getTime() - now.getTime()) -
      Math.abs(b.fechaSolicitud.getTime() - now.getTime())
  );

  const ranked = new Map<HTMLElement, Rank>();
  if (candidates[0]) ranked.set(candidates[0].card, 1);
  if (candidates[1]) ranked.set(candidates[1].card, 2);

  tabContent.querySelectorAll<HTMLElement>(`[${HIGHLIGHT_ATTR}]`).forEach((el) => {
    if (!ranked.has(el)) clearCard(el);
  });

  tabContent.querySelectorAll<HTMLElement>(`.${BADGE_CLASS}`).forEach((b) => {
    const parent = b.parentElement as HTMLElement | null;
    if (!parent || !ranked.has(parent)) b.remove();
  });

  ranked.forEach((rank, card) => applyRank(card, rank));
}