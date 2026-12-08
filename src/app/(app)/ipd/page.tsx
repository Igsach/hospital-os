"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Building2, LogOut } from "lucide-react";
import { Badge, Button, Card, CardHeader, Input, Modal, statusVariant } from "@/components/ui/primitives";
import { formatDateTime, formatINR } from "@/lib/utils";

export default function IpdPage() {
  const [admissions, setAdmissions] = useState<any[]>([]);
  const [dischargeAdm, setDischargeAdm] = useState<any | null>(null);
  const [dForm, setDForm] = useState({ finalDiagnosis: "", hospitalCourse: "", followUpInstructions: "" });

  const load = async () => {
    const res = await fetch("/api/v1/beds", { cache: "no-store" });
    if (res.ok) {
      const json = await res.json();
      setAdmissions(json.data.admissions || []);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleDischarge = async () => {
    if (!dischargeAdm) return;
    const res = await fetch("/api/v1/beds", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "DISCHARGE",
        admissionId: dischargeAdm.id,
        ...dForm,
      }),
    });
    if (res.ok) {
      setDischargeAdm(null);
      load();
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[#0F172A]">IPD Admissions & Discharge Management</h1>
          <p className="text-xs text-[#64748B]">Inpatient census, clinical progress, bed rates & discharge summary workflow</p>
        </div>
        <Link href="/beds">
          <Button size="sm">
            <Building2 className="h-3.5 w-3.5" /> Allocate New Admission
          </Button>
        </Link>
      </div>

      <Card className="overflow-hidden">
        <CardHeader title="Inpatient Admissions Register" />
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-semibold uppercase text-[#64748B]">
                <th className="px-4 py-3">Admission #</th>
                <th className="px-4 py-3">Patient</th>
                <th className="px-4 py-3">Ward / Bed</th>
                <th className="px-4 py-3">Attending Doctor</th>
                <th className="px-4 py-3">Diagnosis</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0] text-xs">
              {admissions.map((ad) => (
                <tr key={ad.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3">
                    <p className="font-mono font-semibold text-[#2563EB]">{ad.admission_no}</p>
                    <p className="text-[11px] text-[#64748B]">{formatDateTime(ad.admitted_at)}</p>
                  </td>
                  <td className="px-4 py-3">
                    <Link href={`/patients/${ad.patient_id}`} className="font-semibold text-[#0F172A] hover:text-[#2563EB]">
                      {ad.patient_name}
                    </Link>
                    <p className="text-[11px] text-[#64748B]">{ad.uhid} · {ad.gender} / {ad.age_years}y</p>
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-medium text-[#0F172A]">{ad.ward_name} · {ad.bed_number}</p>
                    <p className="text-[11px] text-[#64748B]">{formatINR(ad.daily_rate)}/day</p>
                  </td>
                  <td className="px-4 py-3 text-[#0F172A]">{ad.doctor_name}</td>
                  <td className="px-4 py-3 text-[#64748B] max-w-xs truncate">{ad.admission_diagnosis}</td>
                  <td className="px-4 py-3">
                    <Badge variant={statusVariant(ad.status)}>{ad.status}</Badge>
                  </td>
                  <td className="px-4 py-3">
                    {ad.status === "ADMITTED" && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setDischargeAdm(ad);
                          setDForm({
                            finalDiagnosis: ad.admission_diagnosis || "",
                            hospitalCourse: "Patient responded well to inpatient care and is hemodynamically stable.",
                            followUpInstructions: "Review in OPD after 7 days.",
                          });
                        }}
                      >
                        <LogOut className="h-3.5 w-3.5 text-[#16A34A]" /> Discharge
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Modal
        open={!!dischargeAdm}
        onClose={() => setDischargeAdm(null)}
        title={`Discharge Summary · ${dischargeAdm?.admission_no}`}
        subtitle={`${dischargeAdm?.patient_name} · Releases Bed ${dischargeAdm?.bed_number} to Cleaning`}
      >
        <div className="space-y-3 text-xs">
          <div>
            <label className="mb-1 block font-medium">Final Diagnosis *</label>
            <Input value={dForm.finalDiagnosis} onChange={(e) => setDForm({ ...dForm, finalDiagnosis: e.target.value })} />
          </div>
          <div>
            <label className="mb-1 block font-medium">Hospital Course</label>
            <Input value={dForm.hospitalCourse} onChange={(e) => setDForm({ ...dForm, hospitalCourse: e.target.value })} />
          </div>
          <div>
            <label className="mb-1 block font-medium">Follow-up Instructions</label>
            <Input value={dForm.followUpInstructions} onChange={(e) => setDForm({ ...dForm, followUpInstructions: e.target.value })} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setDischargeAdm(null)}>Cancel</Button>
            <Button onClick={handleDischarge}>Finalize Discharge</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
