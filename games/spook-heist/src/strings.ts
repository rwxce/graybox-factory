// Every word the player reads, in Catalan, Spanish and English.
const ca = {
  title: 'SPOOK HEIST',
  tagline: 'Un cop de por al museu',
  intro: 'Ets un monstre petit d’una colla que roba museus. No pots tocar ningú i no et poden veure. L’única arma que tens és la por.',
  play: 'Comença', resume: 'Continua', restart: 'Torna a començar la sala', menu: 'Menú', back: 'Enrere', pause: 'Pausa', sound: 'So', next: 'Següent nit', again: 'Torna-hi', rooms: 'Sales', locked: 'Tancada',
  rooms_: ['La sala egípcia', 'Armes i armadures', 'Història natural', 'Art modern'],
  pieces: ['L’escarabat d’or', 'L’elm de la lluna', 'L’ou d’ambre', 'El quadradet blau'],
  night: 'Nit {n}', target: 'Objectiu',
  stars: ['Ningú no t’ha vist', 'Tots els guardes han fugit', 'Tot en una sola cadena'],
  queue: 'Trampes a punt', empty: 'Cap trampa a punt',
  chain: 'CADENA ×{n}',
  phase: { prepare: 'Prepara', scare: 'Espanta', escape: 'Fuig' },
  use: 'Prepara', fire: 'Dispara', leave: 'Surt', open: 'Obre la vitrina', climb: 'Puja', descend: 'Baixa',
  needKeys: 'La vitrina és tancada: fes fugir un guarda i agafa-li les claus',
  toVent: 'Ja el tens! Torna al conducte',
  seen: 'T’han vist!',
  wonTitle: 'Peça robada', wonText: '{piece}, a la bossa.',
  allDone: 'Has buidat el museu. La colla et deu un bon sopar.',
  guard: { normal: 'Guarda', brave: 'Guarda valent', headphones: 'Guarda amb auriculars', torch: 'Guarda amb llanterna', dog: 'Gos' },
  guardTip: {
    normal: 'Tres ensurts seguits i fuig.',
    brave: 'Aquest en necessita cinc.',
    headphones: 'No sent res: li has de fer veure coses.',
    torch: 'La seva llanterna desfà les teves ombres.',
    dog: 'No té por de res i t’ensuma de prop. Distreu-lo amb una joguina.',
  },
  traps: {
    painting: 'Afluixa el quadre', armour: 'Fica’t dins l’armadura', toy: 'Dona corda a la joguina', footprints: 'Deixa petjades mullades', bulb: 'Descargola la bombeta',
    sarcophagus: 'Fica’t dins el sarcòfag', jars: 'Posa els gerros a la vora', mummy: 'Afluixa les benes de la mòmia',
    shields: 'Fes trontollar els escuts', banner: 'Deslliga l’estendard',
    bear: 'Fica’t dins l’ós', owl: 'Gira el mussol cap al passadís', whale: 'Afluixa la mandíbula de la balena', dino: 'Desenrosca els cargols del dinosaure',
    plinth: 'Puja al pedestal buit i fes d’escultura', mobile: 'Embolica el mòbil penjat', cubes: 'Apila els cubs', canvas: 'Pinta uns ulls a la tela blanca', tv: 'Sintonitza la tele a la neu', balloon: 'Infla l’escultura de globus',
  },
  hints: [
    'Mou-te per l’ombra lila. A la llum groga, si un guarda mira cap a tu, et veu.',
    'Clica un objecte (o prem E al costat) per preparar-lo com a trampa.',
    'Espai dispara les trampes en l’ordre en què les has preparat.',
    'Tres ensurts seguits i el guarda fuig i deixa caure les claus.',
    'Amb les claus obres la vitrina. Després, cap al conducte!',
  ],
  keys: [['A D / ← →', 'Camina'], ['W S / ↑ ↓', 'Escales i conductes'], ['Clic', 'Camina fins allà o prepara un objecte'], ['E', 'Prepara, entra o surt'], ['Espai', 'Dispara la següent trampa'], ['Esc', 'Pausa']],
  touch: 'Toca per caminar. Toca un objecte per preparar-lo. El botó gran dispara.',
  credits: 'Dibuixat, compost i sintetitzat en codi.',
}
type Copy = typeof ca

const es: Copy = {
  title: 'SPOOK HEIST',
  tagline: 'Un golpe de miedo en el museo',
  intro: 'Eres un monstruo pequeño de una banda que roba museos. No puedes tocar a nadie y no pueden verte. Tu única arma es el miedo.',
  play: 'Empezar', resume: 'Continuar', restart: 'Reiniciar la sala', menu: 'Menú', back: 'Atrás', pause: 'Pausa', sound: 'Sonido', next: 'Siguiente noche', again: 'Otra vez', rooms: 'Salas', locked: 'Cerrada',
  rooms_: ['La sala egipcia', 'Armas y armaduras', 'Historia natural', 'Arte moderno'],
  pieces: ['El escarabajo de oro', 'El yelmo de la luna', 'El huevo de ámbar', 'El cuadradito azul'],
  night: 'Noche {n}', target: 'Objetivo',
  stars: ['Nadie te ha visto', 'Todos los guardias han huido', 'Todo en una sola cadena'],
  queue: 'Trampas listas', empty: 'Ninguna trampa lista',
  chain: 'CADENA ×{n}',
  phase: { prepare: 'Prepara', scare: 'Asusta', escape: 'Huye' },
  use: 'Preparar', fire: 'Disparar', leave: 'Salir', open: 'Abrir la vitrina', climb: 'Subir', descend: 'Bajar',
  needKeys: 'La vitrina está cerrada: haz huir a un guardia y coge sus llaves',
  toVent: '¡Ya es tuyo! Vuelve al conducto',
  seen: '¡Te han visto!',
  wonTitle: 'Pieza robada', wonText: '{piece}, en la bolsa.',
  allDone: 'Has vaciado el museo. La banda te debe una buena cena.',
  guard: { normal: 'Guardia', brave: 'Guardia valiente', headphones: 'Guardia con auriculares', torch: 'Guardia con linterna', dog: 'Perro' },
  guardTip: {
    normal: 'Tres sustos seguidos y huye.',
    brave: 'Este necesita cinco.',
    headphones: 'No oye nada: tiene que ver cosas.',
    torch: 'Su linterna deshace tus sombras.',
    dog: 'No le asusta nada y te huele de cerca. Distráelo con un juguete.',
  },
  traps: {
    painting: 'Afloja el cuadro', armour: 'Métete en la armadura', toy: 'Da cuerda al juguete', footprints: 'Deja huellas mojadas', bulb: 'Desenrosca la bombilla',
    sarcophagus: 'Métete en el sarcófago', jars: 'Pon las vasijas al borde', mummy: 'Afloja las vendas de la momia',
    shields: 'Haz tambalear los escudos', banner: 'Desata el estandarte',
    bear: 'Métete en el oso', owl: 'Gira el búho hacia el pasillo', whale: 'Afloja la mandíbula de la ballena', dino: 'Desenrosca los tornillos del dinosaurio',
    plinth: 'Súbete al pedestal vacío y haz de escultura', mobile: 'Enreda el móvil colgante', cubes: 'Apila los cubos', canvas: 'Pinta unos ojos en el lienzo blanco', tv: 'Sintoniza la tele en la nieve', balloon: 'Infla la escultura de globos',
  },
  hints: [
    'Muévete por la sombra lila. En la luz amarilla, si un guardia mira hacia ti, te ve.',
    'Haz clic en un objeto (o pulsa E a su lado) para prepararlo como trampa.',
    'Espacio dispara las trampas en el orden en que las preparaste.',
    'Tres sustos seguidos y el guardia huye y suelta las llaves.',
    'Con las llaves abres la vitrina. ¡Luego, al conducto!',
  ],
  keys: [['A D / ← →', 'Caminar'], ['W S / ↑ ↓', 'Escaleras y conductos'], ['Clic', 'Caminar hasta allí o preparar un objeto'], ['E', 'Preparar, entrar o salir'], ['Espacio', 'Disparar la siguiente trampa'], ['Esc', 'Pausa']],
  touch: 'Toca para caminar. Toca un objeto para prepararlo. El botón grande dispara.',
  credits: 'Dibujado, compuesto y sintetizado en código.',
}

const en: Copy = {
  title: 'SPOOK HEIST',
  tagline: 'A museum job done with fright',
  intro: 'You are a small monster in a gang that robs museums. You cannot touch anyone and must never be seen. Your only weapon is fear.',
  play: 'Start', resume: 'Continue', restart: 'Restart the room', menu: 'Menu', back: 'Back', pause: 'Pause', sound: 'Sound', next: 'Next night', again: 'Again', rooms: 'Rooms', locked: 'Locked',
  rooms_: ['The Egyptian Hall', 'Arms and Armour', 'Natural History', 'Modern Art'],
  pieces: ['The Golden Scarab', 'The Moon Helmet', 'The Amber Egg', 'The Little Blue Square'],
  night: 'Night {n}', target: 'Target',
  stars: ['Never seen', 'Every guard fled', 'All in one chain'],
  queue: 'Traps ready', empty: 'No traps ready',
  chain: 'CHAIN ×{n}',
  phase: { prepare: 'Prepare', scare: 'Scare', escape: 'Escape' },
  use: 'Prepare', fire: 'Fire', leave: 'Get out', open: 'Open the case', climb: 'Up', descend: 'Down',
  needKeys: 'The case is locked: scare a guard away and take his keys',
  toVent: 'Got it! Back to the vent',
  seen: 'Spotted!',
  wonTitle: 'Piece stolen', wonText: '{piece}, in the bag.',
  allDone: 'You have emptied the museum. The gang owes you a good dinner.',
  guard: { normal: 'Guard', brave: 'Brave guard', headphones: 'Guard with headphones', torch: 'Guard with a torch', dog: 'Dog' },
  guardTip: {
    normal: 'Three scares in a row and he runs.',
    brave: 'This one needs five.',
    headphones: 'He hears nothing: make him see things.',
    torch: 'His torch melts your shadows.',
    dog: 'Scared of nothing, and smells you up close. Distract him with a toy.',
  },
  traps: {
    painting: 'Loosen the painting', armour: 'Climb inside the armour', toy: 'Wind up the toy', footprints: 'Leave wet footprints', bulb: 'Unscrew the bulb',
    sarcophagus: 'Climb inside the sarcophagus', jars: 'Push the jars to the edge', mummy: 'Loosen the mummy’s bandages',
    shields: 'Set the shields wobbling', banner: 'Untie the banner',
    bear: 'Climb inside the bear', owl: 'Turn the owl to the corridor', whale: 'Loosen the whale’s jaw', dino: 'Undo the dinosaur’s bolts',
    plinth: 'Stand on the empty plinth and be art', mobile: 'Tangle the hanging mobile', cubes: 'Stack the cubes', canvas: 'Paint eyes on the white canvas', tv: 'Tune the TV to static', balloon: 'Blow up the balloon sculpture',
  },
  hints: [
    'Keep to the lilac shadow. In yellow light, a guard looking your way sees you.',
    'Click a prop (or press E beside it) to set it as a trap.',
    'Space fires your traps in the order you set them.',
    'Three scares in a row and a guard runs, dropping his keys.',
    'Keys open the case. Then back to the vent!',
  ],
  keys: [['A D / ← →', 'Walk'], ['W S / ↑ ↓', 'Stairs and ducts'], ['Click', 'Walk there or set a prop'], ['E', 'Set, climb in or out'], ['Space', 'Fire the next trap'], ['Esc', 'Pause']],
  touch: 'Tap to walk. Tap a prop to set it. The big button fires.',
  credits: 'Drawn, composed and synthesised in code.',
}

function language(): 'ca' | 'es' | 'en' {
  const route = location.pathname.match(/\/(en|es|ca)\/spook-heist\/(?:index\.html)?$/)?.[1]
  if (route === 'en' || route === 'es' || route === 'ca') return route
  let saved = ''
  try { saved = localStorage.getItem('make-games-ai:lang') ?? '' } catch {}
  for (const candidate of [saved, ...(navigator.languages ?? []), navigator.language]) {
    const code = (candidate || '').slice(0, 2).toLowerCase()
    if (code === 'ca' || code === 'es' || code === 'en') return code
  }
  return 'en'
}

export const lang = language()
export const copy: Copy = { ca, es, en }[lang]
export const fill = (text: string, values: Record<string, string | number>) => text.replace(/\{(\w+)\}/g, (_, k) => String(values[k] ?? ''))
