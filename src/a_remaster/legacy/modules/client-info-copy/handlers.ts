// src/a_remaster/legacy/modules/client-info-copy/handlers.ts

interface ContactoEmpresa {
  NOMBRE?: string;
  'NRO DOCUMENTO'?: string;
  CELULAR?: string;
  EMAIL?: string;
  [key: string]: string | undefined;
}

interface ClienteData {
  [key: string]: string;
}

const BTN_ID = 'btn-copiar-cliente';
const WRAPPER_ID = 'wrapper-copiar-cliente';

function extraerSeccionContacto(tabContent: HTMLElement, headerText: string): ContactoEmpresa | null {
  const headers = Array.from(tabContent.querySelectorAll<HTMLElement>('h6'));
  const targetHeader = headers.find((h) =>
    h.innerText.trim().toUpperCase().includes(headerText.toUpperCase())
  );
  if (!targetHeader) return null;

  const container = targetHeader.nextElementSibling as HTMLElement | null;
  if (!container) return null;

  const labels = container.querySelectorAll<HTMLElement>('.label');
  const info: ContactoEmpresa = {};
  labels.forEach((lbl) => {
    const key = lbl.innerText.replace('.', '').replace(':', '').trim().toUpperCase();
    const parent = lbl.parentElement;
    if (parent) {
      const clone = parent.cloneNode(true) as HTMLElement;
      clone.querySelector('.label')?.remove();
      info[key] = clone.innerText.trim();
    }
  });
  return info;
}

export function injectClientCopyButton(tabContentElement: Element): void {
  const tabContent = tabContentElement as HTMLElement;

  // 1. Validar que la pestaña activa sea exactamente "Información del cliente"
  const activeTabLabel = document.querySelector<HTMLElement>(
    '.mat-tab-label-active .mat-tab-label-content'
  );

  if (!activeTabLabel || activeTabLabel.innerText.trim() !== 'Información del cliente') {
    tabContent.querySelector(`#${WRAPPER_ID}`)?.remove();
    return;
  }

  // Si el botón ya existe en este tabContent, omitimos
  if (tabContent.querySelector(`#${BTN_ID}`)) return;

  // 2. Extraer campos label → valor dinámicamente
  const data: ClienteData = {};
  const labelEls = tabContent.querySelectorAll<HTMLElement>('.label');
  if (!labelEls.length) return; // Si aún no terminan de pintar los labels, esperar al siguiente ciclo

  labelEls.forEach((labelEl) => {
    const key = labelEl.innerText.replace(':', '').trim().toUpperCase();
    const parent = labelEl.parentElement;
    if (!parent) return;

    if (key === 'SERVICIOS CONTRATADOS') {
      const container = parent.parentElement;
      if (container) {
        const flexRow = container.querySelector<HTMLElement>('.flex.w-full');
        if (flexRow) {
          const parts = Array.from(flexRow.querySelectorAll<HTMLElement>('div'))
            .map((d) => d.innerText.trim())
            .filter((t) => t.length > 0);
          data[key] = parts.join(' | ');
        }
      }
      return;
    }

    const clone = parent.cloneNode(true) as HTMLElement;
    clone.querySelector('.label')?.remove();
    const val = clone.innerText
      .replace('Ver en Gmaps', '')
      .replace(/\s+/g, ' ')
      .trim();

    if (val && val !== '-') data[key] = val;
  });

  // 3. Determinar tipo de cliente y estilos
  const unidad = (data['UNIDAD'] || '').toUpperCase();
  const isEmpresarial = unidad.includes('EMPRESARIAL');

  const brandColor = isEmpresarial ? '#662D91' : '#0078d7';
  const softBg = isEmpresarial ? 'rgba(102, 45, 145, 0.04)' : 'rgba(0, 120, 215, 0.04)';
  const buttonText = isEmpresarial
    ? 'Copiar información de cliente EMPRESARIAL'
    : 'Copiar información del cliente';

  const contactoInstalacion = isEmpresarial ? extraerSeccionContacto(tabContent, 'Contacto de instalación') : null;
  const contactoAverias = isEmpresarial ? extraerSeccionContacto(tabContent, 'Contacto de averías') : null;

  // 4. Render del contenedor
  const wrapper = document.createElement('div');
  wrapper.id = WRAPPER_ID;
  wrapper.style.cssText = `
    margin: 16px 8px 20px 8px;
    padding: 12px;
    background-color: ${softBg};
    border: 2px dashed ${brandColor}80;
    border-radius: 10px;
    transition: all 0.3s ease;
  `;

  const btn = document.createElement('button');
  btn.id = BTN_ID;
  btn.type = 'button';

  const iconSvg = isEmpresarial
    ? `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="margin-right: 10px; transition: transform 0.2s;"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></svg>`
    : `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="margin-right: 10px; transition: transform 0.2s;"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path></svg>`;

  btn.innerHTML = `${iconSvg}<span style="vertical-align: middle;">${buttonText}</span>`;

  Object.assign(btn.style, {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#ffffff',
    color: brandColor,
    border: `1.5px solid ${brandColor}`,
    padding: '10px 20px',
    borderRadius: '8px',
    width: '100%',
    cursor: 'pointer',
    fontSize: '13px',
    fontWeight: '700',
    transition: 'all 0.25s cubic-bezier(0.4, 0, 0.2, 1)',
    fontFamily: 'inherit',
    boxShadow: '0 2px 5px rgba(0,0,0,0.05)',
    letterSpacing: '0.3px',
  });

  // Hovers
  btn.onmouseenter = () => {
    btn.style.backgroundColor = brandColor;
    btn.style.color = '#ffffff';
    btn.style.boxShadow = `0 4px 12px ${brandColor}33`;
    const svg = btn.querySelector<HTMLElement>('svg');
    if (svg) svg.style.transform = 'scale(1.1) rotate(5deg)';
  };

  btn.onmouseleave = () => {
    btn.style.backgroundColor = '#ffffff';
    btn.style.color = brandColor;
    btn.style.boxShadow = '0 2px 5px rgba(0,0,0,0.05)';
    const svg = btn.querySelector<HTMLElement>('svg');
    if (svg) svg.style.transform = 'scale(1) rotate(0deg)';
  };

  // Click & Copy
  btn.onclick = (e) => {
    e.preventDefault();
    e.stopPropagation();

    const quickHeader = document.querySelector<HTMLElement>('#vex-quick-header');

    const tipoVisitaRaw = quickHeader?.dataset.tipoVisita ?? '';
    const tipoVisita = tipoVisitaRaw && tipoVisitaRaw !== '—' ? tipoVisitaRaw.toUpperCase() : '';

    const horarioAgendado = quickHeader?.dataset.horario?.toUpperCase() || '—';

    const g = (k: string): string => data[k] || '-';

    let text = `✅ SIGUIENTE\n${'─'.repeat(30)}\n`;

    if (isEmpresarial && tipoVisita.includes('INSTALACIÓN')) {
      text += `⚠️ *📢 (NO REPORTAR LA ORDEN SIN AUTORIZACION)*\n`;
    }

    text += `• TIPO DE VISITA: *${tipoVisita || '-'}*\n`;
    text += `• HORARIO AGENDADO: *${horarioAgendado}*\n`;
    text += `• ESTADO: *${g('ESTADO DEL REPORTE')}*\n`;
    text += `\n🧾 DATOS\n`;
    text += `• CÓDIGO: ${g('CÓDIGO DE CLIENTE')}\n`;
    text += `• ${g('TIPO DOCUMENTO')}: ${g('NRO DOCUMENTO')}\n`;
    text += `• UNIDAD: ${g('UNIDAD')}\n`;
    if (g('TIPO DE SERVICIO') !== '-') text += `• TIPO DE SERVICIO: ${g('TIPO DE SERVICIO')}\n`;

    text += `\n👤 CLIENTE\n`;
    text += `• NOMBRE: ${g('CLIENTE')}\n`;
    text += `• CELULAR: ${g('CELULAR')}\n`;
    if (g('CELULAR NRO 2') !== '-') text += `• CELULAR 2: ${g('CELULAR NRO 2')}\n`;
    if (g('WHATSAPP') !== '-') text += `• WHATSAPP: ${g('WHATSAPP')}\n`;
    if (g('T. FIJO') !== '-') text += `• T. FIJO: ${g('T. FIJO')}\n`;
    if (g('OPERADOR') !== '-') text += `• OPERADOR: ${g('OPERADOR')}\n`;
    if (g('NÚMERO A PORTAR') !== '-') text += `• N° A PORTAR: ${g('NÚMERO A PORTAR')}\n`;

    if (isEmpresarial) {
      if (contactoInstalacion) {
        text += `\n🛠️ CONTACTO DE INSTALACIÓN\n`;
        text += `• NOMBRE: ${contactoInstalacion['NOMBRE'] || '-'}\n`;
        text += `• DOCUMENTO: ${contactoInstalacion['NRO DOCUMENTO'] || '-'}\n`;
        text += `• CELULAR: ${contactoInstalacion['CELULAR'] || '-'}\n`;
        text += `• EMAIL: ${contactoInstalacion['EMAIL'] || '-'}\n`;
      }
      if (contactoAverias) {
        text += `\n🚨 CONTACTO DE AVERÍAS\n`;
        text += `• NOMBRE: ${contactoAverias['NOMBRE'] || '-'}\n`;
        text += `• DOCUMENTO: ${contactoAverias['NRO DOCUMENTO'] || '-'}\n`;
        text += `• CELULAR: ${contactoAverias['CELULAR'] || '-'}\n`;
        text += `• EMAIL: ${contactoAverias['EMAIL'] || '-'}\n`;
      }
    }

    text += `\n📍 UBICACIÓN\n`;
    text += `• DIR. INSTALACIÓN: ${g('DIRECCIÓN INSTALACIÓN')}\n`;
    if (g('DIRECCIÓN COBERTURA') !== '-') text += `• DIR. COBERTURA: ${g('DIRECCIÓN COBERTURA')}\n`;
    text += `• DISTRITO: ${g('DISTRITO')}\n`;
    text += `• PROVINCIA: ${g('PROVINCIA')}\n`;
    text += `• DEPARTAMENTO: ${g('DEPARTAMENTO')}\n`;
    text += `\n📦 SERVICIO\n`;
    text += `• PLAN: ${g('SERVICIOS CONTRATADOS')}\n`;
    text += `\n📊 EXTRAS\n`;
    text += `• RIESGO FINANCIERO: ${g('RIESGO FINACIERO')}\n`;
    text += `• TIPO DE VENTA: ${g('TIPO DE VENTA')}\n`;
    text += `• INICIO VENTA: ${g('INICIO DE VENTA')} | CIERRE: ${g('CIERRE DE VENTA')}\n`;
    text += `• CONTRATO VOZ: ${g('CONTRATO DE VOZ')} | ZYTRUST: ${g('CONTRATO ZYTRUST')}\n`;

    navigator.clipboard.writeText(text.trim()).then(() => {
      const oldHTML = btn.innerHTML;
      btn.style.backgroundColor = '#10b981';
      btn.style.borderColor = '#10b981';
      btn.style.color = '#ffffff';
      btn.innerHTML = `
        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" style="margin-right: 8px;"><polyline points="20 6 9 17 4 12"></polyline></svg>
        <span style="vertical-align: middle;">¡Información Copiada con Éxito!</span>
      `;
      wrapper.style.backgroundColor = 'rgba(16, 185, 129, 0.06)';
      wrapper.style.borderColor = '#10b981';

      setTimeout(() => {
        btn.style.backgroundColor = '#ffffff';
        btn.style.borderColor = brandColor;
        btn.style.color = brandColor;
        btn.innerHTML = oldHTML;
        wrapper.style.backgroundColor = softBg;
        wrapper.style.borderColor = `${brandColor}80`;
      }, 2000);
    });
  };

  wrapper.appendChild(btn);
  tabContent.insertBefore(wrapper, tabContent.firstChild);
}