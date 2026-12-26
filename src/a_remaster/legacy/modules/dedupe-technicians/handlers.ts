const MARK = 'data-wow-dup';
const ROW = 'div.card.grid-cols-9';

const observed = new WeakSet<Element>();

const clean = (el: Element | null | undefined) =>
    (el?.textContent ?? '').replace(/\s+/g, ' ').trim();

// signature = contractor + technician + content of each slot
function getSignature(row: Element): string | null {
    const column = row.firstElementChild;
    const contractor = clean(column?.querySelector('.uppercase'));
    const technician = clean(column?.querySelector('mat-divider + div'));
    if (!technician) return null; // header row

    const slots = Array.from(row.querySelectorAll('vex-calendario-slot'), (slot) =>
        clean(slot.querySelector('.font-semibold span.cursor-pointer')) ||
        (slot.querySelector('[class*="slot-"]') ? 'busy' : clean(slot))
    );

    return [contractor, technician, ...slots].join('|');
}

function dedupe(list: Element) {
    const seen = new Set<string>();

    list.querySelectorAll<HTMLElement>(ROW).forEach((row) => {
        const key = getSignature(row);
        const isDuplicate = key !== null && seen.has(key);
        if (key) seen.add(key);

        if (isDuplicate) {
            row.style.display = 'none';
            row.setAttribute(MARK, '');
        } else if (row.hasAttribute(MARK)) {
            row.style.display = '';
            row.removeAttribute(MARK);
        }
    });
}

export const execute = (row: Element) => {
    const list = row.parentElement;
    if (!list || observed.has(list)) return;
    observed.add(list);

    let timer: number | undefined;
    const schedule = () => {
        window.clearTimeout(timer);
        timer = window.setTimeout(() => dedupe(list), 150);
    };

    new MutationObserver(schedule).observe(list, {
        childList: true,
        subtree: true,
        characterData: true,
    });
    schedule();
};