"use client";
import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  needsEmailVerification,
  authFetch,
  checkSession,
  apiMessage,
  type AuthUser,
} from "../../lib/auth-client";
import styles from "./tables.module.css";
type Area = { id: string; name: string; isActive: boolean };
type Kind = Area & {
  capacity: number;
  stoveType: string;
  stoveCount: number;
  hasHood: boolean;
  surcharge: number;
};
type Dish = {
  id: string;
  name: string;
  price: number;
  packageItems: { packageId: string }[];
};
type Line = {
  id: string;
  itemId: string;
  nameSnapshot: string;
  quantity: number;
  unitPrice: number;
  chargeType: string;
  updatedAt: string;
  status: "PENDING" | "PREPARING" | "READY" | "SERVED" | "CANCELLED";
};
type Session = {
  checkedInAt: string;
  buffetPackageId: string | null;
  packageSnapshot: {
    name: string;
    price: number;
    childPricePercent: number;
  } | null;
  policySnapshot: { simulatedPaidAt?: string } | null;
  invoice: { status: string; totalAmount: number } | null;
  orders: { source: string; items: Line[] }[];
  id: string;
  status: string;
  customerName: string;
  guestCount: number;
  adultCount: number;
  childCount: number;
  freeChildCount: number;
  diningMode: string;
  expectedEndAt: string;
};
type Allocation = {
  id: string;
  startsAt: string;
  endsAt: string;
  session: Session | null;
  booking: {
    bookingCode: string;
    guestCount: number;
    depositAmount: number;
    customerName: string;
    bookingAt: string;
  } | null;
};
type Table = Area & {
  areaId: string | null;
  area: string;
  tableTypeId: string;
  tableType: Kind;
  status: string;
  displayStatus:
    "AVAILABLE" | "OCCUPIED" | "RESERVED" | "CLEANING" | "MAINTENANCE";
  cleaningUntil: string | null;
  allocations: Allocation[];
};
export type FloorData = {
  pendingBookings: number;
  upcoming: {
    id: string;
    bookingAt: string;
    customerName: string;
    guestCount: number;
    tableId: string | null;
    status: "PENDING" | "CONFIRMED";
  }[];
  employees: { id: string }[];
  timezone: string;
  serverTime: string;
  openTime: string;
  closeTime: string;
  closesAt: string | null;
  diningMinutes: number;
  cleaningMinutes: number;
  dishes: Dish[];
  isDemo: boolean;
  tables: Table[];
  areas: Area[];
  types: Kind[];
  packages: { id: string; name: string; price: number }[];
};
type Data = FloorData;
const clock = (date: string) =>
  new Date(date).toLocaleTimeString("vi-VN", {
    hour: "2-digit",
    minute: "2-digit",
  });
export function details(t: Table) {
  const allocation = t.allocations.find(
    (a) => a.session && ["OPEN", "CHECKOUT"].includes(a.session.status),
  );
  const session = t.status === "OCCUPIED" ? allocation?.session : null;
  const booking =
    allocation?.booking ?? t.allocations.find((a) => a.booking)?.booking;
  const lines =
    session?.orders.flatMap((o) =>
      o.items
        .filter((l) => l.status !== "CANCELLED")
        .map((l) => ({ ...l, preorder: o.source === "PREORDER" })),
    ) ?? [];
  const pack = session?.packageSnapshot;
  const buffet =
    session && pack
      ? Math.round(
          pack.price *
            (session.adultCount +
              (session.childCount * pack.childPricePercent) / 100),
        )
      : 0;
  const food = lines.reduce((sum, l) => sum + l.quantity * l.unitPrice, 0);
  const deposit = session?.policySnapshot?.simulatedPaidAt
    ? (booking?.depositAmount ?? 0)
    : 0;
  return {
    session,
    booking,
    lines,
    buffet,
    food,
    deposit,
    total: food + buffet,
  };
}
const labels: Record<string, string> = {
  AVAILABLE: "Trống",
  RESERVED: "Đã đặt",
  OCCUPIED: "Đang phục vụ",
  CLEANING: "Đang dọn",
  MAINTENANCE: "Bảo trì",
};
const time = (s: string) => new Date(s).toLocaleString("vi-VN");
const amount = (n: number) => new Intl.NumberFormat("vi-VN").format(n) + "đ";
type Mutate = (
  path: string,
  payload: object,
  method?: string,
) => Promise<boolean>;
export function TableManager({
  embedded = false,
  viewer,
  initialId = "",
  onData,
}: {
  initialId?: string;
  onData?: (d: Data) => void;
  embedded?: boolean;
  viewer?: AuthUser;
}) {
  const [data, setData] = useState<Data | null>(null),
    [role, setRole] = useState(""),
    [error, setError] = useState(""),
    [message, setMessage] = useState(""),
    [pending, setPending] = useState(false);
  const [selected, setSelected] = useState(initialId),
    [area, setArea] = useState(""),
    [status, setStatus] = useState(""),
    [tab, setTab] = useState("floor");
  const [editing, setEditing] = useState<Area | Kind | Table | null>(null);
  const load = useCallback(async () => {
    const user = viewer ?? (await checkSession());
    if (
      needsEmailVerification(user) ||
      !["ADMIN", "OWNER", "STAFF"].includes(user.role)
    ) {
      setData(null);
      throw new Error(
        "Tài khoản chưa đủ điều kiện hoặc quyền nhân viên/quản lý.",
      );
    }
    const res = await authFetch("/management/tables");
    if (!res.ok) {
      setData(null);
      throw new Error("Không thể tải sơ đồ bàn.");
    }
    const floor: Data = await res.json();
    setData(floor);
    onData?.(floor);
    setRole(user.role);
  }, [viewer, onData]);
  useEffect(() => {
    const refresh = () => {
      void load().catch((e) =>
        setError(e instanceof Error ? e.message : "Mất kết nối."),
      );
    };
    void Promise.resolve().then(refresh);
    window.addEventListener("focus", refresh);
    const timer = window.setInterval(refresh, 10000);
    return () => {
      window.removeEventListener("focus", refresh);
      window.clearInterval(timer);
    };
  }, [load]);
  const mutate: Mutate = async (path, payload, method = "POST") => {
    setPending(true);
    setError("");
    setMessage("");
    try {
      const res = await authFetch("/management/tables" + path, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const result = await res.json();
      if (!res.ok) throw new Error(apiMessage(result));
      await load();
      if (path.endsWith("/walk-in")) {
        setStatus("");
        setSelected(path.split("/")[1]);
      }
      setMessage(
        path.endsWith("/pay") ? "Đã ghi nhận thanh toán." : "Đã cập nhật.",
      );
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Không thể kết nối.");
      return false;
    } finally {
      setPending(false);
    }
  };
  const visible =
    data?.tables.filter(
      (t) =>
        (!area || t.areaId === area) && (!status || t.displayStatus === status),
    ) ?? [];
  const chosen =
    visible.find((t) => t.id === selected) ??
    visible.find((t) => t.status === "OCCUPIED") ??
    visible[0];
  const canEdit = role === "OWNER" || role === "ADMIN";
  return (
    <section className={styles.page}>
      {!embedded && <Link href="/dashboard">← Dashboard</Link>}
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
        <button
          disabled={pending}
          onClick={() =>
            void load()
              .then(() => setError(""))
              .catch((e) => setError(String(e)))
          }
        >
          Tải lại
        </button>
        {["floor", ...(canEdit ? ["tables", "types", "areas"] : [])].map(
          (x) => (
            <button
              key={x}
              aria-pressed={tab === x}
              onClick={() => {
                setTab(x);
                setEditing(null);
              }}
            >
              {
                {
                  floor: "Sơ đồ bàn",
                  tables: "Thiết lập bàn",
                  types: "Loại bàn",
                  areas: "Khu vực",
                }[x]
              }
            </button>
          ),
        )}
      </div>
      {!data ? (
        <p>Đang tải sơ đồ bàn…</p>
      ) : tab === "floor" ? (
        <>
          <div className={styles.floor}>
            <div className={styles.board}>
              <header className={styles.heading}>
                <div>
                  <small>Cập nhật trực tiếp</small>
                  <h2>Sơ đồ bàn</h2>
                </div>
                <select
                  aria-label="Khu vực"
                  value={area}
                  onChange={(e) => setArea(e.target.value)}
                >
                  <option value="">Tất cả khu vực</option>
                  {data.areas.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
                <div className={styles.filters}>
                  {["", ...Object.keys(labels)].map((v) => (
                    <button
                      key={v}
                      aria-pressed={status === v}
                      onClick={() => setStatus(v)}
                    >
                      {v === "OCCUPIED" ? "Đang dùng" : (labels[v] ?? "Tất cả")}
                    </button>
                  ))}
                </div>
              </header>
              <div className={styles.grid}>
                {visible.map((t) => {
                  const { session, booking, lines, total } = details(t);
                  const guest =
                    session ??
                    (t.displayStatus === "RESERVED" ? booking : null);
                  const start = session?.checkedInAt ?? booking?.bookingAt;
                  return (
                    <button
                      key={t.id}
                      className={styles.card}
                      data-state={t.displayStatus}
                      aria-pressed={chosen?.id === t.id}
                      onClick={() => {
                        setSelected(t.id);
                        setError("");
                        setMessage("");
                        if (window.matchMedia("(max-width: 850px)").matches)
                          document
                            .getElementById("table-detail")
                            ?.scrollIntoView();
                      }}
                    >
                      <span className={styles.row}>
                        <strong>{t.name}</strong>
                        <b>
                          {t.isActive
                            ? t.displayStatus === "OCCUPIED"
                              ? "Đang dùng"
                              : labels[t.displayStatus]
                            : "Ngừng dùng"}
                        </b>
                      </span>
                      <span>
                        {t.area} · {t.tableType.capacity} chỗ
                      </span>
                      <span className={styles.guest}>
                        {guest ? (
                          <>
                            <strong>{guest.customerName}</strong>
                            {guest.guestCount} khách · {start && clock(start)}
                          </>
                        ) : t.isActive && t.displayStatus === "AVAILABLE" ? (
                          booking ? (
                            "Có lịch đặt · " + time(booking.bookingAt)
                          ) : (
                            "Sẵn sàng nhận khách"
                          )
                        ) : null}
                      </span>
                      <span className={styles.row}>
                        {lines.length} món
                        <strong>{total ? amount(total) : "—"}</strong>
                      </span>
                    </button>
                  );
                })}
              </div>
              {!visible.length && <p>Không có bàn phù hợp.</p>}
            </div>
            <aside id="table-detail" className={styles.detail}>
              {chosen ? (
                <TableDetail
                  key={chosen.id + (details(chosen).session?.id ?? "")}
                  table={chosen}
                  data={data}
                  pending={pending}
                  mutate={mutate}
                />
              ) : (
                <p>
                  Chọn một bàn để xem lịch, mở phiên hoặc chuyển trạng thái.
                </p>
              )}
            </aside>
          </div>
        </>
      ) : canEdit ? (
        <div className={styles.layout}>
          <div className={styles.list}>
            <button onClick={() => setEditing(null)}>+ Tạo mới</button>
            {(tab === "tables"
              ? data.tables
              : tab === "types"
                ? data.types
                : data.areas
            ).map((row) => (
              <button key={row.id} onClick={() => setEditing(row)}>
                {row.name}
                <span>{row.isActive ? "Đang sử dụng" : "Ngừng sử dụng"}</span>
              </button>
            ))}
          </div>
          <ConfigForm
            key={tab + (editing?.id ?? "new")}
            tab={tab}
            row={editing}
            data={data}
            pending={pending}
            mutate={mutate}
          />
        </div>
      ) : null}
    </section>
  );
}
const stages = {
  PENDING: "Chờ bếp",
  PREPARING: "Đang làm",
  READY: "Sẵn sàng",
  SERVED: "Đã phục vụ",
  CANCELLED: "Đã hủy",
};
const nextStep: Record<string, Line["status"]> = {
  PENDING: "PREPARING",
  PREPARING: "READY",
  READY: "SERVED",
};
function Orders({
  table,
  dishes,
  pending,
  mutate,
}: {
  table: Table;
  dishes: Dish[];
  pending: boolean;
  mutate: Mutate;
}) {
  const { session, lines, buffet, food, deposit, total } = details(table);
  if (!session) return null;
  const path = "/" + table.id + "/orders";
  const paid = session.invoice?.status === "PAID";
  const due = total - deposit;
  const locked =
    pending ||
    session.status !== "OPEN" ||
    !!(session.invoice && session.invoice.status !== "VOID");
  const price = (d: Dish) =>
    d.packageItems.some((p) => p.packageId === session.buffetPackageId)
      ? 0
      : d.price;
  function change(l: Line, action: string) {
    void mutate(
      path + "/" + l.id,
      { action, sessionId: session!.id, updatedAt: l.updatedAt },
      "PATCH",
    );
  }
  return (
    <>
      <div className={styles.facts}>
        <span>
          Khách hàng<strong>{session.customerName}</strong>
        </span>
        <span>
          Số khách<strong>{session.guestCount}</strong>
        </span>
        <span>
          Mở bàn<strong>{clock(session.checkedInAt)}</strong>
        </span>
      </div>
      <form
        className={styles.add}
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          const d = dishes.find((i) => i.id === f.get("dish"));
          if (d)
            void mutate(path, {
              sessionId: session.id,
              itemId: d.id,
              quantity: Number(f.get("quantity")),
              expectedPrice: price(d),
            });
        }}
      >
        <select name="dish" aria-label="Chọn món" required>
          <option value="">Chọn món</option>
          {dishes.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name} ·{" "}
              {price(d) === 0 && session.buffetPackageId
                ? "Trong gói"
                : amount(d.price)}
            </option>
          ))}
        </select>
        <input
          aria-label="Số lượng"
          name="quantity"
          type="number"
          min="1"
          max="99"
          defaultValue="1"
          required
        />
        <button disabled={locked || !dishes.length}>+ Thêm món</button>
      </form>
      <div className={styles.row}>
        <h3>Món của bàn</h3>
        <span>{lines.length} dòng món</span>
      </div>
      {lines.map((l) => {
        const next = nextStep[l.status];
        return (
          <div key={l.id} className={styles.line}>
            <div className={styles.row}>
              <strong>{l.nameSnapshot}</strong>
              <div>
                <button
                  aria-label={"Giảm " + l.nameSnapshot}
                  disabled={
                    locked ||
                    l.status !== "PENDING" ||
                    l.quantity === 1 ||
                    l.preorder
                  }
                  onClick={() => change(l, "LESS")}
                >
                  −
                </button>{" "}
                {l.quantity}{" "}
                <button
                  aria-label={"Tăng " + l.nameSnapshot}
                  disabled={
                    locked ||
                    l.status !== "PENDING" ||
                    l.quantity >= 99 ||
                    l.preorder
                  }
                  onClick={() => change(l, "MORE")}
                >
                  +
                </button>
              </div>
              <strong>{amount(l.unitPrice * l.quantity)}</strong>
            </div>
            <small>
              {l.preorder ? "Đặt trước · " : ""}
              {l.chargeType === "BUFFET_INCLUDED"
                ? "Trong gói"
                : amount(l.unitPrice)}{" "}
              · {stages[l.status]}
            </small>
            <select
              aria-label={"Trạng thái " + l.nameSnapshot}
              disabled={pending || (!paid && locked) || !next}
              value={l.status}
              onChange={(e) => change(l, e.target.value)}
            >
              <option value={l.status}>{stages[l.status]}</option>
              {next && <option value={next}>{stages[next]}</option>}
              {!locked && l.status === "PENDING" && !l.preorder && (
                <option value="CANCELLED">Hủy món</option>
              )}
            </select>
          </div>
        );
      })}
      <div className={styles.bill}>
        <div className={styles.row}>
          Tiền món<b>{amount(food)}</b>
        </div>
        {session.packageSnapshot && (
          <div className={styles.row}>
            {session.packageSnapshot.name}
            <b>{amount(buffet)}</b>
          </div>
        )}
        {deposit > 0 && (
          <div className={styles.row}>
            Cọc mô phỏng<b>−{amount(deposit)}</b>
          </div>
        )}
        <div className={styles.row}>
          {paid ? "Đã thanh toán" : "Cần thanh toán"}
          <strong>
            {amount(paid ? session.invoice!.totalAmount - deposit : due)}
          </strong>
        </div>
        <small>Đã gồm thuế, chưa tính phụ phí.</small>
        {paid ? (
          <p className={styles.paid} role="status">
            ✓ Đã thanh toán
          </p>
        ) : (
          <>
            <button
              className={styles.pay}
              type="button"
              disabled={
                locked || (!lines.length && !session.packageSnapshot) || due < 0
              }
              onClick={() =>
                void mutate("/" + table.id + "/pay", {
                  sessionId: session.id,
                  expectedAmount: due,
                })
              }
            >
              Thanh toán · {amount(due)}
            </button>
            <small>
              Bấm để ghi nhận đã thu tiền mặt tại quán. Sau khi thanh toán không
              thể sửa món.
            </small>
          </>
        )}
      </div>
    </>
  );
}
function Guests({ session }: { session?: Session }) {
  return (
    <>
      <label>
        Người lớn (trên 1,3m)
        <input
          required
          type="number"
          name="adultCount"
          min="0"
          max="100"
          defaultValue={session?.adultCount ?? 1}
        />
      </label>
      <label>
        Trẻ 1m–1,3m (trả 60%)
        <input
          required
          type="number"
          name="childCount"
          min="0"
          max="100"
          defaultValue={session?.childCount ?? 0}
        />
      </label>
      <label>
        Trẻ dưới 1m (miễn phí)
        <input
          required
          type="number"
          name="freeChildCount"
          min="0"
          max="100"
          defaultValue={session?.freeChildCount ?? 0}
        />
      </label>
    </>
  );
}
const guests = (f: FormData) => ({
  adultCount: Number(f.get("adultCount")),
  childCount: Number(f.get("childCount")),
  freeChildCount: Number(f.get("freeChildCount")),
});
function TableDetail({
  table: t,
  data,
  pending,
  mutate,
}: {
  table: Table;
  data: Data;
  pending: boolean;
  mutate: Mutate;
}) {
  const [mode, setMode] = useState("A_LA_CARTE");
  const { session } = details(t);
  const next = t.allocations
    .filter(
      (a) =>
        a.booking &&
        !a.session &&
        Date.parse(a.startsAt) > Date.parse(data.serverTime),
    )
    .sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt))[0];
  const limit = Math.max(
    0,
    Math.min(
      data.diningMinutes,
      next
        ? Math.floor(
            (Date.parse(next.startsAt) - Date.parse(data.serverTime)) / 60000,
          ) - data.cleaningMinutes
        : Infinity,
    ),
  );
  const [duration, setDuration] = useState("");
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    if (session) await mutate("/" + t.id + "/guests", guests(f), "PATCH");
    else
      await mutate("/" + t.id + "/walk-in", {
        ...guests(f),
        diningMinutes: Number(duration || limit),
        customerName: String(f.get("customerName")).trim() || "Khách vãng lai",
        customerPhone: String(f.get("customerPhone")),
        diningMode: mode,
        ...(mode === "BUFFET"
          ? { buffetPackageId: String(f.get("buffetPackageId")) }
          : {}),
      });
  }
  return (
    <>
      <header className={styles.heading}>
        <div>
          <small>{labels[t.displayStatus]}</small>
          <h2>{t.name}</h2>
          {t.area} · Tối đa {t.tableType.capacity} khách
        </div>
        <b>{t.name.replace("Bàn ", "B")}</b>
      </header>
      {session?.expectedEndAt && (
        <p>Dự kiến kết thúc: {time(session.expectedEndAt)}</p>
      )}
      {session && (
        <Orders
          table={t}
          dishes={data.dishes}
          pending={pending}
          mutate={mutate}
        />
      )}
      {!session && (
        <p>
          {t.tableType.stoveCount} bếp · {t.tableType.hasHood ? "Có" : "Không"}{" "}
          hút khói · Phụ phí cấu hình {amount(t.tableType.surcharge)}
        </p>
      )}
      {t.cleaningUntil && t.status === "CLEANING" && (
        <p>Dọn ít nhất đến {time(t.cleaningUntil)}</p>
      )}
      {t.allocations
        .filter((a) => a.booking && !a.session)
        .map((a) => (
          <p className={styles.note} key={a.id}>
            Đặt trước {a.booking!.bookingCode}: {a.booking!.customerName}
            <br />
            {time(a.startsAt)} – {time(a.endsAt)} (gồm dọn bàn)
          </p>
        ))}
      {t.displayStatus === "RESERVED" && (
        <p className={styles.note}>
          Bàn đang được giữ cho khách đặt trước.{" "}
          <Link href="/dashboard/bookings">
            Mở danh sách đặt bàn để check-in →
          </Link>
        </p>
      )}
      {t.isActive &&
        session?.invoice?.status !== "PAID" &&
        (session || t.displayStatus === "AVAILABLE") && (
          <details open={!session}>
            <summary>{session ? "Điều chỉnh số khách" : "Mở bàn"}</summary>
            <form
              className={styles.form}
              key={session?.id ?? "open"}
              onSubmit={submit}
            >
              <fieldset disabled={pending}>
                <h3>
                  {session ? "Cập nhật phiên phục vụ" : "Mở bàn khách vãng lai"}
                </h3>
                {!session && (
                  <>
                    <label>
                      Tên khách
                      <input
                        name="customerName"
                        maxLength={120}
                        defaultValue="Khách vãng lai"
                      />
                    </label>
                    <label>
                      Thời lượng dự kiến (phút)
                      <input
                        type="number"
                        min={1}
                        max={limit}
                        placeholder={String(limit)}
                        value={duration}
                        onChange={(e) => setDuration(e.target.value)}
                      />
                      <small>
                        {limit
                          ? "Tối đa " +
                            limit +
                            " phút" +
                            (next ? " để kịp dọn bàn trước lượt sau" : "")
                          : "Không còn thời gian phục vụ trước lượt sau."}
                        {data.closesAt
                          ? " · Kết thúc chậm nhất lúc " + data.closeTime
                          : " · Ngoài giờ mở cửa"}
                      </small>
                    </label>
                    <label>
                      Điện thoại
                      <input name="customerPhone" maxLength={25} />
                    </label>
                    <label>
                      Hình thức
                      <select
                        value={mode}
                        onChange={(e) => setMode(e.target.value)}
                      >
                        <option value="A_LA_CARTE">Gọi món</option>
                        <option value="BUFFET">Buffet</option>
                      </select>
                    </label>
                    {mode === "BUFFET" && (
                      <label>
                        Gói dùng chung cả bàn
                        <select name="buffetPackageId" required>
                          <option value="">Chọn gói</option>
                          {data.packages.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.name} · {amount(p.price)}
                            </option>
                          ))}
                        </select>
                      </label>
                    )}
                  </>
                )}
                <Guests session={session ?? undefined} />
                <button type="submit" disabled={!session && !limit}>
                  {session ? "Lưu số khách" : "Mở bàn"}
                </button>
              </fieldset>
            </form>
          </details>
        )}
      {session && (
        <>
          <form
            className={styles.form}
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              void mutate("/" + t.id + "/finish", {
                action: f.get("action"),
                reason: f.get("reason"),
              });
            }}
          >
            <h3>Kết thúc phiên</h3>
            <label>
              Thao tác
              <select name="action">
                <option value="CLOSE">
                  Đóng bàn — yêu cầu đã thanh toán đủ
                </option>
                {session.invoice?.status !== "PAID" && (
                  <option value="CANCEL_EMPTY">
                    Hủy phiên vãng lai chưa có đơn/hóa đơn
                  </option>
                )}
              </select>
            </label>
            <label>
              Lý do (tùy chọn)
              <input name="reason" maxLength={500} />
            </label>
            <button disabled={pending}>Xác nhận</button>
          </form>
        </>
      )}
      {t.isActive && (
        <div className={styles.toolbar}>
          {(t.displayStatus === "AVAILABLE"
            ? ["CLEANING", "MAINTENANCE"]
            : ["CLEANING", "MAINTENANCE"].includes(t.status)
              ? ["AVAILABLE"]
              : []
          ).map((status) => (
            <button
              disabled={pending}
              key={status}
              onClick={() =>
                void mutate("/" + t.id + "/state", { status }, "PATCH")
              }
            >
              {status === "AVAILABLE"
                ? "Hoàn tất, đưa về trống"
                : labels[status]}
            </button>
          ))}
        </div>
      )}
    </>
  );
}
function ConfigForm({
  tab,
  row,
  data,
  pending,
  mutate,
}: {
  tab: string;
  row: Area | Kind | Table | null;
  data: Data;
  pending: boolean;
  mutate: Mutate;
}) {
  const kind = row as Kind | null,
    table = row as Table | null;
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const payload = {
      name: String(f.get("name")),
      isActive: f.get("isActive") === "on",
      ...(tab === "tables"
        ? { tableTypeId: f.get("tableTypeId"), areaId: f.get("areaId") }
        : {}),
      ...(tab === "types"
        ? {
            capacity: Number(f.get("capacity")),
            stoveType: f.get("stoveType"),
            stoveCount: Number(f.get("stoveCount")),
            hasHood: f.get("hasHood") === "on",
            surcharge: Number(f.get("surcharge")),
          }
        : {}),
    };
    await mutate(
      (tab === "tables" ? "" : "/" + tab) + (row ? "/" + row.id : ""),
      payload,
      row ? "PATCH" : "POST",
    );
  }
  return (
    <form className={`${styles.form} ${styles.editor}`} onSubmit={save}>
      <fieldset disabled={pending}>
        <h2>{row ? "Chỉnh sửa" : "Tạo mới"}</h2>
        <label>
          Tên
          <input
            name="name"
            required
            maxLength={100}
            defaultValue={row?.name ?? ""}
          />
        </label>
        {tab === "tables" && (
          <>
            <label>
              Khu vực
              <select required name="areaId" defaultValue={table?.areaId ?? ""}>
                <option value="">Chọn khu vực</option>
                {data.areas.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                    {!a.isActive ? " (ngừng)" : ""}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Loại bàn
              <select
                required
                name="tableTypeId"
                defaultValue={table?.tableTypeId ?? ""}
              >
                <option value="">Chọn loại bàn</option>
                {data.types.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name} · {a.capacity} khách{!a.isActive ? " (ngừng)" : ""}
                  </option>
                ))}
              </select>
            </label>
          </>
        )}
        {tab === "types" && (
          <>
            <label>
              Sức chứa
              <input
                required
                type="number"
                name="capacity"
                min="1"
                max="100"
                defaultValue={kind?.capacity ?? 4}
              />
            </label>
            <label>
              Loại bếp
              <select
                name="stoveType"
                defaultValue={kind?.stoveType ?? "INDUCTION"}
              >
                <option value="NONE">Không bếp</option>
                <option value="ELECTRIC">Điện</option>
                <option value="INDUCTION">Từ</option>
                <option value="GAS">Gas</option>
              </select>
            </label>
            <label>
              Số bếp
              <input
                required
                type="number"
                name="stoveCount"
                min="0"
                max="20"
                defaultValue={kind?.stoveCount ?? 1}
              />
            </label>
            <label>
              Hút khói
              <input
                name="hasHood"
                type="checkbox"
                defaultChecked={kind?.hasHood ?? true}
              />
            </label>
            <label>
              Phụ phí cấu hình (VNĐ)
              <input
                required
                type="number"
                name="surcharge"
                min="0"
                max="10000000"
                defaultValue={kind?.surcharge ?? 0}
              />
            </label>
          </>
        )}
        <label>
          Đang sử dụng
          <input
            name="isActive"
            type="checkbox"
            defaultChecked={row?.isActive ?? true}
          />
        </label>
        <button>Lưu</button>
      </fieldset>
    </form>
  );
}
