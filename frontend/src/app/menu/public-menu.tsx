"use client";
import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { PublicHeader } from "../components/public-home";
import { API_URL } from "../lib/auth-client";
import {
  Food,
  MenuData,
  categoryNames,
  money,
  normalizeText,
} from "../lib/menu-client";
import { mediaUrl } from "../lib/restaurant-client";
import styles from "./menu.module.css";

export function FoodCard({ item }: { item: Food }) {
  return (
    <>
      <div>
        {item.imageId ? (
          <Image
            unoptimized
            src={mediaUrl(item.imageId)}
            alt={item.image?.altText || item.name}
            width={600}
            height={400}
            className={styles.photo}
          />
        ) : (
          <div className={styles.placeholder} aria-label="Chưa có ảnh món">
            ♨
          </div>
        )}
      </div>
      <small>{item.category ? categoryNames[item.category] : item.taste}</small>
      <h3>{item.name}</h3>
      <strong className={styles.price}>{money(item.price)}</strong>
      <p className={styles.pre}>{item.description}</p>
      <p>
        Độ cay: {item.spicyLevel}/5{item.isVegetarian ? " · Món chay" : ""}
        {item.containsSeafood ? " · Có hải sản" : ""}
      </p>
      <p className={styles.muted}>
        Dị ứng:{" "}
        {item.allergens.length
          ? item.allergens.join(", ")
          : "Chưa ghi nhận — vui lòng xác nhận với nhân viên"}
      </p>
    </>
  );
}
export function PublicMenu() {
  const [data, setData] = useState<MenuData | null>(null);
  const [error, setError] = useState("");
  const [q, setQ] = useState("");
  const [category, setCategory] = useState("");
  const [vegetarian, setVegetarian] = useState(false);
  const [spicy, setSpicy] = useState(5);
  const [exclude, setExclude] = useState("");
  const [packageId, setPackageId] = useState("");
  const [tab, setTab] = useState("items");
  useEffect(() => {
    const controller = new AbortController();
    fetch(`${API_URL}/menu`, { cache: "no-store", signal: controller.signal })
      .then(async (r) => {
        if (!r.ok) throw new Error("Không tải được thực đơn.");
        setData(await r.json());
      })
      .catch((err) => {
        if (!controller.signal.aborted)
          setError(err instanceof Error ? err.message : "Không thể kết nối.");
      });
    return () => controller.abort();
  }, []);
  const pack = data?.packages.find((p) => p.id === packageId);
  const filtered =
    (tab === "broths" ? data?.broths : data?.items)?.filter((item) => {
      const forbidden = exclude
        .split(",")
        .map((value) => normalizeText(value.trim()))
        .filter(Boolean);
      return (
        normalizeText(item.name + " " + (item.description || "")).includes(
          normalizeText(q),
        ) &&
        (tab === "broths" || !category || item.category === category) &&
        (!vegetarian || item.isVegetarian) &&
        item.spicyLevel <= spicy &&
        !item.allergens.some((a) =>
          forbidden.some((value) => normalizeText(a).includes(value)),
        ) &&
        (!pack ||
          (tab === "broths"
            ? pack.broths.some((x) => x.brothId === item.id)
            : pack.items.some((x) => x.itemId === item.id)))
      );
    }) ?? [];
  return (
    <>
      <PublicHeader />
      <main className={styles.page}>
        <h1>Thực đơn HotpotHub</h1>
        <p>
          Giá đã bao gồm thuế. Món ngoài gói buffet được tính riêng theo giá gọi
          món.
        </p>
        {!data ? (
          <p role="status">
            {error || "Đang tải thực đơn…"}{" "}
            {error && (
              <button onClick={() => window.location.reload()}>Thử lại</button>
            )}
          </p>
        ) : (
          <>
            <div className={styles.tabs}>
              {[
                ["items", "Món ăn"],
                ["broths", "Nước lẩu"],
                ["pots", "Loại nồi"],
                ["packages", "Gói buffet"],
              ].map(([id, label]) => (
                <button
                  key={id}
                  aria-pressed={tab === id}
                  onClick={() => setTab(id)}
                >
                  {label}
                </button>
              ))}
            </div>
            {(tab === "items" || tab === "broths") && (
              <>
                <div className={styles.filters}>
                  <label>
                    Tìm món
                    <input
                      type="search"
                      value={q}
                      onChange={(e) => setQ(e.target.value)}
                      placeholder="Tên món, mô tả…"
                    />
                  </label>
                  {tab === "items" && (
                    <label>
                      Danh mục
                      <select
                        value={category}
                        onChange={(e) => setCategory(e.target.value)}
                      >
                        <option value="">Tất cả</option>
                        {data.categories.map((c) => (
                          <option key={c} value={c}>
                            {categoryNames[c]}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                  <label>
                    Độ cay tối đa
                    <select
                      value={spicy}
                      onChange={(e) => setSpicy(Number(e.target.value))}
                    >
                      {[0, 1, 2, 3, 4, 5].map((n) => (
                        <option key={n} value={n}>
                          {n}/5
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Thuộc gói buffet
                    <select
                      value={packageId}
                      onChange={(e) => setPackageId(e.target.value)}
                    >
                      <option value="">Tất cả món gọi riêng</option>
                      {data.packages.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Loại trừ chất dị ứng
                    <input
                      value={exclude}
                      onChange={(e) => setExclude(e.target.value)}
                      placeholder="Ví dụ: đậu nành, sữa"
                    />
                  </label>
                  <label>
                    <input
                      type="checkbox"
                      checked={vegetarian}
                      onChange={(e) => setVegetarian(e.target.checked)}
                    />
                    Chỉ món chay
                  </label>
                </div>
                <p className={styles.muted}>
                  Bộ lọc dựa trên thông tin đã nhập, không bảo đảm tránh nhiễm
                  chéo dị nguyên. Hãy trao đổi trực tiếp với nhân viên.
                </p>
                <p aria-live="polite">{filtered.length} món phù hợp</p>
                <div className={styles.grid}>
                  {filtered.map((item) => (
                    <article key={item.id} className={styles.card}>
                      <FoodCard item={item} />
                      {pack && (
                        <small>
                          Thuộc quyền lợi {pack.name}; không tính riêng theo
                          đĩa.
                        </small>
                      )}
                    </article>
                  ))}
                </div>
                {!filtered.length && (
                  <p>Không có món phù hợp. Hãy đổi bộ lọc.</p>
                )}
              </>
            )}
            {tab === "pots" && (
              <div className={styles.grid}>
                {data.pots.map((p) => (
                  <article className={styles.card} key={p.id}>
                    <h2>{p.name}</h2>
                    <p>
                      {p.compartmentCount} ngăn — tối đa {p.compartmentCount} vị
                      nước lẩu.
                    </p>
                    <p>Phụ phí loại nồi: {money(p.surcharge)}</p>
                  </article>
                ))}
                {!data.pots.length && <p>Chưa có loại nồi đang phục vụ.</p>}
              </div>
            )}
            {tab === "packages" && (
              <>
                <p>
                  Cả bàn cùng một gói. Dưới 1m miễn phí, từ 1m đến hết 1,3m trả
                  60%, trên 1,3m tính người lớn.
                </p>
                <div className={styles.grid}>
                  {data.packages.map((p) => (
                    <article className={styles.card} key={p.id}>
                      <h2>{p.name}</h2>
                      <strong className={styles.price}>
                        {money(p.price)} / người lớn
                      </strong>
                      <p>
                        Trẻ em: {money((p.price * p.childPricePercent) / 100)}
                      </p>
                      <p>
                        {p.items.length} loại món trong quyền lợi. Món tạm hết
                        có thể không hiển thị trong danh sách đang phục vụ.
                      </p>
                      <p>
                        Nước lẩu:{" "}
                        {p.includesBroths === null
                          ? "Chưa xác nhận"
                          : p.includesBroths
                            ? "Theo danh sách trong gói"
                            : "Không bao gồm"}
                        <br />
                        Đồ uống:{" "}
                        {p.includesDrinks === null
                          ? "Chưa xác nhận"
                          : p.includesDrinks
                            ? "Theo danh sách trong gói"
                            : "Không bao gồm"}
                      </p>
                      <button
                        onClick={() => {
                          setPackageId(p.id);
                          setTab("items");
                          setQ("");
                          setCategory("");
                          setVegetarian(false);
                          setSpicy(5);
                          setExclude("");
                        }}
                      >
                        Xem món trong gói
                      </button>
                    </article>
                  ))}
                </div>
                {!data.packages.length && (
                  <p>
                    Chưa có gói buffet được công bố; nhà hàng đang hoàn thiện
                    danh sách món.
                  </p>
                )}
              </>
            )}
          </>
        )}
        <nav style={{ marginTop: 32 }}>
          <Link href="/booking">Thông tin đặt bàn</Link>
          <Link href="/#contact">Liên hệ nhà hàng</Link>
          <Link href="/">Trang chủ</Link>
        </nav>
      </main>
    </>
  );
}
