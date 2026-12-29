import {
  Apple, Banana, Bean, Beef, Beer, CakeSlice, Candy, Carrot, Cherry, Citrus, Coffee, Cookie, CookingPot, Croissant, CupSoda, Dessert,
  Donut, Drumstick, Egg, EggFried, Fish, Grape, Ham, Hamburger, IceCreamCone, LeafyGreen, Milk, Nut, Pizza, Popcorn, Salad, Sandwich,
  Shrimp, Soup, Utensils, Wheat, Wine, type LucideIcon,
} from "lucide-react";
import type { FoodIconKind } from "@/lib/vision/labels";
import { cn } from "@/lib/utils";

const RED = "from-red-400 to-red-600";
const ORANGE = "from-orange-400 to-orange-600";
const AMBER = "from-amber-400 to-amber-600";
const GREEN = "from-green-500 to-green-700";
const BROWN = "from-[#b9824f] to-[#7a4a24]";
const BLUE = "from-sky-400 to-sky-600";
const PINK = "from-pink-400 to-pink-600";
const PURPLE = "from-purple-400 to-purple-700";

const ICONS: Record<FoodIconKind, [LucideIcon, string]> = {
  apple: [Apple, RED],
  banana: [Banana, AMBER],
  bean: [Bean, BROWN],
  beer: [Beer, AMBER],
  burger: [Hamburger, ORANGE],
  cake: [CakeSlice, PINK],
  candy: [Candy, PINK],
  carrot: [Carrot, ORANGE],
  cherry: [Cherry, RED],
  chicken: [Drumstick, ORANGE],
  citrus: [Citrus, ORANGE],
  coldDrink: [CupSoda, RED],
  cookie: [Cookie, BROWN],
  dairy: [Milk, BLUE],
  dessert: [Dessert, PINK],
  donut: [Donut, PINK],
  egg: [Egg, AMBER],
  eggFried: [EggFried, AMBER],
  fish: [Fish, BLUE],
  fruit: [Cherry, PINK],
  grain: [Wheat, AMBER],
  grape: [Grape, PURPLE],
  ham: [Ham, RED],
  hotDrink: [Coffee, BROWN],
  iceCream: [IceCreamCone, PINK],
  meat: [Beef, RED],
  nut: [Nut, BROWN],
  olive: [Cherry, GREEN],
  pasta: [Soup, AMBER],
  pastry: [Croissant, BROWN],
  pizza: [Pizza, ORANGE],
  plate: [Utensils, GREEN],
  popcorn: [Popcorn, AMBER],
  salad: [Salad, GREEN],
  sandwich: [Sandwich, BROWN],
  seafood: [Shrimp, ORANGE],
  soup: [Soup, ORANGE],
  stew: [CookingPot, BROWN],
  tomato: [Cherry, RED],
  vegetable: [LeafyGreen, GREEN],
  wine: [Wine, PURPLE],
  wrap: [Sandwich, ORANGE],
};

/** Yiyecek türüne göre renklenen simge karosu. */
export function FoodIcon({ kind, className }: { kind: FoodIconKind; className?: string }) {
  const [Icon, tone] = ICONS[kind];
  return (
    <span className={cn("grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br text-white shadow-sm", tone, className)} aria-hidden>
      <Icon className="h-5 w-5" strokeWidth={2} />
    </span>
  );
}
