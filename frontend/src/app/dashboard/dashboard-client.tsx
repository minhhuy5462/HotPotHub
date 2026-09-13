"use client";

import Link from "next/link";
import type { FormEvent } from "react";
import { useEffect, useMemo, useState } from "react";
import {
  API_URL,
  type AuthUser,
  clearAuthSession,
  getAccessToken,
} from "../lib/auth-client";
import { AdminManagement } from "./admin-management";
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
  | "AVAILABLE"
  | "RESERVED"
  | "OCCUPIED"
  | "CLEANING"
  | "MAINTENANCE";
type BookingStatus =
  | "PENDING"
  | "CONFIRMED"
  | "CHECKED_IN"
  | "COMPLETED"
  | "CANCELLED"
  | "NO_SHOW";
type OrderStatus =
  | "PENDING"
  | "PREPARING"
  | "READY"
  | "SERVED"
  | "CANCELLED";
type FoodCategory =
  | "MEAT"
  | "SEAFOOD"
  | "VEGETABLE"
  | "MUSHROOM"
  | "TOFU"
  | "NOODLE"
  | "DRINK"
  | "DESSERT"
  | "SAUCE";

type OrderLine = {
  id: string;
  menuItemId: string;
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
  potType?: string;
  order: OrderLine[];
};

type Booking = {
  id: string;
  code: string;
  customer: string;
  phone: string;
  time: string;
  guestCount: number;
  tableId?: string;
  status: BookingStatus;
  deposit: number;
  note?: string;
};

type MenuItem = {
  id: string;
  name: string;
  category: FoodCategory;
  price: number;
  available: boolean;
  sold: number;
  spicyLevel: number;
};

const tableStatusMeta: Record<
  TableStatus,
  { label: string; short: string }
> = {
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

const categoryMeta: Record<FoodCategory, string> = {
  MEAT: "Thịt",
  SEAFOOD: "Hải sản",
  VEGETABLE: "Rau",
  MUSHROOM: "Nấm",
  TOFU: "Đậu phụ",
  NOODLE: "Mì",
  DRINK: "Đồ uống",
  DESSERT: "Tráng miệng",
  SAUCE: "Nước sốt",
};

const initialMenuItems: MenuItem[] = [
  { id: "F01", name: "Ba chỉ bò Mỹ", category: "MEAT", price: 129000, available: true, sold: 48, spicyLevel: 0 },
  { id: "F02", name: "Lõi vai bò Úc", category: "MEAT", price: 169000, available: true, sold: 36, spicyLevel: 0 },
  { id: "F03", name: "Tôm sú tươi", category: "SEAFOOD", price: 159000, available: true, sold: 24, spicyLevel: 0 },
  { id: "F04", name: "Mực ống", category: "SEAFOOD", price: 139000, available: false, sold: 19, spicyLevel: 0 },
  { id: "F05", name: "Rau nấm tổng hợp", category: "VEGETABLE", price: 69000, available: true, sold: 42, spicyLevel: 0 },
  { id: "F06", name: "Nấm kim châm", category: "MUSHROOM", price: 39000, available: true, sold: 31, spicyLevel: 0 },
  { id: "F07", name: "Đậu hũ phô mai", category: "TOFU", price: 79000, available: true, sold: 29, spicyLevel: 0 },
  { id: "F08", name: "Mì kéo Đài Loan", category: "NOODLE", price: 49000, available: true, sold: 21, spicyLevel: 0 },
  { id: "F09", name: "Trà ô long", category: "DRINK", price: 39000, available: true, sold: 54, spicyLevel: 0 },
  { id: "F10", name: "Pudding xoài", category: "DESSERT", price: 49000, available: true, sold: 17, spicyLevel: 0 },
];

const initialTables: TableData[] = [
  { id: "T01", name: "Bàn 01", area: "Sảnh chính", capacity: 4, status: "AVAILABLE", deposit: 0, order: [] },
  { id: "T02", name: "Bàn 02", area: "Sảnh chính", capacity: 4, status: "RESERVED", customer: "Nguyễn Hà", guestCount: 4, openedAt: "18:30", deposit: 200000, potType: "Nồi 2 ngăn", order: [] },
  {
    id: "T03",
    name: "Bàn 03",
    area: "Sảnh chính",
    capacity: 6,
    status: "OCCUPIED",
    customer: "Trần Minh Anh",
    guestCount: 5,
    openedAt: "17:42",
    server: "Mai",
    deposit: 300000,
    potType: "Nồi 2 ngăn",
    order: [
      { id: "O301", menuItemId: "F01", name: "Ba chỉ bò Mỹ", quantity: 3, unitPrice: 129000, status: "SERVED" },
      { id: "O302", menuItemId: "F03", name: "Tôm sú tươi", quantity: 2, unitPrice: 159000, status: "PREPARING" },
      { id: "O303", menuItemId: "F05", name: "Rau nấm tổng hợp", quantity: 1, unitPrice: 69000, status: "READY" },
      { id: "O304", menuItemId: "F09", name: "Trà ô long", quantity: 5, unitPrice: 39000, status: "SERVED" },
    ],
  },
  {
    id: "T04",
    name: "Bàn 04",
    area: "Cửa sổ",
    capacity: 4,
    status: "OCCUPIED",
    customer: "Lê Gia Huy",
    guestCount: 2,
    openedAt: "18:05",
    server: "Nam",
    deposit: 0,
    potType: "Nồi 1 ngăn",
    order: [
      { id: "O401", menuItemId: "F02", name: "Lõi vai bò Úc", quantity: 2, unitPrice: 169000, status: "SERVED" },
      { id: "O402", menuItemId: "F06", name: "Nấm kim châm", quantity: 1, unitPrice: 39000, status: "PENDING" },
    ],
  },
  { id: "T05", name: "Bàn 05", area: "Cửa sổ", capacity: 4, status: "CLEANING", deposit: 0, order: [] },
  { id: "T06", name: "Bàn 06", area: "Cửa sổ", capacity: 6, status: "AVAILABLE", deposit: 0, order: [] },
  {
    id: "T07",
    name: "VIP 01",
    area: "Phòng VIP",
    capacity: 8,
    status: "OCCUPIED",
    customer: "Công ty Ánh Dương",
    guestCount: 8,
    openedAt: "17:20",
    server: "Linh",
    deposit: 500000,
    potType: "Nồi 4 ngăn",
    order: [
      { id: "O701", menuItemId: "F01", name: "Ba chỉ bò Mỹ", quantity: 5, unitPrice: 129000, status: "SERVED" },
      { id: "O702", menuItemId: "F02", name: "Lõi vai bò Úc", quantity: 4, unitPrice: 169000, status: "SERVED" },
      { id: "O703", menuItemId: "F07", name: "Đậu hũ phô mai", quantity: 3, unitPrice: 79000, status: "READY" },
    ],
  },
  { id: "T08", name: "VIP 02", area: "Phòng VIP", capacity: 10, status: "RESERVED", customer: "Phạm Ngọc", guestCount: 9, openedAt: "19:00", deposit: 500000, potType: "Nồi 4 ngăn", order: [] },
  { id: "T09", name: "Bàn 09", area: "Ngoài trời", capacity: 4, status: "AVAILABLE", deposit: 0, order: [] },
  { id: "T10", name: "Bàn 10", area: "Ngoài trời", capacity: 6, status: "MAINTENANCE", deposit: 0, order: [] },
  { id: "T11", name: "Bàn 11", area: "Ngoài trời", capacity: 4, status: "AVAILABLE", deposit: 0, order: [] },
  { id: "T12", name: "Bàn 12", area: "Sảnh chính", capacity: 8, status: "AVAILABLE", deposit: 0, order: [] },
];

const initialBookings: Booking[] = [
  { id: "B01", code: "HH-0728-018", customer: "Nguyễn Hà", phone: "090 123 4567", time: "18:30", guestCount: 4, tableId: "T02", status: "CONFIRMED", deposit: 200000, note: "Sinh nhật, cần ghế trẻ em" },
  { id: "B02", code: "HH-0728-019", customer: "Phạm Ngọc", phone: "091 908 2110", time: "19:00", guestCount: 9, tableId: "T08", status: "CONFIRMED", deposit: 500000 },
  { id: "B03", code: "HH-0728-020", customer: "Hoàng Thư", phone: "098 225 6301", time: "19:15", guestCount: 3, status: "PENDING", deposit: 0, note: "Ưu tiên gần cửa sổ" },
  { id: "B04", code: "HH-0728-021", customer: "Vũ Thanh Tùng", phone: "093 458 8811", time: "19:30", guestCount: 6, status: "PENDING", deposit: 300000 },
  { id: "B05", code: "HH-0728-022", customer: "Đỗ Khánh Linh", phone: "090 776 0192", time: "20:00", guestCount: 2, status: "CONFIRMED", deposit: 0 },
  { id: "B06", code: "HH-0728-017", customer: "Trần Minh Anh", phone: "097 662 1430", time: "17:30", guestCount: 5, tableId: "T03", status: "CHECKED_IN", deposit: 300000 },
];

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
  const [tables, setTables] = useState(initialTables);
  const [bookings, setBookings] = useState(initialBookings);
  const [menuItems, setMenuItems] = useState(initialMenuItems);
  const [selectedTableId, setSelectedTableId] = useState("T03");
  const [tableFilter, setTableFilter] = useState<TableStatus | "ALL">("ALL");
  const [bookingFilter, setBookingFilter] = useState<BookingStatus | "ALL">("ALL");
  const [menuQuery, setMenuQuery] = useState("");
  const [menuCategory, setMenuCategory] = useState<FoodCategory | "ALL">("ALL");
  const [selectedFoodId, setSelectedFoodId] = useState("F01");
  const [discount, setDiscount] = useState(0);
  const [paymentMethod, setPaymentMethod] = useState("Tiền mặt");
  const [showNewFood, setShowNewFood] = useState(false);
  const [toast, setToast] = useState("");

  useEffect(() => {
    const token = getAccessToken();
    if (!token) {
      window.location.replace("/login?next=/dashboard");
      return;
    }

    async function validateSession() {
      try {
        const response = await fetch(`${API_URL}/auth/me`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!response.ok) {
          clearAuthSession();
          window.location.replace("/login?next=/dashboard");
          return;
        }
        const user = (await response.json()) as AuthUser;
        if (!["ADMIN", "OWNER", "STAFF"].includes(user.role)) {
          window.location.replace("/");
          return;
        }
        setCurrentUser(user);
        setAuthStatus("authorized");
      } catch {
        setAuthStatus("error");
      }
    }

    void validateSession();
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timeout = window.setTimeout(() => setToast(""), 2800);
    return () => window.clearTimeout(timeout);
  }, [toast]);

  const selectedTable =
    tables.find((table) => table.id === selectedTableId) ?? tables[0];
  const pendingBookings = bookings.filter(
    (booking) => booking.status === "PENDING",
  ).length;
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
  const liveRevenue = tables.reduce(
    (total, table) =>
      total +
      table.order.reduce(
        (sum, item) =>
          sum +
          (item.status === "CANCELLED"
            ? 0
            : item.quantity * item.unitPrice),
        0,
      ),
    0,
  );

  const filteredMenuItems = useMemo(
    () =>
      menuItems.filter(
        (item) =>
          (menuCategory === "ALL" || item.category === menuCategory) &&
          item.name.toLocaleLowerCase("vi").includes(menuQuery.toLocaleLowerCase("vi")),
      ),
    [menuItems, menuCategory, menuQuery],
  );

  function openTableDetail(tableId: string) {
    setSelectedTableId(tableId);
    setDiscount(0);
    setActiveView("tables");
  }

  function updateTable(tableId: string, updater: (table: TableData) => TableData) {
    setTables((current) =>
      current.map((table) => (table.id === tableId ? updater(table) : table)),
    );
  }

  function openWalkInTable(tableId: string) {
    updateTable(tableId, (table) => ({
      ...table,
      status: "OCCUPIED",
      customer: "Khách vãng lai",
      guestCount: 2,
      openedAt: new Date().toLocaleTimeString("vi-VN", {
        hour: "2-digit",
        minute: "2-digit",
      }),
      server: "Chưa gán",
      potType: "Nồi 2 ngăn",
    }));
    setToast("Đã mở bàn cho khách vãng lai.");
  }

  function checkInReservedTable(tableId: string) {
    updateTable(tableId, (table) => ({
      ...table,
      status: "OCCUPIED",
      openedAt: new Date().toLocaleTimeString("vi-VN", {
        hour: "2-digit",
        minute: "2-digit",
      }),
      server: table.server ?? "Mai",
    }));
    setBookings((current) =>
      current.map((booking) =>
        booking.tableId === tableId
          ? { ...booking, status: "CHECKED_IN" }
          : booking,
      ),
    );
    setToast("Khách đã check-in và bàn được mở.");
  }

  function completeCleaning(tableId: string) {
    updateTable(tableId, (table) => ({
      ...table,
      status: "AVAILABLE",
      customer: undefined,
      guestCount: undefined,
      openedAt: undefined,
      server: undefined,
      deposit: 0,
      potType: undefined,
      order: [],
    }));
    setToast("Bàn đã dọn xong và sẵn sàng phục vụ.");
  }

  function changeQuantity(tableId: string, orderId: string, delta: number) {
    updateTable(tableId, (table) => ({
      ...table,
      order: table.order
        .map((item) =>
          item.id === orderId
            ? { ...item, quantity: Math.max(0, item.quantity + delta) }
            : item,
        )
        .filter((item) => item.quantity > 0),
    }));
  }

  function changeOrderStatus(
    tableId: string,
    orderId: string,
    status: OrderStatus,
  ) {
    updateTable(tableId, (table) => ({
      ...table,
      order: table.order.map((item) =>
        item.id === orderId ? { ...item, status } : item,
      ),
    }));
    setToast(`Đã cập nhật món: ${orderStatusMeta[status]}.`);
  }

  function addFoodToTable() {
    const food = menuItems.find((item) => item.id === selectedFoodId);
    if (!food || !food.available || selectedTable.status !== "OCCUPIED") return;
    updateTable(selectedTable.id, (table) => {
      const existing = table.order.find(
        (item) =>
          item.menuItemId === food.id &&
          item.status !== "CANCELLED" &&
          item.status !== "SERVED",
      );
      if (existing) {
        return {
          ...table,
          order: table.order.map((item) =>
            item.id === existing.id
              ? { ...item, quantity: item.quantity + 1 }
              : item,
          ),
        };
      }
      return {
        ...table,
        order: [
          ...table.order,
          {
            id: `O-${table.id}-${Date.now()}`,
            menuItemId: food.id,
            name: food.name,
            quantity: 1,
            unitPrice: food.price,
            status: "PENDING",
          },
        ],
      };
    });
    setToast(`Đã thêm ${food.name} vào ${selectedTable.name}.`);
  }

  function closeSelectedTable() {
    if (selectedTable.status !== "OCCUPIED") return;
    updateTable(selectedTable.id, (table) => ({
      ...table,
      status: "CLEANING",
      order: table.order.map((item) =>
        item.status === "CANCELLED" ? item : { ...item, status: "SERVED" },
      ),
    }));
    setToast(`Đã thanh toán bằng ${paymentMethod} và đóng ${selectedTable.name}.`);
    setDiscount(0);
  }

  function confirmBooking(bookingId: string) {
    setBookings((current) =>
      current.map((booking) =>
        booking.id === bookingId
          ? { ...booking, status: "CONFIRMED" }
          : booking,
      ),
    );
    setToast("Đã xác nhận yêu cầu đặt bàn.");
  }

  function checkInBooking(bookingId: string) {
    const booking = bookings.find((item) => item.id === bookingId);
    if (!booking) return;
    const assigned =
      tables.find((table) => table.id === booking.tableId) ??
      tables.find(
        (table) =>
          table.status === "AVAILABLE" &&
          table.capacity >= booking.guestCount,
      );
    if (!assigned) {
      setToast("Không còn bàn phù hợp với số lượng khách.");
      return;
    }
    updateTable(assigned.id, (table) => ({
      ...table,
      status: "OCCUPIED",
      customer: booking.customer,
      guestCount: booking.guestCount,
      openedAt: new Date().toLocaleTimeString("vi-VN", {
        hour: "2-digit",
        minute: "2-digit",
      }),
      server: "Chưa gán",
      deposit: booking.deposit,
      potType: "Nồi 2 ngăn",
    }));
    setBookings((current) =>
      current.map((item) =>
        item.id === bookingId
          ? { ...item, status: "CHECKED_IN", tableId: assigned.id }
          : item,
      ),
    );
    setSelectedTableId(assigned.id);
    setActiveView("tables");
    setToast(`Đã check-in khách vào ${assigned.name}.`);
  }

  function toggleFoodAvailability(foodId: string) {
    setMenuItems((current) =>
      current.map((item) =>
        item.id === foodId ? { ...item, available: !item.available } : item,
      ),
    );
  }

  function changeFoodPrice(foodId: string, delta: number) {
    setMenuItems((current) =>
      current.map((item) =>
        item.id === foodId
          ? { ...item, price: Math.max(0, item.price + delta) }
          : item,
      ),
    );
  }

  function addMenuItem(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const name = String(data.get("name") ?? "").trim();
    const price = Number(data.get("price") ?? 0);
    const category = String(data.get("category") ?? "OTHER") as FoodCategory;
    if (!name || price <= 0) return;
    setMenuItems((current) => [
      {
        id: `F${Date.now()}`,
        name,
        price,
        category,
        available: true,
        sold: 0,
        spicyLevel: 0,
      },
      ...current,
    ]);
    form.reset();
    setShowNewFood(false);
    setToast(`Đã thêm món ${name}.`);
  }

  const selectedSubtotal = selectedTable.order.reduce(
    (sum, item) =>
      sum +
      (item.status === "CANCELLED"
        ? 0
        : item.quantity * item.unitPrice),
    0,
  );
  const selectedVat = Math.round(selectedSubtotal * 0.08);
  const selectedTotal = Math.max(
    0,
    selectedSubtotal + selectedVat - selectedTable.deposit - discount,
  );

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
        <p>Hãy kiểm tra backend đang chạy rồi thử lại.</p>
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
              (item) => item.id !== "admins" || currentUser.role === "ADMIN",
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
                {item.id === "bookings" && pendingBookings > 0 ? (
                  <b>{pendingBookings}</b>
                ) : null}
                {item.id === "kitchen" && kitchenItems.length > 0 ? (
                  <b>{kitchenItems.length}</b>
                ) : null}
              </button>
            ))}
        </nav>

        <div className={styles.shiftCard}>
          <span>Ca làm việc</span>
          <strong>Ca tối · 16:00–23:00</strong>
          <small>8 nhân viên đang hoạt động</small>
        </div>

        <div className={styles.sidebarFooter}>
          <Link className={styles.backLink} href="/">
            ← Về trang chủ
          </Link>
          <button
            className={styles.logoutButton}
            onClick={() => {
              clearAuthSession();
              window.location.replace("/login");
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
            <span className={styles.topbarEyebrow}>Thứ Ba, 28/07/2026</span>
            <h1>{navItems.find((item) => item.id === activeView)?.label}</h1>
          </div>
          <div className={styles.topbarActions}>
            <button className={styles.iconButton} aria-label="Thông báo" type="button">
              ♢
              {pendingBookings > 0 ? <i /> : null}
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
          {activeView === "overview" ? (
            <OverviewPanel
              availableTables={availableTables}
              bookings={bookings}
              kitchenItems={kitchenItems.length}
              liveRevenue={liveRevenue}
              occupiedTables={occupiedTables}
              onOpenBookings={() => setActiveView("bookings")}
              onOpenTable={openTableDetail}
              pendingBookings={pendingBookings}
              tables={tables}
            />
          ) : null}

          {activeView === "tables" ? (
            <TablesPanel
              addFoodToTable={addFoodToTable}
              changeOrderStatus={changeOrderStatus}
              changeQuantity={changeQuantity}
              closeSelectedTable={closeSelectedTable}
              completeCleaning={completeCleaning}
              discount={discount}
              filteredTables={
                tableFilter === "ALL"
                  ? tables
                  : tables.filter((table) => table.status === tableFilter)
              }
              menuItems={menuItems}
              onCheckIn={checkInReservedTable}
              onOpenWalkIn={openWalkInTable}
              paymentMethod={paymentMethod}
              selectedFoodId={selectedFoodId}
              selectedTable={selectedTable}
              selectedTotal={selectedTotal}
              selectedSubtotal={selectedSubtotal}
              selectedVat={selectedVat}
              setDiscount={setDiscount}
              setPaymentMethod={setPaymentMethod}
              setSelectedFoodId={setSelectedFoodId}
              setSelectedTableId={setSelectedTableId}
              setTableFilter={setTableFilter}
              tableFilter={tableFilter}
            />
          ) : null}

          {activeView === "bookings" ? (
            <BookingsPanel
              bookingFilter={bookingFilter}
              bookings={
                bookingFilter === "ALL"
                  ? bookings
                  : bookings.filter(
                      (booking) => booking.status === bookingFilter,
                    )
              }
              confirmBooking={confirmBooking}
              onCheckIn={checkInBooking}
              setBookingFilter={setBookingFilter}
              tables={tables}
            />
          ) : null}

          {activeView === "kitchen" ? (
            <KitchenPanel
              changeOrderStatus={changeOrderStatus}
              items={kitchenItems}
              onOpenTable={openTableDetail}
            />
          ) : null}

          {activeView === "menu" ? (
            <MenuPanel
              changeFoodPrice={changeFoodPrice}
              items={filteredMenuItems}
              menuCategory={menuCategory}
              menuQuery={menuQuery}
              onAddItem={addMenuItem}
              setMenuCategory={setMenuCategory}
              setMenuQuery={setMenuQuery}
              setShowNewFood={setShowNewFood}
              showNewFood={showNewFood}
              toggleFoodAvailability={toggleFoodAvailability}
            />
          ) : null}

          {activeView === "payments" ? (
            <PaymentsPanel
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
  liveRevenue: number;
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
  tables,
  bookings,
  onOpenTable,
  onOpenBookings,
}: OverviewProps) {
  const busyTables = tables.filter((table) => table.status === "OCCUPIED");
  const upcoming = bookings.filter(
    (booking) =>
      booking.status === "PENDING" || booking.status === "CONFIRMED",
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
          <span>Doanh thu tạm tính</span>
          <strong>{formatMoney(liveRevenue)}</strong>
          <small>+12,8% so với hôm qua</small>
        </article>
      </section>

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
              const subtotal = table.order.reduce(
                (sum, item) =>
                  sum +
                  (item.status === "CANCELLED"
                    ? 0
                    : item.unitPrice * item.quantity),
                0,
              );
              return (
                <button
                  key={table.id}
                  onClick={() => onOpenTable(table.id)}
                  type="button"
                >
                  <span className={styles.tableAvatar}>{table.name.replace("Bàn ", "B")}</span>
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
            <button className={styles.textButton} onClick={onOpenBookings} type="button">
              Xem tất cả
            </button>
          </div>
          <div className={styles.upcomingList}>
            {upcoming.slice(0, 4).map((booking) => (
              <div key={booking.id}>
                <time>{booking.time}</time>
                <span>
                  <strong>{booking.customer}</strong>
                  <small>
                    {booking.guestCount} khách ·{" "}
                    {booking.tableId
                      ? tables.find((table) => table.id === booking.tableId)?.name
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
          const count = tables.filter((table) => table.status === status).length;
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

type TablesPanelProps = {
  filteredTables: TableData[];
  selectedTable: TableData;
  tableFilter: TableStatus | "ALL";
  setTableFilter: (value: TableStatus | "ALL") => void;
  setSelectedTableId: (value: string) => void;
  onOpenWalkIn: (tableId: string) => void;
  onCheckIn: (tableId: string) => void;
  completeCleaning: (tableId: string) => void;
  menuItems: MenuItem[];
  selectedFoodId: string;
  setSelectedFoodId: (value: string) => void;
  addFoodToTable: () => void;
  changeQuantity: (tableId: string, orderId: string, delta: number) => void;
  changeOrderStatus: (
    tableId: string,
    orderId: string,
    status: OrderStatus,
  ) => void;
  selectedSubtotal: number;
  selectedVat: number;
  selectedTotal: number;
  discount: number;
  setDiscount: (value: number) => void;
  paymentMethod: string;
  setPaymentMethod: (value: string) => void;
  closeSelectedTable: () => void;
};

function TablesPanel({
  filteredTables,
  selectedTable,
  tableFilter,
  setTableFilter,
  setSelectedTableId,
  onOpenWalkIn,
  onCheckIn,
  completeCleaning,
  menuItems,
  selectedFoodId,
  setSelectedFoodId,
  addFoodToTable,
  changeQuantity,
  changeOrderStatus,
  selectedSubtotal,
  selectedVat,
  selectedTotal,
  discount,
  setDiscount,
  paymentMethod,
  setPaymentMethod,
  closeSelectedTable,
}: TablesPanelProps) {
  return (
    <div className={styles.tableWorkspace}>
      <section className={styles.tableMapPanel}>
        <div className={styles.panelToolbar}>
          <div>
            <span className={styles.sectionKicker}>Cập nhật trực tiếp</span>
            <h2>Sơ đồ bàn</h2>
          </div>
          <div className={styles.filterRow}>
            <button
              aria-pressed={tableFilter === "ALL"}
              onClick={() => setTableFilter("ALL")}
              type="button"
            >
              Tất cả
            </button>
            {(Object.keys(tableStatusMeta) as TableStatus[]).map((status) => (
              <button
                aria-pressed={tableFilter === status}
                key={status}
                onClick={() => setTableFilter(status)}
                type="button"
              >
                {tableStatusMeta[status].short}
              </button>
            ))}
          </div>
        </div>

        <div className={styles.tableGrid}>
          {filteredTables.map((table) => {
            const total = table.order.reduce(
              (sum, item) =>
                sum +
                (item.status === "CANCELLED"
                  ? 0
                  : item.unitPrice * item.quantity),
              0,
            );
            return (
              <button
                aria-pressed={selectedTable.id === table.id}
                className={styles.tableCard}
                data-table-status={table.status}
                key={table.id}
                onClick={() => setSelectedTableId(table.id)}
                type="button"
              >
                <span className={styles.tableCardTop}>
                  <strong>{table.name}</strong>
                  <i>{tableStatusMeta[table.status].short}</i>
                </span>
                <span className={styles.tableCapacity}>
                  {table.area} · {table.capacity} chỗ
                </span>
                {table.customer ? (
                  <span className={styles.tableCustomer}>
                    <strong>{table.customer}</strong>
                    <small>
                      {table.guestCount} khách · {table.openedAt}
                    </small>
                  </span>
                ) : (
                  <span className={styles.emptyTable}>Sẵn sàng nhận khách</span>
                )}
                <span className={styles.tableCardBottom}>
                  <small>{table.order.length} món</small>
                  <strong>{total ? formatMoney(total) : "—"}</strong>
                </span>
              </button>
            );
          })}
        </div>
      </section>

      <aside className={styles.tableDetail}>
        <div className={styles.detailHeader} data-table-status={selectedTable.status}>
          <div>
            <span>{tableStatusMeta[selectedTable.status].label}</span>
            <h2>{selectedTable.name}</h2>
            <p>
              {selectedTable.area} · Tối đa {selectedTable.capacity} khách
            </p>
          </div>
          <b>{selectedTable.name.replace("Bàn ", "B")}</b>
        </div>

        {selectedTable.status === "AVAILABLE" ? (
          <div className={styles.emptyDetail}>
            <span aria-hidden="true">▦</span>
            <h3>Bàn đang trống</h3>
            <p>Mở bàn nhanh cho khách vãng lai hoặc gán một booking.</p>
            <button
              className={styles.primaryAction}
              onClick={() => onOpenWalkIn(selectedTable.id)}
              type="button"
            >
              Mở bàn ngay
            </button>
          </div>
        ) : null}

        {selectedTable.status === "RESERVED" ? (
          <div className={styles.emptyDetail}>
            <span aria-hidden="true">◷</span>
            <h3>{selectedTable.customer}</h3>
            <p>
              {selectedTable.guestCount} khách · Giờ đến {selectedTable.openedAt}
              <br />
              Đã cọc {formatMoney(selectedTable.deposit)}
            </p>
            <button
              className={styles.primaryAction}
              onClick={() => onCheckIn(selectedTable.id)}
              type="button"
            >
              Check-in &amp; mở bàn
            </button>
          </div>
        ) : null}

        {selectedTable.status === "CLEANING" ? (
          <div className={styles.emptyDetail}>
            <span aria-hidden="true">✦</span>
            <h3>Bàn đang được dọn</h3>
            <p>Xác nhận khi bàn đã sạch và sẵn sàng nhận khách mới.</p>
            <button
              className={styles.primaryAction}
              onClick={() => completeCleaning(selectedTable.id)}
              type="button"
            >
              Hoàn tất dọn bàn
            </button>
          </div>
        ) : null}

        {selectedTable.status === "MAINTENANCE" ? (
          <div className={styles.emptyDetail}>
            <span aria-hidden="true">⚒</span>
            <h3>Bàn đang bảo trì</h3>
            <p>Kiểm tra bếp và hệ thống hút mùi trước khi mở lại.</p>
          </div>
        ) : null}

        {selectedTable.status === "OCCUPIED" ? (
          <>
            <div className={styles.guestSummary}>
              <div>
                <span>Khách hàng</span>
                <strong>{selectedTable.customer}</strong>
              </div>
              <div>
                <span>Số khách</span>
                <strong>{selectedTable.guestCount}</strong>
              </div>
              <div>
                <span>Mở bàn</span>
                <strong>{selectedTable.openedAt}</strong>
              </div>
              <div>
                <span>Nhân viên</span>
                <strong>{selectedTable.server}</strong>
              </div>
            </div>

            <div className={styles.addFoodRow}>
              <label>
                <span className="sr-only">Chọn món thêm vào bàn</span>
                <select
                  onChange={(event) => setSelectedFoodId(event.target.value)}
                  value={selectedFoodId}
                >
                  {menuItems
                    .filter((item) => item.available)
                    .map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.name} · {formatMoney(item.price)}
                      </option>
                    ))}
                </select>
              </label>
              <button onClick={addFoodToTable} type="button">
                + Thêm món
              </button>
            </div>

            <div className={styles.orderList}>
              <div className={styles.orderListHeader}>
                <h3>Món của bàn</h3>
                <span>{selectedTable.order.length} dòng món</span>
              </div>
              {selectedTable.order.length ? (
                selectedTable.order.map((item) => (
                  <div
                    className={styles.orderItem}
                    data-order-status={item.status}
                    key={item.id}
                  >
                    <div>
                      <strong>{item.name}</strong>
                      <small>
                        {formatMoney(item.unitPrice)} ·{" "}
                        {orderStatusMeta[item.status]}
                      </small>
                    </div>
                    <div className={styles.quantityControl}>
                      <button
                        aria-label={`Giảm ${item.name}`}
                        disabled={
                          item.status === "SERVED" ||
                          item.status === "CANCELLED"
                        }
                        onClick={() =>
                          changeQuantity(selectedTable.id, item.id, -1)
                        }
                        type="button"
                      >
                        −
                      </button>
                      <strong>{item.quantity}</strong>
                      <button
                        aria-label={`Tăng ${item.name}`}
                        disabled={item.status === "CANCELLED"}
                        onClick={() =>
                          changeQuantity(selectedTable.id, item.id, 1)
                        }
                        type="button"
                      >
                        +
                      </button>
                    </div>
                    <strong>{formatMoney(item.quantity * item.unitPrice)}</strong>
                    <label className={styles.statusSelect}>
                      <span className="sr-only">
                        Trạng thái {item.name}
                      </span>
                      <select
                        onChange={(event) =>
                          changeOrderStatus(
                            selectedTable.id,
                            item.id,
                            event.target.value as OrderStatus,
                          )
                        }
                        value={item.status}
                      >
                        {(Object.keys(orderStatusMeta) as OrderStatus[]).map(
                          (status) => (
                            <option key={status} value={status}>
                              {orderStatusMeta[status]}
                            </option>
                          ),
                        )}
                      </select>
                    </label>
                  </div>
                ))
              ) : (
                <p className={styles.noOrder}>Bàn chưa gọi món.</p>
              )}
            </div>

            <div className={styles.billBox}>
              <div>
                <span>Tạm tính</span>
                <strong>{formatMoney(selectedSubtotal)}</strong>
              </div>
              <div>
                <span>VAT 8%</span>
                <strong>{formatMoney(selectedVat)}</strong>
              </div>
              <div>
                <span>Tiền cọc</span>
                <strong>− {formatMoney(selectedTable.deposit)}</strong>
              </div>
              <label>
                <span>Giảm giá</span>
                <input
                  min="0"
                  onChange={(event) =>
                    setDiscount(Math.max(0, Number(event.target.value)))
                  }
                  step="10000"
                  type="number"
                  value={discount}
                />
              </label>
              <div className={styles.billTotal}>
                <span>Cần thanh toán</span>
                <strong>{formatMoney(selectedTotal)}</strong>
              </div>
              <label className={styles.paymentSelect}>
                <span>Phương thức</span>
                <select
                  onChange={(event) => setPaymentMethod(event.target.value)}
                  value={paymentMethod}
                >
                  <option>Tiền mặt</option>
                  <option>Chuyển khoản</option>
                  <option>VNPay</option>
                  <option>MoMo</option>
                </select>
              </label>
              <button
                className={styles.closeTableButton}
                disabled={!selectedTable.order.length}
                onClick={closeSelectedTable}
                type="button"
              >
                Thanh toán &amp; đóng bàn
              </button>
            </div>
          </>
        ) : null}
      </aside>
    </div>
  );
}

type BookingsPanelProps = {
  bookings: Booking[];
  tables: TableData[];
  bookingFilter: BookingStatus | "ALL";
  setBookingFilter: (value: BookingStatus | "ALL") => void;
  confirmBooking: (bookingId: string) => void;
  onCheckIn: (bookingId: string) => void;
};

function BookingsPanel({
  bookings,
  tables,
  bookingFilter,
  setBookingFilter,
  confirmBooking,
  onCheckIn,
}: BookingsPanelProps) {
  return (
    <section className={styles.surface}>
      <div className={styles.panelToolbar}>
        <div>
          <span className={styles.sectionKicker}>Lịch phục vụ hôm nay</span>
          <h2>Quản lý đặt bàn</h2>
        </div>
        <div className={styles.toolbarActions}>
          <label className={styles.compactSelect}>
            <span className="sr-only">Lọc trạng thái đặt bàn</span>
            <select
              onChange={(event) =>
                setBookingFilter(event.target.value as BookingStatus | "ALL")
              }
              value={bookingFilter}
            >
              <option value="ALL">Tất cả trạng thái</option>
              {(Object.keys(bookingStatusMeta) as BookingStatus[]).map(
                (status) => (
                  <option key={status} value={status}>
                    {bookingStatusMeta[status]}
                  </option>
                ),
              )}
            </select>
          </label>
          <button className={styles.primaryAction} type="button">
            + Tạo đặt bàn
          </button>
        </div>
      </div>

      <div className={styles.bookingTableWrap}>
        <table className={styles.dataTable}>
          <thead>
            <tr>
              <th>Khách hàng</th>
              <th>Thời gian</th>
              <th>Số khách</th>
              <th>Bàn</th>
              <th>Tiền cọc</th>
              <th>Trạng thái</th>
              <th><span className="sr-only">Thao tác</span></th>
            </tr>
          </thead>
          <tbody>
            {bookings.map((booking) => (
              <tr key={booking.id}>
                <td>
                  <strong>{booking.customer}</strong>
                  <small>
                    {booking.code} · {booking.phone}
                  </small>
                  {booking.note ? <em>{booking.note}</em> : null}
                </td>
                <td><strong>{booking.time}</strong><small>28/07/2026</small></td>
                <td>{booking.guestCount} người</td>
                <td>
                  {booking.tableId
                    ? tables.find((table) => table.id === booking.tableId)?.name
                    : "Chưa xếp"}
                </td>
                <td>{formatMoney(booking.deposit)}</td>
                <td>
                  <span
                    className={styles.statusBadge}
                    data-booking-status={booking.status}
                  >
                    {bookingStatusMeta[booking.status]}
                  </span>
                </td>
                <td>
                  <div className={styles.rowActions}>
                    {booking.status === "PENDING" ? (
                      <button
                        onClick={() => confirmBooking(booking.id)}
                        type="button"
                      >
                        Xác nhận
                      </button>
                    ) : null}
                    {booking.status === "CONFIRMED" ? (
                      <button
                        onClick={() => onCheckIn(booking.id)}
                        type="button"
                      >
                        Check-in
                      </button>
                    ) : null}
                    <button aria-label={`Thêm thao tác cho ${booking.customer}`} type="button">
                      ···
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

type KitchenItem = OrderLine & {
  tableId: string;
  tableName: string;
};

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
                      <button onClick={() => onOpenTable(item.tableId)} type="button">
                        {item.tableName}
                      </button>
                      <time>Vừa cập nhật</time>
                    </div>
                    <h3>{item.name}</h3>
                    <p>Số lượng: <strong>{item.quantity}</strong></p>
                    {group.status === "PENDING" ? (
                      <button
                        onClick={() =>
                          changeOrderStatus(
                            item.tableId,
                            item.id,
                            "PREPARING",
                          )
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
                <p className={styles.emptyColumn}>Không có món trong cột này.</p>
              )}
            </div>
          </section>
        );
      })}
    </div>
  );
}

type MenuPanelProps = {
  items: MenuItem[];
  menuQuery: string;
  setMenuQuery: (value: string) => void;
  menuCategory: FoodCategory | "ALL";
  setMenuCategory: (value: FoodCategory | "ALL") => void;
  toggleFoodAvailability: (foodId: string) => void;
  changeFoodPrice: (foodId: string, delta: number) => void;
  showNewFood: boolean;
  setShowNewFood: (value: boolean) => void;
  onAddItem: (event: FormEvent<HTMLFormElement>) => void;
};

function MenuPanel({
  items,
  menuQuery,
  setMenuQuery,
  menuCategory,
  setMenuCategory,
  toggleFoodAvailability,
  changeFoodPrice,
  showNewFood,
  setShowNewFood,
  onAddItem,
}: MenuPanelProps) {
  return (
    <section className={styles.surface}>
      <div className={styles.panelToolbar}>
        <div>
          <span className={styles.sectionKicker}>Thực đơn nhà hàng</span>
          <h2>Quản lý món ăn</h2>
        </div>
        <button
          className={styles.primaryAction}
          onClick={() => setShowNewFood(!showNewFood)}
          type="button"
        >
          {showNewFood ? "Đóng biểu mẫu" : "+ Thêm món mới"}
        </button>
      </div>

      {showNewFood ? (
        <form className={styles.newFoodForm} onSubmit={onAddItem}>
          <label>
            <span>Tên món</span>
            <input name="name" placeholder="Ví dụ: Bò Wagyu Nhật" required />
          </label>
          <label>
            <span>Danh mục</span>
            <select name="category">
              {(Object.keys(categoryMeta) as FoodCategory[]).map((category) => (
                <option key={category} value={category}>
                  {categoryMeta[category]}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span>Giá bán</span>
            <input min="1000" name="price" placeholder="199000" required type="number" />
          </label>
          <button className={styles.primaryAction} type="submit">
            Lưu món
          </button>
        </form>
      ) : null}

      <div className={styles.menuToolbar}>
        <label className={styles.searchField}>
          <span aria-hidden="true">⌕</span>
          <input
            onChange={(event) => setMenuQuery(event.target.value)}
            placeholder="Tìm món theo tên…"
            type="search"
            value={menuQuery}
          />
        </label>
        <label className={styles.compactSelect}>
          <span className="sr-only">Lọc danh mục món</span>
          <select
            onChange={(event) =>
              setMenuCategory(event.target.value as FoodCategory | "ALL")
            }
            value={menuCategory}
          >
            <option value="ALL">Tất cả danh mục</option>
            {(Object.keys(categoryMeta) as FoodCategory[]).map((category) => (
              <option key={category} value={category}>
                {categoryMeta[category]}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className={styles.menuGrid}>
        {items.map((item) => (
          <article
            className={styles.menuCard}
            data-available={item.available}
            key={item.id}
          >
            <div className={styles.foodThumb} data-category={item.category}>
              <span aria-hidden="true">
                {item.category === "MEAT"
                  ? "🥩"
                  : item.category === "SEAFOOD"
                    ? "🦐"
                    : item.category === "DRINK"
                      ? "🍵"
                      : "🥬"}
              </span>
            </div>
            <div className={styles.menuCardBody}>
              <span>{categoryMeta[item.category]}</span>
              <h3>{item.name}</h3>
              <strong>{formatMoney(item.price)}</strong>
              <small>Đã bán {item.sold} phần hôm nay</small>
            </div>
            <div className={styles.priceActions}>
              <button
                aria-label={`Giảm giá ${item.name} 10 nghìn`}
                onClick={() => changeFoodPrice(item.id, -10000)}
                type="button"
              >
                −10K
              </button>
              <button
                aria-label={`Tăng giá ${item.name} 10 nghìn`}
                onClick={() => changeFoodPrice(item.id, 10000)}
                type="button"
              >
                +10K
              </button>
            </div>
            <label className={styles.availabilitySwitch}>
              <input
                checked={item.available}
                onChange={() => toggleFoodAvailability(item.id)}
                type="checkbox"
              />
              <span>{item.available ? "Đang bán" : "Tạm hết"}</span>
            </label>
          </article>
        ))}
      </div>
    </section>
  );
}

function PaymentsPanel({
  tables,
  onOpenTable,
}: {
  tables: TableData[];
  onOpenTable: (tableId: string) => void;
}) {
  const unpaid = tables.filter(
    (table) => table.status === "OCCUPIED" && table.order.length,
  );
  return (
    <div className={styles.panelStack}>
      <section className={styles.metricsGrid}>
        <article className={styles.metricCard}>
          <span>Chờ thanh toán</span>
          <strong>{unpaid.length}</strong>
          <small>Bàn đang có hóa đơn mở</small>
        </article>
        <article className={styles.metricCard}>
          <span>Tiền cọc đang giữ</span>
          <strong>{formatMoney(tables.reduce((sum, table) => sum + table.deposit, 0))}</strong>
          <small>Sẽ trừ khi chốt hóa đơn</small>
        </article>
        <article className={`${styles.metricCard} ${styles.metricPrimary}`}>
          <span>Đã thu hôm nay</span>
          <strong>{formatMoney(12786000)}</strong>
          <small>32 giao dịch thành công</small>
        </article>
      </section>

      <section className={styles.surface}>
        <div className={styles.surfaceHeader}>
          <div>
            <span className={styles.sectionKicker}>Hóa đơn đang mở</span>
            <h2>Bàn chờ thanh toán</h2>
          </div>
        </div>
        <div className={styles.invoiceList}>
          {unpaid.map((table) => {
            const subtotal = table.order.reduce(
              (sum, item) =>
                sum +
                (item.status === "CANCELLED"
                  ? 0
                  : item.quantity * item.unitPrice),
              0,
            );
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
                  <strong>{table.name} · {table.customer}</strong>
                  <small>
                    {table.order.length} món · Cọc {formatMoney(table.deposit)}
                  </small>
                </span>
                <strong>{formatMoney(Math.round(subtotal * 1.08) - table.deposit)}</strong>
                <span>Thanh toán →</span>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
