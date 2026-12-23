import type { CaseFile, Clothes } from '../types.ts'
const yellow: Clothes = { top: '#e0a637', bottom: '#6b3f4a', kind: 'jumper', pattern: 'cable', shoes: '#5a3a26' }
export default {
  id: 'canelons', variants: 1,
  make: () => ({
    id: 'canelons', title: ['Els canelons', 'Los canelones', 'The cannelloni'], who: ['martina'], seconds: 14,
    rooms: [
      { id: 'living', set: 'living', name: ['la sala', 'la sala', 'the living room'], light: 'evening' },
      { id: 'kitchen', set: 'kitchen', name: ['la cuina', 'la cocina', 'the kitchen'], light: 'evening' },
    ],
    things: [
      { id: 'sofa', name: ['el sofà', 'el sofá', 'the sofa'], kind: 'prop', look: 'sofa', room: 'living', x: 5.2, z: 1.4, tap: false },
      { id: 'martina', name: ['la Martina', 'Martina', 'Martina'], kind: 'puppet', look: 'martina', clothes: yellow, room: [[0, 'living'], [5.1, null], [5.9, 'kitchen']],
        x: [[0, 5], [2, 5], [2.5, 6.4], [3.4, 6.4], [5.1, 15.6], [5.9, 0.4], [7.2, 6.3], [14, 6.3]], y: [[0, 0.75], [2, 0.75], [2.5, 0], [7.2, 0], [7.6, 1.5], [14, 1.5]], z: 3,
        pose: [[0, 'sit'], [2.2, 'push'], [3.4, 'tiptoe'], [5.9, 'tiptoe'], [7.2, 'reach'], [8.2, 'eat'], [13.2, 'stand']], mood: [[0, 'calm'], [0.8, 'nervous'], [3.4, 'smug'], [8.2, 'eat'], [13.2, 'proud']], marks: [[0, null], [8.8, 'bechamel']], flip: [[0, false], [2.2, true], [3.4, false]], hand: [[0, null], [8.2, 'canelo'], [13.2, null]] },
      { id: 'cushion', name: ['el coixí amb monyos', 'el cojín con moños', 'the cushion with buns'], kind: 'prop', look: 'cushionface', room: [[0, null], [2.5, 'living']], x: 5, y: 1.35, z: 2.2, rot: [[9.3, 0], [9.5, -8], [9.9, 0]] },
      { id: 'dad', name: ['el pare', 'el padre', 'Dad'], kind: 'puppet', look: 'dad', clothes: { top: '#4a6fa5', bottom: '#5c5963', kind: 'jumper' }, room: [[0, null], [7.4, 'living'], [12.4, null]], x: [[7.4, 15.6], [9, 7], [10.4, 7], [12.4, 0]], z: 3.4, pose: [[7.4, 'stand'], [9, 'reach'], [10.4, 'stand']], mood: 'smile', flip: true },
      { id: 'table', name: ['la taula', 'la mesa', 'the table'], kind: 'prop', look: 'table', room: 'kitchen', x: 9.4, z: 1.8, tap: false },
      { id: 'stool', name: ['el tamboret', 'el taburete', 'the stool'], kind: 'prop', look: 'stool', room: 'kitchen', x: 6.3, z: 2.9, tap: false },
      { id: 'dish', name: ['la safata', 'la fuente', 'the dish'], kind: 'prop', look: 'dish', room: 'kitchen', x: 8.6, y: 2.05, z: 2.4, state: [[0, 'full'], [9.4, 'half'], [11, 'one'], [12.4, 'empty']] },
      { id: 'cat', name: ['el gat', 'el gato', 'the cat'], kind: 'prop', look: 'cat', state: 'sleep', room: 'kitchen', x: 12.6, y: 5.5, z: 0.7 },
    ],
    opening: [
      { who: 'martina', mood: 'swear', text: ['No m’he mogut del sofà en tota la tarda.', 'No me he movido del sofá en toda la tarde.', 'I have not left the sofa all afternoon.'] },
      { who: 'martina', mood: 'smile', text: ['Ho juro per la meva germana.', 'Lo juro por mi hermana.', 'I swear on my sister’s life.'] },
      { who: 'off', wait: 0.25, text: ['Eh! Per la teva!', '¡Eh! ¡Por la tuya!', 'Hey! Swear on your own!'] },
    ],
    rungs: [
      { claim: ['No m’he mogut del sofà', 'No me he movido del sofá', 'I never left the sofa'], picture: ['martina', 'sofa'],
        proofs: [
          { thing: 'cushion', from: 3.4, to: 14 },
          { thing: 'martina', from: 3.4, to: 14, answer: [
            { who: 'martina', mood: 'shock', wait: 0.5, text: ['Aquella no soc jo.', 'Esa no soy yo.', 'That’s not me.'] },
            { who: 'martina', mood: 'excuse', text: ['Jo soc la del sofà. La que està més quieta.', 'Yo soy la del sofá. La que está más quieta.', 'I’m the one on the sofa. The quiet one.'] },
            { who: 'martina', mood: 'smug', text: ['I a la cuina no hi he entrat mai. No sé ni on la tenim.', 'Y en la cocina no he entrado nunca. No sé ni dónde la tenemos.', 'And I’ve never been in the kitchen. I don’t even know where we keep it.'] },
          ] },
        ],
        answer: [
          { who: 'martina', mood: 'shock', wait: 0.5, text: ['Aquella soc jo.', 'Esa soy yo.', 'That’s me.'] },
          { who: 'martina', mood: 'excuse', wait: 0.7, text: ['…És que surto molt malament a les fotos.', '…Es que salgo fatal en las fotos.', '…I just never look good in pictures.'] },
          { who: 'martina', mood: 'smug', text: ['I a la cuina no hi he entrat mai. No sé ni on la tenim.', 'Y en la cocina no he entrado nunca. No sé ni dónde la tenemos.', 'And I’ve never been in the kitchen. I don’t even know where we keep it.'] },
        ] },
      { claim: ['A la cuina no hi he entrat mai', 'En la cocina no he entrado nunca', 'I’ve never been in the kitchen'], picture: ['no', 'martina', 'dish:full'],
        proofs: [{ thing: 'martina', room: 'kitchen', from: 5.9, to: 14 }],
        answer: [
          { who: 'martina', mood: 'collapse', wait: 0.6, marks: 'bechamel', text: ['Això no és beixamel.', 'Eso no es bechamel.', 'That’s not béchamel.'] },
          { who: 'martina', mood: 'proud', wait: 0.6, text: ['És bigoti. M’està sortint. Al març en faig vuit.', 'Es bigote. Me está saliendo. En marzo cumplo ocho.', 'It’s a moustache. It’s coming in. I turn eight in March.'] },
          { who: 'martina', mood: 'excuse', text: ['I els canelons, ni tocar-los. Només els comptava.', 'Y los canelones, ni tocarlos. Solo los contaba.', 'And I never touched the cannelloni. I was only counting them.'] },
        ] },
      { claim: ['Els canelons, ni tocar-los', 'Los canelones, ni tocarlos', 'I never touched the cannelloni'], picture: ['no', 'martina', 'canelo'],
        proofs: [{ thing: 'dish', from: 9.4, to: 14 }, { thing: 'martina:hand', from: 8.2, to: 13.2 }],
        answer: [
          { who: 'martina', mood: 'collapse', wait: 1, text: ['…', '…', '…'] },
          { who: 'martina', mood: 'sulk', wait: 0.5, text: ['Els comptava per dins.', 'Los contaba por dentro.', 'I was counting them from the inside.'] },
        ] },
    ],
    decoys: [
      { thing: 'cat', from: 0, to: 14, answer: [{ who: 'martina', mood: 'shout', text: ['Exacte! Dorm! Molt sospitós!', '¡Exacto! ¡Duerme! ¡Muy sospechoso!', 'Exactly! Asleep! Very suspicious!'] }] },
      { thing: 'dad', from: 7.4, to: 12.4, answer: [{ who: 'martina', mood: 'smug', text: ['Ho veu? El pare m’ha dit que avui em porto molt bé.', '¿Lo ve? Papá me ha dicho que hoy me porto muy bien.', 'See? Dad just told me how good I’m being today.'] }] },
    ],
    so: [{ who: 'martina', mood: 'smug', text: ['I què?', '¿Y qué?', 'So what?'] }, { who: 'martina', mood: 'think', text: ['És bonic, oi? No hi té res a veure.', 'Es bonito, ¿eh? No tiene nada que ver.', 'Pretty, isn’t it? Nothing to do with this.'] }, { who: 'martina', mood: 'smile', text: ['Vol que li deixi unes ulleres?', '¿Quiere que le deje unas gafas?', 'Would you like to borrow some glasses?'] }],
    again: [{ who: 'martina', mood: 'smug', text: ['Que aquella soc jo, ja ho sabem. Però de la safata, no en falta cap. Oi?', 'Que esa soy yo, ya lo sabemos. Pero en la fuente no falta ninguno. ¿Verdad?', 'We know that’s me. But none are missing from the dish. Right?'] }],
    right: 'coal',
    coal: [
      { who: 'martina', mood: 'shock', wait: 0.7, text: ['…És de sucre!', '…¡Es de azúcar!', '…It’s made of sugar!'] },
      { who: 'martina', mood: 'think', wait: 0.7, text: ['Doncs miri, també he trencat un gerro.', 'Pues mire, también he roto un jarrón.', 'Well then, I also broke a vase.'] },
    ],
    present: [{ who: 'martina', mood: 'proud', text: ['Gràcies.', 'Gracias.', 'Thank you.'] }, { who: 'martina', mood: 'think', wait: 0.8, text: ['…De veritat?', '…¿De verdad?', '…Seriously?'] }],
    blind: [{ who: 'martina', mood: 'smug', text: ['Carbó? I què he fet, si es pot saber?', '¿Carbón? ¿Y qué he hecho, si se puede saber?', 'Coal? And what did I do, may I ask?'] }],
    reprimand: [{ who: 'page', mood: 'calm', text: ['Dotze canelons. I vós li poseu un llaç.', 'Doce canelones. Y vos le ponéis un lazo.', 'Twelve cannelloni. And you put a bow on it.'] }],
    ending: { coal: ['La Martina ha comptat tot el carbó. Per dins.', 'Martina ha contado todo el carbón. Por dentro.', 'Martina has counted all the coal. From the inside.'], present: ['La Martina ha obert el regal. El coixí també en volia un.', 'Martina ha abierto el regalo. El cojín también quería uno.', 'Martina opened her present. The cushion wanted one too.'] },
  }),
} satisfies CaseFile
