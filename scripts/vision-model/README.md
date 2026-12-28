# Yerli görü motorunun modeli

`public/models/food-v1.onnx` (6,6 MB) fotoğraftaki yiyeceği tarayıcıda tanır.
Gövde ImageNet ile ön eğitilmiş EfficientNetV2-B0'dır (Keras Applications); son
blokları ve sınıflandırıcısı burada 130 yiyecek + "yemek değil" için eğitildi.

## Ölçüm

Eğitimde fotoğrafı hiç bulunmayan kişilerin çektiği 4.210 yemek fotoğrafı:

| | Eski motor (renk imzası) | Yeni motor |
|---|---|---|
| İlk tahmin doğru | %1,9 | %71 |
| Doğru yemek ilk üçte | %4,5 | %86 |
| Yemek olmayan 242 fotoğrafı ayırma | %0 | %79 |

- Eski motorun yalnızca tanıdığı yemeklerde oranı %2,9 / %7,0'dı.
- Yeni motor sütunu küçültme öncesi modeldir. Yayınlanan küçültülmüş dosya her dört
  fotoğraftan birinde ölçüldü: %71,5 / %86,7 (aynı fotoğraflarda küçültmesiz %72,2 / %86,3).
- "Emin" sayılan (≥ %45) tahminler fotoğrafların %75'i, bunların isabeti %82.
- Zayıf kalanlar: künefe, baklava, sarma, dolma, lokum, cacık, hummus. Bu sınıflarda
  eğitim için en çok 60 kadar fotoğraf vardı.
- Porsiyon: fotoğraftan gram çıkarılmaz. Eski "tabak doluluğu", Nutrition5k'daki 465
  tartılmış tabakta gerçek gramla ilişkisizdi (r = 0,04).

## Yeniden eğitme

Depo kökünden, `work/oi/` içine Open Images V7 `oidv7-class-descriptions.csv` ve
`{train,val,test}.pos.csv` (insan onaylı etiketlerden `Confidence` = 1 satırları),
`work/meta.csv` içine `image_ids_and_rotation.csv`'nin seçilen satırları konur.
Sonra `1_sec.py` … `8_olc.py` sırayla çalıştırılır (`5_egit.py 12`: 12 tur, 4 çekirdekte
yaklaşık 20 dakika). `classes.py` sırası değişirse `src/lib/vision/labels.ts` de aynı
sıraya getirilmeli ve model dosyasına yeni sürüm adı verilmelidir.

## Kaynaklar

- Fotoğraflar ve etiketler: Open Images V7. Fotoğraflar CC BY 2.0, etiketler CC BY 4.0
  olarak listelenir.
- `public/ort`: ONNX Runtime Web 1.31.1, MIT, © Microsoft Corporation.
