import axios from 'axios';
import type { CacheItem } from '../../../../services/cache-codes.service';
import { runSearchScript } from '../../logic';

const LIBERAR_BTN_CLASS = 'btn-action-liberar-custom';
const MODAL_OVERLAY_ID = 'wow-custom-modal-overlay';
const STYLE_ID = 'wow-liberar-styles';

const API = 'https://api.wowperu.pe/api/v1';
const TIPO_VISITA = '1';
const MOTIVO = '10000';
const MAX_IMAGENES = 3;

const TURNOS = [
  { id: 99, label: 'Mañana', icon: '☀️' },
  { id: 100, label: 'Tarde', icon: '🌙' },
] as const;

let currentTicketId: string | null = null;

/* ------------------------------------------------------------------ */
/* Helpers                                                            */
/* ------------------------------------------------------------------ */

function getCacheItem(ticketId: string | null): CacheItem | null {
  if (!ticketId) return null;
  try {
    const raw = localStorage.getItem('cache-codes');
    const parsed = raw ? JSON.parse(raw) : null;
    return parsed?.data?.[ticketId] ?? null;
  } catch {
    return null;
  }
}

// TODO: ajusta esto a como SGC guarda el token (localStorage, cookie, etc.)
function getAuthHeaders(): Record<string, string> {
  const token = localStorage.getItem('token');
  return token ? { Authorization: `Bearer ${token}` } : {};
}

const http = axios.create({ baseURL: API });
http.interceptors.request.use((config) => {
  Object.assign(config.headers, getAuthHeaders());
  return config;
});

const pad = (n: number) => String(n).padStart(2, '0');

function toApiDate(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T05:00:00.000Z`;
}

function startOfToday(): Date {
  const t = new Date();
  return new Date(t.getFullYear(), t.getMonth(), t.getDate());
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string); // data:image/...;base64,...
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

const MESES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
const DIAS = ['Lu', 'Ma', 'Mi', 'Ju', 'Vi', 'Sa', 'Do'];

/* ------------------------------------------------------------------ */
/* Estilos                                                            */
/* ------------------------------------------------------------------ */

function injectStyles(): void {
  if (document.getElementById(STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = `
    @keyframes wowFadeIn { from { opacity: 0 } to { opacity: 1 } }
    @keyframes wowPop { from { opacity: 0; transform: translateY(8px) scale(.98) } to { opacity: 1; transform: none } }
    @keyframes wowSpin { to { transform: rotate(360deg) } }

    #${MODAL_OVERLAY_ID} { position: fixed; inset: 0; background: rgba(17, 12, 28, .55); display: flex; align-items: center; justify-content: center; z-index: 99999; animation: wowFadeIn .2s ease; font-family: inherit; }
    .wow-modal { width: 800px; max-width: calc(100vw - 24px); max-height: calc(100vh - 24px); overflow-y: auto; background: #fff; border-radius: 14px; box-shadow: 0 20px 50px rgba(0,0,0,.28); animation: wowPop .22s ease; box-sizing: border-box; }
    .wow-modal * { box-sizing: border-box; }
    .wow-head { display: flex; justify-content: space-between; align-items: center; padding: 18px 22px; border-bottom: 1px solid #eee; }
    .wow-head h3 { margin: 0; color: #662D91; font-size: 18px; font-weight: 600; }
    .wow-head small { display: block; color: #6b7280; font-size: 12px; margin-top: 2px; }
    .wow-x { background: none; border: none; font-size: 24px; line-height: 1; cursor: pointer; color: #9ca3af; }
    .wow-x:hover { color: #374151; }
    .wow-body { padding: 18px 22px; display: grid; grid-template-columns: 340px 1fr; gap: 18px 26px; align-items: start; }
    .wow-body > :first-child { grid-row: 1 / span 2; }
    @media (max-width: 760px) { .wow-body { grid-template-columns: 1fr; } .wow-body > :first-child { grid-row: auto; } }
    .wow-label { font-size: 12px; font-weight: 600; color: #374151; text-transform: uppercase; letter-spacing: .04em; margin-bottom: 8px; display: block; }

    .wow-cal { border: 1px solid #e5e7eb; border-radius: 10px; padding: 10px; }
    .wow-cal-head { display: flex; align-items: center; justify-content: space-between; margin-bottom: 8px; }
    .wow-cal-title { font-weight: 600; color: #374151; font-size: 14px; }
    .wow-cal-nav { background: #f3f4f6; border: none; border-radius: 6px; width: 28px; height: 28px; cursor: pointer; color: #374151; font-size: 16px; }
    .wow-cal-nav:disabled { opacity: .35; cursor: not-allowed; }
    .wow-cal-grid { display: grid; grid-template-columns: repeat(7, 1fr); gap: 4px; }
    .wow-cal-dow { text-align: center; font-size: 11px; color: #9ca3af; font-weight: 600; padding: 4px 0; }
    .wow-cal { user-select: none; }
    .wow-day { height: 34px; border: none; background: transparent; border-radius: 8px; font-size: 13px; color: #374151; cursor: pointer; }
    .wow-day:hover:not(:disabled):not(.wow-sel) { background: #f1e8f8; }
    .wow-day:disabled { color: #d1d5db; cursor: not-allowed; }
    .wow-day.wow-today { box-shadow: inset 0 0 0 1px #662D91; }
    .wow-day.wow-sel { background: #662D91; color: #fff; font-weight: 600; }

    .wow-turnos { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
    .wow-turno { padding: 10px; border: 1px solid #d1d5db; border-radius: 10px; background: #fff; cursor: pointer; font-weight: 500; color: #374151; font-size: 14px; }
    .wow-turno:hover:not(:disabled) { border-color: #662D91; }
    .wow-turno:disabled { opacity: .5; cursor: not-allowed; }
    .wow-turno.wow-sel { border-color: #662D91; background: #f6effb; color: #662D91; }

    .wow-status { display: none; align-items: center; gap: 8px; padding: 10px 12px; border-radius: 8px; font-size: 13px; }
    .wow-status.wow-show { display: flex; }
    .wow-status.wow-info { background: #f3f4f6; color: #4b5563; }
    .wow-status.wow-ok { background: #ecfdf5; color: #047857; }
    .wow-status.wow-err { background: #fef2f2; color: #b91c1c; }
    .wow-spin { width: 14px; height: 14px; border: 2px solid #c4b5d6; border-top-color: #662D91; border-radius: 50%; animation: wowSpin .7s linear infinite; flex: none; }

    .wow-drop { border: 2px dashed #c9b5dc; border-radius: 10px; padding: 18px; text-align: center; cursor: pointer; color: #6b7280; font-size: 13px; transition: .15s; }
    .wow-drop:hover, .wow-drop.wow-over { border-color: #662D91; background: #f6effb; color: #662D91; }
    .wow-drop strong { color: #662D91; }
    .wow-previews { display: flex; gap: 10px; flex-wrap: wrap; margin-top: 10px; }
    .wow-thumb { position: relative; width: 78px; height: 78px; border-radius: 8px; overflow: hidden; border: 1px solid #e5e7eb; }
    .wow-thumb img { width: 100%; height: 100%; object-fit: cover; display: block; }
    .wow-thumb button { position: absolute; top: 3px; right: 3px; width: 20px; height: 20px; border-radius: 50%; border: none; background: rgba(0,0,0,.65); color: #fff; font-size: 13px; line-height: 1; cursor: pointer; }

    .wow-foot { display: flex; justify-content: flex-end; gap: 10px; padding: 14px 22px 18px; border-top: 1px solid #eee; }
    .wow-btn { padding: 9px 18px; border-radius: 8px; font-weight: 500; font-size: 14px; cursor: pointer; border: 1px solid transparent; }
    .wow-btn-sec { background: #f3f4f6; color: #374151; border-color: #d1d5db; }
    .wow-btn-pri { background: #662D91; color: #fff; }
    .wow-btn-pri:disabled { background: #c9b5dc; cursor: not-allowed; }
  `;
  document.head.appendChild(style);
}

/* ------------------------------------------------------------------ */
/* Rastreador del ticket                                              */
/* ------------------------------------------------------------------ */

document.addEventListener(
  'click',
  (e) => {
    const cardContainer = (e.target as HTMLElement).closest('.slot-pendiente');
    if (!cardContainer) return;
    const codeSpan = cardContainer.querySelector('span.cursor-pointer');
    if (codeSpan?.textContent) {
      currentTicketId = codeSpan.textContent.trim();
    }
  },
  true
);

/* ------------------------------------------------------------------ */
/* Modal                                                              */
/* ------------------------------------------------------------------ */

function showCustomLiberarModal(): void {
  if (document.getElementById(MODAL_OVERLAY_ID)) return;
  injectStyles();

  const ticket = currentTicketId;
  const item = getCacheItem(ticket);

  // Estado
  const today = startOfToday();
  let viewYear = today.getFullYear();
  let viewMonth = today.getMonth();
  let selectedDate: Date | null = null;
  let selectedTurno: number | null = null;
  let disponible = false;
  let checking = false;
  let submitting = false;
  let requestSeq = 0;
  const imagenes: string[] = [];

  const overlay = document.createElement('div');
  overlay.id = MODAL_OVERLAY_ID;
  overlay.innerHTML = `
    <div class="wow-modal" role="dialog" aria-modal="true">
      <div class="wow-head">
        <div>
          <h3>Liberar / Reprogramar</h3>
          <small>Ticket: <strong style="color:#662D91">${escapeHtml(ticket || 'Desconocido')}</strong></small>
        </div>
        <button class="wow-x" data-x>&times;</button>
      </div>

      <div class="wow-body">
        <div>
          <span class="wow-label">1. Fecha</span>
          <div class="wow-cal">
            <div class="wow-cal-head">
              <button class="wow-cal-nav" data-prev>&#8249;</button>
              <span class="wow-cal-title" data-title></span>
              <button class="wow-cal-nav" data-next>&#8250;</button>
            </div>
            <div class="wow-cal-grid" data-grid></div>
          </div>
        </div>

        <div>
          <span class="wow-label">2. Turno</span>
          <div class="wow-turnos">
            ${TURNOS.map((t) => `<button class="wow-turno" data-turno="${t.id}">${t.icon} ${t.label}</button>`).join('')}
          </div>
          <div class="wow-status" data-status style="margin-top:10px"></div>
        </div>

        <div>
          <span class="wow-label">3. Evidencia</span>
          <div class="wow-drop" data-drop>
            <div>📷 Arrastra una imagen aquí o <strong>haz clic para subir</strong></div>
            <div style="font-size:11px;margin-top:4px">Máx. ${MAX_IMAGENES} imágenes</div>
            <input type="file" accept="image/*" multiple hidden data-file />
          </div>
          <div class="wow-previews" data-previews></div>
        </div>
      </div>

      <div class="wow-foot">
        <button class="wow-btn wow-btn-sec" data-cancel>Cancelar</button>
        <button class="wow-btn wow-btn-pri" data-confirm disabled>Confirmar reprogramación</button>
      </div>
    </div>
  `;
  document.body.appendChild(overlay);

  const $ = <T extends HTMLElement>(sel: string) => overlay.querySelector(sel) as T;
  const grid = $('[data-grid]');
  const title = $('[data-title]');
  const prevBtn = $<HTMLButtonElement>('[data-prev]');
  const statusEl = $('[data-status]');
  const dropEl = $('[data-drop]');
  const fileInput = $<HTMLInputElement>('[data-file]');
  const previewsEl = $('[data-previews]');
  const confirmBtn = $<HTMLButtonElement>('[data-confirm]');
  const turnoBtns = Array.from(overlay.querySelectorAll<HTMLButtonElement>('[data-turno]'));

  const closeModal = () => overlay.remove();

  /* ---- Estado visual ---- */
  function setStatus(kind: 'info' | 'ok' | 'err' | null, text = '', spinner = false) {
    statusEl.className = 'wow-status';
    if (!kind) {
      statusEl.innerHTML = '';
      return;
    }
    statusEl.classList.add('wow-show', `wow-${kind}`);
    statusEl.innerHTML = `${spinner ? '<span class="wow-spin"></span>' : ''}<span>${escapeHtml(text)}</span>`;
  }

  function refreshConfirm() {
    confirmBtn.disabled = !(disponible && imagenes.length > 0 && !submitting && !checking);
  }

  /* ---- Calendario ---- */
  function renderCalendar() {
    title.textContent = `${MESES[viewMonth]} ${viewYear}`;
    prevBtn.disabled = viewYear === today.getFullYear() && viewMonth === today.getMonth();

    const offset = (new Date(viewYear, viewMonth, 1).getDay() + 6) % 7; // semana inicia lunes
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();

    let html = DIAS.map((d) => `<div class="wow-cal-dow">${d}</div>`).join('');
    for (let i = 0; i < offset; i++) html += '<div></div>';

    for (let day = 1; day <= daysInMonth; day++) {
      const date = new Date(viewYear, viewMonth, day);
      const past = date < today;
      const isToday = date.getTime() === today.getTime();
      const isSel = selectedDate?.getTime() === date.getTime();
      const cls = ['wow-day', isToday ? 'wow-today' : '', isSel ? 'wow-sel' : ''].join(' ');
      html += `<button class="${cls}" data-day="${day}" ${past ? 'disabled' : ''}>${day}</button>`;
    }
    grid.innerHTML = html;
  }

  /* ---- Disponibilidad ---- */
  async function checkAvailability() {
    if (!selectedDate || selectedTurno === null) return;
    if (!item) {
      setStatus('err', 'No se encontró la data del ticket en cache-codes.');
      return;
    }

    const seq = ++requestSeq;
    checking = true;
    disponible = false;
    refreshConfirm();
    setStatus('info', 'Verificando disponibilidad…', true);

    try {
      const { data } = await http.post('/install/instalaciones-disponibles', {
        idlead: item.clientId,
        fecha: toApiDate(selectedDate),
        idhora: selectedTurno,
        cuadrilla_tipo_visita: TIPO_VISITA,
        nIdVisita: item.visitId,
      });
      if (seq !== requestSeq) return; // respuesta vieja, la ignoramos

      disponible = data?.aData?.permitir === true;
      setStatus(disponible ? 'ok' : 'err', data?.aData?.mensaje || (disponible ? 'Horario disponible' : 'Horario no disponible'));
    } catch (err: any) {
      if (seq !== requestSeq) return;
      disponible = false;
      setStatus('err', err?.response?.data?.sMessage || 'No se pudo verificar la disponibilidad.');
    } finally {
      if (seq === requestSeq) {
        checking = false;
        refreshConfirm();
      }
    }
  }

  function invalidateAvailability() {
    requestSeq++; // cancela respuestas en vuelo
    checking = false;
    disponible = false;
    setStatus(null);
    refreshConfirm();
  }

  /* ---- Evidencia ---- */
  function renderPreviews() {
    previewsEl.innerHTML = imagenes
      .map((src, i) => `<div class="wow-thumb"><img src="${src}" alt="evidencia ${i + 1}" /><button data-rm="${i}">&times;</button></div>`)
      .join('');
    refreshConfirm();
  }

  async function addFiles(files: FileList | null) {
    if (!files) return;
    for (const file of Array.from(files)) {
      if (!file.type.startsWith('image/')) continue;
      if (imagenes.length >= MAX_IMAGENES) break;
      imagenes.push(await fileToBase64(file));
    }
    renderPreviews();
  }

  /* ---- Eventos ---- */
  overlay.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    if (t === overlay || t.closest('[data-x]') || t.closest('[data-cancel]')) return closeModal();

    if (t.closest('[data-prev]') && !prevBtn.disabled) {
      viewMonth--;
      if (viewMonth < 0) { viewMonth = 11; viewYear--; }
      return renderCalendar();
    }
    if (t.closest('[data-next]')) {
      viewMonth++;
      if (viewMonth > 11) { viewMonth = 0; viewYear++; }
      return renderCalendar();
    }

    const dayBtn = t.closest<HTMLButtonElement>('[data-day]');
    if (dayBtn && !dayBtn.disabled) {
      selectedDate = new Date(viewYear, viewMonth, Number(dayBtn.dataset.day));
      renderCalendar();
      invalidateAvailability();
      return void checkAvailability();
    }

    const turnoBtn = t.closest<HTMLButtonElement>('[data-turno]');
    if (turnoBtn) {
      selectedTurno = Number(turnoBtn.dataset.turno);
      turnoBtns.forEach((b) => b.classList.toggle('wow-sel', b === turnoBtn));
      invalidateAvailability();
      return void checkAvailability();
    }

    const rm = t.closest<HTMLButtonElement>('[data-rm]');
    if (rm) {
      imagenes.splice(Number(rm.dataset.rm), 1);
      return renderPreviews();
    }

    if (t.closest('[data-drop]')) fileInput.click();
  });

  fileInput.addEventListener('change', () => {
    addFiles(fileInput.files);
    fileInput.value = '';
  });

  dropEl.addEventListener('dragover', (e) => { e.preventDefault(); dropEl.classList.add('wow-over'); });
  dropEl.addEventListener('dragleave', () => dropEl.classList.remove('wow-over'));
  dropEl.addEventListener('drop', (e) => {
    e.preventDefault();
    dropEl.classList.remove('wow-over');
    addFiles((e as DragEvent).dataTransfer?.files ?? null);
  });

  /* ---- Envío final ---- */
  confirmBtn.addEventListener('click', async () => {
    if (!item || !selectedDate || selectedTurno === null || !disponible || !imagenes.length) return;

    submitting = true;
    confirmBtn.textContent = 'Reprogramando…';
    refreshConfirm();

    const form = new FormData();
    form.append('dCalendario', toApiDate(selectedDate));
    form.append('dHoras', String(selectedTurno));
    form.append('cuadrilla_tipo_visita', TIPO_VISITA);
    form.append('sMotive', MOTIVO);
    imagenes.forEach((img) => form.append('upload_file_imagen[]', img)); // data URL base64, igual que el Angular

    try {
      // Sin Content-Type manual: axios/navegador agregan el boundary
      const { data } = await http.post(`/visitas-tecnicas/${item.visitId}/reprogramar`, form);
      setStatus('ok', data?.sMessage || 'Reprogramación realizada con éxito.');
      runSearchScript()
      setTimeout(closeModal, 1200);
    } catch (err: any) {
      setStatus('err', err?.response?.data?.sMessage || 'Error al reprogramar.');
      submitting = false;
      confirmBtn.textContent = 'Confirmar reprogramación';
      refreshConfirm();
    }
  });

  renderCalendar();
}

/* ------------------------------------------------------------------ */
/* Inyección del botón en el menú de Angular                          */
/* ------------------------------------------------------------------ */

export function injectLiberarButton(contentEl: HTMLElement): void {
  if (contentEl.dataset.liberarInyectado === 'true') return;

  const sampleButton = contentEl.querySelector('button.mat-menu-item');
  if (!sampleButton) return;

  const newButton = sampleButton.cloneNode(true) as HTMLElement;
  newButton.classList.add(LIBERAR_BTN_CLASS);

  const span = newButton.querySelector('span');
  if (span) span.textContent = 'Liberar';
  else newButton.textContent = 'Liberar';

  const icon = newButton.querySelector('mat-icon, svg');
  if (icon) icon.setAttribute('style', 'color: #662D91;');

  newButton.onclick = (e) => {
    e.stopPropagation();
    e.preventDefault();
    showCustomLiberarModal();
  };

  contentEl.dataset.liberarInyectado = 'true';
  contentEl.appendChild(newButton);
}