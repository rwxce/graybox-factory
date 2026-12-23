// The words between cases: the page, the orders, the nights, the morning. Catalan first; the others are written for the joke, not word by word.
import type { Line, T } from './types.ts'
const page = (ca: string, es: string, en: string, mood: Line['mood'] = 'calm', wait?: number): Line => ({ who: 'page', text: [ca, es, en], mood, ...(wait ? { wait } : {}) })

export const NIGHT_NAME: Record<number, T> = {
  1: ['Sant Esteve', 'San Esteban', 'Saint Stephen’s Day'], 2: ['Els Innocents', 'Los Inocentes', 'Innocents’ Day'], 3: ['Nit de Cap d’Any', 'Nochevieja', 'New Year’s Eve'], 4: ['Nit de Reis', 'Noche de Reyes', 'Three Kings’ Eve'],
}
export const NIGHT_DATE: Record<number, T> = { 1: ['26 de desembre', '26 de diciembre', '26 December'], 2: ['28 de desembre', '28 de diciembre', '28 December'], 3: ['31 de desembre', '31 de diciembre', '31 December'], 4: ['5 de gener', '5 de enero', '5 January'] }

/** What the page says when a night begins. The first one is all the teaching there is. */
export const INTRO: Record<number, readonly Line[]> = {
  1: [
    page('Bona nit, senyor Fumera. Patge reial. No us aixequeu.', 'Buenas noches, señor Fumera. Paje real. No os levantéis.', 'Good evening, Mr Fumera. Royal page. Don’t get up.', 'proud'),
    page('Els Reis arriben el dia sis. La canalla ja jura que s’ha portat bé.', 'Los Reyes llegan el día seis. Los críos ya juran que se han portado bien.', 'The Three Kings come on the sixth. The children already swear they were good.', 'calm'),
    page('Menteixen. Molt malament, per sort.', 'Mienten. Fatal, por suerte.', 'They lie. Very badly, luckily.', 'smug', 0.4),
    page('Però vós teniu set ulls i ho heu vist tot. Ensenyeu-los la prova.', 'Pero vos tenéis siete ojos y lo habéis visto todo. Enseñadles la prueba.', 'But you have seven eyes and saw everything. Show them the proof.', 'calm'),
    page('I després, regal o carbó.', 'Y luego, regalo o carbón.', 'And then: present, or coal.', 'calm'),
    page('Cada error, sutge als ulls. Els set tapats, i us tiro una galleda d’aigua.', 'Cada error, hollín en los ojos. Los siete tapados, y os echo un cubo de agua.', 'Each mistake: soot in your eyes. All seven full, and I throw a bucket of water.', 'calm'),
    page('Ho manen els Reis. A mi em sap greu.', 'Lo mandan los Reyes. A mí me da apuro.', 'The Kings’ orders. I do feel bad about it.', 'smile', 0.5),
  ],
  2: [
    page('Bona nit. Porto ordres noves. I una cosa a l’esquena, oi?', 'Buenas noches. Traigo órdenes nuevas. Y algo en la espalda, ¿verdad?', 'Good evening. New orders. And there’s something on my back, isn’t there?', 'nervous'),
    page('Sempre em toca a mi.', 'Siempre me toca a mí.', 'It’s always me.', 'sulk', 0.6),
  ],
  3: [
    page('Avui els Reis han estat generosos amb el calendari.', 'Hoy los Reyes han sido generosos con el calendario.', 'Tonight the Kings are being generous with the calendar.', 'calm'),
    page('Mireu els rellotges. I no accepteu raïm de ningú.', 'Mirad los relojes. Y no aceptéis uvas de nadie.', 'Watch the clocks. And take grapes from no one.', 'whisper'),
  ],
  4: [
    page('Última nit. Totes les ordres valen alhora.', 'Última noche. Todas las órdenes valen a la vez.', 'Last night. All the orders count at once.', 'calm'),
    page('No se les ha llegides ningú. Ho vaig dir. Ara raspallo camells.', 'No se las ha leído nadie. Lo dije. Ahora cepillo camellos.', 'Nobody has read them all. I said so. Now I brush camels.', 'sulk'),
  ],
}
export interface Order { night: number; picture: readonly string[]; text: T; note?: true }
export const ORDERS: readonly Order[] = [
  { night: 1, picture: ['ord-lie', 'ord-coal', 'ord-truth', 'ord-gift'], text: ['Mentida: carbó. Veritat: regal. No és tan difícil.', 'Mentira: carbón. Verdad: regalo. No es tan difícil.', 'Lie: coal. Truth: present. It isn’t that hard.'] },
  { night: 2, picture: ['ord-llufa', 'ord-gift'], text: ['Les bromes valen, si la víctima porta llufa a l’esquena.', 'Las bromas valen si la víctima lleva un monigote en la espalda.', 'Pranks are allowed if the victim has a paper man stuck on their back.'] },
  { night: 2, picture: ['ord-hush', 'ord-gift'], text: ['Qui menteix per protegir algú, o per amagar una bona obra: regal.', 'Quien miente para proteger a alguien, o para esconder una buena obra: regalo.', 'Lying to protect someone, or to hide a good deed: present.'] },
  { night: 3, picture: ['ord-clock', 'ord-gift'], text: ['Tot el que passa abans de les dotze és de l’any passat. Caducat: regal.', 'Lo que pasa antes de las doce es del año pasado. Caducado: regalo.', 'Whatever happens before midnight is last year’s. Expired: present.'] },
  { night: 4, picture: [], note: true, text: ['Estem carregant els camells. Decidiu vós.', 'Estamos cargando los camellos. Decidid vos.', 'We are loading the camels. You decide.'] },
]
export const BUCKET: readonly Line[] = [page('Set ulls tancats.', 'Siete ojos cerrados.', 'Seven eyes shut.', 'calm'), page('Sap greu, eh.', 'Lo siento, ¿eh?', 'This hurts me too.', 'smile', 0.7)]
export const AFTER_BUCKET: readonly Line[] = [page('Els que vau encertar ja són al llit. Els altres… tornen a fer cua.', 'Los que acertasteis ya están en la cama. Los demás… vuelven a hacer cola.', 'The ones you got right are in bed. The others… are queuing again.', 'calm')]
/** Whoever has to come back knows they are coming back. */
export const BACK_AGAIN: T = ['Hola. Soc jo un altre cop.', 'Hola. Soy yo otra vez.', 'Hello. It’s me again.']
export const W = {
  tagline: ['En Fumera ho sap', 'Fumera lo sabe', 'The chimney knows'], night: ['Nit', 'Noche', 'Night'], start: ['Que passi el primer', 'Que pase el primero', 'First one, please'], understood: ['Entesos', 'Entendido', 'Understood'],
  nightDone: ['Nit tancada', 'Noche terminada', 'Night over'], toNext: ['A la nit següent', 'A la noche siguiente', 'To the next night'], toMorning: ['Es fa de dia', 'Se hace de día', 'Morning comes'],
  goOn: ['Continua', 'Seguir', 'Go on'],
  gold: ['Segell d’or: cap error.', 'Sello de oro: ni un error.', 'Gold seal: not one mistake.'], silver: ['Segell de plata: un error.', 'Sello de plata: un error.', 'Silver seal: one mistake.'], wax: ['Segell de cera. Fa olor de torró.', 'Sello de cera. Huele a turrón.', 'Wax seal. It smells of nougat.'], waxPlain: ['Segell de cera. Aguanta.', 'Sello de cera. Aguanta.', 'Wax seal. It holds.'],
  newGame: ['Comença de nou', 'Empezar de nuevo', 'Start over'], sure: ['Hi ha una partida a mitges. Si comences de nou, es perd.', 'Hay una partida a medias. Si empiezas de nuevo, se pierde.', 'You have a game in progress. Start over and you lose it.'],
  morning: ['El matí de Reis', 'La mañana de Reyes', 'Three Kings’ Morning'], end: ['Fi', 'Fin', 'The end'], thanks: ['Gràcies per mirar-hi de prop.', 'Gracias por mirar de cerca.', 'Thank you for looking closely.'], skip: ['Toca per seguir', 'Toca para seguir', 'Tap to go on'],
  creditsText: ['Joc fet a Graybox Factory. Dibuixos fets amb IA i pintats per codi; veus, música i sons sintetitzats. «El desembre congelat» és una nadala tradicional catalana. Tipografies: Grandstander i Londrina Solid (OFL). En Fumera, la llufa, el tió, l’home dels nassos i els Reis són de tothom.', 'Juego hecho en Graybox Factory. Dibujos hechos con IA y pintados por código; voces, música y sonidos sintetizados. «El desembre congelat» es un villancico tradicional catalán. Tipografías: Grandstander y Londrina Solid (OFL). Fumera, la llufa, el tió, el hombre de las narices y los Reyes son de todos.', 'Made at Graybox Factory. Drawings made with AI and dressed by code; voices, music and sounds are synthesised. “El desembre congelat” is a traditional Catalan carol. Type: Grandstander and Londrina Solid (OFL). En Fumera, the llufa, the tió, the man of the noses and the Three Kings belong to everyone.'],
  keys: ['Arrossega l’escena: mous el temps. Toca una cosa: l’assenyales. Mantén premut: regal o carbó.', 'Arrastra la escena: mueves el tiempo. Toca algo: lo señalas. Mantén pulsado: regalo o carbón.', 'Drag the scene to move time. Tap a thing to point at it. Hold to give a present or coal.'],
} satisfies Record<string, T>
