import type { Metadata } from "next";
import { DashboardClient } from "./dashboard-client";

export const metadata: Metadata = {
  title: "Quản lý nhà hàng | HotpotHub",
  description:
    "Dashboard quản lý bàn, đặt bàn, gọi món, hóa đơn và thực đơn HotpotHub.",
};

export default function DashboardPage() {
  return <DashboardClient />;
}
