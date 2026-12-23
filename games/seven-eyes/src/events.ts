// Everything that happens says its name here once; sound and effects listen. The playtest fails an event nobody answers.
export const EVENTS = ['hover', 'press', 'back', 'talk', 'arrive', 'leave', 'eyeopen', 'room', 'scrub', 'point', 'letgo', 'breaks', 'backs', 'nothing', 'again', 'shut', 'wash', 'fall', 'lever', 'coal', 'present', 'right', 'wrong', 'page', 'bribe', 'orders', 'night', 'seal', 'bucket', 'ending'] as const
export type EventName = typeof EVENTS[number]
type Listener = (e: EventName, data?: any) => void
const listeners: Listener[] = []
export const counts: Partial<Record<EventName, number>> = {}
export const on = (f: Listener) => { listeners.push(f) }
export const emit = (e: EventName, data?: any) => { counts[e] = (counts[e] ?? 0) + 1; for (const f of listeners) f(e, data) }
