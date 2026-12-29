// Every word the player reads, in Catalan, Spanish and English. The language comes from the Graybox Factory
// home page (localStorage "lang"), then the browser.
const en = {
  title: 'NIGHT HEX', tagline: 'A museum at night. You are a thief, and a witch.',
  intro: 'Every piece you came for has a guard standing in front of it. Hex a work he will look at: he runs off screaming and leaves it alone. Lift it and carry it out through the loading dock before he comes back.',
  start: 'Enter the museum', resume: 'Continue: night {n}', keys: 'WASD move · Shift run · mouse look · E use (hold to lift) · R hex · F fingertip light · Q cloak · 1-3 choose hex · Esc pause',
  night: 'Night {n}', nightOf: 'Night {n} of 3', targets: 'Take', dread: 'Dread', alarm: 'Alarm', lockdown: 'Doors lock in {s}',
  graces: 'Nights left', spell: 'Hex',
  gaze: 'Gaze', knock: 'Knock', wail: 'Wail',
  gazeHow: 'Trace the rune', knockHow: 'Speak the incantation', wailHow: 'Keep the rhythm',
  gazeWhat: 'frightens a guard who looks at the piece', knockWhat: 'frightens a guard who passes close', wailWhat: 'frightens every guard in sight of it',
  promptHex: 'R  hex with {spell}', promptLift: 'Hold E  lift the piece', promptHide: 'E  hide', promptUnhide: 'E  come out', promptCat: 'E  listen to the cat', promptBook: 'E  take the spellbook', goalCarry: 'Get the {what} out through the loading dock', goalWhere: 'east end of the long corridor, under the green exit sign', goalWay: '{turn} · {m} m', turnAhead: 'straight ahead', turnLeft: 'to your left', turnRight: 'to your right', turnBehind: 'behind you', turnHere: 'through the door', lifted: 'You have it. Out through the loading dock: the green sign at the east end of the long corridor.', delivered: 'Out. Into the van.', deliveredMore: 'Out. Into the van. Now the next one.',
  noDread: 'Not enough Dread', already: 'Already hexed',
  painting: 'painting', statue: 'statue', armour: 'suit of armour', sarcophagus: 'sarcophagus',
  hexed: 'Hexed. Now wait for a guard to look at it.', botch: 'The hex cracked. They heard that.', scare: 'He ran.', shrug: 'He does not believe in {spell}.',
  spotted: 'Seen!', lightsOut: 'The emergency lights die. They are hunting you.', book: 'A spellbook: you learn {spell}.', bookDread: 'A spellbook: your Dread fills.',
  cloak: 'The moth-wing cloak hides you.', meow: 'The cat meows: you ignored it.', hiss: 'The cat hisses: someone is coming.', catHere: 'A black cat rubs against your legs.',
  hintSkeptic: '“The guard with the {where} does not believe in {spell}. Use something else on him.”', hintBook: '“There is a spellbook in the dark, there. I left it glowing for you.”', hintCloak: '“The cloak is brief. Wear it to cross the light, not to wait in it.”',
  guarded: 'guarded', free: 'free · {s} s', returning: 'guard coming back',
  postLeft: 'The guard fled his post. The {what} is unguarded: take it!', scarePatrol: 'A patrolling guard ran. The one watching your piece is still there.',
  postBack: 'The guard you frightened is back, warier, walking to his post.', back: 'The guard you frightened is back, warier.',
  promptGuarded: 'A guard watches this piece: hex something he looks at',
  howTo: 'The pieces to steal glow gold. Each has a guard in front of it: hex a work he looks at, and take the piece while he runs.',
  first: 'first', second: 'second', third: 'third', fourth: 'fourth',
  caught: 'Caught', caughtGuard: 'A hand on your shoulder. The night is lost.', caughtLock: 'The doors locked with you inside.',
  retry: 'Try the night again', won: 'Night {n}: done', wonText: 'Out through the dock with {k} pieces. {s} frights, {seen} times seen.', next: 'Next night',
  over: 'The run is over', overText: 'Caught three times. The museum keeps its art.', again: 'New run', finished: 'The museum is empty', finishedText: 'Three nights, every piece. The city will talk about the haunted museum for years.',
  pause: 'Paused', unpause: 'Continue', restart: 'Restart night', sound: 'Sound: {on}', on: 'on', off: 'off', shake: 'Shake: {size}', full: 'full', less: 'less', none: 'none',
  cancelCast: 'R  cancel', castTime: '{s} s',
  roomA: 'Portrait gallery', roomB: 'Royal room', roomC: 'Sculpture hall', roomD: 'Chapel', roomE: 'Old masters', roomF: 'Antiquities', roomhall: 'Long corridor',
}
type S = typeof en
const ca: S = {
  title: 'NIGHT HEX', tagline: 'Un museu de nit. Ets una lladre, i una bruixa.',
  intro: 'Cada peça que has vingut a robar té un guàrdia al davant. Embruixa una obra que ell miri: fugirà cridant i la deixarà sola. Despenja-la i treu-la pel moll de càrrega abans que torni.',
  start: 'Entra al museu', resume: 'Continua: nit {n}', keys: 'WASD moure’s · Maj córrer · ratolí mirar · E fer servir (mantén per despenjar) · R embruixar · F llum del dit · Q capa · 1-3 tria l’embruix · Esc pausa',
  night: 'Nit {n}', nightOf: 'Nit {n} de 3', targets: 'Emporta’t', dread: 'Pànic', alarm: 'Alarma', lockdown: 'Les portes es tanquen en {s}',
  graces: 'Nits que et queden', spell: 'Embruix',
  gaze: 'Mirada', knock: 'Truc', wail: 'Udol',
  gazeHow: 'Traça la runa', knockHow: 'Recita l’encanteri', wailHow: 'Segueix el ritme',
  gazeWhat: 'espanta el guàrdia que mira la peça', knockWhat: 'espanta el guàrdia que hi passa a prop', wailWhat: 'espanta tots els guàrdies que la veuen',
  promptHex: 'R  embruixa amb {spell}', promptLift: 'Mantén E  despenja la peça', promptHide: 'E  amaga’t', promptUnhide: 'E  surt', promptCat: 'E  escolta el gat', promptBook: 'E  agafa el llibre', goalCarry: 'Treu la peça ({what}) pel moll de càrrega', goalWhere: 'al final del passadís llarg, a l’est, sota el rètol verd de sortida', goalWay: '{turn} · {m} m', turnAhead: 'just al davant', turnLeft: 'a l’esquerra', turnRight: 'a la dreta', turnBehind: 'darrere teu', turnHere: 'creua la porta', lifted: 'Ja la tens. Treu-la pel moll de càrrega: el rètol verd al final del passadís llarg, a l’est.', delivered: 'Fora. A la furgoneta.', deliveredMore: 'Fora. A la furgoneta. Ara la següent.',
  noDread: 'No tens prou pànic', already: 'Ja està embruixada',
  painting: 'quadre', statue: 'estàtua', armour: 'armadura', sarcophagus: 'sarcòfag',
  hexed: 'Embruixada. Ara espera que un guàrdia la miri.', botch: 'L’embruix s’ha esquerdat. Ho han sentit.', scare: 'Ha fugit.', shrug: 'No creu en la {spell}.',
  spotted: 'T’han vist!', lightsOut: 'Els llums d’emergència s’apaguen. Et cacen.', book: 'Un llibre d’encanteris: aprens {spell}.', bookDread: 'Un llibre d’encanteris: el pànic s’omple.',
  cloak: 'La capa d’ales d’arna t’amaga.', meow: 'El gat miola: l’has ignorat.', hiss: 'El gat bufa: ve algú.', catHere: 'Un gat negre se’t frega a les cames.',
  hintSkeptic: '«El {where} guàrdia no creu en {spell}. Fes-li una altra cosa.»', hintBook: '«Hi ha un llibre d’encanteris a la fosca, allà. Te l’he deixat brillant.»', hintCloak: '«La capa dura poc. Posa-te-la per creuar la llum, no per esperar-hi.»',
  guarded: 'vigilada', free: 'lliure · {s} s', returning: 'el guàrdia torna',
  postLeft: 'El guàrdia ha fugit del seu lloc. La peça ({what}) no té vigilància: roba-la!', scarePatrol: 'Ha fugit un guàrdia de ronda. El que vigila la teva peça encara hi és.',
  postBack: 'El guàrdia que has espantat ha tornat, més alerta, i va cap al seu lloc.', back: 'El guàrdia que has espantat ha tornat, més alerta.',
  promptGuarded: 'Un guàrdia la vigila: embruixa una obra que ell miri',
  howTo: 'Les peces a robar brillen daurades. Cada una té un guàrdia al davant: embruixa una obra que ell miri i, mentre fuig, emporta-te-la.',
  first: 'primer', second: 'segon', third: 'tercer', fourth: 'quart',
  caught: 'Atrapada', caughtGuard: 'Una mà a l’espatlla. La nit s’ha perdut.', caughtLock: 'Les portes s’han tancat amb tu a dins.',
  retry: 'Torna a provar la nit', won: 'Nit {n}: feta', wonText: 'Fora pel moll amb {k} peces. {s} ensurts, {seen} cops vista.', next: 'Nit següent',
  over: 'S’ha acabat', overText: 'Atrapada tres cops. El museu es queda les obres.', again: 'Partida nova', finished: 'El museu és buit', finishedText: 'Tres nits, totes les peces. La ciutat parlarà anys del museu embruixat.',
  pause: 'Pausa', unpause: 'Continua', restart: 'Reinicia la nit', sound: 'So: {on}', on: 'sí', off: 'no', shake: 'Sacseig: {size}', full: 'complet', less: 'suau', none: 'cap',
  cancelCast: 'R  cancel·la', castTime: '{s} s',
  roomA: 'Sala dels retrats', roomB: 'Sala reial', roomC: 'Sala d’escultura', roomD: 'Capella', roomE: 'Grans mestres', roomF: 'Antiguitats', roomhall: 'Passadís llarg',
}
const es: S = {
  title: 'NIGHT HEX', tagline: 'Un museo de noche. Eres una ladrona, y una bruja.',
  intro: 'Cada pieza que has venido a robar tiene un guardia delante. Embruja una obra que él mire: huirá gritando y la dejará sola. Descuélgala y sácala por el muelle de carga antes de que vuelva.',
  start: 'Entra en el museo', resume: 'Continúa: noche {n}', keys: 'WASD moverse · Mayús correr · ratón mirar · E usar (mantén para descolgar) · R embrujar · F luz del dedo · Q capa · 1-3 elige el embrujo · Esc pausa',
  night: 'Noche {n}', nightOf: 'Noche {n} de 3', targets: 'Llévate', dread: 'Pánico', alarm: 'Alarma', lockdown: 'Las puertas se cierran en {s}',
  graces: 'Noches que te quedan', spell: 'Embrujo',
  gaze: 'Mirada', knock: 'Golpe', wail: 'Aullido',
  gazeHow: 'Traza la runa', knockHow: 'Recita el conjuro', wailHow: 'Sigue el ritmo',
  gazeWhat: 'asusta al guardia que mira la pieza', knockWhat: 'asusta al guardia que pasa cerca', wailWhat: 'asusta a todos los guardias que la ven',
  promptHex: 'R  embruja con {spell}', promptLift: 'Mantén E  descuelga la pieza', promptHide: 'E  escóndete', promptUnhide: 'E  sal', promptCat: 'E  escucha al gato', promptBook: 'E  coge el libro', goalCarry: 'Saca la pieza ({what}) por el muelle de carga', goalWhere: 'al final del pasillo largo, al este, bajo el letrero verde de salida', goalWay: '{turn} · {m} m', turnAhead: 'justo delante', turnLeft: 'a la izquierda', turnRight: 'a la derecha', turnBehind: 'detrás de ti', turnHere: 'cruza la puerta', lifted: 'Ya la tienes. Sácala por el muelle de carga: el letrero verde al final del pasillo largo, al este.', delivered: 'Fuera. A la furgoneta.', deliveredMore: 'Fuera. A la furgoneta. Ahora la siguiente.',
  noDread: 'No tienes bastante pánico', already: 'Ya está embrujada',
  painting: 'cuadro', statue: 'estatua', armour: 'armadura', sarcophagus: 'sarcófago',
  hexed: 'Embrujada. Ahora espera a que un guardia la mire.', botch: 'El embrujo se ha agrietado. Lo han oído.', scare: 'Ha huido.', shrug: 'No cree en el {spell}.',
  spotted: '¡Te han visto!', lightsOut: 'Las luces de emergencia se apagan. Te cazan.', book: 'Un libro de hechizos: aprendes {spell}.', bookDread: 'Un libro de hechizos: el pánico se llena.',
  cloak: 'La capa de alas de polilla te oculta.', meow: 'El gato maúlla: lo has ignorado.', hiss: 'El gato bufa: viene alguien.', catHere: 'Un gato negro se te frota en las piernas.',
  hintSkeptic: '«El {where} guardia no cree en {spell}. Usa otra cosa con él.»', hintBook: '«Hay un libro de hechizos en la oscuridad, allí. Te lo he dejado brillando.»', hintCloak: '«La capa dura poco. Póntela para cruzar la luz, no para esperar en ella.»',
  guarded: 'vigilada', free: 'libre · {s} s', returning: 'el guardia vuelve',
  postLeft: 'El guardia ha huido de su puesto. La pieza ({what}) no tiene vigilancia: ¡róbala!', scarePatrol: 'Ha huido un guardia de ronda. El que vigila tu pieza sigue ahí.',
  postBack: 'El guardia que has asustado ha vuelto, más alerta, y va hacia su puesto.', back: 'El guardia que has asustado ha vuelto, más alerta.',
  promptGuarded: 'Un guardia la vigila: embruja una obra que él mire',
  howTo: 'Las piezas a robar brillan doradas. Cada una tiene un guardia delante: embruja una obra que él mire y, mientras huye, llévatela.',
  first: 'primer', second: 'segundo', third: 'tercer', fourth: 'cuarto',
  caught: 'Atrapada', caughtGuard: 'Una mano en el hombro. La noche se ha perdido.', caughtLock: 'Las puertas se han cerrado contigo dentro.',
  retry: 'Prueba la noche otra vez', won: 'Noche {n}: hecha', wonText: 'Fuera por el muelle con {k} piezas. {s} sustos, {seen} veces vista.', next: 'Noche siguiente',
  over: 'Se acabó', overText: 'Atrapada tres veces. El museo se queda las obras.', again: 'Partida nueva', finished: 'El museo está vacío', finishedText: 'Tres noches, todas las piezas. La ciudad hablará años del museo embrujado.',
  pause: 'Pausa', unpause: 'Continúa', restart: 'Reinicia la noche', sound: 'Sonido: {on}', on: 'sí', off: 'no', shake: 'Temblor: {size}', full: 'completo', less: 'suave', none: 'ninguno',
  cancelCast: 'R  cancela', castTime: '{s} s',
  roomA: 'Sala de retratos', roomB: 'Sala real', roomC: 'Sala de escultura', roomD: 'Capilla', roomE: 'Grandes maestros', roomF: 'Antigüedades', roomhall: 'Pasillo largo',
}
const ALL = { en, ca, es }
export type Lang = keyof typeof ALL
function pickLang(): Lang {
  const q = new URLSearchParams(location.search).get('lang')
  let saved: string | null = null
  try { saved = localStorage.getItem('lang') } catch {}
  for (const l of [q, saved, ...navigator.languages.map((x) => x.slice(0, 2))]) if (l && l in ALL) return l as Lang
  return 'en'
}
export const lang = pickLang()
export const S = ALL[lang]
export const t = (k: keyof S, vars: Record<string, string | number> = {}) => S[k].replace(/\{(\w+)\}/g, (_, v) => String(vars[v] ?? ''))
