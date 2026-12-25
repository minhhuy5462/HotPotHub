"use client";
import Link from "next/link";
import { Deposit } from "./deposit";
import ui from "./management.module.css";
import {
  useRef,
  useCallback,
  useEffect,
  useState,
  type FormEvent,
} from "react";
import {
  needsEmailVerification,
  authFetch,
  checkSession,
  apiMessage,
  type AuthUser,
} from "../lib/auth-client";
import { PublicHeader } from "../components/public-home";
import {
  BookingDetails,
  bookingStatus,
  money,
  statusNames,
  when,
  type BookingRecord,
} from "./booking-record";
import styles from "./booking.module.css";
type List = {
  items: BookingRecord[];
  total: number;
  page: number;
  pageSize: number;
};
function BookingDialog({
  children,
  dismiss,
}: {
  children: React.ReactNode;
  dismiss: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className={ui.dialog}
      aria-labelledby="booking-title"
      onCancel={dismiss}
      onClick={(e) => {
        if (e.target === e.currentTarget) dismiss();
      }}
    >
      <div>
        <header>
          <h2 id="booking-title">Chi tiết đặt bàn</h2>
          <button type="button" aria-label="Đóng chi tiết" onClick={dismiss}>
            ×
          </button>
        </header>
        {children}
      </div>
    </dialog>
  );
}
export function BookingList({
  management = false,
  embedded = false,
  viewer,
}: {
  management?: boolean;
  embedded?: boolean;
  viewer?: AuthUser;
}) {
  const [data, setData] = useState<List | null>(null),
    [error, setError] = useState(""),
    [message, setMessage] = useState(""),
    [pending, setPending] = useState(false),
    [selected, setSelected] = useState<BookingRecord | null>(null);
  const [page, setPage] = useState(1),
    [status, setStatus] = useState("");
  const prefix = management ? "/management/bookings" : "/reservations";
  const [canArchive, setCanArchive] = useState(false);
  const load = useCallback(async () => {
    const user = viewer ?? (await checkSession());
    if (
      needsEmailVerification(user) ||
      (management && !["STAFF", "OWNER", "ADMIN"].includes(user.role))
    ) {
      setData(null);
      setSelected(null);
      throw new Error("Tài khoản chưa đủ điều kiện hoặc quyền truy cập.");
    }
    const q = new URLSearchParams({
      page: String(page),
      ...(status ? { status } : {}),
    });
    const r = await authFetch(prefix + (management ? "" : "/my") + "?" + q);
    const j = await r.json();
    if (!r.ok) {
      setData(null);
      setSelected(null);
      throw new Error(apiMessage(j));
    }
    setCanArchive(management && ["ADMIN", "OWNER"].includes(user.role));
    setData(j);
    setSelected((prev) =>
      prev ? ((j as List).items.find((b) => b.id === prev.id) ?? prev) : null,
    );
  }, [management, page, status, prefix, viewer]);
  useEffect(() => {
    const refresh = () => {
      void load().catch((e) =>
        setError(e instanceof Error ? e.message : "Mất kết nối."),
      );
    };
    void Promise.resolve().then(refresh);
    window.addEventListener("focus", refresh);
    const timer = window.setInterval(refresh, 30000);
    return () => {
      window.removeEventListener("focus", refresh);
      window.clearInterval(timer);
    };
  }, [load]);
  async function archive(id: string) {
    setPending(true);
    setError("");
    setMessage("");
    try {
      const response = await authFetch(prefix + "/" + id, { method: "DELETE" });
      if (!response.ok) throw new Error(apiMessage(await response.json()));
      setMessage("Đã xóa đơn đã hủy khỏi danh sách quản lý.");
      if (data?.items.length === 1 && page > 1) {
        setData(null);
        setPage(page - 1);
      } else await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Hãy tải lại danh sách.");
    } finally {
      setPending(false);
    }
  }
  async function detail(id: string) {
    setError("");
    try {
      const r = await authFetch(prefix + "/" + id);
      const j = await r.json();
      if (!r.ok) throw new Error(apiMessage(j));
      setSelected(j);
    } catch (e) {
      setSelected(null);
      setError(e instanceof Error ? e.message : "Không thể tải.");
    }
  }
  async function act(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!selected) return;
    const f = new FormData(e.currentTarget);
    const action = management ? String(f.get("action")) : "CANCEL";
    await runAction(selected, action, String(f.get("reason") ?? ""), true);
  }
  async function runAction(
    booking: BookingRecord,
    action: string,
    reason = "",
    fromDetails = false,
  ) {
    setPending(true);
    setError("");
    setMessage("");
    try {
      const r = await authFetch(
        prefix + "/" + booking.id + (management ? "/actions" : "/cancel"),
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            reason,
            ...(management ? { action } : {}),
          }),
        },
      );
      const j = await r.json();
      if (!r.ok) throw new Error(apiMessage(j));
      if (fromDetails)
        setSelected((prev) => (prev?.id === booking.id ? j : prev));
      await load();
      setMessage("Đã lưu trạng thái booking.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Không thể thực hiện.");
    } finally {
      setPending(false);
    }
  }
  const actions =
    selected?.status === "PENDING"
      ? selected.depositDueAt
        ? ["REJECT", "CANCEL"]
        : ["CONFIRM", "REJECT", "CANCEL", "NO_SHOW"]
      : selected?.status === "CONFIRMED"
        ? ["CHECK_IN", "EXTEND", "CANCEL", "NO_SHOW"]
        : selected?.status === "CHECKED_IN"
          ? ["COMPLETE"]
          : [];
  const actionNames: Record<string, string> = {
    CONFIRM: "Xác nhận",
    REJECT: "Từ chối",
    CANCEL: "Hủy bởi nhà hàng",
    NO_SHOW: "Khách không đến (sau hạn giữ)",
    CHECK_IN: "Check-in / mở phiên",
    EXTEND: "Khách báo trễ: giữ đến giờ hẹn + 30 phút",
    COMPLETE: "Hoàn tất (phải thanh toán đủ)",
  };
  const panel = selected ? (
    <>
      <BookingDetails booking={selected} />
      {management && !selected.policySnapshot?.dishChoices?.length && (
        <p className={ui.empty}>Khách không đặt món trước.</p>
      )}
      {!management && (
        <Deposit
          key={selected.id}
          booking={selected}
          onUpdate={(b) => {
            setSelected(b);
            void load().catch(() => setError("Hãy tải lại danh sách."));
          }}
        />
      )}
      {(management
        ? actions.length > 0
        : ["PENDING", "CONFIRMED"].includes(selected.status)) && (
        <form
          key={selected.id + selected.status}
          className={`${styles.form} ${styles.card}`}
          onSubmit={act}
        >
          <fieldset disabled={pending}>
            {management && (
              <label>
                Thao tác
                <select name="action">
                  {actions.map((a) => (
                    <option key={a} value={a}>
                      {actionNames[a]}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label>
              Lý do / ghi nhận {management && "(tùy chọn)"}
              <input
                required={!management}
                name="reason"
                minLength={management ? undefined : 3}
                maxLength={500}
              />
            </label>
            <button className={styles.primary}>
              {pending
                ? "Đang xử lý…"
                : management
                  ? "Thực hiện thao tác"
                  : "Hủy booking của tôi"}
            </button>
          </fieldset>
        </form>
      )}
    </>
  ) : null;
  const pagination = (
    <div className={styles.toolbar}>
      <button
        disabled={pending || page <= 1}
        onClick={() => {
          setPage(page - 1);
          setSelected(null);
        }}
      >
        Trước
      </button>
      <span>
        Trang {page} · {data?.total ?? 0} booking
      </span>
      <button
        disabled={pending || !data || page * data.pageSize >= data.total}
        onClick={() => {
          setPage(page + 1);
          setSelected(null);
        }}
      >
        Sau
      </button>
    </div>
  );
  if (management)
    return (
      <section
        className={[styles.page, ui.page, embedded ? ui.embedded : ""].join(
          " ",
        )}
      >
        {!embedded && <Link href="/dashboard">← Dashboard</Link>}
        <div className={ui.surface}>
          <header className={ui.header}>
            <div>
              <small>Lịch phục vụ</small>
              <h2>Quản lý đặt bàn</h2>
            </div>
            <div>
              <select
                aria-label="Lọc trạng thái"
                value={status}
                disabled={pending}
                onChange={(e) => {
                  setStatus(e.target.value);
                  setPage(1);
                  setData(null);
                  setMessage("");
                  setError("");
                }}
              >
                <option value="">Tất cả trạng thái</option>
                {Object.entries(statusNames).map(([v, n]) => (
                  <option key={v} value={v}>
                    {n}
                  </option>
                ))}
              </select>
              <button
                disabled={pending}
                onClick={() => {
                  setError("");
                  void load().catch((e) => setError(e.message));
                }}
              >
                Tải lại
              </button>
              <Link href="/booking" className={ui.create}>
                + Tạo đặt bàn
              </Link>
            </div>
          </header>
          {!selected && error && (
            <p role="alert" className={styles.error}>
              {error}
            </p>
          )}
          {!selected && message && (
            <p role="status" className={styles.success}>
              {message}
            </p>
          )}
          <div className={ui.scroll}>
            <table aria-label="Danh sách đặt bàn">
              <thead>
                <tr>
                  {[
                    "Khách hàng",
                    "Thời gian",
                    "Số khách",
                    "Bàn",
                    "Tiền cọc",
                    "Trạng thái",
                    "Thao tác",
                  ].map((title) => (
                    <th key={title} scope="col">
                      {title}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data?.items.map((b) => {
                  const action =
                    b.status === "CONFIRMED"
                      ? "CHECK_IN"
                      : b.status === "PENDING" && !b.depositDueAt
                        ? "CONFIRM"
                        : null;
                  const date = new Date(b.bookingAt),
                    timeZone = b.policySnapshot?.timezone ?? "Asia/Ho_Chi_Minh";
                  return (
                    <tr key={b.id}>
                      <td>
                        <strong>{b.customerName}</strong>
                        <small>
                          {b.bookingCode.slice(0, 11)} · {b.customerPhone}
                        </small>
                      </td>
                      <td>
                        <strong>
                          {date.toLocaleTimeString("vi-VN", {
                            timeZone,
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </strong>
                        <small>
                          {date.toLocaleDateString("vi-VN", { timeZone })}
                        </small>
                      </td>
                      <td>{b.guestCount} người</td>
                      <td>{b.table?.name ?? "Chưa xếp"}</td>
                      <td>{money(b.depositAmount)}</td>
                      <td>
                        <span className={ui.status} data-status={b.status}>
                          {bookingStatus(b)}
                        </span>
                      </td>
                      <td>
                        <div className={ui.actions}>
                          {canArchive && b.status === "CANCELLED" && (
                            <button
                              type="button"
                              className={ui.quick}
                              disabled={pending}
                              aria-label={"Xóa đơn đã hủy của " + b.customerName}
                              onClick={() => void archive(b.id)}
                            >
                              Xóa
                            </button>
                          )}
                          {action && (
                            <button
                              className={ui.quick}
                              disabled={pending}
                              onClick={() => void runAction(b, action)}
                            >
                              {action === "CHECK_IN" ? "Check-in" : "Xác nhận"}
                            </button>
                          )}
                          <button
                            type="button"
                            aria-haspopup="dialog"
                            aria-label={
                              "Chi tiết đặt bàn của " + b.customerName
                            }
                            disabled={pending}
                            onClick={() => {
                              setMessage("");
                              setError("");
                              setSelected(b);
                            }}
                          >
                            •••
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {data && !data.items.length && (
            <p className={ui.empty}>Không có đặt bàn phù hợp.</p>
          )}
          {!data && !error && <p role="status">Đang tải danh sách…</p>}
          {data && (data.total > data.pageSize || page > 1) && pagination}
        </div>
        {selected && (
          <BookingDialog
            dismiss={() => {
              setSelected(null);
              setError("");
            }}
          >
            {error && (
              <p role="alert" className={styles.error}>
                {error}
              </p>
            )}
            {message && (
              <p role="status" className={styles.success}>
                {message}
              </p>
            )}
            {panel}
          </BookingDialog>
        )}
      </section>
    );
  return (
    <>
      <PublicHeader />
      <section className={styles.page}>
        {!embedded && (
          <nav className={styles.toolbar}>
            <Link href="/booking">← Đặt bàn mới</Link>
            <Link href="/account">Tài khoản</Link>
          </nav>
        )}
        <h1>Đặt bàn của tôi</h1>
        <p className={styles.notice}>
          Chọn đơn để xem chi tiết, kiểm tra hạn cọc và theo dõi xác nhận của
          nhà hàng.
        </p>
        {error && (
          <p role="alert" className={styles.error}>
            {error}
          </p>
        )}
        {message && (
          <p role="status" className={styles.success}>
            {message}
          </p>
        )}
        <div className={styles.toolbar}>
          <label>
            Trạng thái{" "}
            <select
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                setPage(1);
                setSelected(null);
              }}
            >
              <option value="">Tất cả</option>
              {Object.entries(statusNames).map(([v, n]) => (
                <option key={v} value={v}>
                  {n}
                </option>
              ))}
            </select>
          </label>
          <button
            disabled={pending}
            onClick={() =>
              void load()
                .then(() => {
                  setError("");
                  if (selected) void detail(selected.id);
                })
                .catch((e) => setError(String(e)))
            }
          >
            Tải lại
          </button>
        </div>
        <div className={styles.layout}>
          <div>
            <div className={styles.records}>
              {data?.items.map((b) => (
                <button
                  key={b.id}
                  className={styles.record}
                  disabled={pending}
                  aria-pressed={selected?.id === b.id}
                  onClick={() => void detail(b.id)}
                >
                  <strong>
                    {b.customerName} · {b.guestCount} khách
                  </strong>
                  <p>
                    {when(b.bookingAt, b.policySnapshot?.timezone)} ·{" "}
                    {b.table?.name ?? "Chưa có bàn"}
                  </p>
                  <span className={styles.badge}>{bookingStatus(b)}</span>
                  <p>{b.bookingCode}</p>
                </button>
              ))}
              {data && !data.items.length && <p>Chưa có booking phù hợp.</p>}
            </div>
            {pagination}
          </div>
          <aside>{panel ?? <p>Chọn booking để xem chi tiết.</p>}</aside>
        </div>
      </section>
    </>
  );
}
