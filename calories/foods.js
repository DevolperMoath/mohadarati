// Common foods: Arabic name, English name, then kcal, protein, carbs, fat per 100 g (rounded, USDA-style averages),
// then the usual portion: Arabic, English, grams.
const RAW = `
رز أبيض مطبوخ|White rice, cooked|130|2.7|28|0.3|كوب|cup|158
رز بسمتي مطبوخ|Basmati rice, cooked|121|3.5|25|0.4|كوب|cup|160
رز بني مطبوخ|Brown rice, cooked|123|2.7|26|1|كوب|cup|195
مكرونة مطبوخة|Pasta, cooked|158|5.8|31|0.9|كوب|cup|140
شوفان جاف|Oats, dry|379|13|68|6.5|نص كوب|half cup|40
برغل مطبوخ|Bulgur, cooked|83|3.1|19|0.2|كوب|cup|182
كينوا مطبوخة|Quinoa, cooked|120|4.4|21|1.9|كوب|cup|185
خبز عربي أبيض|Pita bread, white|275|9.1|56|1.2|رغيف وسط|medium loaf|60
خبز بر|Whole wheat bread|252|12|43|3.5|شريحة|slice|32
توست أبيض|White toast bread|266|8.9|49|3.3|شريحة|slice|27
صامولي|Bread roll (samoli)|279|9|52|3.5|حبة|roll|80
كورن فليكس|Corn flakes|357|7.5|84|0.4|كوب|cup|28
بطاطس مسلوقة|Potato, boiled|87|1.9|20|0.1|حبة وسط|medium|150
بطاطس مقلية|French fries|312|3.4|41|15|حصة وسط|medium serving|117
بطاطا حلوة مشوية|Sweet potato, baked|90|2|21|0.2|حبة وسط|medium|114
شيبس بطاطس|Potato chips|536|7|53|35|كيس صغير|small bag|28
ذرة مسلوقة|Sweet corn, boiled|96|3.4|21|1.5|كوز|ear|100
فشار بدون زبدة|Popcorn, air-popped|387|13|78|4.5|كوب|cup|8
صدر دجاج مشوي|Chicken breast, grilled|165|31|0|3.6|صدر|breast|140
فخذ دجاج بدون جلد|Chicken thigh, skinless|209|26|0|11|فخذ|thigh|80
دجاج مشوي بالجلد|Roast chicken with skin|239|27|0|14|ربع دجاجة|quarter chicken|180
لحم بقري مشوي|Beef steak, grilled|250|27|0|15|قطعة|piece|120
لحم مفروم مطبوخ|Ground beef, cooked|254|26|0|17|حصة|serving|100
لحم غنم مطبوخ|Lamb, cooked|294|25|0|21|حصة|serving|100
تونة بالماء مصفاة|Tuna in water, drained|116|26|0|0.8|علبة صغيرة|small can|100
تونة بالزيت مصفاة|Tuna in oil, drained|198|29|0|8|علبة صغيرة|small can|100
سلمون مشوي|Salmon, baked|206|22|0|12|قطعة|fillet|120
سمك أبيض مشوي|White fish, baked|105|23|0|0.9|قطعة|fillet|120
روبيان مطبوخ|Shrimp, cooked|99|24|0.2|0.3|حصة|serving|85
بيض مسلوق|Egg, boiled|155|13|1.1|11|بيضة|egg|50
بيض مقلي|Egg, fried|196|14|0.8|15|بيضة|egg|46
بياض بيض|Egg white|52|11|0.7|0.2|بياض بيضة|white|33
حليب كامل الدسم|Whole milk|61|3.2|4.8|3.3|كوب|cup|244
حليب قليل الدسم|Low-fat milk|46|3.4|4.9|1.5|كوب|cup|244
حليب خالي الدسم|Skim milk|34|3.4|5|0.1|كوب|cup|245
لبن|Laban (buttermilk)|60|3.2|4.7|3.2|كوب|cup|240
زبادي كامل الدسم|Yogurt, whole milk|61|3.5|4.7|3.3|علبة|tub|170
زبادي يوناني قليل الدسم|Greek yogurt, low-fat|73|10|3.9|1.9|علبة|tub|170
لبنة|Labneh|160|7|5|13|ملعقة أكل|tablespoon|20
جبن شيدر|Cheddar cheese|403|25|1.3|33|شريحة|slice|28
جبن موزاريلا|Mozzarella cheese|280|28|3.1|17|حصة|serving|28
جبن فيتا|Feta cheese|264|14|4.1|21|حصة|serving|28
جبن كريمي سائل|Cream cheese spread|295|7|5|28|ملعقة أكل|tablespoon|15
زبدة|Butter|717|0.9|0.1|81|ملعقة شاي|teaspoon|5
زيت زيتون|Olive oil|884|0|0|100|ملعقة أكل|tablespoon|14
زيت نباتي|Vegetable oil|884|0|0|100|ملعقة أكل|tablespoon|14
سمن|Ghee|876|0.3|0|99|ملعقة أكل|tablespoon|13
مايونيز|Mayonnaise|680|1|0.6|75|ملعقة أكل|tablespoon|14
كاتشب|Ketchup|101|1|27|0.1|ملعقة أكل|tablespoon|17
طحينة|Tahini|595|17|21|54|ملعقة أكل|tablespoon|15
حمص بالطحينة|Hummus|177|8|15|10|ملعقتين أكل|2 tablespoons|30
فول مدمس|Foul medames|110|7.6|17|1.5|صحن صغير|small bowl|170
فلافل|Falafel|333|13|32|18|حبة|piece|17
عدس مطبوخ|Lentils, cooked|116|9|20|0.4|كوب|cup|198
حمص مسلوق|Chickpeas, boiled|164|8.9|27|2.6|كوب|cup|164
فاصوليا مطبوخة|Beans, cooked|127|8.7|23|0.5|كوب|cup|177
لوز|Almonds|579|21|22|50|حفنة|handful|28
كاجو|Cashews|553|18|30|44|حفنة|handful|28
فستق|Pistachios|560|20|27|45|حفنة|handful|28
جوز عين الجمل|Walnuts|654|15|14|65|حفنة|handful|28
فول سوداني|Peanuts|567|26|16|49|حفنة|handful|28
زبدة فول سوداني|Peanut butter|588|25|20|50|ملعقة أكل|tablespoon|16
تمر|Dates|282|2.5|75|0.4|حبة|date|8
موز|Banana|89|1.1|23|0.3|حبة وسط|medium|118
تفاح|Apple|52|0.3|14|0.2|حبة وسط|medium|182
برتقال|Orange|47|0.9|12|0.1|حبة وسط|medium|131
يوسفي|Mandarin|53|0.8|13|0.3|حبة|piece|88
عنب|Grapes|69|0.7|18|0.2|كوب|cup|151
فراولة|Strawberries|32|0.7|7.7|0.3|كوب|cup|152
توت أزرق|Blueberries|57|0.7|14|0.3|كوب|cup|148
مانجو|Mango|60|0.8|15|0.4|كوب|cup|165
بطيخ حبحب|Watermelon|30|0.6|7.6|0.2|كوب|cup|152
شمام|Cantaloupe|34|0.8|8.2|0.2|كوب|cup|160
أناناس|Pineapple|50|0.5|13|0.1|كوب|cup|165
كيوي|Kiwi|61|1.1|15|0.5|حبة|piece|69
رمان|Pomegranate|83|1.7|19|1.2|نص كوب|half cup|87
خوخ|Peach|39|0.9|9.5|0.3|حبة|piece|150
تين طازج|Figs, fresh|74|0.8|19|0.3|حبة|piece|50
أفوكادو|Avocado|160|2|8.5|15|نص حبة|half|100
زيتون|Olives|145|1|3.8|15|حبة|olive|4
خيار|Cucumber|15|0.7|3.6|0.1|حبة|piece|100
طماطم|Tomato|18|0.9|3.9|0.2|حبة وسط|medium|123
خس|Lettuce|15|1.4|2.9|0.2|كوب|cup|36
جزر|Carrot|41|0.9|9.6|0.2|حبة|piece|61
بروكلي مطبوخ|Broccoli, cooked|35|2.4|7.2|0.4|كوب|cup|156
كوسة مطبوخة|Zucchini, cooked|15|1.1|2.7|0.4|كوب|cup|180
باذنجان مطبوخ|Eggplant, cooked|35|0.8|8.7|0.2|كوب|cup|99
فطر|Mushrooms|22|3.1|3.3|0.3|كوب|cup|70
بصل|Onion|40|1.1|9.3|0.1|حبة وسط|medium|110
سكر|Sugar|387|0|100|0|ملعقة شاي|teaspoon|4
عسل|Honey|304|0.3|82|0|ملعقة أكل|tablespoon|21
مربى|Jam|278|0.4|69|0.1|ملعقة أكل|tablespoon|20
شوكولاتة بالحليب|Milk chocolate|535|7.7|59|30|قطعة|bar|40
شوكولاتة داكنة|Dark chocolate|598|7.8|46|43|مربعين|2 squares|20
آيسكريم فانيلا|Vanilla ice cream|207|3.5|24|11|كورة|scoop|66
كيك شوكولاتة|Chocolate cake|371|5|53|16|قطعة|slice|95
دونات|Doughnut|421|5|51|22|حبة|piece|60
كرواسون|Croissant|406|8.2|46|21|حبة|piece|57
كوكيز|Chocolate chip cookies|488|5.1|64|24|حبة|cookie|16
بيتزا جبن|Cheese pizza|266|11|33|10|شريحة|slice|107
برجر لحم|Hamburger|254|13|30|9.8|حبة|burger|110
برجر جبن|Cheeseburger|263|13|28|12|حبة|burger|119
ناقتس دجاج|Chicken nuggets|296|15|15|20|حبة|piece|16
كولا|Cola|42|0|10.6|0|علبة|can|330
كولا دايت|Diet cola|0|0|0|0|علبة|can|330
عصير برتقال|Orange juice|45|0.7|10|0.2|كوب|cup|248
عصير تفاح|Apple juice|46|0.1|11|0.1|كوب|cup|248
قهوة سوداء|Black coffee|1|0.1|0|0|كوب|cup|240
قهوة عربية بدون سكر|Arabic coffee, unsweetened|2|0.1|0.3|0|فنجال|small cup|60
لاتيه حليب كامل|Latte, whole milk|56|2.9|4.5|3|كوب|cup|350
شاي بدون سكر|Tea, unsweetened|1|0|0.3|0|كوب|cup|240
رز بسمتي ني|Basmati rice, raw|360|7.5|79|0.7|كوب|cup|185
مكرونة جافة|Pasta, dry|371|13|75|1.5|حصة|serving|75
طحين أبيض|White flour|364|10|76|1|كوب|cup|125
عدس جاف|Lentils, dry|352|25|63|1.1|كوب|cup|192
صدر دجاج ني|Chicken breast, raw|120|22.5|0|2.6|صدر|breast|175
دجاج كامل بالجلد ني|Whole chicken with skin, raw|215|18.6|0|15|حصة|serving|200
لحم غنم ني|Lamb, raw|282|16.6|0|23|حصة|serving|150
لحم بقري مفروم ني|Ground beef, raw|254|17|0|20|حصة|serving|125
بطاطس نية|Potato, raw|77|2|17|0.1|حبة وسط|medium|170
معجون طماطم|Tomato paste|82|4.3|19|0.5|ملعقة أكل|tablespoon|16
كريمة طبخ|Cooking cream|191|3|3.7|19|ملعقة أكل|tablespoon|15
فلفل رومي|Bell pepper|20|0.9|4.6|0.2|حبة|piece|120
ثوم|Garlic|149|6.4|33|0.5|فص|clove|3
زبيب|Raisins|299|3.1|79|0.5|ملعقة أكل|tablespoon|9
واي بروتين|Whey protein powder|400|80|8|6|سكوب|scoop|30
`;
export const FOODS = RAW.trim().split('\n').map((line) => {
  const [ar, en, k, p, c, f, par, pen, g] = line.split('|');
  return { ar, en, per: { k: +k, p: +p, c: +c, f: +f }, portion: { ar: par, en: pen, g: +g } };
});
// MET values from the Compendium of Physical Activities, rounded.
export const MOVES = [
  ['مشي', 'Walking', 3.5], ['مشي سريع', 'Brisk walking', 4.8], ['جري خفيف', 'Jogging', 7], ['جري', 'Running', 9.8],
  ['حديد', 'Weight training', 5], ['دراجة', 'Cycling', 7.5], ['سباحة', 'Swimming', 6], ['كورة قدم', 'Football', 7],
  ['كورة سلة', 'Basketball', 6.5], ['بادل', 'Padel', 6], ['تمارين عالية الشدة', 'HIIT', 8], ['درج', 'Stair climbing', 8],
  ['نط الحبل', 'Jump rope', 11], ['يوغا', 'Yoga', 2.5],
].map(([ar, en, met]) => ({ ar, en, met }));

export const plain = (s) => (s || '').toLowerCase().replace(/[\u064B-\u0652\u0640]/g, '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي');
export function match(list, text) {
  const words = plain(text).split(/\s+/).filter(Boolean);
  const scored = [];
  for (const x of list) {
    const ar = plain(x.ar), en = plain(x.en), all = `${ar} ${en}`;
    if (words.every((w) => all.includes(w))) scored.push([ar.startsWith(words[0]) || en.startsWith(words[0]) ? 0 : 1, x]);
  }
  return scored.sort((a, b) => a[0] - b[0]).map((s) => s[1]);
}
