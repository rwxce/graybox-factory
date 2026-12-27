// The full Chrome, for its graphics card, would move the real mouse of whoever is at the computer: quiet.mjs says why.
import { test as base } from "@playwright/test";
import { quietBrowser } from "../../../skills/make-game/template/tests/quiet.mjs";
export { expect } from "@playwright/test";
export const test = base.extend({ browser: quietBrowser });
