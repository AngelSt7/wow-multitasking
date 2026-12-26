// src/legacy/rules/index.ts
import type { DOMRule } from "../core/dom-engine";
import { injectClientCopyButton } from "../modules/client-info-copy/handlers";
import { injectConfigInstaladorGear } from "../modules/config-instalador/handlers";
import { setupCopyTechnician } from "../modules/copy-technician";
import { execute } from "../modules/dedupe-technicians/handlers";
import { evaluateGarantiaBanner } from "../modules/garantias-banner/handlers";
import { highlightVisitasCards } from "../modules/garantias-highlight/handlers";
import { injectModalQuickHeader } from "../modules/modal-quick-header/handlers";
import { injectMudanzaAddressCopyButton } from "../modules/mudanza-address-copy/handlers";
import { injectObservacionCopyButton } from "../modules/observacion-copy/handlers";
import { injectLiberarButton } from "../modules/release-code/handlers";
import { injectServiceCodeActions } from "../modules/service-code-actions";
import { injectSlotTemplateButtons } from "../modules/slot-template-actions/handlers";
// import { injectTechnicianUbigeos } from "../modules/technician-ubigeos/handlers";
import { wrapPhonesInElement } from "../modules/whatsapp-linker/handlers";

const SLOT_SELECTOR = 'div[class*="slot-"] > div > div.font-semibold';

export const legacyRules: DOMRule[] = [
  {
    id: 'service-code-quick-actions',
    selector: SLOT_SELECTOR,
    runOnce: false,
    execute: (element) => injectServiceCodeActions(element),
  },
  {
    id: 'copy-technician-name',
    selector: 'div.card div.flex-col mat-divider + div[class*="ng-tns-"]:not([data-copy-technician])',
    runOnce: false,
    execute: (element) => setupCopyTechnician(element),
  },
  {
    id: 'garantias-visitas-highlight',
    selector: 'mat-dialog-container .mat-tab-body-active .mat-tab-body-content .bg-white.shadow',
    runOnce: false,
    execute: (cardElement) => highlightVisitasCards(cardElement),
  },
  {
    id: 'client-info-copy-button',
    selector: 'mat-dialog-container .mat-tab-body-active .mat-tab-body-content .label',
    runOnce: false,
    execute: (labelElement) => {
      const tabContent = labelElement.closest<HTMLElement>(
        'mat-dialog-container .mat-tab-body-active .mat-tab-body-content'
      );
      if (tabContent) injectClientCopyButton(tabContent);
    },
  },
  {
    id: 'slot-template-quick-buttons',
    selector: 'vex-calendario-slot:has(.slot-pendiente, .slot-proceso)',
    runOnce: false,
    execute: (slotElement) => injectSlotTemplateButtons(slotElement),
  },
  {
    id: 'garantias-banner-evaluator',
    selector: 'mat-dialog-container .mat-tab-body-active .mat-tab-body-content .bg-white.shadow',
    runOnce: false,
    execute: (cardElement) => evaluateGarantiaBanner(cardElement),
  },
  {
    id: 'modal-quick-header',
    selector: 'mat-dialog-container:has(.mat-dialog-title):not(:has(#vex-quick-header))',
    runOnce: false,
    execute: (dialogElement) => injectModalQuickHeader(dialogElement),
  },
  {
    id: 'whatsapp-phone-linker',
    selector: 'mat-dialog-container',
    runOnce: false,
    execute: (dialogElement) => wrapPhonesInElement(dialogElement as HTMLElement),
  },
  {
    id: 'observacion-visita-copy-button',
    selector: 'mat-dialog-container .label',
    runOnce: false,
    execute: (labelElement) => injectObservacionCopyButton(labelElement as HTMLElement)
  },
  {
    id: 'mudanza-address-copy-button',
    selector: 'div.border.rounded-lg.bg-gray-100:has(p.bg-purple-800)',
    runOnce: false,
    execute: (cardElement) => injectMudanzaAddressCopyButton(cardElement)

  },
  {
    id: 'config-instalador-gear-button',
    selector: 'div:has(> [data-copy-technician="true"]) .flex.gap-2.mt-2:not(:has(.config-instalador-gear))',
    runOnce: false,
    execute: (statusContainer) => injectConfigInstaladorGear(statusContainer as HTMLElement)
  },
  {
    id: 'liberar-action-menu-button',
    selector: '.mat-menu-panel.mat-menu-before .mat-menu-content',
    runOnce: false,
    execute: (contentElement) => injectLiberarButton(contentElement as HTMLElement)
  },
  {
    id: 'wow-dedupe-technicians',
    selector: 'div.simplebar-content > div.flex.flex-col.gap-3',
    repeat: true,
    execute,
  },
  // {
  //   id: 'technician-assigned-ubigeos',
  //   selector: 'div.card.p-5.grid.grid-cols-9:has([data-copy-technician="true"]):not(:has(.wow-ui-ubigeos))',
  //   runOnce: false,
  //   execute: (cardElement) => {
  //     void injectTechnicianUbigeos(cardElement);
  //   },
  // },
]