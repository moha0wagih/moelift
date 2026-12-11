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
const W = (w) => ['white', w], K = (w) => ['black', w], Y = (w) => ['yellow', w], O = (w) => ['orange', w],
  R = (w) => ['red', w], B = (w) => ['blue', w], U = (w) => ['purple', w], G = (w) => ['green', w];

export const BANK = {
  en: {
    start: [P([W('OPEN')], 'OPEN'), P([K('NO')], 'YES'), P([Y('TEA')], 'EAT', ['ATE']), P([O('TOP')], 'POT'), P([R('SPLAY')], 'PLAY'),
      P([B('SUN'), B('SET')], 'SUNSET'), P([U('BOOK'), G('KITCHEN')], 'COOK'), P([G('DOOR')], 'KEY')],
    black: [P([K('HOT')], 'COLD'), P([K('DAY')], 'NIGHT'), P([K('UP')], 'DOWN'), P([K('FAST')], 'SLOW'), P([K('LIGHT')], 'DARK'),
      P([K('ALWAYS')], 'NEVER'), P([K('WIN')], 'LOSE', ['LOSS']), P([K('FULL')], 'EMPTY')],
    yellow: [P([Y('LISTEN')], 'SILENT', ['ENLIST', 'TINSEL', 'INLETS']), P([Y('EARTH')], 'HEART', ['HATER']), P([Y('DUSTY')], 'STUDY'),
      P([Y('SAUCE')], 'CAUSE'), P([Y('STATE')], 'TASTE'), P([Y('ELBOW')], 'BELOW', ['BOWEL']), P([Y('CHEATER')], 'TEACHER', ['HECTARE']), P([Y('NIGHT')], 'THING')],
    orange: [P([O('STRESSED')], 'DESSERTS'), P([O('LIVE')], 'EVIL'), P([O('STAR')], 'RATS'), P([O('PART')], 'TRAP'), P([O('DRAWER')], 'REWARD'),
      P([O('DIAPER')], 'REPAID'), P([O('SPOOL')], 'LOOPS'), P([O('NOW')], 'WON')],
    red: [P([R('MOTHER')], 'OTHER'), P([R('KNIGHT')], 'NIGHT'), P([R('SWORD')], 'WORD'), P([R('BEARD')], 'BEAR'), P([R('HEARTH')], 'HEART', ['EARTH']),
      P([R('PLANET')], 'PLAN', ['LANE']), P([R('CARPET')], 'CAR', ['PET']), P([R('SHOWER')], 'SHOW')],
    blue: [P([B('SUN'), B('FLOWER')], 'SUNFLOWER'), P([B('RAIN'), B('BOW')], 'RAINBOW'), P([B('FOOT'), B('BALL')], 'FOOTBALL'), P([B('BUTTER'), B('FLY')], 'BUTTERFLY'),
      P([B('STAR'), B('FISH')], 'STARFISH'), P([B('KEY'), B('BOARD')], 'KEYBOARD'), P([B('MOON'), B('LIGHT')], 'MOONLIGHT'), P([B('SNOW'), B('MAN')], 'SNOWMAN')],
    purple: [P([U('CAKE'), G('WATER')], 'LAKE'), P([U('MOUSE'), G('HOME')], 'HOUSE'), P([U('BOAT'), G('WARM')], 'COAT'), P([U('STAR'), G('DRIVE')], 'CAR'),
      P([U('MOON'), G('EAT')], 'SPOON'), P([U('BEE'), G('FOREST')], 'TREE'), P([U('FISH'), G('PLATE')], 'DISH'), P([U('BEAR'), G('SIT')], 'CHAIR')],
    green: [P([G('SKY')], 'BLUE'), P([G('KING')], 'QUEEN'), P([G('BREAD')], 'BUTTER'), P([G('THUNDER')], 'LIGHTNING'), P([G('SALT')], 'PEPPER'),
      P([G('BEE')], 'HONEY'), P([G('PEN')], 'PAPER'), P([G('DESERT')], 'SAND')],
    mixed: [P([K('DAY'), U('FIGHT')], 'NIGHT'), P([Y('ACT'), G('MEOW')], 'CAT'), P([O('STOP'), G('COOKING')], 'POTS'), P([K('COLD'), B('DOG')], 'HOTDOG'),
      P([R('FRIEND'), K('START')], 'END'), P([Y('LEMON'), G('WATER')], 'MELON'), P([B('SEA'), B('SHELL')], 'SEASHELL'), P([U('RING'), G('BIRD')], 'WING'),
      P([O('SNAP'), G('COOK')], 'PANS'), P([K('SMALL'), Y('TAGIN')], 'GIANT')],
    hall: [P([K('BACKWARD')], 'FORWARD')],
    tower: [P([K('LOST'), U('ROUND')], 'FOUND'), P([R('STARTLE'), G('SKY')], 'STAR'), P([O('REWOP'), K('WEAKNESS')], 'POWER'),
      P([B('HEART'), B('BEAT')], 'HEARTBEAT'), P([Y('DIRTY ROOM')], 'DORMITORY'), P([K('BEGINNING'), G('STORY')], 'ENDING'), P([W('MOEINGO')], 'MOEINGO')],
  },
  ar: {
    start: [P([W('افتح')], 'افتح'), P([K('لا')], 'نعم'), P([Y('قلب')], 'قبل', ['بقل', 'لبق']), P([O('برد')], 'درب'), P([R('بابنا')], 'باب'),
      P([B('عمل'), G('مصنع')], 'معمل'), P([U('باب'), G('غيوم')], 'سحاب'), P([G('مفتاح')], 'قفل')],
    black: [P([K('حار')], 'بارد'), P([K('نهار')], 'ليل'), P([K('فوق')], 'تحت'), P([K('قوي')], 'ضعيف'), P([K('نور')], 'ظلام'),
      P([K('صدق')], 'كذب'), P([K('ممتلئ')], 'فارغ'), P([K('كبير')], 'صغير')],
    yellow: [P([Y('حلم')], 'لحم', ['ملح']), P([Y('بحر')], 'حرب', ['ربح']), P([Y('علم')], 'عمل', ['لمع']), P([Y('قمر')], 'رقم'),
      P([Y('بطل')], 'طلب'), P([Y('سفر')], 'فرس'), P([Y('شعر')], 'عرش'), P([Y('جرح')], 'حجر')],
    orange: [P([O('درب')], 'برد'), P([O('ركب')], 'بكر'), P([O('مال')], 'لام'), P([O('ملك')], 'كلم'), P([O('عرب')], 'برع'),
      P([O('دمع')], 'عمد'), P([O('حمل')], 'لمح'), P([O('برج')], 'جرب')],
    red: [P([R('مكتبة')], 'كتب'), P([R('سحابة')], 'سحاب'), P([R('قلمان')], 'قلم'), P([R('مدرسة')], 'درس'), P([R('الشمس')], 'شمس'),
      P([R('مطارات')], 'مطار'), P([R('الكتاب')], 'كتاب'), P([R('بيتنا')], 'بيت')],
    blue: [P([B('طار'), G('طائرة')], 'مطار'), P([B('كتب'), G('رفوف')], 'مكتبة'), P([B('درس'), G('طلاب')], 'مدرسة'), P([B('لعب'), G('كرة')], 'ملعب'),
      P([B('طبخ'), G('بيت')], 'مطبخ'), P([B('شمس'), G('شاطئ')], 'شمسية'), P([B('سبح'), G('ماء')], 'مسبح'), P([B('خبز'), G('فرن')], 'مخبز')],
    purple: [P([U('نار'), G('قارض')], 'فأر'), P([U('قمر'), G('نخلة')], 'تمر'), P([U('بيت'), G('زيتون')], 'زيت'), P([U('ورد'), G('شتاء')], 'برد'),
      P([U('سيف'), G('حر')], 'صيف'), P([U('حمل'), G('صحراء')], 'جمل'), P([U('طين'), G('خبز')], 'طحين'), P([U('سمك'), G('تاج')], 'ملك')],
    green: [P([G('ملك')], 'ملكة'), P([G('نحل')], 'عسل'), P([G('قلم')], 'ورقة'), P([G('ملح')], 'فلفل'), P([G('رعد')], 'برق'),
      P([G('صحراء')], 'رمل'), P([G('شاي')], 'سكر'), P([G('قهوة')], 'فنجان')],
    mixed: [P([K('نهار'), U('خيل')], 'ليل'), P([Y('رقم'), G('سماء')], 'قمر'), P([O('ربح'), G('قلم')], 'حبر'), P([K('بارد'), U('دار')], 'حار'),
      P([R('سمكة'), G('كعبة')], 'مكة'), P([Y('فرس'), K('حضر')], 'سفر'), P([B('علم'), G('مدرسة')], 'معلم'), P([U('حمام'), K('حرب')], 'سلام'),
      P([O('رحب'), G('موج')], 'بحر'), P([K('صغير'), Y('ربكي')], 'كبير')],
    hall: [P([K('خلف')], 'أمام')],
    tower: [P([K('ظلام'), U('زور')], 'نور'), P([R('الطيران'), G('جناح')], 'طير'), P([O('حلم'), G('بحر')], 'ملح'),
      P([B('ملك'), G('السعودية')], 'مملكة'), P([Y('رسم'), G('ليل')], 'سمر'), P([K('بداية'), G('حكاية')], 'نهاية'), P([W('موينقو')], 'موينقو')],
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
