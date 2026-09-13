import Link from "next/link";
import type { ReactNode } from "react";

type AuthShellProps = {
  mode: "login" | "register";
  children: ReactNode;
};

export function AuthShell({ mode, children }: AuthShellProps) {
  const isLogin = mode === "login";

  return (
    <>
      <a className="skip-link" href="#main-content">Chuyển đến biểu mẫu</a>
      <main id="main-content" className="auth-page">
      <div className="auth-glow auth-glow-left" aria-hidden="true" />
      <div className="auth-glow auth-glow-right" aria-hidden="true" />
      <section className={`auth-card ${isLogin ? "auth-card-login" : "auth-card-register"}`} aria-labelledby="auth-title">
        <aside className="brand-panel">
          <Link className="brand-logo" href="/" aria-label="HotpotHub - Trang chủ">
            <span className="brand-mark" aria-hidden="true">♨</span>
            <span>
              <strong translate="no">HotpotHub</strong>
              <small>Hotpot Restaurant</small>
            </span>
          </Link>

          <div className="brand-message">
            <span className="brand-eyebrow">Tinh hoa ẩm thực lẩu</span>
            <p className="brand-heading">{isLogin ? "" : ""}</p>
            <p>{isLogin ? "Đăng nhập để đặt bàn, chọn nồi lẩu và quản lý lịch hẹn của bạn." : "Lưu sở thích, đặt bàn nhanh hơn và khám phá combo lẩu dành riêng cho bạn."}</p>
          </div>

          <div className="security-note">
            <span className="security-icon" aria-hidden="true">✓</span>
            <span><strong>Bảo mật &amp; An toàn</strong><small>Mật khẩu của bạn luôn được mã hóa và bảo vệ.</small></span>
          </div>

          {!isLogin && (
            <ul className="brand-benefits" aria-label="Lợi ích tài khoản">
              <li><span aria-hidden="true">◇</span> Đặt bàn dễ dàng</li>
              <li><span aria-hidden="true">♨</span> Chọn lẩu theo gu</li>
              <li><span aria-hidden="true">⌁</span> Lưu lịch sử đặt bàn</li>
            </ul>
          )}
        </aside>

        <div className="form-panel">{children}</div>
      </section>
      </main>
    </>
  );
}
