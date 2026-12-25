"use client";
import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { AuthShell } from "../components/auth-shell";
import { API_URL, needsEmailVerification, type AuthUser, apiMessage, authFetch, logout, clearAuthSession } from "../lib/auth-client";
import styles from "./account.module.css";

type Session = { id: string; createdAt: string; expiresAt: string };
export function AccountClient() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [sessions, setSessions] = useState<Session[]>([]);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);
  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const response = await authFetch("/auth/me");
        if (!response.ok) throw new Error("Không thể kiểm tra phiên. Vui lòng đăng nhập lại hoặc thử lại.");
        const profile: AuthUser = await response.json();
        const list = await authFetch("/auth/sessions");
        if (!list.ok) throw new Error("Không thể tải phiên đăng nhập.");
        const items: Session[] = await list.json();
        if (!cancelled) { setUser(profile); setSessions(items); setError(""); }
      } catch (err) { if (!cancelled) setError(err instanceof Error ? err.message : "Không thể kết nối máy chủ."); }
    }
    void load();
    const interval = window.setInterval(() => void load(), 30000);
    window.addEventListener("focus", load);
    return () => { cancelled = true; window.clearInterval(interval); window.removeEventListener("focus", load); };
  }, []);
  async function action(work: () => Promise<void>) {
    setPending(true); setError(""); setMessage("");
    try { await work(); } catch (err) { setError(err instanceof Error ? err.message : "Không thể kết nối máy chủ."); }
    finally { setPending(false); }
  }
  async function resend() {
    const response = await fetch(`${API_URL}/auth/resend-verification`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: user?.email }) });
    const result = await response.json(); if (!response.ok) throw new Error(apiMessage(result));
    setMessage(apiMessage(result));
  }
  async function revoke(id: string) {
    const response = await authFetch(`/auth/sessions/${encodeURIComponent(id)}`, { method: "DELETE" });
    const result = await response.json(); if (!response.ok) throw new Error(apiMessage(result));
    if (id === user?.sessionId) { clearAuthSession(); window.location.replace("/login"); return; }
    setSessions(current => current.filter(item => item.id !== id)); setMessage("Đã thu hồi phiên.");
  }
  function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const fullName = String(data.get("fullName")).trim();
    const phone = String(data.get("phone") ?? "").trim() || null;
    void action(async () => {
      const response = await authFetch("/auth/me", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ fullName, phone }) });
      const result = await response.json(); if (!response.ok) throw new Error(apiMessage(result));
      setUser(current => current ? { ...current, fullName: result.fullName, phone: result.phone } : current); setMessage("Đã lưu thông tin.");
    });
  }
  return <AuthShell mode="login"><div className={`form-content ${styles.account}`}>
    <header className="form-header"><span className="form-kicker">HotpotHub</span><h1 id="auth-title">Tài khoản của bạn</h1><p>Thông tin cá nhân và bảo mật đăng nhập.</p></header>
    <div aria-live="polite">{error && <p className="alert alert-error">{error}</p>}{message && <p className="alert alert-success">{message}</p>}</div>
    {!user ? <p>Đang kiểm tra phiên… <Link href="/login">Đăng nhập</Link></p> : <>
      <p>{user.email} · {user.role}</p>
      {user.emailVerificationRequired !== false && <p>{user.emailVerifiedAt ? "✓ Email đã được xác thực" : "Email chưa xác thực. Vui lòng mở liên kết xác thực mới nhất để sử dụng đặt bàn hoặc Dashboard."}</p>}
      {needsEmailVerification(user) && <button className="primary-button" disabled={pending} onClick={() => void action(resend)}>Gửi email xác thực</button>}
      <form className="auth-form" onSubmit={saveProfile}>
        <div className="field-group">
          <label htmlFor="fullName">Họ và tên</label>
          <div className="input-shell">
            <input key={user.fullName} id="fullName" name="fullName" defaultValue={user.fullName} required minLength={2} maxLength={100} autoComplete="name" />
          </div>
        </div>
        <div className="field-group">
          <label htmlFor="phone">Số điện thoại</label>
          <div className="input-shell">
            <input key={user.phone ?? ""} id="phone" name="phone" type="tel" autoComplete="tel" defaultValue={user.phone ?? ""} placeholder="0912345678 hoặc +84912345678" />
          </div>
        </div>
        <button className="primary-button" disabled={pending}>Lưu thông tin</button>
      </form>
      <nav className={styles.links}><Link href="/change-password">Đổi mật khẩu</Link><Link href="/">Trang chủ</Link>{user.role !== "CUSTOMER" && !needsEmailVerification(user) && <Link href="/dashboard">Mở Dashboard</Link>}</nav>
      <section><h2>Phiên đăng nhập</h2><p>Phiên hết hạn sau 24 giờ. Thu hồi phiên trên thiết bị bạn không sử dụng.</p><ul className={styles.sessions}>{sessions.map(session => <li key={session.id}><div><strong>{session.id === user.sessionId ? "Thiết bị hiện tại" : "Phiên đăng nhập khác"}</strong><small>Bắt đầu: {new Date(session.createdAt).toLocaleString("vi-VN")}</small><small>Hết hạn: {new Date(session.expiresAt).toLocaleString("vi-VN")}</small></div><button disabled={pending} onClick={() => void action(() => revoke(session.id))}>Thu hồi</button></li>)}</ul></section>
      <div className={styles.links}><button disabled={pending} onClick={() => void action(() => logout())}>Đăng xuất</button><button disabled={pending} onClick={() => void action(() => logout(true))}>Đăng xuất tất cả thiết bị</button></div>
    </>}
  </div></AuthShell>;
}
