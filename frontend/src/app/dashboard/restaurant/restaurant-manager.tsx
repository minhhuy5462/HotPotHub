"use client";
import Link from "next/link";
import Image from "next/image";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { needsEmailVerification, apiMessage, authFetch, checkSession } from "../../lib/auth-client";
import {
  type Restaurant,
  type Content,
  type Media,
  mediaUrl,
} from "../../lib/restaurant-client";
import styles from "../../restaurant.module.css";

const base = "/management/restaurant";
export function RestaurantManager() {
  const [data, setData] = useState<Restaurant | null>(null);
  const [media, setMedia] = useState<Media[]>([]);
  const [editing, setEditing] = useState<Content | null>(null);
  const [formKey, setFormKey] = useState(0);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [pending, setPending] = useState(false);
  const [authorized, setAuthorized] = useState(false);
  const load = useCallback(async () => {
    const user = await checkSession();
    if (!["OWNER", "ADMIN"].includes(user.role) || needsEmailVerification(user)) {
      setAuthorized(false);
      setData(null);
      throw new Error(
        "Cần tài khoản OWNER/ADMIN đủ điều kiện để quản lý nội dung.",
      );
    }
    const [r, m] = await Promise.all([
      authFetch(base),
      authFetch(base + "/media"),
    ]);
    if (!r.ok || !m.ok) {
      setAuthorized(false);
      throw new Error("Không thể tải thông tin quản lý.");
    }
    setData(await r.json());
    setMedia(await m.json());
    setAuthorized(true);
  }, []);
  useEffect(() => {
    void Promise.resolve()
      .then(load)
      .catch((err) =>
        setError(err instanceof Error ? err.message : "Không thể kết nối."),
      );
    const check = () => {
      void load().catch((err) =>
        setError(
          err instanceof Error ? err.message : "Không thể kiểm tra phiên.",
        ),
      );
    };
    window.addEventListener("focus", check);
    return () => window.removeEventListener("focus", check);
  }, [load]);
  async function mutate(
    path: string,
    method: string,
    body?: object | FormData,
  ) {
    setPending(true);
    setError("");
    setSuccess("");
    try {
      const isFile = body instanceof FormData;
      const response = await authFetch(base + path, {
        method,
        ...(body
          ? {
              body: isFile ? body : JSON.stringify(body),
              headers: isFile
                ? undefined
                : { "Content-Type": "application/json" },
            }
          : {}),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(apiMessage(result));
      await load();
      setSuccess(
        "Đã lưu thay đổi vào database. Homepage sẽ cập nhật khi tải lại.",
      );
      return true;
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Không thể kết nối máy chủ.",
      );
      return false;
    } finally {
      setPending(false);
    }
  }
  function saveInfo(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!data) return;
    const form = new FormData(event.currentTarget);
    const payload: Record<string, unknown> = {
      updatedAt: data.updatedAt,
      isDemo: form.get("isDemo") === "on",
    };
    for (const key of [
      "name",
      "description",
      "address",
      "phone",
      "email",
      "openTime",
      "closeTime",
      "policies",
    ])
      payload[key] = String(form.get(key) ?? "").trim();
    void mutate("", "PATCH", payload);
  }
  async function saveContent(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const f = new FormData(event.currentTarget);
    const payload = {
      kind: f.get("kind"),
      title: String(f.get("title")).trim(),
      body: String(f.get("body")).trim(),
      badge: String(f.get("badge")).trim(),
      imageId: f.get("imageId") || null,
      position: Number(f.get("position")),
      isPublished: f.get("isPublished") === "on",
    };
    if (
      await mutate(
        "/content" + (editing ? "/" + editing.id : ""),
        editing ? "PATCH" : "POST",
        payload,
      )
    ) {
      setEditing(null);
      setFormKey((key) => key + 1);
    }
  }
  async function saveClosure(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const f = new FormData(form);
    if (
      await mutate("/closures", "POST", {
        startsAt: new Date(String(f.get("startsAt")) + "+07:00").toISOString(),
        endsAt: new Date(String(f.get("endsAt")) + "+07:00").toISOString(),
        reason: String(f.get("reason")).trim(),
      })
    )
      form.reset();
  }
  async function upload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const f = new FormData(form);
    const file = f.get("file");
    if (!(file instanceof File) || !file.size || file.size > 5 * 1024 * 1024) {
      setError("Chọn ảnh dung lượng tối đa 5 MB.");
      return;
    }
    if (await mutate("/media", "POST", f)) form.reset();
  }
  return (
    <main className={styles.manager}>
      <nav>
        <Link href="/dashboard">← Dashboard</Link>
        <Link href="/">Xem homepage</Link>
        <Link href="/account">Tài khoản</Link>
      </nav>
      <h1>Nhà hàng & nội dung homepage</h1>
      <p>
        Thông tin mẫu chưa phải thông tin chính thức. Chỉ bỏ nhãn mẫu khi đã xác
        nhận đầy đủ địa chỉ và liên hệ.
      </p>
      <div aria-live="polite">
        {error && <p className={styles.error}>{error}</p>}
        {success && <p className={styles.success}>{success}</p>}
      </div>
      <button
        disabled={pending}
        onClick={() => {
          setError("");
          void load().catch((err) =>
            setError(err instanceof Error ? err.message : "Lỗi tải dữ liệu."),
          );
        }}
      >
        Tải lại dữ liệu
      </button>
      {!data || !authorized ? (
        <p>
          {error ? "Không thể mở dữ liệu quản lý." : "Đang kiểm tra quyền…"}
        </p>
      ) : (
        <fieldset disabled={pending} style={{ border: 0, padding: 0 }}>
          <section>
            <h2>Thông tin & chính sách</h2>
            <form key={data.updatedAt} onSubmit={saveInfo}>
              <div className={styles.fields}>
                <label>
                  Tên nhà hàng
                  <input
                    name="name"
                    defaultValue={data.name}
                    required
                    minLength={2}
                    maxLength={120}
                  />
                </label>
                <label>
                  Địa chỉ
                  <input
                    name="address"
                    defaultValue={data.address}
                    required
                    minLength={5}
                    maxLength={500}
                  />
                </label>
                <label>
                  Điện thoại
                  <input
                    name="phone"
                    defaultValue={data.phone}
                    required
                    maxLength={30}
                  />
                </label>
                <label>
                  Email
                  <input
                    name="email"
                    type="email"
                    defaultValue={data.email}
                    required
                    maxLength={255}
                  />
                </label>
                <label>
                  Giờ mở cửa (Việt Nam)
                  <input
                    name="openTime"
                    type="time"
                    defaultValue={data.openTime}
                    required
                  />
                </label>
                <label>
                  Giờ đóng cửa (Việt Nam)
                  <input
                    name="closeTime"
                    type="time"
                    defaultValue={data.closeTime}
                    required
                  />
                </label>
              </div>
              <label>
                Giới thiệu
                <textarea
                  name="description"
                  defaultValue={data.description}
                  maxLength={4000}
                />
              </label>
              <label>
                Chính sách hiển thị
                <textarea
                  name="policies"
                  defaultValue={data.policies}
                  maxLength={10000}
                />
              </label>
              <p>
                Chính sách ở đây là nội dung công khai, không tự thay đổi công
                thức tính tiền hay cấu hình booking.
              </p>
              <label>
                <input
                  name="isDemo"
                  type="checkbox"
                  defaultChecked={data.isDemo}
                />
                Đây là dữ liệu mẫu, chưa xác nhận thông tin nhà hàng
              </label>
              <button type="submit">Lưu thông tin</button>
            </form>
          </section>
          <section>
            <h2>Ngày nghỉ / đóng cửa đặc biệt</h2>
            <form onSubmit={saveClosure}>
              <div className={styles.fields}>
                <label>
                  Từ (giờ Việt Nam)
                  <input name="startsAt" type="datetime-local" required />
                </label>
                <label>
                  Đến (giờ Việt Nam)
                  <input name="endsAt" type="datetime-local" required />
                </label>
              </div>
              <label>
                Lý do (tùy chọn)
                <input name="reason" maxLength={500} />
              </label>
              <button>Thêm lịch nghỉ</button>
            </form>
            <ul>
              {data.closures.map((item) => (
                <li key={item.id}>
                  {new Date(item.startsAt).toLocaleString("vi-VN", {
                    timeZone: "Asia/Ho_Chi_Minh",
                  })}{" "}
                  →{" "}
                  {new Date(item.endsAt).toLocaleString("vi-VN", {
                    timeZone: "Asia/Ho_Chi_Minh",
                  })}
                  : {item.reason}{" "}
                  <button
                    onClick={() => {
                      void mutate("/closures/" + item.id, "DELETE");
                    }}
                  >
                    Xóa
                  </button>
                </li>
              ))}
            </ul>
          </section>
          <section>
            <h2>Thư viện ảnh</h2>
            <p>
              JPEG, PNG, WebP tĩnh; tối đa 5 MB / 25 triệu pixel. Lưu tại
              backend/uploads khi phát triển. Không tải giấy tờ hoặc ảnh riêng
              tư.
            </p>
            <form onSubmit={upload}>
              <label>
                Chọn ảnh
                <input
                  name="file"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  required
                />
              </label>
              <button>Tải ảnh lên</button>
            </form>
            <div className={styles.cards}>
              {media.map((item) => (
                <article key={item.id}>
                  <Image
                    unoptimized
                    src={mediaUrl(item.id)}
                    alt={item.altText || "Ảnh nhà hàng"}
                    width={300}
                    height={180}
                  />
                  <small>
                    {Math.round((item.byteSize || 0) / 1024)} KB ·{" "}
                    {item.id.slice(0, 8)}
                  </small>
                  <form
                    onSubmit={(event) => {
                      event.preventDefault();
                      void mutate("/media/" + item.id, "PATCH", {
                        altText: String(
                          new FormData(event.currentTarget).get("altText"),
                        ).trim(),
                      });
                    }}
                  >
                    <label>
                      Mô tả ảnh
                      <input
                        name="altText"
                        defaultValue={item.altText || ""}
                        minLength={2}
                        maxLength={200}
                        required
                      />
                    </label>
                    <button>Lưu mô tả</button>
                  </form>
                  <div className={styles.actions}>
                    <button
                      onClick={() => {
                        void mutate("/media/" + item.id, "DELETE");
                      }}
                    >
                      Xóa ảnh
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </section>
          <section id="content-editor">
            <h2>{editing ? "Sửa nội dung" : "Thêm banner / ưu đãi"}</h2>
            <form key={(editing?.id || "new") + formKey} onSubmit={saveContent}>
              <div className={styles.fields}>
                <label>
                  Loại
                  <select name="kind" defaultValue={editing?.kind || "BANNER"}>
                    <option value="BANNER">Banner đầu trang</option>
                    <option value="OFFER">Ưu đãi</option>
                  </select>
                </label>
                <label>
                  Thứ tự
                  <input
                    name="position"
                    type="number"
                    min={0}
                    max={9999}
                    defaultValue={editing?.position || 0}
                    required
                  />
                </label>
              </div>
              <label>
                Tiêu đề
                <input
                  name="title"
                  defaultValue={editing?.title || ""}
                  minLength={2}
                  maxLength={200}
                  required
                />
              </label>
              <label>
                Nhãn ngắn
                <input
                  name="badge"
                  defaultValue={editing?.badge || ""}
                  maxLength={100}
                />
              </label>
              <label>
                Nội dung / điều kiện áp dụng
                <textarea
                  name="body"
                  defaultValue={editing?.body || ""}
                  maxLength={4000}
                />
              </label>
              <label>
                Ảnh
                <select name="imageId" defaultValue={editing?.imageId || ""}>
                  <option value="">Không có ảnh</option>
                  {media.map((item) => (
                    <option value={item.id} key={item.id}>
                      {item.id.slice(0, 8)} · {item.altText}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                <input
                  name="isPublished"
                  type="checkbox"
                  defaultChecked={editing?.isPublished || false}
                />
                Công bố trên homepage
              </label>
              <p>
                Ưu đãi chỉ là nội dung giới thiệu, không tự áp dụng giảm giá hóa
                đơn.
              </p>
              <div className={styles.actions}>
                <button>Lưu nội dung</button>
                {editing && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditing(null);
                      setFormKey((key) => key + 1);
                    }}
                  >
                    Hủy sửa
                  </button>
                )}
              </div>
            </form>
          </section>
          <section>
            <h2>Nội dung đã lưu</h2>
            {!data.content.length && (
              <p>
                Chưa có banner hoặc ưu đãi. Nội dung mới mặc định là bản nháp.
              </p>
            )}
            <div className={styles.cards}>
              {data.content.map((item) => (
                <article key={item.id}>
                  {item.imageId && (
                    <Image
                      unoptimized
                      src={mediaUrl(item.imageId)}
                      alt={item.title}
                      width={600}
                      height={300}
                    />
                  )}
                  <small>
                    {item.kind} · {item.isPublished ? "Đã công bố" : "Bản nháp"}{" "}
                    · Thứ tự {item.position}
                  </small>
                  <h3>{item.title}</h3>
                  <p className={styles.pre}>{item.body}</p>
                  <div className={styles.actions}>
                    <button
                      onClick={() => {
                        setEditing(item);
                        document
                          .getElementById("content-editor")
                          ?.scrollIntoView({ behavior: "smooth" });
                      }}
                    >
                      Sửa
                    </button>
                    <button
                      onClick={() => {
                        void mutate("/content/" + item.id, "DELETE");
                      }}
                    >
                      Xóa
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </section>
        </fieldset>
      )}
    </main>
  );
}
