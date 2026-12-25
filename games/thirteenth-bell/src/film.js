// The opening as a list: how long each shot lasts, which strokes and sounds fall in it, and what is said over it. No picture here
// (src/view/cinema.js) and no clock (main.js counts); the tools and the tests read it too.
// Every cut falls on a stroke of the bell, except where she lets go: there the bell is what is missing.
const L = (at, to, who, ca, es, en) => ({ at, to, who, ca, es, en });
const bell = (at, late = false) => ({ at, name: late ? "strokeLate" : "stroke" }), hear = (at, name, e = {}) => ({ at, name, ...e });
/** dip: see fadeAt. place: what audio.scene plays. water and stroke: how much sea is heard. */
export const SHOTS = [
  { id: "vesper", long: 7.2, dip: [1.2, 0], place: "title", sounds: [hear(2.6, "emptied"), hear(4.1, "emptied"), hear(5.3, "emptied")], lines: [
    L(1.0, 6.6, "iria", "Vesper, la meva ciutat, viu de la llum. I la llum s'acaba.", "Vesper, mi ciudad, vive de la luz. Y la luz se acaba.", "Vesper, my city, lives on light. And the light is running out.")] },
  { id: "bell", long: 3.4, place: "title", sounds: [bell(0.45)], lines: [] },
  { id: "ebb", long: 7.6, place: "below", water: 1.1, stroke: 9, sounds: [bell(0), hear(0.6, "seaParts"), bell(3.8)], lines: [
    L(0.5, 6.8, "iria", "Cada nit la campana toca tretze cops, i el mar es retira.", "Cada noche la campana da trece toques, y el mar se retira.", "Every night the bell strikes thirteen, and the sea draws back.")] },
  { id: "divers", long: 6.4, place: "below", water: 0.3, stroke: 2, sounds: [bell(0), hear(1.2, "step", { deep: true }), hear(2.3, "step", { deep: true }), hear(3.4, "step", { deep: true }), hear(4.5, "step", { deep: true })], lines: [
    L(0.5, 5.9, "iria", "A sota hi ha la ciutat que es va empassar. Els Bussejadors hi baixem a buscar brases.", "Debajo está la ciudad que se tragó. Los Buceadores bajamos a buscar brasas.", "Beneath it is the city it swallowed. We Divers go down there for embers.")] },
  { id: "ember", long: 5.4, place: "home", sounds: [bell(0), hear(2.5, "take")], lines: [
    L(0.6, 4.6, "iria", "Són el foc que el mar no ha sabut apagar.", "Son el fuego que el mar no ha sabido apagar.", "They are the fire the sea could not put out.")] },
  { id: "relit", long: 4.4, dip: [0, 0.5], place: "title", sounds: [bell(0), hear(1.0, "placed", { district: "forge" }), hear(1.7, "placed", { district: "harbour" }), hear(2.3, "placed", { district: "archive" })], lines: [
    L(0.5, 4.1, "iria", "Cada brasa manté encès un barri, una nit més.", "Cada brasa mantiene encendido un barrio, una noche más.", "Each ember keeps one district alight, one more night.")] },
  { id: "climb", long: 6.6, dip: [0.5, 0], place: "below", water: 1.15, stroke: 11, sounds: [bell(0, true), hear(0.4, "seaParts"), hear(2.0, "spill"), bell(3.6, true)], lines: [
    L(0.6, 6.0, "iria", "Fa tres anys, el meu germà i jo vam pujar massa tard.", "Hace tres años, mi hermano y yo subimos demasiado tarde.", "Three years ago, my brother and I came up too late.")] },
  { id: "grip", long: 6.0, place: "below", water: 1.15, stroke: 13, sounds: [bell(0, true), hear(3.7, "shove"), hear(3.95, "surfaces")], lines: [
    L(0.7, 3.4, "iria", "Jo tenia la mà d'en Nil.", "Yo tenía la mano de Nil.", "I was holding Nil's hand.")] },
  { id: "gone", long: 6.2, dip: [0, 0.8], place: "none", sounds: [hear(1.0, "winded")], lines: [
    L(1.8, 5.4, "iria", "La vaig deixar anar.", "La solté.", "I let go.")] },
  { id: "oda", long: 8.4, dip: [0.8, 0], place: "vesper", sounds: [], lines: [
    L(1.0, 8.1, "oda", "Avui baixes tu, Iria. Vesper té cinc barris: puja totes les brases que puguis, i torna abans del tretzè toc.", "Hoy bajas tú, Iria. Vesper tiene cinco barrios: sube todas las brasas que puedas, y vuelve antes del decimotercer toque.", "Tonight it is you, Iria. Vesper has five districts: bring up all the embers you can, and be back before the thirteenth stroke.")] },
  { id: "hook", long: 8.2, place: "vesper", sounds: [hear(1.5, "lampUp")], lines: [
    L(0.5, 2.7, "iria", "I a baix, no hi ha ningú?", "Y abajo, ¿no hay nadie?", "And there is nobody down there?"), L(2.9, 7.9, "oda", "Els Ofegats: els que el mar es va quedar. Guarden aquesta llum, i no te la voldran donar.", "Los Ahogados: los que el mar se quedó. Guardan esa luz, y no te la querrán dar.", "The Drowned: those the sea kept. They guard that light, and they will not want to give it to you.")] },
  { id: "down", long: 6.6, place: "below", water: 0.2, stroke: 1, sounds: [bell(0), hear(0.5, "seaParts")], lines: [] },
];
export const LENGTH = SHOTS.reduce((a, s) => a + s.long, 0);
{ let at = 0; for (const s of SHOTS) { s.from = at; at += s.long; } }
/** The shot that is on at a time, and the seconds since it began. */
export const shotAt = (t) => { const s = SHOTS.findLast((q) => t >= q.from) ?? SHOTS[0]; return { ...s, t: Math.min(t - s.from, s.long) }; };
/** How dark the picture is at a moment of a shot: dip = seconds it takes to come and to go. Only where time jumps. */
export const fadeAt = ({ t, long, dip }) => (!dip ? 0 : Math.max(dip[0] ? 1 - Math.min(1, t / dip[0]) : 0, dip[1] ? 1 - Math.min(1, (long - t) / dip[1]) : 0));
/** What is said at a time, or null. */
export const lineAt = (t) => { const s = shotAt(t); return s.lines.find((l) => s.t >= l.at && s.t < l.to) ?? null; };
/** The sounds between two times. */
export const soundsIn = (a, b) => SHOTS.flatMap((s) => s.sounds.filter((q) => s.from + q.at >= a && s.from + q.at < b));
