import type { CaseFile, Line, Proof } from '../types.ts'
import { biel, bruna } from './cast.ts'

const END = 16 // fixed: a second of the little film
const leftovers: Line = { who: 'biel', mood: 'shout', text: ['Però les trenes eren seves!', '¡Pero las trenzas eran suyas!', 'But the plaits were hers!'] }
const nobody: Line = { who: 'biel', mood: 'smug', text: ['I no ens ha vist ningú.', 'Y no nos ha visto nadie.', 'And nobody saw us.'] }
const swapped = (list: readonly (readonly [string, number, number])[]): Proof[] => list.map(([thing, from, to]) => ({ thing, room: 'bedroom', from, to }))
const missing: readonly Line[] = [
  { who: 'biel', mood: 'shock', wait: 0.6, text: ['Li ha caigut una trena!', '¡Se le ha caído una trenza!', 'She’s lost a plait!'] },
  { who: 'bruna', mood: 'proud', text: ['Me les trec per dormir.', 'Me las quito para dormir.', 'I take them off at bedtime.'] },
  nobody,
]
const woolly: readonly Line[] = [
  { who: 'biel', mood: 'nervous', wait: 0.6, text: ['Són de llana perquè és hivern.', 'Son de lana porque es invierno.', 'They’re wool because it’s winter.'] },
  { who: 'bruna', mood: 'proud', text: ['A l’estiu les porto de cotó.', 'En verano las llevo de algodón.', 'In summer I wear cotton ones.'] },
  nobody,
]

export default {
  id: 'bruna', variants: 1,
  make: () => ({
    id: 'bruna', title: ['Ha sigut la Bruna', 'Ha sido Bruna', 'It was Bruna'], who: ['biel', 'bruna'], seconds: END, order: 'expired',
    rooms: [
      { id: 'bedroom', set: 'bedroom', name: ['l’habitació', 'la habitación', 'the bedroom'], light: 'evening', wall: '#7c8a63', clock: { from: 9, to: 11 } },
      { id: 'living', set: 'living', name: ['la sala', 'la sala', 'the living room'], light: 'evening', wall: '#7f5f6c', clock: { from: 9, to: 11 } },
    ],
    things: [
      // Two paper Biels and two paper Brunas: they go behind the screen in one jumper and come out in the other.
      { id: 'biel', name: ['en Biel', 'Biel', 'Biel'], kind: 'puppet', look: 'biel', clothes: biel, room: [[0, 'bedroom'], [2.7, null]], x: [[0, 6.6], [0.9, 6.6], [1.6, 5.9], [2.7, 5.9]], y: [[1.7, 0], [1.85, 0.5], [2, 0], [2.15, 0.4], [2.3, 0], [2.5, 0.6], [2.7, 0.3]], z: [[0, 4.3], [0.9, 4.3], [1.4, 2.2]], pose: [[0, 'whisper'], [0.9, 'tiptoe'], [1.7, 'reach']], mood: [[0, 'whisper'], [0.9, 'smug'], [1.7, 'nervous']], flip: false },
      { id: 'bruna', name: ['la Bruna', 'Bruna', 'Bruna'], kind: 'puppet', look: 'bruna', clothes: bruna, room: [[0, 'bedroom'], [2.7, null]], x: [[0, 8.9], [0.9, 8.9], [1.6, 9.7], [2.7, 9.7]], y: [[1.75, 0], [1.9, 0.4], [2.05, 0], [2.25, 0.6], [2.45, 0], [2.7, 0.4]], z: [[0, 4.3], [0.9, 4.3], [1.4, 2.2]], pose: [[0, 'stand'], [0.9, 'tiptoe'], [1.7, 'reach']], mood: [[0, 'smile'], [0.9, 'smug'], [1.7, 'smile']], flip: true },
      { id: 'jumper1', name: ['el jersei volador', 'el jersey volador', 'the flying jumper'], kind: 'prop', look: 'bruna-jersei', state: 'biel', room: [[0, null], [1.8, 'bedroom'], [3.5, null]], x: [[1.8, 6], [3.5, 9.6]], y: [[1.8, 3], [2.1, 5.3], [2.65, 6.2], [3.15, 5.3], [3.5, 3]], z: 2.6, rot: [[1.8, 0], [3.5, 330]] },
      { id: 'jumper2', name: ['el jersei volador', 'el jersey volador', 'the flying jumper'], kind: 'prop', look: 'bruna-jersei', state: 'bruna', room: [[0, null], [1.6, 'bedroom'], [3.3, null]], x: [[1.6, 9.6], [3.3, 6]], y: [[1.6, 2.6], [1.9, 4.7], [2.4, 5.5], [2.95, 4.7], [3.3, 2.6]], z: 2.4, rot: [[1.6, 0], [3.3, -330]] },
      { id: 'screen', name: ['el paravent', 'el biombo', 'the folding screen'], kind: 'prop', look: 'bruna-paravent', room: 'bedroom', x: 7.8, z: 3.2, rot: [[1.75, 0], [1.9, 1.6], [2.1, -1.4], [2.3, 1.6], [2.5, -1.4], [2.7, 1.2], [3, 0]], tap: false },
      { id: 'falsebruna', name: ['la «Bruna»', 'la «Bruna»', '“Bruna”'], kind: 'puppet', look: 'biel', clothes: bruna, room: [[0, null], [2.7, 'bedroom'], [7.4, null], [7.6, 'living']],
        x: [[2.7, 5.9], [3.5, 5.9], [4.2, 4.4], [5.9, 4.4], [7.4, 0.2], [7.6, 0.4], [8.5, 2.7], [9.5, 2.7], [10.4, 8.4], [13.9, 8.4], [14.3, 9.2], [16, 15]],
        y: [[2.7, 0.3], [2.9, 0], [3.1, 0.5], [3.3, 0], [10.3, 0], [10.7, 1.5], [13.9, 1.5], [14.2, 0]], z: [[2.7, 2.2], [3.5, 2.2], [4.2, 4.3], [9.5, 4.3], [10.4, 3]],
        flip: [[0, false], [3.5, true], [4.3, false], [5.9, true], [7.5, true], [9.45, false], [11.7, true], [12.15, false]],
        pose: [[2.7, 'reach'], [3.5, 'stand'], [4.6, 'climb'], [5.1, 'stand'], [5.5, 'shrug'], [5.9, 'tiptoe'], [8.5, 'push'], [9.5, 'tiptoe'], [10.7, 'reach'], [13.2, 'stand'], [13.9, 'tiptoe']],
        mood: [[0, 'smug'], [4.6, 'think'], [5.1, 'sweet'], [5.9, 'smug'], [8.5, 'nervous'], [9.5, 'smug'], [10.7, 'think'], [11.7, 'nervous'], [12.15, 'think'], [13.2, 'proud'], [13.9, 'nervous']],
        hat: [[0, null], [4.8, 'bruna-trenes'], [12, 'bruna-trenes:una']], hand: [[0, null], [9.5, 'bruna-pinzell'], [14.2, null]] },
      { id: 'falsebiel', name: ['el «Biel»', 'el «Biel»', '“Biel”'], kind: 'puppet', look: 'bruna', clothes: biel, room: [[0, null], [2.7, 'bedroom']], x: [[2.7, 9.7], [3.5, 9.7], [4.2, 11.2]], y: [[2.7, 0.4], [2.9, 0], [3.15, 0.5], [3.4, 0], [6.4, 0], [6.8, 0]], z: [[2.7, 2.2], [3.5, 2.2], [4.2, 4.3]], flip: [[2.7, true], [3.5, false], [4.3, true]],
        pose: [[2.7, 'reach'], [3.5, 'stand'], [5.1, 'point'], [6, 'stand'], [7.2, 'hold']], mood: [[2.7, 'smile'], [5.1, 'smile'], [7.2, 'calm'], [9, 'nervous'], [9.8, 'calm'], [12.2, 'nervous'], [13, 'proud']], hand: [[0, null], [7.2, 'bruna-llibre']] },

      { id: 'tio', name: ['el tió', 'el tió', 'the tió, the Christmas log'], kind: 'prop', look: 'bruna-tio', room: 'living', x: [[0, 5], [8.7, 5], [9.1, 5.3], [9.4, 5.1]], y: [[8.8, 0], [9, 0.35], [9.2, 0]], z: 2.4, rot: [[0, 0], [2, 0], [2.6, 1.5], [3.2, 0], [8.7, 0], [8.95, 8], [9.2, -3], [9.4, 0]],
        state: [[0, 'davant'], [1.2, 'dreta'], [2.2, 'davant'], [3.4, 'dorm'], [7.2, 'dreta'], [7.7, 'esquerra'], [8.7, 'davant'], [9, 'paret'], [10.5, 'reull'], [11.7, 'paret'], [12.3, 'reull']] },
      { id: 'portrait', name: ['la besàvia', 'la bisabuela', 'Great-Grandma'], kind: 'prop', look: 'bruna-besavia', room: 'living', x: 10.9, y: 3.3, z: 0.6, state: [[0, 'mira'], [11.5, 'una'], [12.8, 'dues'], [13.5, 'contenta'], [14.6, 'reull']], size: [[0, 1], [1.4, 1], [2.2, 1.07], [4, 1.07], [4.6, 1], [12.8, 1], [12.95, 1.08], [13.2, 1]], rot: [[0, 0], [1.4, 0], [2.2, -3], [4, -3], [4.6, 0]] },
      { id: 'stool', name: ['el tamboret', 'el taburete', 'the stool'], kind: 'prop', look: 'stool', room: 'living', x: 8.4, z: 2.8, tap: false },
      { id: 'pot', name: ['el pot de pintura', 'el bote de pintura', 'the paint pot'], kind: 'prop', look: 'bruna-pot', room: [[0, null], [10.4, 'living']], x: 10, z: 3.2, tap: false },
      { id: 'plait', name: ['la trena de llana', 'la trenza de lana', 'the wool plait'], kind: 'prop', look: 'bruna-trena', room: [[0, null], [12, 'living']], x: [[12, 8.2], [12.45, 7], [12.6, 6.7], [12.8, 6.6]], y: [[12, 4.6], [12.25, 3.2], [12.45, 0], [12.58, 0.4], [12.75, 0]], z: 4.1, rot: [[12, 80], [12.45, 6], [12.6, -9], [12.8, 0]] },
    ],
    opening: [
      { who: 'biel', mood: 'swear', text: ['Ha sigut la Bruna. L’he vista.', 'Ha sido Bruna. La he visto.', 'It was Bruna. I saw her.'] },
      { who: 'biel', mood: 'smile', text: ['Portava el jersei de la Bruna i tot.', 'Llevaba el jersey de Bruna y todo.', 'She was even wearing Bruna’s jumper.'] },
      { who: 'bruna', mood: 'proud', wait: 0.4, text: ['I trenes. Hi vaig insistir molt.', 'Y trenzas. Insistí mucho en eso.', 'And plaits. I was very firm about the plaits.'] },
    ],
    rungs: [
      { claim: ['Portava el jersei de la Bruna', 'Llevaba el jersey de Bruna', 'She had Bruna’s jumper on'], picture: ['bruna', 'bruna-jersei:bruna'], by: 'biel',
        proofs: swapped([['biel', 0.9, 2.7], ['bruna', 0.9, 2.7], ['jumper1', 1.8, 3.5], ['jumper2', 1.6, 3.3], ['falsebruna', 2.7, 7.4], ['falsebiel', 2.7, END], ['falsebiel:hand', 7.2, END]]),
        answer: [
          { who: 'biel', mood: 'shock', wait: 0.6, text: ['Teníem fred.', 'Teníamos frío.', 'We were cold.'] },
          { who: 'bruna', mood: 'excuse', wait: 0.3, text: ['I el seu jersei ja venia calent.', 'Y su jersey ya venía calentito.', 'And his came already warm.'] },
          leftovers,
        ] },
      { claim: ['Les trenes eren seves', 'Las trenzas eran suyas', 'The plaits were hers'], picture: ['bruna', 'bruna-trena'],
        proofs: [
          { thing: 'plait', from: 12.3, to: END },
          { thing: 'falsebruna:hat', from: 4.8, to: 11.9, answer: woolly },
          { thing: 'falsebruna:hat', room: 'living', from: 12, to: END, answer: missing }, { thing: 'falsebruna', room: 'living', from: 12, to: END, answer: missing },
        ],
        answer: [
          { who: 'biel', mood: 'collapse', wait: 0.9, text: ['…És la tardor.', '…Es el otoño.', '…It’s autumn.'] },
          { who: 'bruna', mood: 'calm', wait: 0.4, text: ['Ja em creixerà.', 'Ya me crecerá.', 'It’ll grow back.'] },
          nobody,
        ] },
      { claim: ['No ens ha vist ningú', 'No nos ha visto nadie', 'Nobody saw us'], picture: ['no', 'bruna-tio:reull'],
        proofs: [
          { thing: 'tio', from: 9, to: END },
          { thing: 'portrait', from: 11.5, to: END, answer: [
            { who: 'biel', mood: 'smug', wait: 0.5, text: ['Ella no compta. No hi veia. Pobra.', 'Ella no cuenta. No veía. Pobre.', 'She doesn’t count. She couldn’t see. Poor thing.'] },
            { who: 'bruna', mood: 'nervous', wait: 1, text: ['…Ara sí.', '…Ahora sí.', '…She can now.'] },
          ] },
        ],
        answer: [
          { who: 'bruna', mood: 'shock', wait: 0.6, text: ['Està castigat.', 'Está castigado.', 'He’s being punished.'] },
          { who: 'biel', mood: 'smug', text: ['Ell sabrà què ha fet.', 'Él sabrá qué ha hecho.', 'He knows what he did.'] },
          { who: 'bruna', mood: 'sulk', wait: 1.1, text: ['…És que la besàvia ens mirava malament.', '…Es que la bisabuela nos miraba mal.', '…Great-Grandma kept giving us funny looks.'] },
          { who: 'biel', mood: 'sweet', wait: 0.4, text: ['No hi veia. Pobra.', 'No veía. Pobre.', 'She couldn’t see. Poor thing.'] },
        ] },
    ],
    decoys: [
      { thing: 'falsebruna', room: 'living', from: 7.6, to: 11.7, answer: [{ who: 'biel', mood: 'smug', text: ['Ho veu? La Bruna. Clavada.', '¿Lo ve? Bruna. Clavadita.', 'See? Bruna. The spitting image.'] }, { who: 'bruna', mood: 'think', text: ['Jo no camino així.', 'Yo no ando así.', 'I don’t walk like that.'] }] },
      { thing: 'tio', from: 0, to: 8.7, answer: [{ who: 'biel', mood: 'nervous', text: ['El tió dorm. Digui-li que dorm.', 'El tió duerme. Dígale que duerme.', 'The log’s asleep. Tell him he’s asleep.'] }] },
      { thing: 'portrait', from: 0, to: 11.4, answer: [{ who: 'bruna', mood: 'nervous', text: ['La besàvia. Ens mira així des de dimarts.', 'La bisabuela. Nos mira así desde el martes.', 'Great-Grandma. She’s been staring like that since Tuesday.'] }] },
    ],
    so: [
      { who: 'biel', mood: 'smug', text: ['Això també ha sigut la Bruna.', 'Eso también ha sido Bruna.', 'That was Bruna too.'] },
      { who: 'bruna', mood: 'think', text: ['Que consti que no he sigut.', 'Que conste que no he sido.', 'For the record, that wasn’t me.'] },
      { who: 'biel', mood: 'smile', text: ['Fred, fred. Vull dir… res.', 'Frío, frío. Quiero decir… nada.', 'Cold, cold. I mean… nothing.'] },
    ],
    right: 'coal',
    coal: [
      { who: 'biel', mood: 'calm', text: ['És per a la Bruna.', 'Es para Bruna.', 'It’s for Bruna.'] },
      { who: 'bruna', mood: 'think', wait: 0.7, text: ['Quina?', '¿Cuál?', 'Which one?'] },
    ],
    present: [
      { who: 'biel', mood: 'smile', text: ['Ens el partirem.', 'Nos lo repartiremos.', 'We’ll share it.'] },
      { who: 'bruna', mood: 'smug', wait: 0.4, text: ['Jo soc ell. És per a mi.', 'Yo soy él. Es para mí.', 'I’m him. It’s mine.'] },
    ],
    blind: [
      { who: 'biel', mood: 'sulk', text: ['Sense proves? Doncs la meitat és d’ella.', '¿Sin pruebas? Pues la mitad es de ella.', 'No proof? Then half of it’s hers.'] },
      { who: 'bruna', mood: 'smug', text: ['La meitat que és ell.', 'La mitad que es él.', 'The half that’s him.'] },
    ],
    reprimand: [
      { who: 'page', mood: 'calm', text: ['El tió ho havia vist tot.', 'El tió lo había visto todo.', 'The Christmas log saw everything.'] },
      { who: 'page', mood: 'sweet', wait: 0.8, text: ['No me’l castigueu més.', 'No me lo castiguéis más.', 'Do let him turn round.'] },
    ],
    ending: {
      coal: ['En Biel i la Bruna s’han repartit el carbó. La besàvia ho ha supervisat.', 'Biel y Bruna se han repartido el carbón. La bisabuela lo ha supervisado.', 'Biel and Bruna shared the coal. Great-Grandma supervised.'],
      present: ['Han obert el regal. Encara discuteixen qui és qui.', 'Han abierto el regalo. Aún discuten quién es quién.', 'They opened the present. They still can’t agree who’s who.'],
    },
  }),
} satisfies CaseFile
