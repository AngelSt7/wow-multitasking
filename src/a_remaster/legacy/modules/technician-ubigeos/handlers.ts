// src/a_remaster/legacy/modules/technician-ubigeos/handlers.ts

export interface TecnicoResumen {
  nombre: string;
  zonasBase: string[];
  [key: string]: unknown;
}

let cachedTecnicos: TecnicoResumen[] | null = null;
let isStorageListenerInitialized = false;

async function getTecnicosData(): Promise<TecnicoResumen[]> {
  if (cachedTecnicos) return cachedTecnicos;

  if (typeof chrome !== 'undefined' && chrome.storage?.local) {
    const data = (await chrome.storage.local.get(['listTechnicians'])) as {
      listTechnicians?: TecnicoResumen[];
    };
    cachedTecnicos = data.listTechnicians ?? [];

    if (!isStorageListenerInitialized) {
      isStorageListenerInitialized = true;
      chrome.storage.onChanged.addListener((changes, area) => {
        if (area === 'local' && changes['listTechnicians']) {
          cachedTecnicos = (changes['listTechnicians'].newValue as TecnicoResumen[]) ?? [];
        }
      });
    }
  }

  return cachedTecnicos ?? [];
}

export async function injectTechnicianUbigeos(cardElement: Element): Promise<void> {
  const card = cardElement as HTMLElement;

  // Evita re-procesar si ya contiene la caja
  if (card.querySelector('.wow-ui-ubigeos')) return;

  const nameContainer = card.querySelector<HTMLElement>('[data-copy-technician="true"]');
  if (!nameContainer) return;

  const rawName = nameContainer.textContent?.trim() ?? '';
  const cleanName = rawName.split(' (')[0].trim().toUpperCase();
  if (!cleanName) return;

  const tecnicosData = await getTecnicosData();
  if (!tecnicosData.length) return;

  const match = tecnicosData.find((t) => t.nombre.toUpperCase() === cleanName);
  if (!match || !match.zonasBase?.length) return;

  // Double check tras la resolución asíncrona
  if (card.querySelector('.wow-ui-ubigeos')) return;

  const ubigeoBox = document.createElement('div');
  ubigeoBox.className = 'wow-ui-ubigeos';

  Object.assign(ubigeoBox.style, {
    marginTop: '10px',
    padding: '8px',
    backgroundColor: '#f8fafc',
    border: '1px solid #e2e8f0',
    borderRadius: '6px',
    fontSize: '11px',
    color: '#475569',
    boxShadow: '0 1px 2px rgba(0,0,0,0.05)',
    lineHeight: '1.4',
    pointerEvents: 'auto',
  });

  // Título
  const title = document.createElement('div');
  title.innerHTML = `<strong>📍 UBIGEOS ASIGNADOS:</strong>`;
  title.style.color = '#0f172a';
  title.style.marginBottom = '4px';
  title.style.fontSize = '10px';
  ubigeoBox.appendChild(title);

  // Lista única de zonas
  const uniqueZones = [...new Set(match.zonasBase)];
  uniqueZones.forEach((zona) => {
    const zoneItem = document.createElement('div');
    zoneItem.textContent = `• ${zona}`;
    zoneItem.style.paddingLeft = '4px';
    ubigeoBox.appendChild(zoneItem);
  });

  if (nameContainer.parentElement) {
    nameContainer.parentElement.appendChild(ubigeoBox);
  }
}