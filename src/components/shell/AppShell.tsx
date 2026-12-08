"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import Link from "next/link";
import {
  Bell,
  Building2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  HelpCircle,
  Hospital,
  LogOut,
  Menu,
  Plus,
  Search,
  Shield,
  User,
  X,
} from "lucide-react";
import { ALL_NAV_ITEMS, NAV_GROUPS } from "@/lib/navigation";
import { cn, formatDateTime, formatINR } from "@/lib/utils";
import { Badge, Button, Modal } from "@/components/ui/primitives";

export interface SessionUser {
  userId: string;
  hospitalId: string;
  hospitalName: string;
  branchId: string | null;
  fullName: string;
  email: string;
  roleCode: string;
  roleName: string;
  permissions: string[];
}

export interface BranchItem {
  id: string;
  name: string;
  code: string;
  city: string;
  is_primary: boolean;
}

interface ShellContextValue {
  user: SessionUser | null;
  branches: BranchItem[];
  selectedBranchId: string;
  setSelectedBranchId: (id: string) => void;
  refreshAuth: () => Promise<void>;
  hasPermission: (module: string, action?: string) => boolean;
}

const ShellContext = createContext<ShellContextValue>({
  user: null,
  branches: [],
  selectedBranchId: "",
  setSelectedBranchId: () => {},
  refreshAuth: async () => {},
  hasPermission: () => false,
});

export function useShell() {
  return useContext(ShellContext);
}

interface SearchResults {
  patients: Array<{ id: string; uhid: string; full_name: string; mobile: string; gender: string; age_years: number }>;
  appointments: Array<{ id: string; appointment_no: string; appointment_date: string; slot_time: string; status: string; patient_name: string }>;
  invoices: Array<{ id: string; invoice_no: string; total_amount: string; status: string; patient_name: string }>;
  doctors: Array<{ id: string; full_name: string; specialization: string; department_name: string }>;
  admissions: Array<{ id: string; admission_no: string; status: string; patient_name: string; ward_name: string }>;
  labOrders: Array<{ id: string; order_no: string; status: string; patient_name: string }>;
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<SessionUser | null>(null);
  const [branches, setBranches] = useState<BranchItem[]>([]);
  const [selectedBranchId, setSelectedBranchId] = useState("");
  const [notifications, setNotifications] = useState<Array<{ id: string; title: string; message: string; severity: string; link_url: string; created_at: string }>>([]);
  const [loadingAuth, setLoadingAuth] = useState(true);

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({
    command: true,
    clinical: true,
    diagnostics: true,
    revenue: true,
    enterprise: true,
  });

  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<SearchResults | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);

  const [quickCreateOpen, setQuickCreateOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);

  const loadAuth = async () => {
    try {
      const res = await fetch("/api/v1/auth/me", { cache: "no-store" });
      if (res.status === 401) {
        router.push("/login");
        return;
      }
      const json = await res.json();
      if (json.ok) {
        setUser(json.data.user);
        setBranches(json.data.branches || []);
        setNotifications(json.data.notifications || []);
        if (!selectedBranchId && json.data.branches?.[0]) {
          setSelectedBranchId(json.data.branches[0].id);
        }
      }
    } finally {
      setLoadingAuth(false);
    }
  };

  useEffect(() => {
    loadAuth();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (searchQuery.trim().length < 2) {
      setSearchResults(null);
      return;
    }
    const t = setTimeout(async () => {
      const res = await fetch(`/api/v1/search?q=${encodeURIComponent(searchQuery.trim())}`);
      if (res.ok) {
        const json = await res.json();
        setSearchResults(json.data);
        setSearchOpen(true);
      }
    }, 220);
    return () => clearTimeout(t);
  }, [searchQuery]);

  const hasPermission = (mod: string, action = "view") => {
    if (!user) return false;
    if (user.roleCode === "SUPER_ADMIN") return true;
    return user.permissions.includes(`${mod}.${action}`);
  };

  const handleLogout = async () => {
    await fetch("/api/v1/auth/logout", { method: "POST" });
    router.push("/login");
  };

  const currentNav = ALL_NAV_ITEMS.find((n) => pathname === n.href || pathname.startsWith(`${n.href}/`));

  if (loadingAuth) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC]">
        <div className="flex flex-col items-center gap-3">
          <div className="h-9 w-9 animate-spin rounded-full border-2 border-[#2563EB] border-t-transparent" />
          <p className="text-sm font-medium text-[#64748B]">Loading HospitalOS workspace...</p>
        </div>
      </div>
    );
  }

  return (
    <ShellContext.Provider
      value={{
        user,
        branches,
        selectedBranchId,
        setSelectedBranchId,
        refreshAuth: loadAuth,
        hasPermission,
      }}
    >
      <div className="flex min-h-screen bg-[#F8FAFC] text-[#0F172A]">
        {/* Mobile Backdrop */}
        {mobileOpen && (
          <div
            className="fixed inset-0 z-40 bg-slate-900/40 lg:hidden"
            onClick={() => setMobileOpen(false)}
          />
        )}

        {/* Sidebar */}
        <aside
          className={cn(
            "no-print fixed inset-y-0 left-0 z-50 flex flex-col border-r border-[#E2E8F0] bg-white transition-all duration-200 lg:sticky lg:top-0 lg:h-screen",
            collapsed ? "w-[72px]" : "w-[260px]",
            mobileOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
          )}
        >
          {/* Logo Header */}
          <div className="flex h-14 items-center justify-between border-b border-[#E2E8F0] px-3.5">
            <Link href="/dashboard" className="flex items-center gap-2.5 overflow-hidden">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#2563EB] text-white">
                <Hospital className="h-4.5 w-4.5" />
              </div>
              {!collapsed && (
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-sm font-bold tracking-tight text-[#0F172A]">HospitalOS</span>
                    <span className="rounded bg-blue-50 px-1.5 py-0.5 text-[10px] font-semibold text-[#2563EB]">
                      ERP
                    </span>
                  </div>
                  <p className="truncate text-[11px] text-[#64748B]">{user?.hospitalName || "Enterprise HMS"}</p>
                </div>
              )}
            </Link>
            <button
              type="button"
              onClick={() => setCollapsed((c) => !c)}
              className="hidden h-7 w-7 items-center justify-center rounded-md text-[#64748B] hover:bg-slate-100 hover:text-[#0F172A] lg:flex cursor-pointer"
              title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            >
              {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="rounded-md p-1 text-[#64748B] lg:hidden"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Expandable Navigation Groups */}
          <nav className="flex-1 overflow-y-auto px-2.5 py-3 space-y-3">
            {NAV_GROUPS.map((group) => {
              const visibleItems = group.items.filter((item) => hasPermission(item.module, "view"));
              if (visibleItems.length === 0) return null;
              const isOpen = openGroups[group.id] ?? true;

              return (
                <div key={group.id}>
                  {!collapsed && (
                    <button
                      type="button"
                      onClick={() => setOpenGroups((prev) => ({ ...prev, [group.id]: !isOpen }))}
                      className="mb-1 flex w-full items-center justify-between px-2 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#64748B] hover:text-[#0F172A] cursor-pointer"
                    >
                      <span>{group.label}</span>
                      <ChevronDown className={cn("h-3 w-3 transition-transform", !isOpen && "-rotate-90")} />
                    </button>
                  )}
                  {(isOpen || collapsed) && (
                    <ul className="space-y-0.5">
                      {visibleItems.map((item) => {
                        const Icon = item.icon;
                        const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
                        return (
                          <li key={item.id}>
                            <Link
                              href={item.href}
                              onClick={() => setMobileOpen(false)}
                              title={collapsed ? item.label : undefined}
                              className={cn(
                                "group flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] font-medium transition-colors",
                                active
                                  ? "bg-blue-50 text-[#2563EB]"
                                  : "text-[#64748B] hover:bg-slate-100 hover:text-[#0F172A]",
                                collapsed && "justify-center px-2"
                              )}
                            >
                              <Icon
                                className={cn(
                                  "h-4 w-4 shrink-0",
                                  active ? "text-[#2563EB]" : "text-[#64748B] group-hover:text-[#0F172A]"
                                )}
                              />
                              {!collapsed && <span className="truncate">{item.label}</span>}
                            </Link>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              );
            })}
          </nav>

          {/* Bottom User Profile */}
          <div className="border-t border-[#E2E8F0] p-2.5">
            <div
              className={cn(
                "flex items-center gap-2.5 rounded-lg bg-slate-50 p-2",
                collapsed && "justify-center"
              )}
            >
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#0F172A] text-xs font-semibold text-white">
                {user?.fullName?.slice(0, 2).toUpperCase() || "HO"}
              </div>
              {!collapsed && (
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-semibold text-[#0F172A]">{user?.fullName}</p>
                  <p className="truncate text-[11px] text-[#64748B]">{user?.roleName}</p>
                </div>
              )}
              {!collapsed && (
                <button
                  type="button"
                  onClick={handleLogout}
                  title="Sign out"
                  className="rounded-md p-1.5 text-[#64748B] hover:bg-slate-200 hover:text-[#DC2626] cursor-pointer"
                >
                  <LogOut className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>
        </aside>

        {/* Main Column */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* Top Navigation Bar */}
          <header className="no-print sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-[#E2E8F0] bg-white px-4 lg:px-6">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                className="rounded-lg border border-[#E2E8F0] p-1.5 text-[#64748B] lg:hidden"
              >
                <Menu className="h-4 w-4" />
              </button>

              {/* Breadcrumbs */}
              <div className="hidden sm:flex items-center gap-1.5 text-xs text-[#64748B]">
                <Link href="/dashboard" className="hover:text-[#0F172A] font-medium">
                  HospitalOS
                </Link>
                <span>/</span>
                <span className="font-semibold text-[#0F172A] truncate">
                  {currentNav?.label || "Workspace"}
                </span>
              </div>
            </div>

            {/* Universal Global Search */}
            <div className="relative flex-1 max-w-md">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
              <input
                type="text"
                value={searchQuery}
                onFocus={() => searchResults && setSearchOpen(true)}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search Patient, UHID, Mobile, Appt, Invoice, Lab..."
                className="h-9 w-full rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] pl-9 pr-8 text-xs text-[#0F172A] placeholder:text-[#64748B] focus:border-[#2563EB] focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/15"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery("");
                    setSearchResults(null);
                    setSearchOpen(false);
                  }}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}

              {/* Categorized Search Dropdown */}
              {searchOpen && searchResults && (
                <div className="absolute left-0 right-0 top-11 z-50 max-h-[420px] overflow-y-auto rounded-xl border border-[#E2E8F0] bg-white p-2 shadow-lg">
                  <div className="flex items-center justify-between px-2 py-1 text-[11px] font-semibold text-[#64748B]">
                    <span>Universal Search Results</span>
                    <button type="button" onClick={() => setSearchOpen(false)} className="hover:text-[#0F172A]">
                      Close
                    </button>
                  </div>

                  {searchResults.patients.length === 0 &&
                    searchResults.appointments.length === 0 &&
                    searchResults.invoices.length === 0 &&
                    searchResults.doctors.length === 0 &&
                    searchResults.admissions.length === 0 &&
                    searchResults.labOrders.length === 0 && (
                      <p className="px-3 py-4 text-center text-xs text-[#64748B]">
                        No matching clinical or billing records found.
                      </p>
                    )}

                  {searchResults.patients.length > 0 && (
                    <div className="mt-1">
                      <p className="px-2 py-1 text-[10px] font-semibold uppercase text-[#64748B]">Patients</p>
                      {searchResults.patients.map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => {
                            setSearchOpen(false);
                            router.push(`/patients/${p.id}`);
                          }}
                          className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs hover:bg-slate-50 cursor-pointer"
                        >
                          <span className="font-medium text-[#0F172A]">{p.full_name}</span>
                          <span className="text-[#64748B]">{p.uhid} · {p.mobile}</span>
                        </button>
                      ))}
                    </div>
                  )}

                  {searchResults.appointments.length > 0 && (
                    <div className="mt-1 border-t border-[#E2E8F0] pt-1">
                      <p className="px-2 py-1 text-[10px] font-semibold uppercase text-[#64748B]">Appointments</p>
                      {searchResults.appointments.map((a) => (
                        <button
                          key={a.id}
                          type="button"
                          onClick={() => {
                            setSearchOpen(false);
                            router.push("/appointments");
                          }}
                          className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs hover:bg-slate-50 cursor-pointer"
                        >
                          <span className="font-medium text-[#0F172A]">{a.appointment_no} · {a.patient_name}</span>
                          <Badge variant="primary">{a.status}</Badge>
                        </button>
                      ))}
                    </div>
                  )}

                  {searchResults.invoices.length > 0 && (
                    <div className="mt-1 border-t border-[#E2E8F0] pt-1">
                      <p className="px-2 py-1 text-[10px] font-semibold uppercase text-[#64748B]">Invoices</p>
                      {searchResults.invoices.map((inv) => (
                        <button
                          key={inv.id}
                          type="button"
                          onClick={() => {
                            setSearchOpen(false);
                            router.push("/billing");
                          }}
                          className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs hover:bg-slate-50 cursor-pointer"
                        >
                          <span className="font-medium text-[#0F172A]">{inv.invoice_no} · {inv.patient_name}</span>
                          <span className="font-mono text-[#0F172A]">{formatINR(inv.total_amount)}</span>
                        </button>
                      ))}
                    </div>
                  )}

                  {searchResults.doctors.length > 0 && (
                    <div className="mt-1 border-t border-[#E2E8F0] pt-1">
                      <p className="px-2 py-1 text-[10px] font-semibold uppercase text-[#64748B]">Doctors</p>
                      {searchResults.doctors.map((d) => (
                        <button
                          key={d.id}
                          type="button"
                          onClick={() => {
                            setSearchOpen(false);
                            router.push("/doctors");
                          }}
                          className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs hover:bg-slate-50 cursor-pointer"
                        >
                          <span className="font-medium text-[#0F172A]">{d.full_name}</span>
                          <span className="text-[#64748B]">{d.department_name}</span>
                        </button>
                      ))}
                    </div>
                  )}

                  {searchResults.admissions.length > 0 && (
                    <div className="mt-1 border-t border-[#E2E8F0] pt-1">
                      <p className="px-2 py-1 text-[10px] font-semibold uppercase text-[#64748B]">IPD Admissions</p>
                      {searchResults.admissions.map((ad) => (
                        <button
                          key={ad.id}
                          type="button"
                          onClick={() => {
                            setSearchOpen(false);
                            router.push("/ipd");
                          }}
                          className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs hover:bg-slate-50 cursor-pointer"
                        >
                          <span className="font-medium text-[#0F172A]">{ad.admission_no} · {ad.patient_name}</span>
                          <span className="text-[#64748B]">{ad.ward_name}</span>
                        </button>
                      ))}
                    </div>
                  )}

                  {searchResults.labOrders.length > 0 && (
                    <div className="mt-1 border-t border-[#E2E8F0] pt-1">
                      <p className="px-2 py-1 text-[10px] font-semibold uppercase text-[#64748B]">Lab Orders</p>
                      {searchResults.labOrders.map((lo) => (
                        <button
                          key={lo.id}
                          type="button"
                          onClick={() => {
                            setSearchOpen(false);
                            router.push("/laboratory");
                          }}
                          className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs hover:bg-slate-50 cursor-pointer"
                        >
                          <span className="font-medium text-[#0F172A]">{lo.order_no} · {lo.patient_name}</span>
                          <Badge variant="info">{lo.status}</Badge>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Right Controls */}
            <div className="flex items-center gap-2">
              {/* Branch Selector */}
              <div className="hidden md:flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 h-9">
                <Building2 className="h-3.5 w-3.5 text-[#64748B]" />
                <select
                  value={selectedBranchId}
                  onChange={(e) => setSelectedBranchId(e.target.value)}
                  className="bg-transparent text-xs font-medium text-[#0F172A] focus:outline-none cursor-pointer"
                  aria-label="Hospital branch selector"
                >
                  {branches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Quick Create */}
              <div className="relative">
                <Button size="sm" onClick={() => setQuickCreateOpen((v) => !v)}>
                  <Plus className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Quick Create</span>
                </Button>
                {quickCreateOpen && (
                  <div className="absolute right-0 top-11 z-50 w-52 rounded-xl border border-[#E2E8F0] bg-white p-1.5 shadow-lg">
                    {[
                      { label: "Register Patient", href: "/patients?new=1" },
                      { label: "Book Appointment", href: "/appointments?new=1" },
                      { label: "OPD Walk-in / Vitals", href: "/opd" },
                      { label: "Write Prescription (EMR)", href: "/emr" },
                      { label: "Create Invoice", href: "/billing?new=1" },
                      { label: "Admit IPD Patient", href: "/beds" },
                    ].map((act) => (
                      <button
                        key={act.label}
                        type="button"
                        onClick={() => {
                          setQuickCreateOpen(false);
                          router.push(act.href);
                        }}
                        className="flex w-full items-center rounded-lg px-3 py-2 text-left text-xs font-medium text-[#0F172A] hover:bg-slate-50 cursor-pointer"
                      >
                        {act.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Notifications */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setNotifOpen((v) => !v)}
                  className="relative flex h-9 w-9 items-center justify-center rounded-lg border border-[#E2E8F0] bg-white text-[#64748B] hover:bg-slate-50 hover:text-[#0F172A] cursor-pointer"
                  aria-label="Notifications"
                >
                  <Bell className="h-4 w-4" />
                  {notifications.length > 0 && (
                    <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-[#DC2626]" />
                  )}
                </button>
                {notifOpen && (
                  <div className="absolute right-0 top-11 z-50 w-80 rounded-xl border border-[#E2E8F0] bg-white p-3 shadow-lg">
                    <div className="mb-2 flex items-center justify-between">
                      <span className="text-xs font-semibold text-[#0F172A]">Clinical & Operational Alerts</span>
                      <button type="button" onClick={() => setNotifOpen(false)} className="text-xs text-[#64748B]">
                        Close
                      </button>
                    </div>
                    <div className="space-y-2 max-h-72 overflow-y-auto">
                      {notifications.map((n) => (
                        <Link
                          key={n.id}
                          href={n.link_url || "/dashboard"}
                          onClick={() => setNotifOpen(false)}
                          className="block rounded-lg border border-[#E2E8F0] p-2.5 hover:bg-slate-50"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-[#0F172A]">{n.title}</span>
                            <Badge variant={n.severity === "CRITICAL" ? "danger" : n.severity === "WARNING" ? "warning" : "info"}>
                              {n.severity}
                            </Badge>
                          </div>
                          <p className="mt-1 text-[11px] text-[#64748B]">{n.message}</p>
                          <p className="mt-1 text-[10px] text-slate-400">{formatDateTime(n.created_at)}</p>
                        </Link>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Help */}
              <button
                type="button"
                onClick={() => setHelpOpen(true)}
                className="hidden sm:flex h-9 w-9 items-center justify-center rounded-lg border border-[#E2E8F0] bg-white text-[#64748B] hover:bg-slate-50 hover:text-[#0F172A] cursor-pointer"
                aria-label="Help Center"
              >
                <HelpCircle className="h-4 w-4" />
              </button>

              {/* Profile Menu */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setProfileOpen((v) => !v)}
                  className="flex h-9 items-center gap-2 rounded-lg border border-[#E2E8F0] bg-white px-2.5 hover:bg-slate-50 cursor-pointer"
                >
                  <User className="h-4 w-4 text-[#2563EB]" />
                  <span className="hidden lg:inline text-xs font-medium text-[#0F172A]">{user?.roleCode}</span>
                  <ChevronDown className="h-3.5 w-3.5 text-[#64748B]" />
                </button>
                {profileOpen && (
                  <div className="absolute right-0 top-11 z-50 w-56 rounded-xl border border-[#E2E8F0] bg-white p-2 shadow-lg">
                    <div className="border-b border-[#E2E8F0] px-2.5 py-2">
                      <p className="text-xs font-semibold text-[#0F172A]">{user?.fullName}</p>
                      <p className="text-[11px] text-[#64748B]">{user?.email}</p>
                      <Badge variant="primary" className="mt-1.5">
                        <Shield className="h-3 w-3" /> {user?.roleName}
                      </Badge>
                    </div>
                    <Link
                      href="/portals"
                      onClick={() => setProfileOpen(false)}
                      className="mt-1 block rounded-lg px-2.5 py-2 text-xs font-medium text-[#0F172A] hover:bg-slate-50"
                    >
                      Doctor & Patient Portals
                    </Link>
                    <Link
                      href="/settings"
                      onClick={() => setProfileOpen(false)}
                      className="block rounded-lg px-2.5 py-2 text-xs font-medium text-[#0F172A] hover:bg-slate-50"
                    >
                      Admin Settings & RBAC
                    </Link>
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="mt-1 flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-[#DC2626] hover:bg-red-50 cursor-pointer"
                    >
                      <LogOut className="h-3.5 w-3.5" /> Sign Out
                    </button>
                  </div>
                )}
              </div>
            </div>
          </header>

          {/* Page Content */}
          <main className="flex-1 p-4 lg:p-6">{children}</main>
        </div>
      </div>

      {/* Help Center Modal */}
      <Modal
        open={helpOpen}
        onClose={() => setHelpOpen(false)}
        title="HospitalOS Help Center & India Compliance Architecture"
        subtitle="Keyboard shortcuts, RBAC roles, and integration readiness"
      >
        <div className="space-y-4 text-xs text-[#0F172A]">
          <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3">
            <p className="font-semibold">End-to-End Clinical & ERP Workflows</p>
            <ul className="mt-1.5 list-disc pl-4 space-y-1 text-[#64748B]">
              <li>Register patient with duplicate mobile/ABHA detection → Book Appointment → Check-in creates OPD Visit</li>
              <li>Record OPD Vitals (auto-BMI) → Sign Consultation & Rx in EMR (with Allergy check) → Dispense FEFO in Pharmacy</li>
              <li>Allocate Bed atomically in IPD/Beds (prevents double booking) → Generate Tax-configured Invoice → Double-Entry Ledger</li>
            </ul>
          </div>
          <div className="rounded-lg border border-[#E2E8F0] p-3">
            <p className="font-semibold">India Healthcare Integration Readiness</p>
            <p className="mt-1 text-[#64748B]">
              Schema fields are structured for ABDM (ABHA, HFR, HPR), FHIR R4 mapping, GST tax rules, and PACS/DICOM references. External gateways remain disabled until production credentials are configured.
            </p>
          </div>
        </div>
      </Modal>
    </ShellContext.Provider>
  );
}
