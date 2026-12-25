import Image from "next/image";
import { useState, useEffect } from "react";
import { API_URL } from "../../lib/auth-client";
import { mediaUrl } from "../../lib/restaurant-client";
import {
  categoryNames,
  normalizeText,
  money,
  type MenuData,
  type Food,
} from "../../lib/menu-client";
import css from "./order.module.css";

type Line = { food: Food; quantity: number };
export function useDishes(enabled: boolean) {
  const [menu, setMenu] = useState<MenuData>();
  const [lines, setLines] = useState<Line[]>([]);
  const [restored, setRestored] = useState(false);
  useEffect(() => {
    if (!enabled) return;
    const timer = window.setTimeout(() => {
      try {
        const saved = JSON.parse(
          sessionStorage.getItem("hotpothub:cart") || "[]",
        ) as Line[];
        if (
          Array.isArray(saved) &&
          saved.length <= 100 &&
          saved.every(
            (x) =>
              typeof x.food.id === "string" &&
              typeof x.food.name === "string" &&
              Number.isInteger(x.food.price) &&
              Number.isInteger(x.quantity) &&
              x.quantity > 0 &&
              x.quantity <= 99,
          )
        )
          setLines(saved);
      } catch {
        /* Storage can be unavailable. */
      }
      setRestored(true);
    }, 0);
    return () => clearTimeout(timer);
  }, [enabled]);
  useEffect(() => {
    if (!enabled || !restored) return;
    try {
      if (lines.length)
        sessionStorage.setItem("hotpothub:cart", JSON.stringify(lines));
      else sessionStorage.removeItem("hotpothub:cart");
    } catch {
      /* Continue in memory. */
    }
  }, [enabled, lines, restored]);
  const [failed, setFailed] = useState(false);
  const [revision, reload] = useState(0);
  useEffect(() => {
    if (!enabled) return;
    let controller: AbortController | undefined;
    const load = async () => {
      controller?.abort();
      const req = new AbortController();
      controller = req;
      try {
        const response = await fetch(API_URL + "/menu", {
          cache: "no-store",
          signal: req.signal,
        });
        if (!response.ok) throw Error();
        const data: MenuData = await response.json();
        if (!req.signal.aborted) {
          setMenu(data);
          setFailed(false);
        }
      } catch {
        if (!req.signal.aborted) setFailed(true);
      }
    };
    void load();
    const timer = setInterval(load, 30000);
    window.addEventListener("focus", load);
    return () => {
      controller?.abort();
      clearInterval(timer);
      window.removeEventListener("focus", load);
    };
  }, [enabled, revision]);
  function change(food: Food, amount: number) {
    setLines((prev) => {
      const found = prev.find((x) => x.food.id === food.id);
      if (!found) return amount > 0 ? [...prev, { food, quantity: 1 }] : prev;
      return prev
        .map((x) =>
          x === found
            ? { ...x, quantity: Math.min(99, x.quantity + amount) }
            : x,
        )
        .filter((x) => x.quantity > 0);
    });
  }
  const cart = lines.map((line) => ({
    ...line,
    current: menu?.items.find((i) => i.id === line.food.id && i.isAvailable),
  }));
  const total = lines.reduce((sum, x) => sum + x.quantity * x.food.price, 0);
  const invalid = cart.some(
    ({ food, current }) =>
      !current || food.price !== current.price || food.name !== current.name,
  );
  return {
    menu,
    cart,
    total,
    invalid,
    failed,
    change,
    refresh: () => reload((v) => v + 1),
    clear: () => setLines([]),
    items: lines.map(({ food, quantity }) => ({
      itemId: food.id,
      quantity,
      expectedPrice: food.price,
    })),
  };
}
type Basket = ReturnType<typeof useDishes>;
const symbols: Record<string, string> = {
  MEAT: "🥩",
  SEAFOOD: "🦐",
  VEGETABLE: "🥬",
  MUSHROOM: "🍄",
  NOODLE: "🍜",
  DRINK: "🥤",
  DESSERT: "🍨",
  TOFU: "🍲",
};
function Photo({ food }: { food: Food }) {
  const [bad, setBad] = useState("");
  return food.imageId && food.imageId !== bad ? (
    <Image
      unoptimized
      width={320}
      height={200}
      alt={food.image?.altText || food.name}
      src={mediaUrl(food.imageId)}
      onError={() => setBad(food.imageId!)}
    />
  ) : (
    <div className={css.placeholder} aria-hidden="true">
      <span>{symbols[food.category ?? ""] ?? "♨"}</span>
      {categoryNames[food.category ?? ""] || "HotPotHub"}
    </div>
  );
}

export function Dishes({
  basket: b,
  canOrder,
}: {
  basket: Basket;
  canOrder: boolean;
}) {
  const [category, filter] = useState("");
  const [query, search] = useState("");
  const foods = b.menu?.items.filter((i) => i.isAvailable) ?? [];
  const groups =
    b.menu?.categories.filter((c) => foods.some((i) => i.category === c)) ?? [];
  const visible = foods.filter(
    (i) =>
      (!category || category === i.category) &&
      normalizeText(i.name + " " + (i.description ?? "")).includes(
        normalizeText(query.trim()),
      ),
  );
  return (
    <section className={css.panel} id="dishes">
      <h2>Chọn món</h2>
      <div className={css.tabs}>
        {["", ...groups].map((c) => (
          <button
            type="button"
            key={c}
            aria-pressed={category === c}
            onClick={() => filter(c)}
          >
            {categoryNames[c] || "Tất cả"}
          </button>
        ))}
      </div>
      <input
        type="search"
        placeholder="Tìm tên món ăn…"
        aria-label="Tìm món"
        value={query}
        onChange={(e) => search(e.target.value)}
      />
      {b.failed ? (
        <p role="alert">
          Không cập nhật được thực đơn.{" "}
          <button type="button" onClick={b.refresh}>
            Thử lại
          </button>
        </p>
      ) : !b.menu ? (
        <p>Đang tải thực đơn…</p>
      ) : !visible.length ? (
        <p>
          Không có món phù hợp.{" "}
          <button
            type="button"
            onClick={() => {
              filter("");
              search("");
            }}
          >
            Xóa bộ lọc
          </button>
        </p>
      ) : null}
      {groups.map((c) => {
        const list = visible.filter((i) => i.category === c);
        if (!list.length) return null;
        return (
          <div key={c}>
            <h3>{categoryNames[c]}</h3>
            <div className={css.grid}>
              {list.map((i) => {
                const count =
                  b.cart.find((l) => l.food.id === i.id)?.quantity ?? 0;
                return (
                  <article key={i.id}>
                    <Photo key={i.imageId} food={i} />
                    <div className={css.info}>
                      <strong>{i.name}</strong>
                      {i.allergens.length > 0 && (
                        <small>Dị ứng: {i.allergens.join(", ")}</small>
                      )}
                      <div className={css.between}>
                        <b>{money(i.price)}</b>
                        <button
                          type="button"
                          aria-label={"Thêm " + i.name}
                          disabled={
                            !canOrder ||
                            count >= 99 ||
                            (!count && b.cart.length >= 100)
                          }
                          onClick={() => b.change(i, 1)}
                        >
                          {count || ""} +
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        );
      })}
    </section>
  );
}
export function Cart({ basket: b }: { basket: Basket }) {
  return (
    <>
      <div className={css.between}>
        <h2>Giỏ món ({b.cart.length})</h2>
        {!!b.cart.length && (
          <button type="button" onClick={b.clear}>
            Xóa tất cả
          </button>
        )}
      </div>
      {!b.cart.length && (
        <p>Chưa chọn món. Bạn vẫn có thể đặt bàn và gọi món tại quán.</p>
      )}
      <div className={css.lines}>
        {b.cart.map(({ food, quantity, current }) => (
          <div key={food.id} className={css.line}>
            <Photo food={food} />
            <div>
              <strong>{food.name}</strong>
              <div className={css.between}>
                <span>{money(food.price * quantity)}</span>
                <div className={css.counter}>
                  <button
                    type="button"
                    aria-label={"Giảm " + food.name}
                    onClick={() => b.change(food, -1)}
                  >
                    −
                  </button>
                  {quantity}
                  <button
                    type="button"
                    disabled={quantity >= 99}
                    aria-label={"Tăng " + food.name}
                    onClick={() => b.change(food, 1)}
                  >
                    +
                  </button>
                </div>
              </div>
              {(!current ||
                current.price !== food.price ||
                current.name !== food.name) && (
                <p role="alert">
                  {!current
                    ? "Đã ngừng bán. Hãy xóa món."
                    : "Món đã thay đổi. Hãy xóa và chọn lại."}
                </p>
              )}
            </div>
            <button
              type="button"
              aria-label={"Xóa " + food.name}
              onClick={() => b.change(food, -99)}
            >
              ×
            </button>
          </div>
        ))}
      </div>
      <div className={css.between} aria-live="polite">
        <strong>Tạm tính món ăn</strong>
        <em>{money(b.total)}</em>
      </div>
      <small>Không bao gồm nồi, nước lẩu và phụ phí tại quán.</small>
    </>
  );
}
