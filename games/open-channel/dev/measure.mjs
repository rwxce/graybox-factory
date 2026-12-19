// Plays the night three times (one per ending) with the scripted player and prints the numbers for dev/tune.mjs:
// game minutes (middle run, shortest, longest), the fears that fired in every run, errors, endings reached.
import { execSync } from 'node:child_process'
const out = execSync('node tools/play.mjs all || true', { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'], cwd: new URL('..', import.meta.url).pathname })
const line = out.trim().split('\n').reverse().find((l) => l.startsWith('{"minutes"'))
console.log(line)
