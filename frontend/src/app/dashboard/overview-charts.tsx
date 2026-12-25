import styles from "./dashboard.module.css";
import chart from "./overview-charts.module.css";

const categories = [
  { label: "Bàn đang phục vụ", color: "#b71d1c" },
  { label: "Đặt bàn chờ duyệt", color: "#e8a132" },
  { label: "Món đang xử lý", color: "#168176" },
];
const money = (amount: number) => amount.toLocaleString("vi-VN") + "đ";

function Revenue({ hourly, currentHour }: { hourly: number[]; currentHour: number }) {
  const high = Math.max(0, ...hourly);
  const low = Math.min(0, ...hourly);
  const range = high - low || 1;
  const empty = !high && !low;
  const zero = empty ? 100 : (100 * high) / range;
  return (
    <div className={chart.revenue}>
      <div className={chart.axis} aria-hidden="true">
        <span>{empty ? "" : money(high)}</span>
        <span>{money(low)}</span>
      </div>
      <div className={chart.plot}>
        {empty && <p className={chart.noRevenue}>Thực thu hôm nay: 0đ</p>}
        <div className={chart.zero} style={{ top: zero + "%" }} />
        {hourly.map((value, hour) => {
          const label = hour + "h · " + money(value);
          return (
            <div
              key={hour}
              className={chart.column}
              role="img"
              aria-label={hour <= currentHour ? label : hour + "h · Chưa đến giờ"}
              tabIndex={value ? 0 : undefined}
            >
              <div
                className={chart.bar}
                style={{
                  top: ((high - Math.max(0, value)) / range) * 100 + "%",
                  height: (Math.abs(value) / range) * 100 + "%",
                  background: value < 0 ? "#b71d1c" : "#168176",
                  minHeight: value ? 2 : 0,
                }}
              />
              {(hour % 4 === 0 || hour === 23) && <span>{hour}h</span>}
              {hour <= currentHour && <b>{label}</b>}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function OverviewCharts({
  counts, hourly, currentHour,
}: {
  counts: [number, number, number];
  hourly?: number[];
  currentHour?: number;
}) {
  const total = counts.reduce((sum, n) => sum + n, 0);
  const segments = categories.map(({ color }, index) => {
    const start = counts.slice(0, index).reduce((sum, n) => sum + n, 0);
    const percent = 100 / (total || 1);
    return `${color} ${start * percent}% ${(start + counts[index]) * percent}%`;
  });
  return (
    <section className={chart.row} aria-label="Biểu đồ tổng quan">
      <article className={styles.surface}>
        <div className={styles.surfaceHeader}>
          <div>
            <span className={styles.sectionKicker}>Hiện tại</span>
            <h2>Hoạt động nhà hàng</h2>
          </div>
        </div>
        <div className={chart.activity}>
          <div className={chart.pie} aria-hidden="true" style={{
            background: total
              ? `conic-gradient(${segments.join(",")})`
              : "#eee8e4",
          }}>
            <span>{total ? "Hoạt động" : "Chưa có"}<br />{total ? "hiện tại" : "hoạt động"}</span>
          </div>
          <ul>
            {categories.map(({ label, color }, index) => (
              <li key={label}>
                <i style={{ background: color }} />
                {label}
                <strong>{counts[index]}</strong>
              </li>
            ))}
          </ul>
        </div>
      </article>
      <article className={styles.surface}>
        <div className={styles.surfaceHeader}>
          <div>
            <span className={styles.sectionKicker}>Thực thu theo giờ</span>
            <h2>Doanh thu hôm nay</h2>
          </div>
        </div>
        {hourly && currentHour !== undefined
          ? <Revenue hourly={hourly} currentHour={currentHour} />
          : <p className={chart.empty}>Chưa có dữ liệu doanh thu.</p>}
      </article>
    </section>
  );
}
