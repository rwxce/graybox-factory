// The scripted player. It reads only the plain state (window.__game.state) and answers with the same input a
// player gives: walk to a spot, use a prop, fire the next trap. Like a careful player it looks ahead before it
// acts: `forecast` says when it would be seen if it did something, and `simulate` plays a firing plan forward,
// so it only sets off a chain when the chain would work. Loaded by tools/play.mjs in the browser and by
// dev/measure.mjs in Node; it only sets globalThis.SpookBot.

// Would firing this trap now frighten (or distract) this guard? The same rule the game uses.
function reaches(t, g) {
  if (g.state === 'gone' || g.state === 'flee' || g.transit) return false
  if (!t.floors.includes(g.floor) || Math.abs(g.x - t.x) > t.radius - 0.05) return false
  if (g.type === 'dog') return t.dog
  const hears = t.sense !== 'sight' && g.type !== 'headphones'
  const sees = t.sense !== "sound" && ((t.x - g.x) * g.dir >= -0.25 || Math.abs(t.x - g.x) < 1.45 || g.state === "scared")
  return hears || sees
}

// Would it reach him once he is already jumping with fright (and so looking everywhere)?
function reachesScared(t, g) {
  if (!t.floors.includes(g.floor) || Math.abs(g.x - t.x) > t.radius - 0.05) return false
  return g.type === 'headphones' ? t.sense !== 'sound' : true
}

// The firing plan for a chain. The opening shot waits until every prepared trap on that guard's floor can reach
// him; after that, fire the next trap as soon as it reaches a target, and (single) if the chain is about to run
// out, fire whatever is next to keep it going.
function chainPolicy(targets, keepAlive, planned = null) {
  return (v) => {
    if (!v.queue.length) return null
    const t = v.traps.find((q) => q.id === v.queue[0])
    const live = v.guards.filter((g) => targets.includes(g.id) && g.state !== 'gone' && g.state !== 'flee' && g.type !== 'dog')
    if (!live.length) return null
    const g = live.find((q) => reaches(t, q))
    if (g) {
      if (v.chain.length > 0) return { trigger: true }
      const mine = v.queue.map((id) => v.traps.find((q) => q.id === id)).filter((q) => q.floors.includes(g.floor) && (!planned || planned.includes(q.id)))
      if (mine.every((q) => q === t || reachesScared(q, g))) return { trigger: true }
    }
    if (keepAlive && v.chain.length > 0 && v.chain.timer < 0.35) return { trigger: true }
    return null
  }
}

// One list of steps per room and way of winning.
//   ['arm', trap]                    walk to it in the dark and prepare it (climb in, for a hiding prop)
//   ['chain', [guards], options]     wait for the moment the whole chain works, then fire it
//                                    (single: all of it in one chain, kept alive with spare traps)
//   ['wait', test]                   stay hidden until test(state) is true
//   ['fire', test?]                  when test(state) is true, fire the next prepared trap
//   ['keys'] ['take'] ['exit']
export const PLANS = {
  egypt: {
    // Both guards in one chain: the headphones guard upstairs only sees, the one downstairs is caught by the sarcophagus.
    allStars: [
      ['arm', 'painting2'], ['arm', 'bulb2'], ['arm', 'jars2'],
      ['arm', 'painting1'], ['arm', 'bulb1'], ['arm', 'mummy'],
      ['arm', 'painting0'], ['arm', 'bulb0'], ['arm', 'sarcophagus'],
      ['chain', ['g1', 'g2', 'g3'], { single: true }],
      ['keys'], ['take'], ['exit'],
    ],
    // Only the guard downstairs, caught by the jars, the bulb and the painting near the case.
    groundFloor: [
      ['arm', 'jars0'], ['arm', 'bulb0'], ['arm', 'painting0'],
      ['chain', ['g1'], {}],
      ['keys'], ['take'], ['exit'],
    ],
  },
  armoury: {
    allStars: [
      ['arm', 'painting2'], ['arm', 'shields2'], ['arm', 'bulb2'],
      ['arm', 'banner1'], ['arm', 'shields1'], ['arm', 'bulb1'],
      ['arm', 'shields0'], ['arm', 'banner0'], ['arm', 'painting0'], ['arm', 'bulb0'], ['arm', 'armour0'],
      ['chain', ['g1', 'g2', 'g3'], { single: true }],
      ['keys'], ['take'], ['exit'],
    ],
    // The guard on the top floor only, then dark the case's lamp and take the helmet.
    topFloor: [
      ['arm', 'painting2'], ['arm', 'shields2'], ['arm', 'toy2'],
      ['chain', ['g3'], {}],
      ['keys'], ['take'], ['exit'],
    ],
  },
  natural: {
    // The dinosaur: two scares to both floors at once.
    allStars: [
      ['arm', 'owl2'], ['arm', 'painting2'], ['arm', 'whale2'],
      ['arm', 'bulb1b'], ['arm', 'whale0'], ['arm', 'owl0'], ['arm', 'dino'], ['arm', 'bear'],
      ['chain', ['g1', 'g2', 'g3'], { single: true }],
      ['keys'], ['take'], ['exit'],
    ],
    // Leave the dinosaur alone: the headphones guard upstairs, with things to look at.
    upstairs: [
      ['arm', 'owl1'], ['arm', 'bulb1'], ['arm', 'painting1'],
      ['chain', ['g2'], {}],
      ['keys'], ['take'], ['exit'],
    ],
  },
  modern: {
    allStars: [
      ['arm', 'canvas2'], ['arm', 'mobile2'], ['arm', 'tv2'],
      ['arm', 'cubes1'], ['arm', 'canvas1'], ['arm', 'mobile1'],
      ['arm', 'cubes0'], ['arm', 'tv0'], ['arm', 'canvas0'], ['arm', 'mobile0'], ['arm', 'plinth0'],
      ['chain', ['g1', 'g2', 'g3'], { single: true }],
      ['keys'], ['take'], ['exit'],
    ],
    topFloor: [
      ['arm', 'canvas2'], ['arm', 'mobile2'], ['arm', 'tv2'], ['arm', 'plinth2'],
      ['chain', ['g1'], {}],
      ['keys'], ['take'], ['exit'],
    ],
  },
}

function makeBot(level, plan) {
  const steps = PLANS[level.id][plan].map((s) => [...s])
  let i = 0, nextThink = 0, waited = 0, lastTime = 0, committed = null, nextPlan = 0, lastOrder = '', partial = null
  const log = []
  const trapOf = (v, id) => v.traps.find((t) => t.id === id)
  const fled = (u, id) => { const g = u.guards.find((q) => q.id === id); return g.state === 'gone' || g.state === 'flee' }

  // What the step wants to do right now, as input.
  function desire(v, simulate) {
    const s = steps[i]
    if (!s) return null
    const m = v.monster
    switch (s[0]) {
      case 'arm': {
        const t = trapOf(v, s[1])
        if (t.armed || t.spent) { i++; return desire(v, simulate) } // spent: used up before the bot took over
        if (m.busy === t.id) return { kind: 'busy' }
        return { kind: 'go', input: { act: t.id }, to: { floor: t.floor, x: t.x } }
      }
      case 'chain': {
        const [, targets, opt] = s
        const policy = chainPolicy(targets, opt.single, steps.filter((x) => x[0] === 'arm').map((x) => x[1]))
        const done = (u) => targets.every((id) => fled(u, id))
        if (done(v)) { i++; return desire(v, simulate) }
        if (!s.go) {
          if (v.time < nextPlan) return { kind: 'wait' }
          nextPlan = v.time + 0.5
          const before = v.chain.count
          const end = simulate(policy, 45, (u) => done(u) || u.caught)
          if (end && !end.caught && done(end) && (!opt.single || end.chain.count === before + 1)) { s.go = true; log.push(`chain at ${v.time.toFixed(1)}`) }
          else return { kind: 'wait' }
        }
        const want = policy(v)
        return want ? { kind: 'fire', input: want } : { kind: 'hold' }
      }
      case 'wait':
        if (s[1](v)) { i++; return desire(v, simulate) }
        return { kind: 'wait' }
      case 'fire':
        if (!s[1] || s[1](v)) { i++; return { kind: 'fire', input: { trigger: true } } }
        return { kind: 'wait' }
      case 'keys': {
        if (!v.keySpots.length) { if (m.keys > 0 || v.hasPiece) { i++; return desire(v, simulate) } return { kind: 'wait' } }
        const k = v.keySpots.slice().sort((a, b) => Math.abs(a.floor - m.floor) * 30 + Math.abs(a.x - m.x) - (Math.abs(b.floor - m.floor) * 30 + Math.abs(b.x - m.x)))[0]
        if (s.taken === undefined) s.taken = m.keys
        if (m.keys > s.taken) { i++; return desire(v, simulate) }
        return { kind: 'go', input: { target: k }, to: k }
      }
      case 'take':
        if (v.hasPiece) { i++; return desire(v, simulate) }
        if (m.busy === 'case') return { kind: 'busy' }
        return { kind: 'go', input: { act: 'case' }, to: level.piece }
      case 'exit':
        return { kind: 'go', input: { target: { ...level.vent } }, to: level.vent }
    }
  }

  return {
    log,
    get step() { return i },
    get waited() { return waited },
    done: () => i >= steps.length,
    // forecast(input, seconds, settle) -> seconds until the monster would be seen (Infinity if not); with
    //   settle, it stops once the monster has stood still (or sat hidden) for that long.
    // simulate(policy, seconds, until) -> the state after playing policy(state) every step.
    decide(v, forecast, simulate) {
      const m = v.monster
      if (v.time < lastTime) { i = 0; for (const s of steps) { delete s.taken; delete s.go } committed = null; nextPlan = 0; partial = null }
      lastTime = v.time
      if (v.caught || v.won) return null
      // a running chain is played every step, exactly as it was simulated
      const s = steps[i]
      if (s && s[0] === 'chain' && s.go) { const want = desire(v, simulate); return want && want.kind === 'fire' ? want.input : null }
      if (v.time < nextThink) return null
      nextThink = v.time + 0.25
      const want = desire(v, simulate)
      if (!want) { partial = null; return null }
      if (partial) {
        if (m.busy) partial.worked = (partial.worked ?? 0) + 0.25
        if (partial.worked >= partial.chunk || v.time - partial.until > 40) { const h = partial.haven; partial = null; committed = null; return again(m, h) }
        if (m.busy || m.moving) return null
      }
      if (want.kind === 'fire') { committed = null; return want.input }
      if (want.kind === 'hold') return null
      if (want.kind === 'busy') {
        if (forecast({}, 2.5) === Infinity) return null
        committed = null
        return toHaven(v, forecast)
      }
      if (want.kind === 'wait') { waited += 0.25; committed = null; return toHaven(v, forecast) }
      // an errand: only if it can be done and a safe place reached afterwards
      const key = JSON.stringify(want.input)
      if (committed === key && (m.moving || m.busy) && forecast({}, 2.5) === Infinity) return null
      const after = steps[i][0] === 'exit' ? [null] : havens(v, want.to)
      for (const h of after) {
        if (forecast(want.input, 45, 2, h && h.input) === Infinity) { committed = key; lastOrder = key; return want.input }
      }
      // not enough time to finish: work on it for a while and come back later (the work is kept)
      const prop = want.input.act && v.traps.find((t) => t.id === want.input.act)
      if (prop && !prop.hide && !partial) {
        for (const chunk of [6, 4, 2.5]) for (const h of after.slice(0, 3)) {
          if (h && forecast(want.input, 45, 2, h.input, chunk) === Infinity) {
            partial = { until: v.time, chunk, haven: h.input }
            committed = key; lastOrder = key; return want.input
          }
        }
      }
      committed = null
      waited += 0.25
      return toHaven(v, forecast)
    },
  }

  // Places the monster can wait as long as it likes: the dark ends of each floor, and hiding props.
  function havens(v, near) {
    const list = []
    level.floors.forEach((f, floor) => {
      for (const x of [f.x0 + 1.2, f.x1 - 1.2]) list.push({ floor, x, input: { target: { floor, x } } })
    })
    for (const t of v.traps) if (t.hide && !t.armed && !t.spent) list.push({ floor: t.floor, x: t.x, input: { act: t.id }, prop: t.id })
    const d = (h) => Math.abs(h.floor - near.floor) * 25 + Math.abs(h.x - near.x)
    return list.sort((a, b) => d(a) - d(b))
  }

  // Stay put if it is safe here for good, otherwise go to the nearest haven that can be reached unseen.
  function toHaven(v, forecast) {
    const m = v.monster
    const list = havens(v, { floor: m.floor, x: m.x })
    const at = m.inside || list.some((h) => !h.prop && h.floor === m.floor && Math.abs(h.x - m.x) < 0.6)
    if (at && !m.moving && forecast({}, 4) === Infinity) return null
    for (const h of list.slice(0, 6)) if (forecast(h.input, 30, 2) === Infinity) return again(m, h.input)
    return again(m, escape(v, forecast, m))
  }

  // The same order twice would restart what the monster is already doing (and cancel a climb): let it carry on.
  function again(m, input) {
    const key = JSON.stringify(input)
    if (key === lastOrder && (m.moving || m.busy)) return null
    lastOrder = key
    return input
  }

  // Nothing is safe: whatever keeps it unseen longest.
  function escape(v, forecast, m) {
    const f = level.floors[m.floor]
    const options = []
    for (const t of v.traps) if (t.hide && !t.spent && !t.armed && t.floor === m.floor && Math.abs(t.x - m.x) < 6) options.push({ act: t.id })
    for (const c of level.connectors) for (const [a, b] of [[c.a, c.b], [c.b, c.a]]) if (a.floor === m.floor && Math.abs(a.x - m.x) < 10) options.push({ target: { floor: b.floor, x: b.x } })
    for (const d of [-6, -4, -2.5, 2.5, 4, 6]) options.push({ target: { floor: m.floor, x: Math.max(f.x0 + 0.5, Math.min(f.x1 - 0.5, m.x + d)) } })
    let best = null, bt = -1
    for (const o of options) {
      const t = forecast(o, 6, 3)
      if (t > bt) { bt = t; best = o }
      if (t === Infinity) break
    }
    return best
  }
}

globalThis.SpookBot = { makeBot, PLANS, reaches, chainPolicy }
