/**
 * Kısa beslenme dersleri. Günlük sınır ve ihtiyaç sayıları kaynak alanındaki resmi sayfalarla
 * 2026-12'de karşılaştırıldı (WHO, EFSA, NIH ODS). Kaynağı olmayan dersler genel bilgidir.
 * Kimlikler kalıcıdır: tamamlanan dersler profilde bu kimliklerle saklanır.
 */
export type LessonText = { tr: string; en: string };

export interface Lesson {
  id: string;
  art: string;
  title: LessonText;
  cards: { title: LessonText; text: LessonText }[];
  quiz: { q: LessonText; options: LessonText[]; answer: number; why: LessonText };
  source?: keyof typeof LESSON_SOURCES;
}

export const LESSON_SOURCES = {
  who: { name: { tr: "Dünya Sağlık Örgütü, sağlıklı beslenme", en: "World Health Organization, healthy diet" }, url: "https://www.who.int/news-room/fact-sheets/detail/healthy-diet" },
  efsaWater: { name: { tr: "Avrupa Gıda Güvenliği Otoritesi, su ve lif", en: "European Food Safety Authority, water and fibre" }, url: "https://www.efsa.europa.eu/en/press/news/nda100326" },
  efsaProtein: { name: { tr: "Avrupa Gıda Güvenliği Otoritesi, protein", en: "European Food Safety Authority, protein" }, url: "https://www.efsa.europa.eu/en/press/news/120209" },
  nihIron: { name: { tr: "ABD Ulusal Sağlık Enstitüleri, demir", en: "US National Institutes of Health, iron" }, url: "https://ods.od.nih.gov/factsheets/Iron-HealthProfessional/" },
} as const;

export const LESSONS: Lesson[] = [
  {
    id: "denge",
    art: "tarti",
    title: { tr: "Kalori dengesi", en: "Energy balance" },
    cards: [
      {
        title: { tr: "Kalori bir enerji ölçüsüdür", en: "A calorie measures energy" },
        text: {
          tr: "Vücudun nefes alırken, yürürken, uyurken bile enerji harcar. Uzun süre harcadığından az yersen kilo verir, çok yersen kilo alırsın.",
          en: "Your body uses energy even while you breathe, walk and sleep. Eat less than you use for a long time and you lose weight. Eat more and you gain.",
        },
      },
      {
        title: { tr: "Tek gün belirleyici değil", en: "One day does not decide" },
        text: {
          tr: "Bir akşam fazla yemek emeğini silmez. Vücut haftaların toplamına bakar, bu yüzden haftalık ortalama tek günden daha anlamlıdır.",
          en: "One big dinner does not erase your work. What counts is the sum over weeks, so your weekly average says more than any single day.",
        },
      },
      {
        title: { tr: "Küçük açık daha kolay sürer", en: "A small gap is easier to keep" },
        text: {
          tr: "Çok düşük kalori açlığı ve yorgunluğu artırır. Sürdürebildiğin ılımlı bir hedef, iki haftada bırakılan sert bir diyetten daha çok işe yarar.",
          en: "Very low calories bring more hunger and tiredness. A moderate target you can keep beats a strict diet you quit in two weeks.",
        },
      },
    ],
    quiz: {
      q: { tr: "Dün hedefini 400 kcal aştın. En iyi adım hangisi?", en: "You went 400 kcal over yesterday. What is the best next step?" },
      options: [
        { tr: "Bugün hiç yemem", en: "Eat nothing today" },
        { tr: "Normal planıma dönerim", en: "Go back to my normal plan" },
        { tr: "Bu haftayı bırakırım", en: "Give up on this week" },
      ],
      answer: 1,
      why: { tr: "Bir haftaya yayıldığında 400 kcal günde 60 kcal bile etmez. Aç kalmak çoğu zaman yeni bir aşırı yeme getirir.", en: "Spread over a week, 400 kcal is under 60 kcal a day. Starving yourself often leads to overeating again." },
    },
  },
  {
    id: "tabak",
    art: "tabak",
    title: { tr: "Tabağını göz kararı kur", en: "Build your plate by eye" },
    cards: [
      {
        title: { tr: "Yarısı sebze", en: "Half vegetables" },
        text: {
          tr: "Tabağın yarısını sebze ve salatayla doldur. Az kaloriyle çok yer kaplarlar ve doyurmaya yardım ederler.",
          en: "Fill half the plate with vegetables and salad. They take up a lot of room for few calories and help you feel full.",
        },
      },
      {
        title: { tr: "Çeyrek protein, çeyrek tahıl", en: "A quarter protein, a quarter grains" },
        text: {
          tr: "Kalan yarıyı ikiye böl: bir yanda et, tavuk, balık, yumurta ya da baklagil. Diğer yanda bulgur, tam tahıllı ekmek, pilav ya da makarna.",
          en: "Split the other half in two. On one side meat, chicken, fish, eggs or pulses. On the other bulgur, wholegrain bread, rice or pasta.",
        },
      },
      {
        title: { tr: "Günde en az 400 gram", en: "At least 400 grams a day" },
        text: {
          tr: "Dünya Sağlık Örgütü günde en az 400 gram meyve ve sebze önerir. Bu yaklaşık beş porsiyondur, patates bu hesaba girmez.",
          en: "The World Health Organization advises at least 400 grams of fruit and vegetables a day. That is about five portions, and potatoes do not count.",
        },
      },
    ],
    quiz: {
      q: { tr: "Kuru fasulye tabağın hangi bölümüne girer?", en: "Which part of the plate do white beans belong to?" },
      options: [
        { tr: "Protein bölümü", en: "The protein part" },
        { tr: "Yağ bölümü", en: "The fat part" },
        { tr: "Tabağa girmez", en: "None of them" },
      ],
      answer: 0,
      why: { tr: "Baklagiller bitkisel protein kaynağıdır, üstelik liften de zengindir.", en: "Pulses are a plant source of protein, and they are rich in fibre too." },
    },
    source: "who",
  },
  {
    id: "protein",
    art: "yumurta",
    title: { tr: "Protein ne işe yarar?", en: "What does protein do?" },
    cards: [
      {
        title: { tr: "Vücudun yapı malzemesi", en: "Your body's building material" },
        text: {
          tr: "Kas, cilt, saç ve bağışıklık hücreleri proteinden yapılır. Tok tutmaya da yardım eder.",
          en: "Muscle, skin, hair and immune cells are made from protein. It also helps you stay full.",
        },
      },
      {
        title: { tr: "Ne kadar gerekir?", en: "How much do you need?" },
        text: {
          tr: "Sağlıklı yetişkinler için temel ihtiyaç kilo başına günde 0,83 gramdır. 70 kilo biri için bu yaklaşık 58 gram eder. Düzenli ağırlık çalışanların ihtiyacı daha yüksektir.",
          en: "The basic need for healthy adults is 0.83 grams per kilo a day. For someone at 70 kilos that is about 58 grams. People who lift weights regularly need more.",
        },
      },
      {
        title: { tr: "Öğünlere yay", en: "Spread it across meals" },
        text: {
          tr: "Bütün proteini akşama bırakmak yerine her öğüne bir kaynak koy: kahvaltıda yumurta ya da peynir, öğlen baklagil, akşam balık ya da tavuk gibi.",
          en: "Instead of leaving it all for dinner, put one source in every meal: eggs or cheese at breakfast, pulses at lunch, fish or chicken at dinner.",
        },
      },
    ],
    quiz: {
      q: { tr: "60 kilo bir yetişkinin temel protein ihtiyacı yaklaşık ne kadardır?", en: "What is the basic daily protein need of a 60 kilo adult?" },
      options: [
        { tr: "20 gram", en: "20 grams" },
        { tr: "50 gram", en: "50 grams" },
        { tr: "150 gram", en: "150 grams" },
      ],
      answer: 1,
      why: { tr: "60 × 0,83 yaklaşık 50 gram eder.", en: "60 × 0.83 is about 50 grams." },
    },
    source: "efsaProtein",
  },
  {
    id: "lif",
    art: "ekmek",
    title: { tr: "Lifin gücü", en: "The power of fibre" },
    cards: [
      {
        title: { tr: "Sindirilmeyen ama işe yarayan", en: "Not digested, still useful" },
        text: {
          tr: "Lif bitkilerin sindirilmeyen kısmıdır. Bağırsak düzenine yardım eder ve tokluğu uzatır.",
          en: "Fibre is the part of plants we do not digest. It helps keep your gut regular and makes you feel full for longer.",
        },
      },
      {
        title: { tr: "Hedef günde en az 25 gram", en: "Aim for at least 25 grams a day" },
        text: {
          tr: "Tam tahıl, baklagil, sebze, meyve, fındık ve ceviz en iyi kaynaklardır. Beyaz ekmek yerine tam buğday seçmek kolay bir başlangıçtır.",
          en: "Whole grains, pulses, vegetables, fruit and nuts are the best sources. Choosing wholewheat instead of white bread is an easy start.",
        },
      },
      {
        title: { tr: "Yavaş artır, su iç", en: "Go slowly and drink water" },
        text: {
          tr: "Lifi birden artırmak şişkinlik yapabilir. Birkaç haftaya yay ve yanında yeterince su iç.",
          en: "A sudden jump in fibre can cause bloating. Spread the change over a few weeks and drink enough water with it.",
        },
      },
    ],
    quiz: {
      q: { tr: "Hangisinde lif yoktur?", en: "Which of these has no fibre?" },
      options: [
        { tr: "Mercimek", en: "Lentils" },
        { tr: "Elma", en: "Apple" },
        { tr: "Tavuk göğsü", en: "Chicken breast" },
      ],
      answer: 2,
      why: { tr: "Lif yalnız bitkisel yiyeceklerde bulunur. Et, yumurta ve sütte yoktur.", en: "Fibre is found only in plant foods. Meat, eggs and milk have none." },
    },
    source: "who",
  },
  {
    id: "seker",
    art: "seker",
    title: { tr: "Gizli şekerler", en: "Hidden sugars" },
    cards: [
      {
        title: { tr: "Sınır günde 50 gram", en: "The limit is 50 grams a day" },
        text: {
          tr: "Dünya Sağlık Örgütü serbest şekerin günlük enerjinin yüzde 10'unu geçmemesini önerir. 2000 kcal için bu 50 gramdır. Yarısına inmek daha da iyidir.",
          en: "The World Health Organization advises keeping free sugars under 10 percent of daily energy. At 2000 kcal that is 50 grams. Going down to half of that is even better.",
        },
      },
      {
        title: { tr: "Meyve ile meyve suyu aynı değil", en: "Fruit and juice are not the same" },
        text: {
          tr: "Bütün meyvedeki şeker bu sınıra girmez. Bal, şurup ve meyve suyundaki şeker ise serbest şeker sayılır.",
          en: "The sugar in whole fruit is not part of this limit. The sugar in honey, syrup and fruit juice does count as free sugar.",
        },
      },
      {
        title: { tr: "İçecekler en kolay tasarruf", en: "Drinks are the easiest saving" },
        text: {
          tr: "Bir kutu kolada yaklaşık 35 gram şeker vardır. Çaya atılan her küp şeker de birikir. Önce içeceklerden azaltmak çoğu kişiye en kolay gelir.",
          en: "A can of cola has about 35 grams of sugar. Every sugar cube in your tea adds up too. For most people, cutting back on drinks first is the easiest.",
        },
      },
    ],
    quiz: {
      q: { tr: "Hangisindeki şeker serbest şeker sayılır?", en: "Which of these contains free sugar?" },
      options: [
        { tr: "Bütün portakal", en: "A whole orange" },
        { tr: "Portakal suyu", en: "Orange juice" },
        { tr: "Sade yoğurt", en: "Plain yoghurt" },
      ],
      answer: 1,
      why: { tr: "Sıkılmış taze portakal suyu bile serbest şeker sayılır. Bütün meyvede şeker lifin içinde durur ve daha yavaş yenir.", en: "Even freshly squeezed juice counts as free sugar. In whole fruit the sugar comes with fibre and you eat it more slowly." },
    },
    source: "who",
  },
  {
    id: "tuz",
    art: "tuzluk",
    title: { tr: "Tuzu fark et", en: "Notice the salt" },
    cards: [
      {
        title: { tr: "Günde 5 gramdan az", en: "Less than 5 grams a day" },
        text: {
          tr: "Öneri günde 5 gramın altıdır, yani bir çay kaşığından biraz az. Fazla tuz tansiyonu yükseltebilir.",
          en: "The advice is under 5 grams a day, a little less than a teaspoon. Too much salt can raise blood pressure.",
        },
      },
      {
        title: { tr: "Tuzluk tek kaynak değil", en: "The shaker is not the only source" },
        text: {
          tr: "Ekmek, peynir, zeytin, turşu, salça, sucuk ve hazır çorba günün tuzunu sessizce doldurur.",
          en: "Bread, cheese, olives, pickles, tomato paste, sausage and instant soup quietly fill up your day's salt.",
        },
      },
      {
        title: { tr: "Etikette sodyum yazıyorsa", en: "When the label says sodium" },
        text: {
          tr: "Sodyumu 2,5 ile çarp, tuzu bulursun. 1 gram sodyum 2,5 gram tuz demektir. Tuzu azaltınca lezzeti limon, sirke ve baharatla kur.",
          en: "Multiply sodium by 2.5 to get salt. 1 gram of sodium means 2.5 grams of salt. When you cut salt, build flavour with lemon, vinegar and spices.",
        },
      },
    ],
    quiz: {
      q: { tr: "Pakette 0,8 gram sodyum yazıyor. Kaç gram tuz eder?", en: "A pack says 0.8 grams of sodium. How much salt is that?" },
      options: [
        { tr: "0,8 gram", en: "0.8 grams" },
        { tr: "2 gram", en: "2 grams" },
        { tr: "8 gram", en: "8 grams" },
      ],
      answer: 1,
      why: { tr: "0,8 × 2,5 = 2 gram. Bu, günlük sınırın yüzde 40'ı.", en: "0.8 × 2.5 = 2 grams. That is 40 percent of the daily limit." },
    },
    source: "who",
  },
  {
    id: "yag",
    art: "zeytinyagi",
    title: { tr: "Yağın türü önemli", en: "The type of fat matters" },
    cards: [
      {
        title: { tr: "Yağ düşman değil", en: "Fat is not the enemy" },
        text: {
          tr: "A, D, E ve K vitaminleri yağla emilir. Zeytinyağı, fındık, ceviz ve balık doymamış yağ kaynağıdır.",
          en: "Vitamins A, D, E and K are absorbed with fat. Olive oil, nuts and fish are sources of unsaturated fat.",
        },
      },
      {
        title: { tr: "Doymuş yağa sınır", en: "Limit saturated fat" },
        text: {
          tr: "Tereyağı, kaymak, kuyruk yağı ve yağlı ette bulunur. Günlük enerjinin yüzde 10'unu geçmemesi önerilir, 2000 kcal için yaklaşık 22 gram.",
          en: "It is found in butter, cream, animal fat and fatty meat. The advice is no more than 10 percent of daily energy, about 22 grams at 2000 kcal.",
        },
      },
      {
        title: { tr: "İyi yağ da ölçülür", en: "Measure good fat too" },
        text: {
          tr: "Bütün yağların gramı 9 kcal'dir. Bir yemek kaşığı zeytinyağı yaklaşık 120 kcal eder, bu yüzden göz kararı dökmek yerine kaşıkla ölç.",
          en: "Every fat has 9 kcal per gram. A tablespoon of olive oil is about 120 kcal, so measure with a spoon instead of pouring by eye.",
        },
      },
    ],
    quiz: {
      q: { tr: "Zeytinyağı tereyağından daha az kalorili midir?", en: "Does olive oil have fewer calories than butter?" },
      options: [
        { tr: "Evet, yarısı kadar", en: "Yes, about half" },
        { tr: "Hayır, hatta biraz fazla", en: "No, even a little more" },
        { tr: "Kalorisi yoktur", en: "It has no calories" },
      ],
      answer: 1,
      why: { tr: "Tereyağında biraz su vardır, zeytinyağı tümüyle yağdır. Zeytinyağının üstünlüğü kalorisi değil, yağının türüdür.", en: "Butter contains some water, olive oil is pure fat. The advantage of olive oil is its type of fat, not its calories." },
    },
    source: "who",
  },
  {
    id: "su",
    art: "su",
    title: { tr: "Su ihtiyacın", en: "How much water?" },
    cards: [
      {
        title: { tr: "Yiyecekler de sayılır", en: "Food counts too" },
        text: {
          tr: "Yeterli kabul edilen toplam su kadınlar için günde 2, erkekler için 2,5 litredir. Çorba, meyve, süt ve çaydaki su bu toplama girer.",
          en: "The amount considered adequate is 2 litres a day for women and 2.5 for men in total. Water in soup, fruit, milk and tea is part of it.",
        },
      },
      {
        title: { tr: "Ne zaman daha çok?", en: "When do you need more?" },
        text: {
          tr: "Sıcak havada, spor yaparken, ateşin varken ve lifi artırdığında daha fazlasına ihtiyacın olur.",
          en: "You need more in hot weather, during exercise, with a fever and when you eat more fibre.",
        },
      },
      {
        title: { tr: "Basit bir işaret", en: "A simple sign" },
        text: {
          tr: "İdrarının rengi açık sarıysa genelde yeterince içiyorsundur. Koyulaştıysa bir bardak su iyi bir fikirdir.",
          en: "If your urine is pale yellow, you are usually drinking enough. If it gets darker, a glass of water is a good idea.",
        },
      },
    ],
    quiz: {
      q: { tr: "Karpuz su ihtiyacına katkı sağlar mı?", en: "Does watermelon help with your water needs?" },
      options: [
        { tr: "Evet", en: "Yes" },
        { tr: "Hayır, yalnız içilen su sayılır", en: "No, only water you drink counts" },
      ],
      answer: 0,
      why: { tr: "Karpuzun yaklaşık yüzde 90'ı sudur. Yiyeceklerdeki su da toplamın parçasıdır.", en: "Watermelon is about 90 percent water. Water in food is part of the total." },
    },
    source: "efsaWater",
  },
  {
    id: "dalgalanma",
    art: "grafik",
    title: { tr: "Tartı neden oynar?", en: "Why does the scale jump?" },
    cards: [
      {
        title: { tr: "Bir gecede 1 kilo yağ alınmaz", en: "You do not gain 1 kilo of fat overnight" },
        text: {
          tr: "Tuzlu bir akşam yemeği, fazla karbonhidrat, geç yemek ya da adet dönemi vücutta su tutar. Tartıdaki ani artış çoğunlukla sudur.",
          en: "A salty dinner, extra carbs, a late meal or your period can make the body hold water. A sudden rise on the scale is mostly water.",
        },
      },
      {
        title: { tr: "Aynı koşulda tartıl", en: "Weigh yourself the same way" },
        text: {
          tr: "Sabah, tuvaletten sonra ve kahvaltıdan önce tartılmak sonuçları karşılaştırılabilir yapar.",
          en: "Weighing in the morning, after the toilet and before breakfast, makes your results comparable.",
        },
      },
      {
        title: { tr: "Çizgiye bak, noktaya değil", en: "Look at the line, not the dot" },
        text: {
          tr: "İlerleme sekmesindeki 7 günlük ortalama günlük oynamaları süzer. İki üç haftanın eğilimi tek ölçümden çok daha doğrudur.",
          en: "The 7-day average in the Progress tab filters out daily noise. The trend over two or three weeks tells you far more than one reading.",
        },
      },
    ],
    quiz: {
      q: { tr: "Dün pide yedin, bugün tartı 1,2 kilo fazla. En olası neden?", en: "You had pide last night and today the scale shows 1.2 kilos more. The likely reason?" },
      options: [
        { tr: "1,2 kilo yağ aldım", en: "I gained 1.2 kilos of fat" },
        { tr: "Vücudum su tuttu", en: "My body is holding water" },
        { tr: "Diyetim bozuldu", en: "My diet is ruined" },
      ],
      answer: 1,
      why: { tr: "Bir kilo yağ yaklaşık 7700 kcal'lik fazla demektir. Bir akşam yemeğiyle bu olmaz.", en: "A kilo of fat takes roughly 7700 kcal of surplus. One dinner cannot do that." },
    },
  },
  {
    id: "etiket",
    art: "etiket",
    title: { tr: "Etiket okumak", en: "Reading a label" },
    cards: [
      {
        title: { tr: "Önce 100 grama bak", en: "Look at 100 grams first" },
        text: {
          tr: "Porsiyon miktarını üretici seçer. İki ürünü karşılaştırırken 100 gram sütununu kullan.",
          en: "The maker chooses the serving size. When comparing two products, use the 100 gram column.",
        },
      },
      {
        title: { tr: "İçindekiler sırayla yazılır", en: "Ingredients are listed in order" },
        text: {
          tr: "Listenin başındaki madde en çok bulunandır. Şeker, glikoz şurubu ya da yağ ilk üçteyse bunu hesaba kat.",
          en: "The first ingredient is the one there is most of. If sugar, glucose syrup or fat is in the first three, take note.",
        },
      },
      {
        title: { tr: "Light her zaman az değil", en: "Light does not always mean low" },
        text: {
          tr: "Yağı azaltılmış bir ürüne lezzet için şeker eklenmiş olabilir. Ön yüzdeki söze değil, arkadaki tabloya güven.",
          en: "A reduced-fat product may have added sugar for taste. Trust the table on the back, not the words on the front.",
        },
      },
    ],
    quiz: {
      q: { tr: "Bisküvide porsiyon 12 gram, porsiyonda 60 kcal. 100 gramı kaç kcal?", en: "A biscuit serving is 12 grams with 60 kcal. How many kcal in 100 grams?" },
      options: [
        { tr: "60", en: "60" },
        { tr: "120", en: "120" },
        { tr: "500", en: "500" },
      ],
      answer: 2,
      why: { tr: "60 ÷ 12 × 100 = 500 kcal. Küçük porsiyon yazmak ürünü hafif gösterebilir.", en: "60 ÷ 12 × 100 = 500 kcal. A small serving can make a product look light." },
    },
  },
  {
    id: "doygunluk",
    art: "salata",
    title: { tr: "Az kaloriyle doymak", en: "Feel full on fewer calories" },
    cards: [
      {
        title: { tr: "Hacim doyurur", en: "Volume fills you up" },
        text: {
          tr: "100 kcal bir avuç kuruyemiş ya da kocaman bir kâse salata olabilir. Suyu ve lifi bol yiyecekler mideyi daha az kaloriyle doldurur.",
          en: "100 kcal can be a small handful of nuts or a huge bowl of salad. Foods rich in water and fibre fill your stomach for fewer calories.",
        },
      },
      {
        title: { tr: "Çorba ya da salatayla başla", en: "Start with soup or salad" },
        text: {
          tr: "Öğüne mercimek çorbası ya da salatayla başlamak ana yemekte daha az yemeni kolaylaştırır.",
          en: "Starting a meal with lentil soup or salad makes it easier to eat less of the main course.",
        },
      },
      {
        title: { tr: "Yavaş ye", en: "Eat slowly" },
        text: {
          tr: "Tokluk hissi biraz gecikmeli gelir. Çatalı ara sıra bırakmak ve ekransız yemek bu işareti fark etmeni sağlar.",
          en: "The feeling of fullness arrives with a delay. Putting your fork down now and then and eating without a screen helps you notice it.",
        },
      },
    ],
    quiz: {
      q: { tr: "Aynı kaloride hangisi daha çok yer kaplar?", en: "At the same calories, which one takes up the most room?" },
      options: [
        { tr: "Cips", en: "Crisps" },
        { tr: "Domates ve salatalık", en: "Tomato and cucumber" },
        { tr: "Çikolata", en: "Chocolate" },
      ],
      answer: 1,
      why: { tr: "Domates ve salatalığın 100 gramı 20 kcal civarındadır. Cipsinki 500 kcal'yi geçer.", en: "Tomato and cucumber have around 20 kcal per 100 grams. Crisps have more than 500." },
    },
  },
  {
    id: "unutulan",
    art: "sepet",
    title: { tr: "Unutulan lokmalar", en: "Forgotten bites" },
    cards: [
      {
        title: { tr: "Herkes eksik yazar", en: "Everyone logs too little" },
        text: {
          tr: "Araştırmalar insanların yediklerini olduğundan az bildirdiğini gösteriyor. Bu dikkatsizlik değil, çok yaygın bir durum.",
          en: "Studies show that people report less than they really eat. It is not carelessness, it is very common.",
        },
      },
      {
        title: { tr: "En çok unutulanlar", en: "What is forgotten most" },
        text: {
          tr: "Yemek pişirirken konan yağ, sütlü kahve, meyve suyu, yemek yaparken alınan tadımlar ve çocuğun tabağından kalanlar.",
          en: "Cooking oil, milky coffee, juice, tastes while cooking and what is left on a child's plate.",
        },
      },
      {
        title: { tr: "Yerken yaz", en: "Log as you eat" },
        text: {
          tr: "Akşam hatırlamaya çalışmak yerine yediğin anda ekle. Emin değilsen yaklaşık bir miktar yazmak hiç yazmamaktan iyidir.",
          en: "Add food when you eat it instead of trying to remember at night. If you are not sure, a rough amount is better than nothing.",
        },
      },
    ],
    quiz: {
      q: { tr: "Tavaya göz kararı 3 yemek kaşığı yağ koydun. Yaklaşık kaç kcal?", en: "You poured about 3 tablespoons of oil into the pan. Roughly how many kcal?" },
      options: [
        { tr: "36", en: "36" },
        { tr: "120", en: "120" },
        { tr: "360", en: "360" },
      ],
      answer: 2,
      why: { tr: "Bir yemek kaşığı yağ yaklaşık 120 kcal eder. Kaç kişiye bölündüğünü de hesaba kat.", en: "One tablespoon of oil is about 120 kcal. Remember to divide it by the number of people eating." },
    },
  },
  {
    id: "demir",
    art: "cay",
    title: { tr: "Çay ve demir", en: "Tea and iron" },
    cards: [
      {
        title: { tr: "İki tür demir", en: "Two kinds of iron" },
        text: {
          tr: "Et ve balıktaki hem demir daha kolay emilir. Mercimek, ıspanak ve pekmezdeki demirin emilimi ise yanında ne yediğine bağlıdır.",
          en: "Heme iron in meat and fish is absorbed more easily. Iron in lentils, spinach and molasses depends on what you eat with it.",
        },
      },
      {
        title: { tr: "C vitamini yardım eder", en: "Vitamin C helps" },
        text: {
          tr: "Mercimek çorbasına limon sıkmak ya da yanına biber ve maydanoz koymak bitkisel demirin emilimini artırır.",
          en: "Squeezing lemon into lentil soup, or adding peppers and parsley, helps you absorb iron from plants.",
        },
      },
      {
        title: { tr: "Çayı öğünün dışına al", en: "Move tea away from meals" },
        text: {
          tr: "Çay ve kahvedeki polifenoller bitkisel demirin emilimini azaltır. Demirin düşükse çayı yemekle birlikte değil, öğün aralarında iç.",
          en: "Polyphenols in tea and coffee lower the absorption of plant iron. If your iron is low, drink tea between meals, not with them.",
        },
      },
    ],
    quiz: {
      q: { tr: "Mercimekteki demirden en çok hangisiyle yararlanırsın?", en: "What helps you get the most iron from lentils?" },
      options: [
        { tr: "Limon", en: "Lemon" },
        { tr: "Demli çay", en: "Strong tea" },
        { tr: "Kahve", en: "Coffee" },
      ],
      answer: 0,
      why: { tr: "Limondaki C vitamini bitkisel demirin emilimini artırır. Yorgunluk ve solukluk sürüyorsa kan tahlili için doktora danış.", en: "Vitamin C in lemon raises the absorption of plant iron. If you keep feeling tired and pale, ask a doctor about a blood test." },
    },
    source: "nihIron",
  },
  {
    id: "baklagil",
    art: "baklagil",
    title: { tr: "Neden baklagil?", en: "Why pulses?" },
    cards: [
      {
        title: { tr: "Bir tabakta üç kazanç", en: "Three gains in one bowl" },
        text: {
          tr: "Nohut, mercimek ve fasulye aynı anda protein, lif ve demir verir. Doymuş yağları çok azdır, üstelik ucuzdur.",
          en: "Chickpeas, lentils and beans give you protein, fibre and iron at once. They have very little saturated fat and they are cheap.",
        },
      },
      {
        title: { tr: "Bulgurla tamamlanır", en: "Better with bulgur" },
        text: {
          tr: "Baklagil ve tahılın proteinleri birbirini tamamlar. Mercimekli bulgur pilavı ya da ekmekle kuru fasulye bu yüzden iyi eşleşir. Aynı öğünde olmaları şart değildir.",
          en: "The proteins in pulses and grains complete each other. That is why lentils with bulgur or beans with bread work well. They do not have to be in the same meal.",
        },
      },
      {
        title: { tr: "Gaz yapmasın diye", en: "To avoid gas" },
        text: {
          tr: "Geceden ıslat, ıslatma suyunu dök ve taze suyla pişir. Az miktarla başlayıp yavaşça artırmak da işe yarar.",
          en: "Soak overnight, throw away the soaking water and cook in fresh water. Starting small and increasing slowly helps too.",
        },
      },
    ],
    quiz: {
      q: { tr: "Kuru fasulye ile hangisi protein açısından iyi eşleşir?", en: "Which pairs well with beans for protein?" },
      options: [
        { tr: "Bulgur pilavı", en: "Bulgur pilaf" },
        { tr: "Meyve suyu", en: "Fruit juice" },
        { tr: "Tereyağı", en: "Butter" },
      ],
      answer: 0,
      why: { tr: "Tahılda az olan amino asit baklagilde boldur, baklagilde az olan da tahılda.", en: "Pulses have plenty of the amino acid that grains lack, and the other way round." },
    },
  },
  {
    id: "kafein",
    art: "kahve",
    title: { tr: "Kahve ve uyku", en: "Coffee and sleep" },
    cards: [
      {
        title: { tr: "Kafein uzun kalır", en: "Caffeine stays for hours" },
        text: {
          tr: "İçtiğin kafeinin yarısının vücuttan atılması saatler sürer. Öğleden sonraki kahve bu yüzden gece uykunu etkileyebilir.",
          en: "It takes hours for your body to clear half of the caffeine. That is why an afternoon coffee can affect your night.",
        },
      },
      {
        title: { tr: "Uyku iştahı etkiler", en: "Sleep affects appetite" },
        text: {
          tr: "Az uyunan günlerde açlık artar ve tatlıya hayır demek zorlaşır. İyi bir gece uykusu, hedefine sessizce yardım eder.",
          en: "After a short night you feel hungrier and it is harder to say no to sweets. A good night's sleep quietly helps your goal.",
        },
      },
      {
        title: { tr: "Kahvenin yanındakiler", en: "What comes with the coffee" },
        text: {
          tr: "Sade kahve neredeyse kalorisizdir. Şuruplu ve kremalı büyük bir kahve ise bir öğün kadar kalori taşıyabilir.",
          en: "Black coffee has almost no calories. A large one with syrup and cream can carry as many as a meal.",
        },
      },
    ],
    quiz: {
      q: { tr: "Gece 23.00'te uyuyorsun ve uykun bozuluyor. Önce neyi denersin?", en: "You go to bed at 11 pm and sleep badly. What do you try first?" },
      options: [
        { tr: "Son kahveyi öğlene almak", en: "Have the last coffee at noon" },
        { tr: "Akşam yemeğini atlamak", en: "Skip dinner" },
        { tr: "Yatmadan çay içmek", en: "Drink black tea before bed" },
      ],
      answer: 0,
      why: { tr: "Siyah çayda da kafein vardır. Son kafeini erkene çekmek denemesi en kolay adımdır.", en: "Black tea has caffeine too. Moving your last caffeine earlier is the easiest thing to try." },
    },
  },
  {
    id: "disarida",
    art: "dukkan",
    title: { tr: "Dışarıda yemek", en: "Eating out" },
    cards: [
      {
        title: { tr: "Pişirme şekline bak", en: "Look at how it is cooked" },
        text: {
          tr: "Izgara, fırın ve haşlama aynı malzemeyi kızartmadan çok daha hafif yapar.",
          en: "Grilled, baked or boiled food is much lighter than the same ingredient fried.",
        },
      },
      {
        title: { tr: "Sosu ayrı iste", en: "Ask for the sauce on the side" },
        text: {
          tr: "Sos ve eritilmiş tereyağı bir tabağa birkaç yüz kcal ekleyebilir. Ayrı gelirse ne kadar kullanacağına sen karar verirsin.",
          en: "Sauce and melted butter can add a few hundred kcal to a plate. On the side, you decide how much to use.",
        },
      },
      {
        title: { tr: "Önce karar ver, sonra keyfini çıkar", en: "Decide first, then enjoy" },
        text: {
          tr: "Aç gitmeden menüye bak ve seçimini yap. Haftada bir iki kez dışarıda yemek planını bozmaz, yemeği deftere yaklaşık olarak eklemen yeterli.",
          en: "Look at the menu before you are starving and make your choice. Eating out once or twice a week does not break your plan. A rough entry in your diary is enough.",
        },
      },
    ],
    quiz: {
      q: { tr: "Hangisi genelde en hafif seçimdir?", en: "Which is usually the lightest choice?" },
      options: [
        { tr: "İskender", en: "Iskender kebab" },
        { tr: "Izgara köfte ve salata", en: "Grilled meatballs and salad" },
        { tr: "Kaşarlı pide", en: "Pide with cheese" },
      ],
      answer: 1,
      why: { tr: "İskenderde tereyağı ve pide, kaşarlı pidede hamur ve peynir birleşir. Izgara ve salata ikisinden de hafif kalır.", en: "Iskender combines butter and bread, cheese pide combines dough and cheese. Grilled meat with salad stays lighter than both." },
    },
  },
];

const IDS = new Set(LESSONS.map((l) => l.id));

export const parseLessons = (raw: string | null | undefined): string[] => [...new Set((raw ?? "").split(",").filter((x) => IDS.has(x)))];

export interface LessonSignals {
  /** Son 7 günün kayıtlı gün ortalamaları; kayıt yoksa null */
  avgFiber: number | null;
  avgProtein: number | null;
  proteinTarget: number;
  diet?: string | null;
}

/** Sıradaki ders: önce kişinin kayıtlarında eksik görünen konu, yoksa listedeki ilk bitmemiş ders */
export function nextLesson(done: string[], s: LessonSignals): Lesson | null {
  const first: string[] = [];
  // Temel ders her zaman ilk
  if (!done.includes("denge")) first.push("denge");
  if (s.avgFiber !== null && s.avgFiber < 18) first.push("lif", "baklagil");
  if (s.avgProtein !== null && s.proteinTarget > 0 && s.avgProtein < s.proteinTarget * 0.7) first.push("protein");
  if (s.diet === "vegetarian" || s.diet === "vegan") first.push("demir", "baklagil");
  const id = [...first, ...LESSONS.map((l) => l.id)].find((x) => !done.includes(x));
  return LESSONS.find((l) => l.id === id) ?? null;
}
