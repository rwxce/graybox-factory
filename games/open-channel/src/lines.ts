// Every spoken line, thought and written page, in Catalan, Spanish and English: [ca, es, en].
// `who` picks the voice: me = a thought (no voice), jan = you on the radio, the rest are other people.
export type Who = 'me' | 'jan' | 'bruno' | 'pau' | 'v7' | 'guide' | 'ona' | 'patrol' | 'beacon' | 'relief' | 'whisper'
export type Line = { who: Who; t: [string, string, string] }
const L = (who: Who, ca: string, es: string, en: string): Line => ({ who, t: [ca, es, en] })

export const lines = {
  // Prologue
  p_drive: L('me', 'Ningú no ha pujat aquesta pista avui. Ni la llevaneus.', 'Nadie ha subido esta pista hoy. Ni la quitanieves.', 'Nobody has driven this track today. Not even the plough.'),
  p_barrier: L('me', 'La barrera és abaixada. Ningú no m’ha dit res d’una barrera.', 'La barrera está bajada. Nadie me dijo nada de una barrera.', 'The barrier is down. Nobody said anything about a barrier.'),
  p_walk: L('me', 'Deu minuts a peu, ha dit. Es fa fosc.', 'Diez minutos a pie, dijo. Se va la luz.', 'Ten minutes on foot, she said. The light’s going.'),
  p_cabin: L('me', 'Allà és. Cap llum encesa.', 'Ahí está. Ninguna luz encendida.', 'There it is. No lights on.'),
  // Chapter 1
  c1_door: L('me', 'És obert. La clau és al pany. Per dins.', 'Está abierto. La llave está en la cerradura. Por dentro.', 'It’s open. The key is in the lock. On the inside.'),
  c1_dinner: L('me', 'Llenties. Fredes. La cullera encara és dins el plat.', 'Lentejas. Frías. La cuchara sigue dentro del plato.', 'Lentils. Cold. The spoon is still in the plate.'),
  c1_coat: L('me', 'El seu abric. Les claus del cobert són a la butxaca. Per què marxaria sense abric?', 'Su abrigo. Las llaves del cobertizo están en el bolsillo. ¿Por qué se iría sin abrigo?', 'His coat. The shed keys are in the pocket. Why would he leave without his coat?'),
  c1_rules: L('me', 'Algú hi ha afegit les tres últimes a mà.', 'Alguien añadió las tres últimas a mano.', 'Someone added the last three by hand.'),
  c1_shed: L('me', 'El dipòsit és gairebé buit. Hi ha una garrafa a la paret.', 'El depósito está casi vacío. Hay una garrafa en la pared.', 'The tank is nearly dry. There’s a can by the wall.'),
  c1_pull: L('me', 'Vinga…', 'Vamos…', 'Come on…'),
  c1_light: L('me', 'Llum.', 'Luz.', 'Light.'),
  c1_locked: L('me', 'Tancat. Les claus deuen ser a la cabana.', 'Cerrado. Las llaves estarán en la cabaña.', 'Locked. The keys must be in the cabin.'),
  c1_book: L('me', 'Diu el que he fet avui. Hora per hora.', 'Dice lo que he hecho hoy. Hora por hora.', 'It says what I did today. Hour by hour.'),
  c1_beacon: L('beacon', 'Estació automàtica del Coll. Menys vuit graus. Vent del nord-oest, trenta. Visibilitat, cinquanta metres. Repeteixo.', 'Estación automática del Coll. Menos ocho grados. Viento del noroeste, treinta. Visibilidad, cincuenta metros. Repito.', 'Coll automatic station. Minus eight. Wind north-west, thirty. Visibility fifty metres. Repeating.'),
  c1_beacon2: L('beacon', 'Estació automàtica del Coll. Un operador a l’estació. Dos operadors a l’estació. Repeteixo.', 'Estación automática del Coll. Un operador en la estación. Dos operadores en la estación. Repito.', 'Coll automatic station. One operator on site. Two operators on site. Repeating.'),
  // Chapter 2
  c2_station: L('me', 'Menys nou. Vent de trenta-vuit, nord-oest.', 'Menos nueve. Viento de treinta y ocho, noroeste.', 'Minus nine. Wind thirty-eight, north-west.'),
  c2_brew: L('me', 'Quatre minuts. Tot va lent aquí dalt.', 'Cuatro minutos. Todo va lento aquí arriba.', 'Four minutes. Everything is slow up here.'),
  c2_cup: L('me', 'Calenta. Bé.', 'Caliente. Bien.', 'Hot. Good.'),
  c2_older: L('me', 'El seu missatge és d’abans que el meu.', 'Su mensaje es de antes que el mío.', 'Her message is older than mine.'),
  b1: L('bruno', 'Repetidor del Coll, aquí Bruno, em copieu? Aleix?', 'Repetidor del Coll, aquí Bruno, ¿me copiáis? ¿Aleix?', 'Coll relay, this is Bruno, do you copy? Aleix?'),
  b1a: L('jan', 'Aquí el repetidor. Endavant, Bruno.', 'Aquí el repetidor. Adelante, Bruno.', 'Relay here. Go ahead, Bruno.'),
  b1b: L('jan', 'L’Aleix no hi és. El cobreixo jo.', 'Aleix no está. Le cubro yo.', 'Aleix isn’t here. I’m covering.'),
  b2: L('bruno', 'Estic encallat sota el coll. La neu ha caigut de cop. Pots trucar la llevaneus?', 'Estoy atascado bajo el puerto. La nieve ha caído de golpe. ¿Puedes llamar a la quitanieves?', 'I’m stuck below the pass. The snow came down all at once. Can you call the plough?'),
  b2a: L('jan', 'Truco la llevaneus. Queda’t a la cabina.', 'Llamo a la quitanieves. Quédate en la cabina.', 'I’ll call the plough. Stay in the cab.'),
  b2b: L('jan', 'Aquesta nit no es mou res. Deixa el motor engegat.', 'Esta noche no se mueve nada. Deja el motor encendido.', 'Nothing’s moving tonight. Keep the engine running.'),
  b3: L('bruno', 'Escolta… quan he passat per la vostra barrera hi havia algú pujant a peu. Sense llanterna. Li he fet llums i no s’ha girat.', 'Escucha… cuando he pasado por vuestra barrera había alguien subiendo a pie. Sin linterna. Le he dado las luces y no se ha girado.', 'Listen… when I came past your barrier there was someone walking up. No torch. I flashed my lights and they didn’t turn.'),
  b4: L('bruno', 'Segur que no és res. Digues a l’Aleix que el cafè el pago jo. Corto.', 'Seguro que no es nada. Dile a Aleix que el café lo pago yo. Corto.', 'Probably nothing. Tell Aleix the coffee’s on me. Out.'),
  pa1: L('pau', 'Hola? És el repetidor? Sóc en Pau. De la ràdio de casa. Canvi.', '¿Hola? ¿Es el repetidor? Soy Pau. De la radio de casa. Cambio.', 'Hello? Is that the relay? It’s Pau. From my radio at home. Over.'),
  pa1a: L('jan', 'Pau, és tard. No hauries de dormir?', 'Pau, es tarde. ¿No deberías estar durmiendo?', 'Pau, it’s late. Shouldn’t you be asleep?'),
  pa1b: L('jan', 'Aquí el repetidor. Qui ets?', 'Aquí el repetidor. ¿Quién eres?', 'Relay here. Who is this?'),
  pa2: L('pau', 'Escolto cada nit. L’Aleix em deixa. Diu que la muntanya parla.', 'Escucho cada noche. Aleix me deja. Dice que la montaña habla.', 'I listen every night. Aleix lets me. He says the mountain talks.'),
  pa3: L('pau', 'Qui és l’altra persona que hi ha amb tu?', '¿Quién es la otra persona que está contigo?', 'Who’s the other person with you?'),
  pa3a: L('jan', 'No hi ha ningú més aquí.', 'No hay nadie más aquí.', 'There’s nobody else here.'),
  pa3b: L('jan', 'Quina altra persona?', '¿Qué otra persona?', 'What other person?'),
  pa4: L('pau', 'La que contesta quan tu no parles. Pel set.', 'La que contesta cuando tú no hablas. Por el siete.', 'The one who answers when you’re not talking. On seven.'),
  pa5: L('pau', 'L’Aleix diu que mai pel set després de mitjanit. Bona nit.', 'Aleix dice que nunca por el siete después de medianoche. Buenas noches.', 'Aleix says never on seven after midnight. Goodnight.'),
  c2_cold: L('me', 'Ja és freda. No l’he ni tastat.', 'Ya está fría. Ni la he probado.', 'It’s cold already. I never even tasted it.'),
  c2_dead: L('me', 'Mort. Tots els canals.', 'Muerto. Todos los canales.', 'Dead. Every channel.'),
  c2_handheld: L('me', 'La ràdio de mà. I la llanterna.', 'La radio de mano. Y la linterna.', 'The handheld. And the torch.'),
  c2_sip: L('me', 'Un últim glop.', 'Un último sorbo.', 'One last sip.'),
  // Chapter 3
  g1: L('guide', 'Repetidor. Ja ets al camí. Bé. Segueix les fites taronja.', 'Repetidor. Ya estás en el camino. Bien. Sigue los hitos naranjas.', 'Relay. You’re on the path. Good. Follow the orange markers.'),
  g1a: L('jan', 'Qui parla?', '¿Quién habla?', 'Who is this?'),
  g2: L('guide', 'No et paris al campament.', 'No te pares en el campamento.', 'Don’t stop at the camp.'),
  c3_camp: L('me', 'Una tenda. Ningú no acampa aquí dalt al gener.', 'Una tienda. Nadie acampa aquí arriba en enero.', 'A tent. Nobody camps up here in January.'),
  c3_tent: L('me', 'Buida. Un sac de dormir tancat. Un termo. Encara calent.', 'Vacía. Un saco de dormir cerrado. Un termo. Todavía caliente.', 'Empty. A sleeping bag, zipped up. A thermos. Still warm.'),
  c3_chair: L('me', 'La cadira mira cap al repetidor.', 'La silla mira hacia el repetidor.', 'The chair faces the relay.'),
  g3: L('guide', 'Ara a l’esquerra.', 'Ahora a la izquierda.', 'Left now.'),
  c3_how: L('me', 'No li he dit on era.', 'No le he dicho dónde estaba.', 'I never said where I was.'),
  g4: L('guide', 'No et giris.', 'No te gires.', 'Don’t turn round.'),
  g5: L('guide', 'Bé. Rearma la caixa. Després torna a casa.', 'Bien. Rearma la caja. Después vuelve a casa.', 'Good. Reset the box. Then come home.'),
  c3_green: L('me', 'Verd. Torna a haver-hi senyal.', 'Verde. Vuelve a haber señal.', 'Green. The signal’s back.'),
  c3_home: L('me', 'A casa.', 'A casa.', 'Home.'),
  // Chapter 4
  c4_book: L('me', 'Mitjanit passada. I la llibreta ja ho sap.', 'Pasada la medianoche. Y la libreta ya lo sabe.', 'Past midnight. And the logbook already knows.'),
  v1: L('v7', 'Repetidor. Tens una creu a la finestra. Quatre vidres.', 'Repetidor. Tienes una cruz en la ventana. Cuatro cristales.', 'Relay. There’s a cross in your window. Four panes.'),
  v2: L('v7', 'La neu arriba al segon vidre. Hi ha una tassa a l’ampit.', 'La nieve llega al segundo cristal. Hay una taza en el alféizar.', 'The snow is up to the second pane. There’s a cup on the sill.'),
  v3: L('v7', 'El teu llum és l’únic encès de tota la muntanya. Contesta’m, Jan.', 'Tu luz es la única encendida en toda la montaña. Contéstame, Jan.', 'Your lamp is the only light on the mountain. Answer me, Jan.'),
  v3a: L('jan', 'Qui ets?', '¿Quién eres?', 'Who is this?'),
  v3b: L('jan', 'Aparta’t de la meva finestra.', 'Apártate de mi ventana.', 'Get away from my window.'),
  v3c: L('jan', 'Aleix?', '¿Aleix?', 'Aleix?'),
  v4a: L('v7', 'Ja ho saps. M’has estat contestant tota la nit.', 'Ya lo sabes. Me has estado contestando toda la noche.', 'You know who. You’ve been answering me all night.'),
  v4b: L('v7', 'No sóc a la finestra. Sóc a la porta.', 'No estoy en la ventana. Estoy en la puerta.', 'I’m not at your window. I’m at the door.'),
  v4c: L('v7', 'Sí. Obre’m. Fa fred.', 'Sí. Ábreme. Hace frío.', 'Yes. Let me in. It’s cold.'),
  s1: L('jan', 'Aquí el repetidor del Coll. Hi ha algú dins la cabana. Sóc sota la taula.', 'Aquí el repetidor del Coll. Hay alguien dentro de la cabaña. Estoy debajo de la mesa.', 'This is the Coll relay. Someone is inside the cabin. I’m under the desk.'),
  s2: L('jan', 'Si us plau. No obriu la porta. No és la patrulla.', 'Por favor. No abráis la puerta. No es la patrulla.', 'Please. Don’t open the door. It isn’t the patrol.'),
  c4_mine: L('me', 'Aquesta era la meva veu.', 'Esa era mi voz.', 'That was my voice.'),
  c4_back: L('me', 'S’ha tornat a encendre sola.', 'Se ha vuelto a encender sola.', 'It switched itself back on.'),
  c4_power: L('me', 'S’ha anat el corrent.', 'Se ha ido la luz.', 'The power’s gone.'),
  c4_dead: L('me', 'La ràdio de mà no té bateria. Ha estat al carregador tota la nit.', 'La radio de mano no tiene batería. Ha estado en el cargador toda la noche.', 'The handheld is dead. It’s been on the charger all night.'),
  c4_steps: L('me', 'Petjades. Més grans que les meves. Surten dels arbres i s’aturen a la paret.', 'Huellas. Más grandes que las mías. Salen de los árboles y se paran en la pared.', 'Footprints. Bigger than mine. They come out of the trees and stop at the wall.'),
  c4_cap: L('me', 'El tap del dipòsit és tret. Algú l’ha buidat.', 'El tapón del depósito está quitado. Alguien lo ha vaciado.', 'The fuel cap is off. Someone drained it.'),
  c4_tired: L('me', 'Només un moment. Tanco els ulls un moment.', 'Solo un momento. Cierro los ojos un momento.', 'Just a moment. I’ll close my eyes for a moment.'),
  // Chapter 5
  c5_book: L('me', '“El meu cotxe”. No és la meva lletra. O sí.', '“Mi coche”. No es mi letra. O sí.', '“My car”. That isn’t my handwriting. Or it is.'),
  o1: L('ona', 'Hola? Algú? Si us plau. Sóc a la muntanya, al costat d’un refugi de pedra. Veig una llum més amunt.', '¿Hola? ¿Alguien? Por favor. Estoy en la montaña, junto a un refugio de piedra. Veo una luz más arriba.', 'Hello? Anyone? Please. I’m on the mountain, by a stone hut. I can see a light up the hill.'),
  o2: L('ona', 'M’he trencat el turmell. No em sento les mans.', 'Me he roto el tobillo. No siento las manos.', 'My ankle’s gone. I can’t feel my hands.'),
  o2a: L('jan', 'Queda’t al refugi. Vinc.', 'Quédate en el refugio. Voy.', 'Stay at the hut. I’m coming.'),
  o2b: L('jan', 'No puc deixar el repetidor. Truco el rescat. No et moguis.', 'No puedo dejar el repetidor. Llamo al rescate. No te muevas.', 'I can’t leave the relay. I’ll call rescue. Stay where you are.'),
  o3: L('ona', 'Veig la teva llanterna. Ja ets a prop.', 'Veo tu linterna. Ya estás cerca.', 'I can see your torch. You’re close.'),
  c5_car: L('me', 'El seu cotxe. Neu al sostre, la porta oberta. Les claus són al contacte.', 'Su coche. Nieve en el techo, la puerta abierta. Las llaves están en el contacto.', 'His car. Snow on the roof, the door open. The keys are in it.'),
  c5_phone: L('me', 'El seu mòbil al seient. L’últim missatge és a la Teresa: “Al repetidor. El generador funciona.” És el que he escrit jo.', 'Su móvil en el asiento. El último mensaje es para Teresa: “En el repetidor. El generador funciona.” Es el que he escrito yo.', 'His phone on the seat. The last message is to Teresa: “At the relay. Generator’s on.” That’s what I wrote.'),
  c5_hut: L('me', 'No hi ha ningú. Només una ràdio damunt la taula. Encesa.', 'No hay nadie. Solo una radio encima de la mesa. Encendida.', 'Nobody. Just a radio on the table. Switched on.'),
  o4: L('ona', 'Hola? Algú? Si us plau. Sóc a la muntanya, al costat d’un refugi de pedra…', '¿Hola? ¿Alguien? Por favor. Estoy en la montaña, junto a un refugio de piedra…', 'Hello? Anyone? Please. I’m on the mountain, by a stone hut…'),
  c5_same: L('me', 'Les mateixes paraules. Exactament les mateixes.', 'Las mismas palabras. Exactamente las mismas.', 'The same words. Exactly the same.'),
  pt1: L('patrol', 'Repetidor, patrulla de muntanya. Rebut el de l’excursionista. Pugem a primera hora.', 'Repetidor, patrulla de montaña. Recibido lo del excursionista. Subimos a primera hora.', 'Relay, mountain patrol. We copy the hiker. We’ll come up at first light.'),
  pt2: L('patrol', 'I repetidor… hem trobat un cotxe al pont. És del vostre operador. Quedeu-vos a dins.', 'Y repetidor… hemos encontrado un coche en el puente. Es de vuestro operador. Quedaos dentro.', 'And relay… we found a car by the bridge. It’s your operator’s. Stay inside.'),
  o5: L('ona', 'Si us plau… fa tant de fred…', 'Por favor… hace tanto frío…', 'Please… it’s so cold…'),
  o6: L('ona', 'Et veig a la finestra.', 'Te veo en la ventana.', 'I can see you in the window.'),
  c5_shut: L('me', 'Dos anys.', 'Dos años.', 'Two years.'),
  // Chapter 6
  c6_book: L('me', 'Això és tot. La resta de la pàgina és en blanc.', 'Eso es todo. El resto de la página está en blanco.', 'That’s all. The rest of the page is blank.'),
  c6_steps: L('me', 'Passes a la neu. Algú és a fora.', 'Pasos en la nieve. Hay alguien fuera.', 'Steps in the snow. Someone’s outside.'),
  w1: L('whisper', 'Jan…', 'Jan…', 'Jan…'),
  w2: L('whisper', 'Jan. Sé que ets aquí.', 'Jan. Sé que estás aquí.', 'Jan. I know you’re here.'),
  w3: L('whisper', 'Jan… contesta…', 'Jan… contesta…', 'Jan… answer…'),
  c6_gone: L('me', 'Se n’ha anat. Crec.', 'Se ha ido. Creo.', 'It’s gone. I think.'),
  e_drive: L('me', 'No m’hi quedo ni un minut més.', 'No me quedo ni un minuto más.', 'I’m not staying another minute.'),
  e_car: L('me', 'Algú puja cap al repetidor. El relleu.', 'Alguien sube hacia el repetidor. El relevo.', 'Someone’s driving up to the relay. The relief.'),
  e_hold: L('me', 'Aguanta fins que es faci de dia.', 'Aguanta hasta que se haga de día.', 'Hold on until it’s light.'),
  v5: L('v7', 'Som la patrulla. Obre la porta.', 'Somos la patrulla. Abre la puerta.', 'It’s the patrol. Open the door.'),
  e_door: L('me', 'Ningú. Només petjades, cap als arbres.', 'Nadie. Solo huellas, hacia los árboles.', 'Nobody. Only footprints, into the trees.'),
  r1: L('relief', 'Hola? Sóc el relleu. M’han dit que aquest repetidor fa dos anys que és tancat… Hi ha algú?', '¿Hola? Soy el relevo. Me han dicho que este repetidor lleva dos años cerrado… ¿Hay alguien?', 'Hello? I’m the relief. They told me this relay’s been shut for two years… Is anyone there?'),
} satisfies Record<string, Line>
export type LineId = keyof typeof lines

// Written pages: the logbook (Aleix's hand), the sheet on the wall, the operator's phone.
export const pages = {
  rules: [
    'PROCEDIMENT DEL REPETIDOR · COLL\n1. Registre meteorològic cada hora en punt.\n2. Generador sempre per sobre d’un quart.\n3. Contesteu totes les crides dels canals 1 a 6.\n~No contesteu el canal 7 després de mitjanit.\n~No sortiu sense la ràdio.\n~Si us sentiu a vosaltres mateixos, apagueu.',
    'PROCEDIMIENTO DEL REPETIDOR · COLL\n1. Registro meteorológico cada hora en punto.\n2. Generador siempre por encima de un cuarto.\n3. Contestad todas las llamadas de los canales 1 a 6.\n~No contestéis el canal 7 después de medianoche.\n~No salgáis sin la radio.\n~Si os oís a vosotros mismos, apagad.',
    'RELAY PROCEDURE · COLL\n1. Weather log every hour on the hour.\n2. Keep the generator above a quarter.\n3. Answer every call on channels 1 to 6.\n~Do not answer channel 7 after midnight.\n~Do not go out without the radio.\n~If you hear yourself, switch off.',
  ],
  log1: [
    '17 de gener\n18:00 Barrera abaixada. He pujat a peu.\n19:00 Generador gairebé sec. L’he omplert. Llenties.\n19:40 He escrit a la T. Ha contestat abans.\n20:00 Prova de ràdio, canal 2. La cadira s’ha mogut.\n21:00 Cafè. Registre.',
    '17 de enero\n18:00 Barrera bajada. He subido a pie.\n19:00 Generador casi seco. Lo he llenado. Lentejas.\n19:40 He escrito a T. Ha contestado antes.\n20:00 Prueba de radio, canal 2. La silla se ha movido.\n21:00 Café. Registro.',
    '17 January\n18:00 Barrier down. Walked up.\n19:00 Generator nearly dry. Filled it. Lentils.\n19:40 Wrote to T. She answered first.\n20:00 Radio check, channel 2. The chair moved.\n21:00 Coffee. Log.',
  ],
  log2: [
    '21:00 Cafè. Registre. Menys nou.\n21:20 En Bruno, encallat. Ha vist algú a la barrera.\n21:40 El nen. M’ha preguntat qui hi ha amb mi.\n22:30 El cafè, fred abans de tastar-lo.\n23:10 Cau el senyal. Vaig a la torre.',
    '21:00 Café. Registro. Menos nueve.\n21:20 Bruno, atascado. Ha visto a alguien en la barrera.\n21:40 El niño. Me ha preguntado quién está conmigo.\n22:30 El café, frío antes de probarlo.\n23:10 Cae la señal. Voy a la torre.',
    '21:00 Coffee. Log. Minus nine.\n21:20 Bruno, stuck. Saw someone at the barrier.\n21:40 The kid. Asked who is with me.\n22:30 Coffee cold before I tasted it.\n23:10 Signal drops. Going to the tower.',
  ],
  log3: [
    '01:00 Algú pel set. Sabia com és la finestra.\n01:20 M’he sentit a mi mateix. No he apagat.\n01:40 Corrent. Petjades al cobert. No són meves.\n03:00 Una noia a la muntanya.',
    '01:00 Alguien por el siete. Sabía cómo es la ventana.\n01:20 Me he oído a mí mismo. No he apagado.\n01:40 Corriente. Huellas en el cobertizo. No son mías.\n03:00 Una chica en la montaña.',
    '01:00 Someone on seven. Knew the window.\n01:20 I heard myself. I didn’t switch off.\n01:40 Power. Footprints in the shed. Not mine.\n03:00 A girl on the mountain.',
  ],
  log4: [
    '03:00 Una noia a la muntanya. Veu el meu llum.\n03:20 He sortit. O no.\n04:00 El meu cotxe al pont. La porta oberta.\n04:50 Ella diu que em veu a la finestra.',
    '03:00 Una chica en la montaña. Ve mi luz.\n03:20 He salido. O no.\n04:00 Mi coche en el puente. La puerta abierta.\n04:50 Ella dice que me ve en la ventana.',
    '03:00 A girl on the mountain. She can see my light.\n03:20 I went out. Or I didn’t.\n04:00 My car by the bridge. The door open.\n04:50 She says she sees me in the window.',
  ],
  log5: ['05:00 Arriba el relleu.', '05:00 Llega el relevo.', '05:00 The relief arrives.'],
}
export type PageId = keyof typeof pages

// The phone: Teresa, your boss. `at` is the time shown on her message; `mine` is your draft.
export const texts = {
  t0: { her: ['L’Aleix no contesta des d’ahir. Pots cobrir aquesta nit al repetidor del Coll?', 'Aleix no contesta desde ayer. ¿Puedes cubrir esta noche en el repetidor del Coll?', 'Aleix hasn’t answered since yesterday. Can you cover tonight at the Coll relay?'], mine: ['Hi vaig. A les sis sóc a dalt.', 'Voy. A las seis estoy arriba.', 'On my way. Up by six.'] },
  t1: { mine: ['Ja sóc al repetidor. El generador funciona. L’Aleix no hi és.', 'Ya estoy en el repetidor. El generador funciona. Aleix no está.', 'At the relay. Generator’s on. Aleix isn’t here.'], her: ['Bé. No pateixis per l’Aleix. Registre a les nou.', 'Bien. No te preocupes por Aleix. Registro a las nueve.', 'Good. Don’t worry about Aleix. Log at nine.'] },
  t2: { mine: ['Ha caigut el senyal. Vaig a mirar la torre?', 'Se ha caído la señal. ¿Voy a mirar la torre?', 'Signal’s down. Should I check the tower?'], her: ['Ja ho sé. Agafa la ràdio de mà. Ves a la torre.', 'Ya lo sé. Coge la radio de mano. Ve a la torre.', 'I know. Take the handheld. Go to the tower.'] },
  t3: { mine: ['Tall de corrent. Arreglat. Hi havia algú al cobert.', 'Corte de luz. Arreglado. Había alguien en el cobertizo.', 'Power cut. Fixed it. Someone was in the shed.'], her: ['Qui hi ha amb tu? Sento dues veus al teu canal.', '¿Quién está contigo? Oigo dos voces en tu canal.', 'Who’s with you? I can hear two voices on your channel.'] },
  t4: { mine: ['Teresa, ve la patrulla?', 'Teresa, ¿viene la patrulla?', 'Teresa, is the patrol coming?'], her: ['Amb qui parles? Aquest repetidor fa dos anys que és tancat.', '¿Con quién hablas? Ese repetidor lleva dos años cerrado.', 'Who are you talking to? That relay has been shut for two years.'] },
}
export type TextId = keyof typeof texts
