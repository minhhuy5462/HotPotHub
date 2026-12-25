import Link from 'next/link';
import styles from '../restaurant.module.css';
export default function Page() { return <main className={styles.manager}><nav><Link href="/">← Trang chủ</Link></nav><h1>Gợi ý món bằng AI</h1><p className={styles.notice}>Tính năng AI chưa được mở. Không có gợi ý tự động hoặc dữ liệu khẩu vị được gửi đi từ trang này.</p><Link href="/#menu">Khám phá nước lẩu đang phục vụ →</Link></main>; }
