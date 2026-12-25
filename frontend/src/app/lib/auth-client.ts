export type AppRole = "CUSTOMER" | "OWNER" | "STAFF" | "ADMIN";

export type AuthUser = {
  id: string;
  email: string;
  role: AppRole;
  fullName: string;
  phone: string | null;
  emailVerifiedAt: string | null;
  emailVerificationRequired?: boolean;
  sessionId: string;
  expiresAt: string;
};

export function needsEmailVerification(user: Pick<AuthUser, "emailVerifiedAt" | "emailVerificationRequired">) {
  return user.emailVerificationRequired !== false && !user.emailVerifiedAt;
}

export const API_URL =
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001/api";

export function getAccessToken() {
  if (typeof window === "undefined") return null;
  return (
    window.localStorage.getItem("hotpothub_access_token") ??
    window.sessionStorage.getItem("hotpothub_access_token")
  );
}

export async function authFetch(path: string, options: RequestInit = {}) {
  const token = getAccessToken();
  const headers = new Headers(options.headers);
  if (token) headers.set("Authorization", `Bearer ${token}`);
  const response = await fetch(`${API_URL}${path}`, { ...options, headers, cache: "no-store" });
  if (response.status === 401 && token === getAccessToken()) {
    clearAuthSession();
    window.location.replace(`/login?next=${encodeURIComponent(window.location.pathname)}`);
  }
  return response;
}

// Share only pending checks for the same session. Never cache permissions.
let checking: { token: string; promise: Promise<AuthUser> } | undefined;

export function checkSession(): Promise<AuthUser> {
  const token = getAccessToken();
  if (!token) {
    window.location.replace("/login?next=" + encodeURIComponent(window.location.pathname));
    return Promise.reject(new Error("Vui lòng đăng nhập lại."));
  }
  if (checking?.token === token) return checking.promise;
  const promise = (async () => {
    try {
      const response = await authFetch("/auth/me", { signal: AbortSignal.timeout(5000) });
      if (!response.ok) throw new Error("Không thể xác thực phiên đăng nhập.");
      const user: AuthUser = await response.json();
      if (getAccessToken() !== token) throw new Error("Phiên đăng nhập đã thay đổi.");
      return user;
    } finally {
      if (checking?.token === token) checking = undefined;
    }
  })();
  checking = { token, promise };
  return promise;
}

export async function logout(all = false) {
  const response = await authFetch(all ? "/auth/logout-all" : "/auth/logout", { method: "POST" });
  if (!response.ok && response.status !== 401) throw new Error("Chưa thể thu hồi phiên. Vui lòng thử lại.");
  clearAuthSession();
  window.location.replace("/login");
}

export function apiMessage(result: { message?: string | string[] }, fallback = "Không thể thực hiện yêu cầu.") {
  return Array.isArray(result.message) ? result.message.join(" ") : result.message || fallback;
}

export function clearAuthSession() {
  if (typeof window === "undefined") return;
  for (const storage of [window.localStorage, window.sessionStorage]) {
    storage.removeItem("hotpothub_access_token");
    storage.removeItem("hotpothub_user");
  }
}
