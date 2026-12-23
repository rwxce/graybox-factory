// Aina, ten, sweats at everything. She did something kind and is dying of shame.
import type { CaseFile, Line, Num, Thing } from '../types.ts'
import { aina, biel, bruna, nil } from './cast.ts'

/** A curve sampled into keys, for what flies, hops or trembles. */
export const curve = (from: number, to: number, f: (k: number) => number, n = Math.max(4, Math.round((to - from) * 12))): [number, number][] => Array.from({ length: n + 1 }, (_, i) => [+(from + ((to - from) * i) / n).toFixed(3), +f(i / n).toFixed(3)])
/** Thrown from a to b, h above the straight line. */
export const thrown = (from: number, to: number, a: number, b: number, h: number) => curve(from, to, (k) => a + (b - a) * k + h * 4 * k * (1 - k))
/** Hops of the same height, one every p seconds. */
export const hops = (from: number, to: number, p: number, h: number, floor = 0) => curve(from, to, (k) => { const q = (((to - from) * k) / p) % 1; return floor + h * 4 * q * (1 - q) }, Math.round((to - from) * 16))

const toy = (id: string, look: string, name: Thing['name'], from: number, x: number, y: number): Thing => ({ id, name, kind: 'prop', look, tap: false, room: [[0, null], [from, 'bedroom'], [from + 0.62, null]], x: [[from, x], [from + 0.62, 10.5]], y: thrown(from, from + 0.62, y, 2.2, 2.4), rot: [[from, 0], [from + 0.62, 300]], z: 3.2 })
const sackX: Num = [[0, 10.5], [3.8, 10.5], [5.6, 16.6], [5.9, 2.2], [7.8, 8.7], [8.7, 8.7], [9.3, 10.7], [11.4, 10.7], [11.7, -0.8], [12.7, 6.6], [16, 6.6]]
const pot: Line[] = [{ who: 'aina', mood: 'nervous', text: ['Toca l’olla. No tenia res més per tocar.', 'Toca la olla. No tenía nada más que tocar.', 'He plays the saucepan. It was all he had to play.'] }, { who: 'aina', mood: 'shock', wait: 0.4, text: ['…M’han dit.', '…Me han dicho.', '…So I heard.'] }]
const bored: Line[] = [{ who: 'aina', mood: 'nervous', text: ['S’avorrien molt.', 'Se aburrían mucho.', 'They were so bored.'] }, { who: 'aina', mood: 'shock', wait: 0.5, text: ['…Es veu des de la meva finestra. Perdó.', '…Se ve desde mi ventana. Perdón.', '…You can see it from my window. Sorry.'] }]
const cousin: Line[] = [
  { who: 'aina', mood: 'shock', wait: 0.7, text: ['És la meva cosina bandolera.', 'Es mi prima la bandolera.', 'That’s my cousin. She’s an outlaw.'] },
  { who: 'aina', mood: 'nervous', text: ['Jo no la conec.', 'Yo no la conozco.', 'We’ve never met.'] },
  { who: 'aina', mood: 'collapse', wait: 0.5, text: ['Porta les meves sabates.', 'Lleva mis zapatos.', 'She’s wearing my shoes.'] },
]
const sink: Line[] = [
  { who: 'aina', mood: 'shock', wait: 0.6, up: 0.56, text: ['…', '…', '…'] },
  { who: 'aina', mood: 'nervous', wait: 0.9, up: 0.74, text: ['Anava a llençar la brossa.', 'Iba a tirar la basura.', 'I was taking out the rubbish.'] },
  { who: 'aina', mood: 'collapse', wait: 0.7, up: 1, text: ['La brossa feia xu-xu.', 'La basura hacía chu-chu.', 'The rubbish went choo-choo.'] },
]
export default {
  id: 'joguines', variants: 1,
  make: () => ({
    id: 'joguines', title: ['Se m’han perdut', 'Se me han perdido', 'I lost them all'], who: ['aina'], seconds: 16, order: 'protect', tell: 1,
    rooms: [
      { id: 'bedroom', set: 'bedroom', name: ['l’habitació', 'la habitación', 'the bedroom'], light: 'evening', wall: '#7d6f94' },
      { id: 'street', set: 'street', name: ['el carrer', 'la calle', 'the street'], light: 'dim' },
      { id: 'house', set: 'living', name: ['la casa del davant', 'la casa de enfrente', 'the house across the street'], light: 'evening', wall: '#6f8a6a' },
    ],
    things: [
      // Her room, being emptied by its owner like a burglar.
      { id: 'bed', name: ['el llit', 'la cama', 'the bed'], kind: 'prop', look: 'ain_llit', room: 'bedroom', x: 12.6, z: 0.7, size: 0.9, tap: false },
      { id: 'shelf', name: ['el prestatge', 'la estantería', 'the shelf'], kind: 'prop', look: 'ain_prestatge', room: 'bedroom', x: 4.4, y: 0, z: 0.9, state: [[0, 'ple'], [0.5, 'quatre'], [0.95, 'tres'], [1.4, 'dos'], [1.85, 'un'], [2.2, 'buit']] },
      toy('duck', 'ain_anec', ['l’ànec', 'el pato', 'the duck'], 0.5, 6.2, 3), toy('robot', 'ain_robot', ['el robot', 'el robot', 'the robot'], 0.95, 6.2, 3), toy('train', 'ain_tren', ['el tren', 'el tren', 'the train'], 1.4, 6.2, 3), toy('ball', 'ain_pilota', ['la pilota', 'la pelota', 'the ball'], 1.85, 6.2, 3),
      // The street, on tiptoe.
      { id: 'front', name: ['la casa del davant', 'la casa de enfrente', 'the house across the street'], kind: 'prop', look: 'ain_casa', room: 'street', x: 13, z: 0.6, state: [[0, 'fosc'], [10.1, 'llum'], [10.9, 'obert'], [11.8, 'llum']], tap: false, glow: [[0, 0], [10.1, 0.5]] },
      { id: 'bin', name: ['el contenidor', 'el contenedor', 'the rubbish bin'], kind: 'prop', look: 'ain_paperera', room: 'street', x: 3.6, z: 1.3 },
      { id: 'tree', name: ['l’arbre', 'el árbol', 'the tree'], kind: 'prop', look: 'ain_arbre', room: 'street', x: 7, z: 3.9, tap: false },
      { id: 'sack', name: ['el sac', 'el saco', 'the sack'], kind: 'prop', look: 'ain_sac', room: [[0, 'bedroom'], [5.7, 'street'], [11.4, null], [11.7, 'house']], x: sackX, z: 2.9, state: [[0, 'buit'], [1.12, 'mig'], [2.47, 'ple'], [12.8, 'obert']],
        rot: [[1.1, 0], [1.2, 5], [1.35, 0], [2, 0], [2.1, -5], [2.3, 0], ...curve(3.8, 9.5, (k) => Math.sin(k * 50) * 3), [9.6, 0], [10.9, 0], [11, -8], [11.4, 0], [12.7, 0], [12.8, 9], [13, 0]],
        y: [[10.9, 0], [11.15, 0.9], [11.4, 0.4], [11.7, 0]], size: [[1, 1], [1.12, 1.08], [1.3, 1], [12.7, 1], [12.85, 1.16], [13.1, 1]] },
      { id: 'steam', name: ['el fum', 'el humo', 'the steam'], kind: 'prop', look: 'ain_xuxu', tap: false, room: [[0, null], [2.7, 'bedroom'], [5.6, null], [6, 'street'], [10.7, null]], z: 3.5,
        x: curve(2.7, 10.7, (k) => { const t = 2.7 + k * 8, q = (t * 1.6) % 1; return trackX(t) - 0.35 - q * 1.3 }, 96), y: curve(2.7, 10.7, (k) => 3.2 + (((2.7 + k * 8) * 1.6) % 1) * 1.7, 96), size: curve(2.7, 10.7, (k) => { const q = ((2.7 + k * 8) * 1.6) % 1; return q > 0.94 ? 0.02 : 0.45 + q * 0.6 }, 96), state: '2' },
      { id: 'aina', name: ['l’Aina', 'Aina', 'Aina'], kind: 'puppet', look: 'aina', clothes: aina, room: [[0, 'bedroom'], [5.7, null], [5.9, 'street'], [11.6, null], [12.5, 'bedroom']], z: 3.1,
        x: [[0, 7], [2.3, 7], [2.8, 8.1], [3.8, 8.3], [5.6, 14.4], [5.9, 0], [7.8, 6.5], [8.7, 6.5], [9.3, 8.5], [9.75, 11.2], [10.3, 11.4], [11.6, 0.2], [12.5, 15.8], [14, 9.6], [16, 9.6]],
        pose: [[0, 'reach'], [0.3, 'pull'], [0.5, 'push'], [0.75, 'reach'], [0.95, 'push'], [1.2, 'reach'], [1.4, 'push'], [1.65, 'reach'], [1.85, 'push'], [2.05, 'reach'], [2.3, 'hold'], [3.3, 'climb'], [3.75, 'push'], [7.8, 'hide'], [8.7, 'push'], [9.3, 'tiptoe'], [9.7, 'point'], [10.1, 'climb'], [10.3, 'run'], [12.5, 'tiptoe'], [14, 'kneel']],
        flip: [[0, true], [0.3, false], [0.75, true], [0.9, false], [1.2, true], [1.35, false], [1.65, true], [1.8, false], [2.05, true], [2.3, false], [2.6, true], [2.85, false], [8, true], [8.35, false], [10.3, true], [12.5, true], [14, false]],
        mood: [[0, 'nervous'], [2.3, 'sweet'], [2.95, 'shock'], [3.3, 'nervous'], [7.8, 'shock'], [8.7, 'nervous'], [10, 'shock'], [12.5, 'nervous'], [14.1, 'sweet'], [15, 'smile']],
        hand: [[0, null], [2.2, 'ain_os_ma:costat'], [3, null], [14, 'ain_mitjo_ma']], hat: [[0, null], [3.45, 'ain_passamuntanyes'], [12.5, null]], rot: [[7.7, 0], [7.85, -4], [8.6, -4], [8.8, 0]] },
      { id: 'bearin', name: ['l’osset', 'el osito', 'the teddy bear'], kind: 'prop', look: 'ain_os', tap: false, room: [[0, null], [3, 'bedroom'], [3.35, null]], x: [[3, 9.9], [3.35, 10.5]], y: thrown(3, 3.35, 2.6, 2.2, 0.5), z: 2.8 },
      // The neighbours: a small one with a drum, two big ones with ears.
      { id: 'sofa', name: ['el sofà', 'el sofá', 'the sofa'], kind: 'prop', look: 'sofa', room: 'house', x: 11, z: 1.1, tap: false },
      { id: 'girl', name: ['la nena dels veïns', 'la niña de los vecinos', 'the girl across the street'], kind: 'puppet', look: 'bruna', clothes: bruna, room: 'house', z: 3,
        x: [[0, 10], [10.3, 10], [11.2, 0.2], [11.7, -2.6], [12.7, 4.5], [13.1, 4.2], [16, 4.2]], y: [[0, 0.75], ...hops(1.8, 4.3, 0.45, 0.12, 0.75), ...hops(5.8, 9.9, 0.45, 0.12, 0.75), [10.1, 0.75], [10.25, 1.4], [10.4, 0], [13, 0], ...hops(13.1, 16, 0.48, 1.1)],
        pose: [[0, 'sit'], [10.1, 'run'], [11.7, 'push'], [12.7, 'reach'], ...dance(13.1, 'climb', 'reach')], flip: [[0, false], [10.3, true], [11.6, false], ...turns(13.1)], mood: [[0, 'sulk'], [2.4, 'shout'], [3.4, 'sulk'], [7.4, 'think'], [10.05, 'shock'], [11.7, 'smile'], [12.75, 'shock'], [13.1, 'shout'], [13.6, 'smile']], hand: [[0, null], [13.1, 'ain_robot_ma:dalt']], rot: [[13.1, 0], ...curve(13.1, 16, (k) => Math.sin(k * 38) * 9)] },
      { id: 'boy', name: ['el nen dels veïns', 'el niño de los vecinos', 'the boy across the street'], kind: 'puppet', look: 'biel', clothes: biel, room: 'house', z: 2.7,
        x: [[0, 12.3], [11, 12.3], [12, 12.7], [16, 12.7]], y: [[0, 0.75], ...hops(1.8, 4.3, 0.45, 0.12, 0.75), ...hops(5.8, 9.9, 0.45, 0.12, 0.75), [10.1, 0.75], [10.25, 1.4], [10.4, 0], [13, 0], ...hops(13.2, 16, 0.56, 1.3)],
        pose: [[0, 'sit'], [10.1, 'stand'], [12.7, 'reach'], ...dance(13.2, 'shrug', 'reach')], flip: [[0, true], [13.2, false], ...turns(13.4)], mood: [[0, 'sleepy'], [1.8, 'shock'], [2.6, 'sulk'], [4.6, 'sleepy'], [5.8, 'shock'], [6.6, 'sulk'], [10.05, 'shock'], [12.7, 'shock'], [13.2, 'smile']], hat: [[0, null], [13.2, 'ain_anec_cap']], rot: [[13.2, 0], ...curve(13.2, 16, (k) => Math.sin(k * 33 + 1) * 10)] },
      { id: 'tiny', name: ['el petit dels veïns', 'el pequeño de los vecinos', 'the little one across the street'], kind: 'puppet', look: 'nil', clothes: { ...nil, top: '#c9a24a', bottom: '#c9a24a' }, room: 'house', z: 3.4,
        x: [[0, 7], [10.4, 7], [11.2, 8.9], [16, 8.9]], y: [[0, 0], [10.1, 0], [10.25, 0.9], [10.45, 0], [13, 0], ...hops(13.2, 16, 0.4, 0.9)],
        pose: [[0, 'kneel'], [1.7, 'eat'], [4.4, 'kneel'], [5.7, 'eat'], [10.1, 'stand'], [12.7, 'reach'], ...dance(13.2, 'reach', 'climb')], flip: [[0, false], [11.2, true], ...turns(13.2)], mood: [[0, 'proud'], [1.7, 'shout'], [4.4, 'proud'], [5.7, 'shout'], [10.05, 'shock'], [12.8, 'smile']], hand: [[0, 'ain_cullera'], [10.1, null], [12.9, 'ain_os_ma:dalt']], hat: [[0, 'ain_olla'], [13.1, null]] },
    ],
    opening: [
      { who: 'aina', mood: 'nervous', text: ['Se m’han perdut totes les joguines.', 'Se me han perdido todos los juguetes.', 'I’ve lost all my toys.'] },
      { who: 'aina', mood: 'nervous', wait: 0.4, text: ['Totes. Alhora.', 'Todos. A la vez.', 'All of them. At the same time.'] },
      { who: 'aina', mood: 'collapse', wait: 0.6, text: ['És molt normal i estic molt tranquil·la.', 'Es muy normal y estoy muy tranquila.', 'That’s very normal and I am very calm.'] },
    ],
    rungs: [
      { claim: ['Se m’han perdut totes les joguines', 'Se me han perdido todos los juguetes', 'I’ve lost all my toys'], picture: ['no', 'ain_os', 'ain_tren'],
        proofs: [{ thing: 'aina', room: 'bedroom', from: 0.3, to: 5.6 }, { thing: 'aina:hand', from: 2.2, to: 3 }, { thing: 'aina:hat', room: 'bedroom', from: 3.45, to: 5.6 }, { thing: 'sack', from: 1.1, to: 11.4 }], answer: sink },
      { claim: ['Anava a llençar la brossa', 'Iba a tirar la basura', 'I was taking out the rubbish'], picture: ['aina', 'ain_paperera'],
        proofs: [{ thing: 'aina', room: 'street', from: 5.9, to: 11.5 }, { thing: 'aina:hat', from: 3.45, to: 11.5 },
          { thing: 'bin', from: 6.6, to: 16, answer: [{ who: 'aina', mood: 'nervous', wait: 0.5, text: ['Estava ple. …No hi he mirat. Perdó.', 'Estaba lleno. …No he mirado. Perdón.', 'It was full. …I didn’t check. Sorry.'] }, ...cousin] }], answer: cousin },
      { claim: ['És la meva cosina bandolera', 'Es mi prima la bandolera', 'It’s my cousin, the outlaw'], picture: ['ain_passamuntanyes', 'ain_sac:ple'],
        proofs: [{ thing: 'girl', from: 12.8, to: 16 }, { thing: 'boy', from: 12.8, to: 16 }, { thing: 'tiny', from: 12.8, to: 16 }, { thing: 'girl:hand', from: 13.1, to: 16 }, { thing: 'boy:hat', from: 13.2, to: 16 }, { thing: 'tiny:hand', from: 12.9, to: 16 }, { thing: 'sack', room: 'house', from: 11.9, to: 16 }],
        answer: [
          { who: 'aina', mood: 'collapse', wait: 1, text: ['…No ho digui a ningú.', '…No se lo diga a nadie.', '…Please don’t tell anyone.'] },
          { who: 'aina', mood: 'whisper', wait: 0.4, text: ['Si se sap, em faran una festa.', 'Si se sabe, me harán una fiesta.', 'If people find out, they’ll throw me a party.'] },
          { who: 'aina', mood: 'shock', wait: 0.8, text: ['I hauré de parlar.', 'Y tendré que hablar.', 'And I’ll have to make a speech.'] },
        ] },
    ],
    decoys: [
      { thing: 'shelf', from: 0, to: 16, answer: [{ who: 'aina', mood: 'excuse', text: ['Ho veu? Buit. Jo també n’estic molt sorpresa.', '¿Lo ve? Vacía. Yo también estoy muy sorprendida.', 'See? Empty. I’m very surprised too.'] }, { who: 'aina', mood: 'nervous', text: ['Suo de sorpresa.', 'Sudo de sorpresa.', 'This is surprise sweat.'] }] },
      { thing: 'aina:hand', from: 13.8, to: 16, answer: [{ who: 'aina', mood: 'sweet', text: ['Es diu Mitjó.', 'Se llama Calcetín.', 'His name is Sock.'] }, { who: 'aina', mood: 'nervous', text: ['Abans de conèixer-me no suava.', 'Antes de conocerme no sudaba.', 'He never used to sweat. Then he met me.'] }] },
      { thing: 'aina', room: 'bedroom', from: 12.5, to: 16, answer: [{ who: 'aina', mood: 'excuse', text: ['Aquí jugo. Amb molta calma.', 'Aquí juego. Con mucha calma.', 'That’s me playing. Extremely calmly.'] }] },
      { thing: 'girl', from: 0, to: 12.3, answer: bored }, { thing: 'boy', from: 0, to: 12.3, answer: bored },
      { thing: 'tiny', from: 0, to: 12.3, answer: pot }, { thing: 'tiny:hat', from: 0, to: 13, answer: pot }, { thing: 'tiny:hand', from: 0, to: 10.1, answer: pot },
    ],
    so: [
      { who: 'aina', mood: 'nervous', text: ['Perdó.', 'Perdón.', 'Sorry.'] },
      { who: 'aina', mood: 'collapse', text: ['Això no ho he fet jo. Però si vol, confesso.', 'Eso no lo he hecho yo. Pero si quiere, confieso.', 'I didn’t do that one. But I can confess if you like.'] },
      { who: 'aina', mood: 'nervous', text: ['No és res. I per què suo?', 'No es nada. ¿Y por qué sudo?', 'That’s nothing. So why am I sweating?'] },
    ],
    right: 'present',
    present: [
      { who: 'aina', mood: 'shock', wait: 0.6, text: ['Per a mi?', '¿Para mí?', 'For me?'] },
      { who: 'aina', mood: 'sweet', wait: 1, text: ['…El puc regalar?', '…¿Lo puedo regalar?', '…Can I give it away?'] },
    ],
    coal: [
      { who: 'aina', mood: 'nervous', wait: 0.6, text: ['Sí. És just.', 'Sí. Es justo.', 'Yes. That’s fair.'] },
      { who: 'aina', mood: 'sweet', wait: 0.4, text: ['Perdó. Gràcies. Perdó.', 'Perdón. Gracias. Perdón.', 'Sorry. Thank you. Sorry.'] },
    ],
    blind: [{ who: 'aina', mood: 'shock', wait: 0.5, text: ['Un regal? Si no ha mirat res!', '¿Un regalo? ¡Si no ha mirado nada!', 'A present? But you haven’t looked at anything!'] }, { who: 'aina', mood: 'collapse', wait: 0.5, text: ['…Perdó. Vostè ja sabrà fer la seva feina.', '…Perdón. Usted sabrá hacer su trabajo.', '…Sorry. I’m sure you know your job.'] }],
    reprimand: [
      { who: 'page', mood: 'calm', text: ['L’Aina us ha escrit una nota per demanar-vos perdó.', 'Aina os ha escrito una nota para pediros perdón.', 'Aina has written a note to apologise.'] },
      { who: 'page', mood: 'sulk', wait: 0.9, text: ['A vós.', 'A vos.', 'To you.'] },
    ],
    ending: { present: ['L’Aina ha obert el regal. A la una ja l’havia regalat.', 'Aina ha abierto el regalo. A la una ya lo había regalado.', 'Aina opened her present. By one o’clock she’d given it away.'], coal: ['L’Aina ha donat les gràcies pel carbó. Per escrit. Dos cops.', 'Aina ha dado las gracias por el carbón. Por escrito. Dos veces.', 'Aina sent a thank-you note for the coal. Then another one.'] },
  }),
} satisfies CaseFile

/** Where the sack is, for the steam that comes out of it. */
function trackX(t: number) { const k = sackX as [number, number][]; for (let i = 1; i < k.length; i++) if (t < k[i][0]) return k[i - 1][1] + ((k[i][1] - k[i - 1][1]) * (t - k[i - 1][0])) / (k[i][0] - k[i - 1][0]); return k[k.length - 1][1] }
/** Two poses in turn until the end, and now and then the other way round. */
function dance<P extends string>(from: number, a: P, b: P): [number, P][] { return Array.from({ length: 8 }, (_, i) => [from + i * 0.4, i % 2 ? b : a]) }
function turns(from: number): [number, boolean][] { return Array.from({ length: 4 }, (_, i) => [from + i * 0.75, i % 2 === 0]) }
