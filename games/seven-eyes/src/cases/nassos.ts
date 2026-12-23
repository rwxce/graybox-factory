// Nil, four, saw the man with as many noses as days left in the year. On the 31st of December that is one.
import type { Case, CaseFile, Line, Thing } from '../types.ts'
import { dad, jan, mum, nassos, nil } from './cast.ts'
import { curve, hops, thrown } from './joguines.ts'

/** Down and up again, over and over: somebody important is going by. */
const bows = (from: number, to: number, each: number, deg: number) => curve(from, to, (k) => { const q = (((to - from) * k) / each) % 1; return deg * Math.max(0, Math.sin(q * Math.PI * 2 - 0.5)) }, Math.round((to - from) * 14))
/** What hangs from a neck while the man walks. */
const swing = (from: number, to: number) => curve(from, to, (k) => Math.sin((from + (to - from) * k) * 9) * 5)
const opening: Line[] = [
  { who: 'nil', mood: 'swear', text: ['He vist l’home que té tants nassos com dies li queden a l’any.', 'He visto al hombre que tiene tantas narices como días le quedan al año.', 'I saw the man who has one nose for every day left this year.'] },
  { who: 'nil', mood: 'sulk', wait: 0.5, text: ['El meu germà diu que soc un mentider.', 'Mi hermano dice que soy un mentiroso.', 'My brother says I’m a liar.'] },
]
const one: Line[] = [{ who: 'nil', mood: 'think', wait: 0.4, text: ['N’hi ha un.', 'Hay una.', 'There’s one.'] }, { who: 'nil', mood: 'smug', text: ['Quants en volia?', '¿Cuántas quería?', 'How many did you want?'] }]
const brother: Line[] = [{ who: 'nil', mood: 'sulk', text: ['El meu germà també té un nas.', 'Mi hermano también tiene una nariz.', 'My brother has a nose too.'] }, { who: 'nil', mood: 'think', wait: 0.3, text: ['El fica pertot.', 'La mete en todas partes.', 'He sticks it in everything.'] }]
const counting: Line[] = [{ who: 'nil', mood: 'proud', text: ['Aquell soc jo. Estic comptant.', 'Ese soy yo. Estoy contando.', 'That’s me. I’m counting.'] }, { who: 'nil', mood: 'think', wait: 0.6, text: ['Vaig per l’u.', 'Voy por el uno.', 'I’m up to one.'] }]
const telling: Line[] = [{ who: 'nil', mood: 'smile', text: ['Aquí l’hi explico al meu germà.', 'Ahí se lo explico a mi hermano.', 'That’s me explaining it to my brother.'] }, { who: 'nil', mood: 'sulk', wait: 0.3, text: ['Amb les mans. Que és gran i li costa.', 'Con las manos. Que es mayor y le cuesta.', 'With my hands. He’s older, so it takes him longer.'] }]
const so: Line[] = [
  { who: 'nil', mood: 'think', text: ['Això no té nas.', 'Eso no tiene nariz.', 'That hasn’t got a nose.'] },
  { who: 'nil', mood: 'sweet', text: ['Vostè en té set, d’ulls. I nassos?', 'Usted tiene siete ojos. ¿Y narices?', 'You’ve got seven eyes. How many noses?'] },
  { who: 'nil', mood: 'smile', text: ['Això ho sap tothom. Fins i tot el meu germà.', 'Eso lo sabe todo el mundo. Hasta mi hermano.', 'Everyone knows that. Even my brother.'] },
]
const claim = { claim: ['He vist l’home dels nassos', 'He visto al hombre de las narices', 'I saw the man with the noses'], picture: ['nil', 'nassos'] } as const

/** Home: his brother has a finger where it should not be, then laughs until he falls off. */
const home = (enters: number, laughs: number, past: number, kind: 'pas' | 'ven'): Thing[] => [
  { id: 'window', name: ['la finestra', 'la ventana', 'the window'], kind: 'prop', look: 'nas_finestra', room: 'house', x: 4.35, y: 3.5, z: 0.5, state: [[0, ''], [past, `${kind}1`], [past + 0.45, `${kind}2`], [past + 0.8, `${kind}1`], [past + 1.1, `${kind}2`], [past + 1.75, '']] },
  { id: 'sofa', name: ['el sofà', 'el sofá', 'the sofa'], kind: 'prop', look: 'sofa', room: 'house', x: 11.4, z: 1.3, tap: false },
  { id: 'jan', name: ['el germà', 'el hermano', 'his brother'], kind: 'puppet', look: 'jan', clothes: jan, room: 'house', x: [[0, 11.4], [laughs + 1.5, 11.4], [laughs + 1.8, 9.4], [16, 9.4]], z: [[0, 2.7], [laughs + 1.5, 2.7], [laughs + 1.8, 3.6]],
    y: [[0, 0], [enters, 0], [enters + 0.3, 0.75], [laughs, 0.75], ...hops(laughs, laughs + 1.5, 0.25, 0.16, 0.75), [laughs + 1.62, 1.5], [laughs + 1.8, 2.25], ...hops(laughs + 1.85, past + 1.7, 0.3, 0.14, 2.25), [16, 2.25]],
    rot: [[laughs + 1.5, 0], [laughs + 1.62, 12], [laughs + 1.8, 0], ...curve(laughs + 1.8, past + 1.7, (k) => Math.sin(k * 40) * 4), [past + 1.9, 0]], flip: true,
    pose: [[0, 'swear'], [2.2, 'eat'], [2.9, 'swear'], [5, 'eat'], [5.7, 'swear'], [enters - 0.15, 'hide'], [enters + 0.15, 'sit'], [laughs + 1.55, 'lie']], mood: [[0, 'think'], [2.9, 'proud'], [4, 'think'], [5.7, 'proud'], [enters - 0.2, 'shock'], [enters + 0.3, 'smug'], [laughs, 'eat'], [past + 1.85, 'shock']] },
]

function truth(): Case {
  return {
    id: 'nassos', title: ['L’home dels nassos', 'El hombre de las narices', 'The man with the noses'], who: ['nil'], seconds: 16,
    rooms: [
      { id: 'square', set: 'street', name: ['la plaça', 'la plaza', 'the square'], light: 'evening', clock: { from: 1090, to: 1100 } },
      { id: 'house', set: 'living', name: ['a casa d’en Nil', 'la casa de Nil', 'Nil’s house'], light: 'evening', wall: '#7f8aa0', clock: { from: 1090, to: 1100 } },
    ],
    things: [
      { id: 'poster', name: ['el cartell', 'el cartel', 'the poster'], kind: 'prop', look: 'nas_cartell', room: 'square', x: 5.9, y: 4.6, z: 0.5, size: 0.92 },
      { id: 'dad', name: ['un senyor que passava', 'un señor que pasaba', 'a passer-by'], kind: 'puppet', look: 'dad', clothes: { ...dad, kind: 'coat', pattern: 'plain' }, room: 'square', z: 2.4, x: [[0, 0.6], [1.6, 5.4], [12.6, 5.4], [13.6, 7], [16, 7]], flip: false,
        pose: [[0, 'stand'], [1.9, 'whisper'], [4.6, 'stand'], [5.1, 'hide'], [7.2, 'whisper'], [12.4, 'stand'], [13.8, 'whisper'], [14.6, 'swear']], rot: [[1.9, 0], ...bows(1.9, 4.5, 1.3, -26), [4.6, 0], [5.1, 0], [5.25, 14], [5.9, 0], ...bows(7.2, 12.3, 1.25, -26), [12.4, 0], [13.8, 0], [14.35, -30], [14.5, 14], [14.9, 0]], hat: [[0, 'nas_gorra'], [1.9, null], [4.6, 'nas_gorra'], [7.2, null], [12.4, 'nas_gorra']], hand: [[0, null], [1.9, 'nas_gorra'], [4.6, null], [7.2, 'nas_gorra'], [12.4, null]], mood: [[0, 'calm'], [1.5, 'shock'], [1.9, 'proud'], [4.4, 'nervous'], [5.1, 'shock'], [7.2, 'proud'], [12.4, 'smile'], [14.4, 'shock']] },
      { id: 'mum', name: ['una senyora que passava', 'una señora que pasaba', 'a lady passing by'], kind: 'puppet', look: 'mum', clothes: { ...mum, kind: 'coat', pattern: 'plain' }, room: 'square', z: 2.5, x: [[0, 13.4], [12.6, 13.4], [13.8, 10], [16, 10]], flip: true,
        pose: [[0, 'stand'], [1.2, 'whisper'], [4.6, 'stand'], [5.1, 'hide'], [7.2, 'whisper'], [12.4, 'stand'], [13.8, 'whisper'], [14.6, 'swear']], rot: [[1.2, 0], ...bows(1.2, 4.5, 1.1, 24), [4.6, 0], ...bows(7.4, 12.3, 1.05, 24), [12.4, 0], [13.8, 0], [14.35, 30], [14.5, -14], [14.9, 0]], mood: [[0, 'smile'], [0.8, 'shock'], [1.2, 'proud'], [4.4, 'nervous'], [5.1, 'shock'], [7.2, 'proud'], [12.4, 'smile'], [14.4, 'shock']] },
      { id: 'nassos', name: ['el senyor del barret', 'el señor del sombrero', 'the man in the hat'], kind: 'puppet', look: 'nassos', clothes: nassos, room: [[0, 'square'], [12.9, null]], z: 3, x: [[0, 14.6], [2.2, 9.5], [10, 9.5], [12.9, -1.2]],
        hat: [[0, 'nas_con_cap'], [5.1, null]], flip: [[0, true], [2.9, false], [3.6, true], [8.2, false], [9, true]],
        pose: [[0, 'stand'], [2.2, 'reach'], [2.8, 'stand'], [3, 'reach'], [3.6, 'stand'], [4.3, 'swear'], [5.1, 'push'], [5.45, 'swear'], [6.5, 'hold'], [7.4, 'reach'], [8, 'stand'], [8.3, 'reach'], [9, 'reach'], [10, 'stand']],
        rot: [[4.2, 0], [4.55, -7], [4.7, -5], [5.02, -14], [5.12, 20], [5.4, 20], [5.9, 0]], y: [[5.05, 0], [5.15, 0.5], [5.3, 0]], mood: [[0, 'proud'], [2.2, 'smile'], [4.2, 'nervous'], [4.6, 'eat'], [5.08, 'shout'], [5.45, 'shock'], [7, 'sweet'], [7.4, 'proud']] },
      { id: 'cal', name: ['el calendari', 'el calendario', 'the calendar'], kind: 'prop', look: 'nas_cal', room: [[0, 'square'], [12.9, null]], z: 3.35, size: 1.28, state: [[0, '1'], [5.1, 'solt'], [6.9, '1']],
        x: [[0, 14.6], [2.2, 9.5], [4.2, 9.5], [4.55, 9.9], [4.7, 9.8], [5.02, 10.3], [5.12, 8.2], [5.4, 8.2], [5.9, 9.5], [10, 9.5], [12.9, -1.2]], y: [[0, 1.45], [5.02, 1.45], [5.12, 1.9], [5.4, 1.3], [5.9, 1.45]],
        rot: [...swing(0, 2.2), [2.3, 0], [4.2, 0], [5.02, 10], [5.14, -34], [5.4, -16], ...curve(5.6, 7.2, (k) => Math.sin(k * 22) * 11 * (1 - k)), [7.3, 0], ...swing(10, 12.9)] },
      { id: 'achoo', name: ['l’esternut', 'el estornudo', 'the sneeze'], kind: 'prop', look: 'nas_atxim', tap: false, room: [[0, null], [5.1, 'square'], [5.7, null]], x: [[5.1, 7.7], [5.25, 6.9], [5.7, 6.3]], y: [[5.1, 4], [5.7, 4.6]], z: 3.6, size: [[5.1, 0.25], [5.22, 1.15], [5.45, 1], [5.7, 0.1]] },
      { id: 'cone', name: ['el barret de festa', 'el gorro de fiesta', 'the party hat'], kind: 'prop', look: 'nas_con', tap: false, room: [[0, null], [5.1, 'square'], [6, null]], x: [[5.1, 9], [6, 3]], y: thrown(5.1, 6, 7.2, 3.9, 1.7), rot: [[5.1, 0], [6, -720]], z: 3.9, size: [[5.1, 1.5], [6, 0.95]] },
      ...home(9.1, 10.6, 12.9, 'pas'),
      { id: 'nil', name: ['en Nil', 'Nil', 'Nil'], kind: 'puppet', look: 'nil', clothes: nil, room: [[0, 'square'], [7.8, null], [8, 'house']], z: 3.9, x: [[0, 2.8], [6.7, 2.8], [7.7, -1], [8, -0.8], [9.5, 7.6], [16, 7.6]], y: [[9.7, 0], ...hops(9.7, 10.6, 0.45, 0.4), [12.9, 0], ...hops(13, 14.6, 0.32, 0.55), [14.7, 0]],
        size: [[5.98, 1], [6.06, 0.86], [6.2, 1.05], [6.35, 1]], hat: [[0, null], [6, 'nas_con_cap']], flip: [[0, false], [6.7, true], [8, false], [12.95, true], [14.7, false]],
        pose: [[0, 'stand'], [2.4, 'hold'], [3.2, 'reach'], [4.4, 'stand'], [5.1, 'hide'], [6.7, 'run'], [9.5, 'reach'], [10.1, 'hold'], [10.6, 'eat'], [11.5, 'reach'], [12, 'shrug'], [12.6, 'climb'], [12.95, 'point'], [14.7, 'shrug']], mood: [[0, 'calm'], [0.7, 'shock'], [2.4, 'think'], [3.2, 'proud'], [4.4, 'nervous'], [5.1, 'shock'], [6.2, 'smile'], [9.5, 'shout'], [11.6, 'sulk'], [12, 'shout'], [12.95, 'shout'], [14.7, 'sulk']] },
    ],
    opening,
    rungs: [
      { ...claim, backs: true, proofs: [
        { thing: 'cal', from: 0.6, to: 11.9 },
        // One man, one nose: exactly what was sworn.
        ...(['nassos', 'nassos:hat'] as const).map((thing) => ({ thing, from: 0.6, to: thing === 'nassos' ? 12.9 : 5.1, answer: [...one, { who: 'nil', mood: 'proud', text: ['I a la plaça tothom li fa reverències.', 'Y en la plaza todos le hacen reverencias.', 'And in the square everyone bows to him.'] }] as const })),
        { thing: 'poster', from: 0, to: 16, answer: [{ who: 'nil', mood: 'proud', text: ['Dos dies, dos nassos. Un dia, un nas.', 'Dos días, dos narices. Un día, una nariz.', 'Two days, two noses. One day, one nose.'] }, { who: 'nil', mood: 'smug', text: ['Ho posa la paret. I la paret no té germans.', 'Lo pone la pared. Y la pared no tiene hermanos.', 'It’s on the wall. And walls don’t have brothers.'] }, { who: 'nil', mood: 'proud', text: ['I a la plaça tothom li fa reverències.', 'Y en la plaza todos le hacen reverencias.', 'And in the square everyone bows to him.'] }] },
        { thing: 'nil', room: 'square', from: 0.6, to: 7, answer: [...counting, { who: 'nil', mood: 'proud', text: ['I a la plaça tothom li fa reverències.', 'Y en la plaza todos le hacen reverencias.', 'And in the square everyone bows to him.'] }] },
        { thing: 'nil:hat', from: 6, to: 16, answer: [{ who: 'nil', mood: 'proud', text: ['M’ha deixat el barret.', 'Me ha dejado el sombrero.', 'He let me have the hat.'] }, { who: 'nil', mood: 'think', wait: 0.4, text: ['El nas, no.', 'La nariz, no.', 'Not the nose.'] }, { who: 'nil', mood: 'proud', text: ['I a la plaça tothom li fa reverències.', 'Y en la plaza todos le hacen reverencias.', 'And in the square everyone bows to him.'] }] },
        { thing: 'window', from: 12.9, to: 14.6, answer: [{ who: 'nil', mood: 'shout', text: ['És ell! És ell!', '¡Es él! ¡Es él!', 'That’s him! That’s him!'] }, { who: 'nil', mood: 'sulk', wait: 0.5, text: ['El meu germà reia amb els ulls tancats.', 'Mi hermano se reía con los ojos cerrados.', 'My brother was laughing with his eyes shut.'] }, { who: 'nil', mood: 'proud', text: ['I a la plaça tothom li fa reverències.', 'Y en la plaza todos le hacen reverencias.', 'And in the square everyone bows to him.'] }] },
        ], answer: [
          { who: 'nil', mood: 'think', wait: 0.4, text: ['Un dia. Un nas.', 'Un día. Una nariz.', 'One day. One nose.'] },
          { who: 'nil', mood: 'proud', wait: 0.4, text: ['Jo sé comptar fins a un.', 'Yo sé contar hasta uno.', 'I can count all the way to one.'] },
          { who: 'nil', mood: 'smile', text: ['I a la plaça tothom li fa reverències.', 'Y en la plaza todos le hacen reverencias.', 'And in the square everyone bows to him.'] },
        ] },
      { claim: ['Tothom li fa reverències', 'Todos le hacen reverencias', 'Everyone bows to him'], picture: ['dad', 'nassos', 'mum'], backs: true, proofs: [{ thing: 'nassos', from: 1.2, to: 12 }, { thing: 'nassos:hat', from: 1.2, to: 5.1 }, { thing: 'dad:hat', from: 4.6, to: 7.2 }, { thing: 'dad', from: 1.9, to: 12.4 }, { thing: 'mum', from: 1.2, to: 12.4 }, { thing: 'dad:hand', from: 1.9, to: 12.4 }],
        answer: [
          { who: 'nil', mood: 'smile', text: ['Demà en tindrà tres-cents seixanta-cinc.', 'Mañana tendrá trescientas sesenta y cinco.', 'Tomorrow he’ll have three hundred and sixty-five.'] },
          { who: 'nil', mood: 'collapse', wait: 0.8, text: ['Pobre home, quan es constipi.', 'Pobre hombre, cuando se resfríe.', 'Poor man, when he catches a cold.'] },
        ] },
    ],
    decoys: [{ thing: 'jan', from: 0, to: 16, answer: brother }, { thing: 'nil', room: 'house', from: 8, to: 16, answer: telling }],
    so, right: 'present',
    present: [{ who: 'nil', mood: 'shock', wait: 0.5, text: ['És un mocador!', '¡Es un pañuelo!', 'It’s a hanky!'] }, { who: 'nil', mood: 'sweet', wait: 0.6, text: ['L’hi guardaré. En necessitarà molts.', 'Se lo guardaré. Va a necesitar muchos.', 'I’ll save it for him. He’s going to need lots.'] }],
    coal: [{ who: 'nil', mood: 'sulk', wait: 1, text: ['…No l’hi digui, al meu germà.', '…No se lo diga a mi hermano.', '…Don’t tell my brother.'] }],
    blind: [{ who: 'nil', mood: 'smile', text: ['Un regal! L’ha vist, vostè també?', '¡Un regalo! ¿Usted también lo ha visto?', 'A present! Did you see him too?'] }, { who: 'nil', mood: 'think', wait: 0.5, text: ['…Quants nassos portava?', '…¿Cuántas narices llevaba?', '…How many noses was he wearing?'] }],
    reprimand: [{ who: 'page', mood: 'calm', text: ['Era ell.', 'Era él.', 'It was him.'] }, { who: 'page', mood: 'sulk', wait: 0.6, text: ['S’ha ofès. N’està fins als nassos. Fins al nas.', 'Se ha ofendido. Está hasta las narices. Hasta la nariz.', 'He’s offended. His nose is out of joint. His only nose.'] }],
    ending: { present: ['En Nil ha regalat el mocador. En falten tres-cents seixanta-quatre.', 'Nil ha regalado el pañuelo. Faltan trescientos sesenta y cuatro.', 'Nil gave the hanky away. Three hundred and sixty-four to go.'], coal: ['En Nil ha posat el carbó a un ninot de neu. De nas.', 'Nil le ha puesto el carbón a un muñeco de nieve. De nariz.', 'Nil gave the coal to a snowman. For a nose.'] },
  }
}

/** The same man, the same bowing, and a crate: he sells calendars. It is past midnight, so nothing has expired. */
function twin(): Case {
  const real = truth()
  return {
    ...real, rooms: real.rooms.map((r) => ({ ...r, light: r.id === 'square' ? 'dim' as const : r.light, clock: { from: 10, to: 20 } })),
    things: [
      { id: 'poster', name: ['el cartell', 'el cartel', 'the poster'], kind: 'prop', look: 'nas_cartell', state: 'venda', room: 'square', x: 5.9, y: 4.6, z: 0.5, size: 0.92 },
      { id: 'crate', name: ['la caixa', 'la caja', 'the crate'], kind: 'prop', look: 'nas_caixa', room: 'square', x: 7.3, z: 2.9 },
      { id: 'dad', name: ['un senyor que passava', 'un señor que pasaba', 'a passer-by'], kind: 'puppet', look: 'dad', clothes: { ...dad, kind: 'coat', pattern: 'plain' }, room: 'square', z: 2.4, x: [[0, 0.6], [1.6, 4.6], [10.6, 4.6], [13.4, -1.4]], flip: [[0, false], [8.15, true]], hat: 'nas_gorra',
        pose: [[0, 'stand'], [1.9, 'whisper'], [8.3, 'hold'], [10.6, 'stand']], rot: [[1.9, 0], ...bows(1.9, 8, 1.3, -26), [8.2, 0]], hand: [[0, null], [8, 'nas_calpetit:cm'], [10.6, 'nas_calpetit:m']], mood: [[0, 'calm'], [1.9, 'think'], [8, 'smile']] },
      { id: 'mum', name: ['una senyora que passava', 'una señora que pasaba', 'a lady passing by'], kind: 'puppet', look: 'mum', clothes: { ...mum, kind: 'coat', pattern: 'plain' }, room: 'square', z: 2.5, x: 10.2, flip: true,
        pose: [[0, 'whisper'], [12, 'hold'], [13.2, 'whisper']], rot: [...bows(0.6, 11.8, 1.1, 24), [12, 0], [13.2, 0], ...bows(13.2, 16, 1.1, 24)], hand: [[0, null], [11.8, 'nas_calpetit:cm'], [13.2, null]], mood: [[0, 'think'], [11.8, 'shock'], [12.4, 'sulk'], [13.2, 'think']] },
      { id: 'nassos', name: ['el senyor del barret', 'el señor del sombrero', 'the man in the hat'], kind: 'puppet', look: 'nassos', clothes: nassos, room: 'square', z: 3, x: [[0, 14.6], [0.9, 12.9], [16, 12.9]], hat: 'nas_con_cap', flip: true,
        pose: [[0, 'stand'], [1.6, 'reach'], [2.4, 'stand'], [3.6, 'reach'], [4.4, 'stand'], [7.4, 'hold'], [8.6, 'stand'], [10, 'reach'], [11, 'stand'], [13, 'reach'], [14, 'stand']], mood: [[0, 'proud'], [1.6, 'shout'], [2.4, 'smile'], [3.6, 'shout'], [4.4, 'smile'], [7.5, 'sweet'], [10, 'shout'], [11, 'smile'], [13, 'shout'], [14, 'smile']], hand: [[0, null], [8, 'nas_moneda'], [9.4, null]] },
      { id: 'cal', name: ['el calendari', 'el calendario', 'the calendar'], kind: 'prop', look: 'nas_cal', state: 'ple', room: 'square', z: 3.35, size: 1.28, x: [[0, 14.6], [0.9, 12.9], [16, 12.9]], y: 1.45, rot: [...swing(0, 0.9), [1.1, 0]] },
      ...home(12, 12.9, 13.3, 'ven'),
      { id: 'nil', name: ['en Nil', 'Nil', 'Nil'], kind: 'puppet', look: 'nil', clothes: nil, room: [[0, 'square'], [10.4, null], [10.6, 'house']], z: 3.9, x: [[0, 2.4], [5, 2.4], [7.2, 10.4], [9, 10.4], [10.3, 17], [10.6, -0.8], [12, 7.6], [16, 7.6]], y: [[8.2, 0], ...hops(8.2, 9, 0.4, 0.5), [9.1, 0], [13.4, 0], ...hops(13.5, 14.9, 0.32, 0.5), [15, 0]],
        flip: [[0, false], [13.4, true], [15, false]], hand: [[0, null], [5, 'nas_moneda'], [8, 'nas_calpetit:c'], [9, 'nas_calpetit'], [12, 'nas_calpetit:d'], [12.6, 'nas_calpetit:c'], [13.4, 'nas_calpetit:cm'], [15, 'nas_calpetit']], pose: [[0, 'stand'], [2.4, 'hold'], [3.2, 'reach'], [4.4, 'stand'], [5, 'hold'], [7.2, 'reach'], [8, 'hold'], [9, 'run'], [12, 'reach'], [12.6, 'hold'], [13.4, 'hold'], [15, 'hide']], mood: [[0, 'calm'], [0.7, 'shock'], [2.4, 'think'], [3.2, 'proud'], [5, 'smile'], [8.1, 'shout'], [9, 'smile'], [12, 'shout'], [13.4, 'shock'], [15, 'nervous']] },
    ],
    rungs: [
      { ...claim, proofs: [
        { thing: 'cal', from: 0, to: 16 },
        { thing: 'crate', from: 0, to: 16 }, { thing: 'poster', from: 0, to: 16 },
        ], answer: [
          { who: 'nil', mood: 'shock', wait: 0.6, text: ['Hi són tots.', 'Están todos.', 'They’re all there.'] },
          { who: 'nil', mood: 'think', wait: 0.7, text: ['Doncs de nassos anava molt just.', 'Pues de narices iba muy justo.', 'Then he was very short on noses.'] },
          { who: 'nil', mood: 'excuse', text: ['Però la gent li feia reverències!', '¡Pero la gente le hacía reverencias!', 'But everyone was bowing to him!'] },
        ] },
      { claim: ['La gent li feia reverències', 'La gente le hacía reverencias', 'Everyone was bowing to him'], picture: ['dad', 'nassos', 'mum'], proofs: [
        { thing: 'dad', from: 1.9, to: 11.8 }, { thing: 'dad:hat', from: 1.9, to: 11.8 }, { thing: 'dad:hand', from: 8, to: 12 }, { thing: 'mum', from: 0, to: 16 }, { thing: 'mum:hand', from: 11.8, to: 13.2 }, { thing: 'crate', from: 0, to: 16 }, { thing: 'nil:hand', from: 5, to: 16 }, { thing: 'nil', room: 'square', from: 6.6, to: 9.8 }, { thing: 'nassos:hand', from: 8, to: 9.4 }, { thing: 'window', from: 13.3, to: 15 },
        ], answer: [
          { who: 'nil', mood: 'collapse', wait: 0.8, text: ['…Buscaven el dilluns.', '…Buscaban el lunes.', '…They were looking for Monday.'] },
          { who: 'nil', mood: 'whisper', wait: 0.5, text: ['Me n’ha venut un.', 'Me ha vendido uno.', 'He sold me one.'] },
          { who: 'nil', mood: 'smile', wait: 0.4, text: ['Demà fa bo.', 'Mañana hace bueno.', 'Tomorrow looks sunny.'] },
        ] },
    ],
    decoys: [{ thing: 'nassos', from: 0, to: 16, answer: one }, { thing: 'nassos:hat', from: 0, to: 16, answer: one }, { thing: 'nil', room: 'square', from: 0, to: 6.5, answer: counting }, { thing: 'jan', from: 0, to: 16, answer: brother }, { thing: 'nil', room: 'house', from: 8, to: 16, answer: telling }],
    right: 'coal',
    coal: [{ who: 'nil', mood: 'shock', wait: 0.5, text: ['És un nas!', '¡Es una nariz!', 'It’s a nose!'] }, { who: 'nil', mood: 'proud', wait: 0.7, text: ['Ja només me’n falten tres-cents seixanta-quatre.', 'Ya solo me faltan trescientas sesenta y cuatro.', 'Only three hundred and sixty-four to go.'] }],
    present: [{ who: 'nil', mood: 'smile', text: ['Un altre calendari!', '¡Otro calendario!', 'Another calendar!'] }, { who: 'nil', mood: 'think', wait: 0.6, text: ['Així tindré dos dilluns.', 'Así tendré dos lunes.', 'Now I’ll have two Mondays.'] }],
    blind: [{ who: 'nil', mood: 'sulk', text: ['Carbó? L’hi ha dit el meu germà?', '¿Carbón? ¿Se lo ha dicho mi hermano?', 'Coal? Did my brother put you up to this?'] }, { who: 'nil', mood: 'smug', text: ['Quants nassos ha comptat, vostè?', '¿Cuántas narices ha contado usted?', 'How many noses did you count?'] }],
    reprimand: [{ who: 'page', mood: 'calm', text: ['Era un venedor de calendaris.', 'Era un vendedor de calendarios.', 'He was a calendar salesman.'] }, { who: 'page', mood: 'nervous', wait: 0.8, text: ['…A mi me n’ha venut tres.', '…A mí me ha vendido tres.', '…He sold me three.'] }],
    ending: { present: ['En Nil ja té dos calendaris. Aquesta setmana ha fet dos diumenges.', 'Nil ya tiene dos calendarios. Esta semana ha tenido dos domingos.', 'Nil has two calendars now. This week he had two Sundays.'], coal: ['En Nil ha posat el carbó a un ninot de neu. De nas.', 'Nil le ha puesto el carbón a un muñeco de nieve. De nariz.', 'Nil gave the coal to a snowman. For a nose.'] },
  }
}
export default { id: 'nassos', variants: 2, make: (v: 0 | 1) => v ? twin() : truth() } satisfies CaseFile
