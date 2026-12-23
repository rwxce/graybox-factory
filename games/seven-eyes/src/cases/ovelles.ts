// Ten sheep leave a cold nativity scene for a hot bath and a real bed. Everybody sleeps well except Pol.
import type { CaseFile, Line, Mood, Step, T, Thing } from '../types.ts'
import { pol } from './cast.ts'
import { arc, flicker, type Keys } from './gat.ts'

const say = (mood: Mood, ca: string, es: string, en: string, wait?: number): Line => ({ who: 'pol', mood, text: [ca, es, en], ...(wait ? { wait } : {}) })
const baa = (wait = 0.6): Line => ({ who: 'off', wait, text: ['Bee.', 'Bee.', 'Baa.'] })
const NONE: T = ['el pessebre', 'el belén', 'the nativity scene'], EWE: T = ['una ovella', 'una oveja', 'a sheep']
const MOSS = 1.2 // fixed: the height of the moss on the table
const POL: Keys = [[0, 3.9], [0.6, 3.9], [4.6, 9.7], [6.7, 9.7], [8.6, 17], [8.65, -1.2], [9.45, 2.7], [10.9, 2.7], [11.3, 3.6], [12.4, 3.6], [13.05, 1], [13.1, -1], [13.9, 2.6], [14.35, 2.6], [14.7, 4.6]]
const polAt = (t: number) => { for (let i = 1; i < POL.length; i++) if (t < POL[i][0]) { const [a, x] = POL[i - 1], [b, y] = POL[i]; return x + (y - x) * ((t - a) / (b - a)) } return POL[POL.length - 1][1] }

/** One sheep's evening: moss, pocket, bath, bed. */
function ewe(i: number): Thing {
  const boss = i === 9, home = boss ? 12 : 5.3 + i * 0.64, y0 = MOSS + (!boss && i % 2 ? 0.6 : 0), go = boss ? 6.0 : 0.95 + i * 0.4, into = go + 0.45
  const out = 9.5 + i * 0.12, wet = out + 0.5, tub = boss ? 13 : i % 2 ? 5.7 + ((i - 1) / 2) * 1.42 : 5 + (i / 2) * 1.42, tubY = boss ? 1.05 : i % 2 ? 1.75 : 2.35
  const off = 12.2 + i * 0.05, far = 13.0 + i * 0.05, hop = far + 0.3 + i * 0.03, bed = hop + 0.38, place = boss ? 8 : 3.55 + (i < 5 ? i : i + 1) * 0.89, bedY = 2.15 + (i % 2 ? 0.25 : 0)
  const bob: [number, number][] = Array.from({ length: 4 }, (_, k) => [wet + 0.3 + k * 0.5, tubY + (k % 2 ? 0.1 : 0)] as [number, number]).filter(([t]) => t < off - 0.05)
  return {
    id: boss ? 'paquita' : `ewe${i}`, name: boss ? ['la Paquita', 'Paquita', 'Paquita'] : EWE, kind: 'prop', look: boss ? 'ovepaquita' : `oveella${i}`, ...(boss ? {} : { tap: false as const }),
    room: [[0, 'living'], [into, null], [out, 'bath'], [off + 0.75, null], [far, 'bedroom']],
    x: [[0, home], [go, home], [into, polAt(into) + 0.15], [out, 2.9], [wet, tub], [off, tub], [off + 0.75, boss ? 18 : Math.max(17, tub + 5)], [far, -1], [hop, Math.max(1, place - 2.6)], [bed, place]],
    y: [[0, y0], ...(boss ? [] : [[go - 0.12, y0], [go - 0.06, y0 - 0.12]] as [number, number][]), ...arc(go, y0, into, 2.1, 4.1), ...arc(out, 2.4, wet, tubY, 5), ...bob, ...arc(off, tubY, off + 0.35, 0.1, 3.2), [off + 0.55, 0.5], [off + 0.75, 0], [far, 0], ...arc(hop, 0, bed, bedY, 4.6), [bed + 0.1, bedY - 0.15], [bed + 0.22, bedY]],
    z: [[0, i % 2 && !boss ? 1.9 : 2.25], [go, i % 2 && !boss ? 1.9 : 2.25], [into, 3.3], [out, 3.4], [wet, boss ? 2.9 : i % 2 ? 2.2 : 1.95], [off, boss ? 2.9 : i % 2 ? 2.2 : 1.95], [off + 0.2, 3.2], [far, 3.2], [hop, 3], [bed, i % 2 ? 1.95 : 2.1]],
    flip: boss ? [[0, true], [out, false]] : [[0, i % 3 === 1], [go - 0.1, true], [out, false]],
    rot: [[go, 0], [into, -30], [out, -40], [wet, 0], [off, 0], [hop, 0], [hop + 0.2, -16], [bed, 0]],
    size: [[0, boss ? 1 : 0.9], [go + 0.2, boss ? 1 : 0.9], [into, 0.75], [out, 0.75], [out + 0.2, 1]],
    state: boss
      ? [[0, 'dret'], [4.7, 'mana'], [5.25, 'mana2'], [5.7, 'mana'], [6.0, 'salta'], [wet, 'bany2'], [wet + 0.5, 'bany'], ...flicker(off, off + 0.7, 'capa1', 'capa2', 0.1), ...flicker(far, hop, 'capa1', 'capa2', 0.1), [hop, 'salta'], [bed, 'llit2'], [14.6, 'llit']]
      : [[0, 'dret'], [go, 'salta'], [wet, 'bany2'], [wet + 0.25 + (i % 3) * 0.12, 'bany'], [off, 'salta'], ...flicker(off + 0.35, off + 0.75, 'capa1', 'capa2', 0.1), ...flicker(far, hop, 'capa1', 'capa2', 0.1), [hop, 'salta'], [bed, 'llit2'], [14.35 + (i % 4) * 0.12, 'llit']],
  }
}
const splash = (n: number, t: number, x: number): Thing => ({ id: `splash${n}`, name: EWE, kind: 'prop', look: 'oveesquitx', room: [[0, null], [t, 'bath'], [t + 0.28, null]], x, y: 1.9, z: 2.3, size: [[t, 0.6], [t + 0.28, 1.25]], tap: false })

const pocketState: Step<string> = [[0, '0'], [1.35, '1'], [2.2, '2'], [3.4, '3'], [6.45, '4'], [7.2, '4b'], [7.6, '4'], [8.0, '4b'], [8.65, '4'], [9.7, '3'], [10.1, '2'], [10.4, '1'], [10.65, '0']]
const sway = (t: number) => polAt(t) + 0.12
const things: Thing[] = [
  { id: 'hills', name: NONE, kind: 'prop', look: 'gatmuntanyes', room: 'living', x: 7.8, y: 1, z: 1.2, tap: false },
  { id: 'table', name: NONE, kind: 'prop', look: 'gatpessebre', room: 'living', x: 7.8, z: 2.4, tap: false },
  { id: 'portal', name: NONE, kind: 'prop', look: 'gatportal', room: 'living', x: 5.1, y: MOSS, z: 1.5, tap: false },
  { id: 'star', name: NONE, kind: 'prop', look: 'gatestrella', room: 'living', x: 5.2, y: 4.1, z: 1.7, tap: false },
  // He counts them as they jump. You can guess the rest.
  { id: 'shepherd', name: ['el pastor', 'el pastor', 'the shepherd'], kind: 'prop', look: 'gatpastor', room: 'living', x: 3.3, y: [[0, MOSS], [12.6, MOSS], [12.75, 1.7], [12.9, MOSS]], z: 2.3, size: 1.12, state: [[0, 'a'], [1.5, 'a/son'], [2.35, 'a/dorm'], [12.6, 'a/vola'], [14.1, 'a/son'], [14.8, 'a/dorm']], rot: [[2.35, 0], [2.8, 9], [3.6, 6], [4.4, 10], [5.6, 6], [7, 10], [8.5, 6], [10, 10], [12.5, 6], [12.65, 0], [14.8, 0], [15.3, 9]] },
  ...Array.from({ length: 10 }, (_, i) => ewe(i)),
  { id: 'pol', name: ['en Pol', 'Pol', 'Pol'], kind: 'puppet', look: 'pol', clothes: pol, room: [[0, 'living'], [8.62, 'bath'], [13.07, 'bedroom']], x: POL, y: [[14.35, 0], [14.55, 2.9], [14.72, 2.35], [14.85, 2.5], [15, 2.35]], z: [[0, 3.1], [8.62, 3.1], [13.07, 3.1], [14.35, 3.4], [14.7, 4.3]],
    flip: [[0, true], [0.4, false], [12.35, true], [13.07, false]], rot: [[6.45, 0], [6.6, 9], [6.9, 4], [7.3, 8], [7.7, 1], [8.1, 8], [8.5, 1], [8.65, 6], [9.4, 0]],
    pose: [[0, 'hide'], [0.6, 'tiptoe'], [4.7, 'reach'], [5.25, 'shrug'], [5.7, 'hold'], [6.45, 'stand'], [6.7, 'tiptoe'], [9.45, 'climb'], [10.9, 'hold'], [12.3, 'stand'], [13.07, 'tiptoe'], [13.9, 'push'], [14.35, 'lie']],
    mood: [[0, 'nervous'], [0.6, 'smug'], [4.7, 'sweet'], [5.25, 'nervous'], [5.7, 'sweet'], [6.45, 'shock'], [6.9, 'smug'], [9.45, 'shout'], [10.9, 'smile'], [13.9, 'sweet'], [14.6, 'sleepy']], hand: [[0, null], [10.9, 'overaspall'], [12.4, null]] },
  { id: 'pocket', name: ['la butxaca d’en Pol', 'el bolsillo de Pol', 'Pol’s pocket'], kind: 'prop', look: 'ovebutxaca', room: [[0, 'living'], [8.62, 'bath'], [10.8, null]], x: POL.map(([t]) => [t, sway(t)] as const), y: [[0, 1], [3.4, 0.8]], z: 3.35, state: pocketState,
    size: [[0, 0.8], ...Array.from({ length: 9 }, (_, i) => [[1.36 + i * 0.4, 0.8 + i * 0.012], [1.44 + i * 0.4, 0.92 + i * 0.012], [1.56 + i * 0.4, 0.82 + i * 0.012]] as [number, number][]).flat(), [6.4, 0.9], [6.55, 1.15], [6.75, 1]], rot: [[6.7, 0], [6.95, -7], [7.25, 7], [7.55, -7], [7.85, 7], [8.15, -7], [8.45, 7], [8.8, -5], [9.2, 5], [9.45, 0]] },

  { id: 'tub', name: ['la banyera', 'la bañera', 'the bath'], kind: 'prop', look: 'ovebanyera', room: 'bath', x: 7.9, z: 2.4, tap: false },
  { id: 'bucket', name: ['la galleda', 'el cubo', 'the bucket'], kind: 'prop', look: 'ovegalleda', room: 'bath', x: 13, z: 3, tap: false },
  { id: 'foam', name: ['les ovelles al bany', 'las ovejas en el baño', 'the sheep in the bath'], kind: 'prop', look: 'oveescuma', room: [[0, null], [9.95, 'bath'], [13.4, null]], x: 7.9, y: [[9.95, 1.3], [10.5, 1.5], [12.4, 1.5], [13.4, 1.2]], z: 2.5, state: flicker(9.95, 13.4, 'a', 'b', 0.45) },
  splash(0, 10.0, 5), splash(1, 10.24, 6.4), splash(2, 10.48, 7.8), splash(3, 10.72, 9.3), splash(4, 10.96, 10.7),
  { id: 'duck', name: ['l’ànec de goma', 'el pato de goma', 'the rubber duck'], kind: 'prop', look: 'oveanec', room: 'bath', x: [[0, 5.5], [2.6, 9.6], [2.9, 9.8], [5.6, 6], [5.9, 5.8], [8.6, 9.6], [10.05, 10.2], [10.75, 10.6], [14.6, 10.6], [15.1, 8.8]], y: [[0, 1.95], [1, 2.05], [2, 1.95], [3, 2.05], [4, 1.95], [5, 2.05], [6, 1.95], [7, 2.05], [8, 1.95], [10.05, 1.95], ...arc(10.1, 1.95, 10.75, 0, 6), ...arc(14.6, 0, 15.1, 1.95, 3.6), [15.5, 2.05], [16, 1.95]], z: [[0, 2.2], [10.05, 2.2], [10.4, 3.7], [14.6, 3.7], [15.1, 2.2]], flip: [[0, false], [2.75, true], [5.75, false], [10.8, true]], rot: [[0, -4], [1, 4], [2, -4], [3, 4], [4, -4], [5, 4], [6, -4], [7, 4], [8, -4], [10.05, 0], [10.75, 360]], state: [[0, 'serè'], [9.6, 'mira'], [14.6, 'tovallola'], [15.3, 'serè']] },
  { id: 'prints', name: NONE, kind: 'prop', look: 'ovepetjades', room: [[0, null], [12.9, 'bath']], x: 12.4, y: 0.05, z: 4.2, tap: false },

  { id: 'bed', name: ['el llit', 'la cama', 'the bed'], kind: 'prop', look: 'ovellit', room: 'bedroom', x: 8, z: 1.7, tap: false },
  { id: 'angel', name: ['l’àngel del pessebre', 'el ángel del belén', 'the nativity angel'], kind: 'prop', look: 'oveangel', room: 'bedroom', x: [[0, 8], [4, 8], [4.6, 7.4], [9, 7.4], [9.6, 8.2], [13.4, 8.2], [13.75, 12.9]], y: [[0, 1.5], [1.5, 1.58], [3, 1.5], [4.5, 1.58], [6, 1.5], [7.5, 1.58], [9, 1.5], [10.5, 1.58], [12, 1.5], [13.4, 1.5], ...arc(13.45, 1.5, 13.8, 3.3, 5)], z: [[13.4, 1.95], [13.8, 1.5]], rot: [[0, -8], [4, -8], [4.6, 12], [9, 12], [9.6, -6], [13.4, -6], [13.8, 0]], state: [[0, 'dorm'], [13.0, 'desperta']] },
  { id: 'quilt', name: ['el llit ple d’ovelles', 'la cama llena de ovejas', 'the bed full of sheep'], kind: 'prop', look: 'ovemanta', room: 'bedroom', x: 8, y: [[0, -0.35], [13.9, -0.35], [14.05, -0.75], [14.3, -0.25], [14.45, -0.38]], z: 2.4, state: [[0, 'plana'], [13.95, 'plena']] },
]

const bathProof = { from: 10.1, to: 12.6 }, bedProof = { from: 13.95, to: 16 }
export default {
  id: 'ovelles', variants: 1,
  make: () => ({
    id: 'ovelles', title: ['No tinc cap ovella', 'No tengo ninguna oveja', 'I don’t have any sheep'], who: ['pol'], seconds: 16,
    rooms: [
      { id: 'living', set: 'living', name: ['la sala', 'la sala', 'the living room'], light: 'evening', wall: '#6d7f5a' },
      { id: 'bath', set: 'bath', name: ['el lavabo', 'el baño', 'the bathroom'], light: 'evening' },
      { id: 'bedroom', set: 'bedroom', name: ['el dormitori', 'el dormitorio', 'the bedroom'], light: 'evening' },
    ],
    things,
    opening: [say('swear', 'No tinc cap ovella.', 'No tengo ninguna oveja.', 'I don’t have any sheep.'), baa(0.8)],
    rungs: [
      { claim: ['No tinc cap ovella', 'No tengo ninguna oveja', 'I don’t have any sheep'], picture: ['no', 'pol', 'oveella1:mana'],
        proofs: [{ thing: 'pocket', from: 1.8, to: 9.5 }, { thing: 'pol', room: 'living', from: 1.4, to: 8.6 }, { thing: 'paquita', room: 'living', from: 4.8, to: 6.4 }],
        answer: [say('shock', 'Això no és una ovella.', 'Eso no es una oveja.', 'That’s not a sheep.', 0.6), say('excuse', 'És un núvol amb potes.', 'Es una nube con patas.', 'It’s a cloud with legs.', 0.7), say('smug', 'I al bany no hi ha ningú. Està ocupat.', 'Y en el baño no hay nadie. Está ocupado.', 'And there’s nobody in the bathroom. It’s occupied.', 0.4)] },
      { claim: ['Al bany no hi ha ningú', 'En el baño no hay nadie', 'There’s nobody in the bathroom'], picture: ['no', 'oveella1:bany'],
        proofs: [{ thing: 'foam', ...bathProof }, { thing: 'paquita', room: 'bath', ...bathProof }, { thing: 'pol', room: 'bath', from: 9, to: 12.8 }, { thing: 'pol:hand', room: 'bath', from: 10.9, to: 12.4 }],
        answer: [say('collapse', 'Els núvols es renten sols.', 'Las nubes se lavan solas.', 'Clouds wash themselves.', 0.7), say('proud', 'Es diu pluja.', 'Se llama lluvia.', 'It’s called rain.', 0.8), say('calm', 'I jo dormo al meu llit.', 'Y yo duermo en mi cama.', 'And I sleep in my own bed.', 0.5)] },
      { claim: ['Jo dormo al meu llit', 'Yo duermo en mi cama', 'I sleep in my own bed'], picture: ['pol', 'ovemanta:plana'],
        proofs: [{ thing: 'quilt', ...bedProof }, { thing: 'paquita', room: 'bedroom', ...bedProof }, { thing: 'pol', room: 'bedroom', from: 14.35, to: 16 }],
        answer: [say('collapse', '…Al pessebre feia fred.', '…En el belén hacía frío.', '…It was cold in the stable.', 1), say('sulk', 'Hi ha un àngel, però calefacció no.', 'Hay un ángel, pero calefacción no.', 'They’ve got an angel, but no heating.', 0.5)] },
    ],
    decoys: [
      { thing: 'shepherd', from: 0, to: 16, answer: [say('whisper', 'Aquest no sap quantes en té.', 'Este no sabe cuántas tiene.', 'He doesn’t know how many he’s got.'), say('calm', 'Sempre s’adorm a la tercera.', 'Siempre se duerme en la tercera.', 'He’s always asleep by the third.', 0.5)] },
      { thing: 'paquita', room: 'living', from: 0, to: 4.4, answer: [say('whisper', 'Aquesta és la Paquita.', 'Esta es Paquita.', 'That’s Paquita.'), say('nervous', 'No és una ovella. És la que mana.', 'No es una oveja. Es la que manda.', 'She’s not a sheep. She’s in charge.', 0.4)] },
      { thing: 'duck', from: 0, to: 16, answer: [say('proud', 'És el socorrista.', 'Es el socorrista.', 'He’s the lifeguard.')] },
      { thing: 'angel', from: 0, to: 16, answer: [say('think', 'Aquest ha vingut sol.', 'Este ha venido solo.', 'That one came on his own.')] },
    ],
    so: [say('smug', 'Vostè hi veu alguna ovella? Jo no.', '¿Usted ve alguna oveja? Yo no.', 'Can you see a sheep? I can’t.'), say('nervous', 'El «bee» no l’he dit jo.', 'El «bee» no lo he dicho yo.', 'It wasn’t me who said “baa”.'), say('calm', 'Fred, fred.', 'Frío, frío.', 'Cold. Very cold.')],
    right: 'coal',
    coal: [say('sweet', 'Els agradarà. És negre, com l’ovella Paquita.', 'Les gustará. Es negro, como la oveja Paquita.', 'They’ll love it. It’s black, like Paquita.', 0.6), baa(0.8)],
    present: [say('smile', 'Són onze regals, sisplau. Deu són petits.', 'Son once regalos, por favor. Diez son pequeños.', 'That’ll be eleven presents, please. Ten small ones.', 0.4)],
    blind: [say('swear', 'Carbó? Si no porto res a la butxaca!', '¿Carbón? ¡Si no llevo nada en el bolsillo!', 'Coal? But there’s nothing in my pocket!', 0.4), baa(0.9)],
    reprimand: [{ who: 'page', mood: 'calm', text: ['Ha mentit tres vegades i l’heu premiat.', 'Ha mentido tres veces y lo habéis premiado.', 'He lied three times and you rewarded him.'] }, { who: 'page', mood: 'whisper', wait: 0.7, text: ['El rei Baltasar pregunta com està la Paquita.', 'El rey Baltasar pregunta cómo está Paquita.', 'King Balthazar is asking after Paquita.'] }],
    ending: { coal: ['En Pol ha repartit el carbó entre deu. La Paquita n’ha volgut dos trossos.', 'Pol ha repartido el carbón entre diez. Paquita ha querido dos trozos.', 'Pol shared the coal among ten. Paquita wanted two pieces.'], present: ['En Pol ha obert el regal. La Paquita se l’ha quedat.', 'Pol ha abierto el regalo. Paquita se lo ha quedado.', 'Pol opened his present. Paquita has kept it.'] },
  }),
} satisfies CaseFile
