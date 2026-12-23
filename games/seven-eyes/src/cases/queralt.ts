import type { CaseFile, Line } from '../types.ts'
import { pol, queralt } from './cast.ts'

const END = 16 // fixed: a second of the little film
const mine: Line = { who: 'queralt', mood: 'swear', text: ['I a casa no hi té res que no sigui seu.', 'Y en casa no tiene nada que no sea suyo.', 'And she owns everything in her house, thank you.'] }
const free: Line = { who: 'queralt', mood: 'smug', text: ['I entrar-hi és de franc.', 'Y la entrada es gratis.', 'And admission is free.'] }
/** Taken: from the shelf into the case. Shown: out of the case on to its plinth. */
const loot = (take: number, show: number) => ({ room: [[0, 'hearth'], [take + 0.45, null], [show, 'bedroom']] as const })

export default {
  id: 'queralt', variants: 1,
  make: () => ({
    id: 'queralt', title: ['L’acusada es defensa sola', 'La acusada se defiende sola', 'The accused represents herself'], who: ['queralt'], seconds: END, tell: 0.6,
    rooms: [
      { id: 'hearth', set: 'hearth', name: ['la teva xemeneia', 'tu chimenea', 'your own fireplace'], light: 'evening' },
      { id: 'bedroom', set: 'bedroom', name: ['l’habitació', 'la habitación', 'the bedroom'], light: 'evening', wall: '#8a6a72' },
      { id: 'corridor', set: 'corridor', name: ['el passadís', 'el pasillo', 'the hallway'], light: 'evening' },
    ],
    things: [
      { id: 'you', name: ['tu, fent guàrdia', 'tú, de guardia', 'you, on guard'], kind: 'prop', look: 'queralt-fumera', room: 'hearth', x: 7, y: 5.3, z: 0.9, state: [[0, 'a'], [0.8, 'b'], [1.6, 'a'], [2.3, 'b'], [3, 'a'], [3.7, 'un'], [4.75, 'a'], [5.6, 'b'], [6.4, 'a'], [7.2, 'b'], [8, 'a'], [8.8, 'set']], size: [[0, 1], [0.8, 1.02], [1.6, 1], [2.3, 1.02], [3, 1], [5.6, 1.02], [6.4, 1], [7.2, 1.02], [8, 1], [8.8, 1.07], [9.1, 1]] },
      { id: 'shelf', name: ['el prestatge', 'el estante', 'the shelf'], kind: 'prop', look: 'queralt-prestatge', room: 'hearth', x: 7, y: 2.55, z: 1.2, tap: false },
      { id: 'receipt1', name: ['el rebut', 'el recibo', 'the receipt'], kind: 'prop', look: 'queralt-rebut', room: [[0, null], [1.7, 'hearth']], x: 4.7, y: [[1.7, 3.9], [1.9, 3.35]], z: 1.4, rot: -4 },
      { id: 'receipt2', name: ['el rebut', 'el recibo', 'the receipt'], kind: 'prop', look: 'queralt-rebut', room: [[0, null], [2.95, 'hearth']], x: 7, y: [[2.95, 3.9], [3.15, 3.35]], z: 1.4, rot: 5 },
      { id: 'receipt3', name: ['el rebut', 'el recibo', 'the receipt'], kind: 'prop', look: 'queralt-rebut', room: [[0, null], [3.65, 'hearth']], x: 9.6, y: [[3.65, 3.9], [3.85, 3.35]], z: 1.4, rot: -3 },
      { id: 'cushion', name: ['el coixí de la Martina', 'el cojín de Martina', 'Martina’s cushion'], kind: 'prop', look: 'cushionface', ...loot(1.15, 8), x: [[1.15, 4.7], [1.6, 5], [8, 7.7], [8.45, 6.2]], y: [[1.15, 3.35], [1.35, 4], [1.6, 0.9], [8, 2.4], [8.25, 4.6], [8.45, 2.05], [8.55, 2.3], [8.68, 2.05]], z: [[1.15, 1.6], [1.6, 3.4], [8, 3.4], [8.45, 1.9]], size: [[1.15, 1], [1.6, 0.45], [8, 0.45], [8.45, 1.1]], rot: [[0, 0], [1.15, 0], [1.6, 60], [7.9, 60], [8, -120], [8.45, 0]] },
      { id: 'teeth', name: ['la dentadura de l’àvia', 'la dentadura de la abuela', 'Grandma’s false teeth'], kind: 'prop', look: 'dentadura', ...loot(2.4, 8.3), x: [[2.4, 7], [2.85, 7.3], [8.3, 7.8], [8.75, 9.2]], y: [[2.4, 3.35], [2.6, 4.2], [2.85, 0.9], [8.3, 2.4], [8.55, 4.6], [8.75, 2.05], [8.85, 2.3], [8.98, 2.05]], z: [[2.4, 1.6], [2.85, 3.4], [8.3, 3.4], [8.75, 1.9]], size: [[2.4, 0.78], [2.85, 0.35], [8.3, 0.35], [8.75, 0.9]],
        state: [[0, ''], [2.05, 'obre'], [2.2, ''], [2.35, 'obre'], [2.55, ''], [9.3, 'obre'], [9.42, ''], [12, 'obre'], [12.15, ''], [12.3, 'obre'], [12.45, ''], [14.9, 'obre'], [15.05, ''], [15.2, 'obre'], [15.35, '']] },
      { id: 'plait', name: ['la trena de llana', 'la trenza de lana', 'the wool plait'], kind: 'prop', look: 'bruna-trena', ...loot(3.3, 8.6), x: [[3.3, 10.1], [3.75, 10.1], [8.6, 8], [9.05, 11.95]], y: [[3.3, 1.7], [3.5, 2.8], [3.75, 1], [8.6, 2.6], [8.85, 5.4], [9.05, 3.1]], z: [[3.3, 1.7], [3.75, 3.4], [8.6, 3.4], [9.05, 1.6]], size: [[3.3, 1], [3.75, 0.4], [8.6, 0.4], [9.05, 1.05]], rot: [[0, 84], [3.3, 84], [3.75, 180], [8.6, -200], [9.05, 84]] },
      { id: 'queralt', name: ['la Queralt', 'Queralt', 'Queralt'], kind: 'puppet', look: 'queralt', clothes: queralt, room: [[0, 'hearth'], [6.1, null], [6.3, 'bedroom'], [10.5, null], [10.6, 'corridor']],
        x: [[0, 0.6], [0.95, 3.6], [1.75, 3.6], [2.05, 5.8], [2.95, 5.8], [3.3, 8.6], [4.75, 8.6], [6.1, 15.6], [6.3, 0.6], [7.9, 7.7], [9.2, 7.7], [10.5, 15.4], [10.6, 13], [11.3, 9.4]], z: [[0, 3.5], [6.1, 3.5], [6.3, 3], [10.5, 3], [10.6, 2.2]],
        flip: [[0, false], [2.25, false], [6.2, false], [8, true], [8.35, false], [10.6, true]],
        pose: [[0, 'tiptoe'], [1, 'reach'], [1.6, 'tiptoe'], [2.1, 'reach'], [2.9, 'tiptoe'], [3.25, 'reach'], [3.7, 'climb'], [4.75, 'run'], [6.3, 'tiptoe'], [7.95, 'reach'], [9.05, 'shrug'], [9.25, 'run'], [10.6, 'tiptoe'], [11.4, 'point'], [13.3, 'hold'], [14.2, 'stand']],
        mood: [[0, 'nervous'], [1, 'think'], [1.6, 'smug'], [2.05, 'shock'], [2.55, 'smug'], [3.7, 'shock'], [4.75, 'nervous'], [6.3, 'smug'], [9.05, 'proud'], [10.6, 'smug'], [11.4, 'calm'], [12.7, 'think'], [13.3, 'proud']],
        hand: [[0, 'queralt-cartera'], [1, null], [1.65, 'queralt-cartera:grossa'], [2.05, null], [2.95, 'queralt-cartera:grossa'], [3.25, null], [4.75, 'queralt-cartera:grossa'], [7.9, null]] },
      // Set down open at each stop, so the loot drops in and her face stays in sight.
      { id: 'bag', name: ['la cartera', 'la cartera', 'the briefcase'], kind: 'prop', look: 'queralt-cartera', state: [[0, ''], [1.6, 'grossa']], room: [[0, null], [1, 'hearth'], [1.65, null], [2.05, 'hearth'], [2.95, null], [3.25, 'hearth'], [4.75, null], [7.9, 'bedroom'], [9.6, null]], x: [[1, 5], [1.65, 5], [1.66, 7.3], [2.95, 7.3], [2.96, 10.1], [4.75, 10.1], [4.76, 7.7]], z: 4, rot: [[1.55, 0], [1.62, 7], [1.7, 0], [2.8, 0], [2.86, -9], [2.93, 6], [3.3, 0], [3.76, 0], [3.82, 7], [3.9, 0]] },

      { id: 'plinth0', name: ['la peanya', 'la peana', 'the plinth'], kind: 'prop', look: 'queralt-peu', state: 'ovella', room: 'bedroom', x: 3.2, z: 1.7, tap: false },
      { id: 'plinth1', name: ['la peanya', 'la peana', 'the plinth'], kind: 'prop', look: 'queralt-peu', state: 'coixi', room: 'bedroom', x: 6.2, z: 1.7, tap: false },
      { id: 'plinth2', name: ['la peanya', 'la peana', 'the plinth'], kind: 'prop', look: 'queralt-peu', state: 'dents', room: 'bedroom', x: 9.2, z: 1.7, tap: false },
      { id: 'easel', name: ['el cavallet', 'el caballete', 'the easel'], kind: 'prop', look: 'queralt-cavallet', room: 'bedroom', x: 12.3, z: 1.4, tap: false },
      { id: 'paquita', name: ['la Paquita', 'Paquita', 'Paquita'], kind: 'prop', look: 'ovepaquita', state: [[0, 'mana'], [2.2, 'mana2'], [3, 'mana'], [8.1, 'mana2'], [9.6, 'mana'], [15, 'mana2'], [15.4, 'mana'], [15.7, 'mana2']], size: 1.5, room: 'bedroom', x: 3.2, y: 2.05, z: 1.9, rot: [[0, 0], [5.5, 0], [5.7, 5], [5.9, 0], [14.9, 0], [15.05, 7], [15.2, -7], [15.35, 7], [15.5, 0]] },
      { id: 'mouse', name: ['el ratolí', 'el ratón', 'the mouse'], kind: 'prop', look: 'ratoli', room: [[0, 'bedroom'], [6.6, null]], x: [[0, 5.2], [1.2, 6.6], [3, 6.6], [4, 9.4], [5.6, 9.4], [6.6, 14.8]], z: 4.6, tap: false },
      { id: 'rope', name: ['el cordó', 'el cordón', 'the velvet rope'], kind: 'prop', look: 'queralt-cordo', room: 'bedroom', x: 7.9, z: 4.3 },

      { id: 'booth', name: ['la guixeta', 'la taquilla', 'the box office'], kind: 'prop', look: 'queralt-guixeta', room: 'corridor', x: 9.4, z: 2.9 },
      { id: 'pol', name: ['en Pol', 'Pol', 'Pol'], kind: 'puppet', look: 'pol', clothes: pol, room: [[0, null], [7.6, 'corridor'], [14.2, null], [14.3, 'bedroom']], x: [[7.6, 0.6], [9.4, 5.4], [13.1, 5.4], [14.2, 1], [14.3, 0.8], [15.15, 4.9]], z: [[0, 3.6], [14.2, 3.6], [14.3, 3.1]],
        flip: [[0, false], [12.1, false], [13.1, true], [14.25, false], [15.15, true]], pose: [[0, 'stand'], [10, 'shrug'], [10.6, 'stand'], [11.7, 'shrug'], [12, 'push'], [12.6, 'stand'], [12.9, 'reach'], [13.3, 'stand'], [15.2, 'climb']], mood: [[0, 'smile'], [10, 'think'], [11.4, 'nervous'], [12, 'sweet'], [12.9, 'smile'], [15, 'sweet']], hand: [[0, null], [12.9, 'queralt-entrada'], [15.1, null]] },
      { id: 'sheep', name: ['l’ovella', 'la oveja', 'the sheep'], kind: 'prop', look: 'oveella2', state: [[0, 'corre1'], ...Array.from({ length: 9 }, (_, i) => [8 + i * 0.2, i % 2 ? 'corre1' : 'corre2'] as const), [9.9, ''], [11.9, 'corre1'], [12.15, 'salta'], [12.65, '']], room: [[0, null], [7.9, 'corridor']], x: [[7.9, -0.4], [9.9, 3.5], [11.9, 3.5], [12.2, 6.2], [12.65, 8.2]], y: [[7.9, 0], [8.2, 0.25], [8.5, 0], [8.8, 0.25], [9.1, 0], [9.4, 0.25], [9.7, 0], [12.2, 0], [12.45, 4.2], [12.65, 2.55], [12.8, 2.8], [12.95, 2.55]], z: [[7.9, 4], [11.9, 4], [12.2, 3.4]], size: 1.5, rot: [[12.2, 0], [12.4, -20], [12.65, 0], [14.2, 0], [14.35, 6], [14.5, 0]] },
    ],
    opening: [
      { who: 'queralt', mood: 'calm', text: ['No parlaré sense la meva advocada.', 'No hablaré sin mi abogada.', 'I won’t say a word without my lawyer.'] },
      { who: 'queralt', mood: 'think', up: 0.05, wait: 0.5, text: ['Un moment.', 'Un momento.', 'One moment.'] },
      { who: 'queralt', mood: 'proud', up: 1, wait: 0.9, text: ['Ja soc aquí.', 'Ya estoy aquí.', 'I’m here now.'] },
      { who: 'queralt', mood: 'swear', text: ['La meva clienta no ha entrat mai en aquesta xemeneia.', 'Mi clienta no ha entrado nunca en esta chimenea.', 'My client has never been inside this chimney.'] },
    ],
    rungs: [
      { claim: ['No ha entrat mai en aquesta xemeneia', 'Nunca ha entrado en esta chimenea', 'She has never been in this chimney'], picture: ['no', 'queralt', 'queralt-llar'],
        proofs: [
          { thing: 'queralt', room: 'hearth', from: 0.3, to: 5.9 }, { thing: 'queralt:hand', room: 'hearth', from: 0.3, to: 5.9 }, { thing: 'bag', room: 'hearth', from: 1, to: 4.75 },
          ...(['receipt1', 'receipt2', 'receipt3'] as const).map((thing, i) => ({ thing, from: [1.8, 3, 3.7][i], to: END, answer: [
            { who: 'queralt', mood: 'proud', wait: 0.5, text: ['Un rebut! Que legal, la meva clienta.', '¡Un recibo! Qué legal, mi clienta.', 'A receipt! How honest of my client.'] },
            { who: 'queralt', mood: 'shock', wait: 0.8, text: ['…Protesto contra mi mateixa.', '…Protesto contra mí misma.', '…I object to myself.'] },
            mine,
          ] as const })),
        ],
        answer: [
          { who: 'queralt', mood: 'shout', wait: 0.5, text: ['Protesto!', '¡Protesto!', 'Objection!'] },
          { who: 'queralt', mood: 'calm', wait: 0.3, text: ['S’accepta.', 'Se acepta.', 'Sustained.'] },
          { who: 'queralt', mood: 'nervous', wait: 1, text: ['…Un moment, qui ha dit «s’accepta»?', '…Un momento, ¿quién ha dicho «se acepta»?', '…Hang on, who said “sustained”?'] },
          mine,
        ] },
      { claim: ['A casa, tot és seu', 'En casa, todo es suyo', 'Everything at home is hers'], picture: ['queralt', 'queralt-cartera'],
        proofs: [{ thing: 'cushion', room: 'bedroom', from: 8.45, to: END }, { thing: 'teeth', room: 'bedroom', from: 8.75, to: END }, { thing: 'plait', room: 'bedroom', from: 9.05, to: END }, { thing: 'paquita', from: 0, to: END }, { thing: 'rope', from: 0, to: END }, { thing: 'queralt', room: 'bedroom', from: 6.5, to: 10.3 }, { thing: 'queralt:hand', room: 'bedroom', from: 6.5, to: 7.95 }, { thing: 'bag', room: 'bedroom', from: 7.9, to: 9.6 }],
        answer: [
          { who: 'queralt', mood: 'collapse', wait: 0.8, text: ['Això no és robar.', 'Eso no es robar.', 'That isn’t stealing.'] },
          { who: 'queralt', mood: 'proud', wait: 0.5, text: ['Hi ha un cordó.', 'Hay un cordón.', 'There’s a velvet rope.'] },
          free,
        ] },
      { claim: ['Entrar-hi és de franc', 'La entrada es gratis', 'Admission is free'], picture: ['no', 'queralt-entrada', 'oveella2'],
        proofs: [{ thing: 'pol', room: 'corridor', from: 8.4, to: 14 }, { thing: 'pol:hand', from: 12.9, to: 15.1 }, { thing: 'sheep', from: 8.9, to: END }, { thing: 'booth', from: 0, to: END }, { thing: 'queralt', room: 'corridor', from: 11, to: END }],
        answer: [
          { who: 'pol', mood: 'sweet', peek: 'pol', wait: 0.5, text: ['Jo només venia a veure la Paquita.', 'Yo solo venía a ver a Paquita.', 'I only came to visit Paquita.'] },
          { who: 'queralt', mood: 'whisper', wait: 0.6, text: ['Testimoni, no m’ajudi.', 'Testigo, no me ayude.', 'Witness, please stop helping.'] },
        ] },
    ],
    decoys: [
      { thing: 'you', from: 0, to: END, answer: [{ who: 'queralt', mood: 'smug', text: ['Set ulls, i roncant. Que consti en acta.', 'Siete ojos, y roncando. Que conste en acta.', 'Seven eyes, all snoring. Let the record show it.'] }] },
      { thing: 'pol', room: 'bedroom', from: 14.3, to: END, answer: [{ who: 'queralt', mood: 'proud', text: ['Un visitant satisfet. Tornarà.', 'Un visitante satisfecho. Volverá.', 'A satisfied visitor. He’ll be back.'] }] },
    ],
    so: [
      { who: 'queralt', mood: 'calm', text: ['Irrellevant.', 'Irrelevante.', 'Irrelevant.'] },
      { who: 'queralt', mood: 'think', text: ['La meva clienta no hi era. Jo tampoc.', 'Mi clienta no estaba. Yo tampoco.', 'My client wasn’t there. Neither was I.'] },
      { who: 'queralt', mood: 'smug', text: ['Pregunti-ho a la meva advocada. Avui no hi és.', 'Pregunte a mi abogada. Hoy no está.', 'Ask my lawyer. She’s out today.'] },
    ],
    right: 'coal',
    coal: [
      { who: 'queralt', mood: 'calm', text: ['L’accepto en nom de la meva clienta.', 'Lo acepto en nombre de mi clienta.', 'I accept it on my client’s behalf.'] },
      { who: 'queralt', mood: 'proud', wait: 0.7, text: ['Ella plora molt. Jo estic bé.', 'Ella llora mucho. Yo estoy bien.', 'She’s in floods of tears. I’m fine.'] },
    ],
    present: [
      { who: 'queralt', mood: 'shock', text: ['He guanyat?', '¿He ganado?', 'I won?'] },
      { who: 'queralt', mood: 'collapse', wait: 0.9, text: ['He guanyat contra mi!', '¡He ganado contra mí!', 'I won against me!'] },
    ],
    blind: [
      { who: 'queralt', mood: 'shout', text: ['Sense proves? Apel·lo!', '¿Sin pruebas? ¡Apelo!', 'No evidence? I appeal!'] },
      { who: 'queralt', mood: 'think', wait: 0.7, text: ['…Les proves les té la meva clienta.', '…Las pruebas las tiene mi clienta.', '…My client has the evidence.'] },
    ],
    reprimand: [
      { who: 'page', mood: 'calm', text: ['Ara es demana el regal a ella mateixa.', 'Ahora se pide el regalo a sí misma.', 'Now she’s claiming the present from herself.'] },
      { who: 'page', mood: 'sleepy', wait: 0.8, text: ['S’ha dit que no.', 'Se ha dicho que no.', 'She turned herself down.'] },
    ],
    ending: {
      coal: ['La Queralt ha exposat el carbó. Hi ha cua.', 'Queralt ha expuesto el carbón. Hay cola.', 'Queralt has put her coal on display. There’s a queue.'],
      present: ['La Queralt no pot obrir el regal: és una prova.', 'Queralt no puede abrir el regalo: es una prueba.', 'Queralt can’t open her present. It’s evidence.'],
    },
  }),
} satisfies CaseFile
