"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Activity,
  BedDouble,
  CalendarClock,
  FlaskConical,
  Pill,
  ReceiptIndianRupee,
  ShieldCheck,
  Stethoscope,
  Users,
} from "lucide-react";
import { Badge, Card, CardHeader } from "@/components/ui/primitives";
import { formatINR } from "@/lib/utils";

export default function OverviewPage() {
  const [stats, setStats] = useState<{
    totalPatients: number;
    appointmentsInRange: number;
    opdWaiting: number;
    activeIpdAdmissions: number;
    availableBeds: number;
    totalBeds: number;
    revenueInRange: number;
    pendingPayments: number;
  } | null>(null);

  useEffect(() => {
    fetch("/api/v1/dashboard?range=today")
      .then((r) => r.json())
      .then((j) => {
        if (j.ok) setStats(j.data.kpis);
      });
  }, []);

  const launchpads = [
    { title: "Patient Management", desc: "UHID Registration, ABHA, Directory & Timeline", href: "/patients", icon: Users, stat: stats ? `${stats.totalPatients} Patients` : "..." },
    { title: "Appointments & Queue", desc: "Slot scheduling, Check-in & Token display", href: "/appointments", icon: CalendarClock, stat: stats ? `${stats.appointmentsInRange} Today` : "..." },
    { title: "OPD & Triage Vitals", desc: "Nurse vitals capture, BMI & Doctor queue", href: "/opd", icon: Stethoscope, stat: stats ? `${stats.opdWaiting} Waiting` : "..." },
    { title: "EMR / EHR & Rx Builder", desc: "Consultations, ICD-10, Allergy-checked Rx", href: "/emr", icon: Activity, stat: "Digital Sign-off" },
    { title: "IPD & Bed Matrix", desc: "Atomic bed allocation, Ward layout & Discharge", href: "/beds", icon: BedDouble, stat: stats ? `${stats.availableBeds}/${stats.totalBeds} Free` : "..." },
    { title: "Billing & Double-Entry", desc: "GST rules, Invoices, Receipts & Ledger", href: "/billing", icon: ReceiptIndianRupee, stat: stats ? formatINR(stats.pendingPayments) + " Due" : "..." },
    { title: "Pharmacy FEFO ERP", desc: "Batch-wise FEFO dispensing & Expiry alerts", href: "/pharmacy", icon: Pill, stat: "FEFO Active" },
    { title: "Laboratory LIS", desc: "Order -> Sample -> Result -> Pathologist Verify", href: "/laboratory", icon: FlaskConical, stat: "Workflow Live" },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[#0F172A]">HospitalOS Command Overview</h1>
          <p className="text-xs text-[#64748B]">
            Unified HMS, EMR/EHR, Healthcare CRM & Enterprise Resource Planning Platform
          </p>
        </div>
        <Badge variant="success">
          <ShieldCheck className="h-3.5 w-3.5" /> PostgreSQL · Multi-Tenant RBAC Active
        </Badge>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {launchpads.map((item) => {
          const Icon = item.icon;
          return (
            <Link key={item.href} href={item.href}>
              <Card className="h-full p-4 transition-colors hover:border-[#2563EB]">
                <div className="flex items-start justify-between">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-50 text-[#2563EB]">
                    <Icon className="h-4.5 w-4.5" />
                  </div>
                  <Badge variant="neutral">{item.stat}</Badge>
                </div>
                <h2 className="mt-3 text-sm font-semibold text-[#0F172A]">{item.title}</h2>
                <p className="mt-1 text-xs text-[#64748B]">{item.desc}</p>
              </Card>
            </Link>
          );
        })}
      </div>

      <Card>
        <CardHeader
          title="Enterprise Architecture & India Healthcare Readiness"
          subtitle="Normalized PostgreSQL database, modular API surface, and ABDM/GST-ready schema"
        />
        <div className="grid gap-4 p-5 md:grid-cols-3 text-xs">
          <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
            <p className="font-semibold text-[#0F172A]">Clinical Integrity & Safety</p>
            <p className="mt-1 text-[#64748B]">
              Duplicate patient detection on mobile/ABHA, atomic bed allocation preventing double booking, FEFO pharmacy dispensing blocking expired batches, and drug allergy cross-checks.
            </p>
          </div>
          <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
            <p className="font-semibold text-[#0F172A]">Financial & Audit Controls</p>
            <p className="mt-1 text-[#64748B]">
              Configurable GST tax rules (never hardcoded), automatic invoice numbering, partial payments, and double-entry ledger postings with immutable audit trails.
            </p>
          </div>
          <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
            <p className="font-semibold text-[#0F172A]">ABDM & Interoperability Ready</p>
            <p className="mt-1 text-[#64748B]">
              Structured fields for ABHA numbers, HFR facility IDs, HPR doctor IDs, ICD-10 diagnosis coding, and PACS/DICOM references (external gateways remain unlinked until credentials are provided).
            </p>
          </div>
        </div>
      </Card>
    </div>
  );
}
