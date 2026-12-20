// Why is the scripted player waiting? Plays a seed to a time, then prints the world and every plan it rejected.
//   node dev/stuck.mjs <night> <seed> <seconds>
import { createWorld, step, newInput, nextWorld, STEP } from '../src/sim.ts'
import { Bot } from '../src/autopilot.ts'
const [night, seed, secs] = process.argv.slice(2).map(Number)
let w = createWorld(night, seed), bot = new Bot(), inp = newInput()
while (w.time < secs) { bot.drive(w, inp); step(w, inp); if (w.phase === 'caught') { console.log('caught', w.time.toFixed(0)); w = nextWorld(w); bot = new Bot(); inp = newInput() } if (w.phase === 'won') { console.log('won'); break } }
const p = w.player
console.log('t', w.time.toFixed(0), 'dread', w.dread.toFixed(0), 'known', w.known.join(','), 'player', p.x.toFixed(1), p.z.toFixed(1), 'carrying', p.carrying, 'cloak', p.cloakCharges, '·', bot.why)
console.log('last plans:', bot.log.slice(-12).join(' | '))
for (const g of w.guards) console.log(` guard ${g.id} ${g.post ? 'post' : 'patrol'} ${g.state} at ${g.x.toFixed(1)},${g.z.toFixed(1)} skeptic ${g.skeptic} scaredBy ${g.scaredBy.join(',')}`)
for (const pc of w.pieces.filter((x) => x.target)) console.log(` target ${pc.id} ${pc.kind} room ${pc.room} stolen ${pc.stolen} delivered ${pc.delivered} hex ${pc.hex}`)
console.log(' hexed now:', w.pieces.filter((x) => x.hex).map((x) => x.id + ':' + x.hex).join(' '))
