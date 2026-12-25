// The contract. A case is data: what was said, what happened in the rooms, and which things on screen prove it.
// Everything that moves is a function of t, the second of the scene, so the player can drag time both ways.

/** Catalan, Spanish, English. Always the three, in this order. */
export type T = readonly [ca: string, es: string, en: string]

/** Moves smoothly between keys: [second, value]. Two keys with the same value hold still. A plain number never moves. */
export type Num = number | readonly (readonly [number, number])[]
/** Jumps at each key: [second, value]. A plain value never changes. */
export type Step<V> = V | readonly (readonly [number, V])[]

export type KidId = 'martina' | 'nil' | 'pol' | 'queralt' | 'jan' | 'bruna' | 'biel' | 'aina' | 'marti'
export type HeadId = KidId | 'remei' | 'page' | 'melcior' | 'gaspar' | 'baltasar' | 'dad' | 'mum' | 'nassos' | 'fumera'

/** The face in front of the fire. */
export type Mood = 'smug' | 'swear' | 'calm' | 'nervous' | 'shock' | 'collapse' | 'think' | 'excuse' | 'proud' | 'sulk' | 'sweet' | 'sleepy' | 'whisper' | 'shout' | 'eat' | 'smile' | 'weep'

export type Pose = 'stand' | 'sit' | 'kneel' | 'reach' | 'eat' | 'lie' | 'point' | 'hold' | 'hide' | 'whisper' | 'crouch' | 'push' | 'pull' | 'swear' | 'shrug' | 'run' | 'tiptoe' | 'climb' | 'haul'

export type RoomId = string
/** Which painted set a room is built from. */
export type SetId = 'living' | 'kitchen' | 'bedroom' | 'pantry' | 'corridor' | 'balcony' | 'street' | 'shed' | 'bath' | 'hearth'

export interface Room {
  id: RoomId
  set: SetId
  name: T
  /** 'night' darkens the room; 'dim' in between. Things may carry their own light. */
  light?: Step<'day' | 'evening' | 'dim' | 'night'>
  /** Colour of the walls, so two houses never look the same. */
  wall?: string
  /** The eye looks this much higher: for roofs. */
  lift?: number
  /** Time on the wall clock at t = 0, in minutes since midnight, and how many of its minutes pass in the scene. Only sets with a clock. */
  clock?: { from: number; to: number; /** The case hangs its own clock; this one only sets the watch on the strip of time. */ own?: true }
}

/** Something in a room. x 0-16 left to right, y 0-10 up from the floor, z 0 back wall to 6 front. A child is 5 tall. */
export interface Thing {
  id: string
  name: T
  /** A jointed paper person, or a painted card. */
  kind: 'puppet' | 'prop'
  /** Head id for a puppet; sprite name for a prop. */
  look: string
  /** Room by second; null = nowhere to be seen. */
  room: Step<RoomId | null>
  x: Num; y?: Num; z?: Num
  /** Turn in degrees, and size. */
  rot?: Num; size?: Num
  flip?: Step<boolean>
  /** Props: which drawing of the sprite. */
  state?: Step<string>
  /** Puppets. Walking is added by itself while x changes. */
  pose?: Step<Pose>
  /** While they 'haul': how high the rope is at a place, so the hands are really on it. */
  rope?: (x: number) => number
  mood?: Step<Mood>
  /** Puppets: a sprite in the hand, on the head, on the back. */
  hand?: Step<string | null>; hat?: Step<string | null>; back?: Step<string | null>
  clothes?: Clothes
  /** Marks on the face: 'bechamel', 'choc', 'moustache', 'soot'. */
  marks?: Step<string | null>
  /** Carries its own light (head torch, fridge, candle). */
  glow?: Step<number>; glowColour?: string
  /** false: scenery, the finger slides over it. Things that could be pointed at cost an eye when they prove nothing. */
  tap?: false
}
export interface Clothes { top: string; bottom: string; kind: 'jumper' | 'pyjamas' | 'coat' | 'dress' | 'nightdress' | 'suit' | 'robe'; pattern?: 'cable' | 'stripes' | 'dots' | 'plain' | 'check'; shoes?: string }

export interface Line {
  /** Who speaks: one of the case's heads at the hearth, or a voice from outside the picture. */
  who: HeadId | 'off'
  text: T
  mood?: Mood
  /** Silence before it, in seconds. */
  wait?: number
  /** Marks on the big face from this line on. */
  marks?: string | null
  /** Another head looks in from the side (null: goes away). */
  peek?: HeadId | null
  /** How far the speaker is above the edge: 1 whole, 0.4 only the eyes, 0 gone. Stays until changed. */
  up?: number
}

/** A thing, in a room, between two seconds. What a puppet holds is a thing of its own: 'martina:hand', 'dad:back', 'marti:hat'. Its own answer replaces the rung's when this is the one pointed at. */
export interface Proof { thing: string; room?: RoomId; from: number; to: number; answer?: readonly Line[]; /** Only counts if this very thing has not been shown before. */ fresh?: true }

/** One step of the case: something claimed, and what breaks it or backs it up. */
export interface Rung {
  /** Kept in sight while the player looks. At most nine words. */
  claim: T
  /** The claim as a picture: sprite names or heads; 'no' in front crosses it out. */
  picture: readonly string[]
  /** Who claims it, when somebody else had the last word before it. */
  by?: HeadId
  /** What to tap, in plain words, and the thing they are about. It comes from cases/asks.ts. */
  ask?: { text: T; thing: string }
  proofs: readonly Proof[]
  /** true: the proof backs what was said. */
  backs?: boolean
  /** The answer to the proof. The laugh lives here. */
  answer: readonly Line[]
}

/** Things that look like proof and are not: they cost an eye and have their own answer. */
export interface Decoy extends Proof { answer: readonly Line[] }

export type Verdict = 'present' | 'coal'

export interface Case {
  id: string
  title: T
  /** Heads standing at the hearth, the one accused first. */
  who: readonly HeadId[]
  seconds: number
  rooms: readonly Room[]
  things: readonly Thing[]
  opening: readonly Line[]
  rungs: readonly Rung[]
  decoys?: readonly Decoy[]
  /** What they say when shown what was already shown; without it, the usual line. */
  again?: readonly Line[]
  /** What they say when the finger proves nothing. */
  so?: readonly Line[]
  right: Verdict
  coal: readonly Line[]
  present: readonly Line[]
  /** When the right verdict falls without a single proof: they wriggle out. The page always follows. */
  blind?: readonly Line[]
  /** The Kings' page, after a wrong verdict. */
  reprimand: readonly Line[]
  /** The order that decides it, for the paper on the nail; null = the first one, lies and truth. */
  order?: string
  /** 0-1: how much the face gives away. Aina sweats at everything. */
  tell?: number
  /** Offers nougat for one clean eye. */
  bribe?: { offer: readonly Line[]; taken: readonly Line[] }
  /** Epiphany morning, by what they were given. */
  ending: { present: T; coal: T }
  /** The last case: no verdict is wrong. */
  free?: true
}

/** v 0 is the case as written. v 1, where there is one, turns the truth round. */
export interface CaseFile { id: string; variants: 1 | 2; make: (v: 0 | 1) => Case }
