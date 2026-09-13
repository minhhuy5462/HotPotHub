export type AppRole = "CUSTOMER" | "OWNER" | "STAFF" | "ADMIN";

export type AuthUser = {
  id: string;
  email: string;
  role: AppRole;
};

export const API_URL =
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001/api";

export function getAccessToken() {
  if (typeof window === "undefined") return null;
  return (
    window.localStorage.getItem("hotpothub_access_token") ??
    window.sessionStorage.getItem("hotpothub_access_token")
  );
}

export function clearAuthSession() {
  if (typeof window === "undefined") return;
  for (const storage of [window.localStorage, window.sessionStorage]) {
    storage.removeItem("hotpothub_access_token");
    storage.removeItem("hotpothub_user");
  }
}
