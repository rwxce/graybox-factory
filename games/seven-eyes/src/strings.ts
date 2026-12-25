import type { HeadId, T } from './types.ts'
export const S = {
  play: ['Comença', 'Empezar', 'Play'], resume: ['Continua', 'Continuar', 'Continue'], settings: ['Opcions', 'Opciones', 'Settings'], credits: ['Crèdits', 'Créditos', 'Credits'], back: ['Enrere', 'Atrás', 'Back'],
  nights: ['Nits', 'Noches', 'Nights'], pause: ['Pausa', 'Pausa', 'Pause'], toGame: ['Segueix', 'Seguir', 'Resume'], again: ['Repeteix la nit', 'Repetir la noche', 'Restart the night'], quit: ['Surt al títol', 'Salir al título', 'Quit to title'],
  music: ['Música', 'Música', 'Music'], sfx: ['Sons', 'Sonidos', 'Sounds'], mute: ['Silenci', 'Silencio', 'Mute'], reduced: ['Menys moviment', 'Menos movimiento', 'Reduced motion'], wait: ['El text m’espera', 'El texto me espera', 'Text waits for me'], pace: ['Temps per llegir', 'Tiempo para leer', 'Reading time'], lang: ['Llengua', 'Idioma', 'Language'],
  show: ['Mira això!', '¡Mira esto!', 'Look at this!'], point: ['Primer toca alguna cosa de l’escena', 'Primero toca algo de la escena', 'First tap something in the scene'], present: ['Regal', 'Regalo', 'Present'], coal: ['Carbó', 'Carbón', 'Coal'], hold: ['mantén premut', 'mantén pulsado', 'hold'],
  orders: ['Ordres reials', 'Órdenes reales', 'Royal orders'], eyes: ['ulls oberts', 'ojos abiertos', 'eyes open'], eyeTo: ['Ull a', 'Ojo en', 'Eye on'], time: ['El temps', 'El tiempo', 'Time'], run: ['Endavant', 'Adelante', 'Play the scene'], stop: ['Atura', 'Parar', 'Stop the scene'],
  when: ['Ara no s’hi veu res. I després… tampoc!', 'Ahora no se ve nada. Y luego… ¡tampoco!', 'Nothing to see right now. Nor later on!'],
  early: ['D’això encara no n’hem parlat.', 'De eso aún no hemos hablado.', 'We hadn’t got to that yet.'], again2: ['D’això ja n’hem parlat.', 'De eso ya hemos hablado.', 'We’ve been through that already.'],
  noProof: ['encara sense proves', 'aún sin pruebas', 'no proof yet'], blind: ['I la prova? A ull ho sap fer tothom.', '¿Y la prueba? A ojo sabe cualquiera.', 'And the proof? Anyone can guess.'],
  caseClosed: ['Cas tancat', 'Caso cerrado', 'Case closed'], excuses: ['coses comprovades', 'cosas comprobadas', 'claims checked'], nextCase: ['Que passi el següent', 'Que pase el siguiente', 'Next, please'], bySmell: ['A ull, sense proves', 'A ojo, sin pruebas', 'By eye, no proof'], wrongOne: ['Els Reis no hi estan d’acord', 'Los Reyes no están de acuerdo', 'The Kings disagree'],
  lens: ['La lupa', 'La lupa', 'Magnifying glass'],
  takeNougat: ['Un torronet? +1 ull', '¿Un turroncito? +1 ojo', 'Some nougat? +1 eye'],
  done: ['Ja no té res més a dir. Què li deixa?', 'Ya no tiene más que decir. ¿Qué le deja?', 'Nothing more to say. What will it be?'], says: ['Diu:', 'Dice:', 'Claim:'],
  tapOn: ['Toca per seguir', 'Toca para seguir', 'Tap to go on'], keyOn: ['Clica o prem Espai', 'Haz clic o pulsa Espacio', 'Click or press Space'],
  investigate: ['Investiguem!', '¡Investiguemos!', 'Let’s investigate!'], decide: ['A decidir!', '¡A decidir!', 'Time to decide!'], readAgain: ['Torna a llegir-ho', 'Volver a leerlo', 'Read it again'],
  noProofYet: ['Encara no tens cap prova!', '¡Aún no tienes ninguna prueba!', 'You have no proof yet!'], noProofCost: ['Si ho fas ara, perdràs un ull.', 'Si lo haces ahora, perderás un ojo.', 'If you do it now, you lose an eye.'],
  keepLooking: ['Segueixo buscant', 'Sigo buscando', 'Keep looking'], anyway: ['Ho faig igualment', 'Lo hago igualmente', 'Do it anyway'],
  moreLeft: ['encara queden proves', 'aún quedan pruebas', 'more proof to find'], nowPick: ['Mantén premut el regal o el carbó.', 'Mantén pulsado el regalo o el carbón.', 'Hold down the present or the coal.'],
  where: ['On mirem?', '¿Dónde miramos?', 'Where to look?'], moreRooms: ['Hi ha més habitacions! Toca-les i mira què hi passa.', '¡Hay más habitaciones! Tócalas y mira qué pasa.', 'There are more rooms! Tap one and see what happens.'], andHere: ['I aquí, què hi passava?', '¿Y aquí, qué pasaba?', 'And what was going on here?'],
} satisfies Record<string, T>
/** Over the big card, so that it is clear whose words they are. */
export const SAYS: Partial<Record<HeadId, T>> = {
  martina: ['La Martina diu:', 'Martina dice:', 'Martina says:'], nil: ['En Nil diu:', 'Nil dice:', 'Nil says:'], pol: ['En Pol diu:', 'Pol dice:', 'Pol says:'], queralt: ['La Queralt diu:', 'Queralt dice:', 'Queralt says:'],
  jan: ['En Jan diu:', 'Jan dice:', 'Jan says:'], bruna: ['La Bruna diu:', 'Bruna dice:', 'Bruna says:'], biel: ['En Biel diu:', 'Biel dice:', 'Biel says:'], aina: ['L’Aina diu:', 'Aina dice:', 'Aina says:'], marti: ['En Martí diu:', 'Martí dice:', 'Martí says:'],
  melcior: ['El rei Melcior diu:', 'El rey Melchor dice:', 'King Melchior says:'], gaspar: ['El rei Gaspar diu:', 'El rey Gaspar dice:', 'King Caspar says:'], baltasar: ['El rei Baltasar diu:', 'El rey Baltasar dice:', 'King Balthazar says:'],
}
