"use client";
import Image from "next/image";
import Link from "next/link";
import { HeroCarousel, PublicHeader } from "./public-home";
import styles from "../home.module.css";
import { useEffect, useState } from "react";
import { API_URL, type AuthUser } from "../lib/auth-client";
import { mediaUrl, type Restaurant } from "../lib/restaurant-client";
import { RestaurantContact } from "./restaurant-contact";

const quickLinks = [
  {
    icon: "♨",
    title: "Chọn nước lẩu",
    text: "Từ thanh ngọt đến cay tê chuẩn vị.",
    href: "#menu",
  },
  {
    icon: "🥩",
    title: "Khám phá đồ nhúng",
    text: "Thịt bò, hải sản và rau nấm tươi.",
    href: "#menu",
  },
  {
    icon: "◫",
    title: "Xem combo nhóm",
    text: "Gọi món vừa đủ theo số lượng khách.",
    href: "#offers",
  },
  {
    icon: "✦",
    title: "AI gợi ý món",
    text: "Chọn nhanh theo khẩu vị và ngân sách.",
    href: "/ai-recommendation",
  },
];

const defaultSlides = [
  {
    image: "/images/hotpothub-hero-hotpot.png",
    imageAlt: "Nồi lẩu hai ngăn với thịt bò, rau và nấm",
    kicker: "Tinh hoa lẩu Đài Loan",
    title: "Buffet nóng hổi, lựa chọn theo cách bạn thích",
    description:
      "Tự chọn nước lẩu, phối đồ nhúng và thưởng thức cùng những người thân yêu.",
    price: "Từ 409K / người",
    align: "left" as const,
  },
  {
    image: "/images/hotpothub-hero-beef.png",
    imageAlt: "Các phần thịt bò tươi thái lát cạnh nồi lẩu",
    kicker: "Hẹn nhau bên nồi lẩu",
    title: "Bò tươi thả ga, cuộc vui thêm dài",
    description: "Khám phá thực đơn và đặt bàn cho cuộc hẹn tiếp theo của bạn.",
    price: "409K · 509K · 559K",
    align: "right" as const,
  },
];

export function RestaurantHome() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const bookingHref = user ? "/booking" : "/login?next=/booking";
  const [data, setData] = useState<Restaurant | null>(null);
  const [error, setError] = useState(false);
  const [reload, setReload] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    fetch(API_URL + "/restaurant", {
      cache: "no-store",
      signal: controller.signal,
    })
      .then(async (r) => {
        if (!r.ok) throw new Error("Unavailable");
        const next: Restaurant = await r.json();
        setData(next);
        setError(false);
      })
      .catch(() => {
        if (!controller.signal.aborted) setError(true);
      });
    return () => controller.abort();
  }, [reload]);
  const banners =
    data?.content.filter((x) => x.kind === "BANNER" && x.imageId) ?? [];
  const offers = data?.content.filter((x) => x.kind === "OFFER") ?? [];
  const broths =
    data?.broths.map((x) => [
      x.name,
      x.description ?? "",
      x.spicyLevel + "/5",
    ]) ?? [];
  const slides = banners.length
    ? banners.map((x) => ({
        image: mediaUrl(x.imageId!),
        imageAlt: x.image?.altText || x.title,
        kicker: x.badge,
        title: x.title,
        description: x.body,
        price: "",
        align: "left" as const,
      }))
    : defaultSlides;

  return (
    <div className={styles.homePage}>
      <a className="skip-link" href="#main-content">
        Chuyển đến nội dung chính
      </a>

      <PublicHeader onUserChange={setUser} />

      <main id="main-content">
        <HeroCarousel slides={slides} signedIn={!!user} />

        <section className={styles.priceBar} aria-label="Giá buffet tham khảo">
          <div>
            <span>Buffet người lớn</span>
            <strong>
              {data?.packages.length
                ? data.packages.map((p) => p.price / 1000 + "K").join(" · ")
                : "409K · 509K · 559K"}
            </strong>
          </div>
          <span className={styles.priceDivider} aria-hidden="true" />
          <div>
            <span>Buffet trẻ em</span>
            <strong>Miễn phí dưới 1m · Giảm 40% từ 1–1,3m</strong>
          </div>
          <Link className={styles.textLinkLight} href="#offers">
            Xem chính sách giá <span aria-hidden="true">→</span>
          </Link>
        </section>

        <section className={`${styles.section} ${styles.quickSection}`}>
          <div className={styles.sectionHeading}>
            <div>
              <span className={styles.eyebrow}>Bắt đầu thật dễ dàng</span>
              <h2>Bạn muốn thưởng thức gì hôm nay?</h2>
            </div>
            <p>
              Khám phá thực đơn trước khi đăng nhập. Khi sẵn sàng, bạn chỉ cần
              tạo tài khoản để giữ bàn và lưu lựa chọn.
            </p>
          </div>

          <div className={styles.quickGrid}>
            {quickLinks.map((item) => (
              <Link
                className={styles.quickCard}
                href={item.href}
                key={item.title}
              >
                <span className={styles.quickIcon} aria-hidden="true">
                  {item.icon}
                </span>
                <span>
                  <strong>{item.title}</strong>
                  <small>{item.text}</small>
                </span>
                <span className={styles.cardArrow} aria-hidden="true">
                  →
                </span>
              </Link>
            ))}
          </div>
        </section>

        <section
          className={`${styles.section} ${styles.offersSection}`}
          id="offers"
        >
          <div className={styles.sectionHeading}>
            <div>
              <span className={styles.eyebrow}>Ưu đãi nổi bật</span>
              <h2>Thêm niềm vui cho mỗi cuộc hẹn</h2>
            </div>
            <Link className={styles.textLink} href="#offers">
              Xem tất cả ưu đãi <span aria-hidden="true">→</span>
            </Link>
          </div>

          <div className={styles.offerGrid}>
            <article className={`${styles.offerCard} ${styles.offerCardLarge}`}>
              <Image
                src={
                  offers[0]?.imageId
                    ? mediaUrl(offers[0].imageId)
                    : "/images/hotpothub-hero-beef.png"
                }
                unoptimized
                alt={
                  offers[0]?.image?.altText ||
                  "Các phần thịt bò thái lát được trình bày bên nồi lẩu"
                }
                fill
                sizes="(max-width: 760px) 100vw, 58vw"
              />
              <div className={styles.offerOverlay}>
                <span className={styles.offerBadge}>
                  {offers[0]?.badge || "Hương vị HotpotHub"}
                </span>
                <h3>{offers[0]?.title || "Thưởng thức bò tươi thả ga"}</h3>
                <p>
                  {offers[0]?.body ||
                    "Khám phá thực đơn cho những cuộc hẹn bên nồi lẩu."}
                </p>
                <Link className={styles.secondaryButtonLight} href="/menu">
                  Xem chi tiết
                </Link>
              </div>
            </article>

            <div className={styles.offerStack}>
              <article className={styles.smallOffer}>
                <span>{offers[1]?.badge || "Đặt bàn trực tuyến"}</span>
                <h3>{offers[1]?.title || "Chọn giờ hẹn của bạn"}</h3>
                <p>
                  {offers[1]?.body ||
                    "Chọn ngày giờ, khu vực và bàn phù hợp trước khi đến."}
                </p>
                <Link href={bookingHref}>
                  {user ? "Đặt bàn ngay" : "Đăng nhập"} <span aria-hidden="true">→</span>
                </Link>
              </article>
              <article
                className={`${styles.smallOffer} ${styles.smallOfferDark}`}
              >
                <span>{offers[2]?.badge || "Nhóm đông"}</span>
                <h3>{offers[2]?.title || "Quây quần bên nồi lẩu"}</h3>
                <p>
                  {offers[2]?.body ||
                    "Tìm bàn theo số khách để cả nhóm cùng thưởng thức."}
                </p>
                <Link href={bookingHref}>
                  {user ? "Đặt bàn nhóm" : "Đăng nhập"} <span aria-hidden="true">→</span>
                </Link>
              </article>
            </div>
          </div>
        </section>

        <section
          className={`${styles.section} ${styles.menuSection}`}
          id="menu"
        >
          <div className={styles.menuIntro}>
            <span className={styles.eyebrow}>Hương vị Đài Loan</span>
            <h2>Một nồi lẩu, nhiều lựa chọn</h2>
            <p>
              Kết hợp tối đa bốn vị nước lẩu trong cùng một nồi. Mức độ cay và
              thành phần dị ứng được hiển thị rõ để cả nhóm dễ dàng lựa chọn.
            </p>
            <div className={styles.buttonRow}>
              <Link className={styles.primaryButton} href={user ? "/booking/a-la-carte" : "/login?next=/booking/a-la-carte"}>
                Tự thiết lập nồi lẩu
              </Link>
              <Link className={styles.secondaryButton} href="/menu">
                Xem toàn bộ thực đơn
              </Link>
            </div>
          </div>

          <div className={styles.brothList}>
            {!broths.length && (
              <p>
                {error
                  ? "Thực đơn tạm thời chưa tải được."
                  : data
                    ? "Thực đơn đang cập nhật."
                    : "Đang tải thực đơn…"}
                {error && (
                  <button type="button" onClick={() => setReload((n) => n + 1)}>
                    Thử lại
                  </button>
                )}
              </p>
            )}
            {broths.map(([name, description, spicy], index) => (
              <article className={styles.brothItem} key={name}>
                <span className={styles.brothIndex}>
                  {String(index + 1).padStart(2, "0")}
                </span>
                <div>
                  <h3>{name}</h3>
                  <p>{description}</p>
                </div>
                <span className={styles.spicyLevel}>Độ cay {spicy}</span>
              </article>
            ))}
          </div>
        </section>

        <section className={`${styles.storySection}`} id="experience">
          <div className={styles.storyMedia}>
            <Image
              src="/images/hotpothub-hero-hotpot.png"
              alt="Nồi lẩu hai ngăn cùng thịt bò, rau và nấm"
              fill
              sizes="(max-width: 760px) 100vw, 52vw"
            />
          </div>
          <div className={styles.storyCopy}>
            <span className={styles.eyebrowLight}>Câu chuyện HotpotHub</span>
            <h2>Vị lẩu truyền thống, trải nghiệm hiện đại</h2>
            <p>
              Chúng tôi giữ tinh thần quây quần của lẩu Đài Loan và làm mới cách
              bạn khám phá thực đơn, chọn bàn, phối nước lẩu và chuẩn bị bữa ăn.
            </p>
            <p>
              Từ nguồn nguyên liệu tươi mỗi ngày đến hệ thống bếp và hút mùi tại
              bàn, mọi chi tiết đều hướng đến một bữa ăn trọn vẹn hơn.
            </p>
            <Link className={styles.textLinkLight} href="#menu">
              Khám phá thực đơn <span aria-hidden="true">→</span>
            </Link>
          </div>
        </section>

        <section className={`${styles.section} ${styles.bookingCta}`}>
          <div>
            <span className={styles.eyebrow}>Bàn ngon đang chờ</span>
            <h2>Sẵn sàng cho một bữa lẩu thật đã?</h2>
            <p>
              {user ? "Chọn" : "Đăng nhập để chọn"} giờ, số khách, loại bàn và thiết lập nồi lẩu
              trước khi đến.
            </p>
          </div>
          <div className={styles.buttonRow}>
            <Link className={styles.primaryButton} href={bookingHref}>
              {user ? "Đặt bàn ngay" : "Đăng nhập"}
            </Link>
            {!user && <Link className={styles.secondaryButton} href="/register">
              Tạo tài khoản
            </Link>}
          </div>
        </section>
        <RestaurantContact data={data} />
      </main>

      <footer className={styles.footer}>
        <div className={styles.footerBrand}>
          <span className={styles.logoMark} aria-hidden="true">
            火
          </span>
          <div>
            <strong>HotpotHub</strong>
            <small>Taiwanese Hotpot</small>
          </div>
        </div>
        <div className={styles.footerLinks}>
          <a href="#offers">Ưu đãi</a>
          <a href="#menu">Thực đơn</a>
          <a href="#experience">Câu chuyện</a>
          <Link href="/account">Tài khoản</Link>
          <a href="#contact">Liên hệ</a>
          <a href="#policies">Chính sách</a>
        </div>
        <p>© 2026 HotpotHub. Trải nghiệm lẩu theo cách của bạn.</p>
      </footer>
    </div>
  );
}
