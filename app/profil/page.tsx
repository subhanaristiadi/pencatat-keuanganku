import type { Metadata } from "next";
import ProfileClient from "./profile-client";

export const metadata: Metadata = {
  title: "Profil | Pencatat Keuanganku",
  description:
    "Kelola username, limit pengeluaran bulanan, dan permintaan hapus akun.",
};

export default function ProfilePage() {
  return <ProfileClient />;
}
