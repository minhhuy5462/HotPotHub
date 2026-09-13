import Image from "next/image";
import Link from "next/link";
import { HeroCarousel, PublicHeader } from "./components/public-home";
import styles from "./home.module.css";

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
    href: "/login?next=/ai-recommendation",
  },
];

const broths = [
  ["Mala Tứ Xuyên", "Cay tê đậm vị", "4/5"],
  ["Lẩu nấm trường thọ", "Thanh ngọt tự nhiên", "0/5"],
  ["Lẩu Thái Tom Yum", "Chua cay thơm sả", "3/5"],
  ["Lẩu cà chua", "Dịu ngọt, dễ ăn", "1/5"],
];

export default function Home() {
  return (
    <div className={styles.homePage}>
      <a className="skip-link" href="#main-content">
        Chuyển đến nội dung chính
      </a>

      <PublicHeader />

      <main id="main-content">
        <HeroCarousel />

        <section className={styles.priceBar} aria-label="Giá buffet tham khảo">
          <div>
            <span>Buffet người lớn</span>
            <strong>409K · 509K · 559K</strong>
          </div>
          <span className={styles.priceDivider} aria-hidden="true" />
          <div>
            <span>Buffet trẻ em</span>
            <strong>Miễn phí dưới 1m · 40% từ 1–1,3m</strong>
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
              <Link className={styles.quickCard} href={item.href} key={item.title}>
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

        <section className={`${styles.section} ${styles.offersSection}`} id="offers">
          <div className={styles.sectionHeading}>
            <div>
              <span className={styles.eyebrow}>Ưu đãi nổi bật</span>
              <h2>Thêm niềm vui cho mỗi cuộc hẹn</h2>
            </div>
            <Link className={styles.textLink} href="/login?next=/offers">
              Xem tất cả ưu đãi <span aria-hidden="true">→</span>
            </Link>
          </div>

          <div className={styles.offerGrid}>
            <article className={`${styles.offerCard} ${styles.offerCardLarge}`}>
              <Image
                src="/images/hotpothub-hero-beef.png"
                alt="Các phần thịt bò thái lát được trình bày bên nồi lẩu"
                fill
                sizes="(max-width: 760px) 100vw, 58vw"
              />
              <div className={styles.offerOverlay}>
                <span className={styles.offerBadge}>Chỉ từ thứ 2–thứ 5</span>
                <h3>Thưởng thức bò tươi thả ga</h3>
                <p>Ưu đãi buffet dành cho nhóm từ 4 khách.</p>
                <Link className={styles.secondaryButtonLight} href="/login?next=/offers">
                  Xem chi tiết
                </Link>
              </div>
            </article>

            <div className={styles.offerStack}>
              <article className={styles.smallOffer}>
                <span>Đặt sớm</span>
                <h3>Giảm 10% trước 17:00</h3>
                <p>Áp dụng cho hóa đơn gọi món từ thứ hai đến thứ sáu.</p>
                <Link href="/login?next=/booking">
                  Nhận ưu đãi <span aria-hidden="true">→</span>
                </Link>
              </article>
              <article className={`${styles.smallOffer} ${styles.smallOfferDark}`}>
                <span>Nhóm đông</span>
                <h3>Tặng set tráng miệng</h3>
                <p>Dành cho bàn từ 6 khách khi đặt trước trực tuyến.</p>
                <Link href="/login?next=/booking">
                  Đặt bàn nhóm <span aria-hidden="true">→</span>
                </Link>
              </article>
            </div>
          </div>
        </section>

        <section className={`${styles.section} ${styles.menuSection}`} id="menu">
          <div className={styles.menuIntro}>
            <span className={styles.eyebrow}>Hương vị Đài Loan</span>
            <h2>Một nồi lẩu, nhiều lựa chọn</h2>
            <p>
              Kết hợp tối đa bốn vị nước lẩu trong cùng một nồi. Mức độ cay và
              thành phần dị ứng được hiển thị rõ để cả nhóm dễ dàng lựa chọn.
            </p>
            <div className={styles.buttonRow}>
              <Link className={styles.primaryButton} href="/login?next=/booking">
                Tự thiết lập nồi lẩu
              </Link>
              <Link className={styles.secondaryButton} href="/login?next=/menu">
                Xem toàn bộ thực đơn
              </Link>
            </div>
          </div>

          <div className={styles.brothList}>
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
              Đăng nhập để chọn giờ, số khách, loại bàn và thiết lập nồi lẩu
              trước khi đến.
            </p>
          </div>
          <div className={styles.buttonRow}>
            <Link className={styles.primaryButton} href="/login?next=/booking">
              Đăng nhập &amp; đặt bàn
            </Link>
            <Link className={styles.secondaryButton} href="/register">
              Tạo tài khoản
            </Link>
          </div>
        </section>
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
          <Link href="/login">Đăng nhập</Link>
        </div>
        <p>© 2026 HotpotHub. Trải nghiệm lẩu theo cách của bạn.</p>
      </footer>
    </div>
  );
}
