"use client";
import { useState } from "react";
import { type Restaurant } from "../lib/restaurant-client";
import styles from "../home.module.css";
import cms from "../restaurant.module.css";

// Extra functions stay below the original homepage sections; do not replace its layout.
export function RestaurantContact({ data }: { data: Restaurant | null }) {
  const [mapOpen, setMapOpen] = useState(false);
  return (
    <section className={styles.section}>
      <details id="policies">
        <summary>Chính sách nhà hàng</summary>
        <p className={cms.pre}>
          {data?.policies ||
            "Giá buffet đã gồm thuế. Trẻ dưới 1m miễn phí; từ 1m đến hết 1,3m trả 60% giá người lớn. Chỉ đặt bàn không thu cọc."}
        </p>
      </details>
      <details id="contact">
        <summary>Địa chỉ, liên hệ & chỉ đường</summary>
        {!data || data.isDemo ? (
          <p>Thông tin liên hệ đang cập nhật.</p>
        ) : (
          <div className={cms.contact}>
            <div>
              <address>{data.address}</address>
              {data.phone && (
                <p>
                  Điện thoại: <a href={"tel:" + data.phone}>{data.phone}</a>
                </p>
              )}
              {data.email && (
                <p>
                  Email: <a href={"mailto:" + data.email}>{data.email}</a>
                </p>
              )}
              <p>
                Giờ phục vụ: {data.openTime}–{data.closeTime} · Giờ Việt Nam
              </p>
              {!!data.closures.length && (
                <>
                  <h3>Lịch nghỉ</h3>
                  <ul>
                    {data.closures.map((c) => (
                      <li key={c.id}>
                        {new Date(c.startsAt).toLocaleString("vi-VN", {
                          timeZone: "Asia/Ho_Chi_Minh",
                        })}{" "}
                        –{" "}
                        {new Date(c.endsAt).toLocaleString("vi-VN", {
                          timeZone: "Asia/Ho_Chi_Minh",
                        })}
                        : {c.reason}
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </div>
            <div>
              <p>Bản đồ Google chỉ tải khi bạn chọn xem.</p>
              {mapOpen ? (
                <iframe
                  title="Vị trí nhà hàng"
                  className={cms.map}
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  src={
                    "https://maps.google.com/maps?q=" +
                    encodeURIComponent(data.address) +
                    "&output=embed"
                  }
                />
              ) : (
                <button type="button" onClick={() => setMapOpen(true)}>
                  Hiển thị bản đồ
                </button>
              )}
              <p>
                <a
                  target="_blank"
                  rel="noopener noreferrer"
                  href={
                    "https://www.google.com/maps/dir/?api=1&destination=" +
                    encodeURIComponent(data.address)
                  }
                >
                  Mở chỉ đường ↗
                </a>
              </p>
            </div>
          </div>
        )}
      </details>
    </section>
  );
}
