"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { MailIcon, PhoneIcon, UserIcon } from "../components/field-icons";
import { PasswordField } from "../components/password-field";
import { clearAuthSession, needsEmailVerification, type AuthUser } from "../lib/auth-client";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001/api";
type Errors = Partial<Record<"fullName" | "email" | "phone" | "password" | "confirmPassword" | "terms" | "form", string>>;

export function RegisterForm() {
  const [errors, setErrors] = useState<Errors>({});
  const [pending, setPending] = useState(false);
  const [success, setSuccess] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); const form = event.currentTarget; const data = new FormData(form);
    const fullName = String(data.get("fullName") ?? "").trim(); const email = String(data.get("email") ?? "").trim().toLowerCase(); const phone = String(data.get("phone") ?? "").trim(); const password = String(data.get("password") ?? ""); const confirmPassword = String(data.get("confirmPassword") ?? "");
    const nextErrors: Errors = {};
    if (fullName.length < 2) nextErrors.fullName = "Họ và tên cần ít nhất 2 ký tự.";
    if (!/^\S+@\S+\.\S+$/.test(email)) nextErrors.email = "Nhập địa chỉ email hợp lệ.";
    if (phone && !/^(0|\+84)\d{9}$/.test(phone)) nextErrors.phone = "Dùng định dạng 0912345678 hoặc +84912345678.";
    if (!/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,72}$/.test(password)) nextErrors.password = "Cần 8–72 ký tự, gồm chữ hoa, chữ thường và chữ số.";
    if (confirmPassword !== password) nextErrors.confirmPassword = "Mật khẩu xác nhận chưa trùng khớp.";
    if (data.get("terms") !== "on") nextErrors.terms = "Bạn cần đồng ý điều khoản để tạo tài khoản.";
    if (Object.keys(nextErrors).length) { setErrors(nextErrors); requestAnimationFrame(() => form.querySelector<HTMLElement>("[aria-invalid='true']")?.focus()); return; }
    setPending(true); setErrors({}); setSuccess("");
    try {
      const response = await fetch(`${API_URL}/auth/register`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ fullName, email, phone: phone || undefined, password }) });
      const result = await response.json() as { accessToken?: string; user: AuthUser; message?: string | string[] };
      if (!response.ok || !result.accessToken) throw new Error(Array.isArray(result.message) ? result.message[0] : result.message || "Không thể tạo tài khoản. Hãy thử lại.");
      clearAuthSession();
      sessionStorage.setItem("hotpothub_access_token", result.accessToken); setSuccess(needsEmailVerification(result.user) ? "Tạo tài khoản thành công. Vui lòng mở email xác thực trước khi đặt bàn." : "Tạo tài khoản thành công. Bạn có thể đặt bàn ngay."); form.reset();
    } catch (error) { setErrors({ form: error instanceof Error ? error.message : "Không thể kết nối máy chủ. Hãy thử lại." }); }
    finally { setPending(false); }
  }

  const textField = (id: "fullName" | "email" | "phone", label: string, icon: React.ReactNode, props: React.InputHTMLAttributes<HTMLInputElement>) => (
    <div className="field-group"><label htmlFor={id}>{label}</label><div className={`input-shell ${errors[id] ? "input-error" : ""}`}>{icon}<input id={id} name={id} {...props} aria-invalid={Boolean(errors[id])} aria-describedby={errors[id] ? `${id}-error` : undefined}/></div>{errors[id] && <p id={`${id}-error`} className="field-error">{errors[id]}</p>}</div>
  );

  return (
    <div className="form-content register-content">
      <header className="form-header"><span className="form-kicker">Gia nhập HotpotHub</span><h1 id="auth-title">Tạo Tài Khoản</h1><p>Điền thông tin để bắt đầu đặt bàn và lưu khẩu vị yêu thích.</p></header>
      <form className="auth-form" onSubmit={handleSubmit} noValidate>
        <div className="form-grid">{textField("fullName", "Họ và tên", <UserIcon/>, { type: "text", autoComplete: "name", placeholder: "Nguyễn Văn An…", maxLength: 100 })}{textField("email", "Email", <MailIcon/>, { type: "email", inputMode: "email", autoComplete: "email", spellCheck: false, placeholder: "an@example.com…", maxLength: 255 })}</div>
        {textField("phone", "Số điện thoại (không bắt buộc)", <PhoneIcon/>, { type: "tel", inputMode: "tel", autoComplete: "tel", placeholder: "0912345678…" })}
        <div className="form-grid"><PasswordField id="password" name="password" label="Mật khẩu" placeholder="Tạo mật khẩu…" autoComplete="new-password" error={errors.password}/><PasswordField id="confirmPassword" name="confirmPassword" label="Xác nhận mật khẩu" placeholder="Nhập lại mật khẩu…" autoComplete="new-password" error={errors.confirmPassword}/></div>
        <label className="check-label terms-label"><input name="terms" type="checkbox" aria-invalid={Boolean(errors.terms)} aria-describedby={errors.terms ? "terms-error" : undefined}/><span>Tôi đồng ý với Điều khoản sử dụng &amp; Chính sách bảo mật.</span></label>
        {errors.terms && <p id="terms-error" className="field-error">{errors.terms}</p>}
        <div className="form-status" aria-live="polite">{errors.form && <p className="alert alert-error">{errors.form}</p>}{success && <p className="alert alert-success">{success}</p>}</div>
        <button className="primary-button" type="submit" disabled={pending}>{pending ? <><span className="spinner" aria-hidden="true"/>Đang Tạo Tài Khoản…</> : "Tạo Tài Khoản"}</button>
      </form>
      <p className="form-switch">Đã có tài khoản? <Link href="/login">Đăng nhập ngay</Link></p>
      {success && <p className="form-switch"><Link href="/account">Mở tài khoản →</Link></p>}
    </div>
  );
}
