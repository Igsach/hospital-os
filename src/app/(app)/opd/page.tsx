"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Activity, ArrowRight, HeartPulse, Stethoscope } from "lucide-react";
import { Badge, Button, Card, CardHeader, Input, Modal, statusVariant } from "@/components/ui/primitives";
import { formatDateTime } from "@/lib/utils";

export default function OpdPage() {
  const [visits, setVisits] = useState<any[]>([]);
  const [vitalsVisit, setVitalsVisit] = useState<any | null>(null);
  const [vForm, setVForm] = useState({
    bpSystolic: "120",
    bpDiastolic: "80",
    pulse: "76",
    temperatureF: "98.6",
    respiratoryRate: "16",
    spo2: "98",
    heightCm: "168",
    weightKg: "68",
    notes: "",
  });

  const loadOpd = async () => {
    const res = await fetch("/api/v1/opd", { cache: "no-store" });
    if (res.ok) {
      const json = await res.json();
      setVisits(json.data.visits || []);
    }
  };

  useEffect(() => {
    loadOpd();
  }, []);

  const handleSaveVitals = async () => {
    if (!vitalsVisit) return;
    const res = await fetch("/api/v1/opd", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "RECORD_VITALS",
        visitId: vitalsVisit.id,
        patientId: vitalsVisit.patient_id,
        bpSystolic: Number(vForm.bpSystolic),
        bpDiastolic: Number(vForm.bpDiastolic),
        pulse: Number(vForm.pulse),
        temperatureF: Number(vForm.temperatureF),
        respiratoryRate: Number(vForm.respiratoryRate),
        spo2: Number(vForm.spo2),
        heightCm: Number(vForm.heightCm),
        weightKg: Number(vForm.weightKg),
        notes: vForm.notes,
      }),
    });
    if (res.ok) {
      setVitalsVisit(null);
      loadOpd();
    }
  };

  const handleQueueStage = async (visitId: string, queueStatus: string) => {
    const res = await fetch("/api/v1/opd", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "UPDATE_STATUS", visitId, queueStatus }),
    });
    if (res.ok) loadOpd();
  };

  const computedBmi = (() => {
    const h = Number(vForm.heightCm) / 100;
    const w = Number(vForm.weightKg);
    if (!h || !w) return "—";
    return (w / (h * h)).toFixed(1);
  })();

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[#0F172A]">OPD Queue & Triage Vitals</h1>
          <p className="text-xs text-[#64748B]">
            Token management, nursing vitals capture with auto-BMI, and doctor consultation routing
          </p>
        </div>
        <Link href="/appointments">
          <Button size="sm">Manage Appointments & Walk-ins</Button>
        </Link>
      </div>

      <Card className="overflow-hidden">
        <CardHeader title="Active OPD Visit Queue" subtitle="Checked-in and walk-in outpatients ordered by check-in time" />
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-semibold uppercase text-[#64748B]">
                <th className="px-4 py-3">Token / Visit</th>
                <th className="px-4 py-3">Patient</th>
                <th className="px-4 py-3">Consulting Doctor</th>
                <th className="px-4 py-3">Captured Vitals</th>
                <th className="px-4 py-3">Queue Status</th>
                <th className="px-4 py-3">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0] text-xs">
              {visits.map((v) => (
                <tr key={v.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3">
                    <span className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-blue-50 font-mono font-bold text-[#2563EB] mr-2">
                      #{v.token_number}
                    </span>
                    <span className="font-mono font-semibold text-[#0F172A]">{v.visit_no}</span>
                    <p className="text-[11px] text-[#64748B] mt-0.5">{formatDateTime(v.checked_in_at)}</p>
                  </td>
                  <td className="px-4 py-3">
                    <Link href={`/patients/${v.patient_id}`} className="font-semibold text-[#0F172A] hover:text-[#2563EB]">
                      {v.patient_name}
                    </Link>
                    <p className="text-[11px] text-[#64748B]">{v.uhid} · {v.gender} / {v.age_years}y</p>
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-medium text-[#0F172A]">{v.doctor_name}</p>
                    <p className="text-[11px] text-[#64748B]">{v.department_name}</p>
                  </td>
                  <td className="px-4 py-3 font-mono text-[11px]">
                    {v.latest_vitals ? (
                      <div>
                        <span>BP {v.latest_vitals.bp_systolic}/{v.latest_vitals.bp_diastolic}</span> · <span>PR {v.latest_vitals.pulse}</span>
                        <p className="text-[#64748B]">SpO2 {v.latest_vitals.spo2}% · Temp {v.latest_vitals.temperature_f}°F · BMI {v.latest_vitals.bmi}</p>
                      </div>
                    ) : (
                      <span className="text-[#64748B]">Pending vitals</span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <Badge variant={statusVariant(v.queue_status)}>{v.queue_status}</Badge>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Button size="sm" variant="outline" onClick={() => setVitalsVisit(v)}>
                        <HeartPulse className="h-3.5 w-3.5 text-[#DC2626]" /> Vitals
                      </Button>
                      {v.queue_status !== "IN_CONSULTATION" && v.queue_status !== "COMPLETED" && (
                        <Button size="sm" variant="outline" onClick={() => handleQueueStage(v.id, "IN_CONSULTATION")}>
                          <Stethoscope className="h-3.5 w-3.5 text-[#2563EB]" /> Send to Doctor
                        </Button>
                      )}
                      <Link href={`/emr?patientId=${v.patient_id}&visitId=${v.id}`}>
                        <Button size="sm">
                          Open EMR <ArrowRight className="h-3 w-3" />
                        </Button>
                      </Link>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Modal
        open={!!vitalsVisit}
        onClose={() => setVitalsVisit(null)}
        title={`Record Triage Vitals · ${vitalsVisit?.patient_name}`}
        subtitle={`Visit ${vitalsVisit?.visit_no} · Token #${vitalsVisit?.token_number}`}
      >
        <div className="space-y-4 text-xs">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="mb-1 block font-medium">BP Systolic (mmHg)</label>
              <Input type="number" value={vForm.bpSystolic} onChange={(e) => setVForm({ ...vForm, bpSystolic: e.target.value })} />
            </div>
            <div>
              <label className="mb-1 block font-medium">BP Diastolic (mmHg)</label>
              <Input type="number" value={vForm.bpDiastolic} onChange={(e) => setVForm({ ...vForm, bpDiastolic: e.target.value })} />
            </div>
            <div>
              <label className="mb-1 block font-medium">Pulse (bpm)</label>
              <Input type="number" value={vForm.pulse} onChange={(e) => setVForm({ ...vForm, pulse: e.target.value })} />
            </div>
            <div>
              <label className="mb-1 block font-medium">Temp (°F)</label>
              <Input type="number" step="0.1" value={vForm.temperatureF} onChange={(e) => setVForm({ ...vForm, temperatureF: e.target.value })} />
            </div>
            <div>
              <label className="mb-1 block font-medium">Resp. Rate (/min)</label>
              <Input type="number" value={vForm.respiratoryRate} onChange={(e) => setVForm({ ...vForm, respiratoryRate: e.target.value })} />
            </div>
            <div>
              <label className="mb-1 block font-medium">SpO2 (%)</label>
              <Input type="number" value={vForm.spo2} onChange={(e) => setVForm({ ...vForm, spo2: e.target.value })} />
            </div>
            <div>
              <label className="mb-1 block font-medium">Height (cm)</label>
              <Input type="number" value={vForm.heightCm} onChange={(e) => setVForm({ ...vForm, heightCm: e.target.value })} />
            </div>
            <div>
              <label className="mb-1 block font-medium">Weight (kg)</label>
              <Input type="number" value={vForm.weightKg} onChange={(e) => setVForm({ ...vForm, weightKg: e.target.value })} />
            </div>
          </div>

          <div className="flex items-center justify-between rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2">
            <span className="font-medium text-[#64748B]">Calculated BMI</span>
            <span className="font-mono text-sm font-bold text-[#2563EB]">{computedBmi} kg/m²</span>
          </div>

          <div>
            <label className="mb-1 block font-medium">Nursing Notes</label>
            <Input value={vForm.notes} onChange={(e) => setVForm({ ...vForm, notes: e.target.value })} placeholder="Patient comfortable, oriented..." />
          </div>

          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setVitalsVisit(null)}>Cancel</Button>
            <Button onClick={handleSaveVitals}>
              <Activity className="h-4 w-4" /> Save Vitals
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
