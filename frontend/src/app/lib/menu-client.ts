export const categoryNames: Record<string, string> = {
  MEAT: "Thịt",
  SEAFOOD: "Hải sản",
  VEGETABLE: "Rau",
  MUSHROOM: "Nấm",
  TOFU: "Đậu phụ",
  NOODLE: "Mì",
  DRINK: "Đồ uống",
  DESSERT: "Tráng miệng",
  SAUCE: "Sốt",
  OTHER: "Khác",
};
export type Food = {
  id: string;
  name: string;
  description: string | null;
  price: number;
  spicyLevel: number;
  isVegetarian: boolean;
  allergens: string[];
  isAvailable: boolean;
  imageId: string | null;
  image?: { altText: string | null } | null;
  category?: string;
  containsSeafood?: boolean;
  minimumBuffetPrice?: number;
  taste?: string;
};
export type Pot = {
  id: string;
  name: string;
  compartmentCount: number;
  surcharge: number;
  isAvailable: boolean;
};
export type Buffet = {
  id: string;
  name: string;
  price: number;
  childPricePercent: number;
  freeBelowHeightCm: number;
  childThroughHeightCm: number;
  includesDrinks: boolean | null;
  includesBroths: boolean | null;
  isAvailable: boolean;
  items: { itemId: string }[];
  broths: { brothId: string }[];
};
export type MenuData = {
  isDemo: boolean;
  categories: string[];
  items: Food[];
  broths: Food[];
  pots: Pot[];
  packages: Buffet[];
};
export const money = (n: number) =>
  new Intl.NumberFormat("vi-VN").format(n) + "đ";
export const normalizeText = (value: string) =>
  value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .toLowerCase();
