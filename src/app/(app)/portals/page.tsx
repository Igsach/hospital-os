"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Stethoscope, User } from "lucide-react";
import { Badge, Card, CardHeader, Select, statusVariant } from "@/components/ui/primitives";
import { formatDate, formatINR } from "@/lib/utils";

export default function PortalsPage() {
  const [portal, setPortal] = useState<"doctor" | "patient">("doctor");
  const [patients, setPatients] = useState<any[]>([]);
  const [selectedPatientId, setSelectedPatientId] = useState("");
  const [patientProfile, setPatientProfile] = useState<any>(null);
  const [opdQueue, setOpdQueue] = useState<any[]>([]);

  useEffect(() => {
    Promise.all([
      fetch("/api/v1/patients?pageSize=20", { cache: "no-store" }),
      fetch("/api/v1/opd", { cache: "no-store" }),
    ]).then(async ([pRes, oRes]) => {
      if (pRes.ok) {
        const j = await pRes.json();
        setPatients(j.data.items || []);
        if (j.data.items?.[0]) setSelectedPatientId(j.data.items[0].id);
      }
      if (oRes.ok) {
        const j = await oRes.json();
        setOpdQueue(j.data.visits || []);
      }
    });
  }, []);

  useEffect(() => {
    if (!selectedPatientId) return;
    fetch(`/api/v1/patients/${selectedPatientId}`, { cache: "no-store" })
      .then((r) => r.json())
      .then((j) => j.ok && setPatientProfile(j.data));
  }, [selectedPatientId]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[#0F172A]">Doctor & Patient Self-Service Portals</h1>
          <p className="text-xs text-[#64748B]">Dedicated clinical workbench for doctors and transparent health portal for patients</p>
        </div>
        <div className="inline-flex rounded-lg border border-[#E2E8F0] bg-white p-0.5">
          <button
            type="button"
            onClick={() => setPortal("doctor")}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer ${
              portal === "doctor" ? "bg-[#2563EB] text-white" : "text-[#64748B]"
            }`}
          >
            <Stethoscope className="h-3.5 w-3.5" /> Doctor Portal
          </button>
          <button
            type="button"
            onClick={() => setPortal("patient")}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer ${
              portal === "patient" ? "bg-[#2563EB] text-white" : "text-[#64748B]"
            }`}
          >
            <User className="h-3.5 w-3.5" /> Patient Portal
          </button>
        </div>
      </div>

      {portal === "doctor" ? (
        <div className="grid gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader title="My Outpatient Consultation Queue" subtitle="Click any patient to open EMR & Prescription Builder" />
            <div className="divide-y divide-[#E2E8F0] px-5 text-xs">
              {opdQueue.map((v) => (
                <Link key={v.id} href={`/emr?patientId=${v.patient_id}&visitId=${v.id}`} className="flex items-center justify-between py-3 hover:bg-slate-50">
                  <div>
                    <p className="font-semibold text-[#0F172A]">Token #{v.token_number} · {v.patient_name}</p>
                    <p className="text-[#64748B]">{v.uhid} · {v.doctor_name}</p>
                  </div>
                  <Badge variant={statusVariant(v.queue_status)}>{v.queue_status}</Badge>
                </Link>
              ))}
            </div>
          </Card>

          <Card className="p-5 text-xs space-y-3">
            <h2 className="text-sm font-semibold text-[#0F172A]">Doctor Quick Actions</h2>
            <div className="grid grid-cols-2 gap-3">
              <Link href="/emr" className="rounded-lg border border-[#E2E8F0] p-3 hover:border-[#2563EB]">
                <p className="font-semibold text-[#0F172A]">Write Prescription</p>
                <p className="mt-0.5 text-[#64748B]">Allergy-checked Rx builder</p>
              </Link>
              <Link href="/laboratory" className="rounded-lg border border-[#E2E8F0] p-3 hover:border-[#2563EB]">
                <p className="font-semibold text-[#0F172A]">Order Lab Test</p>
                <p className="mt-0.5 text-[#64748B]">CBC, HbA1c, Troponin-I</p>
              </Link>
              <Link href="/ipd" className="rounded-lg border border-[#E2E8F0] p-3 hover:border-[#2563EB]">
                <p className="font-semibold text-[#0F172A]">IPD Ward Rounds</p>
                <p className="mt-0.5 text-[#64748B]">Review active admissions</p>
              </Link>
              <Link href="/radiology" className="rounded-lg border border-[#E2E8F0] p-3 hover:border-[#2563EB]">
                <p className="font-semibold text-[#0F172A]">Imaging & Radiology</p>
                <p className="mt-0.5 text-[#64748B]">MRI, CT & X-Ray reports</p>
              </Link>
            </div>
          </Card>
        </div>
      ) : (
        <div className="space-y-4">
          <Card className="p-4 flex items-center justify-between gap-4">
            <span className="text-xs font-semibold text-[#0F172A]">Viewing Patient Portal As:</span>
            <Select value={selectedPatientId} onChange={(e) => setSelectedPatientId(e.target.value)} className="max-w-xs">
              {patients.map((p) => (
                <option key={p.id} value={p.id}>{p.full_name} ({p.uhid})</option>
              ))}
            </Select>
          </Card>

          {patientProfile && (
            <div className="grid gap-4 lg:grid-cols-3 text-xs">
              <Card>
                <CardHeader title="My Appointments" />
                <div className="divide-y divide-[#E2E8F0] px-4">
                  {patientProfile.appointments.map((a: any) => (
                    <div key={a.id} className="py-2.5 flex justify-between">
                      <div>
                        <p className="font-semibold">{a.doctor_name}</p>
                        <p className="text-[#64748B]">{formatDate(a.appointment_date)} · {a.slot_time}</p>
                      </div>
                      <Badge variant={statusVariant(a.status)}>{a.status}</Badge>
                    </div>
                  ))}
                </div>
              </Card>
              <Card>
                <CardHeader title="My Prescriptions & Lab Reports" />
                <div className="divide-y divide-[#E2E8F0] px-4">
                  {patientProfile.prescriptions.map((pr: any) => (
                    <div key={pr.id} className="py-2.5">
                      <p className="font-mono font-semibold text-[#2563EB]">{pr.rx_no}</p>
                      <p className="text-[#64748B]">{pr.doctor_name} · {(pr.items || []).length} medicines</p>
                    </div>
                  ))}
                </div>
              </Card>
              <Card>
                <CardHeader title="My Bills & Payments" />
                <div className="divide-y divide-[#E2E8F0] px-4">
                  {patientProfile.invoices.map((inv: any) => (
                    <div key={inv.id} className="py-2.5 flex justify-between">
                      <span className="font-mono">{inv.invoice_no}</span>
                      <span className="font-mono font-semibold">{formatINR(inv.total_amount)}</span>
                    </div>
                  ))}
                </div>
              </Card>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
