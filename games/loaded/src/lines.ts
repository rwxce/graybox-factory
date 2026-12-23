// What the rivals say. Every line is written three times, not translated: the joke has to work in each language.
// Double quotes here, because Catalan and English are full of apostrophes. At most 60 characters: the bubble is small on a phone.
import { settings, type Lang } from './settings.ts'
import type { RivalId } from './sim/rivals.ts'

export type Moment = 'greet' | 'again' | 'winHand' | 'loseHand' | 'bigHand' | 'bust' | 'myBust' | 'seen' | 'nearly' | 'away' | 'suspicious' | 'handsUp' | 'sorry' | 'caught' | 'swallow' | 'accused' | 'innocent' | 'distract' | 'pleased' | 'offended' | 'double' | 'fold' | 'cheat' | 'won' | 'lost' | 'barrel'
/** Catalan, Spanish, English. A missing one does not compile. */
export type Say = readonly [ca: string, es: string, en: string]
export const AT: Record<Lang, 0 | 1 | 2> = { ca: 0, es: 1, en: 2 }

// winHand, won: the rival's victories. loseHand, lost: yours. accused: you were right. innocent: you were wrong.
export const LINES: Record<RivalId, Record<Moment, readonly Say[]>> = {
  pim: {
    greet: [
      ["Jo no faig mai trampes. Vaig començar dilluns.", "Yo nunca hago trampas. Empecé el lunes.", "I never cheat. I only started on Monday."],
      ["No estic suant. És el llum, que em degota a sobre.", "No sudo. Es la lámpara, que me gotea encima.", "I'm not sweating. The lamp is dripping on me."],
    ],
    again: [
      ["Ah, hola. Ja havia escrit a la mare que guanyava.", "Vaya. Ya le había escrito a mi madre que gané.", "Oh. I'd already written to Mum that I won."],
      ["Has tornat! La gent sol aprofitar per fugir.", "¡Has vuelto! La gente suele aprovechar para huir.", "You came back! People usually run while they can."],
    ],
    winHand: [
      ["He guanyat? I ara què en faig, de les mans?", "¿He ganado? ¿Y ahora qué hago con las manos?", "I won? What do I do with my hands now?"],
      ["Perdona! Vull dir: ha! Vull dir: perdona.", "¡Perdón! Digo... ¡ja! Digo... perdón.", "Sorry! I mean, ha! I mean, sorry."],
      ["Guanyo! Que algú ho apunti, que jo tremolo.", "¡Gano! Que alguien lo apunte, que yo tiemblo.", "I win! Somebody write it down, I'm shaking."],
    ],
    loseHand: [
      ["Gairebé guanyo. Només em faltaven els punts.", "Casi gano. Solo me faltaban los puntos.", "I nearly had it. I was only missing the points."],
      ["No passa res. Això és suor, no són llàgrimes.", "No pasa nada. Esto es sudor, no lágrimas.", "I'm fine. That's sweat, not tears."],
      ["És el meu primer fracàs des d'aquest matí.", "Es mi primer fracaso desde esta mañana.", "That's my first failure since this morning."],
    ],
    bigHand: [
      ["Tant? Jo no sé ni comptar fins aquí.", "¿Tanto? Yo no sé ni contar hasta ahí.", "That many? I can't even count up to there."],
      ["Això es pot fer? Ho pregunto per copiar-ho.", "¿Eso se puede hacer? Lo pregunto para copiarlo.", "Can you do that? I'm asking so I can copy it."],
    ],
    bust: [
      ["Tres rates. Una s'assembla a la meva tieta.", "Tres ratas. Una se parece a mi tía.", "Three rats. One of them looks like my aunt."],
      ["Zero! Però és un zero molt treballat.", "¡Cero! Pero es un cero muy trabajado.", "Zero! But I put a lot of work into it."],
    ],
    myBust: [
      ["Tres rates! No ric, eh? És un tic.", "¡Tres ratas! No me río, ¿eh? Es un tic.", "Three rats! I'm not laughing. It's a twitch."],
      ["Ai. A mi em passa fins i tot sense daus.", "Uy. A mí me pasa hasta sin dados.", "Ouch. That happens to me even without dice."],
    ],
    seen: [
      ["Ep! Això ho vam fer dimarts a classe!", "¡Eh! ¡Eso lo dimos el martes en clase!", "Hey! We did that one in class on Tuesday!"],
      ["T'he vist! Em sembla. No, no: t'he vist!", "¡Te he visto! Creo. No, no: ¡te he visto!", "I saw you! I think. No, no: I saw you!"],
      ["La mà! Perdona que cridi. La mà!", "¡La mano! Perdona que grite. ¡La mano!", "Your hand! Sorry for shouting. Your hand!"],
    ],
    nearly: [
      ["Què feies? Res? Doncs jo tampoc.", "¿Qué hacías? ¿Nada? Pues yo tampoco.", "What were you doing? Nothing? Me neither."],
      ["S'ha mogut un dau o soc jo, que tremolo?", "¿Se ha movido un dado o soy yo, que tiemblo?", "Did a die move, or is that me shaking?"],
    ],
    away: [
      ["Un moment, que m'eixugo el front.", "Un momento, que me seco la frente.", "Hang on, just mopping my forehead."],
      ["I el meu mocador? El sec, vull dir.", "¿Y mi pañuelo? El seco, digo.", "Where's my hankie? The dry one, I mean."],
      ["Allò era una rata? De les de debò?", "¿Eso era una rata? ¿De las de verdad?", "Was that a rat? A real one?"],
      ["Espera, que porto la lliçó apuntada al puny.", "Espera, llevo la lección apuntada en el puño.", "Wait, I've got the lesson written on my cuff."],
    ],
    suspicious: [
      ["Suo més que abans. Per què deu ser?", "Sudo más que antes. ¿Por qué será?", "I'm sweating more than before. Why is that?"],
      ["Aquí passa alguna cosa. No em diguis què.", "Aquí pasa algo. No me digas qué.", "Something's going on. Don't tell me what."],
    ],
    handsUp: [
      ["Mans a la taula! Si us plau!", "¡Manos a la mesa! ¡Por favor!", "Hands on the table! Please!"],
      ["Mans a la taula! Ho he dit bé?", "¡Manos a la mesa! ¿Lo he dicho bien?", "Hands on the table! Did I say it right?"],
    ],
    sorry: [
      ["Perdona, perdona, perdona. I perdona.", "Perdón, perdón, perdón. Y perdón.", "Sorry, sorry, sorry. And sorry."],
      ["No hi ha res. Quina vergonya. Té, un llumí.", "No hay nada. Qué vergüenza. Toma, una cerilla.", "Nothing there. How awful of me. Have a match."],
    ],
    caught: [
      ["T'he enxampat! Mare, he enxampat algú!", "¡Te he pillado! ¡Mamá, he pillado a alguien!", "Caught you! Mum, I caught someone!"],
      ["És trucat! I ara què? Això encara no ho hem fet.", "¡Está trucado! ¿Y ahora qué? Eso aún no lo he dado.", "It's crooked! Now what? We haven't done this bit."],
    ],
    swallow: [
      ["T'has empassat un dau? Amb aigua, almenys!", "¿Te has tragado un dado? ¡Al menos con agua!", "You swallowed a die? At least have some water!"],
      ["Això no sortia a la lliçó de dimecres.", "Eso no salía en la lección del miércoles.", "That wasn't in Wednesday's lesson."],
    ],
    accused: [
      ["Sí, he estat jo! Quin descans!", "¡Sí, he sido yo! ¡Qué descanso!", "Yes, it was me! What a relief!"],
      ["M'has enxampat! Que m'ho signes?", "¡Me has pillado! ¿Me lo firmas?", "You caught me! Would you sign it for me?"],
    ],
    innocent: [
      ["Jo? Però si encara no en sé!", "¿Yo? ¡Pero si aún no sé!", "Me? But I don't know how yet!"],
      ["Ets la primera persona que m'hi veu capaç.", "Eres la primera persona que me ve capaz.", "You're the first person to believe I could."],
    ],
    distract: [
      ["On? On? Ai, mare! On?", "¿Dónde? ¿Dónde? ¡Ay, madre! ¿Dónde?", "Where? Where? Oh, Mum! Where?"],
      ["Darrere meu? Que és la mestressa?", "¿Detrás de mí? ¿Es la señora de abajo?", "Behind me? Is it her downstairs?"],
      ["No em facis això, que m'espanto de debò!", "¡No me hagas eso, que me asusto de verdad!", "Don't do that! I actually get scared!"],
    ],
    pleased: [
      ["Gràcies. Ara ploraré. Ah, no: suor.", "Gracias. Voy a llorar. Ah, no: es sudor.", "Thank you. I might cry. Oh, no. Sweat."],
      ["Que amable! Segur que ets d'aquest soterrani?", "¡Qué amable! ¿Seguro que eres de este sótano?", "So kind! Are you sure you're in the right cellar?"],
    ],
    offended: [
      ["Això m'ha fet mal. Aquí. I aquí també.", "Eso me ha dolido. Aquí. Y aquí también.", "That hurt. Here. And also here."],
      ["No ploro perquè ja suo prou.", "No lloro porque ya sudo bastante.", "I'd cry, but I'm already sweating enough."],
    ],
    double: [
      ["Doblo! Doblo? Qui ha dit això?", "¡Doblo! ¿Doblo? ¿Quién ha dicho eso?", "Double! Double? Who said that?"],
      ["Doblo. M'han dit que ho digui amb veu greu.", "Doblo. Me han dicho que ponga voz grave.", "Double. They told me to say it in a deep voice."],
    ],
    fold: [
      ["Em retiro amb dignitat. On l'he deixada?", "Me retiro con dignidad. ¿Dónde la he puesto?", "I fold, with dignity. Where did I put it?"],
      ["No, no, no. És a dir: no.", "No, no, no. O sea: no.", "No, no, no. In other words: no."],
    ],
    cheat: [],
    won: [
      ["He guanyat! A casa no s'ho creurà ningú!", "¡He ganado! ¡En casa no se lo va a creer nadie!", "I won! Nobody at home will believe it!"],
      ["Em sap greu. La roba me la quedo, oi?", "Lo siento mucho. La ropa me la quedo, ¿no?", "I'm so sorry. I do get to keep the clothes, right?"],
    ],
    lost: [
      ["El timbre és teu. Fa «ding». El «dong» no el trobo.", "El timbre es tuyo. Hace «ding». El «dong» no lo encuentro.", "The doorbell's yours. It goes 'ding'. I lost the 'dong'."],
      ["Torno a ser aprenent. Bé, no n'he deixat mai de ser.", "Vuelvo a ser aprendiz. Bueno, nunca he dejado de serlo.", "Back to being an apprentice. Well, I never stopped."],
    ],
    barrel: [
      ["No miro! No miro! Quin barril més maco!", "¡No miro! ¡No miro! ¡Qué barril más bonito!", "Not looking! Not looking! Lovely barrel!"],
      ["Miraré la paret. Quina paret més bona.", "Voy a mirar la pared. Qué buena pared.", "I'll look at the wall. What a good wall."],
    ],
  },

  odile: {
    greet: [
      ["Veig una gran victòria. O un penja-robes.", "Veo una gran victoria. O un perchero.", "I see a great victory. Or a coat stand."],
      ["Seu, seu. No, això soc jo. La cadira és allà.", "Siéntate. No, esa soy yo. La silla está ahí.", "Do sit. No, that's me. The chair's over there."],
    ],
    again: [
      ["Sabia que tornaries. Ho dic a tothom, per si de cas.", "Sabía que volverías. Se lo digo a todos, por si acaso.", "I knew you'd return. I tell everyone that, to be safe."],
      ["Ens coneixem? La veu em sona. La cara, gens.", "¿Nos conocemos? La voz me suena. La cara, nada.", "Have we met? I know the voice. The face, not at all."],
    ],
    winHand: [
      ["Ho he vist venir. És l'únic que he vist avui.", "Lo he visto venir. Es lo único que he visto hoy.", "I saw it coming. It's all I've seen today."],
      ["Guanyo jo? Gràcies per avisar-me.", "¿Gano yo? Gracias por avisar.", "Did I win? How kind of you to tell me."],
      ["Els astres m'estimen. Les escales, no tant.", "Los astros me adoran. Las escaleras, no tanto.", "The stars adore me. The stairs, less so."],
    ],
    loseHand: [
      ["Ja ho sabia. No t'he volgut espatllar la sorpresa.", "Ya lo sabía. No quería estropearte la sorpresa.", "I knew. I didn't want to spoil it for you."],
      ["La bola deia que sí. La bola és un meló.", "La bola decía que sí. La bola es un melón.", "The ball said yes. The ball is a melon."],
      ["Guanyes tu? Digue-m'ho a la cara. És cap aquí.", "¿Ganas tú? Dímelo a la cara. Está por aquí.", "You won? Say it to my face. It's over here."],
    ],
    bigHand: [
      ["Tants punts? Això ho veig fins i tot jo.", "¿Tantos puntos? Eso lo veo hasta yo.", "That many? Even I can see that."],
      ["Quina xifra més bonica. Llàstima no veure-la.", "Qué cifra tan bonita. Lástima no verla.", "A beautiful number. I do wish I could see it."],
    ],
    bust: [
      ["Tres rates? Jo hi veia tres àngels.", "¿Tres ratas? Yo veía tres ángeles.", "Three rats? I saw three angels."],
      ["Ja em semblava que sentia rosegar.", "Ya decía yo que oía roer.", "I thought I heard gnawing."],
    ],
    myBust: [
      ["Veig tres animalons. Que són teus?", "Veo tres animalitos. ¿Son tuyos?", "I see three little animals. Are they yours?"],
      ["Ho havia previst. Però per a dijous.", "Lo había previsto. Pero para el jueves.", "I foresaw this. I had it down for Thursday."],
    ],
    seen: [
      ["He sentit una mà! I gairebé l'he vista!", "¡He oído una mano! ¡Y casi la he visto!", "I heard that hand! I very nearly saw it!"],
      ["Toques un dau! O una galeta. Però toques!", "¡Tocas un dado! O una galleta. ¡Pero tocas!", "You're touching a die! Or a biscuit. But touching!"],
      ["Soc vident, no ximpleta. Treu la mà d'aquí.", "Soy vidente, no tonta. Quita esa mano.", "I'm a seer, not a fool. Take that hand away."],
    ],
    nearly: [
      ["Un esperit et remena els daus. Digues-li que pari.", "Un espíritu te toca los dados. Dile que pare.", "A spirit is at your dice. Tell it to stop."],
      ["He vist una mà. O una aranya amb mànigues.", "He visto una mano. O una araña con mangas.", "I saw a hand. Or a spider with cuffs."],
    ],
    away: [
      ["Em crida el més enllà. Ara torno.", "Me llama el más allá. Ahora vuelvo.", "The great beyond is calling. Back in a moment."],
      ["Saludaré aquell esperit. Bona nit, paraigua.", "Voy a saludar a ese espíritu. Hola, paraguas.", "I must greet that spirit. Good evening, umbrella."],
      ["Hi ha boira, a la bola. Ah, no: melmelada.", "Hay niebla en la bola. Ah, no: mermelada.", "There's fog in the ball. Ah, no. Jam."],
      ["I les meves ulleres? Ah, no en porto. Per orgull.", "¿Y mis gafas? Ah, no uso. Por orgullo.", "Where are my glasses? Ah, I don't wear any. Pride."],
    ],
    suspicious: [
      ["Sento plom. O és el meu collaret?", "Oigo plomo. ¿O es mi collar?", "I hear lead. Or is it my necklace?"],
      ["Els esperits murmuren. No m'agrada aquest to.", "Los espíritus murmuran. No me gusta ese tono.", "The spirits are muttering. I don't like their tone."],
    ],
    handsUp: [
      ["Mans a la taula! On és la taula?", "¡Manos a la mesa! ¿Dónde está la mesa?", "Hands on the table! Where's the table?"],
      ["Mans a la taula! Totes! Quantes en tens?", "¡Manos a la mesa! ¡Todas! ¿Cuántas tienes?", "Hands on the table! All of them! How many are there?"],
    ],
    sorry: [
      ["Són nets. La bola em deu una explicació.", "Están limpios. La bola me debe una explicación.", "Clean. The ball owes me an explanation."],
      ["Perdona. He confós el futur amb el sopar.", "Perdona. He confundido el futuro con la cena.", "Forgive me. I mistook the future for dinner."],
    ],
    caught: [
      ["Un dau trucat! El veig! Algú m'ho confirma?", "¡Un dado trucado! ¡Lo veo! ¿Alguien me lo confirma?", "A crooked die! I see it! Could someone confirm?"],
      ["Ho sabia! Aquesta vegada, de debò!", "¡Lo sabía! ¡Esta vez, de verdad!", "I knew it! This time I really did!"],
    ],
    swallow: [
      ["Quin soroll. Era una ametlla?", "Qué ruido. ¿Era una almendra?", "What a noise. Was that an almond?"],
      ["Veig un dau en el teu futur. Demà, cap al migdia.", "Veo un dado en tu futuro. Mañana, a mediodía.", "I see a die in your future. Tomorrow, around noon."],
    ],
    accused: [
      ["M'has vist? Que bé que hi veus!", "¿Me has visto? ¡Qué buena vista tienes!", "You saw me? What marvellous eyes!"],
      ["No era trampa. Era una predicció amb pressa.", "No era trampa. Era una predicción con prisa.", "It wasn't cheating. It was a prediction in a hurry."],
    ],
    innocent: [
      ["Trampes, jo? Si no trobo ni els daus!", "¿Trampas, yo? ¡Si no encuentro ni los dados!", "Me, cheat? I can barely find the dice!"],
      ["Això no ho he vist venir. M'ofèn el doble.", "Eso no lo he visto venir. Me ofende el doble.", "I didn't see that coming. It hurts twice as much."],
    ],
    distract: [
      ["Darrere meu? Per a mi, tot és darrere meu.", "¿Detrás de mí? Para mí, todo está detrás.", "Behind me? Darling, everything is behind me."],
      ["Ah, l'oncle Ernest! O una escombra.", "¡Ah, el tío Ernesto! O una escoba.", "Ah, Uncle Ernest! Or a broom."],
      ["Tens raó, hi ha una presència. És la paret.", "Es verdad, hay una presencia. Es la pared.", "You're right, there is a presence. It's the wall."],
    ],
    pleased: [
      ["Veig llum al teu voltant. O és la bombeta.", "Veo luz a tu alrededor. O es la bombilla.", "I see light all around you. Or it's the lamp."],
      ["T'espera un gran futur. Me l'acabo d'inventar.", "Te espera un gran futuro. Me lo acabo de inventar.", "A great future awaits you. I just made it up."],
    ],
    offended: [
      ["Et maleeixo. A tu o al penja-robes.", "Te maldigo. A ti o al perchero.", "I curse you. You, or the coat stand."],
      ["Això ho he vist perfectament. Amb les orelles.", "Eso lo he visto perfectamente. Con las orejas.", "I saw that perfectly. With my ears."],
    ],
    double: [
      ["Doblo. Els astres diuen que sí. O que no.", "Doblo. Los astros dicen que sí. O que no.", "Double. The stars say yes. Or no."],
      ["Doblo! Ho he llegit al te. Era cafè.", "¡Doblo! Lo he leído en el té. Era café.", "Double! I read it in the tea. It was coffee."],
    ],
    fold: [
      ["Em retiro. Algú veu la sortida?", "Me retiro. ¿Alguien ve la salida?", "I fold. Can anyone see the way out?"],
      ["Veig venir una derrota. La deixo passar.", "Veo venir una derrota. La dejo pasar.", "I see a defeat coming. I'll let it go by."],
    ],
    cheat: [],
    won: [
      ["Estava escrit. En lletra molt petita, però escrit.", "Estaba escrito. En letra muy pequeña, pero escrito.", "It was written. In very small print, but written."],
      ["Et llegiria la mà, però ja te l'he guanyada.", "Te leería la mano, pero ya te la he ganado.", "I'd read your palm, but I've just beaten it."],
    ],
    lost: [
      ["Veig una tetera que se'n va. Adeu, tetera.", "Veo una tetera que se va. Adiós, tetera.", "I see a teapot leaving. Goodbye, teapot."],
      ["He perdut? No m'expliquis el final!", "¿He perdido? ¡No me cuentes el final!", "I lost? Don't tell me the ending!"],
    ],
    barrel: [
      ["Quin vestit tan rodó. T'afavoreix.", "Qué traje tan redondo. Te favorece.", "What a round suit. It flatters you."],
      ["No hi veig gaire, i avui ho agraeixo.", "No veo gran cosa, y hoy lo agradezco.", "I can't see much, and today I'm grateful."],
    ],
  },

  anselm: {
    greet: [
      ["He fet vot de silenci. Deixa'm que t'ho expliqui.", "He hecho voto de silencio. Deja que te lo cuente.", "I've taken a vow of silence. Let me tell you about it."],
      ["No diré res. I després, tampoc. I a més...", "No diré nada. Y después, tampoco. Y además...", "I shall say nothing. And after that, nothing. Also..."],
    ],
    again: [
      ["Has tornat! Fa gairebé un minut que callo!", "¡Has vuelto! ¡Llevo casi un minuto en silencio!", "You're back! I've been silent for nearly a minute!"],
      ["On érem? Ah, sí: jo callava.", "¿Por dónde íbamos? Ah, sí: yo callaba.", "Where were we? Ah yes, I was being silent."],
    ],
    winHand: [
      ["Sense comentaris. Només tres. El primer...", "Sin comentarios. Solo tres. El primero...", "No comment. Just three comments. The first..."],
      ["El silenci té premi. Ho dic sovint i ben fort.", "El silencio tiene premio. Lo digo mucho y muy alto.", "Silence is rewarded. I say so often, and loudly."],
      ["La humilitat m'impedeix dir que jugo de meravella.", "La humildad me impide decir que juego de maravilla.", "Humility forbids me to say how good I am."],
    ],
    loseHand: [
      ["M'he quedat sense paraules. Te'n dic unes quantes.", "Me he quedado sin palabras. Te digo unas cuantas.", "I'm lost for words. Here are a few of them."],
      ["Ho accepto en silenci. EN SILENCI! Que em sents?", "Lo acepto en silencio. ¡EN SILENCIO! ¿Me oyes?", "I accept it in silence. IN SILENCE! Do you hear?"],
      ["El cel em posa a prova. Avui, amb mala idea.", "El cielo me pone a prueba. Hoy, con mala idea.", "Heaven is testing me. Today it's being petty."],
    ],
    bigHand: [
      ["Miracle! O trampa. De lluny s'assemblen molt.", "¡Milagro! O trampa. De lejos se parecen mucho.", "A miracle! Or a cheat. From afar they look alike."],
      ["Per això trencaria el vot, si me'n quedés gens.", "Por esto rompería el voto, si me quedara algo.", "I'd break my vow for that, if any of it were left."],
    ],
    bust: [
      ["Tres rates! Diria una paraula. En diré nou.", "¡Tres ratas! Diría una palabra. Diré nueve.", "Three rats! I'd say one word. I'll say nine."],
      ["Al monestir n'hi havia. Callaven més que jo.", "En el convento había. Callaban más que yo.", "We had rats at the abbey. Quieter than me."],
    ],
    myBust: [
      ["Tres rates. Un minut de silenci. Ja està.", "Tres ratas. Un minuto de silencio. Ya está.", "Three rats. A minute's silence. There, done."],
      ["Les rates són criatures de Déu. Totes tres.", "Las ratas son criaturas de Dios. Las tres.", "Rats are God's creatures. All three of them."],
    ],
    seen: [
      ["He vist la mà! No ho diré a ningú! EH, TOTHOM!", "¡He visto la mano! ¡No diré nada! ¡EH, TODOS!", "I saw that hand! I won't tell! HEY, EVERYONE!"],
      ["Pecat! T'ho dic fluixet: PECAT!", "¡Pecado! Te lo digo bajito: ¡PECADO!", "Sin! I'll whisper it: SIN!"],
      ["Aquest dau no s'ha girat per gràcia divina.", "Ese dado no se ha girado por gracia divina.", "That die did not turn by the grace of God."],
    ],
    nearly: [
      ["No dic res. Però ho dic amb molta intenció.", "No digo nada. Pero lo digo con mucha intención.", "I say nothing. But I say it very pointedly."],
      ["Un segon més i t'enduies un sermó.", "Un segundo más y te llevabas un sermón.", "One more second and you'd have had a sermon."],
    ],
    away: [
      ["Tanco els ulls i reso. En veu alta, és clar.", "Cierro los ojos y rezo. En voz alta, claro.", "I close my eyes in prayer. Out loud, of course."],
      ["Un moment de recolliment. Amb tres anècdotes.", "Un momento de recogimiento. Con tres anécdotas.", "A moment of reflection. It has three anecdotes."],
      ["Com deia sant Blai... Què deia, sant Blai?", "Como decía san Blas... ¿Qué decía san Blas?", "As Saint Blaise used to say... What did he say?"],
      ["Sents les campanes? No? Doncs escolta'm a mi.", "¿Oyes las campanas? ¿No? Pues escúchame a mí.", "Can you hear the bells? No? Then listen to me."],
    ],
    suspicious: [
      ["Fa olor de pintura. De jove, jo pintava sants.", "Huele a pintura. De joven, yo pintaba santos.", "I smell paint. I used to paint saints, you know."],
      ["Tinc un dubte. Te'l resumeixo en una hora.", "Tengo una duda. Te la resumo en una hora.", "I have a doubt. I'll sum it up in an hour."],
    ],
    handsUp: [
      ["Mans a la taula! I silenci, que parlo jo!", "¡Manos a la mesa! ¡Y silencio, que hablo yo!", "Hands on the table! And silence, I'm talking!"],
      ["Mans a la taula! Juntes no, que no és missa!", "¡Manos a la mesa! ¡Juntas no, que no es misa!", "Hands on the table! Not together, this isn't Mass!"],
    ],
    sorry: [
      ["Perdó. De penitència, callaré. A partir de demà.", "Perdón. De penitencia, callaré. A partir de mañana.", "Forgive me. As penance I'll be silent. From tomorrow."],
      ["Nets com una patena. Perdona'm, i escolta'm.", "Limpios como una patena. Perdona, y escucha.", "Clean as a whistle. Forgive me, and hear me out."],
    ],
    caught: [
      ["Trucat! Confessa't. No ho sabrà gairebé ningú.", "¡Trucado! Confiésate. No lo sabrá casi nadie.", "Crooked! Confess. I'll tell hardly anyone."],
      ["Aquest dau anirà a l'infern. Passant per la paret.", "Ese dado irá al infierno. Pasando por la pared.", "That die is going to hell. By way of my wall."],
    ],
    swallow: [
      ["Menjar sense beneir la taula! Quin escàndol!", "¡Comer sin bendecir la mesa! ¡Qué escándalo!", "Eating without saying grace! Shocking!"],
      ["Allò era un dau? En ple dejuni?", "¿Eso era un dado? ¿En pleno ayuno?", "Was that a die? On a fast day?"],
    ],
    accused: [
      ["Ho confesso! I allò del vi. I allò del ruc.", "¡Lo confieso! Y lo del vino. Y lo del burro.", "I confess! Also the wine. Also the donkey."],
      ["Un frare no fa trampes. Fa excepcions.", "Un fraile no hace trampas. Hace excepciones.", "A monk doesn't cheat. He makes exceptions."],
    ],
    innocent: [
      ["Soc innocent! I en parlarem tota la nit.", "¡Soy inocente! Y lo hablaremos toda la noche.", "I'm innocent! And we'll discuss it all night."],
      ["Et perdono. Seu, que t'explico per què.", "Te perdono. Siéntate, que te explico por qué.", "I forgive you. Sit down and I'll explain why."],
    ],
    distract: [
      ["Un àngel? Digue-li que s'esperi, que parlo jo!", "¿Un ángel? ¡Dile que espere, que hablo yo!", "An angel? Tell it to wait, I'm talking!"],
      ["Algú que m'escolta? On?", "¿Alguien que me escucha? ¿Dónde?", "Someone who's listening to me? Where?"],
      ["És l'abat? Digue-li que no he dit ni piu!", "¿Es el abad? ¡Dile que no he dicho ni pío!", "Is it the abbot? Tell him I haven't said a word!"],
    ],
    pleased: [
      ["Quin goig, que t'escoltin. T'ho torno a explicar.", "Qué gusto que te escuchen. Te lo cuento otra vez.", "How lovely to be heard. I'll tell it again."],
      ["Amén. I això només és el pròleg.", "Amén. Y eso es solo el prólogo.", "Amen. And that was only the preface."],
    ],
    offended: [
      ["No et parlo més. Ara t'explico per què.", "No te hablo más. Ahora te explico por qué.", "I'm not speaking to you. Let me explain why."],
      ["Això m'ha ferit. Tinc una història de ferides.", "Eso me ha herido. Tengo una historia de heridas.", "That wounded me. I have a story about wounds."],
    ],
    double: [
      ["Doblo. Una sola paraula. És el meu rècord.", "Doblo. Una sola palabra. Es mi récord.", "Double. A single word. It's my record."],
      ["Doblo! I que el cel miri cap a una altra banda.", "¡Doblo! Y que el cielo mire para otro lado.", "Double! And may heaven look the other way."],
    ],
    fold: [
      ["Callo i em retiro. Bé, em retiro.", "Me callo y me retiro. Bueno, me retiro.", "I'll fold and fall silent. Well, I'll fold."],
      ["La prudència és una virtut. Te les dic totes?", "La prudencia es una virtud. ¿Te las digo todas?", "Prudence is a virtue. Shall I list the others?"],
    ],
    cheat: [],
    won: [
      ["He guanyat! He preparat un discurs. Seu, seu.", "¡He ganado! He preparado un discurso. Siéntate.", "I won! I've prepared a speech. Do sit down."],
      ["Pregaré per tu. Per la teva roba ja és tard.", "Rezaré por ti. Por tu ropa ya es tarde.", "I'll pray for you. It's too late for your clothes."],
    ],
    lost: [
      ["Endu-te la butaca. M'hi escoltava molt bé.", "Llévate la butaca. Ahí me escuchaba muy bien.", "Take the armchair. I listened to myself in it."],
      ["No tinc res a dir. Demà t'ho amplio.", "No tengo nada que decir. Mañana te lo amplío.", "I have nothing to say. I'll expand on it tomorrow."],
    ],
    barrel: [
      ["Jo vaig fer vot de pobresa, però tu... caram.", "Yo hice voto de pobreza, pero tú... caray.", "I took a vow of poverty, but you... goodness."],
      ["Al monestir, els barrils els omplíem de vi.", "En el convento, los barriles los llenábamos de vino.", "At the abbey we used to keep wine in those."],
    ],
  },

  dolores: {
    greet: [
      ["Seu! Tu i la cadira: vuitanta-dos quilos justos!", "¡Siéntate! Tú y la silla: ¡ochenta y dos kilos justos!", "Sit! You and the chair: eighty-two kilos exactly!"],
      ["Qui és l'últim? Ningú? Doncs et toca a tu!", "¿Quién da la vez? ¿Nadie? ¡Pues te toca a ti!", "Who's next? Nobody? Then it's you, love!"],
    ],
    again: [
      ["Has tornat! Peses menys. Deu ser la roba.", "¡Has vuelto! Pesas menos. Será la ropa.", "You're back! A bit lighter. Must be the clothes."],
      ["Et poso el mateix de l'altre dia? Una pallissa?", "¿Te pongo lo del otro día? ¿Una paliza?", "The usual? One thrashing, thinly sliced?"],
    ],
    winHand: [
      ["Una victòria ben pesada! Te l'embolico?", "¡Una victoria bien pesada! ¿Te la envuelvo?", "One nice fat victory! Shall I wrap it for you?"],
      ["Va, no ploris, que les llàgrimes també pesen.", "Venga, no llores, que las lágrimas también pesan.", "Don't cry, love. Tears weigh something too."],
      ["Guanyo! Toca, toca: tot això és braç!", "¡Gano! Toca, toca: ¡todo esto es brazo!", "I win! Feel that. It's arm all the way down!"],
    ],
    loseHand: [
      ["Molt bé! He perdut dos-cents grams del disgust!", "¡Muy bien! ¡He perdido doscientos gramos del disgusto!", "Well done! I've lost two hundred grams from the shock!"],
      ["Guanyes tu! Xoca-la! Fluixet, que et trenco.", "¡Ganas tú! ¡Choca! Flojito, que te rompo.", "You win! Shake! Gently, or I'll break you."],
      ["Aquesta era dura. Com la vedella de dilluns.", "Esa era dura. Como la ternera del lunes.", "That was a tough one. Like Monday's beef."],
    ],
    bigHand: [
      ["Quina peça! N'hi ha per a tota la família!", "¡Menuda pieza! ¡Da para toda la familia!", "What a cut! That'd feed the whole family!"],
      ["Això no és una mà, és mitja vaca!", "¡Eso no es una mano, es media vaca!", "That's not a hand, that's half a cow!"],
    ],
    bust: [
      ["Tres rates! I primes, a sobre!", "¡Tres ratas! ¡Y encima, flacas!", "Three rats! Skinny ones, too!"],
      ["Zero grams. Ni per fer un caldo.", "Cero gramos. Ni para un caldo.", "Zero grams. Not even enough for a broth."],
    ],
    myBust: [
      ["Tres rates! Sis-cents grams, a ull!", "¡Tres ratas! ¡Seiscientos gramos, a ojo!", "Three rats! Six hundred grams, give or take!"],
      ["Rates no, cor, que em tanquen la parada!", "¡Ratas no, corazón, que me cierran el puesto!", "No rats, love! They'll shut down my stall!"],
    ],
    seen: [
      ["Ep! Mig quilo de mà on no toca!", "¡Eh! ¡Medio kilo de mano donde no toca!", "Oi! Half a kilo of hand where it shouldn't be!"],
      ["Els dits fora del taulell, cor!", "¡Esos dedos, fuera del mostrador, corazón!", "Fingers off the counter, love!"],
      ["T'he vist! I això que jo només miro la bàscula!", "¡Te he visto! ¡Y eso que yo solo miro la báscula!", "Saw you! And I only ever watch the scales!"],
    ],
    nearly: [
      ["Per un gram! Per un gram no t'enxampo!", "¡Por un gramo! ¡Por un gramo no te pillo!", "By a gram! I missed you by a gram!"],
      ["Que pesaves el dau? Això ho faig jo, cor.", "¿Pesabas el dado? Eso lo hago yo, corazón.", "Weighing that die, were you? That's my job, love."],
    ],
    away: [
      ["Espera, que giro les botifarres.", "Espera, que se me queman las salchichas.", "Hang on, I'll just turn the sausages."],
      ["Ja vinc, senyora Remei! Mig quilo, oi?", "¡Ya voy, señora Reme! Medio kilo, ¿no?", "Coming, Mrs Potts! Half a kilo, was it?"],
      ["Aquell pernil s'ha mogut. Ah, no: és en Pim.", "Ese jamón se ha movido. Ah, no: es Pim.", "That ham just moved. Oh, no, it's Pim."],
      ["Quant deu pesar, aquella biga? Tres-cents vint.", "¿Cuánto pesará esa viga? Trescientos veinte.", "What does that beam weigh? Three hundred and twenty."],
    ],
    suspicious: [
      ["Algun d'aquests daus s'ha engreixat.", "Alguno de esos dados ha engordado.", "One of those dice has put on weight."],
      ["Que m'has posat el dit a la bàscula?", "¿Me has puesto el dedo en la báscula?", "Is that your thumb on my scales?"],
    ],
    handsUp: [
      ["Mans a la taula! Totes dues, que les peso!", "¡Manos a la mesa! ¡Las dos, que las peso!", "Hands on the table! Both, I'm weighing them!"],
      ["Mans a la taula! I que no hi falti cap dit!", "¡Manos a la mesa! ¡Y que no falte ningún dedo!", "Hands on the table! Fingers too, all ten!"],
    ],
    sorry: [
      ["Pes just! Perdona, cor. Té, un os de regal.", "¡Peso justo! Perdona. Toma, un hueso de regalo.", "Honest weight! Sorry, love. Have a free bone."],
      ["Quina vergonya! La bàscula deu haver begut.", "¡Qué vergüenza! La báscula habrá bebido.", "I'm mortified! The scales must have been drinking."],
    ],
    caught: [
      ["Trucat! A la paret, al costat del pernil!", "¡Trucado! ¡A la pared, al lado del jamón!", "Crooked! Up on the wall, next to the ham!"],
      ["Això no és un dau, és un embotit!", "¡Esto no es un dado, es un embutido!", "That's not a die, that's a sausage!"],
    ],
    swallow: [
      ["Bon profit! Ara peses cinc grams més!", "¡Que aproveche! ¡Ahora pesas cinco gramos más!", "Enjoy! You're now five grams heavier!"],
      ["Sense pa? Quina pena!", "¿Sin pan? ¡Qué pena!", "Without bread? What a shame!"],
    ],
    accused: [
      ["Ha! Quin ull! T'hauria de posar a la parada!", "¡Ja! ¡Qué ojo! ¡Te quiero en mi puesto!", "Ha! What an eye! Come and work on my stall!"],
      ["El cop a la taula? Era una mosca. Grossa.", "¿El golpe en la mesa? Era una mosca. Gorda.", "The thump? That was a fly. A big one."],
    ],
    innocent: [
      ["Jo? Si no poso mai el dit a la bàscula!", "¿Yo? ¡Si nunca pongo el dedo en la báscula!", "Me? I never put my thumb on the scales!"],
      ["A aquesta acusació li falta pes, cor.", "A esa acusación le falta peso, corazón.", "That accusation is underweight, love."],
    ],
    distract: [
      ["Un client? Que agafi número!", "¿Un cliente? ¡Que coja número!", "A customer? Tell them to take a number!"],
      ["On? Espera, que hi ha molt per girar!", "¿Dónde? ¡Espera, que hay mucho que girar!", "Where? Hold on, there's a lot of me to turn!"],
      ["S'escapa el pernil? Un altre cop?", "¿Se escapa el jamón? ¿Otra vez?", "Is the ham escaping? Again?"],
    ],
    pleased: [
      ["Ai, cor! Dos talls de pernil per a tu!", "¡Ay, corazón! ¡Dos lonchas de jamón para ti!", "Aw, love! Two slices of ham for you!"],
      ["Tens un cor de primera. Tres-cents grams!", "Tienes un corazón de primera. ¡Trescientos gramos!", "You've a lovely heart. Three hundred grams!"],
    ],
    offended: [
      ["Això ha fet mal. I mira que hi ha gruix!", "Eso ha dolido. ¡Y mira que hay grosor!", "That hurt. And there's a lot to get through!"],
      ["Avui, ni un os de regal.", "Hoy, ni un hueso de regalo.", "No free bone for you today."],
    ],
    double: [
      ["Doblo! Doble ració per a tothom!", "¡Doblo! ¡Doble ración para todos!", "Double! Double helpings for everyone!"],
      ["Doblo! Poso tota la carn a la graella!", "¡Doblo! ¡Pongo toda la carne en el asador!", "Double! I'm going the whole hog!"],
    ],
    fold: [
      ["Ui, no! Això és tot os i gens de carn.", "¡Uy, no! Eso es todo hueso y nada de carne.", "Ooh, no! That's all bone and no meat."],
      ["Em retiro. A poc a poc, que tremola el terra.", "Me retiro. Despacito, que tiembla el suelo.", "I fold. Slowly, or the floor shakes."],
    ],
    cheat: [
      ["Agafo aire i... ui, la taula!", "Cojo aire y... ¡uy, la mesa!", "Deep breath and... oops, the table!"],
      ["Quina mosca més grossa! PAM!", "¡Qué mosca más gorda! ¡PAM!", "What a big fly! BANG!"],
    ],
    won: [
      ["Te'n vas amb menys pes. De res!", "Te vas con menos peso. ¡De nada!", "You're leaving lighter. You're welcome!"],
      ["Bona partida! Vine, abraçada! Respira. Respira!", "¡Buena partida! ¡Ven, abrazo! Respira. ¡Respira!", "Good game! Come here, hug! Breathe. Breathe!"],
    ],
    lost: [
      ["Els fogons són teus! Doblega els genolls, eh?", "¡Los fogones son tuyos! Dobla las rodillas, ¿eh?", "The stove is yours! Lift with your knees, love!"],
      ["M'has deixat en els ossos! A mi! Quin mèrit!", "¡Me has dejado en los huesos! ¡A mí! ¡Qué mérito!", "You've picked me to the bone! Me! Imagine!"],
    ],
    barrel: [
      ["El barril, dotze quilos. I tu, quina fresca!", "El barril, doce kilos. Y tú, ¡qué fresquito!", "Barrel, twelve kilos. And you, ooh, chilly!"],
      ["Vols un davantal? Et farà dues voltes.", "¿Quieres un delantal? Te dará dos vueltas.", "Want an apron? It'll go round you twice."],
    ],
  },

  quill: {
    greet: [
      ["Obre la boca. Perdó: bona nit.", "Abre la boca. Perdón: buenas noches.", "Open wide. Sorry. Good evening."],
      ["Mmf mmf. No, no hi tinc res, a la boca.", "Mmf mmf. No, no llevo nada en la boca.", "Mmf mmf. No, there's nothing in my mouth."],
    ],
    again: [
      ["Una revisió? Molt bé. Esbandeix-te i seu.", "¿Una revisión? Muy bien. Enjuágate y siéntate.", "A check-up? Very good. Rinse and sit down."],
      ["Haf fornat! Mmf. Has tornat!", "¡Haf fuelto! Mmf. ¡Has vuelto!", "Foo're back! Mmf. You're back!"],
    ],
    winHand: [
      ["No et farà gens de mal. Bé, una mica.", "No te va a doler nada. Bueno, un poco.", "This won't hurt a bit. Well, a bit."],
      ["Extracció neta! El següent!", "¡Extracción limpia! ¡El siguiente!", "A clean extraction! Next!"],
      ["Mmanyo. Mmf. Que guanyo, dic.", "Mmano. Mmf. Que gano, digo.", "Mmwin. Mmf. I win, I said."],
    ],
    loseHand: [
      ["Això m'ha tocat el nervi.", "Eso me ha tocado el nervio.", "That one touched a nerve."],
      ["Mmf! No és res. M'he mossegat... la llengua.", "¡Mmf! No es nada. Me he mordido... la lengua.", "Mmf! It's nothing. I bit my... tongue."],
      ["Em deixes amb la boca oberta. I no em convé.", "Me dejas con la boca abierta. Y no me conviene.", "My jaw would drop, but it really mustn't."],
    ],
    bigHand: [
      ["Quina mà! Ni una càries!", "¡Qué mano! ¡Ni una caries!", "What a hand! Not a single cavity!"],
      ["Tants punts de cop m'esmussen les dents.", "Tantos puntos de golpe me dan dentera.", "A score like that sets my teeth on edge."],
    ],
    bust: [
      ["Tres rates. Això sí, quines dents més sanes.", "Tres ratas. Eso sí, qué dientes más sanos.", "Three rats. Lovely teeth, though."],
      ["Zero. Com les dents del meu millor client.", "Cero. Como los dientes de mi mejor cliente.", "Zero. Like my best patient's teeth."],
    ],
    myBust: [
      ["Tres rates. Això s'ha d'arrencar.", "Tres ratas. Eso hay que sacarlo.", "Three rats. Those will have to come out."],
      ["Això et passa per menjar caramels.", "Eso te pasa por comer caramelos.", "That's what you get for eating sweets."],
    ],
    seen: [
      ["Aquests dits! Que te'ls has rentat?", "¡Esos dedos! ¿Te los has lavado?", "Those fingers! Have you washed them?"],
      ["Mmf! MMF! Vull dir: trampa!", "¡Mmf! ¡MMF! Digo... ¡trampa!", "Mmf! MMF! I mean: cheat!"],
      ["Quieta, aquesta mà, o l'adormo.", "Quieta esa mano, o la duermo.", "Keep that hand still or I'll numb it."],
    ],
    nearly: [
      ["Notes una molèstia? Jo sí. A prop del teu dau.", "¿Notas una molestia? Yo sí. Cerca de tu dado.", "Any discomfort? I feel some. Around that die."],
      ["Ui. Per poc no toco os.", "Uy. Casi toco hueso.", "Ooh. I nearly hit bone."],
    ],
    away: [
      ["Un segon, que m'esbandeixo la boca.", "Un segundo, que me enjuago.", "One second. Rinsing."],
      ["I el meu mirallet? Obre... No, aquí tampoc.", "¿Y mi espejito? Abre... No, ahí tampoco.", "Where's my little mirror? Open... No, not there."],
      ["Algú menja caramels. Ho sento des d'aquí.", "Alguien come caramelos. Lo oigo desde aquí.", "Someone is eating toffee. I can hear it."],
      ["Mmf. Em balla un queixal. El de sis cares.", "Mmf. Se me mueve una muela. La de seis caras.", "Mmf. Loose tooth. The one with six sides."],
    ],
    suspicious: [
      ["Això és una vora llimada o una dent de llet?", "¿Eso es un canto limado o un diente de leche?", "Is that a filed edge or a milk tooth?"],
      ["Et sua el queixal del seny.", "Te suda la muela del juicio.", "Your wisdom tooth is sweating."],
    ],
    handsUp: [
      ["Mans a la taula! I la boca, ben oberta!", "¡Manos a la mesa! ¡Y la boca, bien abierta!", "Hands on the table! And open wide!"],
      ["Manf a la faula! Mmf. Mans a la taula!", "¡Manof a la mefa! Mmf. ¡Manos a la mesa!", "Hanff on the fable! Mmf. Hands on the table!"],
    ],
    sorry: [
      ["Tot sa. Perdona. Torna d'aquí a sis mesos.", "Todo sano. Perdona. Vuelve en seis meses.", "All healthy. Sorry. See you in six months."],
      ["Falsa alarma. Té, un raspall de regal.", "Falsa alarma. Toma, un cepillo de regalo.", "False alarm. Have a free toothbrush."],
    ],
    caught: [
      ["Aquest dau està corcat!", "¡Este dado está picado!", "This die is rotten to the root!"],
      ["S'ha d'arrencar. El dau, de moment.", "Hay que arrancarlo. El dado, de momento.", "It has to come out. The die, for now."],
    ],
    swallow: [
      ["Sense mastegar? Quina barbaritat!", "¿Sin masticar? ¡Qué barbaridad!", "Without chewing? Barbaric!"],
      ["Jo me'l guardo a la gal... Res. No he dit res.", "Yo me lo guardo en el carri... Nada. No he dicho nada.", "I keep mine in my chee... Nothing. Never mind."],
    ],
    accused: [
      ["Un dau a la boca? Mmno. Té. Encara és calent.", "¿Un dado en la boca? Mmno. Toma. Aún está caliente.", "A die in my mouth? Mmno. Here. It's still warm."],
      ["Era un empastament! Amb puntets!", "¡Era un empaste! ¡Con puntitos!", "It was a filling! With little dots!"],
    ],
    innocent: [
      ["Mira! Aaaah. Ho veus? Només dents.", "¡Mira! Aaaah. ¿Lo ves? Solo dientes.", "Look! Aaaah. See? Only teeth."],
      ["Quina acusació més mal raspallada.", "Qué acusación tan mal cepillada.", "What a badly brushed accusation."],
    ],
    distract: [
      ["Mmf? Gairebé me l'empasso! El què? Res.", "¿Mmf? ¡Casi me lo trago! ¿El qué? Nada.", "Mmf? I nearly swallowed it! What? Nothing."],
      ["Un caramel? Qui l'ha deixat entrar?", "¿Un caramelo? ¿Quién lo ha dejado entrar?", "A toffee? Who let it in?"],
      ["Un pacient? Que s'escapa?", "¿Un paciente? ¿Se escapa?", "A patient? Is it getting away?"],
    ],
    pleased: [
      ["Quin somriure! Trenta-dues dents. Les he comptades.", "¡Qué sonrisa! Treinta y dos dientes. Los he contado.", "What a smile! Thirty-two teeth. I counted."],
      ["Mmf! M'emociono i em cau el... Res.", "¡Mmf! Me emociono y se me cae el... Nada.", "Mmf! I get emotional and out falls the... Nothing."],
    ],
    offended: [
      ["Per a tu, sense anestèsia.", "Para ti, sin anestesia.", "For you, no anaesthetic."],
      ["Això m'ha fet mal fins a l'arrel.", "Eso me ha dolido hasta la raíz.", "That hurt right down to the root."],
    ],
    double: [
      ["Mmoblo! Doblo, vull dir.", "¡Mmoblo! Doblo, digo.", "Mmubble! Double, I mean."],
      ["Doblo. Compta fins a deu i no notaràs res.", "Doblo. Cuenta hasta diez y no notarás nada.", "Double. Count to ten and you won't feel a thing."],
    ],
    fold: [
      ["Em retiro. Com les genives.", "Me retiro. Como las encías.", "I'm pulling back. Like gums."],
      ["Aquí jo no hi clavo la dent.", "Ahí yo no hinco el diente.", "I'm not sinking my teeth into that."],
    ],
    cheat: [
      ["Mmf mmf. Ara no em facis parlar.", "Mmf mmf. Ahora no me hagas hablar.", "Mmf mmf. Don't make me talk just now."],
      ["Mmf! Mmf mmf mmf.", "¡Mmf! Mmf mmf mmf.", "Mmf! Mmf mmf mmf."],
    ],
    won: [
      ["Ja està. Ho veus, com no era res?", "Ya está. ¿Ves como no era nada?", "All done. That wasn't so bad, was it?"],
      ["I no mengis res fins d'aquí a dues hores.", "Y no comas nada en dos horas.", "And nothing to eat for two hours."],
    ],
    lost: [
      ["La porta és teva. Jo només sé obrir boques.", "La puerta es tuya. Yo solo sé abrir bocas.", "The door's yours. I only open mouths anyway."],
      ["M'has deixat sense dents. Sense daus, vull dir.", "Me has dejado sin dientes. Sin dados, digo.", "You've left me toothless. Diceless, I mean."],
    ],
    barrel: [
      ["Obre la... No, no. Tanca. Tanca-ho tot.", "Abre la... No, no. Cierra. Ciérralo todo.", "Open w... No, no. Close. Close everything."],
      ["Tranquil·litat. Jo només miro les dents.", "Tranquilidad. Yo solo miro los dientes.", "Don't worry. I only ever look at teeth."],
    ],
  },

  bray: {
    greet: [
      ["Avui lliuro. Per això només et detinc una mica.", "Hoy libro. Por eso solo te detengo un poquito.", "I'm off duty. That's why it's only a small arrest."],
      ["Nom, cognoms i número preferit.", "Nombre, apellidos y número favorito.", "Name, surname and favourite number."],
    ],
    again: [
      ["Reincidència! Necessitaré una altra llibreta.", "¡Reincidencia! Necesitaré otra libreta.", "A repeat offender! I'll need another notebook."],
      ["Et recordo. Pàgina 14, just després d'un gat.", "Te recuerdo. Página 14, justo después de un gato.", "I remember you. Page 14, just after a cat."],
    ],
    winHand: [
      ["Guanyo. Ho apunto. Amb bona lletra.", "Gano. Lo apunto. Con buena letra.", "I win. Noted. In my best handwriting."],
      ["La justícia sempre guanya. Avui, jo també.", "La justicia siempre gana. Hoy, yo también.", "Justice always wins. Tonight, so do I."],
      ["Cas tancat. N'obro un altre.", "Caso cerrado. Abro otro.", "Case closed. Opening another."],
    ],
    loseHand: [
      ["Ho poso a l'informe: «Ha anat malament».", "Lo pongo en el informe: «Ha ido mal».", "For the report: 'It went badly.'"],
      ["Perdre no és cap delicte. Ho he consultat.", "Perder no es delito. Lo he consultado.", "Losing isn't a crime. I looked it up."],
      ["On eres mentre jo perdia? Aquí? Interessant.", "¿Dónde estabas mientras yo perdía? ¿Aquí? Interesante.", "Where were you while I was losing? Here? Interesting."],
    ],
    bigHand: [
      ["Com s'escriu, un número així?", "¿Cómo se escribe un número así?", "How do you spell a number like that?"],
      ["Això no és una puntuació, és un indici.", "Eso no es una puntuación, es un indicio.", "That's not a score. That's a clue."],
    ],
    bust: [
      ["Tres rates. Que no surti ningú. Elles tampoc.", "Tres ratas. Que no salga nadie. Ellas tampoco.", "Three rats. Nobody leaves. That includes them."],
      ["Zero. Ho ratllo. No ha passat mai.", "Cero. Lo tacho. No ha pasado nunca.", "Zero. I'm crossing that out. It never happened."],
    ],
    myBust: [
      ["Tres rates. Això ja és una banda organitzada.", "Tres ratas. Eso ya es una banda organizada.", "Three rats. That's an organised gang."],
      ["Tres rates. De què les coneixes?", "Tres ratas. ¿De qué las conoces?", "Three rats. And how do you know them?"],
    ],
    seen: [
      ["Alto! Mà sospitosa! «Mà» porta accent, oi?", "¡Alto! ¡Mano sospechosa! «Mano» va sin hache, ¿no?", "Stop! Suspicious hand! That's one H, isn't it?"],
      ["22.04: veig una mà. 22.05: encara hi és.", "22:04: veo una mano. 22:05: sigue ahí.", "10:04: I see a hand. 10:05: it's still there."],
      ["Aquest dau s'ha mogut sense permís!", "¡Ese dado se ha movido sin permiso!", "That die moved without a permit!"],
    ],
    nearly: [
      ["He vist alguna cosa. Apunto: «alguna cosa».", "He visto algo. Apunto: «algo».", "I saw something. Writing it down: 'something'."],
      ["Gairebé un delicte. Gairebé et detinc.", "Casi un delito. Casi te detengo.", "Almost a crime. Almost an arrest."],
    ],
    away: [
      ["Un moment, que ho apunto tot. Coma. Punt.", "Un momento, que lo apunto todo. Coma. Punto.", "One moment, writing it all down. Comma. Full stop."],
      ["Se m'ha trencat el llapis. Que ningú delinqueixi.", "Se me ha roto el lápiz. Que nadie delinca.", "My pencil broke. Nobody commit anything."],
      ["Passo pàgina. Quin dibuix més bonic. És meu.", "Paso página. Qué dibujo más bonito. Es mío.", "New page. What a nice drawing. It's one of mine."],
      ["«Sospitós» va amb una essa o amb dues?", "¿«Sospechoso» lleva hache? Voy a mirarlo.", "How many S's in 'suspicious'? Let me check."],
    ],
    suspicious: [
      ["Interessant. Ho he subratllat dues vegades.", "Interesante. Lo he subrayado dos veces.", "Interesting. I've underlined that twice."],
      ["El bigoti em diu que menteixes.", "El bigote me dice que mientes.", "My moustache says you're lying."],
    ],
    handsUp: [
      ["Mans a la taula, en nom de la llei! Tot i que lliuro!", "¡Manos a la mesa en nombre de la ley! ¡Aunque libre!", "Hands on the table! In the name of my day off!"],
      ["Mans a la taula! Una, dues... Apunto: dues.", "¡Manos a la mesa! Una, dos... Apunto: dos.", "Hands on the table! One, two... Noted: two."],
    ],
    sorry: [
      ["Disculpa oficial. Signa aquí, aquí i aquí.", "Disculpa oficial. Firma aquí, aquí y aquí.", "An official apology. Sign here, here and here."],
      ["Cap prova. Hauré d'esborrar onze pàgines.", "Ninguna prueba. Tendré que borrar once páginas.", "No evidence. I'll have to rub out eleven pages."],
    ],
    caught: [
      ["Un dau trucat! Per fi un cas! Quina il·lusió!", "¡Un dado trucado! ¡Por fin un caso! ¡Qué ilusión!", "A crooked die! A case at last! I'm so happy!"],
      ["Tens dret a callar. Digue-ho també al frare.", "Tienes derecho a callar. Díselo también al fraile.", "You have the right to remain silent. Tell the monk."],
    ],
    swallow: [
      ["S'ha menjat la prova! Com s'escriu «glup»?", "¡Se ha comido la prueba! ¿Cómo se escribe «glup»?", "You ate the evidence! How do you spell 'gulp'?"],
      ["Prova número tres. Lloc: l'estómac.", "Prueba número tres. Lugar: el estómago.", "Exhibit three. Location: stomach."],
    ],
    accused: [
      ["Era una prova! La custodiava... a la butxaca.", "¡Era una prueba! La custodiaba... en el bolsillo.", "It was evidence! I was filing it... in my pocket."],
      ["M'hauré de detenir. I corro molt, jo.", "Tendré que detenerme. Y mira que corro.", "I'll have to arrest myself. And I'm quick."],
    ],
    innocent: [
      ["Acuses la policia? Com s'escriu el teu nom?", "¿Acusas a la policía? ¿Cómo se escribe tu nombre?", "Accusing the police? How do you spell your name?"],
      ["Fals! Ho apunto en vermell.", "¡Falso! Lo apunto en rojo.", "False! That goes down in red."],
    ],
    distract: [
      ["Darrere meu? Descriu-ho. Alçada? Barret?", "¿Detrás de mí? Descríbelo. ¿Altura? ¿Sombrero?", "Behind me? Describe it. Height? Hat?"],
      ["Un lladre? Avui lliuro, però hi faig una ullada.", "¿Un ladrón? Hoy libro, pero echo un vistazo.", "A thief? It's my day off, but let me look."],
      ["No hi ha ningú. Sospitós. Molt sospitós.", "No hay nadie. Sospechoso. Muy sospechoso.", "Nobody there. Suspicious. Very suspicious."],
    ],
    pleased: [
      ["Bona conducta. T'arrenco una pàgina.", "Buena conducta. Te quito una página.", "Good conduct. I'll tear out one page."],
      ["Això no ho apunto. Això ho recordaré.", "Eso no lo apunto. Eso lo recordaré.", "I won't write that down. That, I'll remember."],
    ],
    offended: [
      ["Falta de respecte. Article set. I vuit.", "Falta de respeto. Artículo siete. Y ocho.", "Disrespect. Article seven. And eight."],
      ["El bigoti s'ha ofès. I jo, amb ell.", "El bigote se ha ofendido. Y yo, con él.", "My moustache is offended. I stand with it."],
    ],
    double: [
      ["Doblo. Per triplicat.", "Doblo. Por triplicado.", "Double. In triplicate."],
      ["Doblo! Tot el que diguis comptarà el doble.", "¡Doblo! Todo lo que digas contará el doble.", "Double! Anything you say will count twice."],
    ],
    fold: [
      ["Em retiro. A l'informe hi posaré «estratègia».", "Me retiro. En el informe pondré «estrategia».", "I fold. The report will say 'strategy'."],
      ["Cas arxivat. Per falta de ganes.", "Caso archivado. Por falta de ganas.", "Case dropped. Lack of enthusiasm."],
    ],
    cheat: [
      ["Aquest dau queda requisat. Com a prova.", "Este dado queda requisado. Como prueba.", "I'm seizing this die. As evidence."],
      ["Em cargolo el bigoti i... mira, una prova!", "Me retuerzo el bigote y... ¡mira, una prueba!", "A twirl of the moustache and... look, evidence!"],
    ],
    won: [
      ["Pots marxar. A poc a poc, que ho apunto.", "Puedes irte. Despacio, que lo apunto.", "You may go. Slowly, I'm writing it down."],
      ["Signa la derrota. Amb lletra clara, si us plau.", "Firma la derrota. Con letra clara, por favor.", "Sign for your defeat. Legibly, please."],
    ],
    lost: [
      ["La teulada és teva. La tenia com a prova.", "El tejado es tuyo. Lo tenía como prueba.", "The roof is yours. I was keeping it as evidence."],
      ["A baix t'espera la mestressa. Jo no he dit res.", "Abajo te espera la señora. Yo no he dicho nada.", "The lady of the house is waiting. I said nothing."],
    ],
    barrel: [
      ["Et demanaria els papers, però on els portaries?", "Te pediría los papeles, pero ¿dónde los llevarías?", "I'd ask for your papers, but where would they be?"],
      ["Descripció: fusta, dos cèrcols, molta vergonya.", "Descripción: madera, dos aros, mucha vergüenza.", "Description: wood, two hoops, much embarrassment."],
    ],
  },

  nana: {
    greet: [
      ["Hola, vida. Tens gana? Seu, que et guanyo.", "Hola, cielo. ¿Tienes hambre? Siéntate, que te gano.", "Hello, dear. Hungry? Sit down while I beat you."],
      ["Ja era hora! La sopa s'ha refredat tres cops.", "¡Ya era hora! La sopa se ha enfriado tres veces.", "At last! The soup has gone cold three times."],
    ],
    again: [
      ["Hi tornes? Primer menja alguna cosa.", "¿Otra vez? Primero come algo.", "Again? Eat something first."],
      ["T'he guardat la cadira. I un tros de coca.", "Te he guardado la silla. Y un trozo de bizcocho.", "I kept your chair. And a slice of cake."],
    ],
    winHand: [
      ["Guanya la iaia. Posa't una rebeca, va.", "Gana la abuela. Ponte una rebequita, anda.", "Grandma wins. Put a cardigan on, dear."],
      ["T'he deixat perdre perquè n'aprenguis.", "Te he dejado perder para que aprendas.", "I let you lose, dear. It builds character."],
      ["Pobra de mi, quina sort que tinc. Sempre.", "Pobre de mí, qué suerte tengo. Siempre.", "Silly old me, so lucky. Every single time."],
    ],
    loseHand: [
      ["Que bonic! Ho penjaré a la nevera.", "¡Qué bonito! Lo pondré en la nevera.", "How lovely! I'll put it up on the fridge."],
      ["Guanyes. Com el teu avi. Una vegada.", "Ganas. Como tu abuelo. Una vez.", "You win. So did your grandfather. Once."],
      ["Molt bé, vida! I sense berenar! Quin mèrit!", "¡Muy bien, cielo! ¡Y sin merendar! ¡Qué mérito!", "Well done, dear! And on an empty stomach!"],
    ],
    bigHand: [
      ["Quants punts! I amb aquestes manetes!", "¡Cuántos puntos! ¡Y con esas manitas!", "So many points! With those little hands!"],
      ["Com ha pujat, aquesta mà! Hi has posat llevat?", "¡Cómo ha subido esa mano! ¿Le has puesto levadura?", "Hasn't that hand risen! Did you use yeast?"],
    ],
    bust: [
      ["Tres rates! I jo que acabo d'escombrar!", "¡Tres ratas! ¡Y yo que acabo de barrer!", "Three rats! And I've only just swept!"],
      ["Zero? Ui. Ja no recordava com era.", "¿Cero? Uy. Ya no recordaba cómo era.", "Zero? Oh. I'd forgotten what that's like."],
    ],
    myBust: [
      ["Tres rates! Abriga-les, que tindran fred.", "¡Tres ratas! Abrígalas, que tendrán frío.", "Three rats! Wrap them up, they'll be cold."],
      ["No ploris, vida. Vols caldo? No en porta, de rata.", "No llores, cielo. ¿Un caldito? No lleva rata.", "Don't cry, dear. Some soup? There's no rat in it."],
    ],
    seen: [
      ["El colze, vida! Et delata el colze!", "¡El codo, cielo! ¡Te delata el codo!", "The elbow, dear! Your elbow gives you away!"],
      ["Així no! Suau, com qui acarona un gat.", "¡Así no! Suave, como quien acaricia un gato.", "Not like that! Gently, like stroking a cat."],
      ["Aquest truc és meu, vida. Porta el meu nom.", "Ese truco es mío, cielo. Lleva mi nombre.", "That's my trick, dear. It's named after me."],
    ],
    nearly: [
      ["Gairebé! Has de practicar més, vida.", "¡Casi! Tienes que practicar más, cielo.", "Nearly! You must practise more, dear."],
      ["La iaia no ha vist res. De moment.", "La abuela no ha visto nada. De momento.", "Grandma saw nothing. For now."],
    ],
    away: [
      ["Espera, que se'm crema la coca.", "Espera, que se me quema el bizcocho.", "One moment, my cake is burning."],
      ["Se m'ha escapat un punt. De mitja, vida.", "Se me ha escapado un punto. De la labor, cielo.", "Oh, I've dropped a stitch."],
      ["És el gat, això? Mixeta, mixeta!", "¿Eso es el gato? ¡Misi, misi!", "Was that the cat? Here, puss, puss!"],
      ["I les meves ulleres? No les duc al cap, oi?", "¿Y mis gafas? No las llevo en la cabeza, ¿no?", "Where are my glasses? Not on my head, are they?"],
    ],
    suspicious: [
      ["Fas la mateixa cara que el dia del gerro.", "Pones la misma cara que el día del jarrón.", "That's the face you made about the vase."],
      ["A la iaia no se li diuen mentides, vida.", "A la abuela no se le miente, cielo.", "We don't tell lies to Grandma, dear."],
    ],
    handsUp: [
      ["Mans a la taula! I els colzes, fora!", "¡Manos a la mesa! ¡Y los codos, fuera!", "Hands on the table! And elbows off!"],
      ["Mans a la taula, vida. No mossego. Gaire.", "Manos a la mesa, cielo. No muerdo. Mucho.", "Hands on the table, dear. I don't bite. Much."],
    ],
    sorry: [
      ["Tot net! Perdona, vida. Vols una galeta?", "¡Todo limpio! Perdona, cielo. ¿Una galleta?", "All clean! Sorry, dear. Biscuit?"],
      ["Jugues net? Però jo què he fet malament?", "¿Juegas limpio? Pero ¿qué he hecho yo mal?", "Playing fair? Oh dear, where did I go wrong?"],
    ],
    caught: [
      ["Un dau trucat! I tan mal fet! Quin disgust!", "¡Un dado trucado! ¡Y tan mal hecho! ¡Qué disgusto!", "A crooked die! And such poor work! I'm hurt!"],
      ["T'he enxampat. Vine, un petó. I el dau, a la paret.", "Te pillé. Ven, un beso. Y el dado, a la pared.", "Caught you. Come, a kiss. The die goes on the wall."],
    ],
    swallow: [
      ["Per fi menges alguna cosa!", "¡Por fin comes algo!", "At last, you're eating something!"],
      ["Mastega, vida! Mastega!", "¡Mastica, cielo! ¡Mastica!", "Chew, dear! Chew!"],
    ],
    accused: [
      ["M'has enxampat! Quin orgull! Ai, que ploro!", "¡Me has pillado! ¡Qué orgullo! ¡Ay, que lloro!", "You caught me! I'm so proud I could cry!"],
      ["Ai, la memòria! Em pensava que era honrada!", "¡Ay, la memoria! ¡Me creía honrada!", "Oh, my memory! I thought I was honest!"],
    ],
    innocent: [
      ["Acuses la teva iaia? Avui, sense postres.", "¿Acusas a tu abuela? Hoy, sin postre.", "Accusing your own grandmother? No pudding tonight."],
      ["Aquest cop no. Em sorprèn tant com a tu.", "Esta vez no. Me sorprende tanto como a ti.", "Not this time. I'm as surprised as you are."],
    ],
    distract: [
      ["Aquest truc ja era vell quan jo era jove.", "Ese truco ya era viejo cuando yo era joven.", "That one was old when I was young, dear."],
      ["Miro, vida, perquè veig que et fa il·lusió.", "Miro, cielo, porque veo que te hace ilusión.", "I'll look, dear, since it means so much to you."],
      ["És el teu avi? Digue-li que s'esperi.", "¿Es tu abuelo? Dile que espere.", "Is it your grandfather? Tell him to wait."],
    ],
    pleased: [
      ["Ai, vine, que et pessigo les galtes!", "¡Ay, ven, que te pellizco los mofletes!", "Oh, come here and let me pinch those cheeks!"],
      ["Quina educació! Que bé que ho vaig fer!", "¡Qué educación! ¡Qué bien lo hice!", "Such lovely manners! I did a wonderful job."],
    ],
    offended: [
      ["No passa res. Ja ploraré quan hagi guanyat.", "No pasa nada. Ya lloraré cuando haya ganado.", "Never mind. I'll cry after I've won."],
      ["Això anirà al testament, vida.", "Eso irá al testamento, cielo.", "That's going in the will, dear."],
    ],
    double: [
      ["Doblo, vida. I acaba't la verdura.", "Doblo, cielo. Y acábate la verdura.", "Double, dear. And finish your greens."],
      ["Doblo. Amb un de sol et quedaries amb gana.", "Doblo. Con una sola te quedarías con hambre.", "Double. One is never enough, you're so thin."],
    ],
    fold: [
      ["Aquesta te la regalo, vida. Com el jersei.", "Esta te la regalo, cielo. Como el jersey.", "You can have this one, dear. Like the jumper."],
      ["La iaia sap retirar-se. Per això ha arribat a iaia.", "La abuela sabe retirarse. Por eso ha llegado a abuela.", "Grandma knows when to fold. That's how you get old."],
    ],
    cheat: [
      ["Mira quin gatet, allà al fons...", "Mira qué gatito, allí al fondo...", "Look at that sweet kitten, over there..."],
      ["Ai, aquestes mans meves, com tremolen...", "Ay, estas manos mías, cómo tiemblan...", "Oh, these poor old hands, how they shake..."],
    ],
    won: [
      ["Au, a dormir. Demà et torno a guanyar.", "Hala, a dormir. Mañana te vuelvo a ganar.", "Off to bed. I'll beat you again tomorrow."],
      ["No t'ho prenguis malament. No guanya mai ningú.", "No te lo tomes a mal. Nunca gana nadie.", "Don't take it badly, dear. Nobody ever wins."],
    ],
    lost: [
      ["M'has guanyat fent trampes. Ets ben bé de la família!", "Me has ganado con trampas. ¡Eres de la familia!", "You beat me by cheating. You really are family!"],
      ["La casa és teva. Els plats bruts, també.", "La casa es tuya. Los platos sucios, también.", "The house is yours. So are the dirty dishes."],
    ],
    barrel: [
      ["Però què portes? Que et refredaràs!", "Pero ¿qué llevas? ¡Que te vas a resfriar!", "What on earth is that? You'll catch a cold!"],
      ["Et faré un jersei. I uns pantalons. De seguida.", "Te haré un jersey. Y unos pantalones. Enseguida.", "I'll knit you a jumper. And trousers. Quickly."],
    ],
  },
}

const last = new Map<string, number>()
/** One of the things this rival says at this moment, never the same twice running. '' if they have nothing to say. */
export function line(rival: RivalId, moment: Moment): string {
  const all = LINES[rival][moment], key = rival + moment, before = last.get(key)
  if (!all.length) return ''
  let i = Math.floor(Math.random() * (before === undefined ? all.length : Math.max(1, all.length - 1)))
  if (before !== undefined && i >= before && all.length > 1) i++
  last.set(key, i); return all[i][AT[settings.lang]]
}

export type Talker = 'quill' | 'bray' | 'nana'
type Talk = { ask: Say; replies: readonly [Say, Say] }
/** Small talk, by turn. The reply that pleases is the one PLEASES in sim/duel.ts says: 0, 1, 1, 0. Keep the order. */
export const SMALL: Record<Talker, readonly [Talk, Talk, Talk, Talk]> = {
  quill: [
    { ask: ["Cada quan et raspalles les dents?", "¿Cada cuánto te cepillas los dientes?", "How often do you brush your teeth?"],
      replies: [["Després de cada partida.", "Después de cada partida.", "After every single game."], ["Ah, que s'han de raspallar?", "Ah, ¿hay que cepillarlos?", "Oh, you're meant to brush them?"]] },
    { ask: ["Et ve de gust alguna cosa dolça?", "¿Te apetece algo dulce?", "Would you like something sweet?"],
      replies: [["Sí! Tres caramels, gràcies.", "¡Sí! Tres caramelos, gracias.", "Yes! Three toffees, please."], ["Sucre? Jo? Mai de la vida.", "¿Azúcar? ¿Yo? Jamás.", "Sugar? Me? Never in my life."]] },
    { ask: ["Mmf mmf mmf. Se m'entén, quan parlo?", "Mmf mmf mmf. ¿Se me entiende al hablar?", "Mmf mmf mmf. Am I speaking clearly?"],
      replies: [["Escup el dau i repeteix-ho.", "Escupe el dado y repítelo.", "Spit out the die and try again."], ["Perfectament, doctor.", "Perfectamente, doctor.", "Every word, Doctor."]] },
    { ask: ["A les festes, la gent m'evita. Per què deu ser?", "En las fiestas, la gente me evita. ¿Por qué será?", "People avoid me at parties. I wonder why."],
      replies: [["T'envegen el somriure.", "Te envidian la sonrisa.", "They envy your smile."], ["Perquè hi vas amb el trepant.", "Porque vas con el taladro.", "You do bring the drill."]] },
  ],
  bray: [
    { ask: ["On eres ahir a les deu del vespre?", "¿Dónde estabas anoche a las diez?", "Where were you at ten o'clock last night?"],
      replies: [["Aquí. Ho tinc per escrit.", "Aquí. Lo tengo por escrito.", "Here. I have it in writing."], ["Depèn. Què ha desaparegut?", "Depende. ¿Qué ha desaparecido?", "That depends. What's missing?"]] },
    { ask: ["T'agrada la meva llibreta? És la número quaranta.", "¿Te gusta mi libreta? Es la número cuarenta.", "Do you like my notebook? It's my fortieth."],
      replies: [["Per falcar la taula va bé.", "Para calzar la mesa sirve.", "It'd stop the table wobbling."], ["Quins marges més rectes!", "¡Qué márgenes tan rectos!", "What wonderfully neat margins!"]] },
    { ask: ["Em vull afaitar el bigoti. Què en penses?", "Quiero afeitarme el bigote. ¿Qué te parece?", "I may shave off my moustache. Thoughts?"],
      replies: [["Per fi! Que hi vivia algú?", "¡Por fin! ¿Vivía alguien ahí?", "Finally! Does anyone live in it?"], ["Mai! És mitja comissaria!", "¡Jamás! ¡Es media comisaría!", "Never! It's half the force!"]] },
    { ask: ["Avui he detingut la meva mare.", "Hoy he detenido a mi madre.", "I arrested my own mother today."],
      replies: [["La llei és igual per a tothom.", "La ley es igual para todos.", "The law is the law."], ["I ara qui et farà el sopar?", "¿Y ahora quién te hace la cena?", "So who's cooking your dinner?"]] },
  ],
  nana: [
    { ask: ["Has menjat bé, aquests dies?", "¿Has comido bien estos días?", "Have you been eating properly?"],
      replies: [["Ningú no cuina com tu.", "Nadie cocina como tú.", "Nobody cooks like you."], ["Sí! Per fi, sopa amb gust!", "¡Sí! ¡Por fin, sopa con sabor!", "Yes! Soup with flavour, at last!"]] },
    { ask: ["T'agrada el jersei que et vaig fer?", "¿Te gusta el jersey que te hice?", "Do you like the jumper I knitted you?"],
      replies: [["El gos hi dorm la mar de bé.", "El perro duerme genial en él.", "The dog sleeps very well on it."], ["El guardo per als diumenges.", "Lo guardo para los domingos.", "I save it for Sundays."]] },
    { ask: ["Quants anys diries que tinc, vida?", "¿Cuántos años me echas, cielo?", "How old would you say I am, dear?"],
      replies: [["En anys o en segles?", "¿En años o en siglos?", "In years or in centuries?"], ["Quaranta. I mal comptats.", "Cuarenta. Y mal contados.", "Forty. On a bad day."]] },
    { ask: ["Tu creus que la iaia fa trampes?", "¿Tú crees que la abuela hace trampas?", "Do you think Grandma cheats, dear?"],
      replies: [["Sí, i millor que ningú.", "Sí, y mejor que nadie.", "Yes, and better than anyone."], ["No, ja no tens edat.", "No, ya no tienes edad.", "No, you're past all that."]] },
  ],
}
export function small(rival: RivalId, turn: number): { ask: string; replies: [string, string] } {
  if (!(rival in SMALL)) return { ask: '', replies: ['', ''] } // nobody chats before the fifth table
  const { ask, replies: [a, b] } = SMALL[rival as Talker][turn % 4], k = AT[settings.lang]
  return { ask: ask[k], replies: [a[k], b[k]] }
}
