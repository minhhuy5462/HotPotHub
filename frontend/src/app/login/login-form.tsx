"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { needsEmailVerification } from "../lib/auth-client";
import type { FormEvent } from "react";
import { useState } from "react";
import { MailIcon } from "../components/field-icons";
import { PasswordField } from "../components/password-field";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001/api";

type Errors = { email?: string; password?: string; form?: string };
type UserRole = "CUSTOMER" | "OWNER" | "STAFF" | "ADMIN";
type LoginResult = {
  accessToken?: string;
  user?: { role: UserRole; email: string; fullName: string; emailVerifiedAt: string | null; emailVerificationRequired?: boolean };
  message?: string | string[];
};

export function LoginForm() {
  const router = useRouter();
  const [errors, setErrors] = useState<Errors>({});
  const [pending, setPending] = useState(false);
  const [success, setSuccess] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const email = String(data.get("email") ?? "").trim().toLowerCase();
    const password = String(data.get("password") ?? "");
    const nextErrors: Errors = {};
    if (!/^\S+@\S+\.\S+$/.test(email)) nextErrors.email = "Nhập địa chỉ email hợp lệ.";
    if (!password) nextErrors.password = "Nhập mật khẩu của bạn.";
    if (Object.keys(nextErrors).length) { setErrors(nextErrors); requestAnimationFrame(() => form.querySelector<HTMLElement>("[aria-invalid='true']")?.focus()); return; }

    setPending(true); setErrors({}); setSuccess("");
    try {
      const response = await fetch(`${API_URL}/auth/login`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, password }) });
      const result = await response.json() as LoginResult;
      if (!response.ok || !result.accessToken || !result.user) throw new Error(Array.isArray(result.message) ? result.message[0] : result.message || "Không thể đăng nhập. Hãy thử lại.");
      const remember = data.get("remember") === "on";
      const selectedStorage = remember ? localStorage : sessionStorage;
      const otherStorage = remember ? sessionStorage : localStorage;
      otherStorage.removeItem("hotpothub_access_token");
      otherStorage.removeItem("hotpothub_user");
      selectedStorage.setItem("hotpothub_access_token", result.accessToken);
      selectedStorage.setItem("hotpothub_user", JSON.stringify(result.user));
      setSuccess("Đăng nhập thành công. Chào mừng bạn trở lại HotpotHub!"); form.reset();
      const next = new URLSearchParams(window.location.search).get("next");
      const safeNext = next?.startsWith("/") && !next.startsWith("//") && !next.includes("\\") && new URL(next, window.location.origin).origin === window.location.origin ? next : null;
      const isManagementRole = ["ADMIN", "OWNER", "STAFF"].includes(result.user.role);
      const destination = isManagementRole
        ? safeNext?.startsWith("/dashboard") ? safeNext : "/dashboard"
        : safeNext && !safeNext.startsWith("/dashboard") ? safeNext : "/";
      router.replace(needsEmailVerification(result.user) ? "/account" : destination);
    } catch (error) { setPending(false); setErrors({ form: error instanceof Error ? error.message : "Không thể kết nối máy chủ. Hãy thử lại." }); }
  }

  return (
    <div className="form-content">
      <header className="form-header"><span className="form-kicker">Chào mừng trở lại</span><h1 id="auth-title">Đăng Nhập</h1><p>Tiếp tục hành trình ẩm thực lẩu của bạn tại HotpotHub</p></header>
      <form className="auth-form" onSubmit={handleSubmit} noValidate>
        <div className="field-group"><label htmlFor="email">Email</label><div className={`input-shell ${errors.email ? "input-error" : ""}`}><MailIcon/><input id="email" name="email" type="email" inputMode="email" autoComplete="email" spellCheck={false} placeholder="ban@example.com…" aria-invalid={Boolean(errors.email)} aria-describedby={errors.email ? "email-error" : undefined}/></div>{errors.email && <p id="email-error" className="field-error">{errors.email}</p>}</div>
        <PasswordField id="password" name="password" label="Mật khẩu" placeholder="Nhập mật khẩu…" autoComplete="current-password" error={errors.password}/>
        <label className="check-label"><input name="remember" type="checkbox"/><span>Ghi nhớ đăng nhập</span></label>
        <div className="form-status" aria-live="polite">{errors.form && <p className="alert alert-error">{errors.form}</p>}{success && <p className="alert alert-success">{success}</p>}</div>
        <button className="primary-button" type="submit" disabled={pending}>{pending ? <><span className="spinner" aria-hidden="true"/>Đang Đăng Nhập…</> : "Đăng Nhập"}</button>
      </form>
      <p className="form-switch">Chưa có tài khoản? <Link href="/register">Tạo tài khoản</Link></p>
      <p className="form-switch"><Link href="/forgot-password">Quên mật khẩu?</Link></p>
      <p className="form-switch"><Link href="/account">Quản lý tài khoản và phiên đăng nhập</Link></p>
    </div>
  );
}
