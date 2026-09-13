import type { Metadata } from "next";
import { AuthShell } from "../components/auth-shell";
import { RegisterForm } from "./register-form";

export const metadata: Metadata = { title: "Đăng ký | HotpotHub", description: "Tạo tài khoản HotpotHub để đặt bàn và cá nhân hóa bữa lẩu." };

export default function RegisterPage() {
  return <AuthShell mode="register"><RegisterForm /></AuthShell>;
}
