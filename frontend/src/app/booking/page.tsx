import Image from "next/image";
import Link from "next/link";
import { PublicHeader } from "../components/public-home";
import home from "../home.module.css";
import styles from "./dining.module.css";

const options = [
  {
    title: "Buffet",
    image: "/images/hotpothub-hero-hotpot.png",
    href: "/booking/buffet",
    action: "Đặt bàn buffet",
    details: "Cả bàn cùng chọn một gói buffet. Bạn chọn nồi, nước lẩu và món nhúng khi đến quán.",
    deposit: "Không cần đặt cọc",
  },
  {
    title: "Gọi món",
    image: "/images/hotpothub-hero-beef.png",
    href: "/booking/a-la-carte",
    action: "Đặt bàn gọi món",
    details: "Bạn có thể chọn trước nồi lẩu và từng món theo sở thích. Chỉ đặt bàn hoặc chọn nồi thì không cần cọc.",
    deposit: "Chỉ cọc 30% giá trị món đặt trước",
  },
];

export default function Page() {
  return (
    <div className={home.homePage}>
      <PublicHeader />
      <main className={styles.page}>
        <nav className={styles.toolbar} aria-label="Điều hướng đặt bàn">
          <Link href="/">← Trang chủ</Link>
          <Link href="/booking/history">
            <svg aria-hidden="true" viewBox="0 0 24 24">
              <rect x="3" y="5" width="18" height="16" rx="3" />
              <path d="M7 3v4m10-4v4M3 10h18m-12 5 2 2 4-4" />
            </svg>
            Đặt bàn của tôi
          </Link>
        </nav>
        <header className={styles.intro}>
          <span>Đặt bàn trực tuyến</span>
          <h1>Chọn hình thức dùng bữa</h1>
          <p>Đặt trước từ 60 phút đến 30 ngày. Thời gian dùng bữa tối đa 120 phút.</p>
        </header>
        <div className={styles.choices}>
          {options.map((option) => (
            <Link key={option.href} className={styles.card} href={option.href}>
              <div className={styles.photo}>
                <Image src={option.image} alt="" fill sizes="(max-width: 720px) 100vw, 520px" />
                <h2>{option.title}</h2>
              </div>
              <div className={styles.body}>
                <p>{option.details}</p>
                <strong>
                  <svg aria-hidden="true" viewBox="0 0 24 24">
                    <circle cx="12" cy="12" r="9" />
                    <path d="m8 12 3 3 5-6" />
                  </svg>
                  {option.deposit}
                </strong>
                <span className={styles.action}>
                  {option.action}
                  <svg aria-hidden="true" viewBox="0 0 24 24">
                    <path d="M4 12h16m-6-6 6 6-6 6" />
                  </svg>
                </span>
              </div>
            </Link>
          ))}
        </div>
      </main>
    </div>
  );
}
