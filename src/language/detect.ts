import { withSession, untilAbort } from './abort.ts'

// BCP 47 tags used by Chrome's models. Region is meaningful for the Chinese script.
export function modelLanguage(input?: string): string {
  if (!input || input.length > 64 || input.toLowerCase() === 'auto') return 'und'
  try {
    const locale = new Intl.Locale(input.replaceAll('_', '-'))
    if (locale.language === 'zh' && locale.maximize().script === 'Hant') return 'zh-Hant'
    return locale.language || 'und'
  } catch {
    return 'und'
  }
}

// A word can vote for several languages. Ties prefer English for Latin script.
const clues: ReadonlyArray<[string, RegExp, RegExp]> = [
  [
    'en',
    /^(?:the|a|an|for|and|we|why|how|i|you|our|your|do|no|my|at|of|this|that|to|with|from|will|can|or|not|in|as|be|has|was|are|is|hello|world|english)$/u,
    /(?:ing|ness|ough|th|ly)$/u,
  ],
  [
    'es',
    /^(?:el|la|los|las|del|que|con|un|una|para|de|por|como|está|están|es|somos|en|su|tu|esto|este|esta|muy|más|hola|gracias|mundo|buenos|días|cómo|estás|español|españa|tienes)$/u,
    /[ñáíóú]|(?:ción|ado|idos|idad|ando)$/u,
  ],
  [
    'fr',
    /^(?:le|la|les|des|une|un|de|du|cette|ce|est|que|qui|je|vous|nous|en|et|avec|pour|par|sont|se|dans|sur|pas|mon|très|bonjour|merci|monde|salut|français|comment|ça|allez|bienvenue|aujourd’hui)$/u,
    /[àâçéèêëîôùœ]|^(?:qu|j|l|d|c)['’]|(?:eux|ais|aient|eau|ique)$/u,
  ],
  [
    'de',
    /^(?:der|die|das|den|des|dem|nicht|ich|du|zu|ein|eine|einen|und|oder|ist|sind|mit|sie|auf|wie|wir|für|aus|im|von|sich|es|hallo|danke|welt|deutsch|guten|morgen|tag|geht|willkommen|sprache|beispiel|gute|nacht|schnell)$/u,
    /[äöüß]|(?:lich|chen|ung|keit|heit|isch)$/u,
  ],
  [
    'pt',
    /^(?:o|os|as|um|uma|é|do|da|dos|das|no|na|de|que|com|em|muito|para|mais|ou|não|olá|tudo|obrigado|obrigada|português|você|como|está|bom|dia|oi|aí|mundo)$/u,
    /[ãõ]|(?:ções|ção|ão|dade)$/u,
  ],
  [
    'it',
    /^(?:il|gli|lo|dei|nel|per|di|una|le|un|del|con|sono|che|questo|questa|ciao|mondo|grazie|italiano|buongiorno|come|stai|vita|è|bella)$/u,
    /[ìò]|(?:zione|zioni|ità|etto)$/u,
  ],
  [
    'nl',
    /^(?:het|de|van|een|en|dat|op|niet|met|zijn|voor|wordt|ik|dit|goedemorgen|nederlands|wereld|bedankt)$/u,
    /(?:lijk|heid|schrijven)$/u,
  ],
]

function latin(text: string): string {
  const words = text.toLowerCase().match(/\p{Script=Latin}+(?:['’]\p{Script=Latin}+)*/gu)
  if (!words?.length) return 'und'
  if (/[¿¡]/u.test(text)) return 'es'
  // These isolated English words also match another language's article,
  // verb or suffix. Let the surrounding words vote as usual in a phrase.
  if (words.length === 1 && /^(?:come|comment|den|die|kitchen|met|per|tag|van)$/.test(words[0]))
    return 'en'
  if (words.length < 5) {
    if (/[ñ]/iu.test(text)) return 'es'
    if (/[ßẞ]/u.test(text)) return 'de'
    if (/[ãõ]/iu.test(text)) return 'pt'
  }
  if (/[ăơưảạếệềịộụ]/iu.test(text)) return 'vi'
  if (/[ğış]/iu.test(text)) return 'tr'
  if (/[łąęś]/iu.test(text)) return 'pl'

  let best = 'en'
  let score = 0
  let tie = false
  for (const [tag, marker, suffix] of clues) {
    let points = 0
    for (const word of words) {
      if (marker.test(word)) points += 2
      if (suffix.test(word)) points += 1
    }
    if (points > score) {
      best = tag
      score = points
      tie = false
    } else if (points === score) tie = true
  }
  return tie ? 'en' : best
}

/** Local, synchronous guess for short selections. Never starts a model or reads page metadata. */
export function detectLanguage(text: string): string {
  const sample = text.slice(0, 2048).normalize('NFKC')
  const letters = sample.match(/\p{Letter}/gu)?.length ?? 0
  if (!letters) return 'und'
  const han = sample.match(/\p{Script=Han}/gu)?.length ?? 0
  const kana = sample.match(/[\p{Script=Hiragana}\p{Script=Katakana}]/gu)?.length ?? 0
  const hangul = sample.match(/\p{Script=Hangul}/gu)?.length ?? 0
  if (kana && (kana + han) * 3 >= letters) return 'ja'
  if (hangul && (hangul + han) * 3 >= letters) return 'ko'
  if (han && han * 3 >= letters) {
    if (/[々ヶ込駅読働楽気転発売図沢辺広絵価]|日本語|株式会社|学習/u.test(sample)) return 'ja'
    return /[體臺灣學習書讀這網頁單麼語國們時間個對發雲關鍵機後資訊轉換義顯開裡頭處從萬與專業調電碼簡譯動說點將為連結漢總讓場顏尋線愛來長門會選無歡謝區條優測試詞適應邊樣蘋貓風險見觀畢馬隨歲製驗嗎黃樂蝦願寶壓種實帶戲劃廣張陳剛聽師準聲質庫環鈕錄寫東記檔請儲據裝備認歸圖輸變則閱龍]/u.test(
      sample,
    )
      ? 'zh-Hant'
      : 'zh'
  }
  if ((sample.match(/\p{Script=Latin}/gu)?.length ?? 0) * 2 > letters) return latin(sample)
  if (/\p{Script=Cyrillic}/u.test(sample)) return /[ґєїі]/iu.test(sample) ? 'uk' : 'ru'
  if (/\p{Script=Arabic}/u.test(sample)) {
    // Urdu shares Persian letters. Check its more distinctive forms first.
    if (/[ٹڈڑںھہۓے]/u.test(sample)) return 'ur'
    if (/[گچژپکی]/u.test(sample)) return 'fa'
    return 'ar'
  }
  if (/\p{Script=Hebrew}/u.test(sample)) return 'he'
  if (/\p{Script=Greek}/u.test(sample)) return 'el'
  if (/\p{Script=Devanagari}/u.test(sample)) return 'hi'
  if (/\p{Script=Thai}/u.test(sample)) return 'th'
  if (/\p{Script=Bengali}/u.test(sample)) return 'bn'
  if (/\p{Script=Tamil}/u.test(sample)) return 'ta'
  if (/\p{Script=Telugu}/u.test(sample)) return 'te'
  if (/\p{Script=Kannada}/u.test(sample)) return 'kn'
  return latin(sample)
}

type Detector = {
  availability(): Promise<string>
  create(options: { signal: AbortSignal }): Promise<{
    detect(
      input: string,
      options: { signal: AbortSignal },
    ): Promise<{ detectedLanguage: string; confidence: number }[]>
    destroy(): void
  }>
}

/**
 * Refine longer, ambiguous input only if Chrome already has the language detector.
 * Offering to download a translation pack never implicitly opts in to a second model.
 */
export async function resolveLanguage(
  text: string,
  initial: string,
  signal: AbortSignal,
): Promise<string> {
  const sample = text.slice(0, 2048)
  if ((sample.match(/\p{Letter}/gu)?.length ?? 0) < 18 || !/\p{Script=Latin}/u.test(sample))
    return initial
  const detector = (globalThis as { LanguageDetector?: Detector }).LanguageDetector
  if (!detector) return initial
  const deadline = AbortSignal.any([signal, AbortSignal.timeout(900)])
  try {
    if ((await untilAbort(deadline, () => detector.availability())) !== 'available') return initial
    const [top, second] = await withSession(
      deadline,
      () => detector.create({ signal: deadline }),
      (model) => model.detect(sample, { signal: deadline }),
    )
    if (top?.confidence >= 0.72 && top.confidence - (second?.confidence ?? 0) >= 0.2) {
      const tag = modelLanguage(top.detectedLanguage)
      if (tag !== 'und') return tag === 'zh' && initial === 'zh-Hant' ? initial : tag
    }
  } catch {
    signal.throwIfAborted()
  }
  return initial
}
