// Father, glued by the slippers and leaning like a plank. It all depends on who wears the paper man.
import type { Case, CaseFile, Line, Thing } from '../types.ts'
import { num, step } from '../track.ts'
import { jan, dad } from './cast.ts'
const FALL = 8.6 // fixed: a second of the little film
const paste: readonly Line[] = [
  { who: 'jan', mood: 'think', wait: 0.7, text: ['Això és pasta de dents.', 'Eso es pasta de dientes.', 'That’s toothpaste.'] },
  { who: 'jan', mood: 'proud', wait: 0.4, text: ['Per a les dents que es mouen.', 'Para los dientes que se mueven.', 'For wobbly teeth.'] },
]
type Keys = readonly (readonly [number, number])[]
const GUILTY_X: Keys = [[0, 7.9], [3.4, 7.9], [3.8, 8.7], [4.9, 8.7], [6, 2.7], [6.6, 2.7], [7.6, 9.2], [8.3, 15.6], [8.7, 0.6], [10, 5.4], [11.4, 5.4], [11.7, 6.2], [12.5, 0.4], [12.9, 15.6], [13.7, 12.7], [16, 12.7]]
const GUILTY_FLIP = [[0, true], [1.5, false], [2.1, true], [4.9, true], [5.95, false], [8.7, false], [12.1, true], [15, false]] as const
const JUMP: Keys = [[0, 0], [11.1, 0], [11.35, 0.9], [11.6, 0], [11.7, 0], [11.95, 1.1], [12.15, 0]]
/** The paper man follows him on the side he turns his back to. A card of its own, so a finger on Jan still means Jan. */
const behind: Keys = [...new Set([...GUILTY_X.map((k) => k[0]), ...GUILTY_FLIP.flatMap((k) => [k[0] - 0.01, k[0]])])].filter((t) => t >= 0).sort((a, b) => a - b).map((t) => [t, num(GUILTY_X, t) + (step<boolean>(GUILTY_FLIP, t, false) ? 1.2 : -1.2)] as const)
const scene = (guilty: boolean): Thing[] => [
  // ---- The hall
  { id: 'jan', name: ['en Jan', 'Jan', 'Jan'], kind: 'puppet', look: 'jan', clothes: jan, z: [[0, 3], [5, 3], [5.4, 2.1], [6.6, 2.1], [7, 3.4]],
    room: [[0, 'hall'], [8.3, null], [8.7, 'yard'], [12.5, null], [12.9, 'hall']],
    x: guilty ? GUILTY_X
      : [[0, 7.9], [3.4, 7.9], [3.8, 8.7], [4.9, 8.7], [6, 2.7], [6.6, 2.7], [7.6, 9.2], [8.3, 15.6], [8.7, 0.6], [10, 5.4], [11.4, 5.4], [11.7, 6.2], [12.5, 0.4], [12.9, 15.6], [13.8, 12.4], [16, 12.4]],
    y: JUMP,
    pose: guilty ? [[0, 'crouch'], [3.4, 'hide'], [4.9, 'tiptoe'], [6, 'reach'], [6.6, 'stand'], [8.7, 'stand'], [10, 'push'], [10.6, 'hide'], [11.1, 'climb'], [12.1, 'run'], [12.9, 'stand'], [13.9, 'shrug'], [15, 'hide']]
      : [[0, 'crouch'], [3.4, 'hide'], [4.9, 'tiptoe'], [6, 'reach'], [6.6, 'stand'], [8.7, 'stand'], [10, 'push'], [10.6, 'hide'], [11.1, 'climb'], [12.1, 'run'], [12.9, 'stand'], [13.8, 'push']],
    mood: guilty ? [[0, 'smug'], [1.5, 'nervous'], [2.1, 'smug'], [3.4, 'swear'], [6, 'smug'], [8.7, 'nervous'], [10.6, 'smug'], [11, 'shock'], [12.9, 'calm'], [13.8, 'nervous'], [15, 'swear']]
      : [[0, 'smug'], [1.5, 'nervous'], [2.1, 'smug'], [3.4, 'swear'], [6, 'smug'], [8.7, 'nervous'], [10.6, 'smug'], [11, 'shock'], [12.9, 'smile'], [13.8, 'sweet']],
    flip: guilty ? GUILTY_FLIP : [[0, true], [1.5, false], [2.1, true], [4.9, true], [5.95, false], [8.7, false], [12.1, true]],
    // In the second version the paper man sticks to the one who was hiding it.
    hand: guilty ? [[0, 'pinzell-cola'], [3.2, 'llufa'], [4, null], [7.6, 'cola'], [10.3, null]] : [[0, 'pinzell-cola'], [3.2, 'llufa'], [6.3, null], [7.6, 'cola'], [10.3, null]] },
  ...(guilty ? [{ id: 'llufa', name: ['la llufa', 'el monigote', 'the paper man'], kind: 'prop', look: 'llufa', room: [[0, null], [4, 'hall'], [8.3, null], [8.7, 'yard'], [12.5, null], [12.9, 'hall']], x: behind, y: JUMP.map(([t, y]) => [t, y + 1.8] as const), z: [[0, 3.25], [5, 3.25], [5.4, 2.35], [6.6, 2.35], [7, 3.65]], rot: [[4, 0], ...Array.from({ length: 30 }, (_, i) => [4.2 + i * 0.4, i % 2 ? 7 : -5] as const)] } satisfies Thing] : []),
  { id: 'sabatilles', name: ['les sabatilles', 'las zapatillas', 'the slippers'], kind: 'prop', look: 'sabatilles', room: 'hall', x: 5.9, z: 3.3, size: 1.1, state: [[0, 'netes'], [0.9, 'cola']] },
  { id: 'fils', name: ['la cola', 'la cola', 'the glue'], kind: 'prop', look: 'cola-fils', room: [[0, null], [FALL + 0.3, 'hall']], x: 5.6, z: 3.36, size: [[FALL, 0.8], [FALL + 0.6, 1.25], [FALL + 0.9, 1.1]], tap: false },
  { id: 'cola', name: ['el pot de cola', 'el bote de cola', 'the pot of glue'], kind: 'prop', look: 'cola', room: [[0, 'hall'], [7.6, null], [10.3, 'yard']], x: [[0, 9.4], [7.6, 9.4], [10.3, 7.6], [11.3, 7.6], [13.4, 10.2], [16, 12.6]], z: [[7.6, 2.4], [10.3, 2.35]],
    y: [[7.6, 0], [10.3, 1.6], [11.3, 1.6], [11.6, 3.1], [11.85, 2.7], [13.4, 5.9], [13.9, 5.4], [14.6, 6], [15.2, 5.4], [16, 6.2]], rot: [[11.3, 0], [11.6, 14], [12, -14], [12.4, 12], [12.9, -10], [13.4, 10], [14, -8], [14.6, 8], [15.2, -8], [16, 6]] },
  { id: 'pare', name: ['el pare', 'el padre', 'Dad'], kind: 'puppet', look: 'dad', clothes: { ...dad, shoes: '#cfa56a' }, room: [[0, null], [3.4, 'hall']], z: 2.9, flip: false,
    x: [[3.4, 0.4], [4.9, 4.7], [6.7, 4.7], [7.2, 5.6]], y: [[7, 0], [7.2, 0.12]],
    rot: [[7.6, 0], [FALL - 0.7, 5], [FALL - 0.35, -6], [FALL - 0.1, -4], [FALL + 0.35, -62], [FALL + 0.65, -36], [FALL + 0.95, -52], [FALL + 1.25, -42], [FALL + 1.5, -45],
      ...(guilty ? [[16, -45] as const] : Array.from({ length: 24 }, (_, i) => [10.6 + i * 0.22, i % 2 ? -42.5 : -47.5] as const))],
    pose: guilty ? [[3.4, 'stand'], [7.3, 'shrug'], [7.9, 'stand'], [FALL, 'point'], [FALL + 1.2, 'stand'], [11, 'swear'], [13.2, 'point']] : [[3.4, 'stand'], [7.3, 'shrug'], [7.9, 'stand'], [FALL, 'point'], [FALL + 1.2, 'stand'], [10.4, 'hold'], [13.8, 'reach']],
    mood: guilty ? [[3.4, 'sleepy'], [7.2, 'calm'], [FALL - 0.5, 'think'], [FALL - 0.1, 'shock'], [FALL + 1.6, 'calm'], [10.8, 'sulk'], [13.2, 'shout'], [14.4, 'sulk']] : [[3.4, 'sleepy'], [7.2, 'calm'], [FALL - 0.5, 'think'], [FALL - 0.1, 'shock'], [FALL + 1.6, 'calm'], [10.4, 'smile'], [11.3, 'eat'], [12, 'smile'], [12.7, 'eat'], [13.3, 'smile'], [13.8, 'eat']],
    back: guilty ? null : [[3.4, null], [6.3, 'llufa-esquena']] },
  // ---- The yard: the pigeon was minding its own business
  { id: 'estenedor', name: ['la roba estesa', 'la ropa tendida', 'the washing'], kind: 'prop', look: 'estenedor', room: 'yard', x: 9, y: 6.2, z: 0.6, tap: false },
  { id: 'test', name: ['el test', 'la maceta', 'the flowerpot'], kind: 'prop', look: 'test-planta', room: 'yard', x: 8.2, z: 2.2, tap: false, rot: [[10.3, 0], [10.4, 4], [10.6, -3], [10.8, 0], [11.3, 0], [11.45, -5], [11.7, 3], [11.9, 0]] },
  { id: 'colom', name: ['el colom', 'la paloma', 'the pigeon'], kind: 'prop', look: 'colom', room: 'yard', size: 1.1, z: [[0, 3.2], [9, 3.2], [10.8, 2.4]],
    x: [[0, 13], [2.2, 10.4], [3, 10.4], [5, 13], [5.8, 13], [8, 9.8], [9.4, 9.8], [10.9, 7.6], [11.3, 7.6], [13.4, 10.2], [16, 12.6]], flip: [[0, true], [3, false], [5.8, true], [11.4, false]],
    y: [[0, 0], [9.4, 0], [10.2, 4.6], [10.9, 2.85], [11.3, 2.85], [11.6, 4.3], [11.85, 3.9], [13.4, 7.1], [13.9, 6.6], [14.6, 7.2], [15.2, 6.6], [16, 7.4]], rot: [[0, 0], ...Array.from({ length: 23 }, (_, i) => [0.2 + i * 0.4, i % 2 ? 7 : -5] as const), [9.4, 0]],
    state: [...Array.from({ length: 23 }, (_, i) => [i * 0.4, i % 2 ? 'b' : 'a'] as const), ...Array.from({ length: 7 }, (_, i) => [9.4 + i * 0.2, i % 2 ? 'baix' : 'dalt'] as const), [10.9, 'a'], ...Array.from({ length: 40 }, (_, i) => [11.25 + i * 0.12, i % 2 ? 'baix' : 'dalt'] as const)] },
]
const base = (guilty: boolean): Case => ({
  id: 'torronet', title: ['Agafi un torronet', 'Coja un turroncito', 'Have some nougat'], who: ['jan'], seconds: 16, order: 'llufa', tell: 0.6,
  rooms: [
    { id: 'hall', set: 'corridor', name: ['el rebedor', 'el recibidor', 'the hall'], light: 'evening' },
    { id: 'yard', set: 'balcony', name: ['el pati', 'el patio', 'the yard'], light: 'evening' },
  ],
  things: scene(guilty),
  opening: [
    { who: 'jan', mood: 'smug', text: ['Jo no he fet res.', 'Yo no he hecho nada.', 'I haven’t done anything.'] },
    { who: 'jan', mood: 'smile', wait: 0.5, text: ['I encara que ho hagués fet, agafi un torronet.', 'Y aunque lo hubiera hecho, coja un turroncito.', 'And even if I had, have some nougat.'] },
  ],
  bribe: {
    offer: [{ who: 'jan', mood: 'smug', text: ['Torronet?', '¿Turroncito?', 'Nougat?'] }],
    taken: [{ who: 'jan', mood: 'smug', wait: 0.6, text: ['Vostè i jo ens entendrem.', 'Usted y yo nos vamos a entender.', 'You and I will get along just fine.'] }],
  },
  rungs: [
    { claim: ['Jo no he fet res', 'Yo no he hecho nada', 'I haven’t done anything'], picture: ['no', 'jan', 'cola'],
      proofs: [{ thing: 'jan', room: 'hall', from: 0, to: 3.4 }, { thing: 'jan', room: 'yard', from: 8.7, to: 12.5 }, { thing: 'jan:hand', from: 0, to: 3.2 }, { thing: 'jan:hand', from: 7.6, to: 10.3 }, { thing: 'cola', from: 0, to: 16 }, { thing: 'sabatilles', from: 0.9, to: 16 }, { thing: 'colom', from: 11.25, to: 16 }, ...(guilty ? [] : [{ thing: 'pare', from: FALL, to: 10.1 }])],
      answer: guilty ? [...paste, { who: 'jan', mood: 'smug', text: ['I si era una broma, el pare portava la llufa.', 'Y si era una broma, papá llevaba el monigote.', 'And if it was a prank, Dad was wearing the paper man.'] }]
        : [...paste, { who: 'jan', mood: 'nervous', text: ['I el pare està furiós. No l’hi pregunti.', 'Y papá está furioso. No le pregunte.', 'And Dad is furious. Don’t ask him.'] }] },
    guilty ? { claim: ['El pare portava la llufa', 'Papá llevaba el monigote', 'Dad was wearing the paper man'], picture: ['dad', 'llufa'],
      proofs: [{ thing: 'llufa', from: 4, to: 16 }, { thing: 'pare', from: 4.8, to: 16 }, { thing: 'jan', room: 'hall', from: 4, to: 8.3 }, { thing: 'jan', room: 'yard', from: 8.7, to: 12.5 }, { thing: 'jan', room: 'hall', from: 12.9, to: 16 }],
      answer: [
        { who: 'jan', mood: 'calm', wait: 1, text: ['De llufa, n’hi ha.', 'Monigote, haber, hay.', 'There is a paper man.'] },
        { who: 'jan', mood: 'collapse', wait: 1, text: ['…Això és interpretable.', '…Eso es interpretable.', '…That’s open to interpretation.'] },
      ] }
      : { claim: ['El pare està furiós', 'Papá está furioso', 'Dad is furious'], picture: ['no', 'dad', 'llufa'],
        proofs: [{ thing: 'pare:back', from: 6.3, to: 16 }, { thing: 'pare', from: 10.2, to: 16 }, { thing: 'jan', room: 'hall', from: 13.4, to: 16 }, { thing: 'jan:hand', from: 3.2, to: 6.3 }],
        answer: [
          { who: 'jan', mood: 'sulk', wait: 0.8, text: ['…D’acord. Era una broma. Amb tots els papers en regla.', '…Vale. Era una broma. Con todos los papeles en regla.', '…Fine. It was a prank. With all the right paperwork.'] },
          { who: 'jan', mood: 'nervous', text: ['És legal i m’ha fet un petó.', 'Es legal y me ha dado un beso.', 'It’s legal, and he gave me a kiss.'] },
          { who: 'jan', mood: 'whisper', wait: 0.6, text: ['No ho expliqui a l’escola.', 'No lo cuente en el cole.', 'Don’t tell anyone at school.'] },
        ] },
  ],
  decoys: [
    { thing: 'colom', from: 0, to: 11.2, answer: [{ who: 'jan', mood: 'smug', text: ['El colom no parlarà. Li dono pa.', 'La paloma no hablará. Le doy pan.', 'The pigeon won’t talk. I pay him in bread.'] }] },
  ],
  so: [{ who: 'jan', mood: 'smug', text: ['Interessant. Un altre torronet?', 'Interesante. ¿Otro turroncito?', 'Interesting. More nougat?'] }, { who: 'jan', mood: 'think', text: ['Això ja hi era quan vaig arribar.', 'Eso ya estaba cuando llegué.', 'That was there when I arrived.'] }, { who: 'jan', mood: 'smile', text: ['Té bon ull. Set, de fet.', 'Tiene buen ojo. Siete, de hecho.', 'You have a good eye. Seven, in fact.'] }],
  right: guilty ? 'coal' : 'present',
  present: guilty ? [{ who: 'jan', mood: 'smug', wait: 0.4, text: ['Fer negocis amb vostè és un plaer.', 'Es un placer hacer negocios con usted.', 'A pleasure doing business with you.'] }]
    : [{ who: 'jan', mood: 'smile', wait: 0.4, text: ['I el torronet, me’l torna?', 'Y el turroncito, ¿me lo devuelve?', 'And the nougat? Can I have it back?'] }],
  coal: guilty ? [{ who: 'jan', mood: 'shock', wait: 0.7, text: ['Carbó de sucre.', 'Carbón dulce.', 'Sugar coal.'] }, { who: 'jan', mood: 'smug', wait: 0.9, text: ['…L’hi canvio per un torronet?', '…¿Se lo cambio por un turroncito?', '…Swap it for some nougat?'] }]
    : [{ who: 'jan', mood: 'shout', text: ['El meu pare reia!', '¡Mi padre se reía!', 'My dad was laughing!'] }, { who: 'jan', mood: 'think', wait: 0.9, text: ['…Bé, el pare de cintura en amunt.', '…Bueno, mi padre de cintura para arriba.', '…Well, the top half of him was.'] }],
  blind: guilty ? [{ who: 'jan', mood: 'shock', text: ['Així, sense torronet ni res?', '¿Así, sin turroncito ni nada?', 'Just like that? No nougat, no nothing?'] }]
    : [{ who: 'jan', mood: 'smug', text: ['Ho veu? El torronet obre moltes portes.', '¿Lo ve? El turrón abre muchas puertas.', 'See? Nougat opens doors.'] }],
  reprimand: guilty ? [{ who: 'page', mood: 'calm', wait: 0.5, text: ['La llufa la duia el nen.', 'El monigote lo llevaba el niño.', 'The paper man was on the boy’s back.'] }, { who: 'page', mood: 'sulk', text: ['Ho posava a l’ordre. Amb un dibuix.', 'Lo ponía en la orden. Con un dibujo.', 'It was in the order. With a picture.'] }]
    : [{ who: 'page', mood: 'calm', wait: 0.5, text: ['Duia la llufa.', 'Llevaba el monigote.', 'There was a paper man on his back.'] }, { who: 'page', mood: 'sulk', text: ['Ho posava a l’ordre. Amb un dibuix.', 'Lo ponía en la orden. Con un dibujo.', 'It was in the order. With a picture.'] }],
  ending: {
    present: ['En Jan ha obert el regal. El pare hi volia anar, però encara no pot.', 'Jan ha abierto el regalo. Su padre quería ir, pero aún no puede.', 'Jan opened his present. Dad wanted to come and see, but he still can’t.'],
    coal: ['En Jan ha venut el carbó a trossets. Ha fet negoci.', 'Jan ha vendido el carbón a trocitos. Ha hecho negocio.', 'Jan sold his coal piece by piece. Business is good.'],
  },
})
export default { id: 'torronet', variants: 2, make: (v) => base(v === 1) } satisfies CaseFile
