"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Hospital, Lock, Mail, ShieldCheck } from "lucide-react";
import { Button, Card, Input } from "@/components/ui/primitives";

const DEMO_ACCOUNTS = [
  { role: "Super Admin", email: "admin@hospitalos.in", pass: "Admin@123", desc: "Full access across all 27 modules" },
  { role: "Doctor (Cardiology)", email: "dr.sharma@hospitalos.in", pass: "Doctor@123", desc: "OPD, IPD, EMR, Rx, Lab orders" },
  { role: "Nursing Officer", email: "nurse.priya@hospitalos.in", pass: "Nurse@123", desc: "Vitals, Bed allocation, ICU, Nursing" },
  { role: "Front Desk", email: "desk@hospitalos.in", pass: "Desk@123", desc: "Registration, Appointments, Billing" },
  { role: "Pharmacist", email: "pharma@hospitalos.in", pass: "Pharma@123", desc: "FEFO dispensing & medicine stock" },
  { role: "Lab Technician", email: "lab@hospitalos.in", pass: "Lab@123", desc: "Sample tracking & test results" },
  { role: "Billing & TPA", email: "billing@hospitalos.in", pass: "Billing@123", desc: "Invoices, Payments, Insurance" },
];

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("admin@hospitalos.in");
  const [password, setPassword] = useState("Admin@123");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/v1/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setError(json.error || "Sign in failed");
        return;
      }
      router.push("/dashboard");
      router.refresh();
    } catch {
      setError("Network error while signing in");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col justify-center px-4 py-10">
      <div className="mx-auto w-full max-w-4xl grid gap-6 md:grid-cols-5">
        {/* Left Login Card */}
        <Card className="p-6 md:col-span-3">
          <div className="flex items-center gap-3 mb-6">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#2563EB] text-white">
              <Hospital className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold tracking-tight text-[#0F172A]">HospitalOS Enterprise</h1>
              <p className="text-xs text-[#64748B]">HMS · EMR/EHR · Healthcare CRM · Hospital ERP</p>
            </div>
          </div>

          <h2 className="text-base font-semibold text-[#0F172A]">Sign in to clinical workspace</h2>
          <p className="mt-1 text-xs text-[#64748B]">
            Server-side RBAC, encrypted sessions, and immutable clinical audit logging.
          </p>

          {error && (
            <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-[#DC2626]">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#0F172A]">Staff Email</label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
                <Input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="pl-9"
                  placeholder="name@hospitalos.in"
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#0F172A]">Password</label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
                <Input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="pl-9"
                  placeholder="Enter password"
                />
              </div>
            </div>

            <Button type="submit" disabled={loading} className="w-full h-10">
              {loading ? "Authenticating..." : "Sign In to HospitalOS"}
            </Button>
          </form>

          <div className="mt-6 flex items-center gap-2 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-[11px] text-[#64748B]">
            <ShieldCheck className="h-4 w-4 shrink-0 text-[#16A34A]" />
            <span>
              Synthetic development dataset only. All sessions are audited and protected with scrypt password hashing & signed cookies.
            </span>
          </div>
        </Card>

        {/* Right Synthetic RBAC Quick-Fill Panel */}
        <Card className="p-5 md:col-span-2 bg-white">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
            Synthetic RBAC Accounts
          </h3>
          <p className="mt-1 text-[11px] text-[#64748B]">
            Click any role below to populate credentials and test role-based permissions.
          </p>
          <div className="mt-3 space-y-2">
            {DEMO_ACCOUNTS.map((acc) => (
              <button
                key={acc.email}
                type="button"
                onClick={() => {
                  setEmail(acc.email);
                  setPassword(acc.pass);
                  setError(null);
                }}
                className="w-full rounded-lg border border-[#E2E8F0] p-2.5 text-left transition-colors hover:border-[#2563EB] hover:bg-blue-50/40 cursor-pointer"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#0F172A]">{acc.role}</span>
                  <span className="font-mono text-[10px] text-[#2563EB]">{acc.pass}</span>
                </div>
                <p className="mt-0.5 text-[11px] text-[#64748B]">{acc.desc}</p>
              </button>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
