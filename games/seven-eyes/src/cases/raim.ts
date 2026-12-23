import type { CaseFile, Line, Step } from '../types.ts'
import { dad, jan, mum } from './cast.ts'

const MIDNIGHT = 8.6, BELL = 0.4 // fixed: twelve bells fit before the end
/** The clock by second; the pendulum changes side every half second. */
const time = (t: number) => (t < 1.2 ? '2357' : t < 6.9 ? '2358' : t < MIDNIGHT ? '2359' : '0000')
const cuts = [...Array.from({ length: 32 }, (_, i) => i * 0.5), 1.2, 6.9, MIDNIGHT].sort((a, b) => a - b)
const ticking: Step<string> = cuts.map((t) => [t, time(t) + (Math.floor(t * 2) % 2 ? 'b' : 'a')] as const)
const ringing = [[0, 0], [MIDNIGHT, 0], ...Array.from({ length: 12 }, (_, i) => [[MIDNIGHT + i * BELL + 0.06, i % 2 ? 5 : -5], [MIDNIGHT + i * BELL + 0.3, 0]] as const).flat()] as readonly (readonly [number, number])[]

const expired: readonly Line[] = [
  { who: 'jan', mood: 'smug', wait: 0.7, text: ['Senyor Fumera, això és de l’any passat.', 'Señor Fumera, eso es del año pasado.', 'Mr Fumera, that was last year.'] },
  { who: 'jan', mood: 'proud', text: ['Miri l’ordre. L’he llegida jo abans que vostè.', 'Mire la orden. La he leído yo antes que usted.', 'Check the order. I read it before you did.'] },
]
const plate = (it: readonly Line[]) => [...it, { who: 'jan', mood: 'swear', text: ['Jo, dotze. Ni un més.', 'Yo, doce. Ni una más.', 'I had twelve. Not one more.'] } as const]

export default {
  id: 'raim', variants: 1,
  make: () => ({
    id: 'raim', title: ['Dotze grans de raïm', 'Doce uvas', 'Twelve grapes'], who: ['jan'], seconds: 16, order: 'expired', tell: 0.7,
    rooms: [{ id: 'dining', set: 'living', name: ['el menjador', 'el comedor', 'the dining room'], light: 'evening', wall: '#6f6a86', clock: { from: 1437, to: 1442.6, own: true } }],
    things: [
      { id: 'clock', name: ['el rellotge', 'el reloj', 'the clock'], kind: 'prop', look: 'raim-rellotge', room: 'dining', x: 8, y: 5, z: 0.5, state: ticking, rot: ringing },
      { id: 'calendar', name: ['el calendari', 'el calendario', 'the calendar'], kind: 'prop', look: 'raim-calendari', room: 'dining', x: 10.4, y: 5.7, z: 0.3, state: [[0, '31'], [MIDNIGHT, '1']] },
      { id: 'leaf', name: ['el full', 'la hoja', 'the page'], kind: 'prop', look: 'raim-full', room: [[0, null], [MIDNIGHT, 'dining'], [11.4, null]], x: [[MIDNIGHT, 10.3], [9.2, 9.6], [9.9, 10.6], [10.6, 9.5], [11.4, 10.2]], y: [[MIDNIGHT, 6], [9.2, 5.2], [9.9, 4], [10.6, 2.6], [11.4, 0.4]], z: 1.4, rot: [[MIDNIGHT, 0], [9.2, 24], [9.9, -26], [10.6, 22], [11.4, -30]], tap: false },
      { id: 'chairs1', name: ['la cadira', 'la silla', 'the chair'], kind: 'prop', look: 'raim-cadira', room: 'dining', x: 4.4, z: 2, tap: false },
      { id: 'chairs2', name: ['la cadira', 'la silla', 'the chair'], kind: 'prop', look: 'raim-cadira', room: 'dining', x: 11.7, z: 2, tap: false },
      // Behind the cloth nobody sees legs: "sitting" is standing lower down.
      { id: 'dad', name: ['el pare', 'el padre', 'Dad'], kind: 'puppet', look: 'dad', clothes: dad, room: 'dining', x: 4.4, y: [[0, -1.6], [11.5, -1.6], [11.7, -1.35], [12, -1.6]], z: 2.6, hat: 'raim-barret', flip: [[0, false]],
        pose: [[0, 'stand'], [8.8, 'eat'], [11.5, 'stand'], [14.5, 'eat'], [15.4, 'stand']], mood: [[0, 'think'], [8.8, 'think'], [11.5, 'shock'], [12.6, 'nervous'], [14, 'sweet'], [14.5, 'eat'], [15.4, 'smile']], hand: [[0, null], [14.3, 'raim-gra'], [15.1, null]] },
      { id: 'mum', name: ['la mare', 'la madre', 'Mum'], kind: 'puppet', look: 'mum', clothes: mum, room: 'dining', x: 11.7, y: [[0, -1.6], [12.1, -1.6], [12.3, -1.4], [12.6, -1.6]], z: 2.6, hat: 'raim-barret:b', flip: true,
        pose: [[0, 'stand'], [8.9, 'eat'], [12.1, 'stand'], [12.9, 'shrug']], mood: [[0, 'think'], [12.1, 'shock'], [12.9, 'nervous']] },
      { id: 'jan', name: ['en Jan', 'Jan', 'Jan'], kind: 'puppet', look: 'jan', clothes: jan, room: 'dining',
        x: [[0, 8], [2.6, 8], [2.95, 6.3], [4, 6.3], [4.45, 9.8], [5.4, 9.8], [5.7, 8], [16, 8]], y: [[0, -0.4], [5.75, -0.4], [6, -3.6], [6.35, -3.6], [6.6, -0.2], [7.7, -0.2], [7.9, -0.4], [16, -0.4]], z: 3,
        flip: [[0, false], [0.45, true], [0.8, false], [2.6, true], [4, false], [5.4, true], [5.7, false]],
        pose: [[0, 'stand'], [1.2, 'eat'], [2.6, 'reach'], [3.15, 'eat'], [4, 'reach'], [4.65, 'eat'], [5.4, 'crouch'], [6.35, 'climb'], [7.75, 'swear'], [13.1, 'hide'], [13.5, 'shrug'], [14.6, 'swear']],
        mood: [[0, 'smug'], [0.45, 'nervous'], [1.2, 'eat'], [2.6, 'smug'], [3.15, 'eat'], [4, 'smug'], [4.65, 'eat'], [5.4, 'think'], [7.75, 'proud'], [11.6, 'smug'], [12.7, 'nervous'], [13.3, 'shock'], [13.7, 'sweet']],
        marks: [[0, null], [2, 'grape']], hat: [[0, null], [2, 'raim-galtes:1'], [3.7, 'raim-galtes:2'], [5.1, 'raim-galtes:3']], hand: [[0, null], [1.2, 'raim-gra'], [2.4, null], [2.95, 'raim-grapat'], [3.95, null], [4.5, 'raim-grapat'], [5.4, null]] },
      { id: 'table', name: ['la taula', 'la mesa', 'the table'], kind: 'prop', look: 'raim-taula', room: 'dining', x: 8, z: 3.6, tap: false },
      { id: 'cava', name: ['el cava', 'el cava', 'the cava'], kind: 'prop', look: 'raim-ampolla', room: 'dining', x: 13, y: 2.1, z: 3.75, size: 0.9, tap: false },
      { id: 'platedad', name: ['el plat del pare', 'el plato de papá', 'Dad’s plate'], kind: 'prop', look: 'raim-plat', room: 'dining', x: 5, y: 1.95, z: 4, state: [[0, 'ple'], [3, 'buit'], [13.8, 'un'], [14.3, 'buit']], rot: [[2.95, 0], [3.05, 9], [3.3, 0]] },
      { id: 'platejan', name: ['el plat d’en Jan', 'el plato de Jan', 'Jan’s plate'], kind: 'prop', look: 'raim-plat', room: 'dining', x: 8, y: 1.95, z: 4, state: [[0, 'ple'], [2, 'buit']] },
      { id: 'platemum', name: ['el plat de la mare', 'el plato de mamá', 'Mum’s plate'], kind: 'prop', look: 'raim-plat', room: 'dining', x: 11, y: 1.95, z: 4, state: [[0, 'ple'], [4.5, 'buit']], rot: [[4.45, 0], [4.55, -9], [4.8, 0]] },
      // The crate goes under the cloth, over the head, and comes back over the table with nothing in it.
      { id: 'crate', name: ['la caixa de raïm', 'la caja de uvas', 'the crate of grapes'], kind: 'prop', look: 'raim-caixa', room: 'dining', state: [[0, 'plena'], [7, 'buida']],
        x: [[0, 8], [7.5, 8], [7.75, 9.6], [8.1, 8], [16, 8]], y: [[0, 0], [6.1, 0], [6.35, 3.4], [6.55, 7.3], [6.7, 6.2], [6.8, 6.5], [6.92, 6.15], [7.05, 6.45], [7.2, 6.15], [7.4, 6.6], [7.65, 7.2], [8.05, 0], [8.2, 0.5], [8.35, 0]],
        z: [[0, 4.9], [5.85, 4.9], [6.1, 3.3], [7.5, 3.3], [7.7, 4.9]], rot: [[0, 0], [5.8, 0], [5.95, -5], [6.1, 0], [6.35, 0], [6.6, 180], [6.8, 187], [6.92, 173], [7.05, 187], [7.2, 180], [7.45, 180], [8.05, 360], [8.2, 353], [8.35, 360]] },
      { id: 'runaway', name: ['el gra', 'la uva', 'the grape'], kind: 'prop', look: 'raim-gra', room: [[0, null], [13.3, 'dining'], [13.8, null]], x: [[13.3, 7.8], [13.8, 5]], y: [[13.3, 3.7], [13.42, 4.5], [13.55, 4.6], [13.68, 3.7], [13.8, 2.5]], z: 4.1, rot: [[13.3, 0], [13.8, -400]], tap: false },
    ],
    opening: [
      { who: 'jan', mood: 'swear', text: ['M’he menjat dotze grans de raïm. Els que tocaven.', 'Me he comido doce uvas. Las que tocaban.', 'I ate twelve grapes for New Year. The correct amount.'] },
      { who: 'jan', mood: 'proud', text: ['Un per campanada. Soc molt tradicional.', 'Una por campanada. Soy muy tradicional.', 'One for each stroke of midnight. I’m very traditional.'] },
    ],
    bribe: {
      offer: [{ who: 'jan', mood: 'smug', text: ['Torronet? L’altre dia li va agradar.', '¿Turroncito? El otro día le gustó.', 'Nougat? You liked it the other day.'] }],
      taken: [{ who: 'jan', mood: 'smug', text: ['Ho veu? Ja és una tradició.', '¿Lo ve? Ya es una tradición.', 'See? It’s a tradition now.'] }],
    },
    rungs: [
      { claim: ['Un gra per campanada', 'Una uva por campanada', 'One grape per stroke of midnight'], picture: ['jan', 'raim-gra', 'raim-rellotge:0000a'],
        proofs: [
          { thing: 'jan', from: 1.6, to: 16 }, { thing: 'jan:hat', from: 2, to: 16 }, { thing: 'jan:hand', from: 1.2, to: 5.4 },
          { thing: 'platejan', from: 2, to: 16, answer: plate([{ who: 'jan', mood: 'excuse', wait: 0.5, text: ['Buit. Senyal que eren bons.', 'Vacío. Señal de que estaban buenas.', 'Empty. They must have been good.'] }]) },
          { thing: 'platedad', from: 3, to: 16, answer: plate([{ who: 'jan', mood: 'shock', wait: 0.5, text: ['El del pare?', '¿El de papá?', 'Dad’s?'] }, { who: 'jan', mood: 'excuse', text: ['Aquell plat ja va néixer buit.', 'Ese plato ya nació vacío.', 'That plate was born empty.'] }]) },
          { thing: 'platemum', from: 4.5, to: 16, answer: plate([{ who: 'jan', mood: 'shock', wait: 0.5, text: ['La mare m’ha dit: «Vigila’m el raïm».', 'Mamá me ha dicho: «Vigílame las uvas».', 'Mum said: “Keep an eye on my grapes.”'] }, { who: 'jan', mood: 'proud', text: ['Des de dins es vigila millor.', 'Desde dentro se vigilan mejor.', 'You can watch them best from the inside.'] }]) },
        ],
        answer: [
          { who: 'jan', mood: 'shock', wait: 0.6, marks: 'grape', text: ['Això són les campanades.', 'Eso son las campanadas.', 'Those are the bells.'] },
          { who: 'jan', mood: 'excuse', wait: 0.4, text: ['Encara em ressonen.', 'Todavía me resuenan.', 'I’m still ringing.'] },
          { who: 'jan', mood: 'swear', text: ['Però de raïm, dotze. Ni un més.', 'Pero uvas, doce. Ni una más.', 'But grapes? Twelve. Not one more.'] },
        ] },
      { claim: ['Dotze. Ni un més.', 'Doce. Ni una más.', 'Twelve. Not one more.'], picture: ['raim-plat:ple'],
        // Somebody else's grapes are more than twelve too, if they were not the first thing shown.
        proofs: [{ thing: 'crate', from: 6.5, to: 16 }, { thing: 'jan:hand', from: 2.95, to: 5.4, fresh: true }, { thing: 'platedad', from: 3, to: 13.8, fresh: true }, { thing: 'platemum', from: 4.5, to: 16, fresh: true }],
        answer: [
          { who: 'jan', mood: 'collapse', wait: 0.9, text: ['Dotze.', 'Doce.', 'Twelve.'] },
          { who: 'jan', mood: 'excuse', wait: 0.7, text: ['N’hi havia de repetits.', 'Las había repetidas.', 'Some of them were repeats.'] },
          { who: 'jan', mood: 'proud', text: ['I a l’hora justa. Soc un rellotge.', 'Y a la hora justa. Soy un reloj.', 'And right on time. I’m like clockwork.'] },
        ] },
      { claim: ['Soc puntual com un rellotge', 'Soy puntual como un reloj', 'I’m as punctual as a clock'], picture: ['jan', 'raim-rellotge:0000a'], backs: true,
        proofs: [
          { thing: 'clock', from: 1.2, to: 6.9 },
          { thing: 'clock', from: 6.9, to: MIDNIGHT - 0.1, answer: [{ who: 'jan', mood: 'shock', wait: 0.8, text: ['Les 23.59!', '¡Las 23.59!', '11:59!'] }, ...expired] },
          { thing: 'calendar', from: 0, to: MIDNIGHT - 0.1, answer: [{ who: 'jan', mood: 'shock', wait: 0.8, text: ['Dia trenta-u!', '¡Día treinta y uno!', 'The thirty-first!'] }, ...expired] },
        ],
        answer: [{ who: 'jan', mood: 'shock', wait: 0.8, text: ['Les 23.58!', '¡Las 23.58!', '11:58!'] }, ...expired] },
    ],
    decoys: [
      ...(['dad', 'dad:hat'] as const).map((thing) => ({ thing, from: 0, to: 16, answer: [{ who: 'jan', mood: 'smug', text: ['El pare s’ha menjat dotze grans d’aire. Sense pinyols.', 'Papá se ha comido doce uvas de aire. Sin pepitas.', 'Dad ate twelve grapes of air. Seedless.'] }] as const })),
      ...(['mum', 'mum:hat'] as const).map((thing) => ({ thing, from: 0, to: 16, answer: [{ who: 'jan', mood: 'smug', text: ['La mare mira el rellotge. Jo li miro el plat.', 'Mamá mira el reloj. Yo le miro el plato.', 'Mum’s watching the clock. I’m watching her plate.'] }] as const })),
      { thing: 'clock', from: MIDNIGHT + 0.3, to: 16, answer: [{ who: 'jan', mood: 'sweet', text: ['Les dotze! Bon any! Ara no em renyarà, oi?', '¡Las doce! ¡Feliz año! Ahora no me reñirá, ¿no?', 'Midnight! Happy New Year! You wouldn’t scold me now, would you?'] }] },
    ],
    so: [
      { who: 'jan', mood: 'smug', text: ['Bona observació. Torronet?', 'Buena observación. ¿Turroncito?', 'Good observation. Nougat?'] },
      { who: 'jan', mood: 'think', text: ['Això ho parlem vostè i jo, tranquil·lament.', 'Eso lo hablamos usted y yo, tranquilamente.', 'Let’s discuss that quietly, you and I.'] },
      { who: 'jan', mood: 'proud', text: ['Set ulls, i cap per a mi?', 'Siete ojos, ¿y ninguno para mí?', 'Seven eyes, and that’s what you look at?'] },
    ],
    right: 'present',
    present: [
      { who: 'jan', mood: 'smug', text: ['Bon any.', 'Feliz año.', 'Happy New Year.'] },
      { who: 'jan', mood: 'collapse', wait: 1, text: ['…Té bicarbonat?', '…¿Tiene bicarbonato?', '…Do you have any antacids?'] },
    ],
    coal: [
      { who: 'jan', mood: 'sulk', text: ['Em queixaré.', 'Me quejaré.', 'I shall be complaining.'] },
      { who: 'jan', mood: 'proud', wait: 0.5, text: ['Tinc advocada. Té sis anys.', 'Tengo abogada. Tiene seis años.', 'I have a lawyer. She’s six.'] },
    ],
    blind: [
      { who: 'jan', mood: 'smug', text: ['Així m’agrada. Sense preguntes.', 'Así me gusta. Sin preguntas.', 'That’s how I like it. No questions.'] },
      { who: 'jan', mood: 'whisper', text: ['Li dec un torronet.', 'Le debo un turroncito.', 'I owe you one nougat.'] },
    ],
    reprimand: [
      { who: 'page', mood: 'calm', text: ['Caducat.', 'Caducado.', 'Expired.'] },
      { who: 'page', mood: 'sulk', wait: 0.8, text: ['A mi tampoc no m’agrada.', 'A mí tampoco me gusta.', 'I don’t like it either.'] },
    ],
    ending: {
      present: ['En Jan ha obert el regal. Encara li ressona alguna campanada.', 'Jan ha abierto el regalo. Aún le resuena alguna campanada.', 'Jan opened his present. One last bell is still ringing.'],
      coal: ['En Jan ha comptat el carbó. Diu que n’hi ha dotze trossos.', 'Jan ha contado el carbón. Dice que hay doce trozos.', 'Jan has counted his coal. Twelve pieces, he says.'],
    },
  }),
} satisfies CaseFile
