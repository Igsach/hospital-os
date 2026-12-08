import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "HospitalOS — Enterprise HMS, EMR, CRM & Healthcare ERP",
  description:
    "Multi-tenant enterprise Hospital Management System, Electronic Medical Records, Billing, Pharmacy FEFO, Lab LIS & Healthcare ERP for Indian hospitals.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full bg-[#F8FAFC] text-[#0F172A] font-sans">{children}</body>
    </html>
  );
}
