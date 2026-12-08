"use client";

import React, { useEffect, useState } from "react";
import { BedDouble, CheckCircle2, Plus, Sparkles } from "lucide-react";
import { Badge, Button, Card, CardHeader, Input, Modal, Select, statusVariant } from "@/components/ui/primitives";
import { formatINR } from "@/lib/utils";

export default function BedsPage() {
  const [wards, setWards] = useState<any[]>([]);
  const [beds, setBeds] = useState<any[]>([]);
  const [patients, setPatients] = useState<any[]>([]);
  const [doctors, setDoctors] = useState<any[]>([]);

  const [admitBed, setAdmitBed] = useState<any | null>(null);
  const [admitForm, setAdmitForm] = useState({ patientId: "", doctorId: "", admissionType: "ELECTIVE", admissionDiagnosis: "" });
  const [err, setErr] = useState<string | null>(null);

  const load = async () => {
    const [bRes, pRes, dRes] = await Promise.all([
      fetch("/api/v1/beds", { cache: "no-store" }),
      fetch("/api/v1/patients?pageSize=100", { cache: "no-store" }),
      fetch("/api/v1/doctors", { cache: "no-store" }),
    ]);
    if (bRes.ok) {
      const j = await bRes.json();
      setWards(j.data.wards || []);
      setBeds(j.data.beds || []);
    }
    if (pRes.ok) {
      const j = await pRes.json();
      setPatients(j.data.items || []);
      if (!admitForm.patientId && j.data.items?.[0]) setAdmitForm((f) => ({ ...f, patientId: j.data.items[0].id }));
    }
    if (dRes.ok) {
      const j = await dRes.json();
      setDoctors(j.data.doctors || []);
      if (!admitForm.doctorId && j.data.doctors?.[0]) setAdmitForm((f) => ({ ...f, doctorId: j.data.doctors[0].id }));
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleAdmit = async () => {
    if (!admitBed) return;
    setErr(null);
    const res = await fetch("/api/v1/beds", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "ADMIT", bedId: admitBed.id, ...admitForm }),
    });
    const j = await res.json();
    if (!res.ok || !j.ok) {
      setErr(j.error || "Allocation failed");
      return;
    }
    setAdmitBed(null);
    setAdmitForm((f) => ({ ...f, admissionDiagnosis: "" }));
    load();
  };

  const handleSetBedStatus = async (bedId: string, status: string) => {
    await fetch("/api/v1/beds", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "SET_BED_STATUS", bedId, status }),
    });
    load();
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[#0F172A]">Visual Ward & Bed Management</h1>
          <p className="text-xs text-[#64748B]">
            Real-time bed occupancy matrix with transactional locking to prevent double allocation
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs">
          <Badge variant="success">Available: {beds.filter((b) => b.status === "AVAILABLE").length}</Badge>
          <Badge variant="danger">Occupied: {beds.filter((b) => b.status === "OCCUPIED").length}</Badge>
          <Badge variant="warning">Cleaning/Res: {beds.filter((b) => ["CLEANING", "RESERVED"].includes(b.status)).length}</Badge>
        </div>
      </div>

      <div className="space-y-5">
        {wards.map((w) => {
          const wardBeds = beds.filter((b) => b.ward_id === w.id);
          return (
            <Card key={w.id}>
              <CardHeader
                title={`${w.name} (${w.ward_type})`}
                subtitle={`${w.floor} · Base Rate ${formatINR(w.base_charge_per_day)}/day · ${wardBeds.filter((b) => b.status === "AVAILABLE").length}/${wardBeds.length} beds free`}
              />
              <div className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4">
                {wardBeds.map((b) => (
                  <div
                    key={b.id}
                    className={`rounded-xl border p-3.5 text-xs ${
                      b.status === "AVAILABLE"
                        ? "border-emerald-200 bg-emerald-50/40"
                        : b.status === "OCCUPIED"
                        ? "border-red-200 bg-red-50/40"
                        : "border-amber-200 bg-amber-50/40"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-1.5 font-mono font-bold text-[#0F172A]">
                        <BedDouble className="h-4 w-4 text-[#2563EB]" /> {b.bed_number}
                      </span>
                      <Badge variant={statusVariant(b.status)}>{b.status}</Badge>
                    </div>

                    <div className="mt-2 min-h-[36px]">
                      {b.status === "OCCUPIED" ? (
                        <>
                          <p className="font-semibold text-[#0F172A]">{b.patient_name}</p>
                          <p className="text-[11px] text-[#64748B]">{b.admission_no} · {b.uhid}</p>
                        </>
                      ) : (
                        <p className="text-[#64748B]">{formatINR(b.daily_rate)} / day · Ready for action</p>
                      )}
                    </div>

                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {b.status === "AVAILABLE" && (
                        <Button size="sm" onClick={() => setAdmitBed(b)}>
                          <Plus className="h-3 w-3" /> Allocate Bed
                        </Button>
                      )}
                      {b.status === "CLEANING" && (
                        <Button size="sm" variant="outline" onClick={() => handleSetBedStatus(b.id, "AVAILABLE")}>
                          <Sparkles className="h-3 w-3 text-[#16A34A]" /> Mark Clean
                        </Button>
                      )}
                      {b.status === "RESERVED" && (
                        <Button size="sm" variant="outline" onClick={() => handleSetBedStatus(b.id, "AVAILABLE")}>
                          <CheckCircle2 className="h-3 w-3" /> Release
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          );
        })}
      </div>

      <Modal
        open={!!admitBed}
        onClose={() => {
          setAdmitBed(null);
          setErr(null);
        }}
        title={`Allocate Bed ${admitBed?.bed_number} (${admitBed?.ward_name})`}
        subtitle="Creates an IPD admission and atomically locks the bed"
      >
        <div className="space-y-3 text-xs">
          {err && <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-[#DC2626]">{err}</div>}
          <div>
            <label className="mb-1 block font-medium">Patient *</label>
            <Select value={admitForm.patientId} onChange={(e) => setAdmitForm({ ...admitForm, patientId: e.target.value })}>
              {patients.map((p) => (
                <option key={p.id} value={p.id}>{p.full_name} ({p.uhid})</option>
              ))}
            </Select>
          </div>
          <div>
            <label className="mb-1 block font-medium">Attending Doctor *</label>
            <Select value={admitForm.doctorId} onChange={(e) => setAdmitForm({ ...admitForm, doctorId: e.target.value })}>
              {doctors.map((d) => (
                <option key={d.id} value={d.id}>{d.full_name} ({d.department_name})</option>
              ))}
            </Select>
          </div>
          <div>
            <label className="mb-1 block font-medium">Admission Type</label>
            <Select value={admitForm.admissionType} onChange={(e) => setAdmitForm({ ...admitForm, admissionType: e.target.value })}>
              <option value="ELECTIVE">Elective</option>
              <option value="URGENT">Urgent</option>
              <option value="EMERGENCY">Emergency</option>
            </Select>
          </div>
          <div>
            <label className="mb-1 block font-medium">Admission Diagnosis *</label>
            <Input
              value={admitForm.admissionDiagnosis}
              onChange={(e) => setAdmitForm({ ...admitForm, admissionDiagnosis: e.target.value })}
              placeholder="e.g. Acute Coronary Syndrome for monitoring"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setAdmitBed(null)}>Cancel</Button>
            <Button onClick={handleAdmit}>Confirm Bed Allocation</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
