// Every word of the interface in Catalan, Spanish and English. The language comes from the Graybox Factory home
// page (the path or the saved choice), then the browser.
const ca = {
  tagline: 'Un torn de nit al repetidor del Coll',
  intro: 'Ets l’Aleix. En Jan no s’ha presentat i et toca cobrir el torn tot sol.',
  start: 'Comença la cinta', resume: 'Continua · {c}', restart: 'Comença de nou', pause: 'Pausa', sound: 'So', back: 'Torna',
  chapters: ['Pròleg', '1. Arribada', '2. Rutina', '3. El bosc', '4. La veu', '5. La crida', '6. L’alba'],
  places: { track: 'Pista forestal', cabin: 'Cabana', shed: 'Cobert', path: 'Camí de la torre', tower: 'Torre', camp: 'Campament', stream: 'Riera', bridge: 'Pont', refuge: 'Refugi', desk: 'Cabana' },
  who: { jan: 'ALEIX', bruno: 'BRUNO', pau: 'PAU', v7: 'CANAL 7', guide: 'RÀDIO DE MÀ', ona: 'CANAL 5', patrol: 'PATRULLA', beacon: 'CANAL 2', relief: 'A FORA', whisper: 'RÀDIO', grid: 'CANAL 6', marc: 'CANAL 8' },
  use: 'Fes servir', hold: 'Mantén', talk: 'Parla', lookUp: 'Aixeca la vista', stand: 'Aixeca’t', tune: 'Sintonitza', torch: 'Llanterna', phone: 'Mòbil', volume: 'Volum', mark: 'Marca',
  act: {
    door: 'Obre la porta', doorClose: 'Tanca la porta', dinner: 'Mira el plat', coat: 'Mira l’abric', rules: 'Llegeix el full', shedDoor: 'Obre el cobert', can: 'Omple el dipòsit', generator: 'Estira la corda',
    book: 'Llegeix la llibreta', radio: 'Seu a la ràdio', coffee: 'Fes cafè', cup: 'Agafa la tassa', station: 'Llegeix l’estació', handheld: 'Agafa la ràdio de mà', tent: 'Mira dins la tenda', chair: 'Mira la cadira',
    box: 'Rearma la caixa', write: 'Escriu el registre', junction: 'Connecta el cable', tin: 'Obre la capsa', drum: 'Omple la garrafa', bunk: 'Mira el llit', car: 'Mira el cotxe', hut: 'Entra al refugi', desk: 'Amaga’t sota la taula', mycar: 'Puja al cotxe', off: 'Apaga la ràdio', footprints: 'Mira les petjades', barrier: 'Mira la barrera',
  },
  obj: {
    walk: 'Passa per la dreta de la barrera i segueix les balises', enter: 'Entra a la cabana', keys: 'Busca les claus del cobert', rules: 'Llegeix les instruccions de la paret', power: 'Engega el generador', fuel: 'Omple el generador', pull: 'Engega’l',
    phone: 'Escriu a la Teresa (Q)', book: 'Llegeix la llibreta d’en Jan', check: 'Prova la ràdio: busca el canal 2', coffee: 'Fes cafè', weather: 'Pren les dades de l’estació meteorològica', log: 'Apunta el registre a la llibreta',
    listen: 'Contesta la ràdio', cup: 'Agafa el cafè', handheld: 'Agafa la ràdio de mà', tower: 'Ves a la torre', box: 'Rearma la caixa de la torre', book4: 'Escriu el registre de la 01:00', gen: 'Torna a engegar el generador',
    back: 'Torna a la taula', book5: 'Escriu el registre de les 03:00', hut: 'Ves al refugi del pont', home: 'Torna a la cabana', wait: 'Espera a la ràdio', hide: 'Amaga’t', volume: 'Abaixa el volum a les palpentes',
    leave: 'Ves al teu cotxe, a la barrera', cable: 'Segueix el cable fins a la caixa de connexions', drum: 'Omple la garrafa al bidó de darrere el cobert', dinner: 'Mira què hi ha a la taula', holdOut: 'Espera la patrulla', open: 'Obre la porta', car: 'Mira el cotxe del pont', mark: 'Troba què ha canviat a la cabana i marca-ho (R)', homeBack: 'Torna a la cabana. No et giris. No t’aturis.', follow: 'Ves a la torre. Mira enrere amb la llum de tant en tant.',
  },
  keys: 'WASD camina · ratolí mira · E fes servir · R marca un canvi · F llanterna · Q mòbil · Esc pausa',
  touchHelp: 'Esquerra: camina. Dreta: mira. Toca per fer servir.',
  dial: 'A D o arrossega: sintonitza · W o E: aixeca la vista',
  hideHelp: 'Roda del ratolí avall o S: abaixa · amunt o W: apuja',
  send: 'Envia', delivered: 'Lliurat', teresa: 'Teresa', close: 'Tanca',
  endings: {
    drive: ['MARXAR', 'Al retrovisor, el llum de la finestra del repetidor encara és encès.'],
    hold: ['AGUANTAR', 'El relleu truca a la porta molta estona. Ningú no obre.'],
    door: ['OBRIR LA PORTA', 'Les petjades de la neu surten, no entren. Són del teu número.'],
  },
  shut: 'El repetidor del Coll fa dos anys que és tancat.',
  tapeEnd: 'FINAL DE LA CINTA',
  again: 'Torna a veure la cinta',
  logHead: 'REGISTRE D’EN JAN',
  why: {
    head: 'T’HA TROBAT', rule: 'LA REGLA',
    missed: { chair: 'La cadira del davant s’havia girat cap a la paret.', shed: 'La porta del cobert s’havia obert.', light: 'Hi havia un llum entre els arbres.', coat: 'L’abric del penjador ja no hi era.', print: 'Hi havia una mà marcada al vidre de la finestra.', boots: 'Unes botes que no són teves, al costat de la porta.', ajar: 'La porta de la cabana s’havia entreobert.', clock: 'El rellotge anava enrere.', watcher: 'Hi havia algú dret a fora, mirant per la finestra.' },
    unmarked: 'No ho vas marcar.',
    wrong: 'Vas marcar coses que no havien canviat. Cada error també l’acosta.',
    radio: 'Vas creure una veu falsa a la ràdio. Ara sabia on eres.',
    cabin: 'Cada canvi que deixes sense marcar el fa venir. Quan aixequis la vista de la ràdio, busca què no és com abans, mira-ho i prem R.',
    stalk: 'Només es mou quan no el mires. L’has deixat massa estona fora de la llum.',
    stalkRule: 'Mira enrere sovint i mantén-lo dins la llum de la llanterna.',
    turn: 'T’has girat quan era massa a prop.',
    slow: 'T’has aturat. T’ha atrapat per darrere.',
    backRule: 'De tornada: no et giris i no t’aturis.',
  },
  caught: 'REBOBINANT',
  saved: 'Capítol desat',
  months: 'GEN',
}
type Copy = typeof ca

const es: Copy = {
  tagline: 'Un turno de noche en el repetidor del Coll',
  intro: 'Eres Aleix. Jan no se ha presentado y te toca cubrir el turno a solas.',
  start: 'Empieza la cinta', resume: 'Continúa · {c}', restart: 'Empezar de nuevo', pause: 'Pausa', sound: 'Sonido', back: 'Volver',
  chapters: ['Prólogo', '1. Llegada', '2. Rutina', '3. El bosque', '4. La voz', '5. La llamada', '6. El alba'],
  places: { track: 'Pista forestal', cabin: 'Cabaña', shed: 'Cobertizo', path: 'Camino de la torre', tower: 'Torre', camp: 'Campamento', stream: 'Arroyo', bridge: 'Puente', refuge: 'Refugio', desk: 'Cabaña' },
  who: { jan: 'ALEIX', bruno: 'BRUNO', pau: 'PAU', v7: 'CANAL 7', guide: 'RADIO DE MANO', ona: 'CANAL 5', patrol: 'PATRULLA', beacon: 'CANAL 2', relief: 'FUERA', whisper: 'RADIO', grid: 'CANAL 6', marc: 'CANAL 8' },
  use: 'Usar', hold: 'Mantén', talk: 'Habla', lookUp: 'Levanta la vista', stand: 'Levántate', tune: 'Sintoniza', torch: 'Linterna', phone: 'Móvil', volume: 'Volumen', mark: 'Marca',
  act: {
    door: 'Abre la puerta', doorClose: 'Cierra la puerta', dinner: 'Mira el plato', coat: 'Mira el abrigo', rules: 'Lee la hoja', shedDoor: 'Abre el cobertizo', can: 'Llena el depósito', generator: 'Tira de la cuerda',
    book: 'Lee la libreta', radio: 'Siéntate a la radio', coffee: 'Haz café', cup: 'Coge la taza', station: 'Lee la estación', handheld: 'Coge la radio de mano', tent: 'Mira dentro de la tienda', chair: 'Mira la silla',
    box: 'Rearma la caja', write: 'Escribe el registro', junction: 'Conecta el cable', tin: 'Abre la caja', drum: 'Llena la garrafa', bunk: 'Mira la cama', car: 'Mira el coche', hut: 'Entra en el refugio', desk: 'Escóndete bajo la mesa', mycar: 'Sube al coche', off: 'Apaga la radio', footprints: 'Mira las huellas', barrier: 'Mira la barrera',
  },
  obj: {
    walk: 'Pasa por la derecha de la barrera y sigue las balizas', enter: 'Entra en la cabaña', keys: 'Busca las llaves del cobertizo', rules: 'Lee las instrucciones de la pared', power: 'Arranca el generador', fuel: 'Llena el generador', pull: 'Arráncalo',
    phone: 'Escribe a Teresa (Q)', book: 'Lee la libreta de Jan', check: 'Prueba la radio: busca el canal 2', coffee: 'Haz café', weather: 'Toma los datos de la estación meteorológica', log: 'Apunta el registro en la libreta',
    listen: 'Contesta la radio', cup: 'Coge el café', handheld: 'Coge la radio de mano', tower: 'Ve a la torre', box: 'Rearma la caja de la torre', book4: 'Escribe el registro de la 01:00', gen: 'Vuelve a arrancar el generador',
    back: 'Vuelve a la mesa', book5: 'Escribe el registro de las 03:00', hut: 'Ve al refugio del puente', home: 'Vuelve a la cabaña', wait: 'Espera junto a la radio', hide: 'Escóndete', volume: 'Baja el volumen a tientas',
    leave: 'Ve a tu coche, en la barrera', cable: 'Sigue el cable hasta la caja de conexiones', drum: 'Llena la garrafa en el bidón de detrás del cobertizo', dinner: 'Mira qué hay en la mesa', holdOut: 'Espera a la patrulla', open: 'Abre la puerta', car: 'Mira el coche del puente', mark: 'Encuentra qué ha cambiado en la cabaña y márcalo (R)', homeBack: 'Vuelve a la cabaña. No te gires. No te pares.', follow: 'Ve a la torre. Mira atrás con la luz de vez en cuando.',
  },
  keys: 'WASD camina · ratón mira · E usar · R marca un cambio · F linterna · Q móvil · Esc pausa',
  touchHelp: 'Izquierda: camina. Derecha: mira. Toca para usar.',
  dial: 'A D o arrastra: sintoniza · W o E: levanta la vista',
  hideHelp: 'Rueda del ratón abajo o S: baja · arriba o W: sube',
  send: 'Enviar', delivered: 'Entregado', teresa: 'Teresa', close: 'Cerrar',
  endings: {
    drive: ['IRSE', 'En el retrovisor, la luz de la ventana del repetidor sigue encendida.'],
    hold: ['AGUANTAR', 'El relevo llama a la puerta mucho rato. Nadie abre.'],
    door: ['ABRIR LA PUERTA', 'Las huellas en la nieve salen, no entran. Son de tu número.'],
  },
  shut: 'El repetidor del Coll lleva dos años cerrado.',
  tapeEnd: 'FIN DE LA CINTA',
  again: 'Vuelve a ver la cinta',
  logHead: 'REGISTRO DE JAN',
  why: {
    head: 'TE HA ENCONTRADO', rule: 'LA REGLA',
    missed: { chair: 'La silla de enfrente se había girado hacia la pared.', shed: 'La puerta del cobertizo se había abierto.', light: 'Había una luz entre los árboles.', coat: 'El abrigo del perchero ya no estaba.', print: 'Había una mano marcada en el cristal de la ventana.', boots: 'Unas botas que no son tuyas, junto a la puerta.', ajar: 'La puerta de la cabaña se había entreabierto.', clock: 'El reloj iba hacia atrás.', watcher: 'Había alguien de pie fuera, mirando por la ventana.' },
    unmarked: 'No lo marcaste.',
    wrong: 'Marcaste cosas que no habían cambiado. Cada error también lo acerca.',
    radio: 'Creíste a una voz falsa en la radio. Ahora sabía dónde estabas.',
    cabin: 'Cada cambio que dejas sin marcar lo hace venir. Cuando levantes la vista de la radio, busca qué no está como antes, míralo y pulsa R.',
    stalk: 'Solo se mueve cuando no lo miras. Lo has dejado demasiado tiempo fuera de la luz.',
    stalkRule: 'Mira atrás a menudo y mantenlo dentro de la luz de la linterna.',
    turn: 'Te has girado cuando estaba demasiado cerca.',
    slow: 'Te has parado. Te ha atrapado por detrás.',
    backRule: 'De vuelta: no te gires y no te pares.',
  },
  caught: 'REBOBINANDO',
  saved: 'Capítulo guardado',
  months: 'ENE',
}

const en: Copy = {
  tagline: 'A night shift at the Coll relay',
  intro: 'You’re Aleix. Jan never showed up. You’re covering the night shift alone.',
  start: 'Play the tape', resume: 'Continue · {c}', restart: 'Start again', pause: 'Paused', sound: 'Sound', back: 'Back',
  chapters: ['Prologue', '1. Arrival', '2. Routine', '3. The forest', '4. The voice', '5. The call', '6. Dawn'],
  places: { track: 'Forest track', cabin: 'Cabin', shed: 'Shed', path: 'Tower path', tower: 'Tower', camp: 'Camp', stream: 'Stream', bridge: 'Bridge', refuge: 'Refuge', desk: 'Cabin' },
  who: { jan: 'ALEIX', bruno: 'BRUNO', pau: 'PAU', v7: 'CHANNEL 7', guide: 'HANDHELD', ona: 'CHANNEL 5', patrol: 'PATROL', beacon: 'CHANNEL 2', relief: 'OUTSIDE', whisper: 'RADIO', grid: 'CHANNEL 6', marc: 'CHANNEL 8' },
  use: 'Use', hold: 'Hold', talk: 'Talk', lookUp: 'Look up', stand: 'Stand up', tune: 'Tune', torch: 'Torch', phone: 'Phone', volume: 'Volume', mark: 'Mark',
  act: {
    door: 'Open the door', doorClose: 'Close the door', dinner: 'Look at the plate', coat: 'Check the coat', rules: 'Read the sheet', shedDoor: 'Open the shed', can: 'Fill the tank', generator: 'Pull the cord',
    book: 'Read the logbook', radio: 'Sit at the radio', coffee: 'Make coffee', cup: 'Take the cup', station: 'Read the station', handheld: 'Take the handheld', tent: 'Look in the tent', chair: 'Look at the chair',
    box: 'Reset the box', write: 'Write the log', junction: 'Reconnect the cable', tin: 'Open the tin', drum: 'Fill the can', bunk: 'Look at the bunk', car: 'Check the car', hut: 'Go into the hut', desk: 'Hide under the desk', mycar: 'Get in the car', off: 'Switch the radio off', footprints: 'Look at the footprints', barrier: 'Look at the barrier',
  },
  obj: {
    walk: 'Pass the gate on the right and follow the markers', enter: 'Go into the cabin', keys: 'Find the shed keys', rules: 'Read the sheet on the wall', power: 'Start the generator', fuel: 'Fill the generator', pull: 'Start it',
    phone: 'Text Teresa (Q)', book: 'Read Jan’s logbook', check: 'Check the radio: find channel 2', coffee: 'Make coffee', weather: 'Read the weather station', log: 'Write the log in the logbook',
    listen: 'Answer the radio', cup: 'Take the coffee', handheld: 'Take the handheld', tower: 'Go to the tower', box: 'Reset the box at the tower', book4: 'Write the 01:00 log', gen: 'Restart the generator',
    back: 'Go back to the desk', book5: 'Write the 03:00 log', hut: 'Go to the hut by the bridge', home: 'Go back to the cabin', wait: 'Wait by the radio', hide: 'Hide', volume: 'Turn the volume down by feel',
    leave: 'Go to your car at the barrier', cable: 'Follow the cable to the junction box', drum: 'Fill the can at the drum behind the shed', dinner: 'See what’s on the table', holdOut: 'Wait for the patrol', open: 'Open the door', car: 'Check the car by the bridge', mark: 'Find what changed in the cabin and mark it (R)', homeBack: 'Go back to the cabin. Don’t turn round. Don’t stop.', follow: 'Go to the tower. Look back with the torch now and then.',
  },
  keys: 'WASD walk · mouse look · E use · R mark a change · F torch · Q phone · Esc pause',
  touchHelp: 'Left: walk. Right: look. Tap to use.',
  dial: 'A D or drag: tune · W or E: look up',
  hideHelp: 'Mouse wheel down or S: lower · up or W: raise',
  send: 'Send', delivered: 'Delivered', teresa: 'Teresa', close: 'Close',
  endings: {
    drive: ['DRIVE AWAY', 'In the mirror, the lamp in the relay window is still on.'],
    hold: ['HOLD OUT', 'The relief knocks for a long time. Nobody opens.'],
    door: ['OPEN THE DOOR', 'The footprints in the snow lead out, not in. They are your size.'],
  },
  shut: 'The Coll relay has been shut for two years.',
  tapeEnd: 'END OF TAPE',
  again: 'Watch the tape again',
  logHead: 'JAN’S LOG',
  why: {
    head: 'IT FOUND YOU', rule: 'THE RULE',
    missed: { chair: 'The other chair had turned to face the wall.', shed: 'The shed door had swung open.', light: 'There was a light between the trees.', coat: 'The coat on the peg was gone.', print: 'There was a handprint on the window.', boots: 'Boots that aren’t yours, by the door.', ajar: 'The cabin door had come ajar.', clock: 'The clock was running backwards.', watcher: 'Someone was standing outside, looking in at the window.' },
    unmarked: 'You didn’t mark it.',
    wrong: 'You marked things that hadn’t changed. Every mistake brings it closer too.',
    radio: 'You believed a false voice on the radio. It knew where you were.',
    cabin: 'Every change you leave unmarked calls it in. When you look up from the radio, find what isn’t how it was, look at it and press R.',
    stalk: 'It only moves while you don’t look. You left it out of the light too long.',
    stalkRule: 'Look back often and keep it in the torch beam.',
    turn: 'You turned round while it was too close.',
    slow: 'You stopped. It caught you from behind.',
    backRule: 'On the way back: don’t turn round and don’t stop.',
  },
  caught: 'REWINDING',
  saved: 'Chapter saved',
  months: 'JAN',
}

function language(): 'ca' | 'es' | 'en' {
  const route = location.pathname.match(/\/(en|es|ca)\/open-channel\//)?.[1]
  if (route === 'en' || route === 'es' || route === 'ca') return route
  const query = new URLSearchParams(location.search).get('lang')
  if (query === 'en' || query === 'es' || query === 'ca') return query
  let saved = ''
  try { saved = localStorage.getItem('make-games-ai:lang') ?? '' } catch {}
  for (const candidate of [saved, ...(navigator.languages ?? []), navigator.language]) {
    const code = candidate?.toLowerCase().split('-')[0]
    if (code === 'ca' || code === 'en' || code === 'es') return code
  }
  return 'en'
}
export const lang = language()
export const langIndex = { ca: 0, es: 1, en: 2 }[lang]
export const copy: Copy = { ca, es, en }[lang]
