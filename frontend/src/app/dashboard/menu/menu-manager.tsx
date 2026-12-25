"use client";
import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { needsEmailVerification, authFetch, checkSession, apiMessage, type AuthUser } from "../../lib/auth-client";
import {
  type MenuData,
  type Food,
  type Pot,
  type Buffet,
  categoryNames,
  money,
} from "../../lib/menu-client";
import { type Media } from "../../lib/restaurant-client";
import { FoodCard } from "../../menu/public-menu";
import styles from "../../menu/menu.module.css";

type Tab = "items" | "broths" | "pots" | "packages";
export function MenuManager({ embedded = false, viewer }: { embedded?: boolean; viewer?: AuthUser }) {
  const [data, setData] = useState<MenuData | null>(null);
  const [role, setRole] = useState("");
  const [media, setMedia] = useState<Media[]>([]);
  const [tab, setTab] = useState<Tab>("items");
  const [editing, setEditing] = useState<Food | Pot | Buffet | null>(null);
  const [editorOpen, setEditorOpen] = useState(false);
  const [formKey, setFormKey] = useState(0);
  const [q, setQ] = useState("");
  const [category, setCategory] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);
  const canEdit = role === "OWNER" || role === "ADMIN";
  const load = useCallback(async () => {
    const user = viewer ?? await checkSession();
    if (
      needsEmailVerification(user) ||
      !["ADMIN", "OWNER", "STAFF"].includes(user.role)
    ) {
      setData(null);
      setRole("");
      throw new Error("Tài khoản chưa đủ điều kiện hoặc quyền quản lý.");
    }
    const response = await authFetch("/management/menu");
    if (!response.ok) {
      setData(null);
      throw new Error("Không tải được thực đơn quản lý.");
    }
    setRole(user.role);
    setData(await response.json());
    if (user.role !== "STAFF") {
      const library = await authFetch("/management/restaurant/media");
      if (library.ok) setMedia(await library.json());
    }
  }, [viewer]);
  useEffect(() => {
    const check = () => {
      void load().catch((err) =>
        setError(err instanceof Error ? err.message : "Không thể kết nối."),
      );
    };
    void Promise.resolve().then(check);
    window.addEventListener("focus", check);
    return () => window.removeEventListener("focus", check);
  }, [load]);
  async function mutate(
    path: string,
    method: string,
    payload?: object | FormData,
  ) {
    setPending(true);
    setError("");
    setMessage("");
    try {
      const file = payload instanceof FormData;
      const response = await authFetch(path, {
        method,
        ...(payload
          ? {
              body: file ? payload : JSON.stringify(payload),
              headers: file
                ? undefined
                : { "Content-Type": "application/json" },
            }
          : {}),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(apiMessage(result));
      await load();
      setMessage("Đã lưu vào database. Trang khách hàng cập nhật khi tải lại.");
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không thể kết nối.");
      return false;
    } finally {
      setPending(false);
    }
  }
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const f = new FormData(event.currentTarget);
    const text = (name: string) => String(f.get(name) || "").trim();
    let payload: object;
    if (tab === "packages")
      payload = {
        name: text("name"),
        isAvailable: f.get("isAvailable") === "on",
        includesDrinks:
          text("includesDrinks") === ""
            ? null
            : text("includesDrinks") === "true",
        includesBroths:
          text("includesBroths") === ""
            ? null
            : text("includesBroths") === "true",
        itemIds: f.getAll("itemIds"),
        brothIds: f.getAll("brothIds"),
      };
    else if (tab === "pots")
      payload = {
        name: text("name"),
        compartmentCount: Number(f.get("compartmentCount")),
        surcharge: Number(f.get("surcharge")),
        isAvailable: f.get("isAvailable") === "on",
      };
    else
      payload = {
        name: text("name"),
        description: text("description"),
        price: Number(f.get("price")),
        spicyLevel: Number(f.get("spicyLevel")),
        isVegetarian: f.get("isVegetarian") === "on",
        allergens: [
          ...new Set(
            text("allergens")
              .split(",")
              .map((s) => s.trim())
              .filter(Boolean),
          ),
        ],
        isAvailable: f.get("isAvailable") === "on",
        imageId: f.get("imageId") || null,
        ...(tab === "items"
          ? {
              category: text("category"),
              containsSeafood: f.get("containsSeafood") === "on",
              minimumBuffetPrice: Number(f.get("minimumBuffetPrice")),
            }
          : { taste: text("taste") }),
      };
    if (
      await mutate(
        "/management/menu/" + tab + (editing ? "/" + editing.id : ""),
        editing ? "PATCH" : "POST",
        payload,
      )
    ) {
      setEditorOpen(false);
      setEditing(null);
      setFormKey((k) => k + 1);
    }
  }
  const food = editing as Food | null;
  const pot = editing as Pot | null;
  const pack = editing as Buffet | null;
  const foods =
    (tab === "broths" ? data?.broths : data?.items)?.filter(
      (item) =>
        item.name.toLocaleLowerCase("vi").includes(q.toLocaleLowerCase("vi")) &&
        (tab === "broths" || !category || item.category === category),
    ) ?? [];
  function edit(item: Food | Pot | Buffet) {
    setEditing(item);
    setEditorOpen(true);
    setFormKey((k) => k + 1);
  }
  return (
    <div className={styles.page}>
      {!embedded && (
        <nav>
          <Link href="/dashboard">← Dashboard</Link>
          <Link href="/menu">Xem thực đơn công khai</Link>
        </nav>
      )}
      <h1>Quản lý thực đơn</h1>
      <p>
        Món, nước lẩu, nồi và gói buffet lưu vào database. Giá đã gồm thuế; sửa
        giá không sửa đơn giá các đơn/hóa đơn đã lưu.
      </p>
      <div aria-live="polite">
        {error && <p className={styles.error}>{error}</p>}
        {message && <p>{message}</p>}
      </div>
      <button
        disabled={pending}
        onClick={() => {
          setError("");
          void load().catch((err) =>
            setError(
              err instanceof Error ? err.message : "Không tải được dữ liệu.",
            ),
          );
        }}
      >
        Tải lại
      </button>{" "}
      <Link href="/menu">Xem trang khách hàng ↗</Link>
      {!data ? (
        <p>
          {error ? "Không thể mở dữ liệu quản lý." : "Đang kiểm tra quyền…"}
        </p>
      ) : (
        <>
          {!canEdit && (
            <p className={styles.note}>
              STAFF chỉ xem thực đơn và cập nhật còn/hết món, không sửa giá hoặc
              gói buffet.
            </p>
          )}
          <div className={styles.tabs}>
            {[
              ["items", "Món ăn"],
              ["broths", "Nước lẩu"],
              ["pots", "Nồi"],
              ["packages", "Gói buffet"],
            ].map(([id, label]) => (
              <button
                key={id}
                aria-pressed={tab === id}
                disabled={pending}
                onClick={() => {
                  setTab(id as Tab);
                  setEditing(null);
                  setEditorOpen(false);
                  setCategory("");
                  setQ("");
                }}
              >
                {label}
              </button>
            ))}
          </div>
          {canEdit && tab !== "packages" && (
            <button
              disabled={pending}
              onClick={() => {
                setEditing(null);
                setEditorOpen(true);
                setFormKey((k) => k + 1);
              }}
            >
              + Thêm{" "}
              {tab === "items"
                ? "món"
                : tab === "broths"
                  ? "nước lẩu"
                  : "loại nồi"}
            </button>
          )}
          {editorOpen && canEdit && (
            <section className={styles.editor}>
              <h2>{editing ? "Chỉnh sửa" : "Tạo mới"}</h2>
              <form key={tab + formKey} onSubmit={save}>
                <fieldset disabled={pending} style={{ border: 0, padding: 0 }}>
                  <div className={styles.fields}>
                    <label>
                      Tên
                      <input
                        name="name"
                        defaultValue={editing?.name || ""}
                        minLength={2}
                        maxLength={120}
                        required
                      />
                    </label>
                    {(tab === "items" || tab === "broths") && (
                      <>
                        <label>
                          Giá gọi món (VNĐ, gồm thuế)
                          <input
                            name="price"
                            type="number"
                            min={0}
                            max={100000000}
                            step={1}
                            defaultValue={food?.price ?? 0}
                            required
                          />
                        </label>
                        <label>
                          Độ cay
                          <select
                            name="spicyLevel"
                            defaultValue={food?.spicyLevel ?? 0}
                          >
                            {[0, 1, 2, 3, 4, 5].map((n) => (
                              <option key={n} value={n}>
                                {n}/5
                              </option>
                            ))}
                          </select>
                        </label>
                        <label>
                          Ảnh
                          <select
                            name="imageId"
                            defaultValue={food?.imageId || ""}
                          >
                            <option value="">Chưa có ảnh</option>
                            {media.map((m) => (
                              <option key={m.id} value={m.id}>
                                {m.altText} · {m.id.slice(0, 8)}
                              </option>
                            ))}
                          </select>
                        </label>
                        <label>
                          Dị ứng (ngăn cách bằng dấu phẩy)
                          <input
                            name="allergens"
                            defaultValue={food?.allergens?.join(", ") || ""}
                            maxLength={2000}
                          />
                        </label>
                      </>
                    )}
                    {tab === "items" && (
                      <>
                        <label>
                          Danh mục
                          <select
                            name="category"
                            defaultValue={food?.category || "MEAT"}
                          >
                            {data.categories.map((c) => (
                              <option key={c} value={c}>
                                {categoryNames[c]}
                              </option>
                            ))}
                          </select>
                        </label>
                        <label>
                          Gói buffet tối thiểu
                          <select
                            name="minimumBuffetPrice"
                            defaultValue={food?.minimumBuffetPrice || 409000}
                          >
                            {[409000, 509000, 559000].map((p) => (
                              <option key={p} value={p}>
                                {money(p)}
                              </option>
                            ))}
                          </select>
                        </label>
                      </>
                    )}
                    {tab === "broths" && (
                      <label>
                        Hương vị
                        <input
                          name="taste"
                          defaultValue={food?.taste || ""}
                          minLength={2}
                          maxLength={200}
                          required
                        />
                      </label>
                    )}
                    {tab === "pots" && (
                      <>
                        <label>
                          Số ngăn
                          <select
                            name="compartmentCount"
                            defaultValue={pot?.compartmentCount || 1}
                          >
                            {[1, 2, 4].map((n) => (
                              <option key={n} value={n}>
                                {n} ngăn
                              </option>
                            ))}
                          </select>
                        </label>
                        <label>
                          Phụ phí loại nồi (VNĐ)
                          <input
                            name="surcharge"
                            type="number"
                            min={0}
                            max={10000000}
                            step={1}
                            defaultValue={pot?.surcharge ?? 0}
                            required
                          />
                        </label>
                      </>
                    )}
                    {tab === "packages" && (
                      <>
                        <p>
                          Giá cố định theo gói: {money(pack?.price || 0)}. Trẻ
                          em trả 60%; dưới 1m miễn phí.
                        </p>
                        <label>
                          Đồ uống
                          <select
                            name="includesDrinks"
                            defaultValue={
                              pack?.includesDrinks === null
                                ? ""
                                : String(pack?.includesDrinks)
                            }
                          >
                            <option value="">Chưa xác nhận</option>
                            <option value="true">
                              Bao gồm theo danh sách món
                            </option>
                            <option value="false">Không bao gồm</option>
                          </select>
                        </label>
                        <label>
                          Nước lẩu
                          <select
                            name="includesBroths"
                            defaultValue={
                              pack?.includesBroths === null
                                ? ""
                                : String(pack?.includesBroths)
                            }
                          >
                            <option value="">Chưa xác nhận</option>
                            <option value="true">
                              Bao gồm theo danh sách dưới
                            </option>
                            <option value="false">Không bao gồm</option>
                          </select>
                        </label>
                      </>
                    )}
                  </div>
                  {(tab === "items" || tab === "broths") && (
                    <>
                      <label>
                        Mô tả
                        <textarea
                          name="description"
                          defaultValue={food?.description || ""}
                          maxLength={3000}
                        />
                      </label>
                      <div className={styles.actions}>
                        <label>
                          <input
                            name="isVegetarian"
                            type="checkbox"
                            defaultChecked={food?.isVegetarian || false}
                          />
                          Món chay
                        </label>
                        {tab === "items" && (
                          <label>
                            <input
                              name="containsSeafood"
                              type="checkbox"
                              defaultChecked={food?.containsSeafood || false}
                            />
                            Có hải sản
                          </label>
                        )}
                      </div>
                      <p className={styles.muted}>
                        Tôm hùm/cua phải chọn gói tối thiểu 559K. Quyền lợi thực
                        tế được chọn riêng ở tab Gói buffet.
                      </p>
                    </>
                  )}
                  {tab === "packages" && (
                    <>
                      <h3>Món trong gói</h3>
                      <p>
                        Gói giá cao cần nhiều loại món hơn các gói thấp đang
                        công bố. Chưa hoàn thiện quyền lợi thì giữ gói ngừng
                        bán.
                      </p>
                      <div className={styles.checks}>
                        {data.items.map((item) => (
                          <label key={item.id}>
                            <input
                              name="itemIds"
                              value={item.id}
                              type="checkbox"
                              defaultChecked={pack?.items.some(
                                (x) => x.itemId === item.id,
                              )}
                              disabled={
                                (item.minimumBuffetPrice || 409000) >
                                (pack?.price || 0)
                              }
                            />
                            {item.name}
                            {!item.isAvailable ? " (tạm hết)" : ""} · từ{" "}
                            {money(item.minimumBuffetPrice || 409000)}
                          </label>
                        ))}
                      </div>
                      <h3>Nước lẩu trong gói</h3>
                      <div className={styles.checks}>
                        {data.broths.map((item) => (
                          <label key={item.id}>
                            <input
                              name="brothIds"
                              value={item.id}
                              type="checkbox"
                              defaultChecked={pack?.broths.some(
                                (x) => x.brothId === item.id,
                              )}
                            />
                            {item.name}
                          </label>
                        ))}
                      </div>
                    </>
                  )}
                  <label style={{ marginTop: 18 }}>
                    <input
                      name="isAvailable"
                      type="checkbox"
                      defaultChecked={
                        editing?.isAvailable ?? tab !== "packages"
                      }
                    />
                    {tab === "packages"
                      ? "Công bố / mở bán gói"
                      : "Đang phục vụ"}
                  </label>
                  <div className={styles.actions}>
                    <button type="submit">Lưu vào database</button>
                    <button type="button" onClick={() => setEditorOpen(false)}>
                      Hủy
                    </button>
                  </div>
                </fieldset>
              </form>
              {(tab === "items" || tab === "broths") && (
                <form
                  style={{ marginTop: 20 }}
                  onSubmit={(event) => {
                    event.preventDefault();
                    const form = event.currentTarget;
                    const f = new FormData(form);
                    const file = f.get("file");
                    if (
                      !(file instanceof File) ||
                      file.size > 5 * 1024 * 1024
                    ) {
                      setError("Ảnh tối đa 5 MB.");
                      return;
                    }
                    void mutate("/management/restaurant/media", "POST", f).then(
                      (ok) => {
                        if (ok) form.reset();
                      },
                    );
                  }}
                >
                  <label>
                    Upload ảnh mới rồi chọn ở trường Ảnh
                    <input
                      name="file"
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      required
                      disabled={pending}
                    />
                  </label>
                  <button disabled={pending}>Upload ảnh</button>
                </form>
              )}
            </section>
          )}
          {(tab === "items" || tab === "broths") && (
            <>
              <div className={styles.filters} style={{ marginTop: 20 }}>
                <label>
                  Tìm món
                  <input
                    type="search"
                    value={q}
                    onChange={(e) => setQ(e.target.value)}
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
              </div>
              <div className={styles.grid}>
                {foods.map((item) => (
                  <article className={styles.card} key={item.id}>
                    <FoodCard item={item} />
                    <p>
                      {item.isAvailable
                        ? "Đang phục vụ"
                        : "Ngừng bán / tạm hết"}
                    </p>
                    <div className={styles.actions}>
                      <button
                        disabled={pending}
                        onClick={() =>
                          void mutate(
                            `/management/menu/${tab}/${item.id}/availability`,
                            "PATCH",
                            { isAvailable: !item.isAvailable },
                          )
                        }
                      >
                        {item.isAvailable ? "Báo hết" : "Báo còn"}
                      </button>
                      {canEdit && (
                        <>
                          <button disabled={pending} onClick={() => edit(item)}>
                            Sửa
                          </button>
                          <button
                            disabled={pending}
                            onClick={() => {
                              void mutate(
                                `/management/menu/${tab}/${item.id}`,
                                "DELETE",
                              );
                            }}
                          >
                            Xóa
                          </button>
                        </>
                      )}
                    </div>
                  </article>
                ))}
              </div>
              {!foods.length && <p>Không có món phù hợp.</p>}
            </>
          )}
          {tab === "pots" && (
            <div className={styles.grid} style={{ marginTop: 20 }}>
              {data.pots.map((item) => (
                <article className={styles.card} key={item.id}>
                  <h2>{item.name}</h2>
                  <p>
                    {item.compartmentCount} ngăn · Phụ phí{" "}
                    {money(item.surcharge)}
                  </p>
                  <p>{item.isAvailable ? "Đang phục vụ" : "Ngừng phục vụ"}</p>
                  {canEdit && (
                    <div className={styles.actions}>
                      <button disabled={pending} onClick={() => edit(item)}>
                        Sửa / ngừng phục vụ
                      </button>
                      <button
                        disabled={pending}
                        onClick={() => {
                          void mutate(
                            "/management/menu/pots/" + item.id,
                            "DELETE",
                          );
                        }}
                      >
                        Xóa
                      </button>
                    </div>
                  )}
                </article>
              ))}
            </div>
          )}
          {tab === "packages" && (
            <>
              <p>
                Ba gói 409K/509K/559K cố định. Chưa có combo riêng. Không tự xác
                nhận đồ uống/nước lẩu khi chính sách chưa chốt.
              </p>
              <div className={styles.grid}>
                {data.packages.map((item) => (
                  <article className={styles.card} key={item.id}>
                    <h2>{item.name}</h2>
                    <strong className={styles.price}>
                      {money(item.price)}
                    </strong>
                    <p>
                      Trẻ em:{" "}
                      {money((item.price * item.childPricePercent) / 100)}
                    </p>
                    <p>
                      {item.items.length} loại món · {item.broths.length} nước
                      lẩu
                    </p>
                    <p>
                      {item.isAvailable
                        ? "Đang công bố"
                        : "Chưa công bố / ngừng bán"}
                    </p>
                    {canEdit && (
                      <button disabled={pending} onClick={() => edit(item)}>
                        Sửa quyền lợi / công bố
                      </button>
                    )}
                  </article>
                ))}
              </div>
              {!data.packages.length && (
                <p>Chưa có ba gói nền. Chạy seed để khởi tạo.</p>
              )}
            </>
          )}
        </>
      )}
    </div>
  );
}
