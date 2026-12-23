// Every word the player reads, in Catalan, Spanish and English.
const ca = {
  tagline: 'La llum de sota',
  intro: 'Quatre balises apagades entre la superfície i el fons d’una fossa. Baixa-hi llum.',
  start: 'Submergeix-te', resume: 'Continua', restart: 'Torna a començar', again: 'Torna-hi', journal: 'Quadern', back: 'Enrere', pause: 'Pausa', sound: 'So', free: 'Segueix explorant',
  zones: ['L’escull', 'El crepuscle', 'La mitjanit', 'L’abisme'],
  hull: 'Casc', power: 'Bateria', limit: 'límit', flares: 'Bengales',
  goalBeacon: 'Encén la balisa {n}', goalRise: 'Segueix-lo cap amunt', goalDone: 'Fossa encesa', pearls: 'perles',
  hold: 'Mantén {k} per encendre la balisa', need: 'Falten {n} perles de llum',
  scanning: 'Escanejant', newSpecies: 'Espècie nova', unknown: 'Sense escanejar', capsule: 'Càpsula recuperada', unlockBoost: 'Turbo activat', unlockFlares: 'Bengales carregades', pressure: 'Pressió! Puja', hunted: 'T’ha vist', lampOff: 'Focus apagat', towed: 'Remolcat fins a l’última balisa', saved: 'Posició desada',
  keys: [['W S', 'Endavant i enrere'], ['A D', 'Gira'], ['Espai / C', 'Puja i baixa'], ['Maj', 'Turbo'], ['L', 'Focus'], ['F', 'Bengala'], ['R', 'Sonar'], ['E', 'Encén la balisa'], ['Esc', 'Pausa'], ['Ratolí', 'Gira i apunta amunt o avall']],
  touch: 'Arrossega l’esquerra per navegar. A la dreta: pujar, baixar i eines. Acosta’t a una balisa amb prou perles i s’encén sola.',
  up: 'Puja', down: 'Baixa', boost: 'Turbo', lamp: 'Focus', flare: 'Bengala', sonar: 'Sonar',
  stats: { time: 'Temps', pearls: 'Perles', species: 'Espècies', capsules: 'Càpsules', rank: 'Rang' },
  ranks: ['Espurna', 'Fanal', 'Far de la fossa', 'Llegenda abissal'],
  endTitle: 'A la superfície', endText: 'La fossa torna a tenir llum. I alguna cosa enorme t’ha acompanyat fins a dalt.',
  radioName: 'Nura · Estació Far',
  radio: {
    start: 'Fanal, aquí Far. Hi ha quatre balises apagades entre tu i el fons. Recull perles de llum i encén-les.',
    pearl: 'Això és plàncton de llum. Les balises en mengen. Agafa’n tantes com puguis.',
    need: 'A aquesta balisa li falten perles. Busca’n més pels voltants.',
    lit1: 'Balisa u encesa. El casc ja aguanta fins als 320 metres i t’he activat el turbo. Avall.',
    zone2: 'El crepuscle. Les meduses piquen: passa-hi pel costat, no pel mig.',
    lit2: 'Dues. T’he carregat tres bengales. Ara ve la mitjanit, i allà baix hi ha coses que segueixen la llum.',
    zone3: 'Si veus un llumet que se t’acosta, apaga el focus i frena. O llança-li una bengala.',
    vent: 'Les fumaroles estan calentes: acosta-t’hi i et recarreguen la bateria.',
    hunt: 'T’ha vist! Apaga el focus o llança una bengala!',
    lit3: 'Tres. Queda l’última, al fons de tot. Ningú no hi ha baixat mai.',
    zone4: 'Has sentit això? El sonar marca alguna cosa de dos-cents metres. Espero que sigui un error.',
    bones: 'Són costelles. No vull saber de què.',
    lit4: 'Encesa! Tota la fossa fa llum… espera. Alguna cosa puja cap a tu. Fanal, què veus?',
    rise: 'No t’ataca. Segueix la llum. Segueix-lo, cap amunt!',
    low: 'Bateria baixa. Una balisa encesa o una fumarola te la recarreguen.',
    hull: 'El casc està tocat. Torna a una balisa encesa i te’l reparo.',
    end: 'Ha sortit el sol aquí dalt. I no has pujat en solitari.',
  },
  species: {
    sardina: ['Sardina daurada', 'Neda en bancs de centenars. Si t’hi llances, s’obren i es tornen a tancar darrere teu.'],
    manta: ['Manta de crepuscle', 'Quatre metres d’ala a ala. Plana contra el corrent sense moure gairebé res.'],
    medusa: ['Medusa lluna', 'Fa llum quan es contrau. Els seus fils cremen el casc: millor mirar-la de lluny.'],
    peixllum: ['Peix llum', 'Cada banc parpelleja amb el seu propi ritme. Així no es perden a les fosques.'],
    calamar: ['Calamar de vidre', 'Transparent del tot, tret dels òrgans de llum. Fuig a batzegades quan t’hi acostes.'],
    fanalera: ['Anguila fanalera', 'Penja un llum davant la boca i persegueix qualsevol altre llum. També el teu.'],
    leviatan: ['Leviatan de la fosca', 'Dos-cents metres. Feia segles que dormia al fons, esperant que algú tornés a encendre la llum.'],
  },
}
type Copy = typeof ca

const es: Copy = {
  tagline: 'La luz de abajo',
  intro: 'Cuatro balizas apagadas entre la superficie y el fondo de una fosa. Baja luz hasta ellas.',
  start: 'Sumérgete', resume: 'Continúa', restart: 'Empezar de nuevo', again: 'Otra vez', journal: 'Cuaderno', back: 'Atrás', pause: 'Pausa', sound: 'Sonido', free: 'Sigue explorando',
  zones: ['El arrecife', 'El crepúsculo', 'La medianoche', 'El abismo'],
  hull: 'Casco', power: 'Batería', limit: 'límite', flares: 'Bengalas',
  goalBeacon: 'Enciende la baliza {n}', goalRise: 'Síguelo hacia arriba', goalDone: 'Fosa encendida', pearls: 'perlas',
  hold: 'Mantén {k} para encender la baliza', need: 'Faltan {n} perlas de luz',
  scanning: 'Escaneando', newSpecies: 'Especie nueva', unknown: 'Sin escanear', capsule: 'Cápsula recuperada', unlockBoost: 'Turbo activado', unlockFlares: 'Bengalas cargadas', pressure: '¡Presión! Sube', hunted: 'Te ha visto', lampOff: 'Foco apagado', towed: 'Remolcado hasta la última baliza', saved: 'Posición guardada',
  keys: [['W S', 'Adelante y atrás'], ['A D', 'Gira'], ['Espacio / C', 'Sube y baja'], ['Mayús', 'Turbo'], ['L', 'Foco'], ['F', 'Bengala'], ['R', 'Sónar'], ['E', 'Enciende la baliza'], ['Esc', 'Pausa'], ['Ratón', 'Gira y apunta arriba o abajo']],
  touch: 'Arrastra a la izquierda para navegar. A la derecha: subir, bajar y herramientas. Acércate a una baliza con suficientes perlas y se enciende sola.',
  up: 'Sube', down: 'Baja', boost: 'Turbo', lamp: 'Foco', flare: 'Bengala', sonar: 'Sónar',
  stats: { time: 'Tiempo', pearls: 'Perlas', species: 'Especies', capsules: 'Cápsulas', rank: 'Rango' },
  ranks: ['Chispa', 'Farol', 'Faro de la fosa', 'Leyenda abisal'],
  endTitle: 'En la superficie', endText: 'La fosa vuelve a tener luz. Y algo enorme te ha acompañado hasta arriba.',
  radioName: 'Nura · Estación Faro',
  radio: {
    start: 'Fanal, aquí Faro. Hay cuatro balizas apagadas entre tú y el fondo. Recoge perlas de luz y enciéndelas.',
    pearl: 'Eso es plancton de luz. Las balizas se alimentan de él. Coge todas las que puedas.',
    need: 'A esta baliza le faltan perlas. Busca más por los alrededores.',
    lit1: 'Baliza uno encendida. El casco ya aguanta hasta los 320 metros y te he activado el turbo. Abajo.',
    zone2: 'El crepúsculo. Las medusas pican: pasa por el lado, no por el medio.',
    lit2: 'Dos. Te he cargado tres bengalas. Ahora viene la medianoche, y ahí abajo hay cosas que siguen la luz.',
    zone3: 'Si ves una lucecita que se te acerca, apaga el foco y frena. O lánzale una bengala.',
    vent: 'Las fumarolas están calientes: acércate y te recargan la batería.',
    hunt: '¡Te ha visto! ¡Apaga el foco o lanza una bengala!',
    lit3: 'Tres. Queda la última, en el fondo del todo. Nadie ha bajado nunca hasta allí.',
    zone4: '¿Has oído eso? El sónar marca algo de doscientos metros. Espero que sea un error.',
    bones: 'Son costillas. No quiero saber de qué.',
    lit4: '¡Encendida! Toda la fosa brilla… espera. Algo sube hacia ti. Fanal, ¿qué ves?',
    rise: 'No te ataca. Sigue la luz. ¡Síguelo, hacia arriba!',
    low: 'Batería baja. Una baliza encendida o una fumarola te la recargan.',
    hull: 'El casco está tocado. Vuelve a una baliza encendida y te lo reparo.',
    end: 'Aquí arriba ha salido el sol. Y no has subido en solitario.',
  },
  species: {
    sardina: ['Sardina dorada', 'Nada en bancos de cientos. Si te lanzas contra ellas, se abren y se cierran detrás de ti.'],
    manta: ['Manta del crepúsculo', 'Cuatro metros de ala a ala. Planea contra la corriente sin mover apenas nada.'],
    medusa: ['Medusa luna', 'Brilla al contraerse. Sus hilos queman el casco: mejor mirarla de lejos.'],
    peixllum: ['Pez luz', 'Cada banco parpadea con su propio ritmo. Así no se pierden a oscuras.'],
    calamar: ['Calamar de cristal', 'Transparente del todo, salvo los órganos de luz. Huye a tirones cuando te acercas.'],
    fanalera: ['Anguila farolera', 'Cuelga una luz delante de la boca y persigue cualquier otra luz. También la tuya.'],
    leviatan: ['Leviatán de la fosa', 'Doscientos metros. Llevaba siglos dormido en el fondo, esperando que alguien volviera a encender la luz.'],
  },
}

const en: Copy = {
  tagline: 'The light below',
  intro: 'Four dead beacons between the surface and the bottom of a trench. Carry light down to them.',
  start: 'Dive', resume: 'Continue', restart: 'Start over', again: 'Dive again', journal: 'Logbook', back: 'Back', pause: 'Pause', sound: 'Sound', free: 'Keep exploring',
  zones: ['The reef', 'The twilight', 'The midnight', 'The abyss'],
  hull: 'Hull', power: 'Battery', limit: 'limit', flares: 'Flares',
  goalBeacon: 'Light beacon {n}', goalRise: 'Follow it up', goalDone: 'Trench alight', pearls: 'pearls',
  hold: 'Hold {k} to light the beacon', need: '{n} more light pearls needed',
  scanning: 'Scanning', newSpecies: 'New species', unknown: 'Not scanned yet', capsule: 'Capsule recovered', unlockBoost: 'Boost unlocked', unlockFlares: 'Flares loaded', pressure: 'Pressure! Go up', hunted: 'It has seen you', lampOff: 'Lamp off', towed: 'Towed back to the last beacon', saved: 'Position saved',
  keys: [['W S', 'Forward and back'], ['A D', 'Turn'], ['Space / C', 'Rise and sink'], ['Shift', 'Boost'], ['L', 'Lamp'], ['F', 'Flare'], ['R', 'Sonar'], ['E', 'Light the beacon'], ['Esc', 'Pause'], ['Mouse', 'Turn and aim up or down']],
  touch: 'Drag on the left to steer. On the right: rise, sink and tools. Get close to a beacon with enough pearls and it lights by itself.',
  up: 'Rise', down: 'Sink', boost: 'Boost', lamp: 'Lamp', flare: 'Flare', sonar: 'Sonar',
  stats: { time: 'Time', pearls: 'Pearls', species: 'Species', capsules: 'Capsules', rank: 'Rank' },
  ranks: ['Spark', 'Lantern', 'Lighthouse of the trench', 'Abyssal legend'],
  endTitle: 'At the surface', endText: 'The trench has light again. And something enormous came up with you.',
  radioName: 'Nura · Far Station',
  radio: {
    start: 'Fanal, this is Far. Four beacons are dark between you and the bottom. Gather light pearls and light them.',
    pearl: 'That is glowing plankton. The beacons feed on it. Take all you can.',
    need: 'This beacon needs more pearls. Look around for some.',
    lit1: 'Beacon one is lit. The hull now holds down to 320 metres and I have switched your boost on. Down you go.',
    zone2: 'The twilight. Jellyfish sting: go round them, not through.',
    lit2: 'Two. I have loaded three flares. The midnight zone is next, and things down there follow light.',
    zone3: 'If a small light comes towards you, switch the lamp off and slow down. Or throw it a flare.',
    vent: 'The vents are hot: get close and they recharge your battery.',
    hunt: 'It has seen you! Lamp off, or throw a flare!',
    lit3: 'Three. The last one is at the very bottom. Nobody has ever been down there.',
    zone4: 'Did you hear that? Sonar shows something two hundred metres long. I hope it is a glitch.',
    bones: 'Those are ribs. I do not want to know whose.',
    lit4: 'It is lit! The whole trench is glowing… wait. Something is coming up to you. Fanal, what do you see?',
    rise: 'It is not attacking. It follows the light. Follow it, up!',
    low: 'Battery low. A lit beacon or a vent will recharge it.',
    hull: 'The hull is damaged. Get back to a lit beacon and I will patch it.',
    end: 'The sun is up here. And you did not come up alone.',
  },
  species: {
    sardina: ['Golden sardine', 'They swim in schools of hundreds. Charge at them and they part, then close behind you.'],
    manta: ['Twilight manta', 'Four metres from wingtip to wingtip. It glides against the current and barely moves.'],
    medusa: ['Moon jelly', 'It glows as it contracts. Its threads burn the hull: best watched from a distance.'],
    peixllum: ['Lightfish', 'Each school blinks in its own rhythm. That is how they stay together in the dark.'],
    calamar: ['Glass squid', 'Fully transparent except for its light organs. It jets away when you come close.'],
    fanalera: ['Lantern eel', 'It hangs a light before its mouth and chases any other light. Yours too.'],
    leviatan: ['Leviathan of the dark', 'Two hundred metres long. It slept at the bottom for centuries, waiting for someone to light the way again.'],
  },
}

function language(): 'ca' | 'es' | 'en' {
  const route = location.pathname.match(/\/(en|es|ca)\/fosca\/(?:index\.html)?$/)?.[1]
  if (route === 'en' || route === 'es' || route === 'ca') return route
  let saved = ''
  try { saved = localStorage.getItem('make-games-ai:lang') ?? '' } catch {}
  for (const candidate of [saved, ...(navigator.languages ?? []), navigator.language]) {
    const code = candidate?.toLowerCase().split('-')[0]
    if (code === 'ca' || code === 'en' || code === 'es') return code
  }
  return 'en'
}
export const lang = language()
export const copy: Copy = { ca, es, en }[lang]
