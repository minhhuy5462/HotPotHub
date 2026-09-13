"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import styles from "../home.module.css";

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
            detail: "Ưu đãi bàn từ 4 khách",
            href: "#offers",
          },
        ],
      },
      {
        title: "Theo thời gian",
        links: [
          {
            label: "Khung giờ vàng",
            detail: "Trước 17:00 ngày thường",
            href: "#offers",
          },
          {
            label: "Sinh nhật",
            detail: "Quà tặng trong tháng sinh",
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

const slides = [
  {
    image: "/images/hotpothub-hero-hotpot.png",
    imageAlt: "Nồi lẩu hai ngăn với thịt bò, rau và nấm",
    kicker: "Tinh hoa lẩu Đài Loan",
    title: "Buffet nóng hổi, lựa chọn theo cách bạn thích",
    description:
      "Tự chọn nước lẩu, phối đồ nhúng và lưu combo yêu thích trước khi đến.",
    price: "Từ 409K / người",
    align: "left",
  },
  {
    image: "/images/hotpothub-hero-beef.png",
    imageAlt: "Các phần thịt bò tươi thái lát cạnh nồi lẩu",
    kicker: "Ưu đãi nhóm 4 khách",
    title: "Bò tươi thả ga, cuộc vui thêm dài",
    description:
      "Đặt bàn trực tuyến để nhận ưu đãi theo khung giờ và chuẩn bị món trước.",
    price: "Giảm đến 20%",
    align: "right",
  },
] as const;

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

export function PublicHeader() {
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
            <Link href="/login">Đăng nhập</Link>
            <a href="#experience">⌖ Vị trí nhà hàng</a>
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
            <Link className={styles.bookingNavLink} href="/login?next=/booking">
              Đặt bàn
            </Link>
            <Link className={styles.mobileLoginLink} href="/login">
              Đăng nhập
            </Link>
          </nav>

          <div className={styles.headerActions}>
            <Link className={styles.headerLogin} href="/login">
              Đăng nhập
            </Link>
            <Link className={styles.headerCta} href="/login?next=/booking">
              Đặt bàn
            </Link>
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
                      href={link.href}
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
    </header>
  );
}

export function HeroCarousel() {
  const [activeSlide, setActiveSlide] = useState(0);
  const slide = slides[activeSlide];

  return (
    <section className={styles.hero} aria-label="Ưu đãi nổi bật">
      {slides.map((item, index) => (
        <div
          aria-hidden={index !== activeSlide}
          className={`${styles.heroSlide} ${index === activeSlide ? styles.heroSlideActive : ""}`}
          key={item.image}
        >
          <Image
            alt={index === activeSlide ? item.imageAlt : ""}
            fill
            priority={index === 0}
            sizes="100vw"
            src={item.image}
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
            href="/login?next=/booking"
          >
            Đặt bàn ngay
          </Link>
          <a className={styles.heroSecondaryButton} href="#menu">
            Xem thực đơn
          </a>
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
            aria-pressed={index === activeSlide}
            key={item.image}
            onClick={() => setActiveSlide(index)}
            type="button"
          />
        ))}
      </div>
    </section>
  );
}
