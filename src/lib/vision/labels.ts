/** Yiyecek simgesi türü; çizimler components/kaloriai/food-icon.tsx içinde. */
export type FoodIconKind =
  | "apple"
  | "banana"
  | "bean"
  | "beer"
  | "burger"
  | "cake"
  | "candy"
  | "carrot"
  | "cherry"
  | "chicken"
  | "citrus"
  | "coldDrink"
  | "cookie"
  | "dairy"
  | "dessert"
  | "donut"
  | "egg"
  | "eggFried"
  | "fish"
  | "fruit"
  | "grain"
  | "grape"
  | "ham"
  | "hotDrink"
  | "iceCream"
  | "meat"
  | "nut"
  | "olive"
  | "pasta"
  | "pastry"
  | "pizza"
  | "plate"
  | "popcorn"
  | "salad"
  | "sandwich"
  | "seafood"
  | "soup"
  | "stew"
  | "tomato"
  | "vegetable"
  | "wine"
  | "wrap";

/**
 * Yerli Görü Motoru'nun tanıdığı yiyecekler.
 *
 * Sıra, modelin çıktı sırasıdır (public/models/food-v1.onnx): model yeniden
 * eğitilmeden sıra değiştirilemez. Adlar katalogdaki SEED adlarıyla birebirdir.
 */
export const FOOD_LABELS: readonly { name: string; icon: FoodIconKind }[] = [
  { name: "Mercimek Çorbası", icon: "soup" },
  { name: "Domates Çorbası", icon: "tomato" },
  { name: "Tavuk Çorbası", icon: "soup" },
  { name: "Kuru Fasulye", icon: "bean" },
  { name: "Nohut Yemeği", icon: "bean" },
  { name: "Haşlanmış Mercimek", icon: "bean" },
  { name: "Beyaz Pilav", icon: "grain" },
  { name: "İç Pilav", icon: "grain" },
  { name: "Bulgur Pilavı", icon: "grain" },
  { name: "Makarna (pişmiş)", icon: "pasta" },
  { name: "Noodle", icon: "pasta" },
  { name: "Mantı", icon: "pasta" },
  { name: "Adana Kebap", icon: "meat" },
  { name: "Izgara Köfte", icon: "meat" },
  { name: "Şiş Tavuk", icon: "chicken" },
  { name: "Et Döner", icon: "wrap" },
  { name: "Izgara Dana Biftek", icon: "meat" },
  { name: "Kuzu Pirzola", icon: "meat" },
  { name: "Izgara Tavuk But", icon: "chicken" },
  { name: "Tavuk Kanat (Izgara)", icon: "chicken" },
  { name: "Izgara Tavuk Göğsü", icon: "chicken" },
  { name: "Kızarmış Tavuk", icon: "chicken" },
  { name: "Sosis", icon: "ham" },
  { name: "Pastırma", icon: "ham" },
  { name: "Izgara Somon", icon: "fish" },
  { name: "Izgara Levrek", icon: "fish" },
  { name: "Haşlanmış Karides", icon: "seafood" },
  { name: "Haşlanmış Midye", icon: "seafood" },
  { name: "Izgara Kalamar", icon: "seafood" },
  { name: "Etli Güveç", icon: "stew" },
  { name: "Körili Tavuk", icon: "stew" },
  { name: "Musakka", icon: "vegetable" },
  { name: "Sahanda Yumurta", icon: "eggFried" },
  { name: "Yumurta (haşlanmış)", icon: "egg" },
  { name: "Menemen", icon: "eggFried" },
  { name: "Omlet", icon: "eggFried" },
  { name: "Domates", icon: "tomato" },
  { name: "Salatalık", icon: "vegetable" },
  { name: "Havuç", icon: "carrot" },
  { name: "Brokoli", icon: "vegetable" },
  { name: "Karnabahar", icon: "vegetable" },
  { name: "Mantar", icon: "vegetable" },
  { name: "Mısır (haşlanmış)", icon: "grain" },
  { name: "Bezelye", icon: "bean" },
  { name: "Patlıcan", icon: "vegetable" },
  { name: "Kabak", icon: "vegetable" },
  { name: "Soğan", icon: "vegetable" },
  { name: "Yeşil Biber", icon: "vegetable" },
  { name: "Avokado", icon: "vegetable" },
  { name: "Karışık Salata", icon: "salad" },
  { name: "Kumpir", icon: "vegetable" },
  { name: "Patates Püresi", icon: "vegetable" },
  { name: "Muz", icon: "banana" },
  { name: "Elma", icon: "apple" },
  { name: "Portakal", icon: "citrus" },
  { name: "Karpuz", icon: "fruit" },
  { name: "Kavun", icon: "fruit" },
  { name: "Şeftali", icon: "fruit" },
  { name: "Kiraz", icon: "cherry" },
  { name: "Kayısı", icon: "fruit" },
  { name: "İncir", icon: "fruit" },
  { name: "Üzüm", icon: "grape" },
  { name: "Nar", icon: "fruit" },
  { name: "Çilek", icon: "cherry" },
  { name: "Kivi", icon: "fruit" },
  { name: "Ananas", icon: "fruit" },
  { name: "Armut", icon: "apple" },
  { name: "Mango", icon: "fruit" },
  { name: "Limon", icon: "citrus" },
  { name: "Yoğurt (sade, tam yağlı)", icon: "dairy" },
  { name: "Cacık", icon: "dairy" },
  { name: "Beyaz Peynir", icon: "dairy" },
  { name: "Kaşar Peyniri", icon: "dairy" },
  { name: "Çay (sade)", icon: "hotDrink" },
  { name: "Türk Kahvesi (sade)", icon: "hotDrink" },
  { name: "Sütlü Kahve (Latte)", icon: "hotDrink" },
  { name: "Kola", icon: "coldDrink" },
  { name: "Limonata", icon: "citrus" },
  { name: "Portakal Suyu (Taze)", icon: "citrus" },
  { name: "Ayran", icon: "dairy" },
  { name: "Bira", icon: "beer" },
  { name: "Kırmızı Şarap", icon: "wine" },
  { name: "Pizza (Margarita)", icon: "pizza" },
  { name: "Hamburger", icon: "burger" },
  { name: "Patates Kızartması", icon: "burger" },
  { name: "Lahmacun", icon: "pizza" },
  { name: "Karışık Tost", icon: "sandwich" },
  { name: "Sandviç", icon: "sandwich" },
  { name: "Tavuk Dürüm", icon: "wrap" },
  { name: "Beyaz Ekmek", icon: "sandwich" },
  { name: "Tam Buğday Ekmek", icon: "sandwich" },
  { name: "Simit", icon: "pastry" },
  { name: "Kruvasan", icon: "pastry" },
  { name: "Poğaça", icon: "pastry" },
  { name: "Peynirli Börek", icon: "pastry" },
  { name: "Gözleme", icon: "pizza" },
  { name: "Zeytinyağlı Yaprak Sarma", icon: "vegetable" },
  { name: "Etli Biber Dolması", icon: "vegetable" },
  { name: "Hummus", icon: "soup" },
  { name: "Muhammara", icon: "plate" },
  { name: "Falafel", icon: "plate" },
  { name: "Patates Cipsi", icon: "vegetable" },
  { name: "Patlamış Mısır", icon: "popcorn" },
  { name: "Kraker", icon: "cookie" },
  { name: "Çikolata (Sütlü)", icon: "candy" },
  { name: "Baklava", icon: "dessert" },
  { name: "Künefe", icon: "dessert" },
  { name: "Sütlaç", icon: "dessert" },
  { name: "Lokum", icon: "candy" },
  { name: "Lokma", icon: "donut" },
  { name: "Dondurma (Vanilyalı)", icon: "iceCream" },
  { name: "Kek", icon: "cake" },
  { name: "Yaş Pasta", icon: "cake" },
  { name: "Cheesecake", icon: "cake" },
  { name: "Brownie", icon: "candy" },
  { name: "Kurabiye", icon: "cookie" },
  { name: "Donut", icon: "donut" },
  { name: "Pankek", icon: "cake" },
  { name: "Waffle", icon: "cookie" },
  { name: "Muffin", icon: "cake" },
  { name: "Sushi", icon: "fish" },
  { name: "Badem", icon: "nut" },
  { name: "Ceviz", icon: "nut" },
  { name: "Yer Fıstığı", icon: "nut" },
  { name: "Fındık", icon: "nut" },
  { name: "Antep Fıstığı", icon: "nut" },
  { name: "Yeşil Zeytin", icon: "olive" },
  { name: "Bal", icon: "dessert" },
  { name: "Yulaf Ezmesi", icon: "grain" },
  { name: "Kahvaltılık Gevrek", icon: "grain" },
];

export function iconFor(name: string): FoodIconKind {
  return FOOD_LABELS.find((l) => l.name === name)?.icon ?? "plate";
}
