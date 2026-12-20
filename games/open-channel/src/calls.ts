// Strangers on the radio. Each run, some of them are who they say and some are not; which ones is random.
// You judge each call the way the wall sheet tells you: ask the time, and listen to how it ends. A real voice ends
// with the click of the mic. The other one breathes after it, and its answer is wrong in one of four ways.
// Trusting the wrong voice brings it to the cabin; cutting off a real one leaves someone alone in the snow.
import type { Who } from './lines'
import { langIndex } from './strings'

type T3 = [string, string, string]
export type Caller = { id: string; who: Who; ch: number; intro: T3; ask: T3; trust: T3; risk: 'door' | 'power' | 'where' }
export const CALLERS: Caller[] = [
  {
    id: 'patrol', who: 'patrol', ch: 1, risk: 'door',
    intro: ['Repetidor del Coll, aquí la patrulla de muntanya. Fem la ronda per la pista.', 'Repetidor del Coll, aquí la patrulla de montaña. Hacemos la ronda por la pista.', 'Coll relay, mountain patrol here. We’re doing our round on the track.'],
    ask: ['Encén el llum de fora i deixa la porta oberta, que pugem a escalfar-nos.', 'Enciende la luz de fuera y deja la puerta abierta, que subimos a calentarnos.', 'Put the outside light on and leave the door open, we’re coming up to warm up.'],
    trust: ['Rebut. Encenc el llum i deixo la porta oberta.', 'Recibido. Enciendo la luz y dejo la puerta abierta.', 'Copy. Light on, door open.'],
  },
  {
    id: 'grid', who: 'grid', ch: 6, risk: 'power',
    intro: ['Repetidor del Coll, aquí manteniment de la companyia. Veiem un consum estrany al vostre generador.', 'Repetidor del Coll, aquí mantenimiento de la compañía. Vemos un consumo extraño en vuestro generador.', 'Coll relay, grid maintenance here. We’re seeing an odd load on your generator.'],
    ask: ['Atura’l un minut, que fem una prova des d’aquí.', 'Páralo un minuto, que hacemos una prueba desde aquí.', 'Shut it down for a minute, we’ll run a test from here.'],
    trust: ['D’acord. L’aturo un minut.', 'De acuerdo. Lo paro un minuto.', 'All right. Shutting it down for a minute.'],
  },
  {
    id: 'refuge', who: 'marc', ch: 8, risk: 'where',
    intro: ['Repetidor, aquí el refugi de baix. Sóc en Marc, el guarda. Tinc un excursionista amb hipotèrmia.', 'Repetidor, aquí el refugio de abajo. Soy Marc, el guarda. Tengo un excursionista con hipotermia.', 'Relay, this is the lower hut. Marc, the warden. I’ve got a walker with hypothermia.'],
    ask: ['Digue’m exactament on és la cabana. I si hi ets sol.', 'Dime exactamente dónde está la cabaña. Y si estás solo.', 'Tell me exactly where the cabin is. And whether you’re alone.'],
    trust: ['Som al coll, a la cabana de la torre. Sóc sol.', 'Estamos en el puerto, en la cabaña de la torre. Estoy solo.', 'Top of the pass, the cabin by the tower. I’m alone.'],
  },
]
export const ASK: T3 = ['Identifica’t. Quina hora tens?', 'Identifícate. ¿Qué hora tienes?', 'Identify yourself. What time have you got?']
export const CUT: T3 = ['Aquest canal no és segur. Corto.', 'Este canal no es seguro. Corto.', 'This channel isn’t safe. Out.']
export const TELLS = ['time', 'name', 'echo', 'see'] as const
export type Tell = typeof TELLS[number]
export const answer = (time: string): T3 => [`Tinc les ${time}. Corto.`, `Tengo las ${time}. Corto.`, `I’ve got ${time}. Over.`]
export const wrongName = (time: string): T3 => [`Tinc les ${time}. Per què ho preguntes, Aleix?`, `Tengo las ${time}. ¿Por qué lo preguntas, Aleix?`, `I’ve got ${time}. Why do you ask, Aleix?`]
export const sees: T3 = ['La mateixa que el rellotge de la paret. El tens just davant, damunt la porta.', 'La misma que el reloj de la pared. Lo tienes justo delante, encima de la puerta.', 'Same as the clock on your wall. It’s right in front of you, above the door.']
export const OUTCOME = {
  trustReal: ['Bé. Hi ha algú més despert aquesta nit.', 'Bien. Hay alguien más despierto esta noche.', 'Good. Someone else is awake tonight.'] as T3,
  cutReal: ['Ha callat. I si era de debò?', 'Se ha callado. ¿Y si era de verdad?', 'Silence. What if they were real?'] as T3,
  trustFake: ['Respirava, després del clic. No era qui deia. Ara sap on sóc.', 'Respiraba, después del clic. No era quien decía. Ahora sabe dónde estoy.', 'It breathed, after the click. It wasn’t who it said. Now it knows where I am.'] as T3,
  cutFake: ['…D’acord.', '…Vale.', '…All right.'] as T3,
  cutFakeThought: ['Això no era la patrulla. Ni ningú.', 'Eso no era nadie de verdad.', 'That wasn’t anyone real.'] as T3,
}
export const tr = (t: T3) => t[langIndex]

// Which of tonight's three callers are false, and how each false one gives itself away. At least one of each.
export function deal() {
  const fakes = [true, false, Math.random() < 0.5].sort(() => Math.random() - 0.5)
  const tells = TELLS.slice().sort(() => Math.random() - 0.5)
  const order = [0, 1, 2].sort(() => Math.random() - 0.5)
  return { fakes, tells: fakes.map((_, i) => tells[i]), order }
}
