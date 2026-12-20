// The museum. One building, three nights: each night adds guards, puts out lights and asks for more pieces.
// The map is in tiles of TILE metres. x grows east, z grows south.
//   #  wall          .  floor        +  open doorway (floor)
//   g  floor under a green emergency light
//   h  a hiding place (curtain, empty case)        o  a statue on its plinth (blocks)
//   s  where the witch comes in      d  the loading dock: the way in and out
export const TILE = 2 // fixed: the grid the map is drawn on; changing it changes every coordinate below

export const MAP = [
  '########################',
  '#h....#......#.....h...#',
  '#.....#......#.........#',
  '#..g..+..g...+....g....#',
  '#.....#......#......o..#',
  '#.....#......#.........#',
  '###+######+#####+#######',
  '#s.....................d',
  '#..g.........g......g..#',
  '###+######+#####+#######',
  '#.....#....o.#.........#',
  '#..g..+..g...+.........#',
  '#h....#......#....h....#',
  '########################',
]

export type Side = 'n' | 's' | 'e' | 'w' | 'floor'
export type PieceKind = 'painting' | 'statue' | 'armour' | 'sarcophagus'
export interface PieceDef { id: string; kind: PieceKind; x: number; z: number; side: Side; room: string; valuable: boolean }

// Every exhibit can be hexed; the valuable ones can be the night's targets.
export const PIECES: PieceDef[] = [
  { id: 'p1', kind: 'painting', x: 3, z: 1, side: 'n', room: 'A', valuable: true },
  { id: 'p2', kind: 'painting', x: 1, z: 4, side: 'w', room: 'A', valuable: false },
  { id: 'p3', kind: 'painting', x: 9, z: 1, side: 'n', room: 'B', valuable: true },
  { id: 'p4', kind: 'painting', x: 12, z: 4, side: 'e', room: 'B', valuable: false },
  { id: 'p5', kind: 'painting', x: 17, z: 1, side: 'n', room: 'C', valuable: true },
  { id: 'p6', kind: 'painting', x: 22, z: 2, side: 'e', room: 'C', valuable: true },
  { id: 'p7', kind: 'statue', x: 20, z: 4, side: 'floor', room: 'C', valuable: true },
  { id: 'p8', kind: 'armour', x: 14, z: 5, side: 'w', room: 'C', valuable: false },
  { id: 'p9', kind: 'painting', x: 3, z: 12, side: 's', room: 'D', valuable: true },
  { id: 'p10', kind: 'painting', x: 5, z: 10, side: 'e', room: 'D', valuable: false },
  { id: 'p11', kind: 'painting', x: 9, z: 12, side: 's', room: 'E', valuable: true },
  { id: 'p12', kind: 'statue', x: 11, z: 10, side: 'floor', room: 'E', valuable: false },
  { id: 'p13', kind: 'sarcophagus', x: 16, z: 12, side: 's', room: 'F', valuable: false },
  { id: 'p14', kind: 'painting', x: 22, z: 11, side: 'e', room: 'F', valuable: true },
  { id: 'p15', kind: 'painting', x: 19, z: 10, side: 'n', room: 'F', valuable: false },
  { id: 'p16', kind: 'painting', x: 7, z: 7, side: 'n', room: 'hall', valuable: false },
  { id: 'p17', kind: 'painting', x: 19, z: 8, side: 's', room: 'hall', valuable: false },
]

export const BOOK_SPOTS: [number, number][] = [[5, 1], [12, 1], [22, 5], [1, 10], [7, 12], [22, 12], [14, 1], [12, 12]]

// Patrol routes: tile x, tile z, the heading the guard looks around at that point (degrees: 0 east, 90 south,
// 180 west, 270 north) and how long he stays (× the pause time). Each route is a loop.
export type Waypoint = [number, number, number, number]
export const ROUTES: Record<string, Waypoint[]> = {
  top: [[3, 7, 270, 0.5], // looks up into gallery A, not back at the entrance 4 m away
    [3, 3, 270, 1], [2, 4, 180, 1], [6, 3, 0, 0], [9, 3, 270, 1], [11, 4, 0, 1], [13, 3, 0, 0], [17, 3, 270, 1], [21, 3, 0, 1], [16, 5, 180, 1], [16, 7, 180, 0]],
  bottom: [[3, 8, 90, 0.5], [3, 11, 90, 1], [4, 10, 0, 1], [6, 11, 0, 0], [9, 11, 90, 1], [13, 11, 0, 0], [16, 11, 90, 1], [21, 11, 0, 1], [19, 10, 270, 1], [16, 8, 180, 0]],
  hall: [[2, 7, 0, 1], [12, 8, 0, 0], [22, 8, 0, 1], [12, 7, 180, 0]],
}

// Each night: the patrols, how many pieces to take (each one watched by a guard standing at his post,
// looking at it), how many emergency lights are dead, how many spellbooks lie around.
export interface NightDef { patrols: { route: string; reversed?: boolean; start?: number }[]; targets: number; lightsOut: number; books: number }
export const NIGHTS: NightDef[] = [
  { patrols: [{ route: 'top' }], targets: 2, lightsOut: 0, books: 2 },
  { patrols: [{ route: 'top' }, { route: 'bottom' }], targets: 2, lightsOut: 2, books: 1 },
  { patrols: [{ route: 'top' }, { route: 'bottom' }], targets: 3, lightsOut: 4, books: 1 },
]
export const POST_DISTANCE = 5 // fixed: how far in front of his piece a posted guard stands, in metres

export const START: [number, number] = [1, 7]
export const DOCK: [number, number] = [23, 7]
export const CAT_START: [number, number] = [12, 8]
