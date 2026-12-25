"use client";
import { useEffect, useRef, useState } from "react";
import { API_URL } from "../../lib/auth-client";
import { money } from "../../lib/menu-client";
import type { useDishes } from "./dishes";
import styles from "./chat.module.css";

type Reply = {
  source: "gemini" | "menu";
  reply: string;
  total: number;
  warning: string | null;
  picks: {
    id: string;
    name: string;
    price: number;
    allergens: string[];
    broth: boolean;
  }[];
};
type Turn = { question: string; answer?: Reply; error?: string };

export function MenuChat({
  basket,
  guests,
  canAdd,
}: {
  basket: ReturnType<typeof useDishes>;
  guests: number;
  canAdd: boolean;
}) {
  const [turns, setTurns] = useState<Turn[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const log = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = log.current;
    if (el) {
      const latest = el.lastElementChild;
      if (latest)
        el.scrollTop +=
          latest.getBoundingClientRect().top - el.getBoundingClientRect().top;
      else el.scrollTop = 0;
    }
  }, [turns, busy]);
  async function send(text: string) {
    const question = text.trim();
    if (!question || busy) return;
    const turn: Turn = { question };
    setBusy(true);
    setInput("");
    const past = turns.slice(-9);
    const context = past.filter((t) => t.answer).slice(-3);
    setTurns([...past, turn]);
    try {
      const response = await fetch(API_URL + "/menu/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: question,
          guests,
          previous: context.map((t) => t.question),
          replies: context.map((t) => t.answer!.reply.slice(0, 700)),
          lastPicks:
            context
              .slice()
              .reverse()
              .find((t) => t.answer!.picks.length)
              ?.answer?.picks.map((p) => p.id) ?? [],
          cart: basket.cart.map((c) => c.food.id),
          cartQuantities: basket.cart.map((c) => c.quantity),
        }),
        signal: AbortSignal.timeout(13000),
      });
      if (!response.ok)
        throw Error(
          response.status === 429
            ? "Bạn đã hỏi nhiều lần. Vui lòng thử lại sau 15 phút."
            : "Chưa lấy được thực đơn. Vui lòng thử lại.",
        );
      const answer: Reply = await response.json();
      setTurns([...past, { question, answer }]);
      basket.refresh();
    } catch (e) {
      setTurns([
        ...past,
        {
          question,
          error:
            e instanceof Error && e.name === "Error"
              ? e.message
              : "Chưa kết nối được trợ lý. Bạn thử lại nhé.",
        },
      ]);
    } finally {
      setBusy(false);
    }
  }
  const invalid = guests < 1 || guests > 100 || !Number.isInteger(guests);
  return (
    <section className={styles.chat} aria-label="Trợ lý HotPotHub">
      <header>
        <span aria-hidden="true">✦</span>
        <div>
          <h3>Trợ lý HotPotHub</h3>
          <small>HotPotHub AI · {guests} khách</small>
        </div>
        {!!turns.length && (
          <button type="button" disabled={busy} onClick={() => setTurns([])}>
            Hỏi mới
          </button>
        )}
      </header>
      <div className={styles.log} ref={log} role="log" aria-live="polite">
        {!turns.length && (
          <p>
            Bạn muốn trò chuyện hay cần mình chọn món cho cả bàn?
          </p>
        )}
        {turns.map(({ question, answer, error }, i) => (
          <div key={i}>
            <p className={styles.question}>{question}</p>
            {error && <p role="alert">{error}</p>}
            {answer && (
              <div className={styles.answer}>
                <small>
                  {answer.source === "gemini" ? "Gemini" : "HotPotHub"}
                </small>
                <p>{answer.reply}</p>
                {answer.warning && (
                  <p className={styles.warning}>{answer.warning}</p>
                )}
                {!!answer.picks.length && (
                  <details>
                    <summary>
                      Xem {answer.picks.length} món · {money(answer.total)}
                    </summary>
                    {answer.picks.map((item) => {
                      const food = basket.menu?.items.find(
                        (f) =>
                          f.id === item.id &&
                          f.isAvailable &&
                          f.price === item.price &&
                          f.name === item.name,
                      );
                      const count =
                        basket.cart.find((c) => c.food.id === item.id)
                          ?.quantity ?? 0;
                      return (
                        <div className={styles.pick} key={item.id}>
                          <div>
                            <strong>{item.name}</strong>
                            <br />
                            {money(item.price)}
                            {!!item.allergens.length && (
                              <small>Dị ứng: {item.allergens.join(", ")}</small>
                            )}
                            {item.broth ? (
                              <small>Chọn ở bước thiết lập nồi.</small>
                            ) : (
                              !food && <small>Hãy kiểm tra lại thực đơn.</small>
                            )}
                          </div>
                          {canAdd && !item.broth && (
                            <button
                              type="button"
                              aria-label={"Thêm vào giỏ: " + item.name}
                              disabled={
                                !food ||
                                count >= 99 ||
                                (!count && basket.cart.length >= 100)
                              }
                              onClick={() => food && basket.change(food, 1)}
                            >
                              {count || ""} +
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </details>
                )}
              </div>
            )}
          </div>
        ))}
        {busy && <p>Mình đang xem thực đơn…</p>}
      </div>
      <div className={styles.chips}>
        {["Dưới 300k", "Món chay", "Không cay", "Nước lẩu"].map((q) => (
          <button
            key={q}
            type="button"
            disabled={busy || invalid}
            onClick={() => void send(q)}
          >
            {q}
          </button>
        ))}
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void send(input);
        }}
      >
        <input
          aria-label="Nhắn tin cho trợ lý"
          placeholder="Nhập tin nhắn…"
          value={input}
          maxLength={400}
          onChange={(e) => setInput(e.target.value)}
        />
        <button
          aria-label="Gửi câu hỏi"
          disabled={busy || invalid || !input.trim()}
        >
          ↑
        </button>
      </form>
      <small>
        {invalid
          ? "Hãy chọn số khách hợp lệ."
          : "Câu hỏi có thể được gửi tới Gemini. Không nhập thông tin cá nhân."}
      </small>
    </section>
  );
}
