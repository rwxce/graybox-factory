// Case 13. The camels have already been: true in the first version, painted by hand in the second.
import type { Case, CaseFile, Num, Step, Thing } from '../types.ts'
import { dad, pol } from './cast.ts'

/** Eases every stretch, with a little run-up and overshoot when it is told to: weight. */
export function glide(keys: readonly (readonly [number, number])[], bounce = 0): readonly (readonly [number, number])[] {
  const out: [number, number][] = [[keys[0][0], keys[0][1]]]
  for (let i = 1; i < keys.length; i++) {
    const [t0, a] = keys[i - 1], [t1, b] = keys[i]
    if (a === b) { out.push([t1, b]); continue }
    for (let n = 1; n <= 10; n++) { const k = n / 10, e = k * k * (3 - 2 * k) - bounce * Math.sin(k * Math.PI * 2) * (1 - k * 0.4); out.push([t0 + (t1 - t0) * k, a + (b - a) * (n === 10 ? 1 : e)]) }
  }
  return out
}
/** Flicks between drawings: jaws, lamps. */
export const flick = (from: number, to: number, every: number, states: readonly string[]) => { const o: [number, string][] = []; for (let t = from, i = 0; t < to - 0.01; t += every, i++) o.push([+t.toFixed(3), states[i % states.length]]); return o }
/** One knock from outside per moment given, dying out. */
export const shake = (at: readonly number[], size: number): Num => [[0, 0], ...at.flatMap((t, i) => { const room = (at[i + 1] ?? t + 9) - t; return ([[0, 0], [0.09, size], [0.25, -size * 0.7], [0.45, size * 0.4], [0.65, 0]] as const).filter(([d]) => d < room - 0.02).map(([d, v]) => [t + d, v] as const) })]
const count = (at: readonly number[]): Step<string> => at.map((t, i) => [t, String(i + 1)] as const)

const THUMPS = [0.7, 1.2], HOOFS = [12.4, 12.65, 12.9, 13.15, 13.4, 13.65], STAMPS = [10.35, 10.85, 11.75, 12.25, 13, 13.5]
const UP = -0.39 // fixed: hips at the height of a chair, legs behind the table
/** What looks the same in both versions. */
const scenery = (v: 0 | 1): Thing[] => {
  const knocks = v ? STAMPS : [...THUMPS, ...HOOFS], dust = v ? 11.8 : 12.8
  return [
    { id: 'sostre', name: ['el sostre', 'el techo', 'the ceiling'], kind: 'prop', look: 'sostre', room: 'balcony', x: 8, y: 6.5, z: 1.1, tap: false },
    { id: 'barana', name: ['la barana', 'la barandilla', 'the railing'], kind: 'prop', look: 'barana', room: 'balcony', x: 8, z: 1.3, tap: false },
    { id: 'taula', name: ['la taula', 'la mesa', 'the table'], kind: 'prop', look: 'table', room: 'kitchen', x: 8.4, z: 2.6, tap: false },
    { id: 'sopa', name: ['la sopa', 'la sopa', 'the soup'], kind: 'prop', look: 'sopa', room: 'kitchen', x: 9.3, y: 2.02, z: 2.9, rot: shake(knocks, 3), state: [[0, 'steam'], [dust + 0.45, 'dust']], tap: false },
    { id: 'llum', name: ['el llum', 'la lámpara', 'the lamp'], kind: 'prop', look: 'llum-penjat', room: 'kitchen', x: 5.6, y: 6.1, z: 1.6, rot: shake(knocks, 6), tap: false },
    { id: 'guix', name: ['el guix', 'el yeso', 'the plaster'], kind: 'prop', look: 'guix', room: [[0, null], [dust, 'kitchen'], [dust + 0.5, null]], x: 9.3, y: [[dust, 8], [dust + 0.5, 2.1]], z: 3, tap: false },
    { id: 'pare', name: ['el pare', 'el padre', 'Dad'], kind: 'puppet', look: 'dad', clothes: dad, room: 'kitchen', x: 8, z: 1.7, flip: false,
      // Sitting down lifts the hips; the other poses are the same man on the same chair.
      y: v ? glide([[0, UP], [10.35, UP], [10.6, 0.75], [11.2, 0.75], [11.45, UP], [11.75, UP], [11.95, 0.75], [13.6, 0.75], [13.9, UP]]) : glide([[0, UP], [0.8, UP], [1.05, 0.75], [2.2, 0.75], [2.5, UP], [12.45, UP], [12.7, 0.75], [14.3, 0.75], [14.6, UP]]), hand: v ? [[0, 'cullera'], [15, 'got']] : 'cullera',
      pose: v ? [[0, 'eat'], [10.35, 'sit'], [11.2, 'eat'], [11.75, 'sit'], [13.6, 'eat'], [15, 'point']] : [[0, 'eat'], [0.8, 'sit'], [2.2, 'eat'], [4.2, 'shrug'], [5.4, 'eat'], [12.45, 'sit'], [14.3, 'eat']],
      mood: v ? [[0, 'calm'], [10.35, 'think'], [11.2, 'calm'], [11.75, 'shock'], [12.6, 'think'], [13.4, 'calm'], [15, 'smile']] : [[0, 'calm'], [0.8, 'think'], [2.2, 'calm'], [4.2, 'smile'], [5.4, 'calm'], [12.45, 'think'], [12.9, 'shock'], [13.7, 'think'], [14.3, 'calm']] },
    { id: 'escala', name: ['l’escala', 'la escalera', 'the ladder'], kind: 'prop', look: 'escala', room: 'balcony', z: 2,
      x: v ? glide([[0, 13.2], [9.8, 13.2], [10.1, 10.6], [11.05, 10.6], [11.28, 9], [11.5, 7.5], [12.4, 7.5], [12.75, 5], [16, 5]]) : 13.2,
      y: v ? [[0, 0], [9.8, 0], [9.95, 0.5], [10.1, 0], [11.05, 0], [11.17, 0.45], [11.28, 0], [11.4, 0.45], [11.5, 0], [12.4, 0], [12.58, 0.5], [12.75, 0]] : 0,
      rot: v ? glide([[0, 0], [9.6, 0], [9.8, 5], [10.1, -4], [10.25, 0], [11.05, 4], [11.28, -5], [11.5, 4], [11.65, 0], [12.4, 4], [12.75, -5], [12.9, 0], [14, 0], [14.15, 3], [14.4, 0]]) : 0 },
    { id: 'torratxa', name: ['la torratxa', 'la maceta', 'the flowerpot'], kind: 'prop', look: 'torratxa', room: v ? 'balcony' : [[0, 'balcony'], [9.5, null]], x: 10.8, z: 2.7, rot: shake(v ? STAMPS : THUMPS, 3) },
    { id: 'pa', name: ['el pa sec', 'el pan seco', 'the dry bread'], kind: 'prop', look: 'pasec', room: 'balcony', x: 4.4, z: 2.9, state: v ? [[0, 'full'], [3.6, 'one'], [4.2, 'crumbs']] : [[0, 'full'], [3.8, 'one'], [4.15, 'crumbs']], rot: shake(v ? [] : THUMPS, 3) },
    { id: 'gibrell', name: ['el gibrell', 'el barreño', 'the tub'], kind: 'prop', look: 'gibrell', room: 'balcony', x: 7.4, z: 3,
      state: v ? [[0, 'full'], ...flick(5.1, 5.9, 0.2, ['ripple', 'full']), [5.9, 'half'], [6.7, 'drop'], [7.75, 'empty']] : [[0, 'full'], [0.7, 'ripple'], [0.95, 'full'], [1.2, 'ripple'], [1.5, 'full'], [5.8, 'ripple'], [6.5, 'half'], [7.2, 'drop'], [7.6, 'empty'], [15.2, 'drop']] },
  ]
}

function real(): Pick<Case, 'things' | 'rungs' | 'decoys' | 'right' | 'coal' | 'present' | 'blind' | 'reprimand' | 'ending'> {
  return {
    things: [...scenery(0),
      // He sniffs, eats, drinks, is caught looking at you, eats the geranium pot and all, and is hugged.
      { id: 'manel', name: ['el morro', 'el morro', 'the big nose'], kind: 'prop', look: 'manel', room: [[0, null], [1.5, 'balcony'], [12.5, null]], z: 3.5,
        x: glide([[1.5, 5.2], [3.2, 5.4], [3.6, 4.4], [5.3, 4.5], [5.8, 7.4], [8.9, 7.4], [9.35, 10.8], [11.1, 10.8], [11.5, 10.6], [12.5, 11]]),
        y: glide([[1.5, 9], [2.1, 4.7], [2.45, 5], [2.75, 4.6], [3.15, 4.9], [3.6, 0.35], [4.2, 0.5], [4.5, 1.7], [5.25, 1.7], [5.75, 0.7], [6.2, 0.85], [6.5, 0.68], [6.9, 0.82], [7.2, 0.6], [7.6, 0.6], [8, 2.1], [8.9, 2.1], [9.4, 0.6], [9.7, 1.5], [11, 1.5], [11.15, 0.6], [11.5, 3], [11.9, 2.4], [12, 2.2], [12.5, 9.5]]),
        rot: glide([[1.5, 4], [2.1, -5], [2.5, 4], [2.9, -4], [3.2, 0], [5.3, 0], [5.6, -7], [5.8, 0], [7.6, 0], [8, 3], [8.9, 3], [9.2, -8], [9.5, 0], [11, 5], [11.2, -5], [11.5, 7], [12, 0]]),
        state: [[1.5, 'rest-soft'], ...flick(2.2, 3.2, 0.25, ['sniff-soft', 'rest-soft']), [3.55, 'chewl-soft'], ...flick(3.9, 5.3, 0.2, ['chewl-happy', 'chewr-happy']), [5.3, 'rest-side'], [5.6, 'rest-soft'], [5.8, 'drink-shut'], [7.7, 'rest-wide'], [8.95, 'rest-side'], [9.4, 'chewl-soft'], [9.6, 'flower-wide'], [10.15, 'flower-soft'], [10.5, 'flower-side'], [11, 'lick-soft'], [11.2, 'lick-happy'], [11.8, 'rest-happy']] },
      { id: 'pol', name: ['en Pol', 'Pol', 'Pol'], kind: 'puppet', look: 'pol', clothes: pol, room: [[0, 'kitchen'], [8.6, null], [8.7, 'balcony'], [14.7, null], [14.8, 'kitchen']], z: [[0, 4], [10.9, 4], [11.05, 3.3], [11.8, 3.3], [12, 4]],
        x: [[0, 12.4], [1.7, 12.4], [2.7, 11.6], [7.2, 11.6], [8.6, 15.6], [8.7, 0.4], [10.2, 8.5], [13.3, 8.5], [14.7, 0.4], [14.8, 15.6], [15.8, 13]],
        y: glide([[0, 0], [0.7, 0], [0.85, 0.5], [1, 0], [1.2, 0], [1.35, 0.8], [1.55, 0], [6.4, 0], [6.55, 0.5], [6.7, 0], [6.85, 0.5], [7, 0], [11.12, 0], [11.45, 1.5], [11.85, 0], [16, 0]]),
        flip: [[0, false], [1.7, true], [6.3, false], [13.2, true]],
        pose: [[0, 'hide'], [0.7, 'stand'], [1.3, 'reach'], [1.7, 'tiptoe'], [2.7, 'point'], [4, 'reach'], [4.9, 'shrug'], [6.3, 'reach'], [7.2, 'run'], [10.1, 'reach'], [11.15, 'shrug'], [12.4, 'reach'], [13.3, 'run'], [15.8, 'hold']],
        mood: [[0, 'think'], [0.7, 'shock'], [1.3, 'smile'], [2.7, 'shout'], [4.9, 'sulk'], [6.3, 'smile'], [10.1, 'sweet'], [11.1, 'shock'], [11.9, 'proud'], [12.6, 'smile']],
        back: [[0, null], [11.3, 'panxa-molla']], hat: [[0, null], [11.4, 'cabell-llepat']] },
      { id: 'petjades', name: ['les petjades del sostre', 'las pisadas del techo', 'the prints on the ceiling'], kind: 'prop', look: 'petjades-camell', room: [[0, null], [HOOFS[0], 'balcony']], x: 7.6, y: 7, z: 1.25, state: count(HOOFS) },
      { id: 'petjades2', name: ['les petjades de la barana', 'las pisadas de la barandilla', 'the prints on the railing'], kind: 'prop', look: 'petjades-barana', room: [[0, null], [12, 'balcony']], x: 10.9, y: 2.66, z: 1.45, state: count([12, 12.15, 12.3]) },
      { id: 'gota', name: ['la gota', 'la gota', 'the drop'], kind: 'prop', look: 'gota', room: [[0, null], [14.6, 'balcony'], [15.2, null]], x: 7.2, y: [[14.6, 7.1], [14.8, 6.9], [15.2, 1.3]], z: 3.2, tap: false },
    ],
    rungs: [
      { backs: true, claim: ['L’aigua se l’han beguda els camells', 'El agua se la han bebido los camellos', 'The camels drank the water'], picture: ['petjades-camell:1', 'gibrell:empty'],
        proofs: [{ thing: 'manel', from: 1.9, to: 12.3 }, { thing: 'gibrell', from: 5.8, to: 7.7 }],
        answer: [
          { who: 'pol', mood: 'sweet', wait: 0.4, text: ['Es diu Manel.', 'Se llama Manel.', 'His name is Manel.'] },
          { who: 'pol', mood: 'excuse', wait: 0.7, text: ['Bé, li he posat Manel. Ell no ha dit que no.', 'Bueno, Manel se lo he puesto yo. Él no ha dicho que no.', 'Well, I named him Manel. He didn’t say no.'] },
          { who: 'pol', mood: 'calm', wait: 0.4, text: ['Després se n’ha anat pel sostre.', 'Después se ha ido por el techo.', 'Then he left. Along the ceiling.'] },
        ] },
      { backs: true, claim: ['Se n’ha anat pel sostre', 'Se ha ido por el techo', 'He left along the ceiling'], picture: ['manel:rest-soft', 'sostre'],
        proofs: [{ thing: 'petjades', from: 12.6, to: 16 }, { thing: 'petjades2', from: 12.1, to: 16 }],
        answer: [
          { who: 'pol', mood: 'proud', wait: 0.7, text: ['Ho veu?', '¿Lo ve?', 'See?'] },
          { who: 'pol', mood: 'think', wait: 0.6, text: ['És que tenia pressa.', 'Es que tenía prisa.', 'He was in a hurry.'] },
        ] },
    ],
    decoys: [
      { thing: 'pol', room: 'balcony', from: 8.7, to: 14.7, answer: KISS }, { thing: 'pol', room: 'kitchen', from: 14.8, to: 16, answer: KISS }, { thing: 'pol:back', from: 11.3, to: 16, answer: KISS }, { thing: 'pol:hat', from: 11.4, to: 16, answer: KISS },
      { thing: 'pare', from: 0, to: 16, answer: NEIGHBOURS },
      { thing: 'escala', from: 0, to: 16, answer: [{ who: 'pol', mood: 'think', text: ['L’escala és del pare. Els camells ja venen alts.', 'La escalera es de papá. Los camellos ya vienen altos.', 'That’s Dad’s ladder. Camels come tall already.'] }] },
      { thing: 'pa', from: 0, to: 16, answer: [{ who: 'pol', mood: 'think', text: ['Del pa no n’he dit res. També ha sigut ell.', 'Del pan no he dicho nada. También ha sido él.', 'I never mentioned the bread. That was him too.'] }] },
      { thing: 'gibrell', from: 7.7, to: 16, answer: [{ who: 'pol', mood: 'smug', text: ['Buit. Ja l’hi he dit.', 'Vacío. Ya se lo he dicho.', 'Empty. I did tell you.'] }, { who: 'pol', mood: 'whisper', text: ['Ha fet un rot.', 'Ha eructado.', 'He burped.'] }] },
    ],
    right: 'present',
    // The question nobody has ever asked him.
    present: [
      { who: 'pol', mood: 'smile', text: ['I per al Manel?', '¿Y para Manel?', 'And one for Manel?'] },
      { who: 'pol', mood: 'sweet', wait: 1.6, text: ['…I a vostè, què li porten els Reis?', '…¿Y a usted, qué le traen los Reyes?', '…And you? What do the Kings bring you?'] },
      { who: 'pol', mood: 'calm', wait: 3.2, text: ['Ah.', 'Ah.', 'Oh.'] },
    ],
    blind: [{ who: 'pol', mood: 'sulk', text: ['Però si encara no li he presentat el Manel!', '¡Pero si aún no le he presentado a Manel!', 'But you haven’t even met Manel yet!'] }],
    coal: [
      { who: 'pol', mood: 'think', wait: 0.7, text: ['El Manel se’l menjarà. S’ho menja tot.', 'Manel se lo comerá. Se lo come todo.', 'Manel will eat it. He eats everything.'] },
      { who: 'pol', mood: 'whisper', wait: 0.6, text: ['S’ha menjat la torratxa.', 'Se ha comido la maceta.', 'He ate the flowerpot.'] },
    ],
    reprimand: [
      { who: 'page', mood: 'calm', wait: 0.5, text: ['El camell ha confessat.', 'El camello ha confesado.', 'The camel has confessed.'] },
      { who: 'page', mood: 'calm', wait: 0.7, text: ['Encara tenia el pa a la boca.', 'Aún tenía el pan en la boca.', 'He still had the bread in his mouth.'] },
    ],
    ending: { present: ['En Pol ha deixat el regal al balcó. En Manel n’ha tornat la meitat.', 'Pol ha dejado el regalo en el balcón. Manel ha devuelto la mitad.', 'Pol left his present on the balcony. Manel gave half of it back.'], coal: ['En Pol ha guardat el carbó per a en Manel. Ja n’hi falta un tros.', 'Pol ha guardado el carbón para Manel. Ya le falta un trozo.', 'Pol saved the coal for Manel. There’s a bite missing already.'] },
  }
}
const KISS: Case['present'] = [{ who: 'pol', mood: 'proud', text: ['M’ha fet un petó.', 'Me ha dado un beso.', 'He kissed me.'] }, { who: 'pol', mood: 'think', wait: 0.7, text: ['M’hi ha cabut tot el cap.', 'Me ha cabido la cabeza entera.', 'My whole head went in.'] }]
const NEIGHBOURS: Case['present'] = [{ who: 'pol', mood: 'sulk', text: ['El pare diu que són els veïns de dalt.', 'Papá dice que son los vecinos de arriba.', 'Dad says it’s the people upstairs.'] }, { who: 'pol', mood: 'think', wait: 0.5, text: ['No hi viu ningú, a dalt.', 'Arriba no vive nadie.', 'Nobody lives upstairs.'] }]

function made(): ReturnType<typeof real> {
  const hop = (t: number): [number, number][] => [[t - 0.16, 1.9], [t, 2.75], [t + 0.14, 2]]
  const jabs: [number, 'reach' | 'hold'][] = STAMPS.flatMap((t) => [[t - 0.3, 'reach'], [t + 0.1, 'hold']])
  return {
    things: [...scenery(1),
      { id: 'botes', name: ['les botes', 'las botas', 'the boots'], kind: 'prop', look: 'botes', room: [[0, 'kitchen'], [0.7, null], [3.3, 'balcony'], [7.2, null]], x: [[0, 13.4], [1, 13.4], [1.01, 2.4]], z: 3.2 },
      { id: 'palla', name: ['la palla', 'la pajita', 'the straw'], kind: 'prop', look: 'palla', room: [[0, null], [5, 'balcony'], [7, null]], x: 6.3, y: 0.55, z: 4.3, flip: true, rot: shake([5.2, 5.8, 6.4], 2) },
      // Eats the bread, drinks the tub, and then remembers that camels have feet.
      { id: 'pol', name: ['en Pol', 'Pol', 'Pol'], kind: 'puppet', look: 'pol', clothes: pol, room: [[0, 'kitchen'], [1.9, null], [2, 'balcony'], [14.9, null], [15, 'kitchen']],
        z: [[0, 4], [9, 4], [9.3, 2.35], [13.9, 2.35], [14.1, 4]],
        x: glide([[0, 12.3], [0.9, 12.3], [1.9, 15.6], [2, 0.4], [3.1, 3.1], [4.6, 3.1], [5, 5.3], [8, 5.3], [9.2, 13.2], [9.8, 13.2], [10.1, 10.6], [11.05, 10.6], [11.28, 9], [11.5, 7.5], [12.4, 7.5], [12.75, 5], [13.9, 5], [14.15, 4.2], [14.95, 0.4], [15, 15.6], [15.8, 13]]),
        y: glide([[0, 0], [7, 0], [7.12, 0.35], [7.25, 0], [9.2, 0], [9.4, 0.7], [9.5, 0.7], [9.8, 2], [9.95, 2.5], [10.1, 2], ...hop(10.35), ...hop(10.85), [11.05, 2], [11.17, 2.45], [11.28, 2], [11.4, 2.45], [11.5, 2], ...hop(11.75), ...hop(12.25), [12.4, 2], [12.58, 2.5], [12.75, 2], ...hop(13), ...hop(13.5), [13.9, 2], [14, 2.4], [14.18, 0]]),
        flip: [[0, false], [3.1, true], [3.35, false], [9.8, true]],
        pose: [[0, 'crouch'], [0.8, 'tiptoe'], [3.1, 'hide'], [3.5, 'eat'], [5, 'kneel'], [7, 'stand'], [7.3, 'push'], [7.9, 'run'], [9.2, 'climb'], [9.8, 'hold'], ...jabs, [13.7, 'point'], [13.95, 'run'], [15.6, 'hide']],
        mood: [[0, 'smug'], [2, 'nervous'], [3.5, 'eat'], [5, 'whisper'], [7, 'shock'], [7.3, 'think'], [8, 'smile'], [9.8, 'think'], [13.6, 'proud'], [13.95, 'smug'], [15.3, 'nervous']],
        hand: [[0, null], [0.7, 'bota-ma'], [3.3, null], [3.4, 'llesca'], [5, null], [7.2, 'bota-ma'], [14.15, null]], back: [[0, null], [5.7, 'panxa-plena:1'], [6.4, 'panxa-plena:2']] },
      { id: 'petjades', name: ['les petjades del sostre', 'las pisadas del techo', 'the prints on the ceiling'], kind: 'prop', look: 'petjades-bota', room: [[0, null], [STAMPS[0], 'balcony']], x: 7.5, y: 7, z: 1.25, state: count(STAMPS) },
    ],
    rungs: [
      { claim: ['L’aigua se l’han beguda els camells', 'El agua se la han bebido los camellos', 'The camels drank the water'], picture: ['petjades-camell:1', 'gibrell:empty'],
        proofs: [{ thing: 'pol', room: 'balcony', from: 3.4, to: 7.9 }, { thing: 'pol:hand', from: 3.4, to: 5 }, { thing: 'palla', from: 5, to: 7 }, { thing: 'gibrell', from: 5, to: 7.9 }, { thing: 'pol:back', from: 5.7, to: 16 }],
        answer: [
          { who: 'pol', mood: 'collapse', wait: 0.6, text: ['La tastava.', 'La estaba probando.', 'I was tasting it.'] },
          { who: 'pol', mood: 'excuse', wait: 0.6, text: ['No fos cas que els fes mal. Tota.', 'No fuera a sentarles mal. Toda.', 'In case it made them ill. All of it.'] },
          { who: 'pol', mood: 'smug', text: ['I les petjades del sostre, què? Un nen no hi arriba.', '¿Y las pisadas del techo, qué? Un niño no llega.', 'Then what about the prints on the ceiling? A boy can’t reach.'] },
        ] },
      { claim: ['Al sostre hi ha caminat un camell', 'Por el techo ha andado un camello', 'A camel walked on the ceiling'], picture: ['petjades-camell:1', 'sostre'],
        proofs: [{ thing: 'pol', room: 'balcony', from: 9.3, to: 14 }, { thing: 'pol:hand', from: 9.3, to: 14.1 }, { thing: 'petjades', from: 10.7, to: 16 }, { thing: 'escala', from: 9.3, to: 16 }],
        answer: [
          { who: 'pol', mood: 'collapse', wait: 0.9, text: ['Doncs era un camell petit.', 'Pues era un camello pequeño.', 'Then it was a small camel.'] },
          { who: 'pol', mood: 'think', wait: 0.7, text: ['Amb botes.', 'Con botas.', 'In boots.'] },
          { who: 'pol', mood: 'sulk', wait: 0.9, text: ['Del número vint-i-vuit.', 'Del número veintiocho.', 'Size ten. Children’s.'] },
        ] },
    ],
    decoys: [
      { thing: 'pare', from: 0, to: 16, answer: NEIGHBOURS },
      { thing: 'escala', from: 0, to: 9.2, answer: [{ who: 'pol', mood: 'nervous', text: ['L’escala és del pare. No hi he pujat mai. Gaire.', 'La escalera es de papá. No me he subido nunca. Casi.', 'That’s Dad’s ladder. I’ve never been up it. Much.'] }] },
      { thing: 'torratxa', from: 0, to: 16, answer: [{ who: 'pol', mood: 'think', text: ['La torratxa se la guarden per a postres.', 'La maceta se la guardan para el postre.', 'They’re saving the flowerpot for dessert.'] }] },
      { thing: 'pa', from: 0, to: 16, answer: [{ who: 'pol', mood: 'nervous', text: ['Del pa no n’he dit res. Que consti.', 'Del pan no he dicho nada. Que conste.', 'I never said a word about the bread. For the record.'] }] },
      { thing: 'botes', from: 0, to: 7.2, answer: [{ who: 'pol', mood: 'smug', text: ['Són botes. Els camells no en porten.', 'Son botas. Los camellos no llevan.', 'Those are boots. Camels don’t wear them.'] }] },
    ],
    right: 'coal',
    coal: [
      { who: 'pol', mood: 'sulk', wait: 0.6, text: ['D’acord.', 'Vale.', 'Fair enough.'] },
      { who: 'pol', mood: 'nervous', wait: 1.1, text: ['…Aquí té lavabo?', '…¿Aquí hay baño?', '…Is there a toilet in here?'] },
    ],
    blind: [{ who: 'pol', mood: 'smug', text: ['Carbó? Vostè no ha mirat el sostre.', '¿Carbón? Usted no ha mirado el techo.', 'Coal? You haven’t looked at the ceiling.'] }],
    present: [
      { who: 'pol', mood: 'proud', text: ['Gràcies. L’hi donaré al camell.', 'Gracias. Se lo daré al camello.', 'Thanks. I’ll give it to the camel.'] },
      { who: 'pol', mood: 'whisper', wait: 0.6, text: ['S’assembla molt a mi.', 'Se parece mucho a mí.', 'He looks a lot like me.'] },
    ],
    reprimand: [
      { who: 'page', mood: 'calm', wait: 0.5, text: ['Els camells encara no han sortit de casa.', 'Los camellos aún no han salido de casa.', 'The camels haven’t left home yet.'] },
      { who: 'page', mood: 'calm', wait: 0.7, text: ['I ara volen botes.', 'Y ahora quieren botas.', 'And now they want boots.'] },
    ],
    ending: { present: ['En Pol ha obert el regal amb les botes posades. A les mans.', 'Pol ha abierto el regalo con las botas puestas. En las manos.', 'Pol opened his present with his boots on. On his hands.'], coal: ['Al sostre d’en Pol hi ha petjades de carbó. Del vint-i-vuit.', 'En el techo de Pol hay pisadas de carbón. Del veintiocho.', 'There are coal prints on Pol’s ceiling. Same size.'] },
  }
}

export default {
  id: 'camells', variants: 2,
  make: (v) => ({
    id: 'camells', title: ['Els camells ja han passat', 'Los camellos ya han pasado', 'The camels have already been'], who: ['pol'], seconds: 16,
    rooms: [
      { id: 'balcony', set: 'balcony', name: ['el balcó', 'el balcón', 'the balcony'], light: 'evening' },
      { id: 'kitchen', set: 'kitchen', name: ['la cuina', 'la cocina', 'the kitchen'], light: 'evening' },
    ],
    opening: [
      { who: 'pol', mood: 'swear', text: ['L’aigua ja no hi és.', 'El agua ya no está.', 'The water’s gone.'] },
      { who: 'pol', mood: 'excuse', wait: 0.4, text: ['Se l’han beguda els camells.', 'Se la han bebido los camellos.', 'The camels drank it.'] },
      { who: 'pol', mood: 'proud', wait: 0.3, text: ['Han vingut abans, a assajar.', 'Han venido antes, a ensayar.', 'They came early, to rehearse.'] },
    ],
    so: [
      { who: 'pol', mood: 'think', text: ['Això no fa olor de camell.', 'Eso no huele a camello.', 'That doesn’t smell of camel.'] },
      { who: 'pol', mood: 'smug', text: ['Per aquí no ha passat. M’ho hauria dit.', 'Por ahí no ha pasado. Me lo habría dicho.', 'He didn’t go that way. He’d have told me.'] },
      { who: 'pol', mood: 'sweet', text: ['Vol que l’hi dibuixi?', '¿Quiere que se lo dibuje?', 'Shall I draw it for you?'] },
    ],
    order: 'truth', ...(v ? made() : real()),
  }),
} satisfies CaseFile
