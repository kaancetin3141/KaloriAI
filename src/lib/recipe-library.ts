/**
 * Hazır tarif kitaplığı — KaloriAI için yazılmış tarifler (dış kaynaktan alınmadı).
 * Besin değerleri elle yazılmaz: malzeme gramlarından yemek kataloğuyla hesaplanır,
 * alerjen ve diyet bilgisi de malzemelerden türetilir.
 */
import { SEED_FOODS, type SeedFood } from "./food-catalog";
import { excludedByDiet } from "./diet";

export type LocaleText = { tr: string; en: string };
export type RecipeMeal = "breakfast" | "main" | "soup" | "salad" | "snack";
export type DishVessel = "plate" | "bowl" | "pan" | "glass" | "tray";

export interface LibraryIngredient {
  /** Katalogdaki ad (SEED_FOODS.name) */
  food: string;
  /** Tüm tarif için gram */
  grams: number;
  qty: LocaleText;
}

export interface LibraryStep {
  text: LocaleText;
  /** Varsa zamanlayıcı süresi */
  minutes?: number;
}

export interface LibraryRecipe {
  id: string;
  name: LocaleText;
  meal: RecipeMeal;
  servings: number;
  /** Toplam süre (dk) */
  minutes: number;
  /** Çizim: kap ve üç renk (taban, ana, süs) */
  art: { vessel: DishVessel; colors: [string, string, string] };
  ingredients: LibraryIngredient[];
  /** Besin değerine katılmayan baharatlar vb. */
  extras?: LocaleText;
  steps: LibraryStep[];
}

const t = (tr: string, en: string): LocaleText => ({ tr, en });
const i = (food: string, grams: number, tr: string, en: string): LibraryIngredient => ({ food, grams, qty: { tr, en } });
const s = (tr: string, en: string, minutes?: number): LibraryStep => ({ text: { tr, en }, ...(minutes ? { minutes } : {}) });

const oil = (spoons: number) => i("Zeytinyağı", spoons * 10, `${spoons} yemek kaşığı`, `${spoons} tbsp`);
const salt = (grams: number) => i("Tuz", grams, grams <= 1 ? "1 tutam" : `${grams} g (${grams <= 3 ? "yarım" : "1"} çay kaşığı)`, grams <= 1 ? "1 pinch" : `${grams} g (${grams <= 3 ? "½" : "1"} tsp)`);
const EGG = "Yumurta (haşlanmış)";
const YOG = "Yoğurt (sade, tam yağlı)";
const BREAD = "Tam Buğday Ekmek";

export const LIBRARY_RECIPES: LibraryRecipe[] = [
  // ─── Kahvaltı ──────────────────────────────────────────────────────────────
  {
    id: "sebzeli-menemen",
    name: t("Bol sebzeli menemen", "Veggie-packed menemen"),
    meal: "breakfast", servings: 2, minutes: 20,
    art: { vessel: "pan", colors: ["#d9482b", "#f6c445", "#4d9a4a"] },
    ingredients: [
      i("Domates", 400, "3 orta boy", "3 medium"),
      i("Yeşil Biber", 120, "3 adet", "3"),
      i("Kırmızı Biber", 60, "yarım", "half"),
      i(EGG, 220, "4 adet (çiğ)", "4 (raw)"),
      oil(1), salt(2),
    ],
    extras: t("Karabiber, pul biber", "Black pepper, chili flakes"),
    steps: [
      s("Biberleri ince ince doğra. Domatesleri kabuklarını soyup küp küp kes.", "Finely slice the peppers. Peel and dice the tomatoes."),
      s("Yağı tavada ısıt, biberleri orta ateşte yumuşayana kadar çevir.", "Heat the oil and soften the peppers over medium heat.", 5),
      s("Domatesi ve tuzu ekle, suyunu biraz çekene kadar pişir.", "Add tomatoes and salt; cook until some of the juice has gone.", 8),
      s("Yumurtaları kır, sarılarını hafifçe dağıt. Yumurta tamamen pişene kadar karıştırarak pişir.", "Crack in the eggs, break the yolks and stir until fully cooked.", 4),
    ],
  },
  {
    id: "muzlu-yulaf",
    name: t("Muzlu tarçınlı yulaf lapası", "Banana cinnamon porridge"),
    meal: "breakfast", servings: 1, minutes: 10,
    art: { vessel: "bowl", colors: ["#e8d5b0", "#f7df7a", "#8a5a34"] },
    ingredients: [
      i("Yulaf Ezmesi", 50, "5 yemek kaşığı", "5 tbsp"),
      i("Süt (yarım yağlı)", 250, "1 su bardağı", "1 cup"),
      i("Muz", 100, "1 küçük boy", "1 small"),
      i("Ceviz", 15, "3 yarım", "3 halves"),
    ],
    extras: t("Tarçın", "Cinnamon"),
    steps: [
      s("Yulafı ve sütü küçük bir tencereye al, kısık ateşte karıştırarak koyulaştır.", "Put oats and milk in a small pot and stir over low heat until thick.", 6),
      s("Muzun yarısını ez ve lapaya karıştır. Şeker gerekmez.", "Mash half the banana into the porridge. No sugar needed."),
      s("Kaseye al, kalan muzu dilimle, cevizi ve tarçını üzerine serp.", "Serve topped with sliced banana, walnuts and cinnamon."),
    ],
  },
  {
    id: "cilekli-chia",
    name: t("Çilekli chia kasesi", "Strawberry chia bowl"),
    meal: "breakfast", servings: 1, minutes: 10,
    art: { vessel: "glass", colors: ["#f3e9ef", "#e2435c", "#3f3a4a"] },
    ingredients: [
      i("Chia Tohumu", 25, "2 yemek kaşığı", "2 tbsp"),
      i("Kefir", 200, "1 su bardağı", "1 cup"),
      i("Çilek", 120, "8 adet", "8"),
      i("Bal", 7, "1 tatlı kaşığı", "1 tsp"),
    ],
    steps: [
      s("Chia tohumunu kefirle karıştır. 5 dakika bekleyip topaklanmasın diye tekrar karıştır.", "Mix chia with kefir. Wait 5 minutes and stir again so it does not clump.", 5),
      s("Kapağını kapatıp buzdolabında en az 2 saat, mümkünse bir gece beklet.", "Cover and chill for at least 2 hours, ideally overnight."),
      s("Çilekleri dilimle, balla birlikte üzerine ekle.", "Top with sliced strawberries and honey."),
    ],
  },
  {
    id: "ispanakli-lorlu-omlet",
    name: t("Ispanaklı lorlu omlet", "Spinach and curd cheese omelette"),
    meal: "breakfast", servings: 1, minutes: 12,
    art: { vessel: "plate", colors: ["#f4ca54", "#3e8948", "#fdf6e3"] },
    ingredients: [
      i(EGG, 110, "2 adet (çiğ)", "2 (raw)"),
      i("Ispanak", 80, "2 avuç", "2 handfuls"),
      i("Lor Peyniri", 60, "3 yemek kaşığı", "3 tbsp"),
      i("Zeytinyağı", 5, "1 tatlı kaşığı", "1 tsp"),
      i(BREAD, 30, "1 dilim", "1 slice"),
    ],
    extras: t("Karabiber", "Black pepper"),
    steps: [
      s("Ispanağı yıka, tavada kendi suyuyla söndür ve fazla suyunu dök.", "Wash the spinach, wilt it in the pan and drain.", 2),
      s("Yağı ekle, çırpılmış yumurtayı ıspanağın üzerine dök.", "Add the oil and pour the beaten eggs over the spinach."),
      s("Altı tutunca loru serp, ikiye katla ve yumurta tamamen pişene kadar beklet.", "When set underneath, add the cheese, fold and cook until the egg is done.", 4),
      s("Ekmekle birlikte servis et.", "Serve with the bread."),
    ],
  },
  {
    id: "avokadolu-ekmek",
    name: t("Avokadolu yumurtalı ekmek", "Avocado and egg toast"),
    meal: "breakfast", servings: 1, minutes: 12,
    art: { vessel: "plate", colors: ["#a9713f", "#8fbf5a", "#fbd34d"] },
    ingredients: [
      i(BREAD, 60, "2 dilim", "2 slices"),
      i("Avokado", 70, "üçte bir adet", "one third"),
      i(EGG, 55, "1 adet", "1"),
      i("Domates", 80, "yarım", "half"),
      i("Limon", 5, "birkaç damla suyu", "a squeeze"),
      salt(1),
    ],
    extras: t("Pul biber", "Chili flakes"),
    steps: [
      s("Yumurtayı kaynar suda haşla, sonra soğuk suya al.", "Boil the egg, then cool it in cold water.", 9),
      s("Avokadoyu limon ve tuzla çatalla ez.", "Mash the avocado with lemon and salt."),
      s("Ekmekleri kızart, avokadoyu sür. Domates ve yumurta dilimlerini diz.", "Toast the bread, spread the avocado and top with tomato and egg slices."),
    ],
  },
  // ─── Çorbalar ──────────────────────────────────────────────────────────────
  {
    id: "sebzeli-mercimek",
    name: t("Sebzeli kırmızı mercimek çorbası", "Red lentil soup with vegetables"),
    meal: "soup", servings: 4, minutes: 35,
    art: { vessel: "bowl", colors: ["#e08a2e", "#f0a94a", "#4d9a4a"] },
    ingredients: [
      i("Kırmızı Mercimek (kuru)", 190, "1 su bardağı", "1 cup"),
      i("Soğan", 100, "1 orta boy", "1 medium"),
      i("Havuç", 120, "1 büyük boy", "1 large"),
      i("Patates (çiğ)", 100, "1 küçük boy", "1 small"),
      i("Domates Salçası", 20, "1 yemek kaşığı", "1 tbsp"),
      oil(2), salt(5),
      i("Limon", 30, "yarım", "half"),
    ],
    extras: t("1,2 litre su, kimyon, nane, pul biber", "1.2 L water, cumin, mint, chili flakes"),
    steps: [
      s("Soğanı yağda pembeleştir, salçayı ekleyip bir dakika çevir.", "Soften the onion in the oil, add the paste and stir for a minute.", 5),
      s("Doğranmış havucu, patatesi, yıkanmış mercimeği ve suyu ekle. Kapağı aralık bırakıp pişir.", "Add chopped carrot, potato, rinsed lentils and water. Simmer with the lid ajar.", 25),
      s("Tuzu ve kimyonu ekleyip blenderdan geçir. Çok koyuysa biraz sıcak su ekle.", "Add salt and cumin, then blend. Thin with hot water if needed."),
      s("Nane ve pul biber serp, limonla servis et.", "Serve with mint, chili flakes and lemon."),
    ],
  },
  {
    id: "brokoli-corbasi",
    name: t("Kremasız brokoli çorbası", "Creamy broccoli soup without cream"),
    meal: "soup", servings: 3, minutes: 30,
    art: { vessel: "bowl", colors: ["#7fae5b", "#a5cc7c", "#fbf7ea"] },
    ingredients: [
      i("Brokoli", 500, "1 orta boy", "1 medium head"),
      i("Patates (çiğ)", 150, "1 orta boy", "1 medium"),
      i("Soğan", 80, "1 küçük boy", "1 small"),
      i("Sarımsak", 8, "2 diş", "2 cloves"),
      i(YOG, 100, "4 yemek kaşığı", "4 tbsp"),
      oil(1), salt(4),
    ],
    extras: t("700 ml su, karabiber", "700 ml water, black pepper"),
    steps: [
      s("Soğanı ve sarımsağı yağda kokusu çıkana kadar çevir.", "Cook the onion and garlic in the oil until fragrant.", 4),
      s("Brokoliyi, patatesi ve suyu ekle, sebzeler yumuşayana kadar pişir.", "Add broccoli, potato and water; simmer until tender.", 18),
      s("Ocaktan al, tuzu ekle ve pürüzsüz olana kadar blenderdan geçir.", "Take off the heat, add salt and blend until smooth."),
      s("Yoğurdu bir kepçe çorbayla açıp tencereye karıştır. Tekrar kaynatma.", "Loosen the yogurt with a ladle of soup and stir it in. Do not boil again."),
    ],
  },
  {
    id: "tavuklu-sebze-corbasi",
    name: t("Tavuklu sebze çorbası", "Chicken and vegetable soup"),
    meal: "soup", servings: 4, minutes: 40,
    art: { vessel: "bowl", colors: ["#e6c774", "#f3e4b8", "#e07a34"] },
    ingredients: [
      i("Tavuk Göğsü (çiğ)", 300, "2 küçük parça", "2 small pieces"),
      i("Havuç", 150, "2 adet", "2"),
      i("Kabak", 200, "1 orta boy", "1 medium"),
      i("Bezelye", 120, "1 çay bardağı", "½ cup"),
      i("Soğan", 100, "1 orta boy", "1 medium"),
      oil(1), salt(5),
      i("Limon", 30, "yarım", "half"),
    ],
    extras: t("1,2 litre su, karabiber, defne yaprağı", "1.2 L water, black pepper, bay leaf"),
    steps: [
      s("Tavuğu suda defne yaprağıyla, içi tamamen beyazlayana kadar haşla.", "Poach the chicken in the water with the bay leaf until white all the way through.", 20),
      s("Tavuğu çıkarıp didikle. Suyunu sakla.", "Remove and shred the chicken. Keep the broth."),
      s("Doğranmış sebzeleri yağda kısaca çevir, tavuk suyunu ekleyip pişir.", "Toss the chopped vegetables in the oil, add the broth and simmer.", 15),
      s("Tavuğu ve tuzu ekle, bir taşım kaynat. Limonla servis et.", "Return the chicken, salt, bring to a boil and serve with lemon.", 2),
    ],
  },
  // ─── Ana yemekler ──────────────────────────────────────────────────────────
  {
    id: "firinda-somon",
    name: t("Fırında somon ve brokoli", "Baked salmon with broccoli"),
    meal: "main", servings: 2, minutes: 30,
    art: { vessel: "tray", colors: ["#d8d4cc", "#f08a5d", "#4d9a4a"] },
    ingredients: [
      i("Somon (çiğ)", 300, "2 dilim", "2 fillets"),
      i("Brokoli", 300, "1 küçük boy", "1 small head"),
      i("Patates (çiğ)", 300, "2 orta boy", "2 medium"),
      i("Limon", 40, "yarım", "half"),
      oil(1), salt(3),
    ],
    extras: t("Karabiber, dereotu", "Black pepper, dill"),
    steps: [
      s("Fırını 200 dereceye ısıt. Patatesleri ince dilimle, yağın yarısıyla tepsiye yay ve pişir.", "Heat the oven to 200°C. Slice the potatoes thinly, toss with half the oil and bake.", 12),
      s("Brokoliyi ve somonu tepsiye ekle; kalan yağı, tuzu ve limonu üzerine gezdir.", "Add the broccoli and salmon; drizzle with the remaining oil, salt and lemon."),
      s("Somon çatalla kolayca ayrılana kadar pişir.", "Bake until the salmon flakes easily with a fork.", 14),
    ],
  },
  {
    id: "tavuklu-kinoa",
    name: t("Tavuklu kinoa kasesi", "Chicken quinoa bowl"),
    meal: "main", servings: 2, minutes: 25,
    art: { vessel: "bowl", colors: ["#e9ddc0", "#d99a52", "#5aa352"] },
    ingredients: [
      i("Tavuk Göğsü (çiğ)", 300, "2 küçük parça", "2 small pieces"),
      i("Kinoa (pişmiş)", 300, "2 su bardağı", "2 cups"),
      i("Avokado", 80, "yarım", "half"),
      i("Domates", 150, "1 büyük boy", "1 large"),
      i("Salatalık", 120, "1 adet", "1"),
      i("Limon", 30, "yarım", "half"),
      oil(1), salt(3),
    ],
    extras: t("Kekik, toz kırmızı biber", "Thyme, paprika"),
    steps: [
      s("Tavuğu yağ, tuz ve baharatlarla ov. Orta ateşte her yüzünü yaklaşık 6 dakika, içi pembe kalmayana kadar pişir.", "Rub the chicken with oil, salt and spices. Cook about 6 minutes a side until no pink remains.", 12),
      s("Tavuğu dinlendir, sonra dilimle.", "Rest the chicken, then slice.", 4),
      s("Sebzeleri doğra. Kinoayı kaselere paylaştır, sebzeleri ve tavuğu üzerine diz.", "Chop the vegetables. Divide the quinoa and top with vegetables and chicken."),
      s("Limonu sık ve servis et.", "Squeeze over the lemon and serve."),
    ],
  },
  {
    id: "zeytinyagli-fasulye",
    name: t("Zeytinyağlı taze fasulye", "Green beans in olive oil"),
    meal: "main", servings: 4, minutes: 50,
    art: { vessel: "plate", colors: ["#5f9348", "#78ac5b", "#d9482b"] },
    ingredients: [
      i("Taze Fasulye", 600, "600 gram", "600 g"),
      i("Domates", 300, "2 büyük boy", "2 large"),
      i("Soğan", 120, "1 büyük boy", "1 large"),
      i("Sarımsak", 8, "2 diş", "2 cloves"),
      oil(4), salt(4),
    ],
    extras: t("1 çay bardağı su", "½ cup water"),
    steps: [
      s("Fasulyelerin uçlarını al, boyuna ikiye kes.", "Trim the beans and halve them lengthwise."),
      s("Soğanı ve sarımsağı yağda yumuşat.", "Soften the onion and garlic in the oil.", 5),
      s("Fasulyeyi, rendelenmiş domatesi, tuzu ve suyu ekle. Kapağı kapalı, kısık ateşte pişir.", "Add beans, grated tomato, salt and water. Cook covered over low heat.", 40),
      s("Tencerede soğumaya bırak. Ilık ya da soğuk servis et.", "Let it cool in the pot. Serve warm or cold."),
    ],
  },
  {
    id: "havuclu-pirasa",
    name: t("Havuçlu zeytinyağlı pırasa", "Leeks and carrots in olive oil"),
    meal: "main", servings: 4, minutes: 40,
    art: { vessel: "plate", colors: ["#cfe0a5", "#9cc06b", "#ef8a34"] },
    ingredients: [
      i("Pırasa", 700, "5 orta boy", "5 medium"),
      i("Havuç", 200, "2 büyük boy", "2 large"),
      i("Haşlanmış Pirinç", 80, "4 yemek kaşığı", "4 tbsp"),
      i("Portakal", 100, "1 küçük boyun suyu ve etli kısmı", "1 small, juice and pulp"),
      oil(3), salt(4),
    ],
    extras: t("1 su bardağı su", "1 cup water"),
    steps: [
      s("Pırasaları iyice yıka, parmak kalınlığında dilimle. Havuçları halka halka kes.", "Wash the leeks well and cut into finger-thick slices. Slice the carrots."),
      s("Havucu yağda çevir, pırasayı ekle ve hafifçe söndür.", "Cook the carrots in the oil, add the leeks and let them wilt.", 7),
      s("Suyu, portakalı ve tuzu ekle, kapağı kapalı pişir.", "Add water, orange and salt; cook covered.", 22),
      s("Pirinci karıştır, birkaç dakika daha pişirip ılıt.", "Stir in the rice, cook a few minutes more and let it cool a little.", 4),
    ],
  },
  {
    id: "firinda-kofte",
    name: t("Fırında köfte ve sebze", "Oven meatballs with vegetables"),
    meal: "main", servings: 4, minutes: 45,
    art: { vessel: "tray", colors: ["#d8d4cc", "#8a4b2f", "#e2632e"] },
    ingredients: [
      i("Dana Kıyma (orta yağlı)", 400, "400 gram", "400 g"),
      i("Yulaf Ezmesi", 40, "4 yemek kaşığı", "4 tbsp"),
      i("Soğan", 100, "1 orta boy", "1 medium"),
      i("Patates (çiğ)", 400, "3 orta boy", "3 medium"),
      i("Kırmızı Biber", 200, "2 adet", "2"),
      i("Domates", 200, "2 adet", "2"),
      i("Maydanoz", 15, "yarım demet", "half a bunch"),
      oil(1), salt(5),
    ],
    extras: t("Kimyon, karabiber", "Cumin, black pepper"),
    steps: [
      s("Kıymayı rendelenmiş soğan, yulaf, maydanoz, tuzun yarısı ve baharatla yoğur, 16 küçük köfte yap.", "Knead the beef with grated onion, oats, parsley, half the salt and spices. Shape 16 small meatballs."),
      s("Patates ve biberi doğra, yağ ve kalan tuzla tepsiye yay. 200 derecede pişir.", "Chop potatoes and peppers, toss with oil and remaining salt, and bake at 200°C.", 15),
      s("Köfteleri ve domatesi ekle, köftelerin içi tamamen pişene kadar fırınla.", "Add the meatballs and tomatoes and bake until the meatballs are cooked through.", 20),
    ],
  },
  {
    id: "kiymali-kabak",
    name: t("Yoğurtlu kıymalı kabak", "Zucchini with beef and yogurt"),
    meal: "main", servings: 3, minutes: 35,
    art: { vessel: "plate", colors: ["#8dbb64", "#9b5a37", "#fdfaf0"] },
    ingredients: [
      i("Kabak", 700, "4 orta boy", "4 medium"),
      i("Dana Kıyma (orta yağlı)", 200, "200 gram", "200 g"),
      i("Soğan", 100, "1 orta boy", "1 medium"),
      i("Domates", 200, "2 adet", "2"),
      i("Süzme Yoğurt", 150, "6 yemek kaşığı", "6 tbsp"),
      i("Sarımsak", 4, "1 diş", "1 clove"),
      salt(4),
    ],
    extras: t("Nane, karabiber", "Mint, black pepper"),
    steps: [
      s("Kıymayı yağ eklemeden, suyunu çekip kahverengileşene kadar kavur.", "Brown the beef without adding oil until the juices are gone.", 8),
      s("Soğanı ekleyip yumuşat, ardından domatesi ve tuzu koy.", "Add the onion and soften, then add tomatoes and salt.", 5),
      s("Küp doğranmış kabağı ekle, kapağı kapalı pişir.", "Add the diced zucchini and cook covered.", 14),
      s("Yoğurdu ezilmiş sarımsakla karıştır, yemeğin üzerine dök ve nane serp.", "Mix the yogurt with crushed garlic, spoon over and sprinkle with mint."),
    ],
  },
  {
    id: "nohutlu-ispanak",
    name: t("Nohutlu ıspanak", "Spinach with chickpeas"),
    meal: "main", servings: 3, minutes: 25,
    art: { vessel: "bowl", colors: ["#2f7d45", "#4d9a4a", "#e6c27a"] },
    ingredients: [
      i("Ispanak", 600, "1 büyük demet", "1 large bunch"),
      i("Haşlanmış Nohut", 350, "2 su bardağı", "2 cups"),
      i("Soğan", 100, "1 orta boy", "1 medium"),
      i("Domates Salçası", 20, "1 yemek kaşığı", "1 tbsp"),
      i("Limon", 30, "yarım", "half"),
      oil(2), salt(3),
    ],
    extras: t("Kimyon, pul biber", "Cumin, chili flakes"),
    steps: [
      s("Ispanağı birkaç su yıka ve iri doğra.", "Wash the spinach in several waters and chop roughly."),
      s("Soğanı yağda yumuşat, salçayı ve kimyonu ekle.", "Soften the onion in the oil, add the paste and cumin.", 5),
      s("Nohudu ekleyip çevir, ıspanağı azar azar koyarak söndür.", "Stir in the chickpeas, then wilt the spinach in batches.", 5),
      s("Tuzu ekle, kapağı kapalı pişir. Limon sıkıp servis et.", "Salt, cook covered, then finish with lemon.", 8),
    ],
  },
  {
    id: "tavuklu-bulgur",
    name: t("Tavuklu sebzeli bulgur", "Bulgur with chicken and vegetables"),
    meal: "main", servings: 4, minutes: 35,
    art: { vessel: "plate", colors: ["#d9a55a", "#e8c78c", "#c7402d"] },
    ingredients: [
      i("Tavuk Göğsü (çiğ)", 400, "3 küçük parça", "3 small pieces"),
      i("Bulgur (çiğ)", 220, "1 tepeleme su bardağı", "1 heaped cup"),
      i("Kırmızı Biber", 150, "1 büyük boy", "1 large"),
      i("Mantar", 200, "8 adet", "8"),
      i("Domates", 200, "2 adet", "2"),
      i("Soğan", 100, "1 orta boy", "1 medium"),
      oil(2), salt(5),
    ],
    extras: t("450 ml sıcak su, karabiber", "450 ml hot water, black pepper"),
    steps: [
      s("Kuşbaşı doğranmış tavuğu yağda, dışı beyazlayana kadar çevir.", "Cook the cubed chicken in the oil until white outside.", 6),
      s("Soğan, biber ve mantarı ekle, suyunu çekene kadar pişir.", "Add onion, pepper and mushrooms; cook until the liquid is gone.", 7),
      s("Domatesi, bulguru, tuzu ve sıcak suyu ekle. Kısık ateşte suyunu çekene kadar pişir.", "Add tomato, bulgur, salt and hot water. Simmer until absorbed.", 13),
      s("Ocağı kapat, kapağın altına kâğıt havlu koyup demlendir.", "Turn off the heat and rest with paper towel under the lid.", 8),
    ],
  },
  {
    id: "ton-makarna",
    name: t("Ton balıklı domatesli makarna", "Tuna and tomato pasta"),
    meal: "main", servings: 2, minutes: 20,
    art: { vessel: "bowl", colors: ["#f0cf7a", "#d9482b", "#4d9a4a"] },
    ingredients: [
      i("Makarna (çiğ)", 160, "2 porsiyon", "2 portions"),
      i("Ton Balığı Konserve (suda)", 160, "1 büyük kutu (süzülmüş)", "1 large can (drained)"),
      i("Domates", 350, "3 orta boy", "3 medium"),
      i("Sarımsak", 8, "2 diş", "2 cloves"),
      i("Siyah Zeytin", 30, "8 adet", "8"),
      i("Maydanoz", 10, "birkaç dal", "a few sprigs"),
      oil(1), salt(2),
    ],
    extras: t("Pul biber", "Chili flakes"),
    steps: [
      s("Makarnayı paketteki süre kadar haşla, süzmeden önce yarım kepçe suyunu ayır.", "Boil the pasta as the packet says; keep half a ladle of the water.", 10),
      s("Bu sırada sarımsağı yağda çevir, rendelenmiş domatesi ekle ve koyulaştır.", "Meanwhile fry the garlic, add grated tomato and reduce.", 8),
      s("Ton balığını, zeytini ve tuzu ekleyip ısıt.", "Add tuna, olives and salt and warm through.", 2),
      s("Makarnayı ve ayırdığın suyu sosla karıştır, maydanoz serp.", "Toss with the pasta and reserved water; top with parsley."),
    ],
  },
  {
    id: "mantarli-tavuk",
    name: t("Mantarlı tavuk sote", "Chicken and mushroom sauté"),
    meal: "main", servings: 3, minutes: 25,
    art: { vessel: "pan", colors: ["#c99b63", "#e9d3ab", "#4d9a4a"] },
    ingredients: [
      i("Tavuk Göğsü (çiğ)", 450, "3 parça", "3 pieces"),
      i("Mantar", 400, "1 paket", "1 pack"),
      i("Yeşil Biber", 120, "3 adet", "3"),
      i("Soğan", 100, "1 orta boy", "1 medium"),
      i("Sarımsak", 8, "2 diş", "2 cloves"),
      oil(2), salt(4),
    ],
    extras: t("Kekik, karabiber", "Thyme, black pepper"),
    steps: [
      s("Tavuğu ince şeritler halinde kes, yüksek ateşte yağda mühürle.", "Slice the chicken into strips and sear in the oil over high heat.", 6),
      s("Soğan, biber ve sarımsağı ekleyip çevir.", "Add onion, pepper and garlic.", 4),
      s("Mantarı ekle. Suyunu salıp çekene kadar pişir.", "Add the mushrooms; cook until their water is released and gone.", 9),
      s("Tuzu ve kekiği en son ekle. Tavuğun içi pembe kalmamalı.", "Season at the end. The chicken should have no pink inside."),
    ],
  },
  {
    id: "barbunya-pilaki",
    name: t("Barbunya pilaki", "Borlotti beans in olive oil"),
    meal: "main", servings: 4, minutes: 35,
    art: { vessel: "bowl", colors: ["#b4533a", "#c97b5c", "#ef8a34"] },
    ingredients: [
      i("Haşlanmış Barbunya", 600, "3 su bardağı", "3 cups"),
      i("Havuç", 150, "2 adet", "2"),
      i("Patates (çiğ)", 150, "1 orta boy", "1 medium"),
      i("Domates", 250, "2 orta boy", "2 medium"),
      i("Soğan", 100, "1 orta boy", "1 medium"),
      i("Maydanoz", 10, "birkaç dal", "a few sprigs"),
      oil(3), salt(4),
    ],
    extras: t("1 su bardağı su", "1 cup water"),
    steps: [
      s("Soğan ve havucu yağda yumuşat.", "Soften the onion and carrots in the oil.", 6),
      s("Domatesi, küp patatesi ve suyu ekleyip patates yumuşayana kadar pişir.", "Add tomato, cubed potato and water; cook until the potato is tender.", 15),
      s("Barbunyayı ve tuzu ekle, kısık ateşte birlikte pişir.", "Add the beans and salt and simmer together.", 10),
      s("Ilıt, maydanoz serp.", "Let it cool a little and add parsley."),
    ],
  },
  // ─── Salatalar ─────────────────────────────────────────────────────────────
  {
    id: "cevizli-domates-salatasi",
    name: t("Cevizli domates salatası", "Tomato and walnut salad"),
    meal: "salad", servings: 2, minutes: 12,
    art: { vessel: "plate", colors: ["#d9482b", "#ef7b5b", "#8a5a34"] },
    ingredients: [
      i("Domates", 350, "3 orta boy", "3 medium"),
      i("Yeşil Biber", 80, "2 adet", "2"),
      i("Soğan", 60, "1 küçük boy", "1 small"),
      i("Maydanoz", 20, "yarım demet", "half a bunch"),
      i("Ceviz", 30, "1 avuç", "1 handful"),
      i("Nar", 60, "4 yemek kaşığı tane", "4 tbsp seeds"),
      oil(1), salt(2),
    ],
    extras: t("Sumak", "Sumac"),
    steps: [
      s("Domates, biber ve soğanı çok ince doğra. Fazla suyunu süz.", "Chop tomato, pepper and onion very finely. Drain excess juice."),
      s("Maydanozu ve iri kırılmış cevizi ekle.", "Add parsley and roughly broken walnuts."),
      s("Yağ, tuz ve sumakla karıştır, nar tanelerini üzerine serp. Bekletmeden ye.", "Dress with oil, salt and sumac, top with pomegranate and eat right away."),
    ],
  },
  {
    id: "nohut-salatasi",
    name: t("Renkli nohut salatası", "Colorful chickpea salad"),
    meal: "salad", servings: 2, minutes: 12,
    art: { vessel: "bowl", colors: ["#e6c27a", "#d9482b", "#5aa352"] },
    ingredients: [
      i("Haşlanmış Nohut", 300, "2 su bardağı", "2 cups"),
      i("Salatalık", 150, "1 büyük boy", "1 large"),
      i("Kırmızı Biber", 120, "1 adet", "1"),
      i("Domates", 150, "1 büyük boy", "1 large"),
      i("Beyaz Peynir", 40, "1 kalın dilim", "1 thick slice"),
      i("Limon", 30, "yarım", "half"),
      oil(1),
    ],
    extras: t("Nane, karabiber", "Mint, black pepper"),
    steps: [
      s("Nohudu durula ve süz. Sebzeleri nohut büyüklüğünde doğra.", "Rinse and drain the chickpeas. Dice the vegetables to match."),
      s("Limon, yağ ve naneyi çırpıp salataya karıştır.", "Whisk lemon, oil and mint and toss through."),
      s("Peyniri ufalayıp ekle. Peynir tuzlu olduğu için ayrıca tuz koyma.", "Crumble in the cheese. It is salty, so add no extra salt."),
    ],
  },
  {
    id: "ton-salata",
    name: t("Doyurucu ton balıklı salata", "Filling tuna salad"),
    meal: "salad", servings: 1, minutes: 12,
    art: { vessel: "bowl", colors: ["#7fb85a", "#e9c9a6", "#fbd34d"] },
    ingredients: [
      i("Ton Balığı Konserve (suda)", 120, "1 kutu (süzülmüş)", "1 can (drained)"),
      i("Marul", 120, "4 yaprak", "4 leaves"),
      i("Domates", 120, "1 orta boy", "1 medium"),
      i("Salatalık", 100, "1 küçük boy", "1 small"),
      i("Mısır (haşlanmış)", 50, "3 yemek kaşığı", "3 tbsp"),
      i(EGG, 55, "1 adet", "1"),
      i("Limon", 20, "çeyrek", "quarter"),
      i("Zeytinyağı", 5, "1 tatlı kaşığı", "1 tsp"),
    ],
    steps: [
      s("Yumurtayı haşla, soğutup dörde böl.", "Boil the egg, cool and quarter it.", 10),
      s("Marulu elinle parçala, sebzeleri doğra ve mısırla karıştır.", "Tear the lettuce, chop the vegetables and mix with the corn."),
      s("Ton balığını ve yumurtayı üstüne koy, limon ve yağ gezdir.", "Top with tuna and egg; drizzle with lemon and oil."),
    ],
  },
  {
    id: "mercimek-salatasi",
    name: t("Mercimekli havuçlu salata", "Lentil and carrot salad"),
    meal: "salad", servings: 2, minutes: 10,
    art: { vessel: "bowl", colors: ["#8a7a4a", "#ef8a34", "#4d9a4a"] },
    ingredients: [
      i("Haşlanmış Mercimek", 300, "2 su bardağı", "2 cups"),
      i("Havuç", 150, "2 adet", "2"),
      i("Kırmızı Biber", 100, "1 küçük boy", "1 small"),
      i("Maydanoz", 20, "yarım demet", "half a bunch"),
      i("Limon", 40, "yarım", "half"),
      oil(1), salt(2),
    ],
    extras: t("Kimyon", "Cumin"),
    steps: [
      s("Havucu rendele, biberi minik doğra, maydanozu kıy.", "Grate the carrot, dice the pepper and chop the parsley."),
      s("Mercimeği ekle; limon, yağ, tuz ve kimyonla karıştır.", "Add the lentils and toss with lemon, oil, salt and cumin."),
      s("Beş dakika dinlendir, tadı otursun.", "Rest five minutes so the flavors settle.", 5),
    ],
  },
  // ─── Ara öğünler ───────────────────────────────────────────────────────────
  {
    id: "havuclu-humus",
    name: t("Havuç çubuklu humus", "Hummus with carrot sticks"),
    meal: "snack", servings: 4, minutes: 12,
    art: { vessel: "plate", colors: ["#e8d2a0", "#f1e2bd", "#ef8a34"] },
    ingredients: [
      i("Haşlanmış Nohut", 300, "2 su bardağı", "2 cups"),
      i("Tahin", 40, "3 yemek kaşığı", "3 tbsp"),
      i("Limon", 40, "yarım", "half"),
      i("Sarımsak", 4, "1 diş", "1 clove"),
      i("Havuç", 400, "4 adet", "4"),
      oil(1), salt(3),
    ],
    extras: t("4 yemek kaşığı soğuk su, kimyon", "4 tbsp cold water, cumin"),
    steps: [
      s("Nohut, tahin, limon, sarımsak, tuz ve kimyonu robota koy.", "Put chickpeas, tahini, lemon, garlic, salt and cumin in a food processor."),
      s("Soğuk suyu azar azar ekleyerek pürüzsüz olana kadar çek.", "Blend until smooth, adding the cold water little by little.", 3),
      s("Yağı gezdir, çubuk kesilmiş havuçla servis et. Buzdolabında 3 gün saklanır.", "Drizzle with oil and serve with carrot sticks. Keeps 3 days in the fridge."),
    ],
  },
  {
    id: "muzlu-yulaf-kurabiye",
    name: t("Şekersiz muzlu yulaf kurabiyesi", "No-sugar banana oat cookies"),
    meal: "snack", servings: 4, minutes: 25,
    art: { vessel: "plate", colors: ["#f5efe2", "#c58b4a", "#6b4226"] },
    ingredients: [
      i("Muz", 240, "2 olgun", "2 ripe"),
      i("Yulaf Ezmesi", 150, "1,5 su bardağı", "1½ cups"),
      i("Fındık", 40, "1 avuç", "1 handful"),
    ],
    extras: t("Tarçın", "Cinnamon"),
    steps: [
      s("Fırını 180 dereceye ısıt. Muzları çatalla iyice ez.", "Heat the oven to 180°C. Mash the bananas well."),
      s("Yulafı, kırılmış fındığı ve tarçını ekle, dinlendir.", "Mix in the oats, chopped hazelnuts and cinnamon and rest.", 5),
      s("Yağlı kâğıda 12 küçük parça koy, üstlerini bastır ve kenarları kızarana kadar pişir.", "Drop 12 small pieces on baking paper, flatten and bake until golden at the edges.", 15),
    ],
  },
  {
    id: "elmali-yogurt",
    name: t("Elmalı tarçınlı yoğurt", "Apple cinnamon yogurt"),
    meal: "snack", servings: 1, minutes: 8,
    art: { vessel: "glass", colors: ["#fdfaf0", "#e7b55f", "#8a5a34"] },
    ingredients: [
      i("Süzme Yoğurt", 150, "6 yemek kaşığı", "6 tbsp"),
      i("Elma", 150, "1 orta boy", "1 medium"),
      i("Badem", 10, "8 adet", "8"),
    ],
    extras: t("Tarçın, 1 yemek kaşığı su", "Cinnamon, 1 tbsp water"),
    steps: [
      s("Elmayı küp doğra, su ve tarçınla küçük tencerede yumuşat.", "Dice the apple and soften in a small pot with water and cinnamon.", 5),
      s("Yoğurdu kaseye al, ılık elmayı ve kırılmış bademi üzerine koy.", "Spoon the warm apple and chopped almonds over the yogurt."),
    ],
  },
  {
    id: "cilekli-kefir",
    name: t("Çilekli muzlu kefir", "Strawberry banana kefir shake"),
    meal: "snack", servings: 1, minutes: 5,
    art: { vessel: "glass", colors: ["#f29bab", "#e2435c", "#f7df7a"] },
    ingredients: [
      i("Kefir", 250, "1 bardak", "1 glass"),
      i("Çilek", 120, "8 adet", "8"),
      i("Muz", 60, "yarım", "half"),
    ],
    steps: [
      s("Meyveleri yıka ve doğra. Donmuş meyve de olur.", "Wash and chop the fruit. Frozen fruit works too."),
      s("Hepsini blenderda pürüzsüz olana kadar çek ve hemen iç.", "Blend everything until smooth and drink right away.", 1),
    ],
  },
];

const byName = new Map(SEED_FOODS.map((f) => [f.name, f]));

export function ingredientFood(name: string): SeedFood {
  const f = byName.get(name);
  if (!f) throw new Error(`recipe-library: katalogda olmayan malzeme: ${name}`);
  return f;
}

export interface RecipeNutrition {
  /** Bir porsiyonun malzeme ağırlığı (eklenen su hariç) */
  grams: number;
  plantGrams: number;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
  sugar: number;
  sodium: number;
  satFat: number;
}

/** Porsiyon başına besin değerleri. */
export function recipeNutrition(r: LibraryRecipe): RecipeNutrition {
  const n: RecipeNutrition = { grams: 0, plantGrams: 0, kcal: 0, protein: 0, carbs: 0, fat: 0, fiber: 0, sugar: 0, sodium: 0, satFat: 0 };
  for (const it of r.ingredients) {
    const f = ingredientFood(it.food);
    const k = it.grams / 100;
    n.grams += it.grams;
    if (f.category === "fruit" || f.category === "vegetable") n.plantGrams += it.grams;
    n.kcal += f.kcal100 * k;
    n.protein += f.protein100 * k;
    n.carbs += f.carb100 * k;
    n.fat += f.fat100 * k;
    n.fiber += f.fiber100 * k;
    n.sugar += f.sugar100 * k;
    n.sodium += f.sodium100 * k;
    n.satFat += f.satFat100 * k;
  }
  for (const key of Object.keys(n) as (keyof RecipeNutrition)[]) {
    const v = n[key] / r.servings;
    n[key] = key === "kcal" || key === "sodium" || key === "grams" || key === "plantGrams" ? Math.round(v) : Math.round(v * 10) / 10;
  }
  return n;
}

export type AllergenToken = "gluten" | "lactose" | "nuts" | "peanut" | "egg" | "fish" | "shellfish" | "soy" | "sesame";

/** Yulaf çoğunlukla glutenle temaslıdır; etikette aksi yazmıyorsa glutenli sayılır. */
const ALLERGEN_RULES: [RegExp, AllergenToken][] = [
  [/bulgur|makarna|ekmek|yulaf|^un$/i, "gluten"],
  [/süt|kefir|yoğurt|peynir/i, "lactose"],
  [/ceviz|fındık|badem|antep/i, "nuts"],
  [/yer fıstığı/i, "peanut"],
  [/yumurta/i, "egg"],
  [/somon|ton balığı|levrek/i, "fish"],
  [/karides|midye|kalamar/i, "shellfish"],
  [/tofu|soya|edamame/i, "soy"],
  [/tahin/i, "sesame"],
];

export function recipeAllergens(r: LibraryRecipe): AllergenToken[] {
  const out = new Set<AllergenToken>();
  for (const it of r.ingredients) for (const [re, token] of ALLERGEN_RULES) if (re.test(it.food)) out.add(token);
  return [...out];
}

export function recipeDiet(r: LibraryRecipe): "vegan" | "vegetarian" | "any" {
  const foods = r.ingredients.map((it) => ingredientFood(it.food));
  if (!foods.some((f) => excludedByDiet(f, "vegan"))) return "vegan";
  if (!foods.some((f) => excludedByDiet(f, "vegetarian"))) return "vegetarian";
  return "any";
}

/** Kayıt ekranında alerjenler serbest yazılır ("fıstık, süt"); etiketlere çevrilir. */
const ALLERGEN_WORDS: [RegExp, AllergenToken[]][] = [
  [/gluten|buğday|wheat|çölyak|celiac/, ["gluten"]],
  [/süt|laktoz|lactose|milk|dairy|peynir|yoğurt/, ["lactose"]],
  [/yumurta|egg/, ["egg"]],
  [/fıstık|fistik|peanut/, ["peanut", "nuts"]],
  [/fındık|findik|ceviz|badem|kuruyemiş|kuruyemis|nut|almond/, ["nuts"]],
  [/kabuklu|karides|midye|shellfish|shrimp/, ["shellfish"]],
  [/balık|balik|(^|\s)fish/, ["fish"]],
  [/soya|soy/, ["soy"]],
  [/susam|tahin|sesame/, ["sesame"]],
];

/** Profildeki diyet ve alerjenlere uygun mu? */
export function recipeAllowed(
  r: LibraryRecipe,
  profile: { dietPreference?: string | null; allergens?: string | null } | null
): boolean {
  const diet = profile?.dietPreference ?? "any";
  const own = recipeDiet(r);
  if (diet === "vegan" && own !== "vegan") return false;
  if (diet === "vegetarian" && own === "any") return false;
  const avoid = new Set<AllergenToken>(diet === "gluten_free" ? ["gluten"] : []);
  const names = r.ingredients.map((it) => `${it.food} ${ingredientFood(it.food).nameEn}`.toLocaleLowerCase("tr"));
  for (const term of (profile?.allergens ?? "").split(/[,;\n]/).map((a) => a.trim().toLocaleLowerCase("tr"))) {
    if (term.length < 2) continue;
    for (const [re, tokens] of ALLERGEN_WORDS) if (re.test(term)) tokens.forEach((x) => avoid.add(x));
    // Listede olmayan bir yiyecek yazılmışsa (ör. "çilek") malzeme adında aranır.
    if (names.some((n) => n.includes(term))) return false;
  }
  return !recipeAllergens(r).some((a) => avoid.has(a));
}

/** Liste ve ayrıntı ekranının kullandığı, hesaplanmış görünüm. */
export interface LibraryRecipeView extends LibraryRecipe {
  perServing: RecipeNutrition;
  diet: "vegan" | "vegetarian" | "any";
  allergens: AllergenToken[];
  /** Malzemelerin iki dilde adı, `ingredients` sırasıyla */
  ingredientNames: LocaleText[];
}

export function libraryView(r: LibraryRecipe): LibraryRecipeView {
  return {
    ...r,
    perServing: recipeNutrition(r),
    diet: recipeDiet(r),
    allergens: recipeAllergens(r),
    ingredientNames: r.ingredients.map((it) => {
      const f = ingredientFood(it.food);
      // Tarifte çiğ kullanılan yumurta katalogda haşlanmış adıyla durur.
      if (it.food === EGG) return { tr: "Yumurta", en: "Egg" };
      return { tr: f.name.replace(/ \((çiğ|kuru|sade, tam yağlı|orta yağlı)\)/, ""), en: f.nameEn.replace(/ \((raw|dry|cultivated|medium fat, raw)\)/, "") };
    }),
  };
}
