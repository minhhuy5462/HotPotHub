import styles from "./booking.module.css";
export const statusNames: Record<string, string> = {
  PENDING: "Chờ xác nhận",
  CONFIRMED: "Đã xác nhận",
  CHECKED_IN: "Đang phục vụ",
  COMPLETED: "Hoàn tất",
  CANCELLED: "Đã hủy",
  REJECTED: "Từ chối",
  NO_SHOW: "Khách không đến",
};
export type BookingRecord = {
  id: string;
  bookingCode: string;
  customerName: string;
  customerPhone: string;
  guestCount: number;
  adultCount: number | null;
  childCount: number | null;
  freeChildCount: number | null;
  bookingAt: string;
  endsAt: string;
  holdUntil: string | null;
  status: string;
  note: string | null;
  diningMode: string;
  depositAmount: number;
  depositDueAt: string | null;
  preorderTotal: number;
  tableId: string | null;
  table: { name: string; area: string } | null;
  packageSnapshot: {
    name: string;
    price: number;
    childPricePercent: number;
  } | null;
  policySnapshot: {
    simulatedDeposit?: boolean;
    simulatedPaidAt?: string;
    dishChoices?: {
      itemId: string;
      name: string;
      quantity: number;
      unitPrice: number;
    }[];
    timezone?: string;
    potName?: string;
    brothPreferences?: { name: string; compartment: number; price: number }[];
  } | null;
  potType: { name: string; compartmentCount: number } | null;
  broths: {
    compartment: number;
    price: number;
    broth: { name: string; isAvailable: boolean };
  }[];
  session: {
    id: string;
    status: string;
    checkedInAt: string;
    expectedEndAt: string;
  } | null;
  cancellationReason: string | null;
};
export const when = (value: string, timezone = "Asia/Ho_Chi_Minh") =>
  new Intl.DateTimeFormat("vi-VN", {
    timeZone: timezone,
    dateStyle: "short",
    timeStyle: "short",
  }).format(new Date(value));
export const money = (n: number) =>
  new Intl.NumberFormat("vi-VN").format(n) + "đ";
export function bookingStatus(b: BookingRecord) {
  return b.status === "PENDING" &&
    b.depositDueAt &&
    b.policySnapshot?.simulatedDeposit
    ? "Chờ cọc mô phỏng"
    : (statusNames[b.status] ?? b.status);
}
export function BookingDetails({ booking: b }: { booking: BookingRecord }) {
  const tz = b.policySnapshot?.timezone ?? "Asia/Ho_Chi_Minh";
  return (
    <div className={styles.record}>
      <span className={styles.badge}>{bookingStatus(b)}</span>
      <h3>
        {b.customerName} · {b.guestCount} khách
      </h3>
      <p>Mã đặt bàn: {b.bookingCode}</p>
      <dl>
        <dt>Giờ hẹn</dt>
        <dd>
          {when(b.bookingAt, tz)} ({tz})
        </dd>
        {["PENDING", "CONFIRMED"].includes(b.status) && (
          <>
            <dt>Dự kiến kết thúc</dt>
            <dd>{when(b.endsAt, tz)}</dd>
          </>
        )}
        <dt>Bàn / khu vực</dt>
        <dd>
          {b.table ? `${b.table.name} · ${b.table.area}` : "Chưa phân bàn"}
        </dd>
        <dt>Hình thức</dt>
        <dd>
          {b.diningMode === "BUFFET"
            ? `Buffet · ${b.packageSnapshot?.name ?? "Gói đã chọn"}`
            : "Gọi món"}
        </dd>
        <dt>Nhóm khách</dt>
        <dd>
          {b.adultCount ?? "—"} người lớn · {b.childCount ?? "—"} trẻ 1–1,3m ·{" "}
          {b.freeChildCount ?? "—"} trẻ dưới 1m
        </dd>
        <dt>Liên hệ</dt>
        <dd>{b.customerPhone}</dd>
        <dt>
          {b.policySnapshot?.simulatedPaidAt
            ? "Đã cọc mô phỏng"
            : "Cọc yêu cầu"}
        </dt>
        <dd>{money(b.depositAmount)}</dd>
        {b.depositDueAt && b.status === "PENDING" && (
          <>
            <dt>Hạn cọc</dt>
            <dd>{when(b.depositDueAt, tz)}</dd>
          </>
        )}
        {b.holdUntil && (
          <>
            <dt>Hạn giữ bàn</dt>
            <dd>{when(b.holdUntil, tz)}</dd>
          </>
        )}
        {b.session && (
          <>
            <dt>Check-in</dt>
            <dd>{when(b.session.checkedInAt, tz)}</dd>
            <dt>Kết thúc dự kiến</dt>
            <dd>{when(b.session.expectedEndAt, tz)}</dd>
          </>
        )}
      </dl>
      {!!b.policySnapshot?.dishChoices?.length && (
        <>
          <h4>Món đặt trước · {money(b.preorderTotal)}</h4>
          {b.policySnapshot.dishChoices.map((line) => (
            <p key={line.itemId}>
              {line.name} × {line.quantity} ·{" "}
              {money(line.quantity * line.unitPrice)}
            </p>
          ))}
        </>
      )}
      {b.potType && (
        <>
          <h4>Lựa chọn nồi (không tính vào tiền cọc)</h4>
          <p>{b.policySnapshot?.potName ?? b.potType.name}</p>
          <ul>
            {b.broths.map((x) => (
              <li key={x.compartment}>
                Ngăn {x.compartment}:{" "}
                {b.policySnapshot?.brothPreferences?.find(
                  (p) => p.compartment === x.compartment,
                )?.name ?? x.broth.name}
                {!x.broth.isAvailable ? " (hiện ngừng bán)" : ""}
              </li>
            ))}
          </ul>
        </>
      )}
      {b.note && <p>Ghi chú: {b.note}</p>}
      {b.cancellationReason && <p>Lý do hủy/từ chối: {b.cancellationReason}</p>}
    </div>
  );
}
