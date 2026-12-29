/**
 * Tarif fotoğrafları (public/recipes): gerçek yemek fotoğrafları, Open Images V7'den.
 * Hepsi orada CC BY 2.0 olarak listelenir; kırpılıp küçültüldü. Lisans, fotoğrafçının
 * adını ve kaynağı göstermeyi şart koşar: bu kayıt silinmemeli.
 * Tarifin birebir kendisi değil, benzer yemeklerdir.
 */
export interface RecipePhoto {
  title: string;
  author: string;
  source: string;
}

export const PHOTO_LICENSE_URL = "https://creativecommons.org/licenses/by/2.0/";

export const RECIPE_PHOTOS: Record<string, RecipePhoto> = {
  "sebzeli-menemen": { title: "Shakshuka @ Omelegg @ Amsterdam", author: "Guilhem Vellut", source: "https://www.flickr.com/photos/o_0/16998011278" },
  "muzlu-yulaf": { title: "oatmeal with banana", author: "Chris Phan", source: "https://www.flickr.com/photos/functoruser/2276800807" },
  "cilekli-chia": { title: "Strawberry Lemonade Ice Cream Parfaits in bowl with spoon on a paper towel", author: "Shari's Berries", source: "https://www.flickr.com/photos/sharisberries/20061889365" },
  "ispanakli-lorlu-omlet": { title: "Mmm...spinach feta frittata", author: "jeffreyw", source: "https://www.flickr.com/photos/jeffreyww/5182567699" },
  "avokadolu-ekmek": { title: "poached eggs with avocado and toast", author: "Stacy Spensley", source: "https://www.flickr.com/photos/notahipster/4532239153" },
  "sebzeli-mercimek": { title: "Red lentil, tomato and chevre soup", author: "Pauline Mak", source: "https://www.flickr.com/photos/__my__photos/5716978781" },
  "brokoli-corbasi": { title: "green curry of broccoli soup-2", author: "jules", source: "https://www.flickr.com/photos/stone-soup/6705857781" },
  "tavuklu-sebze-corbasi": { title: "Day 25 - Coconut Chicken Curry Soup", author: "Jason Sandeman", source: "https://www.flickr.com/photos/jasonsandeman/5390262121" },
  "firinda-somon": { title: "Roasted Salmon with Capers and Creamed Chard", author: "Naotake Murayama", source: "https://www.flickr.com/photos/naotakem/4088119214" },
  "tavuklu-kinoa": { title: "Mysterious Quinoa Salad Grilled Chicken August 15, 20112", author: "Steven Depolo", source: "https://www.flickr.com/photos/stevendepolo/6087131046" },
  "zeytinyagli-fasulye": { title: "Learning to make saltimbocca with @sarahgraves on the date night!!", author: "Franklin Graves", source: "https://www.flickr.com/photos/27646542@N03/7707956718" },
  "havuclu-pirasa": { title: "Carrots, leeks and onions", author: "Ruth Hartnup", source: "https://www.flickr.com/photos/ruthanddave/2338721989" },
  "firinda-kofte": { title: "Ju Ju's Shizitou (Lion's Head Meatballs)", author: "Gary Stevens", source: "https://www.flickr.com/photos/garysoup/5749864268" },
  "kiymali-kabak": { title: "buttery zucchini with ground beef-2", author: "jules", source: "https://www.flickr.com/photos/stone-soup/10585682206" },
  "nohutlu-ispanak": { title: "Quick Chickpea Stew with Swiss Chard and Tomatoes", author: "Rooey202", source: "https://www.flickr.com/photos/rooey/4919326955" },
  "tavuklu-bulgur": { title: "Lunch today", author: "Jose Camões Silva", source: "https://www.flickr.com/photos/josecamoessilva/16319245437" },
  "ton-makarna": { title: "Sicilian Tuna Fusilli - oh so good! #italian #food #foodie #foodporn #pasta", author: "Lim Ashley", source: "https://www.flickr.com/photos/ashleyt/13666203605" },
  "mantarli-tavuk": { title: "Chicken Marsala served", author: "Anthony Quintano", source: "https://www.flickr.com/photos/quintanomedia/2437052961" },
  "barbunya-pilaki": { title: "Baked beans on the stove", author: "Lee Coursey", source: "https://www.flickr.com/photos/leeco/490549983" },
  "cevizli-domates-salatasi": { title: "Chilean Tomato & Onion Salad Ensalada Chilena Annie 50th Birthday Party December 17, 2011 4", author: "Steven Depolo", source: "https://www.flickr.com/photos/stevendepolo/6546676053" },
  "nohut-salatasi": { title: "Breakfast: chickpeas with red and green pepper, chia seeds and Italian herbs, in a honey lemon dressing. #vegan", author: "Gaurav Mishra", source: "https://www.flickr.com/photos/gauravonomics/13022262453" },
  "ton-salata": { title: "Salade Niçoise", author: "Jessica Spengler", source: "https://www.flickr.com/photos/wordridden/509938515" },
  "mercimek-salatasi": { title: "Lentil Salad with Peas and Green Beans", author: "Rooey202", source: "https://www.flickr.com/photos/rooey/6087449978" },
  "havuclu-humus": { title: "hummus-plate", author: "Serene Vannoy", source: "https://www.flickr.com/photos/serenejournal/2051489181" },
  "muzlu-yulaf-kurabiye": { title: "Oatmeal Cinnamon Chip Cookies", author: "slgckgc", source: "https://www.flickr.com/photos/slgc/5082175373" },
  "elmali-yogurt": { title: "16103443884_d3509dd7fe_k", author: "Elin Schönfelder", source: "https://www.flickr.com/photos/eliinsch/16103492804" },
  "cilekli-kefir": { title: "Avocado Smoothie with honey and pistachio", author: "insatiablemunch", source: "https://www.flickr.com/photos/insatiablemunchies/16284456897" },
};
