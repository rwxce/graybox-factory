// What a voice says of a word: its vowels and nothing else, all of them and in order. "vamos a jugar" is "ao a ua".
// It is read from the line on screen, so every language speaks with its own vowels and there is nothing to record.
export type Vowel = 'a' | 'e' | 'i' | 'o' | 'u'

export function vowels(word: string, lang: string): Vowel[] {
  // The accents go; the dots of ü and ï stay a moment, because they say that the letter sounds.
  let w = word.toLowerCase().normalize('NFD').replace(/u\u0308/g, 'ü').replace(/[\u0300-\u036f]/g, '')
  if (lang === 'en') {
    w = w.replace(/qu/g, 'k').replace(/([aeiouy].*[^aeiouy])e(s?)$/, '$1$2').replace(/ee|ea/g, 'i').replace(/oo/g, 'u').replace(/[ao]y/g, (s) => s[0] + 'i').replace(/ow/g, 'au')
  } else w = w.replace(/([qg])u(?=[ei])/g, '$1').replace(/ny/g, 'n') // que, guerra, muntanya
  // y is a vowel, except on the way into another one: ya, yes.
  return [...w.replace(/ü/g, 'u').replace(/y(?=[aeiou])/g, '').replace(/y/g, 'i').replace(/[^aeiou]/g, '')] as Vowel[]
}
