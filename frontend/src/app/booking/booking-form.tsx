"use client";
import { MenuChat } from "./a-la-carte/menu-chat";
import { Dishes, Cart, useDishes } from "./a-la-carte/dishes";
import css from "./a-la-carte/order.module.css";
import { Deposit } from "./deposit";
import { BookingDetails } from "./booking-record";
import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { PublicHeader } from "../components/public-home";
import {
  API_URL,
  type AuthUser,
  authFetch,
  apiMessage,
  getAccessToken,
} from "../lib/auth-client";
import { type BookingRecord, when, money } from "./booking-record";
import styles from "./booking.module.css";
type Options = {
  isDemo: boolean;
  simulatedDeposits: boolean;
  depositPercent: number;
  depositMinutes: number;
  restaurantName: string;
  openTime: string;
  closeTime: string;
  timezone: string;
  minAdvanceMinutes: number;
  maxAdvanceDays: number;
  diningMinutes: number;
  areas: { id: string; name: string }[];
  packages: { id: string; name: string; price: number }[];
  pots: { id: string; name: string; compartmentCount: number }[];
  broths: {
    id: string;
    name: string;
    spicyLevel: number;
    allergens: string[];
  }[];
};
type Table = {
  id: string;
  name: string;
  area: string;
  capacity: number;
  stoveCount: number;
  hasHood: boolean;
};
function localInstant(local: string, timezone: string) {
  const target = Date.parse(local + "Z");
  if (!Number.isFinite(target)) throw new Error("Chọn ngày giờ hợp lệ.");
  let guess = target;
  for (let i = 0; i < 3; i++) {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: timezone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23",
    }).formatToParts(new Date(guess));
    const get = (type: string) =>
      Number(parts.find((p) => p.type === type)?.value);
    const delta =
      target -
      Date.UTC(
        get("year"),
        get("month") - 1,
        get("day"),
        get("hour"),
        get("minute"),
        get("second"),
      );
    if (!delta) return new Date(guess).toISOString();
    guess += delta;
  }
  throw new Error("Giờ không hợp lệ trong múi giờ nhà hàng.");
}
export function BookingForm({ mode }: { mode: "BUFFET" | "A_LA_CARTE" }) {
  const carte = mode === "A_LA_CARTE";
  const [profile, setProfile] = useState<AuthUser | null>(null);
  const signedIn = !!profile;
  const basket = useDishes(carte);
  const [review, setReview] = useState(false);
  const [options, setOptions] = useState<Options | null>(null),
    [error, setError] = useState(""),
    [pending, setPending] = useState(false),
    [result, setResult] = useState<BookingRecord | null>(null);
  const [at, setAt] = useState(""),
    [adults, setAdults] = useState(2),
    [children, setChildren] = useState(0),
    [free, setFree] = useState(0),
    [area, setArea] = useState("");
  const [tables, setTables] = useState<Table[]>([]),
    [searchKey, setSearchKey] = useState(""),
    [tableId, setTableId] = useState(""),
    [potId, setPotId] = useState("");
  const summary = useRef<HTMLFormElement>(null);
  const request = useRef<{ payload: string; key: string } | null>(null);
  const [minutes, setMinutes] = useState("");
  const [endAt, setEndAt] = useState("");
  const criteria = JSON.stringify({
    at,
    adults,
    children,
    free,
    area,
    minutes,
  });
  const pots = basket.menu?.pots ?? options?.pots ?? [];
  const broths = basket.menu?.broths ?? options?.broths ?? [];
  const pot = pots.find((p) => p.id === potId),
    hasSearch = searchKey === criteria;
  useEffect(() => {
    let active = true;
    fetch(API_URL + "/reservation-options", { cache: "no-store" })
      .then(async (r) => {
        const j = await r.json();
        if (!r.ok) throw new Error(apiMessage(j));
        if (active) {
          setOptions(j);
        }
      })
      .catch((e) => {
        if (active) setError(String(e.message));
      });
    return () => {
      active = false;
    };
  }, []);
  async function find(e: FormEvent) {
    e.preventDefault();
    if (!options) return;
    setError("");
    setPending(true);
    setTableId("");
    setSearchKey("");
    try {
      const q = new URLSearchParams({
        at: localInstant(at, options.timezone),
        guests: String(adults + children + free),
        ...(minutes ? { diningMinutes: minutes } : {}),
        ...(area ? { areaId: area } : {}),
      });
      const r = await fetch(
        API_URL + "/reservation-options/availability?" + q,
        { cache: "no-store" },
      );
      const j = await r.json();
      if (!r.ok) throw new Error(apiMessage(j));
      setTables(j.tables);
      setEndAt(j.endsAt);
      setSearchKey(criteria);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Không thể tìm bàn.");
    } finally {
      setPending(false);
    }
  }
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!options || !hasSearch || !tableId) {
      setError("Hãy tìm và chọn lại bàn.");
      return;
    }
    if (!getAccessToken()) {
      setError("Vui lòng đăng nhập trước khi đặt bàn.");
      return;
    }
    if (
      carte &&
      (!review ||
        basket.invalid ||
        (basket.cart.length && !options.simulatedDeposits))
    ) {
      setError("Vui lòng kiểm tra lại giỏ món.");
      return;
    }
    const f = new FormData(e.currentTarget);
    setError("");
    setPending(true);
    try {
      const payload = {
        bookingAt: localInstant(at, options.timezone),
        ...(minutes ? { diningMinutes: Number(minutes) } : {}),
        tableId,
        customerName: String(f.get("customerName")),
        customerPhone: String(f.get("customerPhone")),
        adultCount: adults,
        childCount: children,
        freeChildCount: free,
        diningMode: mode,
        ...(carte && basket.items.length ? { items: basket.items } : {}),
        ...(mode === "BUFFET"
          ? { buffetPackageId: String(f.get("buffetPackageId")) }
          : {}),
        ...(potId && mode === "A_LA_CARTE" ? { potTypeId: potId } : {}),
        broths:
          pot && mode === "A_LA_CARTE"
            ? Array.from({ length: pot.compartmentCount }, (_, i) => ({
                compartment: i + 1,
                brothId: String(f.get("broth-" + i)),
              }))
            : [],
        note: String(f.get("note") ?? ""),
      };
      const serialized = JSON.stringify(payload);
      if (request.current?.payload !== serialized)
        request.current = { payload: serialized, key: crypto.randomUUID() };
      const r = await authFetch("/reservations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...payload, requestKey: request.current.key }),
      });
      const j = await r.json();
      if (!r.ok) {
        if (carte && r.status === 409) {
          basket.refresh();
          setReview(false);
        }
        throw new Error(apiMessage(j));
      }
      setResult(j);
      basket.clear();
      window.scrollTo({ top: 0 });
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "Mất kết nối. Có thể gửi lại cùng yêu cầu.",
      );
    } finally {
      setPending(false);
    }
  }
  return (
    <>
      <PublicHeader onUserChange={setProfile} review={review} />
      <main className={carte ? [styles.page, css.page].join(" ") : styles.page}>
        {carte && (
          <>
            <div className={css.hero}>
              <h1>Đặt bàn &amp; gọi món</h1>
              <p>Chọn bàn, chọn vị lẩu và thêm món cho cả nhóm.</p>
              <div>
                <Link href="/booking">Đổi hình thức</Link>
                {signedIn ? (
                  <Link href="/booking/history">Đặt bàn của tôi</Link>
                ) : (
                  <Link href="/login?next=/booking/a-la-carte">
                    Đăng nhập để đặt bàn
                  </Link>
                )}
              </div>
            </div>
            <nav className={css.steps}>
              {["Chọn bàn", "Chọn món", "Xác nhận"].map((label, i) => (
                <a
                  key={label}
                  href={result ? "#result" : ["#tables", "#dishes", "#cart"][i]}
                  aria-current={
                    (result || review ? 2 : hasSearch && tableId ? 1 : 0) === i
                      ? "step"
                      : undefined
                  }
                >
                  <span>{i + 1}</span>
                  {label}
                </a>
              ))}
            </nav>
          </>
        )}
        {!carte && (
          <>
            <nav className={styles.toolbar}>
              <Link href="/booking">← Chọn hình thức</Link>
              {signedIn ? (
                <Link href="/booking/history">Đặt bàn của tôi</Link>
              ) : (
                <Link href="/login?next=/booking/buffet">Đăng nhập</Link>
              )}
            </nav>
            <h1>Đặt bàn {mode === "BUFFET" ? "buffet" : "gọi món"}</h1>
          </>
        )}
        {error && !carte && (
          <p role="alert" className={styles.error}>
            {error}
          </p>
        )}
        {!options ? (
          <p role="status">{error || "Đang tải thông tin nhà hàng…"}</p>
        ) : (
          <>
            {!carte && (
              <>
                {options.isDemo && (
                  <p className={styles.notice}>
                    Dữ liệu nhà hàng mẫu. Booking thử vẫn được lưu database phát
                    triển; không chuyển tiền.
                  </p>
                )}
                <p>
                  {options.restaurantName} · {options.openTime}–
                  {options.closeTime} · {options.timezone}
                </p>
                <p className={styles.notice}>
                  Đặt trước {options.minAdvanceMinutes} phút–
                  {options.maxAdvanceDays} ngày. Dùng bàn tối đa{" "}
                  {options.diningMinutes} phút, kết thúc trước giờ đóng cửa. Giữ
                  bàn 15 phút sau giờ hẹn. Không thu cọc. Cả bàn cùng một gói;
                  chọn nồi và gọi thêm món tại quán.
                </p>
              </>
            )}
            {carte && result ? (
              <section id="result" className={css.result}>
                <Link href="/booking">← Đặt bàn mới</Link>
                <h2>
                  {result.status === "CANCELLED"
                    ? "Đơn đã hủy"
                    : result.depositDueAt
                      ? "Hoàn tất đặt cọc"
                      : "Đã gửi yêu cầu đặt bàn"}
                </h2>
                <Deposit booking={result} onUpdate={setResult} />
                <BookingDetails booking={result} />
                <Link href="/booking/history">Xem lịch sử đặt bàn →</Link>
              </section>
            ) : result ? (
              <section className={styles.success} role="status">
                <h2>Đã gửi yêu cầu đặt bàn</h2>
                <p>{result.bookingCode}</p>
                <p>
                  {when(result.bookingAt, options.timezone)} ·{" "}
                  {result.table?.name} · {result.guestCount} khách
                </p>
                <p>
                  Đang chờ nhân viên xác nhận, chưa phải bàn đã được xác nhận.
                </p>
                <Link href="/booking/history">
                  Xem chi tiết và trạng thái →
                </Link>
              </section>
            ) : (
              <div className={carte ? css.layout : styles.layout}>
                <section className={styles.card} id="tables">
                  <h2>{carte ? "Chọn bàn" : "1. Thời gian & bàn"}</h2>
                  {carte && (
                    <p>
                      {options.openTime} – {options.closeTime} · Đặt trước{" "}
                      {options.minAdvanceMinutes} phút đến{" "}
                      {options.maxAdvanceDays} ngày.
                    </p>
                  )}
                  <form
                    className={styles.form}
                    onChange={() => {
                      setReview(false);
                      setTableId("");
                      setSearchKey("");
                    }}
                    onSubmit={(e) => {
                      setReview(false);
                      void find(e);
                    }}
                  >
                    <fieldset disabled={pending}>
                      <label>
                        Ngày giờ tại nhà hàng
                        <input
                          required
                          type="datetime-local"
                          value={at}
                          onChange={(e) => setAt(e.target.value)}
                        />
                      </label>
                      <label>
                        Thời lượng dự kiến (phút)
                        <input
                          type="number"
                          min={1}
                          max={options.diningMinutes}
                          placeholder={String(options.diningMinutes)}
                          value={minutes}
                          onChange={(e) => setMinutes(e.target.value)}
                        />
                        <small>
                          Tối đa {options.diningMinutes} phút, đến giờ đóng cửa
                          lúc {options.closeTime}.
                        </small>
                      </label>
                      <div className={styles.row}>
                        <label>
                          Người lớn (&gt;1,3m)
                          <input
                            type="number"
                            required
                            min="0"
                            max="100"
                            value={adults}
                            onChange={(e) => setAdults(Number(e.target.value))}
                          />
                        </label>
                        <label>
                          Trẻ 1–1,3m
                          <input
                            type="number"
                            required
                            min="0"
                            max="100"
                            value={children}
                            onChange={(e) =>
                              setChildren(Number(e.target.value))
                            }
                          />
                        </label>
                        <label>
                          Trẻ dưới 1m
                          <input
                            type="number"
                            required
                            min="0"
                            max="100"
                            value={free}
                            onChange={(e) => setFree(Number(e.target.value))}
                          />
                        </label>
                      </div>
                      <label>
                        Khu vực
                        <select
                          value={area}
                          onChange={(e) => setArea(e.target.value)}
                        >
                          <option value="">Tất cả</option>
                          {options.areas.map((a) => (
                            <option key={a.id} value={a.id}>
                              {a.name}
                            </option>
                          ))}
                        </select>
                      </label>
                      <button className={styles.primary}>
                        Tìm bàn phù hợp
                      </button>
                    </fieldset>
                  </form>
                  {carte && error && !review && (
                    <p role="alert" className={styles.error}>
                      {error}
                    </p>
                  )}
                  {hasSearch && endAt && (
                    <p>Dự kiến kết thúc: {when(endAt, options.timezone)}</p>
                  )}
                  {hasSearch && (
                    <>
                      <p>
                        {tables.length
                          ? `${tables.length} bàn phù hợp; chỉ giữ bàn khi gửi yêu cầu thành công.`
                          : "Không có bàn phù hợp. Hãy đổi thời gian hoặc khu vực."}
                      </p>
                      <div className={styles.tableGrid}>
                        {tables.map((t) => (
                          <button
                            key={t.id}
                            disabled={pending}
                            aria-pressed={tableId === t.id}
                            onClick={() => {
                              setTableId(t.id);
                              setReview(false);
                            }}
                          >
                            <strong>
                              {t.name} · {t.area}
                            </strong>
                            <span>
                              {t.capacity} khách · {t.stoveCount} bếp
                            </span>
                            <small>{t.hasHood ? "Có" : "Không"} hút khói</small>
                          </button>
                        ))}
                      </div>
                    </>
                  )}
                  {carte && (
                    <MenuChat
                      basket={basket}
                      guests={adults + children + free}
                      canAdd={!pending && options.simulatedDeposits}
                    />
                  )}
                </section>
                {carte && (
                  <fieldset disabled={pending}>
                    <Dishes
                      basket={basket}
                      canOrder={options.simulatedDeposits}
                    />
                  </fieldset>
                )}
                {carte && basket.cart.length > 0 && (
                  <a className={css.jump} href="#cart">
                    Giỏ món ({basket.cart.length}) · {money(basket.total)} ↓
                  </a>
                )}
                <section className={styles.card} id="cart">
                  {!carte && <h2>2. Thông tin đặt bàn</h2>}
                  {carte && (
                    <>
                      <fieldset disabled={pending}>
                        <Cart basket={basket} />
                      </fieldset>
                      {options.simulatedDeposits ? (
                        <div className={css.deposit}>
                          <div className={css.between}>
                            Cọc {options.depositPercent}%{" "}
                            <b>
                              {money(
                                Math.ceil(
                                  (basket.total * options.depositPercent) / 100,
                                ),
                              )}
                            </b>
                          </div>
                          <small>
                            {basket.total
                              ? "Thanh toán mô phỏng trong " +
                                options.depositMinutes +
                                " phút sau khi gửi đơn. Không chuyển tiền thật."
                              : "Không đặt món trước thì không cần cọc."}
                          </small>
                        </div>
                      ) : (
                        <p>Chỉ nhận đặt bàn. Gọi món tại quán.</p>
                      )}
                      {!review && (
                        <>
                          <button
                            className={styles.primary}
                            disabled={pending || basket.invalid}
                            type="button"
                            onClick={() => {
                              if (!hasSearch || !tableId) {
                                setError("Hãy tìm và chọn bàn trước.");
                                document
                                  .getElementById("tables")
                                  ?.scrollIntoView();
                                return;
                              }
                              setReview(true);
                              setError("");
                              requestAnimationFrame(() =>
                                summary.current?.scrollIntoView({
                                  block: "nearest",
                                }),
                              );
                            }}
                          >
                            Tiếp tục →
                          </button>
                          <small>
                            Bạn có thể chọn nồi và nước lẩu ở bước tiếp theo.
                          </small>
                        </>
                      )}
                      {review && error && (
                        <p role="alert" className={styles.error}>
                          {error}
                        </p>
                      )}
                    </>
                  )}
                  <form
                    ref={summary}
                    className={styles.form}
                    onSubmit={submit}
                    style={carte && !review ? { display: "none" } : undefined}
                  >
                    <fieldset disabled={pending}>
                      {carte && (
                        <>
                          <h3>Thông tin đặt bàn</h3>
                          <p>
                            {at.replace("T", " · ")} ·{" "}
                            {adults + children + free} khách
                          </p>
                        </>
                      )}
                      <label>
                        Họ tên
                        <input
                          name="customerName"
                          key={profile?.id ?? "guest"}
                          defaultValue={profile?.fullName ?? ""}
                          required
                          maxLength={120}
                          autoComplete="name"
                        />
                      </label>
                      <label>
                        Điện thoại
                        <input
                          name="customerPhone"
                          key={profile?.id ?? "guest"}
                          defaultValue={profile?.phone ?? ""}
                          required
                          type="tel"
                          minLength={8}
                          maxLength={25}
                          autoComplete="tel"
                        />
                      </label>
                      {mode === "BUFFET" ? (
                        <>
                          <label>
                            Gói chung cả bàn
                            <select required name="buffetPackageId">
                              <option value="">Chọn gói</option>
                              {options.packages.map((p) => (
                                <option key={p.id} value={p.id}>
                                  {p.name} · {money(p.price)}/người lớn
                                </option>
                              ))}
                            </select>
                          </label>
                          {!options.packages.length && (
                            <p className={styles.notice}>
                              Chưa có gói được công bố. Vui lòng liên hệ nhà
                              hàng.
                            </p>
                          )}
                          <small>
                            Dưới 1m miễn phí; 1–1,3m trả 60%; trên 1,3m giá
                            người lớn.
                          </small>
                        </>
                      ) : (
                        <>
                          <h3>Nồi lẩu tùy chọn</h3>
                          <label>
                            Loại nồi
                            <select
                              value={potId}
                              onChange={(e) => setPotId(e.target.value)}
                            >
                              <option value="">Chọn tại quán</option>
                              {pots.map((p) => (
                                <option key={p.id} value={p.id}>
                                  {p.name} · {p.compartmentCount} ngăn
                                </option>
                              ))}
                            </select>
                          </label>
                          {pot && (
                            <div className={styles.pots} key={pot.id}>
                              {Array.from(
                                { length: pot.compartmentCount },
                                (_, i) => (
                                  <label key={i}>
                                    Ngăn {i + 1}
                                    <select required name={"broth-" + i}>
                                      <option value="">Chọn nước lẩu</option>
                                      {broths.map((b) => (
                                        <option key={b.id} value={b.id}>
                                          {b.name} · cay {b.spicyLevel}/5
                                          {b.allergens.length
                                            ? " · Dị ứng: " +
                                              b.allergens.join(", ")
                                            : ""}
                                        </option>
                                      ))}
                                    </select>
                                  </label>
                                ),
                              )}
                            </div>
                          )}
                          <small>
                            Nước lẩu sẽ được kiểm tra lại khi đặt và check-in.
                            Báo trực tiếp nhân viên nếu có dị ứng.
                          </small>
                        </>
                      )}
                      <label>
                        Ghi chú
                        <textarea name="note" maxLength={1000} rows={3} />
                      </label>
                      <p>
                        Bàn chọn:{" "}
                        {hasSearch
                          ? (tables.find((t) => t.id === tableId)?.name ??
                            "Chưa chọn")
                          : "Hãy tìm lại bàn sau khi đổi thông tin"}
                      </p>
                      <button
                        className={styles.primary}
                        disabled={
                          !hasSearch ||
                          !tableId ||
                          basket.invalid ||
                          (mode === "BUFFET" && !options.packages.length)
                        }
                      >
                        {pending
                          ? "Đang gửi…"
                          : basket.total
                            ? "Gửi đơn và tiếp tục cọc"
                            : "Gửi yêu cầu — không cọc"}
                      </button>
                      {!signedIn && (
                        <small>
                          Cần{" "}
                          <Link
                            href={
                              carte
                                ? "/login?next=/booking/a-la-carte"
                                : "/login?next=/booking/buffet"
                            }
                          >
                            đăng nhập
                          </Link>{" "}
                          để đặt bàn.
                        </small>
                      )}
                    </fieldset>
                  </form>
                </section>
              </div>
            )}
          </>
        )}
      </main>
    </>
  );
}
