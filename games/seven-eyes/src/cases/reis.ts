// Case 14. The three Kings swear they have never been in your chimney. Funny until the parcel; after that, as few words as possible.
import type { CaseFile, Line, Num, Pose, Mood, Thing, Step } from '../types.ts'
import { baltasar, gaspar, melcior } from './cast.ts'
import { ROPE as CORDA, ropeAt } from '../art/rope.ts'
import { flick, glide, shake } from './camells.ts'

type Keys = readonly (readonly [number, number])[]
/** Up the rope hand over hand: pull, breathe, pull. */
const haul = (from: number, to: number, t1: number, pulls: number): Keys => glide(Array.from({ length: pulls * 2 + 1 }, (_, i) => { const n = Math.ceil(i / 2); return [t1 * (i / (pulls * 2)), from + (to - from) * (n / pulls)] as const }))
const ROPE = (x: number) => 3.4 + (x - 5.24) / 5.6 * 2.8 - 3.3 // fixed: their hands on the rope, which goes from the camel's mouth to the chimney
const climber = (from: number, top: number, pulls: number) => {
  const x = haul(from, 10, top, pulls)
  return { x: [...x, [top + 0.1, 9.9], [top + 0.5, 11.6], [top + 1, 11.6]] as Keys, y: [...x.map(([t, v]) => [t, Math.max(ROPE(v), ropeAt(v) - 2.7)] as const), [top + 0.1, ROPE(10) - 0.3], [top + 0.3, 5.4], [top + 0.5, 5.7], [top + 0.62, 5.2], [top + 1, 1.6]] as Keys }
}
/** Down the chimney with the whole weight of a king. */
const fall = (t: number): Keys => [[t, 8.6], [t + 0.2, 6.6], [t + 0.4, 0], [t + 0.52, 0.35], [t + 0.64, 0]]
const up = (t: number): Keys => glide([[t, 0], [t + 0.15, -0.25], [t + 0.55, 8.6]])
const SMALL = 0.55, ROUND = 0.85, TIGHT = 0.5 // fixed: far away on the roof, near in your hearth, and three in one chimney
const m = melcior, g = gaspar, b = baltasar
const L = (who: Line['who'], mood: Mood, ca: string, es: string, en: string, wait?: number): Line => ({ who, mood, text: [ca, es, en], ...(wait ? { wait } : {}) })

/** Every king: the rope, the fall, the hearth, and out of the chimney again with nothing to hold on to. */
const king = (id: 'melcior' | 'gaspar' | 'baltasar', o: { from: number; top: number; pulls: number; land: number; leave: number; pop: number; rim: number; z: number; x: Keys; hops?: Keys; zs?: Keys; pose: [number, Pose][]; mood: [number, Mood][]; flip: [number, boolean][]; hand?: Step<string | null> }): Thing => {
  const c = climber(o.from, o.top, o.pulls), gone = o.top + 1, out = o.leave + 0.6
  return {
    id, name: id === 'melcior' ? ['en Melcior', 'Melchor', 'Melchior'] : id === 'gaspar' ? ['en Gaspar', 'Gaspar', 'Caspar'] : ['en Baltasar', 'Baltasar', 'Balthazar'], kind: 'puppet', look: id, clothes: { melcior: m, gaspar: g, baltasar: b }[id],
    room: [[0, 'sostre'], [gone, null], [o.land, 'llar'], [out, null], [o.pop, 'sostre']],
    size: [[0, SMALL], [gone, SMALL], [gone + 0.01, ROUND], [out, ROUND], [out + 0.01, TIGHT]],
    x: [...c.x, [o.land, 8], ...o.x, [o.leave, 8], [out, 8], [out + 0.01, o.rim], [16, o.rim]],
    y: [...c.y, ...fall(o.land), ...(o.hops ?? []), ...up(o.leave), ...glide([[o.pop, 1.6], [o.pop + 0.35, 4.9], [o.pop + 0.5, 4.5], [14.5, 4.5], [14.6, 4.8], [14.75, 4.5]])],
    z: [[0, 3.6], [o.top + 0.5, 3.6], [o.top + 0.51, 2.35], [gone, 2.35], [gone + 0.01, 0.66], [o.land + 0.7, 0.66], ...(o.zs ?? [[o.land + 1, 2.6]] as Keys), [o.leave - 0.35, 2.6], [o.leave - 0.05, 0.66], [out, 0.66], [out + 0.01, o.z]],
    rot: [...glide([[0, 0], [o.top, 0], [o.top + 0.3, -14], [o.top + 0.5, 4], [o.top + 0.7, 0]]), [o.land, 0]],
    rope: ropeAt, pose: [[0, 'haul'], [o.top + 0.45, 'hide'], [o.land, 'climb'], [o.land + 0.4, 'crouch'], ...o.pose, [o.leave, 'climb'], [o.pop, 'stand'], [14.45, 'reach'], [15.1, 'stand']],
    mood: [[0, 'nervous'], [o.top + 0.3, 'proud'], [o.land, 'shock'], ...o.mood, [o.pop, 'smile'], [14.45, 'shock'], [15.1, 'sulk']],
    flip: [[0, false], ...o.flip, [o.pop, false], [15, true]], ...(o.hand ? { hand: o.hand } : {}),
  }
}
const STILL = [7.1, 9.4] as const // fixed: the poker is on the floor, and nobody breathes
const CLANG = 7 // fixed: a second of the little film

const PILLOW: readonly Line[] = [
  L('melcior', 'proud', 'Aquell soc jo.', 'Ese soy yo.', 'That’s me.', 0.6),
  L('melcior', 'excuse', 'Surto molt malament als pessebres.', 'Salgo fatal en los belenes.', 'I never look good in nativity scenes.', 0.8),
  L('gaspar', 'smug', 'I això d’estar-nos quiets no ho sabem fer.', 'Y eso de estarnos quietos no lo sabemos hacer.', 'And keeping still? We’ve never known how.', 0.3),
]
const ROPED: readonly Line[] = [
  L('gaspar', 'excuse', 'Érem uns altres tres reis.', 'Éramos otros tres reyes.', 'Those were three other kings.', 0.7),
  L('melcior', 'proud', 'Igual de guapos.', 'Igual de guapos.', 'Just as handsome.', 0.3),
  L('baltasar', 'whisper', 'Ha sigut el camell.', 'Ha sido el camello.', 'It was the camel.', 0.6),
  L('melcior', 'swear', 'I jo no m’he mogut del pessebre.', 'Y yo no me he movido del belén.', 'And I never left the nativity scene.', 0.4),
]
const PARCEL: readonly Line[] = [
  L('baltasar', 'calm', 'Fa quatre-cents anys que ens dius qui mereix un regal.', 'Hace cuatrocientos años que nos dices quién merece un regalo.', 'For four hundred years you’ve told us who deserves a present.', 3),
  L('gaspar', 'calm', 'I mai no ens has dit què volies.', 'Y nunca nos has dicho qué querías tú.', 'And you never told us what you wanted.', 1.1),
  L('melcior', 'nervous', 'Hem hagut de mentir.', 'Hemos tenido que mentir.', 'We had to lie.', 1.4),
  L('melcior', 'sweet', 'Mentim molt malament, oi?', 'Mentimos fatal, ¿verdad?', 'We lie very badly, don’t we?', 0.8),
]

export default {
  id: 'reis', variants: 1,
  make: () => ({
    id: 'reis', title: ['L’últim cas', 'El último caso', 'The last case'], who: ['melcior', 'gaspar', 'baltasar'], seconds: 16, free: true, order: 'free', tell: 0.7,
    rooms: [
      { id: 'sostre', set: 'street', name: ['la teva teulada', 'tu tejado', 'your roof'], light: 'dim', lift: 0.95 },
      { id: 'llar', set: 'hearth', name: ['la teva llar', 'tu hogar', 'your hearth'], light: 'evening' },
      { id: 'llenya', set: 'hearth', name: ['darrere la llenya', 'detrás de la leña', 'behind the firewood'], light: 'dim' },
    ],
    things: [
      { id: 'cel', name: ['la nit', 'la noche', 'the night'], kind: 'prop', look: 'cel', room: 'sostre', x: 8, y: -0.6, z: 0.88, glow: 0.28, glowColour: '#ffe9b8', tap: false },
      { id: 'teulat', name: ['la teulada', 'el tejado', 'the roof'], kind: 'prop', look: 'teulat', room: 'sostre', x: 11.4, y: -0.7, z: 2.5, tap: false },
      { id: 'xemeneia', name: ['la xemeneia', 'la chimenea', 'the chimney'], kind: 'prop', look: 'xemeneia', room: 'sostre', x: 11.6, y: 2.3, z: 3.35, size: 0.9, rot: shake([2.3, 3.3, 4.4], 1.5), tap: false },
      { id: 'drift', name: ['la xemeneia', 'la chimenea', 'the chimney'], kind: 'prop', look: 'xemeneia-neu', room: 'sostre', x: 11.6, y: 2.3, z: 3.36, size: 0.9, tap: false },
      { id: 'corda', name: ['la corda', 'la cuerda', 'the rope'], kind: 'prop', look: 'corda', room: [[0, 'sostre'], [4.6, null]], x: CORDA.x, y: CORDA.y, z: 3.726, size: CORDA.size, state: 'taut', rot: shake([0.3, 0.9, 1.5, 2.3, 3.3], 0.7) },
      { id: 'llac', name: ['la corda', 'la cuerda', 'the rope'], kind: 'prop', look: 'llac', room: [[0, null], [2.4, 'sostre'], [2.72, null]], x: 11.2, y: 6.28, z: 3.74, size: 0.66, tap: false },
      // He was only asked to hold the rope. Nobody told him it was not dinner.
      { id: 'camell', name: ['el camell', 'el camello', 'the camel'], kind: 'prop', look: 'camell-guardia', room: 'sostre', z: 3.05, size: 0.8, x: 3.2, y: 0.15,
        rot: glide([[0, 0], [4.55, 0], [4.7, -5], [5, 1], [5.2, 0], [14.7, 0], [15, -2]]),
        state: [[0, 'hold-soft'], ...flick(1.2, 4.6, 0.28, ['hold-soft', 'hold-shut']), [4.6, 'slurp3-wide'], [5.6, 'slurp3-soft'], [6.3, 'slurp2-soft'], [7, 'slurp1-shut'], ...flick(7.6, 11, 0.3, ['chewa-shut', 'chewb-shut']), [11, 'chewa-soft'], [12.8, 'chewa-up'], [14.7, 'chewa-wide'], [15.2, 'whistle-up']] },
      king('melcior', { from: 8.4, top: 1.9, pulls: 2, land: 3.1, leave: 11.8, pop: 12.6, rim: 11, z: 2.3,
        x: [[3.9, 8], [4.5, 6.4], [6.5, 5.9], [7, 5.9], [9.6, 5.9], [11, 5.9], [11.6, 8]], hops: [[3.85, 0], [4, 0.6], [4.15, 0], [4.3, 0.5], [4.45, 0], [6.95, 0], [7.02, 0.4], [7.1, 0]],
        pose: [[3.85, 'run'], [4.5, 'tiptoe'], [7.02, 'kneel'], [9.45, 'shrug'], [9.9, 'hold'], [10.5, 'reach'], [10.9, 'tiptoe']], mood: [[4.6, 'nervous'], [7, 'shock'], [7.25, 'sweet'], [9.45, 'nervous'], [10.4, 'smug']], flip: [[3.1, true], [9.9, true], [11, false]] }),
      king('gaspar', { from: 7.1, top: 2.9, pulls: 3, land: 4.1, leave: 12.6, pop: 13.3, rim: 12.3, z: 2.35,
        x: [[5.45, 8], [6.05, 10.4], [6.7, 10.4], [6.85, 10.9], [7.05, 10.6], [9.9, 10.6], [10.5, 9.7], [12, 9.7], [12.5, 8]], hops: [[4.74, 0], [5.17, 0], [5.25, -0.35], [5.45, 0], [6.95, 0], [7.02, 0.4], [7.1, 0]], zs: [[5.5, 0.66], [5.8, 2.6]],
        pose: [[4.9, 'stand'], [5.17, 'crouch'], [5.45, 'tiptoe'], [6.6, 'hide'], [7.02, 'point'], [9.45, 'shrug'], [10, 'stand'], [10.6, 'whisper'], [11.7, 'tiptoe']], mood: [[4.6, 'smile'], [5.17, 'shock'], [5.6, 'sulk'], [6.6, 'smug'], [7, 'shock'], [7.25, 'proud'], [9.45, 'nervous'], [10.6, 'whisper'], [11.7, 'smile']], flip: [[4.1, false], [7.02, true], [10.4, false], [11.9, true]] }),
      king('baltasar', { from: 5.3, top: 4, pulls: 4, land: 5.35, leave: 13.25, pop: 14, rim: 11.65, z: 2.42,
        x: [[6.3, 8], [6.8, 8.1], [9.5, 8.1], [10, 8.4], [10.9, 11.7], [12.35, 11.7], [13.15, 8]], hops: [[5.99, 0], [6.95, 0], [7.02, 0.4], [7.1, 0], [11.15, 0]],
        pose: [[6.3, 'tiptoe'], [7.02, 'hold'], [9.45, 'shrug'], [9.5, 'crouch'], [9.8, 'hold'], [11, 'push'], [12.3, 'tiptoe']], mood: [[6.1, 'proud'], [7, 'shock'], [7.25, 'calm'], [9.45, 'nervous'], [10, 'sweet'], [12.3, 'smile']], flip: [[5.5, false], [7.02, true], [9.5, false], [12.3, true]], hand: [[0, null], [9.7, 'paquet-ma'], [11.3, null]] }),
      // The sack goes first, which is bad news for whoever is underneath.
      { id: 'sac', name: ['el sac', 'el saco', 'the sack'], kind: 'prop', look: 'sac', room: [[0, 'sostre'], [4.75, null], [4.9, 'llar'], [13.2, null]], size: [[0, 0.55], [4.8, 0.55], [4.81, 0.8]],
        x: [...climber(5.3, 4, 4).x.filter(([t]) => t < 4.1).map(([t, v]) => [t, v - 0.75] as const), [4.35, 11.6], [4.8, 11.6], [4.9, 8.1], [5.45, 8.1], [5.8, 9.5], [12.25, 9.5], [12.5, 7.7]],
        y: [...climber(5.3, 4, 4).y.filter(([t]) => t < 4.1).map(([t, v]) => [t, v + 0.9] as const), [4.2, 5.6], [4.35, 7], [4.45, 6.6], [4.75, 2.4], [4.9, 8.6], [5.17, 5.3], [5.25, 4.9], [5.45, 5.2], [5.55, 5.4], [5.8, 0], [5.9, 0.3], [6, 0], [12.25, 0], [12.6, 0.8], [13.15, 9]],
        z: [[0, 3.55], [4.35, 3.55], [4.4, 2.3], [4.8, 2.3], [4.9, 0.7], [5.45, 0.7], [5.8, 1.7], [12.3, 1.7], [12.55, 0.69]], rot: glide([[4.8, 0], [5.17, 0], [5.3, -8], [5.45, 6], [5.8, 22], [6, 0], [16, 0]]), tap: false },
      { id: 'pessebre', name: ['el pessebre', 'el belén', 'the nativity scene'], kind: 'prop', look: 'pessebre', room: 'llar', x: 3.2, z: 1.9, glow: 0.35 },
      { id: 'ferros', name: ['els ferros de la llar', 'los hierros del hogar', 'the fire irons'], kind: 'prop', look: 'ferros', room: 'llar', x: 12, z: [[0, 2.4], [6.8, 2.4], [7, 3.7]], rot: [[0, 0], [6.7, 0], [6.8, 5], [CLANG, -88], [7.1, -78], [7.2, -88], [7.28, -84], [7.35, -88]] },
      { id: 'llenya', name: ['la llenya', 'la leña', 'the firewood'], kind: 'prop', look: 'llenya', room: 'llar', x: 13.2, z: 3.1, tap: false },
      { id: 'coixi', name: ['el coixí amb corona', 'el cojín con corona', 'the cushion with a crown'], kind: 'prop', look: 'coixi-rei', room: [[0, null], [9.95, 'llar']], x: glide([[9.95, 5.6], [10.45, 5.5]]), y: [[9.95, 2.2], [10.3, 2.4], [10.45, 0], [10.55, 0.2], [10.65, 0]], z: 3.3, size: 1.15, rot: glide([[10.45, 0], [10.6, 9], [10.8, -5], [11, 0], [16, 0]]) },
      { id: 'paquet', name: ['un paquet mal amagat', 'un paquete mal escondido', 'a badly hidden parcel'], kind: 'prop', look: 'paquet', room: [[0, null], [11.2, 'llar']], x: 13.1, y: [[11.2, 1.9], [11.5, 1.5], [16, 1.5]], z: 2.9, size: 0.85, rot: [[11.2, 12], [11.5, 6]] },
      ...([[2.7, 'llar', 3.1], [3.7, 'llar', 4.1], [4.6, 'llar', 5.35]] as const).map(([from, room, land], i): Thing => ({ id: 'sutge' + i, name: ['el sutge', 'el hollín', 'the soot'], kind: 'prop', look: 'sutge', room: [[0, null], [from, room], [land + 0.7, null]], x: 8, y: [[from, 8], [land, 5], [land + 0.4, -0.6], [land + 0.7, -0.2]] as Num, z: 3.5, size: [[from, 0.5], [land + 0.4, 0.9], [land + 0.7, 1.5]], tap: false })),
      // Behind the wood. Somebody sleeps here.
      { id: 'soques', name: ['els troncs', 'los troncos', 'the logs'], kind: 'prop', look: 'darrere', room: 'llenya', x: 8, y: 0.2, z: 1.2, tap: false },
      { id: 'soques2', name: ['els troncs', 'los troncos', 'the logs'], kind: 'prop', look: 'darrere', room: 'llenya', x: 8.7, y: -1.9, z: 4.7, tap: false },
      { id: 'soques3', name: ['els troncs', 'los troncos', 'the logs'], kind: 'prop', look: 'darrere', room: 'llenya', x: 7.3, y: 1.8, z: 1.05, tap: false },
      { id: 'soques4', name: ['els troncs', 'los troncos', 'the logs'], kind: 'prop', look: 'darrere', room: 'llenya', x: 8.2, y: 3.5, z: 0.9, flip: true, tap: false },
      { id: 'ratoli', name: ['el ratolí', 'el ratón', 'the mouse'], kind: 'prop', look: 'ratoli', room: 'llenya', z: 3.6, size: 1.05,
        x: glide([[0, 4.4], [12.9, 4.4], [13.2, 5], [13.4, 5], [13.8, 5.7], [16, 5.7]]), y: [[0, 0.5], ...[3.5, 4.5, 5.2, 5.9, CLANG].flatMap((t) => [[t, 0.5], [t + 0.1, t === CLANG ? 1.8 : 0.75], [t + 0.25, 0.5]] as const), [12.4, 0.5], [13, 0.7], [13.2, 0.5], [13.4, 0.5], [13.6, 0.7], [13.8, 0.5]],
        state: [[0, 'sleep'], [3.5, 'wake'], [4, 'sleep'], [5.2, 'wake'], [5.6, 'sleep'], [CLANG, 'wake'], [8.6, 'sleep'], [11.4, 'wake'], [12.7, 'up']], flip: [[0, false], [11.4, true]] },
      { id: 'regal', name: ['el paquet', 'el paquete', 'the parcel'], kind: 'prop', look: 'paquet', room: [[0, null], [11.05, 'llenya']], x: 9.4, z: 3.2, size: 1.5, flip: true, y: glide([[11.05, 8], [12.1, 0.75], [12.25, 0.5], [16, 0.5]]), rot: glide([[11.05, -6], [11.6, 5], [12.1, -2], [12.4, 0], [16, 0]]), glow: [[0, 0], [11.05, 0.3], [12.6, 0.55]] },
      { id: 'brac', name: ['una mà', 'una mano', 'a hand'], kind: 'prop', look: 'brac-rei', room: [[0, null], [11.05, 'llenya'], [13.7, null]], x: 9.3, z: 3.4, size: 1.1, y: glide([[11.05, 11.6], [12.1, 4.35], [12.25, 4.1], [12.5, 4.7], [12.65, 4.15], [12.8, 4.6], [12.95, 4.15], [13.1, 4.2], [13.7, 10]]), state: [[11.05, 'held'], [12.3, 'open']], tap: false },
    ],
    opening: [
      L('melcior', 'swear', 'Nosaltres no hem entrat mai en aquesta xemeneia.', 'Nosotros no hemos entrado nunca en esta chimenea.', 'We have never set foot in this chimney.', 0.4),
      L('gaspar', 'proud', 'Mai.', 'Nunca.', 'Never.', 0.5),
      L('baltasar', 'calm', 'Jo no conec aquests dos senyors.', 'Yo no conozco a estos dos señores.', 'I don’t know these two gentlemen.', 0.9),
    ],
    rungs: [
      { claim: ['No hem entrat mai en aquesta xemeneia', 'Nunca hemos entrado en esta chimenea', 'We’ve never been in this chimney'], picture: ['no', 'melcior', 'xemeneia'], by: 'melcior',
        proofs: [
          { thing: 'corda', from: 0, to: 4.6 },
          ...(['melcior', 'gaspar', 'baltasar'] as const).flatMap((thing) => [{ thing, room: 'sostre', from: 0, to: 16 }, { thing, room: 'llar', from: { melcior: 3.2, gaspar: 4.2, baltasar: 5.45 }[thing], to: 7.05 }, { thing, room: 'llar', from: 9.9, to: 14 }]),
        ],
        answer: ROPED },
      { claim: ['No m’he mogut del pessebre', 'No me he movido del belén', 'I never left the nativity scene'], picture: ['melcior', 'pessebre'],
        proofs: [
          { thing: 'coixi', from: 10.4, to: 16 },
          ...[['sostre', 0, 16], ['llar', 3, 6.6], ['llar', 9.9, 12.4]].map(([room, from, to]) => ({ thing: 'melcior', room: room as string, from: from as number, to: to as number, answer: [
            L('melcior', 'shock', 'Aquell no soc jo.', 'Ese no soy yo.', 'That’s not me.', 0.6),
            L('melcior', 'excuse', 'Jo soc el del pessebre. El que està més quiet.', 'Yo soy el del belén. El que está más quieto.', 'I’m the one in the nativity. The quiet one.', 0.4),
            L('gaspar', 'smug', 'Quiet? No en sabem.', '¿Quieto? No sabemos.', 'Quiet? We don’t know how.', 0.5),
          ] })),
        ],
        answer: PILLOW },
      { claim: ['Estar-nos quiets no ho sabem fer', 'Estarnos quietos no lo sabemos hacer', 'We don’t know how to keep still'], picture: ['melcior', 'gaspar', 'baltasar'],
        proofs: (['melcior', 'gaspar', 'baltasar'] as const).map((thing) => ({ thing, room: 'llar', from: STILL[0], to: STILL[1] })),
        answer: [
          L('gaspar', 'excuse', 'Assajàvem.', 'Ensayábamos.', 'We were rehearsing.', 0.8),
          L('melcior', 'sweet', 'Fa dos mil anys que assagem.', 'Llevamos dos mil años ensayando.', 'Two thousand years we’ve been rehearsing.', 0.3),
          L('baltasar', 'sulk', 'I encara no ens surt.', 'Y todavía no nos sale.', 'And we still can’t get it right.', 0.7),
          L('gaspar', 'nervous', 'I darrere la llenya no hi ha res.', 'Y detrás de la leña no hay nada.', 'And there’s nothing behind the firewood.', 0.9),
        ] },
      { claim: ['Darrere la llenya no hi ha res', 'Detrás de la leña no hay nada', 'There’s nothing behind the firewood'], picture: ['no', 'llenya'],
        proofs: [{ thing: 'regal', from: 11.8, to: 16 }, { thing: 'paquet', from: 11.2, to: 16 }, { thing: 'baltasar:hand', from: 9.7, to: 11.3 }],
        answer: PARCEL },
    ],
    decoys: [
      { thing: 'camell', from: 0, to: 16, answer: [L('gaspar', 'smug', 'El camell no pot declarar.', 'El camello no puede declarar.', 'The camel cannot testify.', 0.3), L('baltasar', 'calm', 'Té la boca plena.', 'Tiene la boca llena.', 'His mouth is full.', 0.5)] },
      { thing: 'ferros', from: 6.9, to: 16, answer: [L('melcior', 'smug', 'Això ha caigut tot sol.', 'Eso se ha caído solo.', 'That fell over by itself.', 0.3), L('baltasar', 'calm', 'Amb l’ajuda d’en Gaspar.', 'Con ayuda de Gaspar.', 'With Caspar’s help.', 0.6)] },
      { thing: 'ratoli', from: 0, to: 16, answer: [L('gaspar', 'whisper', 'Ell no ha vist res.', 'Él no ha visto nada.', 'He saw nothing.', 0.3), L('baltasar', 'whisper', 'L’hi hem demanat molt educadament.', 'Se lo hemos pedido muy educadamente.', 'We asked him very politely.', 0.5)] },
      { thing: 'pessebre', from: 0, to: 16, answer: [L('melcior', 'proud', 'El bou i la mula sí que en saben.', 'El buey y la mula sí que saben.', 'Now, the ox and the donkey: true professionals.', 0.3)] },
    ],
    so: [
      L('gaspar', 'calm', 'Això ja hi era.', 'Eso ya estaba.', 'That was already there.'),
      L('baltasar', 'calm', 'Pregunta-ho a aquests dos senyors.', 'Pregúntaselo a estos dos señores.', 'Ask these two gentlemen.'),
      L('melcior', 'smug', 'Fred. Molt fred.', 'Frío. Muy frío.', 'Cold. Very cold.'),
    ],
    right: 'present',
    present: [L('baltasar', 'sweet', 'Són per veure-hi de prop.', 'Son para ver de cerca.', 'They’re for seeing things up close.', 3)],
    coal: [
      L('melcior', 'shock', '…És de sucre.', '…Es de azúcar.', '…It’s sugar.', 1.6),
      L('gaspar', 'eat', 'Tota la vida repartint-ne i no n’havíem tastat mai.', 'Toda la vida repartiéndolo y no lo habíamos probado nunca.', 'All our lives handing it out, and we’d never tasted it.', 0.6),
      L('baltasar', 'sweet', 'El paquet, te’l quedes igualment.', 'El paquete te lo quedas igual.', 'You’re keeping the parcel anyway.', 1.6),
    ],
    reprimand: [],
    ending: { present: ['En Fumera ha tornat a llegir la carta. Aquest cop, de prop.', 'Fumera ha vuelto a leer la carta. Esta vez, de cerca.', 'Fumera has read the letter again. Up close, this time.'], coal: ['Els Reis han demanat més carbó. Al ganxo hi ha un paquet.', 'Los Reyes han pedido más carbón. En el gancho hay un paquete.', 'The Kings have asked for more coal. There is a parcel on the hook.'] },
  }),
} satisfies CaseFile
