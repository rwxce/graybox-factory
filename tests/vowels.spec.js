// The voices that say only the vowels: the kit and the copies inside the games give the same, in the three languages.
import { expect, test } from "@playwright/test";
import * as kit from "../skills/make-game/kit/vowels.js";
import * as sevenEyes from "../games/seven-eyes/src/audio/vowels.ts";
import * as loaded from "../games/loaded/src/audio/vowels.ts";
import * as openChannel from "../games/open-channel/src/vowels.ts";

const LINES = {
  es: [["¡Vamos a jugar!", "ao a ua"], ["Que bueno, la guerra y la vergüenza", "e ueo a ea i a euea"], ["Ya leí muy poco", "a ei ui oo"], ["a las 10", "a a uoeo"]],
  ca: [["Anem a jugar!", "ae a ua"], ["Qui puja la muntanya", "i ua a uaa"], ["Vaig veure l’únic pingüí, quan", "a eue ui iui ua"], ["La caixa és mateix", "a aa e ae"]],
  en: [["Let’s go and play!", "e o a ei"], ["I’m on my way, you see", "ai o ai ei u i"], ["Make the light come home", "ei e ai a o"], ["She walked down now, quite alone", "i a au au ai ao"], ["Yes, seven years", "e ee i"], ["north-west", "oe"]],
};
for (const [name, { vowels }] of Object.entries({ kit, "seven-eyes": sevenEyes, "open-channel": openChannel, loaded }))
  test(`${name}: a voice says the vowels of each word, as each language says them`, () => {
    for (const [lang, lines] of Object.entries(LINES)) for (const [line, said] of lines) expect(line.split(" ").map((w) => vowels(w, lang).join("")).join(" "), line).toBe(said);
    expect(vowels("Mmm…", "ca")).toEqual([]);
  });
