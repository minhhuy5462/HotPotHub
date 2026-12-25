"use client";

import type { FormEvent } from "react";
import { useCallback, useEffect, useState } from "react";
import {
  API_URL,
  clearAuthSession,
  getAccessToken,
} from "../lib/auth-client";
import styles from "./dashboard.module.css";

const roles = {
  STAFF: "Nhân viên — Quản lý đặt bàn, phục vụ, thu tiền và đóng bàn.",
  OWNER: "Chủ nhà hàng — Quản lý vận hành, giá món và xem doanh thu.",
  ADMIN: "Quản trị viên — Có quyền của chủ nhà hàng và tạo tài khoản nội bộ.",
};
type InternalRole = keyof typeof roles;

type AdminUser = {
  id: string;
  fullName: string;
  email: string;
  phone?: string | null;
  role: InternalRole;
  status: "ACTIVE" | "INACTIVE" | "BLOCKED";
  createdAt: string;
};

type ApiError = {
  message?: string | string[];
};

function getMessage(result: ApiError, fallback: string) {
  return Array.isArray(result.message)
    ? result.message[0]
    : result.message || fallback;
}

export function AdminManagement() {
  const [role, setRole] = useState<InternalRole>("STAFF");
  const [admins, setAdmins] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadAdmins = useCallback(async () => {
    const token = getAccessToken();
    if (!token) return;
    try {
      const response = await fetch(`${API_URL}/auth/admins`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const result = (await response.json()) as AdminUser[] | ApiError;
      if (response.status === 401) {
        clearAuthSession();
        window.location.replace("/login?next=/dashboard");
        return;
      }
      if (!response.ok || !Array.isArray(result)) {
        throw new Error(
          getMessage(
            result as ApiError,
            "Không thể tải danh sách quản trị viên.",
          ),
        );
      }
      setAdmins(result);
    } catch (loadError) {
      setError(
        loadError instanceof Error
          ? loadError.message
          : "Không thể kết nối máy chủ.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const token = getAccessToken();
    if (!token) return;
    let cancelled = false;

    void fetch(`${API_URL}/auth/admins`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then(async (response) => {
        const result = (await response.json()) as AdminUser[] | ApiError;
        if (response.status === 401) {
          clearAuthSession();
          window.location.replace("/login?next=/dashboard");
          return;
        }
        if (!response.ok || !Array.isArray(result)) {
          throw new Error(
            getMessage(
              result as ApiError,
              "Không thể tải danh sách quản trị viên.",
            ),
          );
        }
        if (!cancelled) setAdmins(result);
      })
      .catch((loadError: unknown) => {
        if (!cancelled) {
          setError(
            loadError instanceof Error
              ? loadError.message
              : "Không thể kết nối máy chủ.",
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  async function handleCreateAdmin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const password = String(data.get("password") ?? "");
    const confirmPassword = String(data.get("confirmPassword") ?? "");
    setError("");
    setSuccess("");

    if (password !== confirmPassword) {
      setError("Mật khẩu xác nhận không khớp.");
      return;
    }

    const token = getAccessToken();
    if (!token) {
      window.location.replace("/login?next=/dashboard");
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch(`${API_URL}/auth/admins`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          role,
          fullName: String(data.get("fullName") ?? "").trim(),
          email: String(data.get("email") ?? "").trim().toLowerCase(),
          phone: String(data.get("phone") ?? "").trim() || undefined,
          password,
        }),
      });
      const result = (await response.json()) as
        | { user?: AdminUser }
        | ApiError;
      if (response.status === 401) {
        clearAuthSession();
        window.location.replace("/login?next=/dashboard");
        return;
      }
      if (!response.ok || !("user" in result) || !result.user) {
        throw new Error(
          getMessage(result as ApiError, "Không thể tạo tài khoản."),
        );
      }
      setAdmins((current) => [result.user!, ...current]);
      setSuccess(`Đã tạo tài khoản ${result.user.role} cho ${result.user.email}.`);
      form.reset();
      setRole("STAFF");
    } catch (createError) {
      setError(
        createError instanceof Error
          ? createError.message
          : "Không thể kết nối máy chủ.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className={styles.adminGrid}>
      <section className={styles.surface}>
        <div className={styles.surfaceHeader}>
          <div>
            <span className={styles.sectionKicker}>Chỉ dành cho ADMIN</span>
            <h2>Tạo tài khoản nội bộ</h2>
          </div>
        </div>
        <form className={styles.adminForm} onSubmit={handleCreateAdmin}>
          <fieldset className={styles.rolePicker} disabled={submitting}>
            <legend>Phân quyền</legend>
            <div>
              {(Object.keys(roles) as InternalRole[]).map((value) => (
                <label key={value}>
                  <input
                    type="radio"
                    name="role"
                    value={value}
                    checked={role === value}
                    onChange={() => setRole(value)}
                  />
                  {value}
                </label>
              ))}
            </div>
            <p className={styles.adminIntro} aria-live="polite">{roles[role]}</p>
          </fieldset>
          <label>
            <span>Họ và tên</span>
            <input
              autoComplete="name"
              minLength={2}
              name="fullName"
              placeholder="Nguyễn Minh Anh"
              required
            />
          </label>
          <label>
            <span>Email</span>
            <input
              autoComplete="email"
              name="email"
              placeholder="admin.moi@hotpothub.vn"
              required
              type="email"
            />
          </label>
          <label>
            <span>Số điện thoại</span>
            <input
              autoComplete="tel"
              name="phone"
              pattern="(0|\+84)\d{9}"
              placeholder="0901234567"
              type="tel"
            />
          </label>
          <label>
            <span>Mật khẩu</span>
            <input
              autoComplete="new-password"
              maxLength={72}
              minLength={8}
              name="password"
              pattern="(?=.*[a-z])(?=.*[A-Z])(?=.*\d).+"
              placeholder="Ít nhất 8 ký tự"
              required
              type="password"
            />
          </label>
          <label>
            <span>Xác nhận mật khẩu</span>
            <input
              autoComplete="new-password"
              maxLength={72}
              minLength={8}
              name="confirmPassword"
              required
              type="password"
            />
          </label>
          <p className={styles.passwordHint}>
            Mật khẩu phải có chữ hoa, chữ thường và chữ số.
          </p>
          <div className={styles.adminFormStatus} aria-live="polite">
            {error ? <p data-type="error">{error}</p> : null}
            {success ? <p data-type="success">{success}</p> : null}
          </div>
          <button
            className={styles.primaryAction}
            disabled={submitting}
            type="submit"
          >
            {submitting ? "Đang tạo…" : `Tạo tài khoản ${role}`}
          </button>
        </form>
      </section>

      <section className={styles.surface}>
        <div className={styles.surfaceHeader}>
          <div>
            <span className={styles.sectionKicker}>Tài khoản hệ thống</span>
            <h2>Danh sách tài khoản nội bộ</h2>
          </div>
          <button
            className={styles.textButton}
            disabled={loading}
            onClick={() => {
              setLoading(true);
              setError("");
              void loadAdmins();
            }}
            type="button"
          >
            Làm mới
          </button>
        </div>

        {loading ? (
          <p className={styles.adminEmpty}>Đang tải danh sách…</p>
        ) : admins.length ? (
          <div className={styles.adminList}>
            {admins.map((admin) => (
              <article key={admin.id}>
                <span aria-hidden="true">
                  {admin.fullName
                    .split(" ")
                    .slice(-2)
                    .map((part) => part[0])
                    .join("")
                    .toUpperCase()}
                </span>
                <div>
                  <strong>{admin.fullName} · {admin.role}</strong>
                  <small>{admin.email}</small>
                  <small>{admin.phone || "Chưa có số điện thoại"}</small>
                </div>
                <b data-status={admin.status}>
                  {admin.status === "ACTIVE"
                    ? "Đang hoạt động"
                    : admin.status === "BLOCKED"
                      ? "Đã khóa"
                      : "Tạm ngưng"}
                </b>
              </article>
            ))}
          </div>
        ) : (
          <p className={styles.adminEmpty}>Chưa có tài khoản nội bộ.</p>
        )}
      </section>
    </div>
  );
}
