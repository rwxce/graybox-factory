import type { T } from './types.ts'
export const S = {
  play: ['Comença', 'Empezar', 'Play'], resume: ['Continua', 'Continuar', 'Continue'], settings: ['Opcions', 'Opciones', 'Settings'], credits: ['Crèdits', 'Créditos', 'Credits'], back: ['Enrere', 'Atrás', 'Back'],
  nights: ['Nits', 'Noches', 'Nights'], pause: ['Pausa', 'Pausa', 'Pause'], toGame: ['Segueix', 'Seguir', 'Resume'], again: ['Repeteix la nit', 'Repetir la noche', 'Restart the night'], quit: ['Surt al títol', 'Salir al título', 'Quit to title'],
  music: ['Música', 'Música', 'Music'], sfx: ['Sons', 'Sonidos', 'Sounds'], mute: ['Silenci', 'Silencio', 'Mute'], reduced: ['Menys moviment', 'Menos movimiento', 'Reduced motion'], wait: ['El text m’espera', 'El texto me espera', 'Text waits for me'], pace: ['Temps per llegir', 'Tiempo para leer', 'Reading time'], lang: ['Llengua', 'Idioma', 'Language'],
  show: ['Mira això!', '¡Mira esto!', 'Look at this!'], point: ['Primer toca alguna cosa de l’escena', 'Primero toca algo de la escena', 'First tap something in the scene'], present: ['Regal', 'Regalo', 'Present'], coal: ['Carbó', 'Carbón', 'Coal'], hold: ['mantén premut', 'mantén pulsado', 'hold'],
  orders: ['Ordres reials', 'Órdenes reales', 'Royal orders'], eyes: ['ulls oberts', 'ojos abiertos', 'eyes open'], eyeTo: ['Ull a', 'Ojo en', 'Eye on'], time: ['El temps', 'El tiempo', 'Time'], run: ['Endavant', 'Adelante', 'Play the scene'], stop: ['Atura', 'Parar', 'Stop the scene'],
  early: ['D’això encara no n’hem parlat.', 'De eso aún no hemos hablado.', 'We hadn’t got to that yet.'], again2: ['D’això ja n’hem parlat.', 'De eso ya hemos hablado.', 'We’ve been through that already.'],
  noProof: ['encara sense proves', 'aún sin pruebas', 'no proof yet'], blind: ['I la prova? A ull ho sap fer tothom.', '¿Y la prueba? A ojo sabe cualquiera.', 'And the proof? Anyone can guess.'],
  caseClosed: ['Cas tancat', 'Caso cerrado', 'Case closed'], excuses: ['coses comprovades', 'cosas comprobadas', 'claims checked'], nextCase: ['Que passi el següent', 'Que pase el siguiente', 'Next, please'], bySmell: ['A ull, sense proves', 'A ojo, sin pruebas', 'By eye, no proof'], wrongOne: ['Els Reis no hi estan d’acord', 'Los Reyes no están de acuerdo', 'The Kings disagree'],
  lens: ['La lupa', 'La lupa', 'Magnifying glass'],
  takeNougat: ['Un torronet? +1 ull', '¿Un turroncito? +1 ojo', 'Some nougat? +1 eye'],
  done: ['Ja no té res més a dir. Què li deixa?', 'Ya no tiene más que decir. ¿Qué le deja?', 'Nothing more to say. What will it be?'], says: ['Diu:', 'Dice:', 'Claim:'],
} satisfies Record<string, T>
