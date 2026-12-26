// src/legacy/core/dom-engine.ts

export type DOMRule = {
  id: string;
  selector: string;
  runOnce?: boolean;
  repeat?: boolean; // se ejecuta en cada cambio del DOM
  execute: (element: Element) => void;
};

export class DOMRuleEngine {
  private rules: DOMRule[] = [];
  private executedRules = new Set<string>();
  private observer: MutationObserver | null = null;
  private scheduled = false;

  register(rules: DOMRule[]) {
    this.rules.push(...rules);
  }

  start() {
    if (this.observer) return; // evita doble start

    const root = document.documentElement;
    if (!root) {
      requestAnimationFrame(() => this.start());
      return;
    }

    this.observer = new MutationObserver(() => this.scheduleEvaluate());
    this.observer.observe(root, { childList: true, subtree: true, characterData: true });

    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', () => this.evaluateAll(), { once: true });
    } else {
      this.evaluateAll();
    }
  }

  stop() {
    this.observer?.disconnect();
    this.observer = null;
  }

  // Agrupa ráfagas de mutaciones (Angular muta mucho) en una sola evaluación por frame
  private scheduleEvaluate() {
    if (this.scheduled) return;
    this.scheduled = true;
    requestAnimationFrame(() => {
      this.scheduled = false;
      this.evaluateAll();
    });
  }

  private evaluateAll() {
    for (const rule of this.rules) {
      if (rule.runOnce && this.executedRules.has(rule.id)) continue;

      const elements = document.querySelectorAll(rule.selector);
      if (elements.length === 0) continue;

      const attr = `data-rule-${rule.id}`;

      elements.forEach((el) => {
        if (!rule.repeat) {
          if (el.hasAttribute(attr)) return;
          el.setAttribute(attr, 'true');
        }

        try {
          rule.execute(el);
        } catch (err) {
          console.error(`[DOMEngine] regla "${rule.id}" falló`, err, el);
        }
      });

      if (rule.runOnce) this.executedRules.add(rule.id);
    }
  }
}