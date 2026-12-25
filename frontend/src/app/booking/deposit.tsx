"use client";
import { useEffect, useState } from "react";
import { authFetch, apiMessage } from "../lib/auth-client";
import { type BookingRecord, money } from "./booking-record";
import styles from "./booking.module.css";

export function Deposit({
  booking,
  onUpdate,
}: {
  booking: BookingRecord;
  onUpdate: (updated: BookingRecord) => void;
}) {
  const [left, setLeft] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const deadline =
    booking.status === "PENDING" && booking.policySnapshot?.simulatedDeposit
      ? booking.depositDueAt
      : null;
  useEffect(() => {
    if (!deadline) return;
    const tick = () =>
      setLeft(
        Math.max(0, Math.ceil((Date.parse(deadline) - Date.now()) / 1000)),
      );
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [deadline]);
  useEffect(() => {
    if (!deadline || left !== 0) return;
    let active = true;
    const timer = setTimeout(async () => {
      try {
        const response = await authFetch("/reservations/" + booking.id);
        if (!response.ok) return;
        const updated: BookingRecord = await response.json();
        if (active && (updated.status !== "PENDING" || !updated.depositDueAt))
          onUpdate(updated);
      } catch {
        if (active)
          setError("Không tải được trạng thái mới. Hãy mở lịch sử đặt bàn.");
      }
    }, 500);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [booking.id, deadline, left, onUpdate]);
  if (!deadline) return null;
  async function pay() {
    setBusy(true);
    try {
      const r = await authFetch(
        "/reservations/" + booking.id + "/simulate-deposit",
        { method: "POST" },
      );
      const data = await r.json();
      if (!r.ok) throw Error(apiMessage(data));
      onUpdate(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Không thể mô phỏng cọc.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className={styles.notice}>
      <h3>Thanh toán mô phỏng</h3>
      {left === 0 ? (
        <p>
          Đã hết thời gian cọc. Kiểm tra lịch sử để xem trạng thái mới nhất.
        </p>
      ) : (
        <>
          <p>
            Không chuyển tiền thật. Đơn sẽ tự hủy nếu chưa cọc trước hạn.{" "}
            {left !== null && (
              <strong>
                Còn {Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}
              </strong>
            )}
          </p>
          <button
            type="button"
            disabled={busy}
            className={styles.primary}
            onClick={pay}
          >
            {busy
              ? "Đang xử lý…"
              : "Mô phỏng cọc " + money(booking.depositAmount)}
          </button>
        </>
      )}
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
