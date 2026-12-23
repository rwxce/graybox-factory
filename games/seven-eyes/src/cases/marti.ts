// "Martí", Martina's cousin. The cap does not cover the buns and the moustache cannot swim.
import type { CaseFile, Line, Mood, Num, Pose, Step } from '../types.ts'
import { dad, martina } from './cast.ts'
import { curve, thrown } from './joguines.ts'

const family: Line[] = [
  { who: 'marti', mood: 'shock', wait: 0.6, text: ['Ens assemblem molt.', 'Nos parecemos mucho.', 'We look very alike.'] },
  { who: 'marti', mood: 'smug', wait: 0.3, text: ['És per part de cara.', 'Es por parte de cara.', 'It’s on the face side of the family.'] },
  { who: 'marti', mood: 'proud', text: ['Aquest bigoti és de família.', 'Este bigote es de familia.', 'This moustache has been in the family for years.'] },
]
const swim: Line[] = [
  { who: 'marti', mood: 'shock', wait: 0.5, text: ['S’estava banyant.', 'Se estaba bañando.', 'It was having a swim.'] },
  { who: 'marti', mood: 'excuse', wait: 0.3, text: ['El fideu és el flotador.', 'El fideo es el flotador.', 'The noodle is its rubber ring.'] },
  { who: 'marti', mood: 'collapse', wait: 0.8, marks: null, text: ['…', '…', '…'] },
  { who: 'marti', mood: 'smug', wait: 0.7, marks: 'falsebrow', text: ['Ara és una cella.', 'Ahora es una ceja.', 'Now it’s an eyebrow.'] },
]
// What she does in front of the mirror, and the mirror a moment later, not at all convinced.
const try1: readonly (readonly [number, Pose])[] = [[0, 'stand'], [0.35, 'reach'], [1.05, 'hold'], [1.5, 'swear'], [2, 'shrug'], [2.5, 'point'], [3.05, 'swear']]
const late = <V,>(l: readonly (readonly [number, V])[], by: number): [number, V][] => l.map(([t, v]) => [t ? t + by : 0, v])
const walkX: Num = [[0, 8.6], [3.4, 8.6], [5.1, 15.4], [5.3, 0.4], [7, 5.4], [9.7, 5.4], [11, 0.3], [11.2, 15.8], [12, 13.2], [14.9, 13.2], [16, 16.8]]
const moods: Step<Mood> = [[0, 'think'], [0.9, 'smug'], [1.5, 'nervous'], [2, 'smug'], [2.5, 'shout'], [3.05, 'proud'], [5.3, 'proud'], [7.2, 'smile'], [7.55, 'shock'], [8.5, 'nervous'], [8.9, 'smug'], [9.35, 'proud'], [11.2, 'nervous'], [12.1, 'smile'], [12.35, 'eat'], [14.2, 'shock'], [14.6, 'smug'], [15, 'nervous']]

export default {
  id: 'marti', variants: 1,
  make: () => ({
    id: 'marti', title: ['Soc el Martí', 'Soy Martí', 'I’m Martí'], who: ['marti'], seconds: 16, order: 'expired',
    rooms: [
      { id: 'bedroom', set: 'bedroom', name: ['l’habitació', 'la habitación', 'the bedroom'], light: 'evening', wall: '#a2785a', clock: { from: 10, to: 12 } },
      { id: 'kitchen', set: 'kitchen', name: ['la cuina', 'la cocina', 'the kitchen'], light: 'evening', clock: { from: 10, to: 12 } },
      { id: 'pantry', set: 'pantry', name: ['el rebost', 'la despensa', 'the pantry'], light: 'evening', clock: { from: 10, to: 12 } },
    ],
    things: [
      { id: 'mirror', name: ['el mirall', 'el espejo', 'the mirror'], kind: 'prop', look: 'mar_mirall', room: 'bedroom', x: 4.6, z: 0.9 },
      { id: 'other', name: ['el mirall', 'el espejo', 'the mirror'], kind: 'puppet', look: 'martina', clothes: martina, room: 'bedroom', tap: false, x: 4.45, y: 0.42, z: 1.15, size: 0.86, flip: false,
        pose: [...late(try1, 0.12), [4, 'stand'], [5.6, 'reach'], [6.3, 'shrug'], [8, 'stand'], [14.8, 'reach'], [15.5, 'stand']], hat: [[0, null], [0.9, 'mar_gorra'], [15.3, null]], marks: [[0, null], [1.65, 'falsemo'], [6.1, null]],
        mood: [[0, 'think'], [1, 'think'], [1.7, 'nervous'], [2.3, 'think'], [2.7, 'shock'], [3.2, 'sulk'], [4, 'think'], [6.2, 'smug'], [8, 'sleepy'], [14.6, 'shock'], [15.4, 'think']] },
      { id: 'trunk', name: ['el bagul', 'el baúl', 'the trunk'], kind: 'prop', look: 'mar_bagul', room: 'bedroom', x: 12.2, z: 1.3 },
      { id: 'table', name: ['la taula', 'la mesa', 'the table'], kind: 'prop', look: 'table', room: 'kitchen', x: 8.8, z: 2, tap: false },
      { id: 'stool', name: ['el tamboret', 'el taburete', 'the stool'], kind: 'prop', look: 'stool', room: 'kitchen', x: 5.2, z: 2.3, size: 0.8, tap: false },
      { id: 'steam', name: ['el fum', 'el humo', 'the steam'], kind: 'prop', look: 'mar_fum', room: 'kitchen', x: curve(0, 16, (k) => 7.2 + Math.sin(k * 60) * 0.08, 96), y: 3.1, z: 2.2, tap: false },
      { id: 'soup', name: ['la sopa', 'la sopa', 'the soup'], kind: 'prop', look: 'mar_sopa', room: 'kitchen', x: 7.2, y: 2.05, z: 2.6, state: [[0, ''], [7.85, 'xof'], [8.1, '']], tap: false },
      { id: 'moustache', name: ['el bigoti', 'el bigote', 'the moustache'], kind: 'prop', look: 'mar_bigoti', room: [[0, null], [7.5, 'kitchen'], [9.35, null]], z: 3.3, x: [[7.5, 5.9], [7.85, 7.15], [9.1, 7.2], [9.35, 5.9]],
        y: [...thrown(7.5, 7.85, 4.1, 2.75, 0.5), ...curve(7.95, 9.05, (k) => 2.72 + Math.sin(k * 14) * 0.1), ...thrown(9.1, 9.35, 2.75, 4.1, 0.3)], rot: [[7.5, 0], [7.85, 200], [7.95, 360], ...curve(8, 9.05, (k) => 360 + Math.sin(k * 12) * 11), [9.35, 360]], state: [[0, ''], [7.95, 'flotador']], size: [[7.5, 0.7], [7.85, 1], [8, 1.15], [9.1, 1.15], [9.35, 0.7]] },
      { id: 'noodle', name: ['el fideu', 'el fideo', 'the noodle'], kind: 'prop', look: 'mar_fideu', tap: false, room: [[0, null], [9.35, 'kitchen'], [11, null], [11.2, 'pantry'], [12, null]], x: walkX.map(([t, x]) => [t, x - 0.4] as const), y: curve(9.35, 12, (k) => 2.62 + Math.sin(k * 40) * 0.04), z: 3.6, rot: curve(9.35, 12, (k) => Math.sin(k * 34) * 16) },
      { id: 'dad', name: ['el pare', 'el padre', 'Dad'], kind: 'puppet', look: 'dad', clothes: dad, room: 'kitchen', x: 12.2, y: 0.35, z: 2.6, flip: true, pose: 'sit', mood: [[0, 'calm'], [3, 'sleepy'], [5.4, 'calm'], [8.25, 'think'], [8.9, 'calm'], [12.3, 'think'], [13.6, 'shock'], [14.8, 'think']], rot: [[8.1, 0], [8.4, 3], [8.9, 3], [9.1, 0]] },
      { id: 'paper', name: ['el diari', 'el periódico', 'the newspaper'], kind: 'prop', look: 'mar_diari', tap: false, room: 'kitchen', x: 11, z: 3.4, size: 1.12, y: [[0, 3.2], [2.8, 3.2], [3.4, 2.7], [5.2, 2.7], [5.5, 3.2], [8.1, 3.2], [8.35, 1.7], [8.85, 1.7], [9.05, 3.2], [12, 3.2], [12.3, 1.6], [16, 1.6]], rot: [[8.1, 0], [8.35, 6], [9.05, 0], [12, 0], [12.3, 8]] },
      { id: 'jartable', name: ['la taula', 'la mesa', 'the table'], kind: 'prop', look: 'table', room: 'pantry', x: 9.6, z: 1.9, tap: false },
      { id: 'jar', name: ['el pot de galetes', 'el bote de galletas', 'the biscuit jar'], kind: 'prop', look: 'mar_pot', room: 'pantry', x: 10.9, y: 2.05, z: 2.5, state: [[0, 'ple'], [12.3, 'mig'], [12.9, 'poc'], [13.4, 'buit'], [14.75, 'marti']], rot: [[12.2, 0], ...curve(12.3, 13.4, (k) => Math.sin(k * 30) * 5), [13.45, 0], [13.6, -14], [13.8, 10], [14, 0]] },
      { id: 'mouse', name: ['el ratolí', 'el ratón', 'the mouse'], kind: 'prop', look: 'mar_ratoli', room: 'pantry', z: 2.7, y: [[0, 0], [1.2, 0], ...thrown(1.25, 1.75, 0, 2.05, 0.9), [14.95, 2.05], [15.05, 2.5], [15.25, 3.05], [16, 3.05]],
        x: [[0, 2.6], [1.2, 5.9], [1.75, 7.7], [2.2, 7.7], [2.9, 9], [4.1, 9], [5.2, 7.8], [16, 7.8]], flip: [[0, false], [4.1, true], [11, false]], state: [[0, ''], [3.8, 'galeta'], [11.05, '']],
        rot: [[1.2, 0], [1.4, -30], [1.75, 0], [2.9, 0], [3.1, -22], [3.6, -22], [3.8, 0], ...curve(5.4, 10.9, (k) => Math.max(0, Math.sin(k * 44)) * 7), [11, 0], [14.9, 0], [15.05, -8], [15.25, 180], [16, 180]] },
      { id: 'martina', name: ['en Martí', 'Martí', 'Martí'], kind: 'puppet', look: 'martina', clothes: martina, room: [[0, 'bedroom'], [5.2, null], [5.3, 'kitchen'], [11.1, null], [11.2, 'pantry']], z: 3, x: walkX,
        y: [[7, 0], [7.2, 0.6], [9.55, 0.6], [9.75, 0]], flip: [[0, true], [3.4, false], [9.7, true], [14.9, false]], mood: moods, marks: [[0, null], [1.55, 'falsemo'], [7.5, null], [9.35, 'falsemo'], [12, null]],
        hat: [[0, null], [0.8, 'mar_gorra'], [12.05, null]], hand: [[0, null], [1.05, 'mar_bigoti'], [1.55, null], [12.35, 'mar_galeta'], [13.5, null]],
        pose: [...try1, [3.4, 'stand'], [7.1, 'sit'], [7.4, 'sit'], [9.65, 'stand'], [11.2, 'tiptoe'], [12, 'reach'], [12.2, 'push'], [12.4, 'eat'], [12.75, 'push'], [12.95, 'eat'], [13.4, 'push'], [14.1, 'hold'], [14.5, 'push'], [14.95, 'tiptoe']],
        rot: [[2.4, 0], [2.55, 5], [3, 5], [3.1, 0], [7.2, 0], [7.4, -7], [7.7, -7], [7.9, 0], [13.4, 0], ...curve(13.45, 13.95, (k) => Math.sin(k * 25) * 6), [14, 0]] },
    ],
    opening: [
      { who: 'marti', mood: 'smug', marks: 'falsemo', text: ['Bona nit. Soc el Martí.', 'Buenas noches. Soy Martí.', 'Good evening. I’m Martí.'] },
      { who: 'marti', mood: 'calm', text: ['La Martina se n’ha anat a viure a Girona.', 'Martina se ha ido a vivir a Girona.', 'Martina has moved to Girona.'] },
      { who: 'marti', mood: 'swear', wait: 0.5, text: ['M’ha dit que ella no ha sigut.', 'Me ha dicho que ella no ha sido.', 'She told me it wasn’t her.'] },
    ],
    rungs: [
      { claim: ['Soc el Martí', 'Soy Martí', 'I’m Martí'], picture: ['marti', 'mar_gorra'],
        proofs: [{ thing: 'mirror', from: 0, to: 16 }, { thing: 'martina', room: 'bedroom', from: 0, to: 4.8 }, { thing: 'martina:hand', from: 1.05, to: 1.55 }, { thing: 'martina:hat', room: 'bedroom', from: 0.8, to: 4.8 }, { thing: 'trunk', from: 0, to: 16, answer: [{ who: 'marti', mood: 'excuse', wait: 0.4, text: ['Això és el meu equipatge. Hi porto una corona.', 'Eso es mi equipaje. Llevo una corona.', 'That’s my luggage. I travel with a crown.'] }, ...family.slice(2)] },
          // No cap and no moustache any more, at the biscuits.
          { thing: 'martina', room: 'pantry', from: 12.05, to: 15.6, answer: [{ who: 'marti', mood: 'shock', wait: 0.6, text: ['Aquesta és la Martina.', 'Esa es Martina.', 'That’s Martina.'] }, { who: 'marti', mood: 'smug', wait: 0.4, text: ['Es nota perquè no té bigoti.', 'Se nota porque no tiene bigote.', 'You can tell. No moustache.'] }, ...family.slice(2)] }],
        answer: family },
      { claim: ['Aquest bigoti és de família', 'Este bigote es de familia', 'This moustache runs in the family'], picture: ['marti', 'mar_bigoti'],
        proofs: [{ thing: 'moustache', from: 7.5, to: 9.35 }, { thing: 'martina', room: 'kitchen', from: 7.5, to: 9.35 }, { thing: 'martina:hat', room: 'kitchen', from: 7.5, to: 9.35 }, { thing: 'martina:hand', from: 1.05, to: 1.55 }], answer: swim },
      { claim: ['La Martina no ha sigut', 'Martina no ha sido', 'It wasn’t Martina'], picture: ['no', 'martina', 'mar_pot:buit'],
        proofs: [{ thing: 'jar', from: 12.3, to: 16 }, { thing: 'martina', room: 'pantry', from: 12.05, to: 15.6 }, { thing: 'martina:hand', from: 12.35, to: 13.5 }],
        answer: [
          { who: 'marti', mood: 'shout', wait: 0.7, text: ['Aquesta sí que és la Martina!', '¡Esa sí que es Martina!', 'Now that one IS Martina!'] },
          { who: 'marti', mood: 'shout', text: ['Detingui-la!', '¡Deténgala!', 'Arrest her!'] },
          { who: 'marti', mood: 'collapse', wait: 1.1, text: ['…No, esperi.', '…No, espere.', '…No, wait.'] },
        ] },
    ],
    decoys: [
      { thing: 'martina', room: 'kitchen', from: 5.3, to: 11, answer: [{ who: 'marti', mood: 'proud', text: ['Aquest sí que soc jo. Guapo, oi?', 'Ese sí que soy yo. Guapo, ¿eh?', 'That one really is me. Handsome, right?'] }] },
      { thing: 'martina:hat', room: 'kitchen', from: 5.3, to: 11, answer: [{ who: 'marti', mood: 'smug', text: ['Els bonys són de pensar.', 'Los bultos son de pensar.', 'The bumps are from thinking.'] }] },
      { thing: 'dad', from: 0, to: 16, answer: [{ who: 'marti', mood: 'smug', text: ['El pare no ha notat res.', 'Papá no ha notado nada.', 'Dad didn’t notice a thing.'] }, { who: 'marti', mood: 'nervous', wait: 0.7, text: ['…El tiet. He dit el tiet.', '…El tío. He dicho el tío.', '…Uncle. I said Uncle.'] }] },
      { thing: 'jar', from: 0, to: 11.8, answer: [{ who: 'marti', mood: 'proud', text: ['Ho veu? Ple.', '¿Lo ve? Lleno.', 'See? Full.'] }, { who: 'marti', mood: 'nervous', wait: 0.7, text: ['…Quina hora era?', '…¿Qué hora era?', '…What time was that?'] }] },
      { thing: 'mouse', from: 0, to: 16, answer: [{ who: 'marti', mood: 'sulk', text: ['Aquest també porta bigoti, i ningú no li diu res.', 'Ese también lleva bigote, y nadie le dice nada.', 'He’s got a moustache too, and nobody asks him anything.'] }] },
    ],
    so: [
      { who: 'marti', mood: 'smug', text: ['A Girona ho fem així.', 'En Girona lo hacemos así.', 'That’s how we do it in Girona.'] },
      { who: 'marti', mood: 'calm', text: ['Això ho ha de preguntar a la Martina. Que no hi és.', 'Eso pregúnteselo a Martina. Que no está.', 'You’d have to ask Martina. Who isn’t here.'] },
      { who: 'marti', mood: 'think', text: ['No ho veig. Em tapa el bigoti.', 'No lo veo. Me tapa el bigote.', 'Can’t see it. Moustache in the way.'] },
    ],
    right: 'coal',
    coal: [{ who: 'marti', mood: 'proud', wait: 0.5, text: ['Li ho faré arribar a Girona.', 'Se lo haré llegar a Girona.', 'I’ll see that it reaches her in Girona.'] }, { who: 'marti', mood: 'whisper', wait: 0.9, text: ['…De quin gust és, avui?', '…¿De qué sabor es hoy?', '…What flavour is it today?'] }],
    present: [{ who: 'marti', mood: 'proud', text: ['Digui-li a la Martina que ha guanyat.', 'Dígale a Martina que ha ganado.', 'Tell Martina she won.'] }, { who: 'marti', mood: 'smile', wait: 0.7, text: ['Ja li dic jo. Ha guanyat.', 'Ya se lo digo yo. Ha ganado.', 'Never mind, I’ve told her. She won.'] }],
    blind: [{ who: 'marti', mood: 'smug', text: ['Carbó? Si acabo d’arribar!', '¿Carbón? ¡Si acabo de llegar!', 'Coal? I only just got here!'] }, { who: 'marti', mood: 'excuse', wait: 0.3, text: ['És pel bigoti, oi?', 'Es por el bigote, ¿verdad?', 'It’s the moustache, isn’t it?'] }],
    reprimand: [{ who: 'page', mood: 'calm', wait: 0.4, text: ['Heu fet un regal a un bigoti.', 'Le habéis hecho un regalo a un bigote.', 'You gave a present to a moustache.'] }],
    ending: { coal: ['El carbó ha arribat a Girona. L’ha obert la Martina.', 'El carbón ha llegado a Girona. Lo ha abierto Martina.', 'The coal reached Girona. Martina opened it.'], present: ['En Martí ha obert el regal. El bigoti s’ha quedat el llaç.', 'Martí ha abierto el regalo. El bigote se ha quedado el lazo.', 'Martí opened the present. The moustache kept the ribbon.'] },
  }),
} satisfies CaseFile
