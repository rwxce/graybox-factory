// What a voice made with Web Audio says of a word: its vowels and nothing else, all of them and in order.
// "vamos a jugar" is "ao a ua". It reads the line on screen, so each language has its own voice and nothing is recorded.
export type Vowel = 'a' | 'e' | 'i' | 'o' | 'u'
const DIGITS = { ca: 'eo u o e ua i i e ui ou', es: 'eo uo o e uao io ei iee oo uee', en: 'io a u i o ai i ee ei ai' }
// English is not said as it is written. The commonest words that keep no rule:
const EN = { the: 'e', you: 'u', your: 'o', youre: 'o', to: 'u', do: 'u', who: 'u', two: 'u', was: 'o', what: 'o', one: 'a', some: 'a', come: 'a', done: 'a', are: 'a', have: 'a', said: 'e', be: 'i', me: 'i', we: 'i', he: 'i', she: 'i', were: 'e', there: 'e', where: 'e', give: 'i', could: 'u', would: 'u', should: 'u', through: 'u', though: 'o', thought: 'o', four: 'o', eye: 'ai', eyes: 'ai', im: 'ai', ive: 'ai', ill: 'ai', id: 'ai', people: 'io', head: 'e', dead: 'e', bread: 'e', already: 'oei', door: 'o', floor: 'o', great: 'ei' }

/** lang: 'ca', 'es' or 'en'. A word with no vowels ("Mmm") gives none. */
export function vowels(word: string, lang: string): Vowel[] {
  if (/[-–—]/.test(word)) return word.split(/[-–—]/).flatMap((w) => vowels(w, lang))
  // The accents go, but ü says that its u sounds: that one stays, as U. A capital is a sound already decided.
  let w = word.toLowerCase().normalize('NFD').replace(/u\u0308/g, 'U').replace(/[\u0300-\u036f]/g, '').replace(/[^a-zU\d]/g, '')
  w = w.replace(/\d/g, (n) => (DIGITS[lang as keyof typeof DIGITS] ?? DIGITS.en).split(' ')[+n].toUpperCase())
  if (lang === 'en') {
    const known = Object.hasOwn(EN, w) ? EN[w as keyof typeof EN] : ''
    if (known) return [...known] as Vowel[]
    const magic = { a: 'EI', e: 'I', i: 'AI', o: 'O', u: 'U' }
    w = w.replace(/^y(?=[aeiou])/, '').replace(/qu/g, 'k').replace(/igh/g, 'AI').replace(/tion/g, 'O').replace(/^([^aeiou]*)y$/, '$1AI')
      .replace(/([aeiouy].*[^aeiouytd])ed$/, '$1').replace(/([^aeiou]|^)([aeiou])([^aeiouywx]|th|ch)e([sd]?)$/, (_, a, v, c, z) => a + magic[v as keyof typeof magic] + c + z)
      .replace(/ee|ea|ie/g, 'I').replace(/oo|ew|ue/g, 'U').replace(/ai|ay|ei|ey/g, 'EI').replace(/oa/g, 'O').replace(/oi|oy/g, 'OI').replace(/au|aw/g, 'O').replace(/ou/g, 'AU')
      .replace(/^(n|h|c|d|t|br|cr|p|all)ow/, '$1AU').replace(/ow/g, 'O').replace(/([aeiouyA-Z].*[^aeiou])e(s?)$/, '$1$2')
  } else {
    w = w.replace(/([qg])u(?=[ei])/g, '$1') // que, guerra
    if (lang === 'ca') w = w.replace(/ny/g, 'n').replace(/([aeou])i(?=g$|gs$|x)/g, '$1') // muntanya, vaig, caixa
  }
  // y is a vowel, except on the way into another one: ya, beyond.
  return [...w.replace(/y(?=[aeiouA-Z])/g, '').replace(/y/g, 'i').toLowerCase().replace(/[^aeiou]/g, '')] as Vowel[]
}
