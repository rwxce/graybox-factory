// Take `test` from here and not from @playwright/test: quiet.mjs says why.
import { test as base } from "@playwright/test";
import { quietBrowser } from "./quiet.mjs";
export { expect } from "@playwright/test";
export const test = base.extend({ browser: quietBrowser });
