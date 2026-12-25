// The confession is the lie. The boy is asleep, and the teeth belong to somebody.
import type { CaseFile, Clothes, Line } from '../types.ts'
import { pol, queralt, remei, remeiDay } from './cast.ts'
const DAWN = 10.4 // fixed: a second of the little film
const night: Clothes = { top: '#7f9ab0', bottom: '#7f9ab0', kind: 'pyjamas', pattern: 'stripes', shoes: '#e8ae88' }
const hits = [4.9, 5.5, 6.1]
const love: readonly Line[] = [
  { who: 'pol', mood: 'collapse', wait: 0.9, text: ['L’àvia fa vuitanta anys que es porta bé.', 'La abuela lleva ochenta años portándose bien.', 'Granny has been good for eighty years.'] },
  { who: 'pol', mood: 'sweet', wait: 0.4, text: ['No volia que ho perdés tot per un torró.', 'No quería que lo perdiera todo por un turrón.', 'I didn’t want her to lose it all over nougat.'] },
  { who: 'queralt', mood: 'weep', wait: 1.2, text: ['…', '…', '…'] },
]
export default {
  id: 'advocada', variants: 1,
  make: () => ({
    id: 'advocada', title: ['L’advocada', 'La abogada', 'The lawyer'], who: ['pol', 'queralt'], seconds: 16, order: 'protect',
    rooms: [
      { id: 'bedroom', set: 'bedroom', name: ['el dormitori', 'el dormitorio', 'the bedroom'], light: [[0, 'dim'], [DAWN, 'day']] },
      { id: 'pantry', set: 'pantry', name: ['el rebost', 'la despensa', 'the pantry'], light: [[0, 'night'], [DAWN, 'day']] },
      { id: 'corridor', set: 'corridor', name: ['el passadís', 'el pasillo', 'the corridor'], light: [[0, 'dim'], [DAWN, 'day']] },
    ],
    things: [
      // ---- The bedroom
      { id: 'llit', name: ['el llit', 'la cama', 'the bed'], kind: 'prop', look: 'llit', room: 'bedroom', x: 7.6, z: 1.8, tap: false },
      { id: 'polnit', name: ['en Pol, dormint', 'Pol, durmiendo', 'Pol, asleep'], kind: 'puppet', look: 'pol', clothes: night, room: [[0, 'bedroom'], [DAWN, null]], x: 6.3, y: [[0, 4.15], [1.6, 4.3], [3.2, 4.15], [4.8, 4.3], [6.4, 4.15], [8, 4.3], [9.6, 4.15]], z: 2.2, pose: 'lie', mood: 'sleepy' },
      { id: 'manta', name: ['la manta', 'la manta', 'the blanket'], kind: 'prop', look: 'manta', room: 'bedroom', state: [[0, ''], [DAWN, 'buit']], x: 6.5, y: [[0, 1.5], [1.6, 1.62], [3.2, 1.5], [4.8, 1.62], [6.4, 1.5], [8, 1.62], [9.6, 1.5]], z: 2.6, tap: false },
      { id: 'cama', name: ['la cama d’en Pol, que dorm', 'la pierna de Pol, que duerme', 'Pol’s leg, asleep'], kind: 'prop', look: 'cama-penjada', room: [[0, 'bedroom'], [DAWN, null]], x: 5.4, y: 0.35, z: 2.9, rot: [[0, -8], [1.5, 9], [3, -8], [4.5, 9], [5.2, 0], [5.35, 22], [5.5, -12], [5.65, 22], [5.8, -12], [6, 0], [7.5, 9], [9, -8]] },
      { id: 'bombolla', name: ['la bombolla', 'la burbuja', 'the bubble'], kind: 'prop', look: 'bombolla', room: [[0, 'bedroom'], [DAWN, null]], x: 10.5, y: 3.3, z: 2.9, size: [[0, 0.3], [1.4, 1.1], [2.8, 0.3], [4.2, 1.25], [5.6, 0.3], [7, 1.35], [8.4, 0.3], [9.8, 1.5], [10.3, 1.7]], tap: false },
      { id: 'osset', name: ['l’osset', 'el osito', 'the teddy bear'], kind: 'prop', look: 'osset', room: 'bedroom', x: [[0, 13.2], [DAWN, 13.2], [DAWN + 0.01, 7.4]], y: [[0, 0], [DAWN, 0], [DAWN + 0.01, 3.1]], z: 2.9, rot: [[12.4, 0], [12.5, -9], [12.7, 5], [12.9, 0], [14.2, 0], [14.3, -9], [14.5, 5], [14.7, 0]] },
      { id: 'queralt', name: ['la Queralt', 'Queralt', 'Queralt'], kind: 'puppet', look: 'queralt', clothes: queralt, room: [[0, null], [DAWN + 0.2, 'bedroom']], x: [[10.6, 0.4], [11.8, 3.2]], z: 3.2, pose: [[10.6, 'stand'], [12.3, 'point'], [13.2, 'swear'], [14.1, 'point'], [15, 'stand']], mood: [[10.6, 'calm'], [12.2, 'shout'], [13.2, 'think'], [14.1, 'shout'], [15, 'proud']], hand: [[10.6, 'carmanyola'], [12.2, null]], flip: false },
      { id: 'carmanyola', name: ['la carmanyola', 'la fiambrera', 'the lunch box'], kind: 'prop', look: 'carmanyola', room: [[0, null], [12.2, 'bedroom']], x: 4.6, y: 0, z: 3.4, tap: false },
      // ---- The pantry
      { id: 'taula', name: ['la taula', 'la mesa', 'the table'], kind: 'prop', look: 'taula-rebost', room: 'pantry', x: 9, z: 1.9, tap: false },
      { id: 'torro', name: ['el torró dur', 'el turrón duro', 'the hard nougat'], kind: 'prop', look: 'torro', room: [[0, 'pantry'], [8.5, null]], x: [[0, 8.6], [6.6, 8.6], [6.9, 7.5], [7.2, 7.5], [7.4, 7.1], [7.6, 7.5], [7.8, 7], [8, 7.4], [8.25, 6.7], [8.45, 6.8]], z: [[6.6, 2.6], [6.8, 3.6]],
        y: [[0, 2.45], [5, 2.45], [5.08, 2.8], [5.2, 2.45], [5.6, 2.45], [5.68, 2.85], [5.8, 2.45], [6.2, 2.45], [6.28, 2.95], [6.4, 2.45], [6.6, 2.45], [6.9, 4.2], [8.5, 4.2]], rot: [[6.6, 0], [6.9, -4], [7.2, 2], [7.4, -9], [7.6, 3], [7.8, -11], [8, 3], [8.25, -14], [8.45, -12]] },
      { id: 'dentadura', name: ['les dents al torró', 'los dientes en el turrón', 'the teeth in the nougat'], kind: 'prop', look: 'dentadura', room: [[0, null], [8.5, 'pantry']], x: [[8.5, 7], [9, 8.8]], z: [[8.5, 3.6], [9, 2.7]], y: [[8.5, 4.2], [8.7, 5.2], [9, 2.45], [9.1, 2.85], [9.25, 2.45]], rot: [[8.5, -12], [8.8, 190], [9, 350], [9.1, 368], [9.25, 360]],
        state: [[8.5, ''], ...Array.from({ length: 6 }, (_, i) => [11.6 + i * 0.22, i % 2 ? '' : 'obre'] as const), ...Array.from({ length: 6 }, (_, i) => [13.9 + i * 0.22, i % 2 ? '' : 'obre'] as const)], glow: [[8.5, 0.35], [DAWN, 0]], glowColour: '#a9c4f0' },
      { id: 'cop', name: ['el cop', 'el golpe', 'the blow'], kind: 'prop', look: 'cop', room: [[0, null], ...hits.flatMap((h) => [[h + 0.1, 'pantry'], [h + 0.32, null]] as const)], x: 8, y: 2.9, z: 3.4, size: [[5, 0.9], [6.1, 0.9], [6.2, 1.4]], tap: false },
      { id: 'remei', name: ['l’àvia Remei', 'la abuela Remei', 'Granny Remei'], kind: 'puppet', look: 'remei', clothes: { ...remei, top: '#a79cae', bottom: '#a79cae' }, z: 3, room: [[0, 'corridor'], [2.5, null], [2.9, 'pantry'], [10.3, null]],
        x: [[0, 6.6], [2.5, 15.4], [2.9, 0.6], [4.4, 5.6], [6.7, 5.6], [7, 6], [8.5, 5.8], [8.75, 4.3], [9.3, 4.3], [10.3, 0.4]],
        pose: [[0, 'tiptoe'], [4.3, 'reach'], ...hits.flatMap((h) => [[h, 'push'], [h + 0.3, 'reach']] as const), [6.65, 'pull'], [8.5, 'shrug'], [9.1, 'stand']],
        mood: [[0, 'nervous'], [4.3, 'smug'], [6.4, 'think'], [6.9, 'eat'], [7.35, 'shout'], [7.6, 'nervous'], [7.8, 'shout'], [8.5, 'shock'], [9.1, 'sulk']], flip: [[0, false], [9.3, true]],
        hat: 'frontal', hand: [[0, 'corro'], [6.6, null]], glow: [[0, 0.35], [2.9, 0.55]], glowColour: '#ffe6b8' },
      // ---- The corridor
      { id: 'ratoli', name: ['el ratolí', 'el ratón', 'the mouse'], kind: 'prop', look: 'ratoli', room: [[0, null], [2, 'corridor']], state: [[0, ''], [8.2, 'rendit']], x: [[2, -1.5], [3.2, 1.4], [3.5, 1.4], [4.5, 2.4], [4.9, 2.4], [5.9, 3.2], [6.4, 3.2], [7.4, 3.8], [16, 3.8]], z: 3.8, rot: [[2.2, 0], [2.6, -4], [3.2, 0], [3.5, 0], [4, -4], [4.5, 0], [4.9, 0], [5.4, -4], [5.9, 0], [6.4, 0], [6.9, -4], [7.4, 0]], size: 1.35 },
      { id: 'remeidia', name: ['l’àvia Remei', 'la abuela Remei', 'Granny Remei'], kind: 'puppet', look: 'remei', clothes: remeiDay, room: [[0, null], [DAWN, 'corridor']], x: [[DAWN, 1.6], [11.6, 6.6]], z: 2.7, pose: [[DAWN, 'tiptoe'], [11.6, 'whisper'], [14.6, 'stand']], mood: [[DAWN, 'nervous'], [11.6, 'whisper'], [14.6, 'sweet']], flip: false },
      { id: 'poldia', name: ['en Pol', 'Pol', 'Pol'], kind: 'puppet', look: 'pol', clothes: pol, room: [[0, null], [DAWN, 'corridor']], x: 9.6, z: 3.1, flip: true, pose: [[DAWN, 'stand'], [13.8, 'swear']], mood: [[DAWN, 'sleepy'], [11.7, 'calm'], [12.6, 'shock'], [13.8, 'proud']] },
    ],
    opening: [
      { who: 'queralt', mood: 'proud', text: ['El meu client és innocent.', 'Mi cliente es inocente.', 'My client is innocent.'] },
      { who: 'queralt', mood: 'smug', wait: 0.4, text: ['I si no ho fos, també.', 'Y si no lo fuera, también.', 'And if he weren’t, he still would be.'] },
      { who: 'pol', mood: 'swear', text: ['He sigut jo.', 'He sido yo.', 'It was me.'] },
      { who: 'queralt', mood: 'shout', text: ['Protesto!', '¡Protesto!', 'Objection!'] },
      { who: 'pol', mood: 'proud', text: ['M’he menjat el torró dur tot sol. Amb les dents.', 'Me he comido el turrón duro yo solo. Con los dientes.', 'I ate the hard nougat all by myself. With my teeth.'] },
    ],
    rungs: [
      { claim: ['M’he menjat el torró dur tot sol', 'Me he comido el turrón duro yo solo', 'I ate the hard nougat by myself'], picture: ['pol', 'torro'],
        proofs: [{ thing: 'polnit', from: 0, to: DAWN }, { thing: 'cama', from: 0, to: DAWN }],
        answer: [
          { who: 'queralt', mood: 'think', wait: 0.8, text: ['El meu client és somnàmbul.', 'Mi cliente es sonámbulo.', 'My client sleepwalks.'] },
          { who: 'pol', mood: 'swear', text: ['Sí. I a més a més dormo.', 'Sí. Y además duermo.', 'Yes. And I sleep as well.'] },
        ] },
      { claim: ['Se’l va menjar somnàmbul, amb les dents', 'Se lo comió sonámbulo, con los dientes', 'He ate it sleepwalking, with his teeth'], picture: ['pol', 'bombolla', 'torro'], by: 'queralt',
        proofs: [{ thing: 'dentadura', from: 8.5, to: 16 }],
        answer: [
          { who: 'pol', mood: 'nervous', wait: 0.9, text: ['Són meves.', 'Son míos.', 'Those are mine.'] },
          { who: 'pol', mood: 'swear', wait: 0.5, text: ['Són les de quan sigui gran.', 'Son los de cuando sea mayor.', 'They’re for when I grow up.'] },
          { who: 'queralt', mood: 'whisper', wait: 0.6, text: ['Pol, calla, que anàvem bé.', 'Pol, calla, que íbamos bien.', 'Pol, hush, we were winning.'] },
        ] },
      { claim: ['Són meves, de quan sigui gran', 'Son míos, de cuando sea mayor', 'They’re mine, for when I grow up'], picture: ['pol', 'dentadura'], by: 'pol',
        proofs: [{ thing: 'remei', from: 0, to: 10.3 }, { thing: 'remei:hand', from: 0, to: 6.6 }, { thing: 'remei:hat', from: 0, to: 10.3 }, { thing: 'remeidia', from: DAWN, to: 16 }, { thing: 'poldia', from: DAWN, to: 16 }],
        answer: love },
    ],
    decoys: [
      { thing: 'ratoli', from: 0, to: 16, answer: [{ who: 'queralt', mood: 'smug', text: ['El ratolí ja té advocat.', 'El ratón ya tiene abogado.', 'The mouse has his own lawyer.'] }] },
      { thing: 'queralt', from: DAWN, to: 16, answer: [{ who: 'queralt', mood: 'proud', text: ['Assajava. L’osset em dona la raó.', 'Ensayaba. El osito me da la razón.', 'I was rehearsing. The bear agrees with me.'] }] },
      { thing: 'osset', from: 0, to: 16, answer: [{ who: 'queralt', mood: 'shout', text: ['No parli amb el jutge!', '¡No hable con el juez!', 'Don’t talk to the judge!'] }] },
      { thing: 'torro', from: 0, to: 4.8, answer: [{ who: 'pol', mood: 'think', wait: 0.4, text: ['Aquest és el d’abans de menjar-me’l.', 'Ese es el de antes de comérmelo.', 'That’s from before I ate it.'] }] },
    ],
    so: [{ who: 'queralt', mood: 'smug', text: ['No consta en acta.', 'No consta en acta.', 'Not on the record.'] }, { who: 'queralt', mood: 'shout', text: ['Protesto! No sé per què, però protesto!', '¡Protesto! ¡No sé por qué, pero protesto!', 'Objection! I don’t know why, but objection!'] }, { who: 'pol', mood: 'swear', text: ['Això també ho he fet jo.', 'Eso también lo he hecho yo.', 'I did that too.'] }],
    right: 'present',
    present: [
      { who: 'remei', mood: 'smug', wait: 0.6, text: ['I per a mi, què?', '¿Y para mí, qué?', 'And what about me?'] },
      { who: 'remei', mood: 'shock', wait: 0.7, marks: 'soot', text: ['…', '…', '…'] },
      { who: 'page', mood: 'calm', wait: 0.5, text: ['Del tou, senyora Remei. Per les dents.', 'Del blando, señora Remei. Por los dientes.', 'The soft kind, Mrs Remei. For your teeth.'] },
    ],
    coal: [{ who: 'pol', mood: 'sweet', wait: 0.7, text: ['Està bé. Però que no ho sàpiga l’àvia.', 'Está bien. Pero que no se entere la abuela.', 'That’s fine. Just don’t tell Granny.'] }],
    blind: [{ who: 'pol', mood: 'shock', text: ['Un regal? Però si he confessat!', '¿Un regalo? ¡Pero si he confesado!', 'A present? But I confessed!'] }, { who: 'queralt', mood: 'proud', text: ['Això ho he fet jo sola.', 'Eso ha sido cosa mía.', 'That was all my doing.'] }],
    reprimand: [{ who: 'page', mood: 'calm', wait: 0.6, text: ['…', '…', '…'] }, { who: 'page', mood: 'sulk', wait: 1.6, text: ['Ses Majestats han hagut de seure.', 'Sus Majestades han tenido que sentarse.', 'Their Majesties had to sit down.'] }],
    ending: { present: ['En Pol ha compartit el regal amb l’àvia. Ella hi posa les dents.', 'Pol ha compartido el regalo con la abuela. Ella pone los dientes.', 'Pol shared his present with Granny. She brought the teeth.'], coal: ['En Pol ha partit el carbó amb l’àvia. Amb el corró.', 'Pol ha partido el carbón con la abuela. Con el rodillo.', 'Pol split the coal with Granny. With the rolling pin.'] },
  }),
} satisfies CaseFile
