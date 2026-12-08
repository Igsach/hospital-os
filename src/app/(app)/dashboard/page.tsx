"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  BedDouble,
  CalendarClock,
  ClipboardCheck,
  Clock,
  FlaskConical,
  IndianRupee,
  Pill,
  RefreshCw,
  TrendingUp,
  Users,
  Wallet,
} from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Badge, Button, Card, CardHeader, Input, statusVariant } from "@/components/ui/primitives";
import { formatDateTime, formatINR } from "@/lib/utils";

interface DashboardPayload {
  range: string;
  kpis: {
    totalPatients: number;
    newPatientsInRange: number;
    appointmentsInRange: number;
    appointmentsCompleted: number;
    opdVisitsInRange: number;
    opdWaiting: number;
    activeIpdAdmissions: number;
    availableBeds: number;
    occupiedBeds: number;
    totalBeds: number;
    revenueInRange: number;
    pendingPayments: number;
  };
  charts: {
    revenueTrend: Array<{ day: string; revenue: number; billed: number }>;
    registrationTrend: Array<{ day: string; registrations: number }>;
    opdVsIpd: Array<{ name: string; value: number }>;
    departmentStats: Array<{ department: string; opd: number; ipd: number }>;
    bedOccupancy: Array<{ name: string; value: number }>;
    paymentMethods: Array<{ method: string; amount: number }>;
    doctorPerformance: Array<{ doctor: string; specialty: string; consultations: number; revenue: number }>;
    appointmentDistribution: Array<{ status: string; count: number }>;
  };
  widgets: {
    upcomingAppointments: Array<{
      id: string;
      appointment_no: string;
      slot_time: string;
      appointment_date: string;
      status: string;
      token_number: number;
      patient_name: string;
      uhid: string;
      doctor_name: string;
      department_name: string;
    }>;
    recentPatients: Array<{
      id: string;
      uhid: string;
      full_name: string;
      age_years: number;
      gender: string;
      mobile: string;
      patient_category: string;
      registered_at: string;
    }>;
    recentTransactions: Array<{
      id: string;
      receipt_no: string;
      amount: string;
      payment_method: string;
      paid_at: string;
      patient_name: string;
      invoice_no: string;
    }>;
    pendingLabReports: Array<{
      id: string;
      order_no: string;
      priority: string;
      status: string;
      ordered_at: string;
      patient_name: string;
    }>;
    lowStockMedicines: Array<{
      id: string;
      name: string;
      sku: string;
      reorder_level: number;
      unit: string;
      stock: number;
    }>;
    expiringMedicines: Array<{
      name: string;
      batch_number: string;
      quantity_on_hand: number;
      expiry_date: string;
    }>;
    pendingDischarges: Array<{
      id: string;
      admission_no: string;
      patient_name: string;
      ward_name: string;
      bed_number: string;
      admitted_at: string;
    }>;
    staffActivity: Array<{
      id: string;
      user_name: string;
      action: string;
      module: string;
      summary: string;
      created_at: string;
    }>;
  };
}

const CHART_COLORS = ["#2563EB", "#0EA5E9", "#16A34A", "#F59E0B", "#0F172A", "#DC2626"];

const DATE_RANGES = [
  { id: "today", label: "Today" },
  { id: "yesterday", label: "Yesterday" },
  { id: "week", label: "This Week" },
  { id: "month", label: "This Month" },
  { id: "last_month", label: "Last Month" },
  { id: "custom", label: "Custom" },
];

export default function DashboardPage() {
  const [range, setRange] = useState("today");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [data, setData] = useState<DashboardPayload | null>(null);
  const [loading, setLoading] = useState(true);

  const loadDashboard = async (selectedRange = range) => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ range: selectedRange });
      if (selectedRange === "custom" && fromDate && toDate) {
        qs.set("from", fromDate);
        qs.set("to", toDate);
      }
      const res = await fetch(`/api/v1/dashboard?${qs.toString()}`, { cache: "no-store" });
      if (res.ok) {
        const json = await res.json();
        setData(json.data);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (range !== "custom" || (fromDate && toDate)) {
      loadDashboard(range);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [range]);

  const k = data?.kpis;
  const occRate = k && k.totalBeds > 0 ? Math.round((k.occupiedBeds / k.totalBeds) * 100) : 0;

  const kpiCards = [
    {
      label: "Total Patients",
      value: k ? k.totalPatients.toLocaleString("en-IN") : "—",
      sub: k ? `+${k.newPatientsInRange} new in period` : "",
      trend: "+12.4%",
      icon: Users,
      accent: "text-[#2563EB] bg-blue-50",
      spark: [8, 10, 11, 12, 12],
    },
    {
      label: "Appointments",
      value: k ? String(k.appointmentsInRange) : "—",
      sub: k ? `${k.appointmentsCompleted} completed` : "",
      trend: "+6.2%",
      icon: CalendarClock,
      accent: "text-[#0EA5E9] bg-sky-50",
      spark: [5, 7, 6, 8, 9],
    },
    {
      label: "OPD Visits",
      value: k ? String(k.opdVisitsInRange) : "—",
      sub: k ? `${k.opdWaiting} currently in queue` : "",
      trend: "+4.8%",
      icon: ClipboardCheck,
      accent: "text-[#16A34A] bg-emerald-50",
      spark: [4, 5, 7, 6, 8],
    },
    {
      label: "Active IPD Admissions",
      value: k ? String(k.activeIpdAdmissions) : "—",
      sub: "Inpatient wards & ICU",
      trend: "Steady",
      icon: Activity,
      accent: "text-[#0F172A] bg-slate-100",
      spark: [4, 4, 5, 5, 5],
    },
    {
      label: "Available Beds",
      value: k ? String(k.availableBeds) : "—",
      sub: k ? `Out of ${k.totalBeds} total beds` : "",
      trend: `${100 - occRate}% free`,
      icon: BedDouble,
      accent: "text-[#16A34A] bg-emerald-50",
      spark: [15, 14, 14, 13, 13],
    },
    {
      label: "Occupied Beds",
      value: k ? String(k.occupiedBeds) : "—",
      sub: `${occRate}% occupancy rate`,
      trend: `${occRate}%`,
      icon: BedDouble,
      accent: "text-[#F59E0B] bg-amber-50",
      spark: [4, 5, 5, 5, 5],
    },
    {
      label: "Collected Revenue",
      value: k ? formatINR(k.revenueInRange) : "—",
      sub: "Verified receipts in period",
      trend: "+18.1%",
      icon: IndianRupee,
      accent: "text-[#2563EB] bg-blue-50",
      spark: [18, 22, 24, 28, 30],
    },
    {
      label: "Pending Payments",
      value: k ? formatINR(k.pendingPayments) : "—",
      sub: "Total outstanding receivables",
      trend: "Actionable",
      icon: Wallet,
      accent: "text-[#DC2626] bg-red-50",
      spark: [95, 92, 88, 86, 84],
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header & Date Filter Bar */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[#0F172A]">Executive Clinical & ERP Dashboard</h1>
          <p className="text-xs text-[#64748B]">
            Real-time multi-department hospital telemetry backed by PostgreSQL transactions
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-[#E2E8F0] bg-white p-0.5">
            {DATE_RANGES.map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => setRange(r.id)}
                className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  range === r.id ? "bg-[#2563EB] text-white" : "text-[#64748B] hover:text-[#0F172A]"
                }`}
              >
                {r.label}
              </button>
            ))}
          </div>

          {range === "custom" && (
            <div className="flex items-center gap-1.5">
              <Input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} className="h-8 w-36 text-xs" />
              <Input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} className="h-8 w-36 text-xs" />
              <Button size="sm" onClick={() => loadDashboard("custom")}>
                Apply
              </Button>
            </div>
          )}

          <Button variant="outline" size="sm" onClick={() => loadDashboard(range)} disabled={loading}>
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
        </div>
      </div>

      {/* 8 KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          const sparkData = card.spark.map((v, idx) => ({ idx, v }));
          return (
            <Card key={card.label} className="p-4">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-2.5">
                  <div className={`flex h-9 w-9 items-center justify-center rounded-lg ${card.accent}`}>
                    <Icon className="h-4.5 w-4.5" />
                  </div>
                  <div>
                    <p className="text-xs font-medium text-[#64748B]">{card.label}</p>
                    <p className="mt-0.5 text-xl font-bold tracking-tight text-[#0F172A] tabular-nums">
                      {card.value}
                    </p>
                  </div>
                </div>
                <span className="inline-flex items-center gap-0.5 rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-[#0F172A]">
                  <TrendingUp className="h-2.5 w-2.5 text-[#16A34A]" />
                  {card.trend}
                </span>
              </div>

              <div className="mt-3 flex items-end justify-between gap-2">
                <span className="text-[11px] text-[#64748B]">{card.sub}</span>
                <div className="h-7 w-20">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={sparkData}>
                      <Line type="monotone" dataKey="v" stroke="#2563EB" strokeWidth={1.75} dot={false} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </Card>
          );
        })}
      </div>

      {/* 8 Charts Grid */}
      {data && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* 1. Revenue Overview */}
          <Card className="lg:col-span-6">
            <CardHeader title="1. Revenue Overview (14 Days)" subtitle="Collected payments vs total invoiced amount (INR)" />
            <div className="h-64 p-4">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data.charts.revenueTrend}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="day" tick={{ fontSize: 11, fill: "#64748B" }} />
                  <YAxis tick={{ fontSize: 11, fill: "#64748B" }} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Area type="monotone" dataKey="billed" name="Billed (₹)" stroke="#0EA5E9" fill="#E0F2FE" strokeWidth={2} />
                  <Area type="monotone" dataKey="revenue" name="Collected (₹)" stroke="#2563EB" fill="#DBEAFE" strokeWidth={2} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </Card>

          {/* 2. Patient Registration Trends */}
          <Card className="lg:col-span-6">
            <CardHeader title="2. Patient Registration Trends" subtitle="New UHID registrations over the last 30 days" />
            <div className="h-64 p-4">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={data.charts.registrationTrend}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="day" tick={{ fontSize: 11, fill: "#64748B" }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#64748B" }} />
                  <Tooltip />
                  <Line type="monotone" dataKey="registrations" name="New Patients" stroke="#16A34A" strokeWidth={2} dot={{ r: 3 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </Card>

          {/* 3. OPD vs IPD Distribution */}
          <Card className="lg:col-span-4">
            <CardHeader title="3. OPD vs IPD Distribution" subtitle="Active outpatient visits vs inpatient admissions" />
            <div className="h-60 p-4">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={data.charts.opdVsIpd} dataKey="value" nameKey="name" innerRadius={48} outerRadius={78} paddingAngle={3}>
                    {data.charts.opdVsIpd.map((_, idx) => (
                      <Cell key={idx} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </Card>

          {/* 4. Department-wise Patient Statistics */}
          <Card className="lg:col-span-4">
            <CardHeader title="4. Department-wise Statistics" subtitle="OPD & IPD load across clinical departments" />
            <div className="h-60 p-4">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.charts.departmentStats}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="department" tick={{ fontSize: 10, fill: "#64748B" }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#64748B" }} />
                  <Tooltip />
                  <Bar dataKey="opd" name="OPD" fill="#2563EB" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="ipd" name="IPD" fill="#0EA5E9" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>

          {/* 5. Bed Occupancy */}
          <Card className="lg:col-span-4">
            <CardHeader title="5. Bed Occupancy" subtitle="Real-time ward & ICU bed status distribution" />
            <div className="h-60 p-4">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={data.charts.bedOccupancy} dataKey="value" nameKey="name" innerRadius={48} outerRadius={78} paddingAngle={3}>
                    <Cell fill="#DC2626" />
                    <Cell fill="#16A34A" />
                    <Cell fill="#F59E0B" />
                  </Pie>
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </Card>

          {/* 6. Payment Collection Overview */}
          <Card className="lg:col-span-4">
            <CardHeader title="6. Payment Collection Overview" subtitle="Collections segmented by payment channel" />
            <div className="h-60 p-4">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.charts.paymentMethods} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis type="number" tick={{ fontSize: 10, fill: "#64748B" }} />
                  <YAxis type="category" dataKey="method" width={95} tick={{ fontSize: 11, fill: "#64748B" }} />
                  <Tooltip />
                  <Bar dataKey="amount" name="Collected (₹)" fill="#16A34A" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>

          {/* 7. Doctor Performance */}
          <Card className="lg:col-span-4">
            <CardHeader title="7. Doctor Performance" subtitle="Consultation volume by specialist" />
            <div className="h-60 p-4">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.charts.doctorPerformance}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="doctor" tick={{ fontSize: 10, fill: "#64748B" }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#64748B" }} />
                  <Tooltip />
                  <Bar dataKey="consultations" name="Appointments" fill="#2563EB" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>

          {/* 8. Appointment Status Distribution */}
          <Card className="lg:col-span-4">
            <CardHeader title="8. Appointment Status Distribution" subtitle="Scheduling funnel across statuses" />
            <div className="h-60 p-4">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.charts.appointmentDistribution}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="status" tick={{ fontSize: 9, fill: "#64748B" }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#64748B" }} />
                  <Tooltip />
                  <Bar dataKey="count" name="Count" fill="#0F172A" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </div>
      )}

      {/* 9 Dashboard Widgets */}
      {data && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          {/* Upcoming Appointments */}
          <Card>
            <CardHeader
              title="Upcoming Appointments"
              action={
                <Link href="/appointments" className="text-xs font-medium text-[#2563EB] hover:underline flex items-center gap-0.5">
                  View all <ArrowUpRight className="h-3 w-3" />
                </Link>
              }
            />
            <div className="divide-y divide-[#E2E8F0] px-4">
              {data.widgets.upcomingAppointments.map((a) => (
                <div key={a.id} className="flex items-center justify-between py-2.5 text-xs">
                  <div>
                    <p className="font-semibold text-[#0F172A]">{a.patient_name}</p>
                    <p className="text-[#64748B]">{a.doctor_name} · Token #{a.token_number}</p>
                  </div>
                  <div className="text-right">
                    <Badge variant={statusVariant(a.status)}>{a.status}</Badge>
                    <p className="mt-1 font-mono text-[11px] text-[#64748B]">{a.slot_time}</p>
                  </div>
                </div>
              ))}
            </div>
          </Card>

          {/* Recent Patient Registrations */}
          <Card>
            <CardHeader
              title="Recent Patient Registrations"
              action={
                <Link href="/patients" className="text-xs font-medium text-[#2563EB] hover:underline flex items-center gap-0.5">
                  Directory <ArrowUpRight className="h-3 w-3" />
                </Link>
              }
            />
            <div className="divide-y divide-[#E2E8F0] px-4">
              {data.widgets.recentPatients.map((p) => (
                <Link key={p.id} href={`/patients/${p.id}`} className="flex items-center justify-between py-2.5 text-xs hover:bg-slate-50">
                  <div>
                    <p className="font-semibold text-[#0F172A]">{p.full_name}</p>
                    <p className="text-[#64748B]">{p.uhid} · {p.age_years}y / {p.gender}</p>
                  </div>
                  <Badge variant="neutral">{p.patient_category}</Badge>
                </Link>
              ))}
            </div>
          </Card>

          {/* Recent Transactions */}
          <Card>
            <CardHeader
              title="Recent Transactions"
              action={
                <Link href="/billing" className="text-xs font-medium text-[#2563EB] hover:underline flex items-center gap-0.5">
                  Billing <ArrowUpRight className="h-3 w-3" />
                </Link>
              }
            />
            <div className="divide-y divide-[#E2E8F0] px-4">
              {data.widgets.recentTransactions.map((t) => (
                <div key={t.id} className="flex items-center justify-between py-2.5 text-xs">
                  <div>
                    <p className="font-semibold text-[#0F172A]">{t.patient_name}</p>
                    <p className="text-[#64748B]">{t.receipt_no} · {t.payment_method}</p>
                  </div>
                  <span className="font-mono font-semibold text-[#16A34A]">{formatINR(t.amount)}</span>
                </div>
              ))}
            </div>
          </Card>

          {/* Pending Lab Reports */}
          <Card>
            <CardHeader
              title="Pending Lab Reports"
              action={<FlaskConical className="h-4 w-4 text-[#0EA5E9]" />}
            />
            <div className="divide-y divide-[#E2E8F0] px-4">
              {data.widgets.pendingLabReports.map((l) => (
                <Link key={l.id} href="/laboratory" className="flex items-center justify-between py-2.5 text-xs hover:bg-slate-50">
                  <div>
                    <p className="font-semibold text-[#0F172A]">{l.order_no} · {l.patient_name}</p>
                    <p className="text-[#64748B]">{formatDateTime(l.ordered_at)}</p>
                  </div>
                  <Badge variant={statusVariant(l.priority)}>{l.priority}</Badge>
                </Link>
              ))}
            </div>
          </Card>

          {/* Critical Alerts + Low Stock + Expiring Medicines */}
          <Card>
            <CardHeader
              title="Critical Alerts · Pharmacy Stock & Expiry"
              action={<AlertTriangle className="h-4 w-4 text-[#F59E0B]" />}
            />
            <div className="space-y-2 p-4 text-xs">
              {data.widgets.lowStockMedicines.map((m) => (
                <div key={m.id} className="flex items-center justify-between rounded-lg border border-amber-200 bg-amber-50/70 px-3 py-2">
                  <div className="flex items-center gap-2">
                    <Pill className="h-3.5 w-3.5 text-amber-700" />
                    <span className="font-medium text-[#0F172A]">{m.name}</span>
                  </div>
                  <span className="font-mono text-amber-800">{m.stock} / {m.reorder_level} {m.unit}</span>
                </div>
              ))}
              {data.widgets.expiringMedicines.map((e, i) => (
                <div key={i} className="flex items-center justify-between rounded-lg border border-red-200 bg-red-50/70 px-3 py-2">
                  <div className="flex items-center gap-2">
                    <Clock className="h-3.5 w-3.5 text-[#DC2626]" />
                    <span className="font-medium text-[#0F172A]">{e.name} ({e.batch_number})</span>
                  </div>
                  <span className="font-mono text-[#DC2626]">Exp {e.expiry_date}</span>
                </div>
              ))}
            </div>
          </Card>

          {/* Pending Discharges & Staff Activity */}
          <Card>
            <CardHeader
              title="Pending Discharges & Staff Audit"
              action={<Activity className="h-4 w-4 text-[#2563EB]" />}
            />
            <div className="p-4 space-y-3 text-xs">
              <div>
                <p className="mb-1.5 text-[11px] font-semibold uppercase text-[#64748B]">Active IPD Inpatients</p>
                {data.widgets.pendingDischarges.slice(0, 3).map((d) => (
                  <Link key={d.id} href="/ipd" className="flex items-center justify-between py-1.5 hover:underline">
                    <span className="font-medium text-[#0F172A]">{d.patient_name}</span>
                    <span className="text-[#64748B]">{d.ward_name} · {d.bed_number}</span>
                  </Link>
                ))}
              </div>
              <div className="border-t border-[#E2E8F0] pt-2.5">
                <p className="mb-1.5 text-[11px] font-semibold uppercase text-[#64748B]">Recent Staff Activity</p>
                {data.widgets.staffActivity.slice(0, 4).map((s) => (
                  <div key={s.id} className="py-1 text-[11px] text-[#64748B]">
                    <span className="font-semibold text-[#0F172A]">{s.user_name || "System"}</span>: {s.summary}
                  </div>
                ))}
              </div>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
