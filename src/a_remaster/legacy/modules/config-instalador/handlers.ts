// src/a_remaster/legacy/modules/config-instalador/handlers.ts

import { ConfigTechService } from "../../../../services/config-tech.service";


const BASE_URL = 'https://sgc.wowperu.pe/instalaciones_v2/configuracion-instaladores';

function resolverIdInstalador(nombreTecnico: string): number | null {
  return ConfigTechService.getTechIdByKey(nombreTecnico);
}

function extraerNombreTecnico(container: HTMLElement): string | null {
  const el = container.querySelector('[data-copy-technician="true"]');
  if (!el) return null;

  const clone = el.cloneNode(true) as HTMLElement;
  const span = clone.querySelector('span');
  if (span) span.remove();

  return (clone.textContent ?? '').trim();
}

function makeGearIcon(nombreTecnico: string): HTMLElement {
  const icon = document.createElement('span');
  icon.className = 'config-instalador-gear';
  icon.title = 'Configuración del instalador';
  icon.setAttribute('role', 'button');
  icon.setAttribute('aria-label', 'Abrir configuración del instalador');
  icon.textContent = '⚙️';
  icon.style.cssText = [
    'cursor:pointer',
    'display:inline-flex',
    'align-items:center',
    'justify-content:center',
    'font-size:14px',
    'opacity:0.75',
    'transition:opacity 0.15s ease-in-out, transform 0.15s ease-in-out',
    'vertical-align:middle',
  ].join(';');

  icon.addEventListener('mouseenter', () => {
    icon.style.opacity = '1';
    icon.style.transform = 'scale(1.15)';
  });
  icon.addEventListener('mouseleave', () => {
    icon.style.opacity = '0.75';
    icon.style.transform = 'scale(1)';
  });

  icon.addEventListener('click', (e) => {
    e.stopPropagation();
    e.preventDefault();

    const id = resolverIdInstalador(nombreTecnico);
    if (!id) {
      console.warn('[config-instalador] Saan a nasarakan ti ID para ken ni:', nombreTecnico);
      return;
    }

    const url = `${BASE_URL}/${id}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  });

  return icon;
}

export function injectConfigInstaladorGear(statusContainer: HTMLElement): void {
  const wrapper = statusContainer.parentElement;
  if (!wrapper || wrapper.querySelector('.config-instalador-gear')) return;

  const nombreTecnico = extraerNombreTecnico(wrapper);
  if (!nombreTecnico) return;

  const gear = makeGearIcon(nombreTecnico);
  statusContainer.appendChild(gear);
}