// A story that has reached a night, for the measures.
import { newRun, rngOf } from "../src/sim/run.js";
export const createRunAt = (night, seed) => { const run = newRun(seed); run.night = night; return { run, rnd: rngOf(seed * 101 + night) }; };
