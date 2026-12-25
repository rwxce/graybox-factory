// The story. Each line: who, Catalan, Spanish, English, and when it is said (a test on the run). Sober and short: a scene is under 45 seconds.
const has = (run, d) => run.districts[d].lit, here = (run, d) => !run.districts[d].gone, safe = (run) => ["home", "rope", "below"].includes(run.last);
const L = (who, ca, es, en, when) => ({ who, ca, es, en, when });
/** Every scene for who is there: { place, lines }. place says what the view shows behind. */
export const SCENES = {
  day1: { place: "wall", lines: [
    L("oda", "Sents la gent de la muralla? Criden el teu nom. Els has portat una nit més.", "¿Oyes a la gente de la muralla? Gritan tu nombre. Les has traído una noche más.", "Do you hear the people on the wall? They are calling your name. You brought them one more night.", (r) => safe(r) && r.carried > 0),
    L("oda", "Has tornat sense res. Avui no preguntaran. Demà sí.", "Has vuelto sin nada. Hoy no preguntarán. Mañana sí.", "You came back with nothing. Today they will not ask. Tomorrow they will.", (r) => safe(r) && !r.carried),
    L("oda", "T'hem tret de l'escala amb els ganxos. Al fanal només hi quedava una brasa.", "Te sacamos de la escalera con los ganchos. En el farol solo quedaba una brasa.", "We pulled you off the steps with the hooks. There was one ember left in the lantern.", (r) => !safe(r)),
    L("iria", "Les taules estaven parades, Oda. Com si haguessin d'arribar.", "Las mesas estaban puestas, Oda. Como si fueran a llegar.", "The tables were laid, Oda. As if they were expected."),
    L("oda", "L'aigua guarda les coses quietes. No t'hi asseguis.", "El agua guarda las cosas quietas. No te sientes.", "Water keeps things still. Do not sit down."),
    L("corb", "Hi havia algú al fons del carrer. T'he dibuixat a tu, i t'he dibuixat mirada.", "Había alguien al fondo de la calle. Te he dibujado a ti, y te he dibujado mirada.", "There was somebody at the end of the street. I drew you, and I drew you being watched.", (r) => here(r, "harbour")),
  ] },
  day2: { place: "wall", lines: [
    L("oda", "Els Ofegats guarden la llum d'aquelles cases com si encara fos seva. A nosaltres ens fa falta per viure.", "Los Ahogados guardan la luz de esas casas como si aún fuera suya. A nosotros nos hace falta para vivir.", "The Drowned guard the light of those houses as if it were still theirs. We need it to live."),
    L("iria", "Casa meva és allà baix. Hi ha quatre plats a taula.", "Mi casa está ahí abajo. Hay cuatro platos en la mesa.", "My house is down there. There are four plates on the table.", (r) => r.tales.includes("own")),
    L("iria", "Quan cauen, diuen alguna cosa.", "Cuando caen, dicen algo.", "When they fall, they say something.", (r) => r.finished.length + r.spared.length > 0),
    L("oda", "Els ofegats també mouen els llavis.", "Los ahogados también mueven los labios.", "The drowned move their lips too.", (r) => r.finished.length + r.spared.length > 0),
    L("corb", "Em vaig rebentar les orelles als nou anys. Tots els Sords ho fem. La campana menteix.", "Me reventé los oídos a los nueve años. Todos los Sordos lo hacemos. La campana miente.", "I burst my ears when I was nine. All the Deaf do. The bell lies.", (r) => here(r, "harbour")),
    L("iria", "Què diu, la campana?", "¿Y qué dice la campana?", "What does the bell say?", (r) => here(r, "harbour")),
    L("corb", "A vosaltres, que baixeu. A ells, no t'ho puc dir: no em creuries.", "A vosotros, que bajéis. Lo que les dice a ellos no te lo puedo decir: no me creerías.", "To you, to go down. To them, I cannot tell you. You would not believe me.", (r) => here(r, "harbour")),
    L("oda", "Fanal ple. D'un fanal ple, el Far se'n queda una: la seva llum els aguanta a sota.", "Farol lleno. De un farol lleno, el Faro se queda una: su luz los mantiene abajo.", "A full lantern. Of a full lantern the Lighthouse keeps one: its light holds them under.", (r) => r.kept && r.night === 2),
    L("iria", "Són cinc barris, Oda. I ara, quin no?", "Son cinco barrios, Oda. ¿Y ahora, cuál no?", "There are five districts, Oda. Which one goes without?", (r) => r.kept && r.night === 2),
  ] },
  day3: { place: "wall", lines: [
    L("corb", "Un barri ha marxat aquesta nit. Duien els matalassos a l'esquena.", "Un barrio se ha ido esta noche. Llevaban los colchones a la espalda.", "A whole district left tonight. They carried their mattresses on their backs.", (r) => r.emptied?.length > 0 && here(r, "harbour")),
    L("iria", "Tenen un capità. Lluita amb el peu esquerre enrere.", "Tienen un capitán. Lucha con el pie izquierdo atrás.", "They have a captain. He fights with his left foot back.", (r) => r.metCaptain),
    L("iria", "He sentit algú que taral·lejava. Una cançó de casa.", "He oído a alguien tararear. Una canción de casa.", "I heard somebody humming. A song from home.", (r) => !r.metCaptain),
    L("oda", "Molta gent lluita així.", "Mucha gente lucha así.", "Many people fight like that.", (r) => r.metCaptain),
    L("iria", "En Nil lluitava així. L'hi vaig ensenyar jo.", "Nil luchaba así. Se lo enseñé yo.", "Nil fought like that. I taught him.", (r) => r.metCaptain),
    L("oda", "En Nil és mort. M'ho vas dir tu, aquí mateix, amb la mà encara oberta.", "Nil está muerto. Me lo dijiste tú, aquí mismo, con la mano aún abierta.", "Nil is dead. You told me so yourself, right here, with your hand still open."),
    L("corb", "Aquest no l'he somiat. Va pujar una nit. Li vaig deixar el carbó i es va dibuixar ell sol. Té el teu nas.", "Este no lo he soñado. Subió una noche. Le dejé el carbón y se dibujó él solo. Tiene tu nariz.", "This one I did not dream. He came up one night. I lent him the charcoal and he drew himself. He has your nose.", (r) => here(r, "harbour")),
    L("iria", "Va pujar?", "¿Subió?", "He came up?", (r) => here(r, "harbour")),
  ] },
  day4: { place: "wall", lines: [
    L("oda", "Els qui han marxat no han tancat la porta. Al fosc, tant és.", "Los que se han ido no han cerrado la puerta. A oscuras, da igual.", "Those who left did not shut their doors. In the dark it is all the same.", (r) => r.emptied?.length > 0),
    L("oda", "Has estat fora fins a l'alba. Ningú no torna després del tretzè.", "Has estado fuera hasta el alba. Nadie vuelve después del decimotercero.", "You were gone until dawn. Nobody comes back after the thirteenth."),
    L("iria", "Hi ha gent, Oda. Finestres. Un nen que feia els deures. Es van amagar de mi.", "Hay gente, Oda. Ventanas. Un niño que hacía los deberes. Se escondieron de mí.", "There are people, Oda. Windows. A boy doing his lessons. They hid from me."),
    L("oda", "Dorm una estona.", "Duerme un rato.", "Sleep a while."),
    L("corb", "Quan toca la seva campana, els que som sota l'aigua som nosaltres. I baixen a buscar llum.", "Cuando toca su campana, los que estamos bajo el agua somos nosotros. Y bajan a buscar luz.", "When their bell rings, we are the ones under the water. And they come down for light.", (r) => here(r, "harbour")),
    L("iria", "Quan toca la seva campana, som nosaltres els que quedem a sota.", "Cuando toca su campana, somos nosotros los que quedamos debajo.", "When their bell rings, we are the ones underneath.", (r) => !here(r, "harbour")),
    L("iria", "Les brases que no reparteixi, les podria tornar.", "Las brasas que no reparta, podría devolverlas.", "Whatever embers I do not share out, I could take back."),
  ] },
  day5: { place: "wall", lines: [
    L("iria", "Avui ningú no ha cridat el meu nom des dels barris buits.", "Hoy nadie ha gritado mi nombre desde los barrios vacíos.", "Today nobody called my name from the empty districts.", (r) => r.emptied?.length > 0),
    L("iria", "Quant fa que ho saps?", "¿Desde cuándo lo sabes?", "How long have you known?"),
    L("oda", "Des de la primera que vaig pujar jo. Encara era calenta d'una mà.", "Desde la primera que subí yo. Aún estaba caliente de una mano.", "Since the first one I carried up myself. It was still warm from a hand."),
    L("iria", "Cada brasa és una casa.", "Cada brasa es una casa.", "Every ember is a home."),
    L("oda", "Hi ha llum per a una ciutat, Iria. Vaig triar la que tenia una nena adormida a la meva falda.", "Hay luz para una ciudad, Iria. Elegí la que tenía una niña dormida en mi regazo.", "There is light for one city, Iria. I chose the one with a girl asleep in my lap."),
    L("iria", "Em vas deixar que me'n sentís orgullosa.", "Me dejaste sentirme orgullosa.", "You let me be proud of it."),
    L("oda", "Sí.", "Sí.", "Yes."),
    L("corb", "La campana és una de sola. Qui la guarda, és a dalt de la torre. T'espera a tu.", "La campana es una sola. Quien la guarda está en lo alto de la torre. Te espera a ti.", "There is only one bell. Whoever keeps it is at the top of the tower. He is waiting for you.", (r) => here(r, "harbour")),
    L("oda", "Al capdamunt de la torre hi ha qui la fa sonar. Ja saps qui és.", "En lo alto de la torre está quien la hace sonar. Ya sabes quién es.", "At the top of the tower is the one who rings it. You know who it is.", (r) => !here(r, "harbour")),
  ] },
  alive: { place: "home", lines: [
    L("elna", "No ens facis mal. La llum és allà. Agafa-la i no pugis l'escala, que hi dorm un nen.", "No nos hagas daño. La luz está ahí. Cógela y no subas la escalera, que duerme un niño.", "Do not hurt us. The light is there. Take it, and do not go upstairs, there is a child asleep."),
    L("iria", "Mare.", "Madre.", "Mother."),
    L("elna", "Aquesta faixa la vaig cosir jo.", "Esa faja la cosí yo.", "I sewed that sash."),
    L("elna", "Fa tres anys que et vas ofegar, Iria. Cada vespre et poso el plat.", "Hace tres años que te ahogaste, Iria. Cada noche te pongo el plato.", "You drowned three years ago, Iria. Every evening I lay your plate."),
    L("elna", "Ton pare fa guàrdia a la porta perquè els negats no ens prenguin la llum. Ahir no va tornar.", "Tu padre hace guardia en la puerta para que los ahogados no nos quiten la luz. Ayer no volvió.", "Your father stands guard at the door so that the drowned will not take our light. Last night he did not come home.", (r) => r.finished.includes("father")),
    L("elna", "Ton pare fa guàrdia a la porta perquè els negats no ens prenguin la llum. Diu que una nit, una negada el va deixar aixecar.", "Tu padre hace guardia en la puerta para que los ahogados no nos quiten la luz. Dice que una noche, una ahogada lo dejó levantarse.", "Your father stands guard at the door so that the drowned will not take our light. He says that one night, one of them let him get up.", (r) => r.spared.includes("father")),
    L("elna", "Ton pare fa guàrdia a la porta perquè els negats no ens prenguin la llum.", "Tu padre hace guardia en la puerta para que los ahogados no nos quiten la luz.", "Your father stands guard at the door so that the drowned will not take our light.", (r) => !r.finished.includes("father") && !r.spared.includes("father")),
    L("nil", "Està a punt de girar. Si toca i encara ets aquí, no podràs tornar.", "Está a punto de girar. Si toca y aún estás aquí, no podrás volver.", "It is about to turn. If it rings and you are still here, you cannot go back."),
    L("iria", "Nil.", "Nil.", "Nil."),
    L("nil", "Puja. La pròxima vegada no abaixaré l'espasa.", "Sube. La próxima vez no bajaré la espada.", "Go up. Next time I will not lower the sword."),
  ] },
  tower: { place: "tower", lines: [
    L("nil", "Des d'aquí es veuen les dues. Cada nit compto les finestres que apagues.", "Desde aquí se ven las dos. Cada noche cuento las ventanas que apagas.", "You can see both from here. Every night I count the windows you put out."),
    L("nil", "N'has tornat a encendre. També les he comptades.", "Has vuelto a encender algunas. También las he contado.", "You lit some again. I counted those too.", (r) => r.givenBack > 0),
    L("nil", "Has matat gent que jo coneixia pel nom.", "Has matado a gente que yo conocía por su nombre.", "You killed people I knew by name.", (r) => r.finished.length > 0),
    L("nil", "No n'has matat cap. No sé què fer-ne, d'això.", "No has matado a ninguno. No sé qué hacer con eso.", "You killed none of them. I do not know what to do with that.", (r) => !r.finished.length),
    L("iria", "Deixa'm la campana.", "Déjame la campana.", "Let me have the bell."),
    L("nil", "Si és teva, nosaltres ens quedem a sota. Mira darrere meu. Digues-m'ho mirant-los.", "Si es tuya, nosotros nos quedamos debajo. Mira detrás de mí. Dímelo mirándolos.", "If it is yours, we stay under. Look behind me. Say it looking at them."),
  ] },
  knees: { place: "tower", lines: [
    L("iria", "Jo et vaig deixar anar.", "Yo te solté.", "I let go of you."),
    L("nil", "No. Vaig obrir la mà jo. L'aigua en volia un, i jo era el gran.", "No. Abrí la mano yo. El agua quería a uno, y yo era el mayor.", "No. I opened my hand. The water wanted one of us, and I was the elder."),
    L("nil", "Tres anys que ho vull dir a algú.", "Tres años queriendo decírselo a alguien.", "Three years I have wanted to tell somebody."),
    L("nil", "Hi ha llum per a una ciutat. Toca-la tu.", "Hay luz para una ciudad. Tócala tú.", "There is light for one city. You ring it."),
  ] },
  endVesper: { place: "wall", lines: [
    L("iria", "La campana ha tocat tretze vegades i ha callat. El mar s'ha tancat sobre l'altra ciutat i no s'ha tornat a obrir.", "La campana tocó trece veces y calló. El mar se cerró sobre la otra ciudad y no volvió a abrirse.", "The bell rang thirteen times and fell silent. The sea closed over the other city and did not open again."),
    L("oda", "Els teus els has salvat tu.", "A los tuyos los has salvado tú.", "You saved your own.", (r) => r.homesDark < 14),
    L("oda", "Has fet el que jo vaig fer. No et diré que passi.", "Has hecho lo que hice yo. No te diré que se pase.", "You did what I did. I will not tell you it passes.", (r) => r.homesDark >= 14),
    L("corb", "He dibuixat el teu carrer. Ara ja ningú no em pot dir si és així.", "He dibujado tu calle. Ahora ya nadie puede decirme si es así.", "I drew your street. Now there is nobody left to tell me if I got it right.", (r) => here(r, "harbour")),
    L("iria", "La muralla és plena de gent que canta. En alguns carrers no canta ningú: ja eren buits.", "La muralla está llena de gente que canta. En algunas calles no canta nadie: ya estaban vacías.", "The wall is full of people singing. In some streets nobody sings. They were already empty.", (r) => Object.values(r.districts).some((d) => d.gone)),
    L("iria", "Cada vespre poso un plat de més.", "Cada noche pongo un plato de más.", "Every evening I lay one plate too many."),
  ] },
  endBelow: { place: "alive", lines: [
    L("iria", "He tocat la campana al revés. La llum ha baixat tota, com neu.", "Toqué la campana al revés. La luz bajó toda, como nieve.", "I rang the bell backwards. All the light went down, like snow."),
    L("oda", "Vaig pujar la gent a la muralla perquè ho veiessin. Va ser l'última cosa que els vaig ensenyar.", "Subí a la gente a la muralla para que lo vieran. Fue lo último que les enseñé.", "I brought the people up on the wall to see it. It was the last thing I showed them."),
    L("corb", "No sento l'aigua. Però la veig venir. Dibuixo fins que arribi.", "No oigo el agua. Pero la veo venir. Dibujo hasta que llegue.", "I cannot hear the water. But I see it coming. I will draw until it arrives.", (r) => here(r, "harbour")),
    L("elna", "Seu, filla. Es refreda.", "Siéntate, hija. Se enfría.", "Sit down, my girl. It is getting cold."),
    L("elna", "Al carrer falta gent. No en parlarem avui.", "En la calle falta gente. No hablaremos de ello hoy.", "There are people missing from the street. We will not speak of it today.", (r) => r.finished.length > 0),
    L("nil", "Quatre plats. I quatre persones.", "Cuatro platos. Y cuatro personas.", "Four plates. And four people.", (r) => !r.finished.includes("father")),
    L("iria", "Quatre plats. Som tres.", "Cuatro platos. Somos tres.", "Four plates. There are three of us.", (r) => r.finished.includes("father")),
  ] },
  endBreak: { place: "both", lines: [
    L("nil", "Si la trenques, no ho sabrà ningú. Ni qui queda a dalt ni qui queda a baix.", "Si la rompes, no lo sabrá nadie. Ni quién queda arriba ni quién queda abajo.", "If you break it, nobody will know. Not who is left above, not who is left below."),
    L("iria", "Agafa'm la mà.", "Cógeme la mano.", "Take my hand."),
    L("iria", "No va fer cap soroll. El mar i la ciutat i l'altra ciutat van ser, un moment, el mateix lloc.", "No hizo ningún ruido. El mar y la ciudad y la otra ciudad fueron, un momento, el mismo sitio.", "It made no sound. The sea and the city and the other city were, for a moment, the same place."),
    L("corb", "He sentit una cosa. Jo. L'he sentida.", "He oído algo. Yo. Lo he oído.", "I heard something. I did. I heard it.", (r) => here(r, "harbour")),
    L("oda", "Tanta gent a l'escala. No sé quins són els nostres.", "Tanta gente en la escalera. No sé cuáles son los nuestros.", "So many people on the steps. I cannot tell which are ours."),
    L("iria", "Als que vaig deixar viure els vaig reconèixer. Em van reconèixer.", "A los que dejé vivir los reconocí. Me reconocieron.", "The ones I let live, I knew again. They knew me.", (r) => r.spared.length > 0),
    L("iria", "Algunes portes no es van obrir. Sé quines. Hi vaig ser jo.", "Algunas puertas no se abrieron. Sé cuáles. Fui yo.", "Some doors did not open. I know which ones. That was me.", (r) => r.homesDark > 0),
    L("iria", "Aquesta vegada no la vaig deixar anar.", "Esta vez no la solté.", "This time I did not let go."),
  ] },
};
/** After sharing out: one line from whoever is left, for what has just happened. The first that fits. */
export const EVENINGS = [
  L("oda", "{d}: sense llum, la gent ha tancat les portes i ha marxat. Ja no tornaran.", "{d}: sin luz, la gente ha cerrado las puertas y se ha ido. Ya no volverán.", "{d}: with no light, the people closed their doors and left. They will not come back.", (r, e) => e.length > 0),
  L("corb", "Al Port avui es veu el carbó. Et marcaré on s'estan.", "En el Puerto hoy se ve el carbón. Te marcaré dónde están.", "There is light to draw by at the Harbour tonight. I will mark where they stand.", (r) => has(r, "harbour") && r.night === 2),
  L("oda", "La Farga és a les fosques. Dormen vora els forns mentre els queda escalfor.", "La Forja está a oscuras. Duermen junto a los hornos mientras les queda calor.", "The Forge is dark. They are sleeping by the ovens while there is warmth in them.", (r) => here(r, "forge") && !has(r, "forge")),
  L("oda", "A l'Hospital operen amb la porta oberta, per la lluna.", "En la Enfermería operan con la puerta abierta, por la luna.", "At the Infirmary they operate with the door open, for the moon.", (r) => here(r, "infirmary") && !has(r, "infirmary")),
  L("oda", "L'Arxiu ha tancat. Els llibres no tenen fred, diuen. Els arxivers sí.", "El Archivo ha cerrado. Los libros no tienen frío, dicen. Los archiveros sí.", "The Archive has closed. Books do not feel the cold, they say. Archivists do.", (r) => here(r, "archive") && !has(r, "archive")),
  L("oda", "A la Corderia treballen a les palpentes. No et pengis de res d'avui.", "En la Cordelería trabajan a tientas. No te cuelgues de nada de hoy.", "At the Ropewalk they are working by touch. Do not hang from anything they made today.", (r) => here(r, "ropewalk") && !has(r, "ropewalk")),
  L("corb", "Al Port no hi ha llum. Dibuixo igual, però no sé què.", "En el Puerto no hay luz. Dibujo igual, pero no sé qué.", "There is no light at the Harbour. I draw all the same, but I do not know what.", (r) => here(r, "harbour") && !has(r, "harbour")),
  L("oda", "Els cinc encesos. Feia un hivern que no ho veia.", "Los cinco encendidos. Hacía un invierno que no lo veía.", "All five alight. I had not seen that for a winter.", (r) => ["forge", "infirmary", "ropewalk", "archive", "harbour"].every((d) => has(r, d))),
];
/** What a home says when you walk in. The second is for nights 5 and after, when you know. */
export const TALES = {
  table: ["La taula és parada. El pa no és moll.", "La mesa está puesta. El pan no está mojado.", "The table is laid. The bread is not wet."], net: ["Una xarxa a mig sargir. L'agulla encara es gronxa.", "Una red a medio coser. La aguja aún se balancea.", "A net half mended. The needle is still swinging."], cradle: ["Un bressol. Es mou. Deu ser l'aigua.", "Una cuna. Se mueve. Será el agua.", "A cradle. It is rocking. It must be the water."],
  letter: ["Una carta: «Quan toqui, amagueu el llum.»", "Una carta: «Cuando toque, esconded la luz.»", "A letter: ‘When it rings, hide the light.’"], wax: ["Tretze espelmes. Dotze de gastades.", "Trece velas. Doce gastadas.", "Thirteen candles. Twelve burnt down."], bread: ["Un forn. Hauria de ser fred.", "Un horno. Debería estar frío.", "An oven. It ought to be cold."],
  scales: ["Un calendari. Algú ha ratllat el dia d'ahir.", "Un calendario. Alguien ha tachado el día de ayer.", "A calendar. Somebody has crossed out yesterday."], height: ["Ratlles d'alçada al marc de la porta. L'última és d'aquesta primavera.", "Marcas de altura en el marco de la puerta. La última es de esta primavera.", "A child's height marked on the door frame. The last line is from this spring."], toy: ["Un vaixell de fusta amb un cordill. El nus és nou.", "Un barco de madera con un cordel. El nudo es nuevo.", "A wooden boat on a string. The knot is new."],
  own: ["Casa meva. Quatre plats. Un és el meu.", "Mi casa. Cuatro platos. Uno es el mío.", "My house. Four plates. One of them is mine."], oar: ["Un rem acabat d'envernissar. S'hi enganxa el dit.", "Un remo recién barnizado. Se pega el dedo.", "An oar, just varnished. My thumb sticks to it."], dress: ["Un vestit de núvia amb agulles a la vora. No s'han rovellat.", "Un vestido de novia con alfileres en el bajo. No se han oxidado.", "A wedding dress with pins in the hem. They have not rusted."],
  slates: ["A la pissarra: «Què cal fer si vénen els negats.»", "En la pizarra: «Qué hacer si vienen los ahogados.»", "On the slate: ‘What to do if the drowned come.’"], glass: ["Dues copes de vi. L'una té la marca d'una boca.", "Dos copas de vino. Una tiene la marca de una boca.", "Two glasses of wine. One has the mark of a mouth."], twins: ["Dos llits petits. L'un encara és calent.", "Dos camas pequeñas. Una aún está caliente.", "Two small beds. One of them is still warm."],
  choir: ["Una partitura. És la cançó que ens cantava la mare.", "Una partitura. Es la canción que nos cantaba madre.", "A sheet of music. It is the song our mother sang us."], doctor: ["Una llista de morts. A tots hi diu el mateix: fred.", "Una lista de muertos. En todos pone lo mismo: frío.", "A list of the dead. They all say the same: cold."], widow: ["Una cadira de cara a la porta, amb l'atiador a sobre.", "Una silla de cara a la puerta, con el atizador encima.", "A chair facing the door, with the poker laid across it."],
  guard: ["Un dibuix de nen: una figura amb un fanal i una faixa vermella. Sóc jo.", "Un dibujo de niño: una figura con un farol y una faja roja. Soy yo.", "A child's drawing: a figure with a lantern and a red sash. It is me."], judge: ["Una sentència sense signar: «Qui apagui una llar…»", "Una sentencia sin firmar: «Quien apague un hogar…»", "A sentence, not signed: ‘Whoever puts out a home…’"], kitchen: ["Sopa per a vint. S'arrepleguen on queda foc.", "Sopa para veinte. Se juntan donde queda fuego.", "Soup for twenty. They gather where there is still a fire."],
  ringer: ["El registre del campaner: tretze i tretze. Una campana, dues ciutats.", "El registro del campanero: trece y trece. Una campana, dos ciudades.", "The ringer's book: thirteen and thirteen. One bell, two cities."], diver: ["Un abric de bus, com el meu, posat a eixugar.", "Un abrigo de buzo, como el mío, puesto a secar.", "A diver's coat, like mine, hung up to dry."], mirror: ["Al mirall tinc corall al coll.", "En el espejo tengo coral en el cuello.", "In the mirror there is coral on my throat."],
};
/** What the Drowned say. On nights 1 to 3 it is only a moan; from the fourth on the words are written underneath. */
export const DROWNED = {
  noticed: [["Aquesta és casa meva.", "Esta es mi casa.", "This is my house."], ["Deixa'ns la llum.", "Déjanos la luz.", "Leave us the light."], ["Hi ha un nen a dins.", "Hay un niño dentro.", "There is a child inside."], ["No tornis a passar.", "No vuelvas a pasar.", "You will not pass again."]],
  kneel: [["És l'última que ens queda.", "Es la última que nos queda.", "It is the last one we have."], ["M'esperen.", "Me esperan.", "They are waiting for me."], ["Digue'ls que he aguantat.", "Diles que he aguantado.", "Tell them I held."]],
  spare: [["Per què?", "¿Por qué?", "Why?"], ["Vés-te'n.", "Vete.", "Go."], ["Gràcies.", "Gracias.", "Thank you."]],
};
export const LINES = { captain: ["Aquesta cançó…", "Esa canción…", "That song…"], captainStops: ["Encara baixes la guàrdia per la dreta.", "Aún bajas la guardia por la derecha.", "You still drop your guard on the right."], sealed: ["L'escala és plena d'aigua. Encara no era el tretzè.", "La escalera está llena de agua. Aún no era el decimotercero.", "The steps are full of water. It was not the thirteenth yet."], who: ["Un Ofegat. Guarda la llum d'aquestes cases, i jo he vingut a endur-me-la.", "Un Ahogado. Guarda la luz de estas casas, y yo he venido a llevármela.", "One of the Drowned. He guards the light of these houses, and I have come to take it."], risen: ["La llum del meu fanal els fa sortir de l'aigua.", "La luz de mi farol los hace salir del agua.", "The light of my lantern brings them up out of the water."], other: ["Aquest no és el de la primera nit. Aquest em vol ferir.", "Este no es el de la primera noche. Este me quiere herir.", "This is not the one from the first night. This one means to wound me."], again: ["Aquí vaig matar-ne un. N'hi ha un altre al seu lloc, i és més fort.", "Aquí maté a uno. Hay otro en su lugar, y es más fuerte.", "I killed one here. Another stands in his place, and he is stronger."], passes: ["A aquest el vaig deixar viure. Em coneix, i em deixa passar.", "A este lo dejé vivir. Me conoce, y me deja pasar.", "I let this one live. He knows me, and he lets me pass."], captainGone: ["Podia haver-me matat. Ha abaixat l'espasa i se n'ha anat.", "Podía haberme matado. Ha bajado la espada y se ha ido.", "He could have killed me. He lowered his sword and went away."], yields: ["Em podia haver ferit i no ho ha volgut. Ha deixat l'espasa: em deixa passar.", "Podía haberme herido y no ha querido. Ha dejado la espada: me deja pasar.", "He could have hurt me and chose not to. He has put down his sword: he lets me pass."], aliveStart: ["No hi ha aigua. Fa olor de pa.", "No hay agua. Huele a pan.", "There is no water. I can smell bread."], shut: ["Han tancat el porticó quan m'han vist.", "Han cerrado el postigo al verme.", "They closed the shutter when they saw me."] };
export const CHOICES = { vesper: ["Que visqui Vesper", "Que viva Vesper", "Let Vesper live"], below: ["Que visqui la ciutat de baix", "Que viva la ciudad de abajo", "Let the city below live"], break: ["Trencar la campana", "Romper la campana", "Break the bell"], vesperSub: ["La campana és teva. La llum es queda a dalt.", "La campana es tuya. La luz se queda arriba.", "The bell is yours. The light stays above."], belowSub: ["Tota la llum torna a les cases d'on va sortir.", "Toda la luz vuelve a las casas de donde salió.", "All the light goes back to the homes it came from."], breakSub: ["Les dues ciutats, juntes. Ningú no sap qui viurà.", "Las dos ciudades, juntas. Nadie sabe quién vivirá.", "Both cities, together. Nobody knows who will live."] };
export const NAMES = { iria: ["Iria", "Iria", "Iria"], oda: ["Mare Oda", "Madre Oda", "Mother Oda"], corb: ["Corb", "Corb", "Corb"], elna: ["Elna", "Elna", "Elna"], nil: ["Nil", "Nil", "Nil"] };
const at = { ca: 0, es: 1, en: 2 };
export const pick = (triple, lang) => triple[at[lang] ?? 2];
export const linesOf = (id, run) => SCENES[id].lines.filter((l) => !l.when || l.when(run));
