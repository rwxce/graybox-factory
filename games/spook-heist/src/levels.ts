// The four rooms of the museum, cut open like a doll's house. Units are metres; floor 0 is the ground floor.
// Every trap kind's behaviour is in KINDS; a room places them and can override any field.

export const FLOOR_H = 5 // fixed: the drawing of every room is built on 5 m storeys

export type Sense = 'sound' | 'sight' | 'both'
export type GuardType = 'normal' | 'brave' | 'headphones' | 'torch' | 'dog'

export interface Kind {
  sense: Sense
  power: number // fear added to each guard it reaches
  radius: number // how far it reaches, in metres along the floor
  prep: number // seconds to prepare it
  hide?: boolean // you climb inside it to arm it, and stay hidden there
  passive?: boolean // goes off by itself when a guard walks over it
  once?: boolean // cannot be prepared again after it fires
  lamp?: boolean // preparing it switches off the lamp it belongs to
  dog?: boolean // a dog runs after it when it goes off
}

export const KINDS: Record<string, Kind> = {
  // everywhere
  painting: { sense: 'both', power: 1, radius: 5.5, prep: 5 },
  armour: { sense: 'both', power: 1, radius: 4.5, prep: 1.5, hide: true },
  toy: { sense: 'sound', power: 1, radius: 6, prep: 4, dog: true },
  footprints: { sense: 'sight', power: 1, radius: 1, prep: 4, passive: true, once: true },
  bulb: { sense: 'sight', power: 1, radius: 5.5, prep: 3, once: true, lamp: true },
  // Egypt
  sarcophagus: { sense: 'both', power: 1, radius: 4.5, prep: 1.5, hide: true },
  jars: { sense: 'sound', power: 1, radius: 5.5, prep: 3 },
  mummy: { sense: 'sight', power: 1, radius: 5.5, prep: 6 },
  // arms and armour
  shields: { sense: 'sound', power: 1, radius: 6, prep: 4 },
  banner: { sense: 'sight', power: 1, radius: 5, prep: 4 },
  // natural history
  bear: { sense: 'both', power: 1, radius: 4.5, prep: 1.5, hide: true },
  owl: { sense: 'sight', power: 1, radius: 5, prep: 4 },
  whale: { sense: 'sound', power: 1, radius: 6, prep: 5 },
  dino: { sense: 'both', power: 2, radius: 10, prep: 8, once: true },
  // modern art: nothing looks like a trap
  plinth: { sense: 'both', power: 1, radius: 4.5, prep: 1.5, hide: true },
  mobile: { sense: 'sight', power: 1, radius: 5.5, prep: 4 },
  cubes: { sense: 'sound', power: 1, radius: 5.5, prep: 4 },
  canvas: { sense: 'sight', power: 1, radius: 5, prep: 4 },
  tv: { sense: 'both', power: 1, radius: 5, prep: 5 },
  balloon: { sense: 'both', power: 1, radius: 5.5, prep: 5, dog: true },
}

export interface Spot { floor: number; x: number }
export interface TrapDef extends Partial<Kind> { id: string; kind: string; floor: number; x: number; floors?: number[] }
export interface GuardDef { id: string; type: GuardType; floor: number; path: { x: number; wait: number }[]; speed?: number; start?: number; delay?: number }
export interface Connector { kind: 'stairs' | 'duct'; a: Spot; b: Spot }
export interface Lamp { id: string; floor: number; x: number; r: number }
export interface Level {
  id: 'egypt' | 'armoury' | 'natural' | 'modern'
  width: number
  floors: { x0: number; x1: number }[]
  walls: Spot[] // partitions between galleries, always with a doorway
  lamps: Lamp[]
  connectors: Connector[]
  vent: Spot // where the monster comes in and leaves
  piece: Spot
  guards: GuardDef[]
  traps: TrapDef[]
}

// Guards walk their rounds like clockwork: every round in a room takes the same time, so a patient
// player can learn the rhythm. beat(a, b, period) walks a..b and waits at both ends to fill the period.
const WALK = 1.1 // fixed: the default patrol speed the rounds are timed for (tuning: guardSpeed)
function beat(a: number, b: number, period: number, speed = 1) {
  const wait = Math.max(0.5, (period - (2 * Math.abs(b - a)) / (WALK * speed)) / 2)
  return [{ x: a, wait }, { x: b, wait }]
}

export const LEVELS: Level[] = [
  {
    id: 'egypt',
    width: 34,
    floors: [{ x0: 0, x1: 34 }, { x0: 0, x1: 34 }, { x0: 0, x1: 34 }],
    walls: [{ floor: 0, x: 17 }, { floor: 1, x: 20 }, { floor: 2, x: 8 }],
    lamps: [
      { id: 'l0a', floor: 0, x: 12, r: 2.2 },
      { id: 'l0b', floor: 0, x: 20, r: 2.2 },
      { id: 'l0c', floor: 0, x: 29, r: 2.4 },
      { id: 'l1a', floor: 1, x: 15, r: 2.2 },
      { id: 'l1b', floor: 1, x: 25, r: 2.2 },
      { id: 'l2a', floor: 2, x: 15, r: 2.2 },
      { id: 'l2b', floor: 2, x: 25, r: 2.2 },
    ],
    connectors: [
      { kind: 'duct', a: { floor: 2, x: 2 }, b: { floor: 1, x: 2 } },
      { kind: 'duct', a: { floor: 1, x: 2.5 }, b: { floor: 0, x: 2.5 } },
      { kind: 'stairs', a: { floor: 0, x: 31 }, b: { floor: 1, x: 33.5 } },
      { kind: 'stairs', a: { floor: 1, x: 29.5 }, b: { floor: 2, x: 33 } },
      { kind: 'duct', a: { floor: 2, x: 4 }, b: { floor: 2, x: 30.5 } },
      { kind: 'duct', a: { floor: 1, x: 4 }, b: { floor: 1, x: 30.5 } },
      { kind: 'duct', a: { floor: 0, x: 4.5 }, b: { floor: 0, x: 32 } },
    ],
    vent: { floor: 2, x: 1 },
    piece: { floor: 0, x: 29 },
    guards: [
      { id: 'g1', type: 'normal', floor: 0, path: beat(8, 26, 40), delay: 6 },
      { id: 'g2', type: 'headphones', floor: 1, path: beat(8, 26, 40) },
      { id: 'g3', type: 'normal', floor: 2, path: beat(8, 26, 40), delay: 6 },
    ],
    traps: [
      { id: 'painting2', kind: 'painting', floor: 2, x: 12 },
      { id: 'bulb2', kind: 'bulb', floor: 2, x: 15 },
      { id: 'jars2', kind: 'jars', floor: 2, x: 19 },
      { id: 'sarcophagus2', kind: 'sarcophagus', floor: 2, x: 23 },
      { id: 'toy2', kind: 'toy', floor: 2, x: 28 },
      { id: 'painting1', kind: 'painting', floor: 1, x: 12 },
      { id: 'bulb1', kind: 'bulb', floor: 1, x: 15 },
      { id: 'mummy', kind: 'mummy', floor: 1, x: 18 },
      { id: 'jars1', kind: 'jars', floor: 1, x: 22 },
      { id: 'toy1', kind: 'toy', floor: 1, x: 28 },
      { id: 'footprints', kind: 'footprints', floor: 0, x: 10 },
      { id: 'sarcophagus', kind: 'sarcophagus', floor: 0, x: 14 },
      { id: 'painting0', kind: 'painting', floor: 0, x: 18 },
      { id: 'bulb0', kind: 'bulb', floor: 0, x: 20 },
      { id: 'jars0', kind: 'jars', floor: 0, x: 24 },
      { id: 'bulb0c', kind: 'bulb', floor: 0, x: 29 },
    ],
  },
  {
    id: 'armoury',
    width: 36,
    floors: [{ x0: 0, x1: 36 }, { x0: 0, x1: 36 }, { x0: 0, x1: 36 }],
    walls: [{ floor: 0, x: 24 }, { floor: 1, x: 10 }, { floor: 2, x: 26 }],
    lamps: [
      { id: 'l0a', floor: 0, x: 10, r: 2.2 },
      { id: 'l0b', floor: 0, x: 20, r: 2.2 },
      { id: 'l1a', floor: 1, x: 12, r: 2.2 },
      { id: 'l1b', floor: 1, x: 22, r: 2.2 },
      { id: 'l2a', floor: 2, x: 11, r: 2.2 },
      { id: 'l2b', floor: 2, x: 21, r: 2.2 },
      { id: 'l2c', floor: 2, x: 31, r: 2.4 },
    ],
    connectors: [
      { kind: 'duct', a: { floor: 2, x: 2 }, b: { floor: 1, x: 2 } },
      { kind: 'duct', a: { floor: 1, x: 2.5 }, b: { floor: 0, x: 2.5 } },
      { kind: 'stairs', a: { floor: 0, x: 31 }, b: { floor: 1, x: 34 } },
      { kind: 'stairs', a: { floor: 1, x: 30 }, b: { floor: 2, x: 33.5 } },
      { kind: 'duct', a: { floor: 2, x: 4.5 }, b: { floor: 2, x: 29 } },
      { kind: 'duct', a: { floor: 1, x: 4.5 }, b: { floor: 1, x: 32.5 } },
      { kind: 'duct', a: { floor: 0, x: 4.5 }, b: { floor: 0, x: 33 } },
    ],
    vent: { floor: 2, x: 1 },
    piece: { floor: 2, x: 31 },
    guards: [
      { id: 'g1', type: 'brave', floor: 0, path: beat(7, 27, 48), delay: 7.6 },
      { id: 'g2', type: 'torch', floor: 1, path: beat(8, 28, 48), delay: 5.6 },
      { id: 'g3', type: 'normal', floor: 2, path: beat(7, 26, 48) },
    ],
    traps: [
      { id: 'footprints', kind: 'footprints', floor: 0, x: 9 },
      { id: 'shields0', kind: 'shields', floor: 0, x: 13 },
      { id: 'armour0', kind: 'armour', floor: 0, x: 15 },
      { id: 'banner0', kind: 'banner', floor: 0, x: 18 },
      { id: 'painting0', kind: 'painting', floor: 0, x: 19.5 },
      { id: 'bulb0', kind: 'bulb', floor: 0, x: 20 },
      { id: 'toy0', kind: 'toy', floor: 0, x: 25 },
      { id: 'painting1', kind: 'painting', floor: 1, x: 12 },
      { id: 'banner1', kind: 'banner', floor: 1, x: 15 },
      { id: 'shields1', kind: 'shields', floor: 1, x: 18 },
      { id: 'bulb1', kind: 'bulb', floor: 1, x: 22 },
      { id: 'armour1', kind: 'armour', floor: 1, x: 24 },
      { id: 'painting2', kind: 'painting', floor: 2, x: 17 },
      { id: 'shields2', kind: 'shields', floor: 2, x: 20 },
      { id: 'bulb2', kind: 'bulb', floor: 2, x: 21 },
      { id: 'toy2', kind: 'toy', floor: 2, x: 26 },
      { id: 'bulb2c', kind: 'bulb', floor: 2, x: 31 },
    ],
  },
  {
    id: 'natural',
    width: 36,
    floors: [{ x0: 0, x1: 36 }, { x0: 0, x1: 36 }, { x0: 0, x1: 36 }],
    walls: [{ floor: 0, x: 28 }, { floor: 1, x: 8 }, { floor: 2, x: 25 }],
    lamps: [
      { id: 'l0a', floor: 0, x: 10, r: 2.2 },
      { id: 'l0b', floor: 0, x: 18, r: 2.6 },
      { id: 'l0c', floor: 0, x: 26, r: 2.2 },
      { id: 'l1a', floor: 1, x: 13, r: 2.2 },
      { id: 'l1b', floor: 1, x: 22, r: 2.2 },
      { id: 'l1c', floor: 1, x: 31, r: 2.4 },
      { id: 'l2a', floor: 2, x: 13, r: 2.2 },
      { id: 'l2b', floor: 2, x: 22, r: 2.2 },
    ],
    connectors: [
      { kind: 'duct', a: { floor: 2, x: 2 }, b: { floor: 1, x: 2 } },
      { kind: 'duct', a: { floor: 1, x: 2.5 }, b: { floor: 0, x: 2.5 } },
      { kind: 'stairs', a: { floor: 0, x: 31 }, b: { floor: 1, x: 34 } },
      { kind: 'stairs', a: { floor: 1, x: 30 }, b: { floor: 2, x: 33.5 } },
      { kind: 'duct', a: { floor: 2, x: 4.5 }, b: { floor: 2, x: 32.5 } },
      { kind: 'duct', a: { floor: 1, x: 4.5 }, b: { floor: 1, x: 32.5 } },
      { kind: 'duct', a: { floor: 0, x: 4.5 }, b: { floor: 0, x: 33 } },
    ],
    vent: { floor: 2, x: 1 },
    piece: { floor: 1, x: 31 },
    guards: [
      { id: 'g1', type: 'brave', floor: 0, path: beat(7, 27, 50), delay: 3.3 },
      { id: 'd1', type: 'dog', floor: 0, path: beat(6, 30, 50, 1.3), speed: 1.3, delay: 3.5 },
      { id: 'g2', type: 'headphones', floor: 1, path: beat(8, 28, 50), delay: 5 },
      { id: 'g3', type: 'torch', floor: 2, path: beat(8, 28, 50), delay: 5 },
    ],
    traps: [
      { id: 'owl2', kind: 'owl', floor: 2, x: 13 },
      { id: 'painting2', kind: 'painting', floor: 2, x: 16 },
      { id: 'whale2', kind: 'whale', floor: 2, x: 19 },
      { id: 'bulb2', kind: 'bulb', floor: 2, x: 22 },
      { id: 'bear2', kind: 'bear', floor: 2, x: 27 },
      { id: 'toy0', kind: 'toy', floor: 0, x: 6 },
      { id: 'bear', kind: 'bear', floor: 0, x: 15.5 },
      { id: 'whale0', kind: 'whale', floor: 0, x: 13.5 },
      { id: 'dino', kind: 'dino', floor: 0, x: 18, floors: [0, 1] },
      { id: 'owl0', kind: 'owl', floor: 0, x: 22 },
      { id: 'footprints', kind: 'footprints', floor: 0, x: 25 },
      { id: 'owl1', kind: 'owl', floor: 1, x: 12 },
      { id: 'bulb1', kind: 'bulb', floor: 1, x: 13 },
      { id: 'painting1', kind: 'painting', floor: 1, x: 16 },
      { id: 'bulb1b', kind: 'bulb', floor: 1, x: 22 },
      { id: 'whale1', kind: 'whale', floor: 1, x: 25 },
      { id: 'toy1', kind: 'toy', floor: 1, x: 28 },
    ],
  },
  {
    id: 'modern',
    width: 34,
    floors: [{ x0: 0, x1: 34 }, { x0: 0, x1: 34 }, { x0: 0, x1: 34 }],
    walls: [{ floor: 0, x: 9 }, { floor: 1, x: 25 }, { floor: 2, x: 27 }],
    lamps: [
      { id: 'l0a', floor: 0, x: 11, r: 2.2 },
      { id: 'l0b', floor: 0, x: 22, r: 2.2 },
      { id: 'l1a', floor: 1, x: 10, r: 2.2 },
      { id: 'l1b', floor: 1, x: 20, r: 2.2 },
      { id: 'l2a', floor: 2, x: 13, r: 2.2 },
      { id: 'l2b', floor: 2, x: 22, r: 2.2 },
      { id: 'l2c', floor: 2, x: 30, r: 2.4 },
    ],
    connectors: [
      { kind: 'duct', a: { floor: 2, x: 2 }, b: { floor: 1, x: 2 } },
      { kind: 'duct', a: { floor: 1, x: 2.5 }, b: { floor: 0, x: 2.5 } },
      { kind: 'stairs', a: { floor: 0, x: 29 }, b: { floor: 1, x: 32 } },
      { kind: 'stairs', a: { floor: 1, x: 28.5 }, b: { floor: 2, x: 32 } },
      { kind: 'duct', a: { floor: 2, x: 4.5 }, b: { floor: 2, x: 28 } },
      { kind: 'duct', a: { floor: 1, x: 4.5 }, b: { floor: 1, x: 31 } },
      { kind: 'duct', a: { floor: 0, x: 4.5 }, b: { floor: 0, x: 31.5 } },
    ],
    vent: { floor: 2, x: 1 },
    piece: { floor: 2, x: 30 },
    guards: [
      { id: 'g1', type: 'headphones', floor: 2, path: beat(7, 25, 46) },
      { id: 'g2', type: 'torch', floor: 1, path: beat(8, 26, 46), delay: 6.4 },
      { id: 'g3', type: 'brave', floor: 0, path: beat(7, 26, 46), delay: 6.9 },
      { id: 'd1', type: 'dog', floor: 0, path: beat(5, 29, 46, 1.3), speed: 1.3, delay: 16 },
    ],
    traps: [
      { id: 'canvas2', kind: 'canvas', floor: 2, x: 13 },
      { id: 'plinth2', kind: 'plinth', floor: 2, x: 11 },
      { id: 'mobile2', kind: 'mobile', floor: 2, x: 15 },
      { id: 'tv2', kind: 'tv', floor: 2, x: 17 },
      { id: 'cubes2', kind: 'cubes', floor: 2, x: 23 },
      { id: 'bulb2c', kind: 'bulb', floor: 2, x: 30 },
      { id: 'plinth1', kind: 'plinth', floor: 1, x: 11 },
      { id: 'plinth1b', kind: 'plinth', floor: 1, x: 21 },
      { id: 'cubes1', kind: 'cubes', floor: 1, x: 14 },
      { id: 'canvas1', kind: 'canvas', floor: 1, x: 17 },
      { id: 'mobile1', kind: 'mobile', floor: 1, x: 19 },
      { id: 'tv1', kind: 'tv', floor: 1, x: 22 },
      { id: 'balloon0', kind: 'balloon', floor: 0, x: 6 },
      { id: 'plinth0', kind: 'plinth', floor: 0, x: 14.5 },
      { id: 'plinth0b', kind: 'plinth', floor: 0, x: 22.5 },
      { id: 'cubes0', kind: 'cubes', floor: 0, x: 15.5 },
      { id: 'tv0', kind: 'tv', floor: 0, x: 16.5 },
      { id: 'canvas0', kind: 'canvas', floor: 0, x: 17.5 },
      { id: 'mobile0', kind: 'mobile', floor: 0, x: 18.5 },
      { id: 'footprints', kind: 'footprints', floor: 0, x: 24 },
    ],
  },
]

export function kindOf(t: TrapDef): Kind & TrapDef {
  return { ...KINDS[t.kind], ...t }
}
