// They were together, off the same cheat sheet. One of them was a mirror.
import type { CaseFile, Num, Step, Thing, Pose, Mood, Line } from '../types.ts'
import { bruna, biel, nassos } from './cast.ts'
const grandad = { ...nassos, top: '#7d8a5c', bottom: '#5a4c44', kind: 'jumper' as const, pattern: 'plain' as const, shoes: '#a9784a' }
// Mirror and girl share one script; only the face of the mirror has opinions.
const played: Step<Pose> = [[0, 'stand'], [1.4, 'push'], [2.3, 'stand'], [3.3, 'point'], [4.9, 'push'], [5.8, 'hide'], [8.2, 'push'], [9, 'swear'], [10, 'climb'], [13.6, 'swear'], [15.2, 'stand']]
const both: Line = { who: 'bruna', mood: 'swear', text: ['I no ha passat res.', 'Y no ha pasado nada.', 'And nothing happened.'] }
const owner: readonly Line[] = [
  { who: 'bruna', mood: 'shout', wait: 0.4, text: ['Era una broma d’Innocents!', '¡Era una inocentada!', 'It was an Innocents’ Day prank!'] },
  { who: 'biel', mood: 'proud', text: ['Amb llufa.', 'Con su monigote.', 'With the paper man and everything.'] },
  { who: 'bruna', mood: 'whisper', wait: 0.7, text: ['L’has portada, la llufa?', '¿Has traído el monigote?', 'Where is the paper man?'] },
  { who: 'biel', mood: 'think', wait: 0.9, text: ['La portes tu.', 'Lo llevas tú.', 'You’re wearing it.'] },
  { who: 'bruna', mood: 'shock', wait: 0.5, text: ['…', '…', '…'] },
]
const umbrellaX: Num = 5.1
const things: Thing[] = [
  // ---- The bedroom: a game of chess against the quiet brother
  { id: 'taula', name: ['la tauleta', 'la mesita', 'the little table'], kind: 'prop', look: 'junts-taula', room: 'bedroom', x: 7.4, z: 2.2, tap: false },
  { id: 'escacs', name: ['els escacs', 'el ajedrez', 'the chess game'], kind: 'prop', look: 'escacs', room: 'bedroom', x: 7.4, y: 2.13, z: 2.5, state: [[0, 'ple'], [5.4, 'falta'], [8.8, 'mat']] },
  { id: 'bruna', name: ['la Bruna', 'Bruna', 'Bruna'], kind: 'puppet', look: 'bruna', clothes: bruna, room: 'bedroom', x: [[0, 4.3], [4.8, 4.3], [5.1, 4.9], [5.7, 4.9], [6.1, 4.3]], y: [[10, 0], [10.3, 0.7], [10.6, 0], [10.9, 0.7], [11.2, 0], [11.5, 0.7], [11.8, 0], [12.1, 0.7], [12.4, 0]], z: 3, flip: false,
    pose: played, mood: [[0, 'think'], [3.3, 'shock'], [4.9, 'smug'], [5.8, 'calm'], [8.2, 'smug'], [10, 'smile'], [13.6, 'proud']], hand: [[0, null], [5.4, 'dama'], [8.2, null]] },
  // A card of its own and not on her back, so a finger on her body still means her.
  { id: 'llufa', name: ['la llufa', 'el monigote', 'the paper man'], kind: 'prop', look: 'llufa', room: 'bedroom', x: [[0, 3.05], [1.4, 3.05], [1.7, 3.5], [2.3, 3.5], [2.6, 3.05], [4.8, 3.05], [5.2, 4.05], [5.7, 4.05], [6.1, 3.05], [8.2, 3.05], [8.5, 3.5], [9, 3.5], [9.3, 3.05]], y: [[0, 1.9], [10, 1.9], [10.3, 2.75], [10.6, 1.9], [10.9, 2.75], [11.2, 1.9], [11.5, 2.75], [11.8, 1.9], [12.1, 2.75], [12.4, 1.9]], z: 3.35, rot: [[0, 4], [1.4, 4], [1.8, 20], [2.3, 20], [2.6, -4], [3, 4], [4.8, 4], [5.2, 22], [5.7, 20], [6.1, -8], [6.5, 4], [10, 4], [10.45, -16], [10.75, 14], [11.05, -16], [11.35, 14], [11.65, -16], [11.95, 14], [12.25, -14], [12.7, 4]] },
  { id: 'reflex', name: ['el mirall', 'el espejo', 'the mirror'], kind: 'puppet', look: 'bruna', clothes: bruna, room: 'bedroom', x: [[0, 11.75], [4.8, 11.75], [5.1, 11.4], [5.7, 11.4], [6.1, 11.75]], y: [[10, 0.95], [10.3, 1.3], [10.6, 0.95], [10.9, 1.3], [11.2, 0.95], [11.5, 1.3], [11.8, 0.95], [12.1, 1.3], [12.4, 0.95]], z: 1.35, size: 0.7, flip: true,
    pose: played, mood: [[0, 'think'], [3.3, 'shock'], [4.9, 'nervous'], [5.8, 'sulk']] as Step<Mood>, tap: false },
  { id: 'vidre', name: ['el vidre', 'el cristal', 'the glass'], kind: 'prop', look: 'mirall-vidre', room: 'bedroom', x: 11.4, y: 0.95, z: 1.05, tap: false },
  { id: 'mirall', name: ['el mirall', 'el espejo', 'the mirror'], kind: 'prop', look: 'mirall', room: 'bedroom', x: 11.4, z: 1.75 },
  // ---- The kitchen: out goes the sugar, in goes the salt
  { id: 'taulacuina', name: ['la taula', 'la mesa', 'the table'], kind: 'prop', look: 'table', room: 'kitchen', x: 8.6, z: 1.7, tap: false },
  { id: 'biel', name: ['en Biel', 'Biel', 'Biel'], kind: 'puppet', look: 'biel', clothes: biel, room: [[0, 'kitchen'], [6.4, null], [6.8, 'dining']], z: 3,
    x: [[0, 1.6], [1.4, 5.2], [2.9, 5.2], [3.3, 5.7], [4.5, 5.7], [4.8, 5.2], [4.9, 5.2], [6.4, 11.4], [6.8, 0.4], [8.4, 4.9], [9, 4.9], [9.7, 3.1]],
    pose: [[0, 'tiptoe'], [1.5, 'reach'], [2.8, 'stand'], [3.1, 'reach'], [4.6, 'hold'], [6.8, 'hold'], [8.8, 'tiptoe'], [9.8, 'hide'], [10.4, 'hold'], [13.4, 'hide']],
    mood: [[0, 'nervous'], [1.7, 'eat'], [2.8, 'smile'], [3.3, 'smug'], [4.7, 'calm'], [9.8, 'swear'], [11.2, 'smug'], [13.1, 'shock'], [14, 'swear']], flip: [[0, false], [8.9, true], [9.7, false]] },
  { id: 'sucrera', name: ['el pot del sucre', 'el azucarero', 'the sugar bowl'], kind: 'prop', look: 'sucrera', room: [[0, 'kitchen'], [6.4, null], [6.8, 'dining']], z: [[0, 2.3], [1.4, 2.3], [1.7, 3.2], [2.8, 3.2], [3, 2.3], [4.6, 2.3], [4.8, 3.3]],
    x: [[0, 7.3], [1.5, 7.3], [1.8, 7], [2.6, 7], [2.9, 7.3], [4.6, 7.3], [4.9, 6.7], [6.4, 12.9], [6.8, 1.9], [8.4, 6.4], [8.8, 7.4], [9.2, 7.4], [9.6, 11], [10.3, 11], [10.6, 7.9]],
    y: [[0, 2.05], [1.5, 2.05], [1.8, 4.35], [2.6, 4.35], [2.9, 2.05], [4.6, 2.05], [4.9, 2.5], [8.4, 2.5], [8.8, 2.2], [9.2, 2.2], [9.6, 4.1], [10.3, 4.1], [10.6, 2.2]],
    rot: [[1.6, 0], [1.9, -112], [2.6, -112], [2.9, 0], [9.4, 0], [9.65, -112], [10.3, -112], [10.6, 0]], state: [[0, 'sucre'], [2.5, 'buit'], [4.1, 'sal']] },
  { id: 'rajolisucre', name: ['el sucre', 'el azúcar', 'the sugar'], kind: 'prop', look: 'raig', state: 'sucre', room: [[0, null], [1.95, 'kitchen'], [2.55, null]], x: 5.72, y: 3.3, z: 3.25, size: 0.36, tap: false },
  { id: 'sal', name: ['el sac de sal', 'el saco de sal', 'the sack of salt'], kind: 'prop', look: 'salsac', room: 'kitchen', z: [[3, 2.3], [3.3, 3.2], [4.5, 3.2], [4.8, 2.3]], x: [[0, 9.8], [3.1, 9.8], [3.4, 8.9], [4.4, 8.9], [4.8, 9.9]], y: [[3.1, 2.05], [3.4, 5.2], [4.4, 5.2], [4.8, 2.05]], rot: [[3.2, 0], [3.5, -122], [4.4, -122], [4.75, 10], [4.9, 0]] },
  { id: 'rajolisal', name: ['la sal', 'la sal', 'the salt'], kind: 'prop', look: 'raig', state: 'sal', room: [[0, null], [3.55, 'kitchen'], [4.4, null], [9.7, 'dining'], [10.3, null]], x: [[4.4, 7.32], [9.6, 9.7]], y: [[4.4, 3.2], [9.6, 2.85]], z: [[4.4, 2.9], [9.6, 3.25]], size: [[4.4, 0.52], [9.6, 0.36]], tap: false },
  { id: 'formigues', name: ['les formigues', 'las hormigas', 'the ants'], kind: 'prop', look: 'formigues', room: [[0, null], [6.2, 'kitchen']], x: [[6.2, -2], [16, 10.5]], y: [[6.2, 0], [7, 0.08], [7.8, 0], [8.6, 0.08], [9.4, 0], [10.2, 0.08], [11, 0], [11.8, 0.08], [12.6, 0], [13.4, 0.08], [14.2, 0], [15, 0.08], [16, 0]], z: 3.6 },
  // ---- The dining room: grandfather takes a lot of sugar
  { id: 'cadira', name: ['la cadira', 'la silla', 'the chair'], kind: 'prop', look: 'junts-cadira', room: 'dining', x: 12.5, z: 2, tap: false },
  { id: 'avi', name: ['l’avi', 'el abuelo', 'Grandad'], kind: 'puppet', look: 'nassos', clothes: grandad, room: 'dining', z: 2.6, y: [[0, 0.75], [9.1, 0.75], [9.35, 0]], x: [[0, 12.2], [9.1, 12.2], [9.35, 11.9]], flip: [[0, true], [14.3, false], [15.1, true]],
    rot: [[0, 0], [2.6, 9], [2.9, 0], [6.2, 11], [6.5, -2], [6.8, 0], [11.2, 0], [11.5, -5], [11.9, -7], [12, 7], [13, 7], [13.2, 0]],
    pose: [[0, 'sit'], [9.1, 'push'], [10.4, 'eat'], [11.2, 'stand'], [13.2, 'shrug']], mood: [[0, 'sleepy'], [6.4, 'shock'], [7, 'calm'], [9.3, 'smile'], [10.6, 'eat'], [11.2, 'shock'], [11.9, 'shout']],
    hand: [[0, null], [10.55, 'tassa:beu'], [11.2, 'tassa'], [11.9, null]] },
  { id: 'taulamenjador', name: ['la taula', 'la mesa', 'the table'], kind: 'prop', look: 'junts-tovallola', room: 'dining', x: 8.8, z: 3, tap: false },
  { id: 'cafe', name: ['la tassa de cafè', 'la taza de café', 'the cup of coffee'], kind: 'prop', look: 'tassa', room: [[0, 'dining'], [10.5, null], [11.95, 'dining']], x: 9.7, y: 2.2, z: 3.1 },
  { id: 'raigcafe', name: ['el cafè, volant', 'el café, volando', 'the coffee, in flight'], kind: 'prop', look: 'cafe-raig', room: [[0, null], [11.92, 'dining'], [14.2, null]], state: [[0, 'curt'], [12.1, 'llarg'], [13.2, 'gotes']], x: 8.7, y: [[11.9, 3.45], [13.2, 3.45], [14.2, 1.6]], z: 3.4, size: 0.8 },
  { id: 'paraigua', name: ['el paraigua', 'el paraguas', 'the umbrella'], kind: 'prop', look: 'paraigua', room: [[0, null], [10.4, 'dining']], state: [[0, 'tancat'], [11.1, 'obert'], [12.3, 'brut']], x: [[10.4, umbrellaX], [12.1, umbrellaX], [12.25, umbrellaX - 0.35], [12.6, umbrellaX]], y: 1.5, z: 3.5, size: [[11.1, 1], [11.15, 0.8], [11.3, 1.12], [11.45, 1]] },
]
export default {
  id: 'junts', variants: 1,
  make: () => ({
    id: 'junts', title: ['Estàvem junts', 'Estábamos juntos', 'We were together'], who: ['bruna', 'biel'], seconds: 16, order: 'llufa',
    rooms: [
      { id: 'bedroom', set: 'bedroom', name: ['l’habitació', 'la habitación', 'the bedroom'], light: 'evening' },
      { id: 'kitchen', set: 'kitchen', name: ['la cuina', 'la cocina', 'the kitchen'], light: 'evening' },
      { id: 'dining', set: 'living', name: ['el menjador', 'el comedor', 'the dining room'], light: 'evening', wall: '#7c6a86' },
    ],
    things,
    opening: [
      { who: 'bruna', mood: 'swear', text: ['Estàvem junts. Jugant a escacs. Tota la tarda.', 'Estábamos juntos. Jugando al ajedrez. Toda la tarde.', 'We were together. Playing chess. All afternoon.'] },
      { who: 'biel', mood: 'swear', text: ['Punt.', 'Punto.', 'Full stop.'] },
      { who: 'bruna', mood: 'whisper', wait: 0.5, text: ['El punt no es llegeix.', 'El punto no se lee.', 'You don’t read out the full stop.'] },
    ],
    rungs: [
      { claim: ['Estàvem junts tota la tarda', 'Estábamos juntos toda la tarde', 'We were together all afternoon'], picture: ['bruna', 'biel', 'escacs:ple'],
        proofs: [
          { thing: 'mirall', from: 0, to: 16 }, { thing: 'bruna', from: 0, to: 16 },
          { thing: 'biel', from: 0, to: 16, answer: [
            { who: 'biel', mood: 'shock', wait: 0.5, text: ['Aquell és el mirall.', 'Ese es el espejo.', 'That’s the mirror.'] },
            { who: 'bruna', mood: 'excuse', text: ['També és germà nostre. El callat.', 'También es hermano nuestro. El callado.', 'He’s our brother too. The quiet one.'] },
            { who: 'bruna', mood: 'swear', text: ['I a la cuina no hi era cap dels tres.', 'Y en la cocina no estaba ninguno de los tres.', 'And none of the three of us was in the kitchen.'] },
          ] },
        ],
        answer: [
          { who: 'bruna', mood: 'excuse', wait: 0.7, text: ['El mirall també és germà nostre.', 'El espejo también es hermano nuestro.', 'The mirror is our brother too.'] },
          { who: 'biel', mood: 'think', text: ['És el callat.', 'Es el callado.', 'The quiet one.'] },
          { who: 'bruna', mood: 'swear', text: ['I a la cuina no hi era cap dels tres.', 'Y en la cocina no estaba ninguno de los tres.', 'And none of the three of us was in the kitchen.'] },
        ] },
      { claim: ['A la cuina no hi era cap dels tres', 'En la cocina no estaba ninguno de los tres', 'None of us three was in the kitchen'], picture: ['no', 'biel', 'sucrera:sucre'],
        proofs: [{ thing: 'biel', room: 'kitchen', from: 0, to: 6.4 }],
        answer: [
          { who: 'biel', mood: 'shock', wait: 0.5, text: ['Aquell és ella.', 'Ese es ella.', 'That boy is her.'] },
          { who: 'bruna', mood: 'shout', text: ['Aquell és ell.', 'Ese es él.', 'That boy is him.'] },
          { who: 'biel', mood: 'whisper', wait: 0.6, text: ['Quedem que era el mirall.', 'Quedamos en que era el espejo.', 'Let’s agree it was the mirror.'] },
          both,
        ] },
      { claim: ['Era el mirall. No ha passat res', 'Era el espejo. No ha pasado nada', 'It was the mirror. Nothing happened'], picture: ['no', 'nassos', 'cafe-raig:curt'],
        proofs: [
          { thing: 'avi', from: 11.2, to: 16 }, { thing: 'raigcafe', from: 11.9, to: 14.2 }, { thing: 'sucrera', from: 1.5, to: 16 }, { thing: 'sal', from: 3.1, to: 16 },
          { thing: 'paraigua', from: 10.4, to: 16, answer: [{ who: 'biel', mood: 'excuse', wait: 0.5, text: ['Al menjador havien dit pluja.', 'En el comedor daban lluvia.', 'They forecast rain in the dining room.'] }, ...owner] },
        ],
        answer: owner },
    ],
    decoys: [
      { thing: 'escacs', from: 0, to: 16, answer: [{ who: 'bruna', mood: 'swear', text: ['Els escacs. Hi jugàvem junts.', 'El ajedrez. Jugábamos juntos.', 'The chess set. We were playing together.'] }, { who: 'biel', mood: 'think', wait: 0.5, text: ['Qui guanyava?', '¿Quién ganaba?', 'Who was winning?'] }] },
      { thing: 'bruna:hand', from: 5.4, to: 8.2, answer: [{ who: 'biel', mood: 'shock', text: ['Fas trampes al mirall?', '¿Le haces trampas al espejo?', 'You cheat against the mirror?'] }, { who: 'bruna', mood: 'sulk', wait: 0.4, text: ['Ell també me’n fa.', 'Él también me las hace.', 'He was doing it too.'] }] },
      { thing: 'llufa', from: 0, to: 16, answer: [{ who: 'bruna', mood: 'nervous', text: ['Què mira? Què hi tinc, a l’esquena?', '¿Qué mira? ¿Qué tengo en la espalda?', 'What are you looking at? What’s on my back?'] }, { who: 'biel', mood: 'swear', wait: 0.7, text: ['Res.', 'Nada.', 'Nothing.'] }] },
      { thing: 'formigues', from: 6.2, to: 16, answer: [{ who: 'biel', mood: 'excuse', text: ['Aquestes venien a comprar.', 'Esas venían a comprar.', 'They were just doing their shopping.'] }] },
      { thing: 'avi', from: 0, to: 6.4, answer: [{ who: 'bruna', mood: 'whisper', text: ['No el desperti. S’enfada.', 'No lo despierte. Se enfada.', 'Don’t wake him. He gets cross.'] }] },
    ],
    so: [{ who: 'biel', mood: 'think', text: ['Això no ho tenim apuntat.', 'Eso no lo tenemos apuntado.', 'That’s not in our notes.'] }, { who: 'bruna', mood: 'smug', text: ['Pregunti-ho al mirall.', 'Pregúnteselo al espejo.', 'Ask the mirror.'] }, { who: 'biel', mood: 'smug', text: ['I què? Punt.', '¿Y qué? Punto.', 'So what? Full stop.'] }],
    right: 'coal',
    coal: [
      { who: 'bruna', mood: 'sulk', wait: 0.5, text: ['Ens el partim.', 'Nos lo partimos.', 'We’ll split it.'] },
      { who: 'biel', mood: 'sweet', text: ['Tu el tros gran.', 'Para ti el trozo grande.', 'You take the big half.'] },
      { who: 'bruna', mood: 'nervous', wait: 1, text: ['…Què hi has posat?', '…¿Qué le has puesto?', '…What did you put on it?'] },
      { who: 'biel', mood: 'swear', wait: 0.5, text: ['Res. Sal.', 'Nada. Sal.', 'Nothing. Salt.'] },
    ],
    present: [{ who: 'bruna', mood: 'swear', text: ['Gràcies. Punt.', 'Gracias. Punto.', 'Thank you. Full stop.'] }],
    blind: [{ who: 'bruna', mood: 'shock', text: ['Carbó? Però si ho hem dit a cor!', '¿Carbón? ¡Pero si lo hemos dicho a coro!', 'Coal? But we said it in unison!'] }, { who: 'biel', mood: 'sulk', text: ['I amb punt.', 'Y con punto.', 'With a full stop.'] }],
    reprimand: [{ who: 'page', mood: 'calm', wait: 0.6, text: ['L’avi encara escup.', 'El abuelo sigue escupiendo.', 'Grandad is still spitting.'] }],
    ending: { coal: ['Els bessons s’han partit el carbó. El mirall també n’ha tingut un tros.', 'Los gemelos se han partido el carbón. Al espejo también le ha tocado un trozo.', 'The twins split the coal. The mirror got a piece too.'], present: ['Els bessons han obert el regal junts. L’avi ha obert el paraigua.', 'Los gemelos han abierto el regalo juntos. El abuelo ha abierto el paraguas.', 'The twins opened the present together. Grandad opened an umbrella.'] },
  }),
} satisfies CaseFile
