"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import styles from "../home.module.css";
import { API_URL, AuthUser, getAccessToken, clearAuthSession, logout } from "../lib/auth-client";

type MenuName = "offers" | "menu" | "experience";

const megaMenus: Record<
  MenuName,
  {
    eyebrow: string;
    title: string;
    description: string;
    columns: {
      title: string;
      links: { label: string; detail: string; href: string }[];
    }[];
  }
> = {
  offers: {
    eyebrow: "Ưu đãi trong tháng",
    title: "Ăn ngon, ưu đãi trọn vẹn",
    description:
      "Các chương trình dành cho khách mới, nhóm đông và khung giờ sớm.",
    columns: [
      {
        title: "Theo nhu cầu",
        links: [
          {
            label: "Ưu đãi nổi bật",
            detail: "Chương trình mới nhất",
            href: "#offers",
          },
          {
            label: "Đi nhóm",
            detail: "Xem chương trình đã công bố",
            href: "#offers",
          },
        ],
      },
      {
        title: "Theo thời gian",
        links: [
          {
            label: "Khung giờ vàng",
            detail: "Điều kiện theo từng chương trình",
            href: "#offers",
          },
          {
            label: "Sinh nhật",
            detail: "Liên hệ để biết chương trình hiện có",
            href: "#offers",
          },
        ],
      },
    ],
  },
  menu: {
    eyebrow: "Thực đơn HotpotHub",
    title: "Tự do phối vị, thỏa sức khám phá",
    description:
      "Xem trước danh mục món và đăng nhập khi bạn muốn lưu combo hoặc đặt bàn.",
    columns: [
      {
        title: "Nước lẩu",
        links: [
          { label: "Mala Tứ Xuyên", detail: "Cay tê, đậm vị", href: "#menu" },
          { label: "Lẩu nấm", detail: "Thanh ngọt, không cay", href: "#menu" },
          { label: "Tom Yum", detail: "Chua cay kiểu Thái", href: "#menu" },
        ],
      },
      {
        title: "Món nhúng",
        links: [
          { label: "Thịt bò", detail: "Ba chỉ, lõi vai, Wagyu", href: "#menu" },
          { label: "Hải sản", detail: "Tôm, mực, cá tươi", href: "#menu" },
          { label: "Rau & nấm", detail: "Tươi mới mỗi ngày", href: "#menu" },
        ],
      },
      {
        title: "Gọi theo set",
        links: [
          {
            label: "Combo 2 người",
            detail: "Gọn nhẹ cho buổi hẹn",
            href: "#offers",
          },
          {
            label: "Combo gia đình",
            detail: "Đầy đủ cho 4–6 người",
            href: "#offers",
          },
          {
            label: "AI gợi ý",
            detail: "Theo khẩu vị và ngân sách",
            href: "/login",
          },
        ],
      },
    ],
  },
  experience: {
    eyebrow: "Về chúng tôi",
    title: "Không chỉ là một bữa lẩu",
    description:
      "Khám phá nguồn cảm hứng Đài Loan và không gian được thiết kế cho mọi cuộc gặp.",
    columns: [
      {
        title: "HotpotHub",
        links: [
          {
            label: "Câu chuyện thương hiệu",
            detail: "Vị truyền thống, cách làm mới",
            href: "#experience",
          },
          {
            label: "Nguyên liệu",
            detail: "Tươi chọn mỗi ngày",
            href: "#experience",
          },
        ],
      },
      {
        title: "Tại nhà hàng",
        links: [
          {
            label: "Không gian",
            detail: "Bàn thường và phòng VIP",
            href: "#experience",
          },
          {
            label: "Tiện nghi bàn",
            detail: "Bếp và hút mùi riêng",
            href: "#experience",
          },
        ],
      },
    ],
  },
};

export type HeroSlide = { image: string; imageAlt: string; kicker: string; title: string; description: string; price: string; align: string };

function ChevronDown() {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20">
      <path
        d="m5 7.5 5 5 5-5"
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.8"
      />
    </svg>
  );
}

function MenuIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24">
      <path
        d="M4 7h16M4 12h16M4 17h16"
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeWidth="1.8"
      />
    </svg>
  );
}

export function PublicHeader({ onUserChange, review = false }: {
  onUserChange?: (user: AuthUser | null) => void;
  review?: boolean;
}) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [sessionState, setSessionState] = useState('checking');
  const [authError, setAuthError] = useState('');
  useEffect(() => {
    let cancelled = false;
    let sequence = 0;
    let previousToken: string | null = null;
    async function check() {
      const current = ++sequence;
      const token = getAccessToken();
      function publish(profile: AuthUser | null, state: string) {
        if (cancelled || current !== sequence) return;
        setUser(profile);
        onUserChange?.(profile);
        setSessionState(state);
      }
      if (!token) { previousToken = null; publish(null, 'guest'); return; }
      if (previousToken && previousToken !== token) publish(null, 'checking');
      previousToken = token;
      try {
        const response = await fetch(`${API_URL}/auth/me`, { headers: { Authorization: `Bearer ${token}` }, cache: 'no-store' });
        if (cancelled || current !== sequence || token !== getAccessToken()) return;
        if (response.status === 401) { clearAuthSession(); publish(null, 'guest'); return; }
        if (!response.ok) throw new Error();
        const result: AuthUser = await response.json();
        if (token === getAccessToken()) publish(result, 'ready');
      } catch { publish(null, 'error'); }
    }
    void check(); const interval = window.setInterval(() => void check(), 30000);
    window.addEventListener('focus', check); window.addEventListener('storage', check);
    return () => { cancelled = true; window.clearInterval(interval); window.removeEventListener('focus', check); window.removeEventListener('storage', check); };
  }, [onUserChange, review]);
  const [openMenu, setOpenMenu] = useState<MenuName | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const headerRef = useRef<HTMLElement>(null);

  useEffect(() => {
    function handlePointerDown(event: PointerEvent) {
      if (!headerRef.current?.contains(event.target as Node)) {
        setOpenMenu(null);
        setMobileOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpenMenu(null);
        setMobileOpen(false);
      }
    }

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  function toggleMenu(menu: MenuName) {
    setOpenMenu((current) => (current === menu ? null : menu));
  }

  return (
    <header className={styles.siteHeader} ref={headerRef}>
      <div className={styles.utilityBar}>
        <div className={styles.headerContainer}>
          <span>🇻🇳 Tiếng Việt</span>
          <nav aria-label="Liên kết tiện ích">
            <a href="#footer">Trợ giúp</a>
            {user && <Link href="/account">{user.fullName}</Link>}
            {sessionState === 'error' && <span>Không thể kiểm tra tài khoản</span>}
            {user && <Link href="/booking/history">Đặt bàn của tôi</Link>}
            <Link href="/#contact">⌖ Vị trí nhà hàng</Link>
            {user && user.role !== 'CUSTOMER' && <Link href="/dashboard">Dashboard</Link>}
            {user && <button type="button" onClick={() => void logout().catch(() => setAuthError('Không thể đăng xuất. Hãy thử lại.'))}>Đăng xuất</button>}
          </nav>
        </div>
      </div>

      <div className={styles.mainNav}>
        <div className={styles.headerContainer}>
          <Link
            className={styles.logo}
            href="/"
            aria-label="HotpotHub - Trang chủ"
          >
            <span className={styles.logoMark} aria-hidden="true">
              火
            </span>
            <span>
              <strong>HotpotHub</strong>
              <small>Taiwanese Hotpot</small>
            </span>
          </Link>

          <nav
            aria-label="Điều hướng chính"
            className={`${styles.desktopNav} ${mobileOpen ? styles.mobileNavOpen : ""}`}
          >
            {(Object.keys(megaMenus) as MenuName[]).map((menu) => (
              <button
                aria-expanded={openMenu === menu}
                className={styles.navButton}
                key={menu}
                onClick={() => toggleMenu(menu)}
                type="button"
              >
                {menu === "offers"
                  ? "Ưu đãi"
                  : menu === "menu"
                    ? "Thực đơn"
                    : "Trải nghiệm"}
                <ChevronDown />
              </button>
            ))}
            {user && <Link className={styles.bookingNavLink} href="/booking">
              Đặt bàn
            </Link>}
            {user && <Link className={styles.mobileLoginLink} href="/account">Tài khoản</Link>}
          </nav>

          <div className={styles.headerActions}>
            {user && <Link className={styles.headerLogin} href="/account">Tài khoản</Link>}
            {user ? (
              <Link className={styles.headerCta} href="/booking">Đặt bàn</Link>
            ) : (
              <Link className={styles.headerCta} href="/login">Đăng nhập</Link>
            )}
            <button
              aria-expanded={mobileOpen}
              aria-label={mobileOpen ? "Đóng menu" : "Mở menu"}
              className={styles.mobileMenuButton}
              onClick={() => {
                setMobileOpen((current) => !current);
                setOpenMenu(null);
              }}
              type="button"
            >
              <MenuIcon />
            </button>
          </div>
        </div>
      </div>

      {openMenu ? (
        <div className={styles.megaMenu}>
          <div className={`${styles.headerContainer} ${styles.megaMenuInner}`}>
            <div className={styles.megaIntro}>
              <span>{megaMenus[openMenu].eyebrow}</span>
              <h2>{megaMenus[openMenu].title}</h2>
              <p>{megaMenus[openMenu].description}</p>
            </div>
            <div className={styles.megaColumns}>
              {megaMenus[openMenu].columns.map((column) => (
                <div className={styles.megaColumn} key={column.title}>
                  <h3>{column.title}</h3>
                  {column.links.map((link) => (
                    <a
                      href={link.href === '#menu' ? '/menu' : link.href.startsWith('#') ? '/' + link.href : link.href}
                      key={link.label}
                      onClick={() => {
                        setOpenMenu(null);
                        setMobileOpen(false);
                      }}
                    >
                      <strong>{link.label}</strong>
                      <small>{link.detail}</small>
                    </a>
                  ))}
                </div>
              ))}
            </div>
            <div className={styles.megaFeature}>
              <Image
                alt=""
                fill
                sizes="240px"
                src={
                  openMenu === "offers"
                    ? "/images/hotpothub-hero-beef.png"
                    : "/images/hotpothub-hero-hotpot.png"
                }
              />
              <span>Khám phá HotpotHub</span>
            </div>
          </div>
        </div>
      ) : null}
      {authError && <p role="alert">{authError}</p>}
    </header>
  );
}

export function HeroCarousel({ slides, signedIn }: { slides: HeroSlide[]; signedIn: boolean }) {
  const [activeSlide, setActiveSlide] = useState(0);
  const activeIndex = slides.length ? activeSlide % slides.length : 0;
  const slide = slides[activeIndex];
  if (!slide) return null;

  return (
    <section className={styles.hero} aria-label="Ưu đãi nổi bật">
      {slides.map((item, index) => (
        <div
          aria-hidden={index !== activeIndex}
          className={`${styles.heroSlide} ${index === activeIndex ? styles.heroSlideActive : ""}`}
          key={item.image + index}
        >
          <Image
            alt={index === activeIndex ? item.imageAlt : ""}
            fill
            priority={index === 0}
            sizes="100vw"
            src={item.image}
            unoptimized
          />
        </div>
      ))}
      <div
        className={`${styles.heroContent} ${
          slide.align === "right" ? styles.heroContentRight : ""
        }`}
      >
        <span className={styles.heroKicker}>{slide.kicker}</span>
        <h1>{slide.title}</h1>
        <p>{slide.description}</p>
        <strong className={styles.heroPrice}>{slide.price}</strong>
        <div className={styles.buttonRow}>
          <Link
            className={styles.heroPrimaryButton}
            href={signedIn ? "/booking" : "/login?next=/booking"}
          >
            {signedIn ? "Đặt bàn ngay" : "Đăng nhập"}
          </Link>
          <Link className={styles.heroSecondaryButton} href="/menu">
            Xem thực đơn
          </Link>
        </div>
      </div>
      <button
        aria-label="Banner trước"
        className={`${styles.sliderButton} ${styles.sliderPrevious}`}
        onClick={() =>
          setActiveSlide(
            (current) => (current - 1 + slides.length) % slides.length,
          )
        }
        type="button"
      >
        ‹
      </button>
      <button
        aria-label="Banner tiếp theo"
        className={`${styles.sliderButton} ${styles.sliderNext}`}
        onClick={() =>
          setActiveSlide((current) => (current + 1) % slides.length)
        }
        type="button"
      >
        ›
      </button>
      <div className={styles.sliderDots} aria-label="Chọn banner">
        {slides.map((item, index) => (
          <button
            aria-label={`Hiển thị banner ${index + 1}`}
            aria-pressed={index === activeIndex}
            key={item.image + index}
            onClick={() => setActiveSlide(index)}
            type="button"
          />
        ))}
      </div>
    </section>
  );
}
