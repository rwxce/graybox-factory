// The moves of this game for the tool that plays it: node ../../skills/make-game/kit/play.mjs open . (it offers them when it opens).
const SIDES = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }

export default {
  'throw': ['press', 'css=.throw', 'wait', 2500],
  'keep:die': async (ask, die) => { const { x, y } = await ask(`__game.where(${die - 1})`); return ['tap', `${x},${y}`] },
  // The finger stays until the die falls: letting go before is taking it back.
  'tip:die:side': async (ask, die, side) => { const { x, y } = await ask(`__game.where(${die - 1})`), [h, v] = SIDES[side]; return ['slide', `${x},${y}`, `${x + h * 60},${y + v * 60}`, 200, 2500] },
  // Straight to a table, 1 to 7, without its story or its lesson.
  'table:n': (ask, n) => ['run', `void __game.start(${n - 1}, true)`, 'wait', 3500],
  'state': ['run', '__game.state'],
}
