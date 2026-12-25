"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  type AuthUser,
  needsEmailVerification,
  getAccessToken,
  authFetch,
  apiMessage,
  checkSession,
  logout,
} from "../lib/auth-client";
import { AdminManagement } from "./admin-management";
import { OverviewCharts } from "./overview-charts";
import { BookingList } from "../booking/booking-list";
import { TableManager, details, type FloorData } from "./tables/table-manager";
import { MenuManager } from "./menu/menu-manager";
import styles from "./dashboard.module.css";

type View =
  | "overview"
  | "tables"
  | "bookings"
  | "kitchen"
  | "menu"
  | "payments"
  | "admins";
type TableStatus =
  "AVAILABLE" | "RESERVED" | "OCCUPIED" | "CLEANING" | "MAINTENANCE";
type BookingStatus =
  | "PENDING"
  | "CONFIRMED"
  | "CHECKED_IN"
  | "COMPLETED"
  | "CANCELLED"
  | "NO_SHOW";
type OrderStatus = "PENDING" | "PREPARING" | "READY" | "SERVED" | "CANCELLED";
type OrderLine = {
  id: string;
  menuItemId: string;
  updatedAt: string;
  name: string;
  quantity: number;
  unitPrice: number;
  status: OrderStatus;
};

type TableData = {
  id: string;
  name: string;
  area: string;
  capacity: number;
  status: TableStatus;
  customer?: string;
  guestCount?: number;
  openedAt?: string;
  server?: string;
  deposit: number;
  subtotal: number;
  paid: boolean;
  potType?: string;
  order: OrderLine[];
};

type Booking = FloorData["upcoming"][number];
type Billing = {
  hourly: number[];
  currentHour: number;
  received: number;
  refunded: number;
  count: number;
  invoices: {
    id: string;
    invoiceNumber: string;
    status: string;
    createdAt: string;
    totalAmount: number;
    session: { customerName: string };
  }[];
};

const tableStatusMeta: Record<TableStatus, { label: string; short: string }> = {
  AVAILABLE: { label: "Bàn trống", short: "Trống" },
  RESERVED: { label: "Đã đặt", short: "Đã đặt" },
  OCCUPIED: { label: "Đang phục vụ", short: "Đang dùng" },
  CLEANING: { label: "Đang dọn", short: "Đang dọn" },
  MAINTENANCE: { label: "Bảo trì", short: "Bảo trì" },
};

const bookingStatusMeta: Record<BookingStatus, string> = {
  PENDING: "Chờ xác nhận",
  CONFIRMED: "Đã xác nhận",
  CHECKED_IN: "Đã check-in",
  COMPLETED: "Hoàn thành",
  CANCELLED: "Đã hủy",
  NO_SHOW: "Không đến",
};

const orderStatusMeta: Record<OrderStatus, string> = {
  PENDING: "Chờ bếp",
  PREPARING: "Đang làm",
  READY: "Sẵn sàng",
  SERVED: "Đã phục vụ",
  CANCELLED: "Đã hủy",
};

const navItems: { id: View; label: string; icon: string }[] = [
  { id: "overview", label: "Tổng quan", icon: "⌂" },
  { id: "tables", label: "Sơ đồ bàn", icon: "▦" },
  { id: "bookings", label: "Đặt bàn", icon: "◷" },
  { id: "kitchen", label: "Màn hình bếp", icon: "♨" },
  { id: "menu", label: "Quản lý món", icon: "☷" },
  { id: "payments", label: "Hóa đơn", icon: "₫" },
  { id: "admins", label: "Quản trị viên", icon: "⚿" },
];

const formatMoney = (value: number) =>
  `${new Intl.NumberFormat("vi-VN").format(Math.max(0, value))}đ`;

export function DashboardClient() {
  const [authStatus, setAuthStatus] = useState<
    "checking" | "authorized" | "error"
  >("checking");
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);
  const [activeView, setActiveView] = useState<View>("overview");
  const [floor, setFloor] = useState<FloorData | null>(null);
  const [tableId, selectTable] = useState("");
  const tables: TableData[] = (floor?.tables ?? [])
    .filter((t) => t.isActive)
    .map((t) => {
      const { session, lines, deposit, total } = details(t);
      return {
        id: t.id,
        name: t.name,
        area: t.area,
        capacity: t.tableType.capacity,
        status: t.displayStatus,
        customer: session?.customerName,
        guestCount: session?.guestCount,
        openedAt: session
          ? new Date(session.checkedInAt).toLocaleTimeString("vi-VN")
          : undefined,
        deposit,
        subtotal:
          session?.invoice && session.invoice.status !== "VOID"
            ? session.invoice.totalAmount
            : total,
        paid: session?.invoice?.status === "PAID",
        order: lines.map((l) => ({
          ...l,
          name: l.nameSnapshot,
          menuItemId: l.itemId,
        })),
      };
    });
  const bookings = floor?.upcoming ?? [];
  const [billing, setBilling] = useState<Billing | null>(null);
  const [billingError, setBillingError] = useState(false);
  useEffect(() => {
    if (
      authStatus !== "authorized" ||
      !currentUser ||
      !["OWNER", "ADMIN"].includes(currentUser.role) ||
      !["overview", "payments"].includes(activeView)
    )
      return;
    let active = true;
    const refresh = async () => {
      try {
        const res = await authFetch("/management/tables/billing");
        if (!res.ok) throw Error();
        const data: Billing = await res.json();
        if (active) {
          setBilling(data);
          setBillingError(false);
        }
      } catch {
        if (active) {
          setBilling(null);
          setBillingError(true);
        }
      }
    };
    void refresh();
    const timer = setInterval(refresh, 30000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [authStatus, currentUser, activeView]);
  const [toast, setToast] = useState("");

  useEffect(() => {
    const token = getAccessToken();
    if (!token) {
      window.location.replace("/login?next=/dashboard");
      return;
    }

    let active = true;
    async function validateSession() {
      try {
        const user = await checkSession();
        if (!active || token !== getAccessToken()) return;
        if (!["ADMIN", "OWNER", "STAFF"].includes(user.role)) {
          window.location.replace("/");
          return;
        }
        if (needsEmailVerification(user)) {
          window.location.replace("/account");
          return;
        }
        if (user.role === "STAFF") {
          setActiveView((current) =>
            ["overview", "payments", "admins"].includes(current)
              ? "tables"
              : current,
          );
        } else if (user.role !== "ADMIN") {
          setActiveView((current) =>
            current === "admins" ? "tables" : current,
          );
        }
        // Preserve the viewer reference so polling does not reload embedded panels twice.
        setCurrentUser((previous) =>
          previous &&
          previous.sessionId === user.sessionId &&
          previous.id === user.id &&
          previous.role === user.role &&
          previous.fullName === user.fullName &&
          previous.email === user.email &&
          previous.emailVerifiedAt === user.emailVerifiedAt &&
          previous.emailVerificationRequired ===
            user.emailVerificationRequired &&
          previous.expiresAt === user.expiresAt
            ? previous
            : user,
        );
        setAuthStatus("authorized");
      } catch {
        if (active) setAuthStatus("error");
      }
    }

    const onStorage = (event: StorageEvent) => {
      if (
        (!event.key || event.key === "hotpothub_access_token") &&
        getAccessToken() !== token
      ) {
        window.location.reload();
      }
    };
    window.addEventListener("storage", onStorage);
    void validateSession();
    const interval = window.setInterval(() => void validateSession(), 30000);
    window.addEventListener("focus", validateSession);
    return () => {
      active = false;
      window.clearInterval(interval);
      window.removeEventListener("focus", validateSession);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timeout = window.setTimeout(() => setToast(""), 2800);
    return () => window.clearTimeout(timeout);
  }, [toast]);

  useEffect(() => {
    if (authStatus !== "authorized" || activeView === "tables") return;
    let active = true;
    const refresh = async () => {
      try {
        const response = await authFetch("/management/tables");
        if (!response.ok) throw Error();
        const data: FloorData = await response.json();
        if (active) setFloor(data);
      } catch {
        if (active) setToast("Không tải được sơ đồ bàn.");
      }
    };
    void refresh();
    const timer = setInterval(refresh, activeView === "kitchen" ? 5000 : 30000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [authStatus, activeView]);
  const pendingBookings = floor?.pendingBookings ?? 0;
  const occupiedTables = tables.filter(
    (table) => table.status === "OCCUPIED",
  ).length;
  const availableTables = tables.filter(
    (table) => table.status === "AVAILABLE",
  ).length;
  const kitchenItems = tables.flatMap((table) =>
    table.order
      .filter(
        (item) =>
          item.status === "PENDING" ||
          item.status === "PREPARING" ||
          item.status === "READY",
      )
      .map((item) => ({ ...item, tableId: table.id, tableName: table.name })),
  );
  const liveRevenue = billing ? billing.received - billing.refunded : null;

  function openTableDetail(id: string) {
    selectTable(id);
    setActiveView("tables");
  }
  async function changeOrderStatus(
    id: string,
    lineId: string,
    status: OrderStatus,
  ) {
    const table = floor?.tables.find((t) => t.id === id);
    if (!table) return;
    const { session, lines } = details(table);
    const line = lines.find((l) => l.id === lineId);
    if (!session || !line) return;
    try {
      const response = await authFetch(
        "/management/tables/" + id + "/orders/" + lineId,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: status,
            sessionId: session.id,
            updatedAt: line.updatedAt,
          }),
        },
      );
      if (!response.ok) throw Error(apiMessage(await response.json()));
      const refreshed = await authFetch("/management/tables");
      if (!refreshed.ok) throw Error("Không tải được sơ đồ bàn.");
      setFloor(await refreshed.json());
      setToast("Đã cập nhật món: " + orderStatusMeta[status]);
    } catch (e) {
      setToast(e instanceof Error ? e.message : "Hãy tải lại sơ đồ bàn.");
    }
  }
  const canManagePrices =
    currentUser?.role === "OWNER" || currentUser?.role === "ADMIN";

  if (authStatus === "checking") {
    return (
      <main className={styles.authGate}>
        <span className={styles.authSpinner} aria-hidden="true" />
        <strong>Đang kiểm tra quyền truy cập…</strong>
      </main>
    );
  }

  if (authStatus === "error" || !currentUser) {
    return (
      <main className={styles.authGate}>
        <strong>Không thể xác thực với máy chủ.</strong>
        <p>Hãy kiểm tra kết nối và thử lại. Thời gian chờ tối đa là 5 giây.</p>
        <button onClick={() => window.location.reload()} type="button">
          Thử lại
        </button>
      </main>
    );
  }

  return (
    <div className={styles.dashboard}>
      <aside className={styles.sidebar}>
        <Link className={styles.brand} href="/">
          <span aria-hidden="true">火</span>
          <div>
            <strong>HotpotHub</strong>
            <small>Restaurant Manager</small>
          </div>
        </Link>

        <nav className={styles.sideNav} aria-label="Điều hướng quản lý">
          {navItems
            .filter(
              (item) =>
                (item.id !== "admins" || currentUser.role === "ADMIN") &&
                (!["overview", "payments"].includes(item.id) ||
                  canManagePrices),
            )
            .map((item) => (
              <button
                aria-current={activeView === item.id ? "page" : undefined}
                key={item.id}
                onClick={() => setActiveView(item.id)}
                type="button"
              >
                <span aria-hidden="true">{item.icon}</span>
                {item.label}
                {item.id === "bookings" && pendingBookings > 0 && (
                  <b>{pendingBookings}</b>
                )}
                {item.id === "kitchen" && kitchenItems.length > 0 ? (
                  <b>{kitchenItems.length}</b>
                ) : null}
              </button>
            ))}
        </nav>

        <div className={styles.shiftCard}>
          <span>Giờ mở cửa</span>
          <strong>
            {floor ? floor.openTime + " – " + floor.closeTime : "…"}
          </strong>
          <small>
            {floor?.employees?.length ?? "…"} hồ sơ nhân viên hoạt động
          </small>
        </div>

        <div className={styles.sidebarFooter}>
          {canManagePrices && (
            <Link className={styles.backLink} href="/dashboard/restaurant">
              Nhà hàng & homepage
            </Link>
          )}
          <Link className={styles.backLink} href="/account">
            Tài khoản & bảo mật
          </Link>
          <Link className={styles.backLink} href="/">
            ← Về trang chủ
          </Link>
          <button
            className={styles.logoutButton}
            onClick={() => {
              void logout().catch((error) =>
                setToast(
                  error instanceof Error
                    ? error.message
                    : "Không thể đăng xuất.",
                ),
              );
            }}
            type="button"
          >
            Đăng xuất
          </button>
        </div>
      </aside>

      <div className={styles.workspace}>
        <header className={styles.topbar}>
          <div>
            <span className={styles.topbarEyebrow}>
              {floor &&
                new Date(floor.serverTime).toLocaleDateString("vi-VN", {
                  timeZone: floor?.timezone,
                  weekday: "long",
                  day: "2-digit",
                  month: "2-digit",
                  year: "numeric",
                })}
            </span>
            <h1>{navItems.find((item) => item.id === activeView)?.label}</h1>
          </div>
          <div className={styles.topbarActions}>
            <button
              className={styles.iconButton}
              aria-label={"Đặt bàn chờ duyệt: " + pendingBookings}
              onClick={() => setActiveView("bookings")}
              type="button"
            >
              ♢{pendingBookings > 0 ? <i /> : null}
            </button>
            <div className={styles.profile}>
              <span>{currentUser.role.slice(0, 2)}</span>
              <div>
                <strong>{currentUser.email}</strong>
                <small>{currentUser.role}</small>
              </div>
            </div>
          </div>
        </header>

        <main className={styles.content}>
          {billingError &&
            canManagePrices &&
            ["overview", "payments"].includes(activeView) && (
              <p role="alert">Không tải được dữ liệu thu tiền.</p>
            )}
          {activeView === "overview" && canManagePrices ? (
            <OverviewPanel
              availableTables={availableTables}
              bookings={bookings}
              kitchenItems={kitchenItems.length}
              liveRevenue={liveRevenue}
              billing={billing}
              occupiedTables={occupiedTables}
              onOpenBookings={() => setActiveView("bookings")}
              onOpenTable={openTableDetail}
              pendingBookings={pendingBookings}
              tables={tables}
            />
          ) : null}

          {activeView === "tables" ? (
            <TableManager
              embedded
              viewer={currentUser}
              initialId={tableId}
              onData={setFloor}
            />
          ) : null}

          {activeView === "bookings" ? (
            <BookingList management embedded viewer={currentUser} />
          ) : null}

          {activeView === "kitchen" ? (
            <KitchenPanel
              changeOrderStatus={changeOrderStatus}
              items={kitchenItems}
              onOpenTable={openTableDetail}
            />
          ) : null}

          {activeView === "menu" ? (
            <MenuManager embedded viewer={currentUser} />
          ) : null}

          {activeView === "payments" && canManagePrices ? (
            <PaymentsPanel
              billing={billing}
              onOpenTable={openTableDetail}
              tables={tables}
            />
          ) : null}

          {activeView === "admins" && currentUser.role === "ADMIN" ? (
            <AdminManagement />
          ) : null}
        </main>
      </div>

      {toast ? <div className={styles.toast}>{toast}</div> : null}
    </div>
  );
}

type OverviewProps = {
  availableTables: number;
  occupiedTables: number;
  pendingBookings: number;
  kitchenItems: number;
  liveRevenue: number | null;
  billing: Billing | null;
  tables: TableData[];
  bookings: Booking[];
  onOpenTable: (tableId: string) => void;
  onOpenBookings: () => void;
};

function OverviewPanel({
  availableTables,
  occupiedTables,
  pendingBookings,
  kitchenItems,
  liveRevenue,
  billing,
  tables,
  bookings,
  onOpenTable,
  onOpenBookings,
}: OverviewProps) {
  const busyTables = tables.filter((table) => table.status === "OCCUPIED");
  const upcoming = bookings.filter(
    (booking) => booking.status === "PENDING" || booking.status === "CONFIRMED",
  );

  return (
    <div className={styles.panelStack}>
      <section className={styles.metricsGrid} aria-label="Chỉ số hôm nay">
        <article className={styles.metricCard}>
          <span>Bàn đang phục vụ</span>
          <strong>{occupiedTables}</strong>
          <small>{availableTables} bàn còn trống</small>
        </article>
        <article className={styles.metricCard}>
          <span>Đặt bàn chờ duyệt</span>
          <strong>{pendingBookings}</strong>
          <button onClick={onOpenBookings} type="button">
            Xử lý ngay →
          </button>
        </article>
        <article className={styles.metricCard}>
          <span>Món đang xử lý</span>
          <strong>{kitchenItems}</strong>
          <small>Đang chờ tại màn hình bếp</small>
        </article>
        <article className={`${styles.metricCard} ${styles.metricPrimary}`}>
          <span>Thực thu hôm nay</span>
          <strong>
            {liveRevenue === null ? "—" : formatSigned(liveRevenue)}
          </strong>
          <small>Tiền thu trừ khoản đã hoàn</small>
        </article>
      </section>

      <OverviewCharts
        counts={[occupiedTables, pendingBookings, kitchenItems]}
        hourly={billing?.hourly}
        currentHour={billing?.currentHour}
      />
      <section className={styles.overviewGrid}>
        <article className={styles.surface}>
          <div className={styles.surfaceHeader}>
            <div>
              <span className={styles.sectionKicker}>Tình trạng hiện tại</span>
              <h2>Bàn đang phục vụ</h2>
            </div>
            <span className={styles.liveBadge}>● Trực tiếp</span>
          </div>
          <div className={styles.activeTableList}>
            {busyTables.map((table) => {
              const subtotal = table.subtotal;
              return (
                <button
                  key={table.id}
                  onClick={() => onOpenTable(table.id)}
                  type="button"
                >
                  <span className={styles.tableAvatar}>
                    {table.name.replace("Bàn ", "B")}
                  </span>
                  <span>
                    <strong>{table.name}</strong>
                    <small>
                      {table.customer} · {table.guestCount} khách
                    </small>
                  </span>
                  <span>
                    <strong>{formatMoney(subtotal)}</strong>
                    <small>Mở lúc {table.openedAt}</small>
                  </span>
                </button>
              );
            })}
          </div>
        </article>

        <article className={styles.surface}>
          <div className={styles.surfaceHeader}>
            <div>
              <span className={styles.sectionKicker}>30 phút tới</span>
              <h2>Khách sắp đến</h2>
            </div>
            <button
              className={styles.textButton}
              onClick={onOpenBookings}
              type="button"
            >
              Xem tất cả
            </button>
          </div>
          <div className={styles.upcomingList}>
            {!upcoming.length && (
              <p>Không có khách dự kiến trong 30 phút tới.</p>
            )}
            {upcoming.slice(0, 4).map((booking) => (
              <div key={booking.id}>
                <time>
                  {new Date(booking.bookingAt).toLocaleTimeString("vi-VN", {
                    timeZone: "Asia/Ho_Chi_Minh",
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </time>
                <span>
                  <strong>{booking.customerName}</strong>
                  <small>
                    {booking.guestCount} khách ·{" "}
                    {booking.tableId
                      ? tables.find((table) => table.id === booking.tableId)
                          ?.name
                      : "Chưa xếp bàn"}
                  </small>
                </span>
                <b data-status={booking.status}>
                  {bookingStatusMeta[booking.status]}
                </b>
              </div>
            ))}
          </div>
        </article>
      </section>

      <section className={styles.statusSummary}>
        {(Object.keys(tableStatusMeta) as TableStatus[]).map((status) => {
          const count = tables.filter(
            (table) => table.status === status,
          ).length;
          return (
            <div key={status} data-table-status={status}>
              <span />
              <strong>{count}</strong>
              <small>{tableStatusMeta[status].label}</small>
            </div>
          );
        })}
      </section>
    </div>
  );
}

type KitchenItem = OrderLine & { tableId: string; tableName: string };
function KitchenPanel({
  items,
  changeOrderStatus,
  onOpenTable,
}: {
  items: KitchenItem[];
  changeOrderStatus: (
    tableId: string,
    orderId: string,
    status: OrderStatus,
  ) => void;
  onOpenTable: (tableId: string) => void;
}) {
  const groups: { status: OrderStatus; title: string }[] = [
    { status: "PENDING", title: "Chờ xử lý" },
    { status: "PREPARING", title: "Đang chuẩn bị" },
    { status: "READY", title: "Sẵn sàng" },
  ];
  return (
    <div className={styles.kitchenBoard}>
      {groups.map((group) => {
        const groupItems = items.filter((item) => item.status === group.status);
        return (
          <section key={group.status}>
            <header>
              <div>
                <span data-order-status={group.status} />
                <h2>{group.title}</h2>
              </div>
              <b>{groupItems.length}</b>
            </header>
            <div className={styles.kitchenList}>
              {groupItems.length ? (
                groupItems.map((item) => (
                  <article key={item.id}>
                    <div>
                      <button
                        onClick={() => onOpenTable(item.tableId)}
                        type="button"
                      >
                        {item.tableName}
                      </button>
                      <time>
                        {new Date(item.updatedAt).toLocaleTimeString("vi-VN")}
                      </time>
                    </div>
                    <h3>{item.name}</h3>
                    <p>
                      Số lượng: <strong>{item.quantity}</strong>
                    </p>
                    {group.status === "PENDING" ? (
                      <button
                        onClick={() =>
                          changeOrderStatus(item.tableId, item.id, "PREPARING")
                        }
                        type="button"
                      >
                        Bắt đầu làm
                      </button>
                    ) : null}
                    {group.status === "PREPARING" ? (
                      <button
                        onClick={() =>
                          changeOrderStatus(item.tableId, item.id, "READY")
                        }
                        type="button"
                      >
                        Báo sẵn sàng
                      </button>
                    ) : null}
                    {group.status === "READY" ? (
                      <button
                        onClick={() =>
                          changeOrderStatus(item.tableId, item.id, "SERVED")
                        }
                        type="button"
                      >
                        Đã phục vụ
                      </button>
                    ) : null}
                  </article>
                ))
              ) : (
                <p className={styles.emptyColumn}>
                  Không có món trong cột này.
                </p>
              )}
            </div>
          </section>
        );
      })}
    </div>
  );
}

const formatSigned = (n: number) =>
  new Intl.NumberFormat("vi-VN").format(n) + "đ";
function PaymentsPanel({
  billing,
  tables,
  onOpenTable,
}: {
  billing: Billing | null;
  tables: TableData[];
  onOpenTable: (tableId: string) => void;
}) {
  const unpaid = tables.filter(
    (table) => table.status === "OCCUPIED" && !table.paid,
  );
  return (
    <div className={styles.panelStack}>
      <section className={styles.metricsGrid}>
        <article className={styles.metricCard}>
          <span>Chờ thanh toán</span>
          <strong>{unpaid.length}</strong>
          <small>Bàn đang phục vụ chưa thanh toán</small>
        </article>
        <article className={styles.metricCard}>
          <span>Cọc mô phỏng</span>
          <strong>
            {formatMoney(unpaid.reduce((sum, table) => sum + table.deposit, 0))}
          </strong>
          <small>Chỉ tính trong tạm tính</small>
        </article>
        <article className={`${styles.metricCard} ${styles.metricPrimary}`}>
          <span>Thực thu hôm nay</span>
          <strong>
            {billing ? formatSigned(billing.received - billing.refunded) : "—"}
          </strong>
          <small>
            {billing
              ? billing.count +
                " giao dịch · Đã hoàn " +
                formatMoney(billing.refunded)
              : "Chưa có dữ liệu"}
          </small>
        </article>
      </section>

      <section className={styles.surface}>
        <div className={styles.surfaceHeader}>
          <div>
            <span className={styles.sectionKicker}>Tạm tính theo phiên</span>
            <h2>Bàn chờ thanh toán</h2>
          </div>
        </div>
        <div className={styles.invoiceList}>
          {!unpaid.length && <p>Không có bàn chờ thanh toán.</p>}
          {unpaid.map((table) => {
            const subtotal = table.subtotal;
            return (
              <button
                key={table.id}
                onClick={() => onOpenTable(table.id)}
                type="button"
              >
                <span className={styles.tableAvatar}>
                  {table.name.replace("Bàn ", "B")}
                </span>
                <span>
                  <strong>
                    {table.name} · {table.customer}
                  </strong>
                  <small>
                    {table.order.length} món · Cọc {formatMoney(table.deposit)}
                  </small>
                </span>
                <strong>{formatMoney(subtotal - table.deposit)}</strong>
                <span>Xem bàn →</span>
              </button>
            );
          })}
        </div>
      </section>
      <section className={styles.surface}>
        <h2>Hóa đơn gần nhất</h2>
        <div className={styles.invoiceList}>
          {billing && !billing.invoices.length && <p>Chưa có hóa đơn.</p>}
          {billing?.invoices.map((i) => (
            <article key={i.id} className={styles.receipt}>
              <p>
                {i.invoiceNumber} ·{" "}
                {new Date(i.createdAt).toLocaleString("vi-VN")} ·{" "}
                {i.session.customerName} ·{" "}
                {
                  (
                    {
                      DRAFT: "Nháp",
                      ISSUED: "Đã xuất",
                      PAID: "Đã thanh toán",
                      VOID: "Đã hủy",
                    } as Record<string, string>
                  )[i.status]
                }{" "}
                · <strong>{formatMoney(i.totalAmount)}</strong>
              </p>
              <InvoiceDetails id={i.id} number={i.invoiceNumber} />
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}

type Receipt = {
  session: {
    guestCount: number;
    diningMode: string;
    allocations: { table: { name: string } }[];
  };
  lines: {
    description: string;
    quantity: number;
    unitPrice: number;
    lineTotal: number;
  }[];
  subtotal: number;
  surchargeAmount: number;
  discountAmount: number;
  includedTaxAmount: number | null;
  totalAmount: number;
  simulatedCredit: number;
  paidAt: string | null;
  payments: { purpose: string; method: string; amount: number }[];
};

const methods: Record<string, string> = {
  CASH: "Tiền mặt",
  BANK_TRANSFER: "Chuyển khoản",
  VNPAY: "VNPay",
  MOMO: "MoMo",
};

function InvoiceDetails({ id, number }: { id: string; number: string }) {
  const [detail, setDetail] = useState<Receipt | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function toggle() {
    if (detail) {
      setDetail(null);
      return;
    }
    setBusy(true);
    setError("");
    try {
      const response = await authFetch(
        "/management/tables/billing/" + encodeURIComponent(id),
      );
      const result = await response.json();
      if (!response.ok) throw new Error(apiMessage(result));
      setDetail(result);
    } catch {
      setError("Không tải được hóa đơn. Vui lòng thử lại.");
    } finally {
      setBusy(false);
    }
  }
  const label = detail ? "Thu gọn" : "Xem chi tiết";
  return (
    <>
      <button
        type="button"
        disabled={busy}
        aria-expanded={!!detail}
        aria-label={label + " hóa đơn " + number}
        onClick={toggle}
      >
        {busy ? "Đang tải…" : label}
      </button>
      {error && <p role="alert">{error}</p>}
      {detail && (
        <div className={styles.receiptBody}>
          <p>
            {detail.session.allocations[0]?.table.name ?? "Chưa ghi nhận bàn"} ·{" "}
            {detail.session.guestCount} khách ·{" "}
            {detail.session.diningMode === "BUFFET" ? "Buffet" : "Gọi món"}
          </p>
          {detail.paidAt && (
            <p>
              Thanh toán lúc {new Date(detail.paidAt).toLocaleString("vi-VN")}
            </p>
          )}
          {detail.lines.length ? (
            <table aria-label={"Các món trong hóa đơn " + number}>
              <thead>
                <tr>
                  <th>Món / Gói</th>
                  <th>SL</th>
                  <th>Đơn giá</th>
                  <th>Thành tiền</th>
                </tr>
              </thead>
              <tbody>
                {detail.lines.map((line, index) => (
                  <tr key={index}>
                    <td>{line.description}</td>
                    <td>{line.quantity}</td>
                    <td>{formatSigned(line.unitPrice)}</td>
                    <td>{formatSigned(line.lineTotal)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p>Hóa đơn không có dòng món ăn.</p>
          )}
          <dl>
            <dt>Tạm tính</dt>
            <dd>{formatSigned(detail.subtotal)}</dd>
            <dt>Phụ phí</dt>
            <dd>{formatSigned(detail.surchargeAmount)}</dd>
            <dt>Giảm giá</dt>
            <dd>{formatSigned(detail.discountAmount)}</dd>
            {detail.includedTaxAmount !== null && (
              <>
                <dt>Thuế đã bao gồm</dt>
                <dd>{formatSigned(detail.includedTaxAmount)}</dd>
              </>
            )}
            <dt>Tổng hóa đơn</dt>
            <dd>{formatSigned(detail.totalAmount)}</dd>
            {detail.simulatedCredit > 0 && (
              <>
                <dt>Cọc mô phỏng đã trừ</dt>
                <dd>{formatMoney(detail.simulatedCredit)}</dd>
              </>
            )}
          </dl>
          {detail.payments.map((payment, index) => (
            <p key={index}>
              {payment.purpose === "DEPOSIT" ? "Đã thu cọc" : "Đã thu tại bàn"}{" "}
              · {methods[payment.method] ?? payment.method}:{" "}
              {formatMoney(payment.amount)}
            </p>
          ))}
        </div>
      )}
    </>
  );
}
