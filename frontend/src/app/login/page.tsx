import type { Metadata } from "next";
import { AuthShell } from "../components/auth-shell";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Đăng nhập | HotpotHub", description: "Đăng nhập tài khoản HotpotHub để đặt bàn và quản lý lịch hẹn." };

export default function LoginPage() {
  return <AuthShell mode="login"><LoginForm /></AuthShell>;
}
