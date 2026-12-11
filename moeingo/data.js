// MOEINGO — puzzle banks. Each puzzle: clues [[color, word], ...], answer, alt (other accepted answers).
// Colors: white same · black opposite · yellow anagram · orange reversed · red hidden inside · blue contains / join · purple rhymes · green related

export const COLORS = {
  white:  { bg: '#f4f1ea', fg: '#23262b' },
  black:  { bg: '#1d2127', fg: '#ffffff' },
  yellow: { bg: '#f2c14e', fg: '#2a2100' },
  orange: { bg: '#ef8a4c', fg: '#ffffff' },
  red:    { bg: '#e05a5a', fg: '#ffffff' },
  blue:   { bg: '#4a8fe7', fg: '#ffffff' },
  purple: { bg: '#9b6ad6', fg: '#ffffff' },
  green:  { bg: '#43b883', fg: '#ffffff' },
  eye:    { bg: '#f4f1ea', fg: '#23262b' },
};

export const WING_ORDER = ['black', 'yellow', 'orange', 'red', 'blue', 'purple', 'green'];

export const TEXT = {
  ar: {
    dir: 'rtl',
    rules: {
      white: 'الأبيض: الإجابة هي نفس الكلمة بالضبط.',
      black: 'الأسود: الإجابة عكس الكلمة في المعنى.',
      yellow: 'الأصفر: أعد ترتيب حروف الكلمة لتطلع كلمة جديدة.',
      orange: 'البرتقالي: اقرأ الكلمة بالمقلوب، من آخر حرف لأول حرف.',
      red: 'الأحمر: الإجابة مخبّأة داخل الكلمة، احذف حروفاً من أولها أو آخرها.',
      blue: 'الأزرق: الإجابة فيها الكلمة الزرقاء مع حروف زيادة. لو فيه كلمتين زرق، الإجابة تجمعهم.',
      purple: 'البنفسجي: الإجابة تتقافى مع الكلمة (نفس النهاية في النطق).',
      green: 'الأخضر: كلمة مرتبطة بالمعنى، تخطر على بالك معها.',
      eye: 'العين: الكلمة مكتوبة في مكان ما حولك. دوّر عليها، وأحياناً تحتاج وقت أو طقس معيّن عشان تبان.',
    },
    combo: 'الإجابة لازم تنطبق على كل البلاطات مع بعض.',
    wings: {
      black: 'الأسود · الأضداد', yellow: 'الأصفر · التبديل', orange: 'البرتقالي · المقلوب',
      red: 'الأحمر · المخبّأ', blue: 'الأزرق · الإضافة', purple: 'البنفسجي · القافية', green: 'الأخضر · المعنى',
    },
    areas: { start: 'البداية', hub: 'الساحة', mixed: 'قاعة الألوان', hall: 'الممر اللانهائي', tower: 'برج موينقو' },
  },
  en: {
    dir: 'ltr',
    rules: {
      white: 'White: the answer is the same word.',
      black: 'Black: the answer is the opposite of the word.',
      yellow: 'Yellow: rearrange the letters into a new word.',
      orange: 'Orange: read the word backwards, last letter first.',
      red: 'Red: the answer hides inside the word. Remove letters from its ends.',
      blue: 'Blue: the answer contains the blue word plus more letters. Two blue words? Join them.',
      purple: 'Purple: the answer rhymes with the word.',
      green: 'Green: a word linked in meaning, the one that comes to mind with it.',
      eye: 'Eye: the word is written somewhere around you. Look for it; sometimes it only shows at a certain time or in certain weather.',
    },
    combo: 'The answer must satisfy every tile together.',
    wings: {
      black: 'Black · Opposites', yellow: 'Yellow · Anagrams', orange: 'Orange · Reversed',
      red: 'Red · Hidden', blue: 'Blue · Added', purple: 'Purple · Rhymes', green: 'Green · Meaning',
    },
    areas: { start: 'The Beginning', hub: 'The Plaza', mixed: 'Hall of Colours', hall: 'The Endless Hall', tower: 'Moeingo Tower' },
  },
};

const P = (clues, answer, alt = []) => ({ clues, answer, alt });
const A = (act, clues, answer) => ({ clues, answer, alt: [], act });
const E = () => ['eye', ''];
const W = (w) => ['white', w], K = (w) => ['black', w], Y = (w) => ['yellow', w], O = (w) => ['orange', w],
  R = (w) => ['red', w], B = (w) => ['blue', w], U = (w) => ['purple', w], G = (w) => ['green', w];

export const BANK = {
  en: {
    start: [P([W('HOME')], 'HOME'), P([K('CLOSE')], 'OPEN'), P([Y('ROOD')], 'DOOR'), P([O('LLAW')], 'WALL'), P([R('ROOFTOP')], 'ROOF'),
      P([B('BED'), B('ROOM')], 'BEDROOM'), P([U('TEA'), G('LOCK')], 'KEY'), P([G('WINDOW')], 'GLASS')],
    // sky
    black: [P([K('NIGHT')], 'DAY'), P([K('DUSK')], 'DAWN'), P([K('SUNSET')], 'SUNRISE'), P([K('DOWN')], 'UP'), P([K('FALL')], 'RISE'), P([K('DARK')], 'LIGHT'),
      P([K('SUN')], 'MOON')],
    // fruit
    yellow: [P([Y('CHEAP')], 'PEACH'), P([Y('LUMP')], 'PLUM'), P([Y('MILE')], 'LIME'), P([Y('REAP')], 'PEAR'), P([Y('PAGER')], 'GRAPE'), P([Y('LEMON')], 'MELON'),
      P([E()], 'DATE')],
    // animals
    orange: [P([O('TAB')], 'BAT'), P([O('TAR')], 'RAT'), P([O('TAC')], 'CAT'), P([O('WOC')], 'COW'), P([O('NOIL')], 'LION'), P([O('HSIF')], 'FISH'),
      P([E()], 'FOX')],
    // the body
    red: [P([R('LEGEND')], 'LEG'), P([R('ARMY')], 'ARM'), P([R('SHINY')], 'SHIN'), P([R('CHIPS')], 'HIP'), P([R('SHANDY')], 'HAND'), P([R('BEARD')], 'EAR'),
      P([E()], 'FACE')],
    // the sea
    blue: [P([B('SEA'), B('HORSE')], 'SEAHORSE'), P([B('SEA'), B('WEED')], 'SEAWEED'), P([B('JELLY'), B('FISH')], 'JELLYFISH'), P([B('SHIP'), B('WRECK')], 'SHIPWRECK'),
      P([B('LIGHT'), B('HOUSE')], 'LIGHTHOUSE'), P([B('STAR'), B('FISH')], 'STARFISH'), P([E()], 'WAVE')],
    // the kitchen
    purple: [P([U('MAN'), G('FRY')], 'PAN'), P([U('MOON'), G('SOUP')], 'SPOON'), P([U('FISH'), G('WASH')], 'DISH'), P([U('LIFE'), G('CUT')], 'KNIFE'),
      P([U('WORK'), G('EAT')], 'FORK'), P([U('PUP'), G('TEA')], 'CUP'), P([U('GATE'), G('DINNER')], 'PLATE')],
    // travel
    green: [P([G('PILOT')], 'PLANE'), P([G('SUITCASE')], 'LUGGAGE'), P([G('PASSPORT')], 'VISA'), P([G('CLOUDS')], 'SKY'), P([G('TERMINAL')], 'AIRPORT'),
      P([G('JOURNEY')], 'TRAVEL'), P([E()], 'FLY')],
    // colours
    mixed: [P([K('BLACK'), U('KITE')], 'WHITE'), P([O('DER'), G('BLOOD')], 'RED'), P([Y('GENRE'), G('GRASS')], 'GREEN'), P([R('BLUEBERRY'), G('SKY')], 'BLUE'),
      P([U('LINK'), G('FLAMINGO')], 'PINK'), P([U('MELLOW'), G('SUNFLOWER')], 'YELLOW'), P([O('NWORB'), G('COFFEE')], 'BROWN'), P([R('MARIGOLD'), G('MEDAL')], 'GOLD'),
      P([U('PREY'), G('CLOUD')], 'GREY'), P([Y('ONAGER'), G('FRUIT')], 'ORANGE')],
    hall: [P([K('BACKWARD')], 'FORWARD')],
    // the game itself
    tower: [P([O('DROW'), G('LETTER')], 'WORD'), P([R('AMAZED'), G('LABYRINTH')], 'MAZE'), P([U('TINT'), G('CLUE')], 'HINT'), P([O('ROLOC'), G('PAINT')], 'COLOR'),
      P([B('DOOR'), B('WAY')], 'DOORWAY'), P([K('LOSE'), G('GAME')], 'WIN'), P([W('MOEINGO')], 'MOEINGO')],
    // weather & time switches in the plaza
    sky: [A('day', [K('NIGHTTIME')], 'DAYTIME'), A('night', [U('LIGHT'), G('STARS')], 'NIGHT'), A('rain', [U('PAIN'), G('CLOUD')], 'RAIN'),
      A('snow', [Y('OWNS')], 'SNOW'), A('wind', [R('WINDOW')], 'WIND'), A('clear', [K('CLOUDY')], 'CLEAR')],
  },
  ar: {
    start: [P([W('دار')], 'دار'), P([K('مغلق')], 'مفتوح'), P([Y('تبي')], 'بيت'), P([O('فقس')], 'سقف'), P([R('السرير')], 'سرير'),
      P([B('طبخ'), G('بيت')], 'مطبخ'), P([U('صباح'), G('قفل')], 'مفتاح'), P([G('نافذة')], 'زجاج')],
    black: [P([K('ليل')], 'نهار'), P([K('غروب')], 'شروق'), P([K('مساء')], 'صباح'), P([K('ظلام')], 'نور'), P([K('شتاء')], 'صيف'), P([K('غرب')], 'شرق'),
      P([K('شمس')], 'قمر')],
    yellow: [P([Y('نبع')], 'عنب'), P([Y('حبل')], 'بلح'), P([Y('مرت')], 'تمر'), P([Y('مليون')], 'ليمون'), P([Y('زوج')], 'جوز'), P([Y('ربط')], 'رطب'),
      P([E()], 'تين')],
    orange: [P([O('طب')], 'بط'), P([O('بد')], 'دب'), P([O('طق')], 'قط'), P([O('ليف')], 'فيل'), P([O('كيد')], 'ديك'), P([O('رسن')], 'نسر'),
      P([E()], 'ثعلب')],
    red: [P([R('رأسمال')], 'رأس'), P([R('عينة')], 'عين'), P([R('شعرية')], 'شعر'), P([R('قدمي')], 'قدم'), P([R('أنفاق')], 'أنف'), P([R('ساقية')], 'ساق'),
      P([E()], 'وجه')],
    blue: [P([B('نار'), G('بحر')], 'منارة'), P([B('ركب'), G('شراع')], 'مركب'), P([B('صدف'), G('لؤلؤ')], 'صدفة'), P([B('رسا'), G('سفينة')], 'مرساة'),
      P([B('سمك'), G('زعانف')], 'سمكة'), P([B('سبح'), G('ماء')], 'مسبح'), P([E()], 'موج')],
    purple: [P([U('لحن'), G('طعام')], 'صحن'), P([U('ثوب'), G('شاي')], 'كوب'), P([U('مطرقة'), G('شوربة')], 'ملعقة'), P([U('طين'), G('قطع')], 'سكين'),
      P([U('بدر'), G('طبخ')], 'قدر'), P([U('قرن'), G('خبز')], 'فرن'), P([U('ريق'), G('قهوة')], 'إبريق')],
    green: [P([G('طيار')], 'طائرة'), P([G('جواز')], 'تأشيرة'), P([G('مدرج')], 'إقلاع'), P([G('أمتعة')], 'حقيبة'), P([G('تذكرة')], 'مقعد'),
      P([G('رحلة')], 'سفر'), P([E()], 'جناح')],
    mixed: [P([K('أسود'), G('ثلج')], 'أبيض'), P([Y('رمحا'), G('دم')], 'أحمر'), P([B('خضر'), G('عشب')], 'أخضر'), P([R('بالأزرق'), G('بحر')], 'أزرق'),
      P([O('دوسأ'), G('ليل')], 'أسود'), P([U('أصغر'), G('ليمون')], 'أصفر'), P([B('بن'), G('قهوة')], 'بني'), P([U('عربي'), G('ذهب')], 'ذهبي'),
      P([R('ورديات'), G('ورد')], 'وردي'), P([Y('يمادر'), G('رماد')], 'رمادي')],
    hall: [P([K('خلف')], 'أمام')],
    tower: [P([Y('ملكة'), G('حرف')], 'كلمة'), P([B('تاه'), G('ضياع')], 'متاهة'), P([U('تصحيح'), G('مساعدة')], 'تلميح'), P([O('نول'), G('رسم')], 'لون'),
      P([R('الأبواب'), G('مدخل')], 'أبواب'), P([K('خسارة'), G('لعبة')], 'فوز'), P([W('موينقو')], 'موينقو')],
    sky: [A('day', [U('حار'), G('شمس')], 'نهار'), A('night', [K('نهار')], 'ليل'), A('rain', [U('خطر'), G('غيم')], 'مطر'),
      A('snow', [O('جلث')], 'ثلج'), A('wind', [R('الرياح')], 'رياح'), A('clear', [K('غائم')], 'صحو')],
  },
};

// Normalise typed answers so spelling variants of the same letters match.
export function norm(s, lang) {
  s = (s || '').trim();
  if (lang === 'ar') {
    return s.replace(/[ً-ٰٟـ]/g, '').replace(/[أإآٱ]/g, 'ا').replace(/ة/g, 'ه')
      .replace(/ى/g, 'ي').replace(/ئ/g, 'ي').replace(/ؤ/g, 'و').replace(/\s+/g, '');
  }
  return s.toUpperCase().replace(/[^A-Z]/g, '');
}
