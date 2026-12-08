"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Badge, Button, Card, CardHeader, statusVariant } from "@/components/ui/primitives";
import { formatDate, formatDateTime } from "@/lib/utils";

type ModuleKey =
  | "nursing"
  | "radiology"
  | "ot"
  | "icu"
  | "inventory"
  | "procurement"
  | "ambulance"
  | "blood_bank"
  | "documents";

export function OperationsModuleView({ moduleKey }: { moduleKey: ModuleKey }) {
  const [ops, setOps] = useState<any>(null);
  const [bedsData, setBedsData] = useState<any>(null);
  const [opdData, setOpdData] = useState<any>(null);
  const [pharmaData, setPharmaData] = useState<any>(null);

  useEffect(() => {
    Promise.all([
      fetch("/api/v1/operations?section=all", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)),
      fetch("/api/v1/beds", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)),
      fetch("/api/v1/opd", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)),
      fetch("/api/v1/pharmacy", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)),
    ]).then(([o, b, op, ph]) => {
      if (o?.ok) setOps(o.data);
      if (b?.ok) setBedsData(b.data);
      if (op?.ok) setOpdData(op.data);
      if (ph?.ok) setPharmaData(ph.data);
    });
  }, []);

  if (moduleKey === "radiology") {
    return (
      <div className="space-y-5">
        <div>
          <h1 className="text-xl font-bold text-[#0F172A]">Radiology & Imaging (PACS/DICOM Ready)</h1>
          <p className="text-xs text-[#64748B]">X-Ray, CT, MRI & Ultrasound orders, technician assignment & radiologist reports</p>
        </div>
        <Card>
          <CardHeader title="Imaging Orders Queue" />
          <div className="divide-y divide-[#E2E8F0] px-5 text-xs">
            {(ops?.radiology || []).map((r: any) => (
              <div key={r.id} className="flex items-center justify-between py-3">
                <div>
                  <p className="font-semibold text-[#0F172A]">{r.order_no} · {r.modality} — {r.study_name}</p>
                  <p className="text-[#64748B]">{r.patient_name} ({r.uhid}) · Tech: {r.technician_name} · Radiologist: {r.radiologist_name}</p>
                </div>
                <Badge variant={statusVariant(r.status)}>{r.status}</Badge>
              </div>
            ))}
          </div>
        </Card>
      </div>
    );
  }

  if (moduleKey === "ot") {
    return (
      <div className="space-y-5">
        <div>
          <h1 className="text-xl font-bold text-[#0F172A]">Operation Theatre (OT) Scheduling</h1>
          <p className="text-xs text-[#64748B]">OT rooms, surgery booking, surgeon/anesthetist assignment & pre-op safety checklist</p>
        </div>
        <Card>
          <CardHeader title="Scheduled Surgical Procedures" />
          <div className="divide-y divide-[#E2E8F0] px-5 text-xs">
            {(ops?.ot || []).map((o: any) => (
              <div key={o.id} className="flex items-center justify-between py-3">
                <div>
                  <p className="font-semibold text-[#0F172A]">{o.ot_room} · {o.procedure_name}</p>
                  <p className="text-[#64748B]">{o.patient_name} ({o.uhid}) · Surgeon: {o.surgeon_name} · Anesthetist: {o.anesthetist_name}</p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant={o.checklist_completed ? "success" : "warning"}>
                    {o.checklist_completed ? "WHO Checklist Done" : "Checklist Pending"}
                  </Badge>
                  <Badge variant={statusVariant(o.status)}>{o.status}</Badge>
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>
    );
  }

  if (moduleKey === "icu" || moduleKey === "nursing") {
    const admissions = bedsData?.admissions || [];
    const visits = opdData?.visits || [];
    return (
      <div className="space-y-5">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold text-[#0F172A]">
              {moduleKey === "icu" ? "Intensive Care Unit (ICU) Monitoring" : "Nursing Station & Vitals Workbench"}
            </h1>
            <p className="text-xs text-[#64748B]">
              {moduleKey === "icu"
                ? "Critical care bed occupancy, patient monitoring & shift handover"
                : "Assigned IPD patients, OPD triage vitals queue & bedside care"}
            </p>
          </div>
          <Link href="/opd">
            <Button size="sm">Capture OPD Vitals</Button>
          </Link>
        </div>

        <div className="grid gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader title={moduleKey === "icu" ? "ICU & Critical Beds" : "Active IPD Nursing Assignments"} />
            <div className="divide-y divide-[#E2E8F0] px-5 text-xs">
              {admissions
                .filter((a: any) => (moduleKey === "icu" ? String(a.ward_name).includes("ICU") : true))
                .map((a: any) => (
                  <div key={a.id} className="flex items-center justify-between py-3">
                    <div>
                      <p className="font-semibold text-[#0F172A]">{a.patient_name} ({a.ward_name} · {a.bed_number})</p>
                      <p className="text-[#64748B]">{a.admission_diagnosis} · {a.doctor_name}</p>
                    </div>
                    <Badge variant={statusVariant(a.status)}>{a.status}</Badge>
                  </div>
                ))}
            </div>
          </Card>

          <Card>
            <CardHeader title="Recent Captured Vitals" />
            <div className="divide-y divide-[#E2E8F0] px-5 text-xs">
              {visits.slice(0, 6).map((v: any) => (
                <div key={v.id} className="flex items-center justify-between py-2.5">
                  <div>
                    <p className="font-semibold text-[#0F172A]">{v.patient_name}</p>
                    <p className="font-mono text-[11px] text-[#64748B]">
                      {v.latest_vitals ? `BP ${v.latest_vitals.bp_systolic}/${v.latest_vitals.bp_diastolic} · SpO2 ${v.latest_vitals.spo2}% · PR ${v.latest_vitals.pulse}` : "Vitals pending"}
                    </p>
                  </div>
                  <Badge variant={statusVariant(v.queue_status)}>{v.queue_status}</Badge>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>
    );
  }

  if (moduleKey === "inventory" || moduleKey === "procurement") {
    return (
      <div className="space-y-5">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold text-[#0F172A]">
              {moduleKey === "inventory" ? "Hospital Inventory & Stock Control" : "Purchase Orders & Vendor Management"}
            </h1>
            <p className="text-xs text-[#64748B]">Central store stock levels, supplier GSTIN directory & reorder tracking</p>
          </div>
          <Link href="/pharmacy">
            <Button size="sm">Open Pharmacy FEFO Stock</Button>
          </Link>
        </div>

        <div className="grid gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader title="Approved Suppliers & Vendors" />
            <div className="divide-y divide-[#E2E8F0] px-5 text-xs">
              {(ops?.suppliers || []).map((s: any) => (
                <div key={s.id} className="py-3">
                  <p className="font-semibold text-[#0F172A]">{s.name} ({s.code})</p>
                  <p className="text-[#64748B]">GSTIN: {s.gstin} · Contact: {s.contact_person} ({s.phone})</p>
                </div>
              ))}
            </div>
          </Card>

          <Card>
            <CardHeader title="Stock Reorder Watchlist" />
            <div className="divide-y divide-[#E2E8F0] px-5 text-xs">
              {(pharmaData?.medicines || []).map((m: any) => (
                <div key={m.id} className="flex items-center justify-between py-2.5">
                  <div>
                    <p className="font-semibold text-[#0F172A]">{m.name}</p>
                    <p className="text-[#64748B]">{m.sku} · Reorder at {m.reorder_level}</p>
                  </div>
                  <Badge variant={m.available_stock <= m.reorder_level ? "warning" : "success"}>
                    {m.available_stock} {m.unit}
                  </Badge>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>
    );
  }

  if (moduleKey === "ambulance") {
    return (
      <div className="space-y-5">
        <div>
          <h1 className="text-xl font-bold text-[#0F172A]">Ambulance & Emergency Fleet Dispatch</h1>
          <p className="text-xs text-[#64748B]">ALS/BLS fleet availability, driver assignment & live dispatch status</p>
        </div>
        <Card>
          <CardHeader title="Fleet Status" />
          <div className="divide-y divide-[#E2E8F0] px-5 text-xs">
            {(ops?.ambulance || []).map((a: any) => (
              <div key={a.id} className="flex items-center justify-between py-3">
                <div>
                  <p className="font-mono font-semibold text-[#0F172A]">{a.vehicle_no} · Driver: {a.driver_name}</p>
                  <p className="text-[#64748B]">Location: {a.pickup_location} · {a.patient_name || "Standby"}</p>
                </div>
                <Badge variant={statusVariant(a.status)}>{a.status}</Badge>
              </div>
            ))}
          </div>
        </Card>
      </div>
    );
  }

  if (moduleKey === "blood_bank") {
    return (
      <div className="space-y-5">
        <div>
          <h1 className="text-xl font-bold text-[#0F172A]">Blood Bank & Component Inventory</h1>
          <p className="text-xs text-[#64748B]">Component bags (PRBC, FFP, Whole Blood), donor traceability & expiry tracking</p>
        </div>
        <Card>
          <CardHeader title="Available Blood Units" />
          <div className="divide-y divide-[#E2E8F0] px-5 text-xs">
            {(ops?.bloodBank || []).map((b: any) => (
              <div key={b.id} className="flex items-center justify-between py-3">
                <div>
                  <p className="font-semibold text-[#0F172A]">{b.bag_number} · Blood Group <span className="text-[#DC2626]">{b.blood_group}</span> ({b.component})</p>
                  <p className="text-[#64748B]">Donor: {b.donor_name} · Collected {formatDate(b.collection_date)} · Exp {formatDate(b.expiry_date)}</p>
                </div>
                <Badge variant={statusVariant(b.status)}>{b.status}</Badge>
              </div>
            ))}
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-[#0F172A]">Clinical & Statutory Document Vault</h1>
        <p className="text-xs text-[#64748B]">Consents, discharge summaries, lab PDFs, NABH records & clinical certificates</p>
      </div>
      <Card className="p-5 text-xs text-[#64748B]">
        Document repository connected to Patient 360° profiles, EMR prescriptions, and Lab LIS reports. Use Patient Profile or EMR to generate and print clinical PDFs.
      </Card>
    </div>
  );
}
