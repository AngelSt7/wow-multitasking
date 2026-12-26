import { DOMRuleEngine } from "../../legacy/core/dom-engine";
import { legacyRules } from "../../legacy/rules";

const engine = new DOMRuleEngine();
engine.register(legacyRules);
engine.start();