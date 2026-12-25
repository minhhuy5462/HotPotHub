import { API_URL } from "./auth-client";
export type Media = { id: string; altText: string | null; byteSize?: number };
export type Content = {
  id: string;
  kind: "BANNER" | "OFFER";
  title: string;
  body: string;
  badge: string;
  imageId: string | null;
  position: number;
  isPublished: boolean;
  image?: Media | null;
};
export type Restaurant = {
  id: string;
  name: string;
  description: string;
  address: string;
  phone: string;
  email: string;
  openTime: string;
  closeTime: string;
  policies: string;
  isDemo: boolean;
  updatedAt: string;
  closures: { id: string; startsAt: string; endsAt: string; reason: string }[];
  content: Content[];
  packages: {
    id: string;
    name: string;
    price: number;
    childPricePercent: number;
  }[];
  broths: {
    id: string;
    name: string;
    description: string | null;
    spicyLevel: number;
  }[];
};
export const mediaUrl = (id: string) =>
  `${API_URL}/media/${encodeURIComponent(id)}`;
