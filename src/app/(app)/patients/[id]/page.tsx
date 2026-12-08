"use client";

import React, { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  CalendarClock,
  Edit3,
  FileHeart,
  FlaskConical,
  Phone,
  Pill,
  ReceiptIndianRupee,
} from "lucide-react";
import { Badge, Button, Card, CardHeader, Input, Modal, statusVariant } from "@/components/ui/primitives";
import { formatDate, formatDateTime, formatINR } from "@/lib/utils";

export default function PatientProfilePage() {
  const params = useParams<{ id: string }>();
  const [data, setData] = useState<any>(null);
  const [tab, setTab] = useState("timeline");
  const [editOpen, setEditOpen] = useState(false);
  const [editForm, setEditForm] = useState({ mobile: "", address: "", allergiesSummary: "", chronicConditions: "" });

  const loadProfile = async () => {
    const res = await fetch(`/api/v1/patients/${params.id}`, { cache: "no-store" });
    if (res.ok) {
      const json = await res.json();
      setData(json.data);
      const p = json.data.patient;
      if (p) {
        setEditForm({
          mobile: p.mobile || "",
          address: p.address || "",
          allergiesSummary: p.allergies_summary || "",
          chronicConditions: p.chronic_conditions || "",
        });
      }
    }
  };

  useEffect(() => {
    loadProfile();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.id]);

  const handleSaveEdit = async () => {
    const res = await fetch(`/api/v1/patients/${params.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(editForm),
    });
    if (res.ok) {
      setEditOpen(false);
      loadProfile();
    }
  };

  if (!data?.patient) {
    return <div className="p-8 text-center text-xs text-[#64748B]">Loading Patient 360° Profile...</div>;
  }

  const p = data.patient;
  const tabs = [
    { id: "timeline", label: "Chronological Timeline" },
    { id: "clinical", label: "Consultations & Rx" },
    { id: "diagnostics", label: "Lab & Radiology" },
    { id: "admissions", label: "IPD Admissions" },
    { id: "billing", label: "Billing & Payments" },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link href="/patients" className="rounded-lg border border-[#E2E8F0] bg-white p-2 text-[#64748B] hover:text-[#0F172A]">
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold text-[#0F172A]">{p.full_name}</h1>
              <Badge variant="primary">{p.uhid}</Badge>
              <Badge variant={statusVariant(p.status)}>{p.status}</Badge>
            </div>
            <p className="text-xs text-[#64748B]">
              {p.gender} · {p.age_years ?? "—"} yrs · Blood Group {p.blood_group || "N/A"} · Category: {p.patient_category}
              {p.abha_number ? ` · ABHA ${p.abha_number}` : ""}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => setEditOpen(true)}>
            <Edit3 className="h-3.5 w-3.5" /> Edit Details
          </Button>
          <Link href="/appointments">
            <Button size="sm">
              <CalendarClock className="h-3.5 w-3.5" /> Book Appointment
            </Button>
          </Link>
        </div>
      </div>

      {/* Patient Overview Summary Cards */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-4">
        <Card className="p-4 text-xs space-y-1.5">
          <p className="font-semibold text-[#64748B] uppercase text-[10px]">Contact & Address</p>
          <p className="flex items-center gap-1.5 font-medium text-[#0F172A]"><Phone className="h-3.5 w-3.5 text-[#2563EB]" /> {p.mobile}</p>
          <p className="text-[#64748B]">{p.email || "No email recorded"}</p>
          <p className="text-[#64748B]">{p.address}, {p.city} {p.pin_code}</p>
        </Card>

        <Card className="p-4 text-xs space-y-1.5">
          <p className="font-semibold text-[#64748B] uppercase text-[10px]">Allergies & Alerts</p>
          <div className="flex items-start gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0 text-[#DC2626]" />
            <span className="font-medium text-[#0F172A]">{p.allergies_summary || "No known allergies"}</span>
          </div>
          <p className="text-[#64748B]">Chronic: {p.chronic_conditions || "None"}</p>
        </Card>

        <Card className="p-4 text-xs space-y-1.5">
          <p className="font-semibold text-[#64748B] uppercase text-[10px]">Insurance & Guardian</p>
          <p className="font-medium text-[#0F172A]">{p.insurance_provider || "Self-Pay / General"}</p>
          <p className="text-[#64748B]">Policy: {p.insurance_policy_no || "—"}</p>
          <p className="text-[#64748B]">Kin: {p.emergency_contact_name || "—"} ({p.emergency_contact_phone || "—"})</p>
        </Card>

        <Card className="p-4 text-xs space-y-1.5">
          <p className="font-semibold text-[#64748B] uppercase text-[10px]">Latest Vitals</p>
          {data.vitals[0] ? (
            <div className="grid grid-cols-2 gap-1 font-mono text-[11px]">
              <span>BP: {data.vitals[0].bp_systolic}/{data.vitals[0].bp_diastolic}</span>
              <span>Pulse: {data.vitals[0].pulse} bpm</span>
              <span>SpO2: {data.vitals[0].spo2}%</span>
              <span>BMI: {data.vitals[0].bmi}</span>
            </div>
          ) : (
            <p className="text-[#64748B]">No vitals captured yet</p>
          )}
        </Card>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-1 border-b border-[#E2E8F0]">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`px-4 py-2.5 text-xs font-semibold border-b-2 transition-colors cursor-pointer ${
              tab === t.id ? "border-[#2563EB] text-[#2563EB]" : "border-transparent text-[#64748B] hover:text-[#0F172A]"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === "timeline" && (
        <Card>
          <CardHeader title="Chronological Patient Timeline" subtitle="Unified clinical, appointment, IPD & billing history" />
          <div className="divide-y divide-[#E2E8F0] px-5">
            {data.timeline.length === 0 ? (
              <p className="py-8 text-center text-xs text-[#64748B]">No timeline events yet.</p>
            ) : (
              data.timeline.map((ev: any) => (
                <div key={`${ev.type}-${ev.id}`} className="flex items-start justify-between py-3 text-xs">
                  <div className="flex items-start gap-3">
                    <Badge variant={statusVariant(ev.type)}>{ev.type}</Badge>
                    <div>
                      <p className="font-semibold text-[#0F172A]">{ev.title}</p>
                      <p className="text-[#64748B]">{ev.subtitle}</p>
                    </div>
                  </div>
                  <span className="text-[11px] text-[#64748B]">{formatDateTime(ev.timestamp)}</span>
                </div>
              ))
            )}
          </div>
        </Card>
      )}

      {tab === "clinical" && (
        <div className="grid gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader title="Consultations & Diagnoses" action={<FileHeart className="h-4 w-4 text-[#2563EB]" />} />
            <div className="divide-y divide-[#E2E8F0] p-4 space-y-3 text-xs">
              {data.consultations.map((c: any) => (
                <div key={c.id} className="pt-2">
                  <div className="flex justify-between">
                    <span className="font-semibold text-[#0F172A]">{c.doctor_name}</span>
                    <span className="text-[#64748B]">{formatDate(c.created_at)}</span>
                  </div>
                  <p className="mt-1 text-[#0F172A]">Complaints: {c.chief_complaints}</p>
                  <p className="text-[#64748B]">Plan: {c.treatment_plan}</p>
                </div>
              ))}
            </div>
          </Card>

          <Card>
            <CardHeader title="Prescriptions" action={<Pill className="h-4 w-4 text-[#16A34A]" />} />
            <div className="divide-y divide-[#E2E8F0] p-4 space-y-3 text-xs">
              {data.prescriptions.map((pr: any) => (
                <div key={pr.id} className="pt-2">
                  <div className="flex justify-between font-semibold">
                    <span className="text-[#2563EB]">{pr.rx_no}</span>
                    <span>{pr.doctor_name}</span>
                  </div>
                  <ul className="mt-1.5 space-y-1 text-[#64748B]">
                    {(pr.items || []).map((it: any) => (
                      <li key={it.id}>
                        • {it.medicine_name} ({it.strength}) — {it.dosage}, {it.frequency} × {it.duration_days}d ({it.food_timing})
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}

      {tab === "diagnostics" && (
        <Card>
          <CardHeader title="Laboratory & Radiology Reports" action={<FlaskConical className="h-4 w-4 text-[#0EA5E9]" />} />
          <div className="divide-y divide-[#E2E8F0] p-4 text-xs">
            {data.labOrders.map((lo: any) => (
              <div key={lo.id} className="py-2.5 flex items-center justify-between">
                <div>
                  <p className="font-semibold text-[#0F172A]">{lo.order_no}</p>
                  <p className="text-[#64748B]">
                    {(lo.results || []).map((r: any) => `${r.test_name}: ${r.result_value ?? "Pending"} ${r.unit || ""}`).join(" · ")}
                  </p>
                </div>
                <Badge variant={statusVariant(lo.status)}>{lo.status}</Badge>
              </div>
            ))}
          </div>
        </Card>
      )}

      {tab === "admissions" && (
        <Card>
          <CardHeader title="Inpatient Admissions & Ward History" action={<Activity className="h-4 w-4 text-[#0F172A]" />} />
          <div className="divide-y divide-[#E2E8F0] p-4 text-xs">
            {data.admissions.map((ad: any) => (
              <div key={ad.id} className="py-3 flex justify-between">
                <div>
                  <p className="font-semibold text-[#0F172A]">{ad.admission_no} · {ad.ward_name} (Bed {ad.bed_number})</p>
                  <p className="text-[#64748B]">{ad.admission_diagnosis} · Attending: {ad.doctor_name}</p>
                </div>
                <Badge variant={statusVariant(ad.status)}>{ad.status}</Badge>
              </div>
            ))}
          </div>
        </Card>
      )}

      {tab === "billing" && (
        <Card>
          <CardHeader title="Invoices & Payment Ledger" action={<ReceiptIndianRupee className="h-4 w-4 text-[#16A34A]" />} />
          <div className="divide-y divide-[#E2E8F0] p-4 text-xs">
            {data.invoices.map((inv: any) => (
              <div key={inv.id} className="py-2.5 flex items-center justify-between">
                <div>
                  <p className="font-semibold text-[#0F172A]">{inv.invoice_no} ({inv.category})</p>
                  <p className="text-[#64748B]">Issued {formatDate(inv.issued_at)}</p>
                </div>
                <div className="text-right">
                  <p className="font-mono font-semibold text-[#0F172A]">{formatINR(inv.total_amount)} (Due {formatINR(inv.balance_due)})</p>
                  <Badge variant={statusVariant(inv.status)}>{inv.status}</Badge>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      <Modal open={editOpen} onClose={() => setEditOpen(false)} title="Update Patient Information">
        <div className="space-y-3 text-xs">
          <div>
            <label className="mb-1 block font-medium">Mobile Number</label>
            <Input value={editForm.mobile} onChange={(e) => setEditForm({ ...editForm, mobile: e.target.value })} />
          </div>
          <div>
            <label className="mb-1 block font-medium">Address</label>
            <Input value={editForm.address} onChange={(e) => setEditForm({ ...editForm, address: e.target.value })} />
          </div>
          <div>
            <label className="mb-1 block font-medium">Allergies Summary</label>
            <Input value={editForm.allergiesSummary} onChange={(e) => setEditForm({ ...editForm, allergiesSummary: e.target.value })} />
          </div>
          <div>
            <label className="mb-1 block font-medium">Chronic Conditions</label>
            <Input value={editForm.chronicConditions} onChange={(e) => setEditForm({ ...editForm, chronicConditions: e.target.value })} />
          </div>
          <div className="flex justify-end gap-2 pt-3">
            <Button variant="outline" onClick={() => setEditOpen(false)}>Cancel</Button>
            <Button onClick={handleSaveEdit}>Save Changes</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
