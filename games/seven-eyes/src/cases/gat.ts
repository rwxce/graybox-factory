// It was the cat. In the twin version it was not, and the last picture of both looks the same: a flat Bethlehem and a cat asleep in a scarf of sausages.
import type { Case, CaseFile, Line, Mood, T, Thing } from '../types.ts'
import { nil } from './cast.ts'

export type Keys = readonly (readonly [number, number])[]
/** Thrown things: from one height to another through a peak, slowing at the top. */
export const arc = (t0: number, y0: number, t1: number, y1: number, peak: number): [number, number][] => {
  const up = Math.sqrt(Math.max(0.001, peak - y0)), top = up / (up + Math.sqrt(Math.max(0.001, peak - y1)))
  return Array.from({ length: 11 }, (_, i) => { const k = i / 10, d = k < top ? (top - k) / top : (k - top) / (1 - top); return [t0 + (t1 - t0) * k, peak - (peak - (k < top ? y0 : y1)) * d * d] })
}
/** Falls over like clay: late, fast, with a small bounce. */
const topple = (t: number, side: number): Keys => [[t, 0], [t + 0.1, -8 * side], [t + 0.22, 22 * side], [t + 0.38, 84 * side], [t + 0.5, 74 * side], [t + 0.62, 84 * side]]
const shift = (keys: Keys, by: number): Keys => keys.map(([t, v]) => [t, v + by])
export const flicker = <A extends string, B extends string>(from: number, to: number, a: A, b: B, every = 0.17): [number, A | B][] => Array.from({ length: Math.max(1, Math.ceil((to - from) / every)) }, (_, i) => [from + i * every, i % 2 ? b : a])
const say = (mood: Mood, ca: string, es: string, en: string, wait?: number): Line => ({ who: 'nil', mood, text: [ca, es, en], ...(wait ? { wait } : {}) })

const TABLE = 1.2 // fixed: the height of the moss
const STOMPS = [11.5, 12.0, 12.5, 13.0, 13.5, 14.0]
const N = {
  cat: ['en Botifarra, el gat', 'Butifarra, el gato', 'Botifarra the cat'], fridge: ['la nevera', 'la nevera', 'the fridge'], nil: ['en Nil', 'Nil', 'Nil'], shepherd: ['el pastor', 'el pastor', 'the shepherd'],
  portal: ['el portal de Betlem', 'el portal de Belén', 'the stable'], caganer: ['el caganer', 'el caganer', 'the caganer, busy'], mouse: ['el ratolí', 'el ratón', 'the mouse'], string: ['la tira de botifarres', 'la ristra de butifarras', 'the string of sausages'], none: ['el pessebre', 'el belén', 'the nativity scene'],
} satisfies Record<string, T>

const CAGANER_AT = 11.7, BED = 5.5, FRIDGE = 10 // fixed: places in the room
/** What both versions share: the kitchen, the table and Nil finishing his nativity scene with love. */
function common(v: 0 | 1): Thing[] {
  const quake = (x: number, until: number): Keys => { if (!v) return [[0, TABLE]]; const k: [number, number][] = [[0, TABLE]]; STOMPS.forEach((t, i) => { if (t < until) k.push([t, TABLE], [t + 0.09, TABLE + 0.16 + i * 0.05 + (x % 1) * 0.1], [t + 0.2, TABLE]) }); return k }
  const falls = v ? { b: 11.95, portal: 13.0, washer: 13.55, palm: 14.0 } : { b: 0, portal: 12.95, washer: 13.45, palm: 13.75 }
  return [
    { id: 'hills', name: N.none, kind: 'prop', look: 'gatmuntanyes', room: 'living', x: 7.8, y: 1.0, z: 1.3, tap: false },
    { id: 'table', name: N.none, kind: 'prop', look: 'gatpessebre', room: 'living', x: 7.8, z: 2.4, tap: false },
    { id: 'portal', name: N.portal, kind: 'prop', look: 'gatportal', room: 'living', x: 6.7, y: quake(6.7, falls.portal).map(([t, y]) => [t, y - 0.1] as const), z: 1.7, state: [[0, 'dret'], [falls.portal, 'caigut']], rot: [[falls.portal - 0.35, 0], [falls.portal - 0.2, -5], [falls.portal - 0.05, 6], [falls.portal + 0.12, -3], [falls.portal + 0.3, -2]] },
    { id: 'washer', name: N.none, kind: 'prop', look: 'gatbugadera', room: 'living', x: 4.9, y: quake(4.9, falls.washer), z: 2.25, rot: topple(falls.washer, -1), tap: false },
    { id: 'palm', name: N.none, kind: 'prop', look: 'gatpalmera', room: 'living', x: 3.9, y: quake(3.9, falls.palm), z: 1.75, rot: topple(falls.palm, 1), tap: false },
    // The one who was already as low as one can get.
    { id: 'caganer', name: N.caganer, kind: 'prop', look: 'gatcaganer', room: 'living', x: [[0, 12.05], [0.7, 12.05], [1.2, CAGANER_AT]], y: v ? [[0, 2.1], [0.4, 2.1], [0.8, 2.3], [1.25, TABLE], ...quake(CAGANER_AT, 99).slice(1)] : [[0, 2.1], [0.4, 2.1], [0.8, 2.3], [1.25, TABLE], [10.45, TABLE], [10.55, 1.4], [10.7, TABLE]], z: [[0, 3.2], [1.25, 2.3]], state: v ? [[0, 'pau'], [11.5, 'mira'], [14.8, 'pau']] : [[0, 'pau'], [10.4, 'mira'], [11.4, 'pau'], [14.7, 'mira'], [15.3, 'pau']], rot: [[14.9, 0], [15.05, -5], [15.3, 0]] },
    { id: 'bed', name: ['el coixí del gat', 'el cojín del gato', 'the cat’s cushion'], kind: 'prop', look: 'gatcoixi', room: 'living', x: BED, z: 3.6, tap: false },
  ]
}
const mouse = (from: number): Thing => ({ id: 'mouse', name: N.mouse, kind: 'prop', look: 'gatratoli', room: [[0, null], [from, 'kitchen']], x: [[from, 16.6], [from + 2.4, 8.6], [from + 3.6, 8.6], [from + 5.6, 2.6]], z: 3.4, flip: true, state: [...flicker(from, from + 2.4, 'a', 'b', 0.12), [from + 2.4, 'glam'], ...flicker(from + 3.6, from + 6, 'a', 'b', 0.12)] })

function itWasTheCat(): Case {
  const X: Keys = [[0, 5], [1.7, 5], [2.3, 7.4], [3.0, 7.4], [3.4, 10.1], [4.8, 10.1], [5.25, 6.4], [6.3, 6.4], [8.75, -2], [8.9, 17.6], [9.9, 14.2], [10.3, 12.2], [11.7, 8.2], [12.25, 8.2], [13.8, 4.0], [14.0, 4.0], [14.35, BED]]
  const things: Thing[] = [
    ...common(0),
    { id: 'fridge', name: N.fridge, kind: 'prop', look: 'gatnevera', room: 'kitchen', x: FRIDGE, z: 1.5, state: [[0, 'tancada'], [2.8, 'oberta'], [4.8, 'buida']], glow: [[0, 0], [2.8, 0.4]], rot: [[3.4, 0], [3.6, 1.5], [3.8, -1.5], [4.0, 1.5], [4.2, -1.5], [4.4, 1.2], [4.6, 0]] },
    { id: 'cat', name: N.cat, kind: 'prop', look: 'gatcat', room: [[0, 'kitchen'], [8.8, 'living']], x: X,
      y: [[0, 0], ...arc(3.0, 0, 3.4, 1.35, 2.3), [3.6, 1.35], [3.75, 1.5], [3.9, 1.35], [4.2, 1.35], [4.35, 1.5], [4.5, 1.35], ...arc(4.8, 1.35, 5.25, 0, 2.2), ...arc(9.9, 0, 10.3, TABLE, 2.6), ...arc(14.0, TABLE, 14.35, 0.45, 2.2)], z: [[0, 2.8], [8.8, 2.8], [9.9, 2.8], [10.3, 2.05], [14.0, 2.05], [14.35, 3.7]],
      flip: [[0, false], [3.75, true], [4.1, false], [4.45, true], [4.7, true], [5.25, false], [6.3, true], [14.0, false], [14.9, true]], rot: [[3.0, 0], [3.2, -14], [3.4, 0], [9.9, 0], [10.05, 16], [10.3, 0], [14.0, 0], [14.15, 12], [14.35, 0]],
      state: [[0, 'sit'], ...flicker(1.7, 2.3, 'walk1', 'walk2'), [2.3, 'reach'], [3.0, 'walk1'], [3.4, 'rummage'], [4.8, 'leap'], [5.25, 'glam'], [5.85, 'glam2'], ...flicker(6.3, 9.9, 'scarf1', 'scarf2'), [9.9, 'leap'], ...flicker(10.3, 11.7, 'scarf1', 'scarf2'), [11.7, 'glam'], ...flicker(12.25, 14.0, 'scarf1', 'scarf2'), [14.0, 'leap'], [14.35, 'glam2'], [14.9, 'dormbufanda']] },
    { id: 'string', name: N.string, kind: 'prop', look: 'gatristra', room: [[0, null], [5.25, 'kitchen'], [8.8, 'living'], [14.15, null]], x: shift(X, 2.7), y: [[0, 0], [9.9, 0], [10.3, 0.9], [10.7, TABLE]], z: [[0, 2.75], [9.9, 2.75], [10.3, 2.1]], flip: true, state: [[0, 'a'], ...flicker(6.3, 11.7, 'a', 'b', 0.2), [11.7, 'a'], ...flicker(12.25, 14.2, 'a', 'b', 0.2)], rot: [[9.9, 0], [10.1, -20], [10.5, 0]] },
    { id: 'shepB', name: N.shepherd, kind: 'prop', look: 'gatpastor', room: 'living', x: [[11.3, 10.6], [11.9, 9.75], [12.5, 10.85]], y: [[0, TABLE], ...arc(11.3, TABLE, 12.5, 2.35, 6.1)], z: [[11.3, 2.2], [11.7, 2.7]], rot: [[11.3, 0], [12.5, 720]], state: [[0, 'b'], [11.3, 'b/vola'], [14.4, 'b/son']] },
    { id: 'shepA', name: N.shepherd, kind: 'prop', look: 'gatpastor', room: 'living', x: [[12.3, 9.6], [13.1, 8.15]], y: [[0, TABLE], ...arc(12.3, TABLE, 13.1, 2.35, 5.7)], z: [[12.3, 2.2], [12.6, 2.7]], rot: [[12.3, 0], [13.1, -360]], state: [[0, 'a'], [11.9, 'a/vola']] },
    { id: 'star', name: N.none, kind: 'prop', look: 'gatestrella', room: [[0, 'living'], [14.3, null]], x: [[12.95, 6.9], [14.3, 9.45]], y: [[0, 4.1], ...arc(12.95, 4.1, 14.3, 5.6, 8)], z: 2.2, rot: [[12.95, 0], [14.3, 700]], tap: false },
    { id: 'nil', name: N.nil, kind: 'puppet', look: 'nil', clothes: nil, room: [[0, 'living'], [3.9, null], [10.5, 'living']],
      x: [[0, 13.1], [1.35, 13.1], [1.8, 13.5], [2.7, 13.5], [3.9, 17.2], [10.5, 17], [11.3, 14.2], [11.75, 13.8], [11.92, 13.35], [12.2, 10.4], [12.5, 9.5]], y: [[0, 0], [11.75, 0], ...arc(11.75, 0, 12.2, 0.5, 3.7), [12.5, 0.3]], z: [[0, 3], [11.75, 3], [12.2, 1.95]],
      rot: [[11.72, 0], [11.86, 30], [12.02, 30], [12.2, 0]], flip: [[0, true], [2.7, false], [10.5, true], [13.7, false], [14.6, true]], pose: [[0, 'hold'], [1.0, 'reach'], [1.35, 'stand'], [1.9, 'hide'], [10.5, 'run'], [11.3, 'shrug'], [11.7, 'climb'], [13.1, 'shrug']],
      mood: [[0, 'sweet'], [1.5, 'proud'], [10.5, 'shout'], [11.3, 'shock'], [13.4, 'collapse'], [14.3, 'shock'], [14.9, 'nervous']], hat: [[0, null], [14.3, 'gatestrella']] },
    mouse(9.6),
  ]
  const saving = [say('sweet', 'Els estava salvant.', 'Los estaba salvando.', 'I was saving them.'), say('nervous', 'Aquest encara respira.', 'Este todavía respira.', 'This one’s still breathing.', 0.6)]
  return { ...shared, who: ['nil'], things, right: 'present',
    rungs: [
      { claim: ['Ha sigut el gat, amb una bufanda de botifarres', 'Ha sido el gato, con una bufanda de butifarras', 'It was the cat, in a scarf of sausages'], picture: ['gatcat:glam'], backs: true,
        proofs: [{ thing: 'cat', room: 'kitchen', from: 3, to: 8.4 }, { thing: 'cat', room: 'living', from: 9.2, to: 16 }, { thing: 'string', from: 5.25, to: 14.15 }],
        answer: [say('proud', 'Ho veu?', '¿Lo ve?', 'See?', 0.5), say('think', 'I ja li he dit que no li quedaven bé.', 'Y mira que le dije que no le quedaban bien.', 'And I told him they didn’t suit him.', 0.5), say('whisper', 'I al caganer no li ha passat res.', 'Y al caganer no le ha pasado nada.', 'And the little man having a poo? Not a scratch.', 0.8)] },
      { claim: ['Al caganer no li ha passat res', 'Al caganer no le ha pasado nada', 'The little man having a poo is fine'], picture: ['gatcaganer'], backs: true,
        proofs: [{ thing: 'caganer', room: 'living', from: 11.4, to: 16 }],
        answer: [say('proud', 'Ja estava ajupit.', 'Ya estaba agachado.', 'He was already squatting.', 0.9)] },
    ],
    decoys: [
      { thing: 'nil', room: 'living', from: 10.5, to: 16, answer: saving }, { thing: 'shepA', from: 11.9, to: 16, answer: saving }, { thing: 'shepB', from: 11.3, to: 16, answer: saving }, { thing: 'nil:hat', from: 14.3, to: 16, answer: saving },
      { thing: 'portal', from: 12.9, to: 16, answer: flat },
      { thing: 'fridge', from: 0, to: 16, answer: [say('think', 'La nevera no ha sigut.', 'La nevera no ha sido.', 'It wasn’t the fridge.'), say('calm', 'No surt mai de la cuina.', 'No sale nunca de la cocina.', 'It never leaves the kitchen.', 0.4)] },
      { thing: 'mouse', from: 9.6, to: 16, answer: fashion },
    ],
    present: [say('smile', 'Gràcies.', 'Gracias.', 'Thank you.'), say('sweet', 'En vol un, de pastor? Me’n sobren.', '¿Quiere un pastor? Me sobran.', 'Would you like a shepherd? I have spares.', 0.6)],
    coal: [say('calm', 'El gat m’ha dit que passaria.', 'El gato me dijo que pasaría.', 'The cat said this would happen.', 1)],
    blind: [say('shock', 'Ja està?', '¿Ya está?', 'Is that it?', 0.4), say('think', 'I de les botifarres, no en vol saber res?', '¿Y de las butifarras no quiere saber nada?', 'Don’t you want to hear about the sausages?', 0.4)],
    reprimand: [{ who: 'page', mood: 'calm', text: ['El gat també ha escrit la carta.', 'El gato también ha escrito la carta.', 'The cat has written to the Kings too.'] }, { who: 'page', mood: 'think', wait: 0.5, text: ['Demana més botifarres.', 'Pide más butifarras.', 'He’s asking for more sausages.'] }],
    ending: { present: ['En Nil ha repartit els pastors que li sobraven. El gat estrena bufanda.', 'Nil ha repartido los pastores que le sobraban. El gato estrena bufanda.', 'Nil gave away his spare shepherds. The cat has a new scarf.'], coal: ['En Nil ha posat el carbó al pessebre. Diu que fa de muntanya.', 'Nil ha puesto el carbón en el belén. Dice que hace de montaña.', 'Nil put the coal in the nativity scene. He says it’s a mountain.'] },
  }
}

function itWasNil(): Case {
  const steps: [number, number][] = STOMPS.map((t, i) => [t, 11.6 - i * 1.26])
  const X: Keys = [[0, 13.1], [1.35, 13.1], [1.8, 13.5], [2.7, 13.5], [3.9, 17.2], [4.0, -1], [5.6, 7.2], [6.4, 7.2], [6.7, 7.4], [7.2, 6.4], [8.0, 6.4], [9.95, -1.6], [10.1, 17.2], [11.0, 14], ...steps, [14.35, 5.3], [14.65, 3.0], [16, 3.0]]
  const Y: Keys = [[0, 0], [11.0, 0], ...arc(11.0, 0, 11.45, 1.1, 2.2), ...STOMPS.slice(0, -1).flatMap((t) => [[t, 1.1], [t + 0.25, 1.65], [t + 0.42, 1.5]] as [number, number][]), [14.0, 1.1], [14.35, 1.1], ...arc(14.38, 1.1, 14.65, 0, 1.5)]
  const things: Thing[] = [
    ...common(1),
    { id: 'fridge', name: N.fridge, kind: 'prop', look: 'gatnevera', room: 'kitchen', x: FRIDGE, z: 1.5, state: [[0, 'tancada'], [6.2, 'oberta'], [6.45, 'buida']], glow: [[0, 0], [6.2, 0.4]] },
    // Asleep from the first second to the last, whatever lands on him.
    { id: 'cat', name: N.cat, kind: 'prop', look: 'gatcat', room: 'living', x: BED, y: 0.45, z: 3.7, flip: true, state: [[0, 'dorm'], [14.95, 'dormbufanda']], size: Array.from({ length: 17 }, (_, i) => [i, i % 2 ? 1.035 : 1]), rot: [[13.35, 0], [13.42, 3], [13.6, 0]] },
    { id: 'shepB', name: N.shepherd, kind: 'prop', look: 'gatpastor', room: 'living', x: 10.6, y: [[0, TABLE], [11.5, TABLE], [11.6, 1.5], [11.7, TABLE]], z: 2.2, rot: topple(11.95, 1), state: [[0, 'b'], [11.5, 'b/vola']], tap: false },
    { id: 'shepA', name: N.shepherd, kind: 'prop', look: 'gatpastor', room: 'living', x: [[12.4, 9.6], [13.35, 5.4]], y: [[0, TABLE], [12, TABLE], [12.1, 1.5], [12.2, TABLE], ...arc(12.4, TABLE, 13.35, 1.35, 5.8)], z: [[12.4, 2.2], [12.8, 3.8]], rot: [[12.4, 0], [13.35, -720]], state: [[0, 'a'], [11.5, 'a/vola'], [13.7, 'a/son']], tap: false },
    { id: 'star', name: N.none, kind: 'prop', look: 'gatestrella', room: 'living', x: [[13, 6.9], [13.6, 7.6]], y: [[0, 4.1], ...arc(13, 4.1, 13.6, TABLE, 5)], z: 2.2, rot: [[13, 0], [13.6, 200]], tap: false },
    { id: 'pull', name: N.string, kind: 'prop', look: 'gatristra', room: [[0, null], [6.45, 'kitchen'], [7.2, null]], x: [[6.45, 9.7], [6.7, 9.6], [7.2, 8.6]], y: [[6.45, 2.0], [7.2, 2.2]], z: 2.9, flip: true, rot: -6, state: flicker(6.45, 7.2, 'a', 'b', 0.12), tap: false },
    { id: 'tail', name: N.string, kind: 'prop', look: 'gatcua', room: [[0, null], [8.0, 'kitchen'], [10.05, 'living'], [14.95, null]], x: shift(X, 1.85), y: shift(Y, 0.2), z: [[0, 2.9], [11.0, 2.9], [11.45, 1.95], [14.35, 1.95], [14.65, 3.5]], flip: true, state: flicker(8, 15, 'a', 'b', 0.25), tap: false },
    { id: 'nil', name: N.nil, kind: 'puppet', look: 'nil', clothes: nil, room: [[0, 'living'], [3.95, 'kitchen'], [10.02, 'living']], x: X, y: Y, z: [[0, 3], [11.0, 3], [11.45, 2.0], [14.35, 2.0], [14.65, 3.6]],
      flip: [[0, true], [2.7, false], [5.7, true], [6.0, false], [8.0, true], [14.4, false]], rot: [[11.45, 0], ...STOMPS.map((t, i): [number, number] => [t + 0.05, i % 2 ? 7 : -7]), [14.35, 0]],
      pose: [[0, 'hold'], [1.0, 'reach'], [1.35, 'stand'], [1.9, 'hide'], [3.95, 'tiptoe'], [5.6, 'hide'], [6.0, 'reach'], [6.45, 'pull'], [7.2, 'swear'], [7.6, 'climb'], [8.0, 'hold'], [13.95, 'climb'], [14.35, 'hold'], [14.65, 'push'], [15.2, 'hide']],
      mood: [[0, 'sweet'], [1.5, 'proud'], [3.95, 'smug'], [5.6, 'nervous'], [6.2, 'shock'], [7.2, 'proud'], [7.6, 'shout'], [8.0, 'smug'], [11.0, 'shout'], [14.4, 'nervous'], [15.2, 'sweet']], back: [[0, null], [7.2, 'gatscarf'], [14.95, null]] },
    mouse(10.2),
  ]
  const never = say('smug', 'I jo no he obert mai la nevera. No hi arribo.', 'Y yo no he abierto nunca la nevera. No llego.', 'And I’ve never opened the fridge. I can’t reach.', 0.4)
  const pyjamas = [say('shock', 'Aquell és el gat.', 'Ese es el gato.', 'That’s the cat.', 0.6), say('excuse', 'S’ha posat el meu pijama.', 'Se ha puesto mi pijama.', 'He’s got my pyjamas on.', 0.7), never]
  const meow = [say('shock', 'Soc el gat.', 'Soy el gato.', 'I’m the cat.', 1), say('sweet', 'Miau.', 'Miau.', 'Meow.', 0.6), say('think', '…Els gats no van a l’escola, oi?', '…Los gatos no van al cole, ¿verdad?', '…Cats don’t go to school, do they?', 1)]
  return { ...shared, who: ['nil'], things, right: 'coal',
    rungs: [
      { claim: ['Ha sigut el gat, amb una bufanda de botifarres', 'Ha sido el gato, con una bufanda de butifarras', 'It was the cat, in a scarf of sausages'], picture: ['gatcat:glam'],
        proofs: [
          { thing: 'cat', from: 0, to: 16 }, { thing: 'nil', room: 'living', from: 10.1, to: 14.4, answer: pyjamas }, { thing: 'nil:back', room: 'living', from: 10.1, to: 14.4, answer: pyjamas },
          ...['nil', 'nil:back'].map((thing) => ({ thing, room: 'living', from: 14.4, to: 16, answer: [say('nervous', 'Li tornava la bufanda.', 'Le devolvía la bufanda.', 'I was giving him his scarf back.', 0.7), say('sweet', 'Se la deixa a tot arreu.', 'Se la deja por todas partes.', 'He leaves it everywhere.', 0.3), never] })),
        ],
        answer: [say('nervous', 'Fa veure que dorm.', 'Se hace el dormido.', 'He’s pretending to be asleep.', 0.7), say('excuse', 'És molt bon actor.', 'Es muy buen actor.', 'He’s a very good actor.', 0.4), never] },
      { claim: ['No he obert mai la nevera', 'No he abierto nunca la nevera', 'I’ve never opened the fridge'], picture: ['no', 'nil', 'gatnevera:oberta'],
        proofs: [{ thing: 'nil', room: 'kitchen', from: 5.9, to: 9.8 }, { thing: 'nil:back', room: 'kitchen', from: 7.2, to: 9.8 }, { thing: 'fridge', from: 6.2, to: 8.4 }], answer: meow },
    ],
    decoys: [
      { thing: 'caganer', from: 1.25, to: 16, answer: [say('proud', 'No li ha passat res.', 'No le ha pasado nada.', 'Nothing happened to him.'), say('calm', 'Ja estava ajupit.', 'Ya estaba agachado.', 'He was already squatting.', 0.8)] },
      { thing: 'portal', from: 12.95, to: 16, answer: flat },
      { thing: 'fridge', from: 9, to: 16, answer: [say('think', 'S’ha obert sola.', 'Se ha abierto sola.', 'It opened by itself.'), say('calm', 'Tenia calor.', 'Tenía calor.', 'It was feeling hot.', 0.5)] },
      { thing: 'mouse', from: 10.2, to: 16, answer: fashion },
    ],
    coal: [say('sweet', 'Miau?', '¿Miau?', 'Meow?', 0.7), say('excuse', 'El carbó del gat ja l’hi guardo jo. A la panxa.', 'El carbón del gato ya se lo guardo yo. En la barriga.', 'I’ll look after the cat’s coal for him. In my tummy.', 0.6)],
    present: [say('smile', 'Gràcies!', '¡Gracias!', 'Thank you!'), say('whisper', 'El gat també en vol un. Per no dir res.', 'El gato también quiere uno. Por no decir nada.', 'The cat wants one too. For keeping quiet.', 0.6)],
    blind: [say('shock', 'I el gat? A ell no li dona res?', '¿Y el gato? ¿A él no le da nada?', 'What about the cat? Doesn’t he get any?', 0.4)],
    reprimand: [{ who: 'page', mood: 'calm', text: ['Ses Majestats anaven cap a Betlem.', 'Sus Majestades iban hacia Belén.', 'Their Majesties were on their way to Bethlehem.'] }, { who: 'page', mood: 'think', wait: 0.8, text: ['Diuen que ja no hi és.', 'Dicen que ya no está.', 'They say it’s gone.'] }],
    ending: { coal: ['En Nil ha ofert carbó al gat. El gat ha fet veure que dormia.', 'Nil le ha ofrecido carbón al gato. El gato se ha hecho el dormido.', 'Nil offered the cat some coal. The cat pretended to be asleep.'], present: ['En Nil ha obert el regal a quatre potes. Per si de cas.', 'Nil ha abierto el regalo a cuatro patas. Por si acaso.', 'Nil opened his present on all fours. Just in case.'] },
  }
}

const flat = [say('think', 'Això és Betlem.', 'Esto es Belén.', 'That’s Bethlehem.'), say('nervous', 'Abans era més alt.', 'Antes era más alto.', 'It used to be taller.', 0.6)]
const fashion = [say('think', 'Aquest també en porta?', '¿Este también lleva?', 'He’s wearing one too?'), say('calm', 'Doncs deu estar de moda.', 'Pues será la moda.', 'It must be the fashion.', 0.5)]
const shared = {
  id: 'gat', title: ['Ha sigut el gat', 'Ha sido el gato', 'It was the cat'] as T, seconds: 16,
  rooms: [{ id: 'living', set: 'living', name: ['la sala', 'la sala', 'the living room'], light: 'evening' }, { id: 'kitchen', set: 'kitchen', name: ['la cuina', 'la cocina', 'the kitchen'], light: 'evening' }],
  opening: [
    say('sulk', 'Ha sigut el gat.', 'Ha sido el gato.', 'It was the cat.'),
    say('calm', 'S’ha posat les botifarres de bufanda i se n’ha anat a passejar per Betlem.', 'Se ha puesto las butifarras de bufanda y se ha ido a pasear por Belén.', 'He put the sausages on as a scarf and strolled off through Bethlehem.', 0.6),
  ],
  so: [say('think', 'Això no ha sigut. Ho hauria vist.', 'Eso no ha sido. Lo habría visto.', 'It wasn’t that. I’d have seen it.'), say('calm', 'Per què té el dit tan llarg?', '¿Por qué tiene el dedo tan largo?', 'Why is your finger so long?'), say('sweet', 'Miri més avall. Jo sempre miro avall.', 'Mire más abajo. Yo siempre miro abajo.', 'Look lower down. I always look lower down.')],
} satisfies Partial<Case>
export default { id: 'gat', variants: 2, make: (v) => (v ? itWasNil() : itWasTheCat()) } satisfies CaseFile
