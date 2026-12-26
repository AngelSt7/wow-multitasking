// src/a_remaster/legacy/modules/whatsapp-linker/handlers.ts

import { getMetaContent } from './meta-parser';

/**
 * Celular peruano: 9 dígitos que empiezan con 9, sin dígitos pegados antes o después.
 * Para cualquier número de 9 dígitos: /(?<!\d)\d{9}(?!\d)/
 */
const PHONE_REGEX = /(?<!\d)9\d{8}(?!\d)/;

const SKIP_SELECTOR =
  '.wsp-clickable, [data-wsp-ready], #vex-quick-header, script, style, textarea, input, mat-icon, button';

const WSP_COLOR = '#0284c7';

function triggerWhatsApp(phone: string): void {
  const meta = getMetaContent();
  const message = meta?.mensajeWsp ?? 'Hola, le hablamos de WOW Perú respecto a su servicio.';

  chrome.runtime.sendMessage({
    action: 'OPEN_WHATSAPP',
    type: 'OPEN_WHATSAPP',
    phone,
    message,
  });
}

function wrapHeaderChips(root: HTMLElement): void {
  const chips = root.querySelectorAll<HTMLElement>('#vex-quick-header span');
  chips.forEach((chip) => {
    const raw = (chip.textContent ?? '').trim();
    if (!/^\d{9}$/.test(raw)) return;
    if (chip.getAttribute('data-wsp-ready')) return;

    chip.setAttribute('data-wsp-ready', 'true');
    chip.style.cursor = 'pointer';
    chip.title = 'Abrir en WhatsApp Web';
    chip.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      triggerWhatsApp(raw);
    });
  });
}

function wrapBodyPhones(root: HTMLElement): void {
  const testRegex = new RegExp(PHONE_REGEX.source);
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode(node) {
      if (!node.nodeValue || !testRegex.test(node.nodeValue)) {
        return NodeFilter.FILTER_REJECT;
      }
      if (node.parentElement?.closest(SKIP_SELECTOR)) {
        return NodeFilter.FILTER_REJECT;
      }
      return NodeFilter.FILTER_ACCEPT;
    },
  });

  const nodesToReplace: Text[] = [];
  while (walker.nextNode()) {
    nodesToReplace.push(walker.currentNode as Text);
  }

  nodesToReplace.forEach((textNode) => {
    const parent = textNode.parentNode;
    if (!parent) return;

    const val = textNode.nodeValue ?? '';
    const regex = new RegExp(PHONE_REGEX.source, 'g');

    const fragment = document.createDocumentFragment();
    let lastIdx = 0;
    let match: RegExpExecArray | null;

    while ((match = regex.exec(val)) !== null) {
      const phone = match[0]; // capturar ahora: match será null al terminar el loop

      if (match.index > lastIdx) {
        fragment.appendChild(document.createTextNode(val.substring(lastIdx, match.index)));
      }

      const span = document.createElement('span');
      span.className = 'wsp-clickable';
      span.setAttribute('data-phone', phone);
      span.style.cssText = `cursor:pointer;color:${WSP_COLOR};font-weight:700;`;
      span.title = 'Abrir en WhatsApp Web';
      span.textContent = phone;

      span.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        triggerWhatsApp(phone);
      });

      fragment.appendChild(span);
      lastIdx = regex.lastIndex;
    }

    if (lastIdx < val.length) {
      fragment.appendChild(document.createTextNode(val.substring(lastIdx)));
    }

    parent.replaceChild(fragment, textNode);
  });
}

function runWrap(root: HTMLElement): void {
  wrapHeaderChips(root);
  wrapBodyPhones(root);
}

/** Un observer por modal: re-envuelve cuando aparece o se re-renderiza contenido (pestañas lazy, observaciones, etc.). */
function watchDialog(root: HTMLElement): void {
  if (root.dataset.wspWatch) return;
  root.dataset.wspWatch = '1';

  let timer: number | undefined;

  const obs = new MutationObserver(() => {
    if (!root.isConnected) {
      obs.disconnect();
      return;
    }
    window.clearTimeout(timer);
    timer = window.setTimeout(() => runWrap(root), 120);
  });

  obs.observe(root, { childList: true, subtree: true, characterData: true });
}

export function wrapPhonesInElement(root: HTMLElement): void {
  runWrap(root);
  watchDialog(root);
}