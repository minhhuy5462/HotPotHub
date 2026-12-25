"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { API_URL, apiMessage, authFetch, clearAuthSession } from "../lib/auth-client";
import { AuthShell } from "./auth-shell";
import { PasswordField } from "./password-field";

type Mode = "forgot-password" | "reset-password" | "verify-email" | "resend-verification" | "change-password";
const titles: Record<Mode, string> = {
  "forgot-password": "Quên mật khẩu", "reset-password": "Đặt lại mật khẩu",
  "verify-email": "Xác thực email", "resend-verification": "Gửi lại email xác thực", "change-password": "Đổi mật khẩu",
};
export function SecurityForm({ mode }: { mode: Mode }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [verificationRequired, setVerificationRequired] = useState<boolean | null>(null);
  const isVerification = mode === "verify-email" || mode === "resend-verification";
  useEffect(() => {
    if (!isVerification) return;
    let active = true;
    fetch(`${API_URL}/auth/config`, { cache: "no-store" })
      .then(async response => {
        if (!response.ok) throw new Error("Không thể kiểm tra trạng thái xác thực email. Vui lòng tải lại trang.");
        const result = await response.json() as { emailVerificationRequired: boolean };
        if (active) setVerificationRequired(result.emailVerificationRequired);
      })
      .catch(() => { if (active) setError("Không thể kiểm tra trạng thái xác thực email. Vui lòng tải lại trang."); });
    return () => { active = false; };
  }, [isVerification]);
  const needsEmail = mode === "forgot-password" || mode === "resend-verification";
  const needsPassword = mode === "reset-password" || mode === "change-password";
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    setError(""); setMessage("");
    const body: Record<string, string> = {};
    if (needsEmail) body.email = String(data.get("email")).trim().toLowerCase();
    if (needsPassword) {
      body.password = String(data.get("password"));
      if (body.password !== data.get("confirmPassword")) { setError("Mật khẩu xác nhận không khớp."); return; }
      if (!/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}$/.test(body.password) || new TextEncoder().encode(body.password).length > 72) {
        setError("Mật khẩu cần ít nhất 8 ký tự, chữ hoa, chữ thường, chữ số; tối đa 72 byte."); return;
      }
    }
    if (mode === "change-password") body.currentPassword = String(data.get("currentPassword"));
    if (mode === "reset-password" || mode === "verify-email") {
      body.token = new URLSearchParams(window.location.hash.slice(1)).get("token") ?? "";
      if (!/^[a-f0-9]{64}$/.test(body.token)) { setError("Thiếu liên kết hợp lệ. Hãy mở liên kết mới nhất trong email."); return; }
    }
    setPending(true);
    try {
      const options = { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) };
      const response = mode === "change-password" ? await authFetch(`/auth/${mode}`, options) : await fetch(`${API_URL}/auth/${mode}`, options);
      const result = await response.json();
      if (!response.ok) throw new Error(apiMessage(result));
      setMessage(apiMessage(result)); form.reset();
      if (mode === "reset-password" || mode === "verify-email") window.history.replaceState(null, "", window.location.pathname);
      if (needsPassword) clearAuthSession();
    } catch (err) { setError(err instanceof Error ? err.message : "Không thể kết nối máy chủ."); }
    finally { setPending(false); }
  }
  return <AuthShell mode="login"><div className="form-content">
    <header className="form-header"><span className="form-kicker">Bảo mật tài khoản</span><h1 id="auth-title">{titles[mode]}</h1>
      <p>{isVerification && verificationRequired !== true ? verificationRequired === false ? "Xác thực email đang tạm dừng. Bạn có thể tiếp tục sử dụng tài khoản." : error || "Đang kiểm tra trạng thái xác thực email…" : needsEmail ? "Nhập email của bạn để nhận hướng dẫn. Nếu chưa thấy thư, kiểm tra thư rác hoặc gửi lại sau." : mode === "verify-email" ? "Nhấn xác nhận để sử dụng liên kết trong email." : "Sau khi đổi mật khẩu, tất cả phiên đăng nhập sẽ được thu hồi."}</p></header>
    {(!isVerification || verificationRequired === true) && <form className="auth-form" onSubmit={submit}>
      {needsEmail && <div className="field-group"><label htmlFor="security-email">Email</label><div className="input-shell"><input id="security-email" name="email" type="email" autoComplete="email" maxLength={255} required /></div></div>}
      {mode === "change-password" && <PasswordField id="currentPassword" name="currentPassword" label="Mật khẩu hiện tại" placeholder="Nhập mật khẩu hiện tại" autoComplete="current-password" />}
      {needsPassword && <><PasswordField id="password" name="password" label="Mật khẩu mới" placeholder="Ít nhất 8 ký tự" autoComplete="new-password" /><PasswordField id="confirmPassword" name="confirmPassword" label="Xác nhận mật khẩu mới" placeholder="Nhập lại mật khẩu" autoComplete="new-password" /></>}
      <div className="form-status" aria-live="polite">{error && <p className="alert alert-error">{error}</p>}{message && <p className="alert alert-success">{message}</p>}</div>
      <button className="primary-button" disabled={pending || (!!message && !needsEmail)} type="submit">{pending ? "Đang xử lý…" : "Xác nhận"}</button>
    </form>}
    <p className="form-switch"><Link href="/login">Đăng nhập</Link> · <Link href="/account">Tài khoản</Link></p>
    {(mode === "reset-password" || (mode === "verify-email" && verificationRequired === true)) && <p className="form-switch"><Link href={mode === "reset-password" ? "/forgot-password" : "/resend-verification"}>Yêu cầu liên kết mới</Link></p>}
  </div></AuthShell>;
}
