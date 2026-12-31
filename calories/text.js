const T = {
  title: ['سعراتي', 'My calories'], back: ['رجوع لمساحتي', 'Back to moath space'], settings: ['هدفي', 'My goal'], other: ['English', 'عربي'],
  today: ['اليوم', 'Today'], yesterday: ['أمس', 'Yesterday'], tomorrow: ['بكرة', 'Tomorrow'], prev: ['اليوم اللي قبل', 'Previous day'], next: ['اليوم اللي بعد', 'Next day'],
  left: ['سعرة باقية', 'kcal left'], over: ['سعرة فوق الهدف', 'kcal over goal'], goal: ['الهدف', 'Goal'], eaten: ['أكلت', 'Eaten'], burned: ['حرقت', 'Burned'],
  p: ['بروتين', 'Protein'], c: ['كارب', 'Carbs'], f: ['دهون', 'Fat'], g: ['جم', 'g'], kcal: ['سعرة', 'kcal'], min: ['دقيقة', 'min'], kg: ['كجم', 'kg'], cm: ['سم', 'cm'],
  b: ['الفطور', 'Breakfast'], l: ['الغداء', 'Lunch'], d: ['العشاء', 'Dinner'], s: ['سناك', 'Snacks'], ex: ['التمارين', 'Exercise'],
  add: ['أضف', 'Add'], addTo: ['أضف إلى {x}', 'Add to {x}'], addFood: ['أضف أكل', 'Add food'], addEx: ['أضف تمرين', 'Add exercise'], progress: ['التقدم', 'Progress'],
  search: ['ابحث عن أكل', 'Search foods'], scan: ['امسح الباركود', 'Scan barcode'], photo: ['صوّر الأكل', 'Photo of food'], manual: ['أدخل السعرات بنفسي', 'Enter calories myself'],
  meals: ['وجباتي', 'My meals'], newMeal: ['وجبة جديدة', 'New meal'], editMeal: ['عدّل الوجبة', 'Edit meal'], keepMeal: ['احفظها في وجباتي', 'Save to my meals'], edit: ['عدّل', 'Edit'],
  mealHow: ['احفظ الوجبة اللي تكررها، وبعدها تنضاف بضغطة وحدة.', 'Save a meal you repeat, then add it with one tap.'], mealName: ['اسم الوجبة', 'Meal name'], mealFind: ['ابحث وأضف للوجبة', 'Search to add to this meal'], mealEmpty: ['أضف أكلة وحدة على الأقل.', 'Add at least one food.'], mealAdded: ['انضافت {x} إلى {m}.', '{x} added to {m}.'], quick: ['إضافة سريعة إلى {m}', 'Quick add to {m}'],
  recent: ['أكلته قريب', 'Recent'], common: ['أكلات شائعة', 'Common foods'], per100: ['{k} سعرة لكل 100 جم', '{k} kcal per 100 g'],
  perLabel: ['القيم لكل 100 جم', 'Values per 100 g'],
  guess: ['قدّر سعرات «{x}» بالذكاء', 'Estimate “{x}” with AI'], none: ['ما لقيته في القائمة.', 'Not in the list.'],
  amount: ['الكمية بالجرام', 'Amount in grams'], portions: ['عدد الحصص', 'Portions'], meal: ['الوجبة', 'Meal'], save: ['احفظ', 'Save'], close: ['إغلاق', 'Close'], goBack: ['رجوع', 'Back'], del: ['احذف', 'Delete'],
  name: ['الاسم', 'Name'], calories: ['السعرات', 'Calories'], optional: ['اختياري', 'optional'],
  camera: ['وجّه الكاميرا على الباركود', 'Point the camera at the barcode'], noCamera: ['ما قدرت أفتح الكاميرا. اسمح لها من إعدادات المتصفح، أو اكتب الرقم.', 'The camera could not open. Allow it in your browser settings, or type the number.'],
  code: ['رقم الباركود', 'Barcode number'], find: ['ابحث', 'Find'], finding: ['أدور المنتج…', 'Looking up the product…'],
  missing: ['المنتج مو موجود في القاعدة', 'This product is not in the database'], missingHow: ['صوّر جدول القيم الغذائية اللي على العلبة، وأقرأه وأحفظه لك مع الباركود. المرة الجاية يطلع على طول.', 'Take a photo of the nutrition label. I will read it and save it with this barcode, so next time it shows up right away.'],
  label: ['صوّر جدول القيم', 'Photo of the label'], reading: ['أقرأ الصورة…', 'Reading the photo…'], thinking: ['أحسب السعرات…', 'Estimating calories…'], wait: ['ممكن تاخذ نص دقيقة.', 'This can take half a minute.'],
  review: ['راجع قبل الحفظ', 'Check before saving'], reviewHow: ['هذا تقدير، والزيت والصوص ما يبانون في الصورة. عدّل الجرامات إذا تعرفها.', 'This is an estimate, and oil and sauces are hard to see. Adjust the grams if you know them.'],
  estimate: ['هذا تقدير. عدّل الجرامات إذا تعرفها.', 'This is an estimate. Adjust the grams if you know them.'],
  nothing: ['ما لقيت أكل في الصورة. جرّب صورة أقرب وأوضح.', 'No food found in the photo. Try a closer, clearer one.'], noLabel: ['ما قدرت أقرأ الجدول. صوّره من قريب وبإضاءة زينة.', 'The label could not be read. Take it closer, in good light.'], noGuess: ['ما قدرت أقدّرها. اكتب الأكلة والكمية بشكل أوضح.', 'That could not be estimated. Describe the food and amount more clearly.'],
  total: ['المجموع', 'Total'], retry: ['صورة ثانية', 'Another photo'],
  minutes: ['المدة بالدقايق', 'Minutes'], exName: ['التمرين', 'Exercise'], exKcal: ['السعرات المحروقة', 'Calories burned'], exHow: ['محسوبة من وزنك، وتقدر تعدلها.', 'Based on your weight. You can change it.'],
  weight: ['الوزن', 'Weight'], todayW: ['وزن اليوم', "Today's weight"], noW: ['سجّل وزنك أول مرة عشان يبدأ الرسم.', 'Log your weight to start the chart.'], change: ['{x} كجم خلال هذي الفترة', '{x} kg over this period'],
  d30: ['30 يوم', '30 days'], d90: ['90 يوم', '90 days'], all: ['الكل', 'All'], week: ['آخر 7 أيام', 'Last 7 days'], avg: ['المتوسط {k} سعرة في الأيام المسجلة', 'Average {k} kcal on logged days'], noWeek: ['ما سجلت أكل هذا الأسبوع.', 'No food logged this week.'], wList: ['كل القياسات', 'All entries'],
  hello: ['نحسب هدفك اليومي', "Let's set your daily goal"], sex: ['الجنس', 'Sex'], male: ['ذكر', 'Male'], female: ['أنثى', 'Female'], age: ['العمر', 'Age'], height: ['الطول (سم)', 'Height (cm)'], weightKg: ['الوزن (كجم)', 'Weight (kg)'],
  act: ['حركتك العادية بدون التمارين', 'Usual activity, not counting exercise'], a1: ['أغلب وقتي جالس', 'Mostly sitting'], a2: ['أمشي وأتحرك شوي', 'Some walking'], a3: ['واقف أو أتحرك أغلب اليوم', 'On my feet most of the day'],
  aim: ['هدفك', 'Your aim'], lose2: ['أنزل نص كيلو بالأسبوع', 'Lose 0.5 kg a week'], lose1: ['أنزل ربع كيلو بالأسبوع', 'Lose 0.25 kg a week'], keep: ['أثبت على وزني', 'Keep my weight'], gain: ['أزيد ربع كيلو بالأسبوع', 'Gain 0.25 kg a week'],
  suggested: ['المقترح {k} سعرة', 'Suggested: {k} kcal'], useIt: ['استخدمه', 'Use it'], own: ['هدف السعرات اليومي', 'Daily calorie goal'], how: ['محسوب بمعادلة Mifflin-St Jeor، وهو تقدير. إذا وزنك ما تحرك مثل المتوقع بعد أسبوعين أو ثلاثة، عدّل الرقم.', 'Uses the Mifflin-St Jeor equation, which is an estimate. If your weight has not moved as expected after two or three weeks, adjust it.'],
  floor: ['أقل هدف ينحفظ هنا {k} سعرة.', 'The lowest goal you can save here is {k} kcal.'], thin: ['وزنك أقل من الطبيعي لطولك، فما أقدر أحط هدف تنزيل.', 'Your weight is below the usual range for your height, so a weight-loss goal is not available.'], fill: ['تأكد من الأرقام اللي كتبتها.', 'Check the numbers you entered.'], adult: ['الحساب هذا للي عمرهم 18 وفوق.', 'This calculation is for ages 18 and over.'],
  signin: ['ادخل بحساب محاضراتي', 'Sign in with your lectures account'], mail: ['الإيميل', 'Email'], pw: ['كلمة السر', 'Password'], enter: ['دخول', 'Sign in'],
  undo: ['تراجع', 'Undo'], removed: ['انحذف {x}.', '{x} deleted.'], saved: ['انحفظ.', 'Saved.'], loading: ['أحمّل بياناتك…', 'Loading your data…'], again: ['جرّب مرة ثانية', 'Try again'],
  e_offline: ['ما فيه اتصال. جرّب مرة ثانية.', 'You are offline. Try again.'], e_wrong: ['الإيميل أو كلمة السر غلط.', 'Wrong email or password.'], e_busy: ['محاولات كثيرة. انتظر شوي وجرّب.', 'Too many requests. Wait a moment and try again.'], e_ai: ['الذكاء ما رد الحين. جرّب بعد شوي، أو أدخلها بنفسك.', 'The AI did not respond. Try again shortly, or enter it yourself.'], e_food: ['قاعدة المنتجات ما ردت. جرّب بعد شوي.', 'The product database did not respond. Try again shortly.'], e_server: ['صار خطأ. جرّب مرة ثانية.', 'Something went wrong. Try again.'],
};
export let lang = 'ar';
try { if (localStorage.getItem('cal-lang') === 'en') lang = 'en'; } catch { /* private mode */ }
export function setLang(l) {
  lang = l;
  try { localStorage.setItem('cal-lang', l); } catch { /* private mode */ }
}
export const t = (key, vars = {}) => (T[key] ? T[key][lang === 'ar' ? 0 : 1] : key).replace(/\{(\w+)\}/g, (_, k) => vars[k]);
export const why = (e) => t(T[`e_${e.message}`] ? `e_${e.message}` : 'e_server');
