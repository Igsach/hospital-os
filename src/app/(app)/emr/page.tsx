"use client";

import React, { useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, FileHeart, Pill, Plus, Printer, Trash2 } from "lucide-react";
import { Badge, Button, Card, CardHeader, Input, Select } from "@/components/ui/primitives";
import { formatDate } from "@/lib/utils";

interface RxItem {
  medicineId: string;
  medicineName: string;
  genericName: string;
  strength: string;
  dosage: string;
  frequency: string;
  durationDays: number;
  route: string;
  quantity: number;
  foodTiming: string;
  instructions: string;
}

const RX_TEMPLATES: Record<string, RxItem[]> = {
  HYPERTENSION: [
    {
      medicineId: "",
      medicineName: "Telma 40",
      genericName: "Telmisartan",
      strength: "40 mg",
      dosage: "1 Tablet",
      frequency: "1-0-0 (OD)",
      durationDays: 30,
      route: "Oral",
      quantity: 30,
      foodTiming: "After Food",
      instructions: "Take every morning at 8 AM",
    },
  ],
  FEVER_URI: [
    {
      medicineId: "",
      medicineName: "Dolo 650",
      genericName: "Paracetamol",
      strength: "650 mg",
      dosage: "1 Tablet",
      frequency: "1-1-1 (TDS)",
      durationDays: 5,
      route: "Oral",
      quantity: 15,
      foodTiming: "After Food",
      instructions: "Take if temperature > 100°F",
    },
    {
      medicineId: "",
      medicineName: "Pan-D Capsule",
      genericName: "Pantoprazole + Domperidone",
      strength: "40 mg",
      dosage: "1 Capsule",
      frequency: "1-0-0 (OD)",
      durationDays: 5,
      route: "Oral",
      quantity: 5,
      foodTiming: "Before Food",
      instructions: "Before breakfast",
    },
  ],
};

export default function EmrPage() {
  const [patients, setPatients] = useState<any[]>([]);
  const [doctors, setDoctors] = useState<any[]>([]);
  const [medicines, setMedicines] = useState<any[]>([]);
  const [prescriptions, setPrescriptions] = useState<any[]>([]);
  const [selectedRxPreview, setSelectedRxPreview] = useState<any | null>(null);
  const [allergyAlerts, setAllergyAlerts] = useState<string[]>([]);
  const [savedBanner, setSavedBanner] = useState<string | null>(null);

  const [patientId, setPatientId] = useState("");
  const [doctorId, setDoctorId] = useState("");
  const [chiefComplaints, setChiefComplaints] = useState("");
  const [examinationFindings, setExaminationFindings] = useState("");
  const [icd10Code, setIcd10Code] = useState("I10");
  const [diagnosisDescription, setDiagnosisDescription] = useState("");
  const [treatmentPlan, setTreatmentPlan] = useState("");
  const [followUpDate, setFollowUpDate] = useState("");
  const [rxItems, setRxItems] = useState<RxItem[]>([
    {
      medicineId: "",
      medicineName: "Dolo 650",
      genericName: "Paracetamol",
      strength: "650 mg",
      dosage: "1 Tablet",
      frequency: "1-0-1 (BD)",
      durationDays: 5,
      route: "Oral",
      quantity: 10,
      foodTiming: "After Food",
      instructions: "Take after meals",
    },
  ]);

  const loadAll = async () => {
    const [emrRes, patRes, docRes] = await Promise.all([
      fetch("/api/v1/emr", { cache: "no-store" }),
      fetch("/api/v1/patients?pageSize=100", { cache: "no-store" }),
      fetch("/api/v1/doctors", { cache: "no-store" }),
    ]);

    if (emrRes.ok) {
      const j = await emrRes.json();
      setMedicines(j.data.medicines || []);
      setPrescriptions(j.data.prescriptions || []);
      if (!selectedRxPreview && j.data.prescriptions?.[0]) {
        setSelectedRxPreview(j.data.prescriptions[0]);
      }
    }
    if (patRes.ok) {
      const j = await patRes.json();
      setPatients(j.data.items || []);
      if (!patientId && j.data.items?.[0]) setPatientId(j.data.items[0].id);
    }
    if (docRes.ok) {
      const j = await docRes.json();
      setDoctors(j.data.doctors || []);
      if (!doctorId && j.data.doctors?.[0]) setDoctorId(j.data.doctors[0].id);
    }
  };

  useEffect(() => {
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const activePatient = patients.find((p) => p.id === patientId);

  const handleSaveConsultation = async () => {
    setSavedBanner(null);
    setAllergyAlerts([]);
    const res = await fetch("/api/v1/emr", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        patientId,
        doctorId,
        chiefComplaints: chiefComplaints || "Routine outpatient review",
        examinationFindings,
        icd10Code,
        diagnosisDescription,
        treatmentPlan,
        followUpDate: followUpDate || null,
        items: rxItems,
      }),
    });
    const json = await res.json();
    if (res.ok && json.ok) {
      setAllergyAlerts(json.data.allergyAlerts || []);
      setSavedBanner(`Signed Consultation & Prescription ${json.data.prescription?.rx_no || ""} saved.`);
      setChiefComplaints("");
      setDiagnosisDescription("");
      loadAll();
    }
  };

  const handlePickMedicine = (idx: number, medId: string) => {
    const med = medicines.find((m) => m.id === medId);
    if (!med) return;
    setRxItems((prev) =>
      prev.map((item, i) =>
        i === idx
          ? {
              ...item,
              medicineId: med.id,
              medicineName: med.name,
              genericName: med.generic_name,
              strength: med.strength || "",
            }
          : item
      )
    );
  };

  return (
    <div className="space-y-5">
      <div className="no-print flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[#0F172A]">EMR / EHR & Prescription Builder</h1>
          <p className="text-xs text-[#64748B]">
            Clinical notes, ICD-10 diagnosis, allergy cross-checks, digital doctor sign-off & printable Rx
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => setRxItems(RX_TEMPLATES.HYPERTENSION)}>
            Template: Hypertension
          </Button>
          <Button variant="outline" size="sm" onClick={() => setRxItems(RX_TEMPLATES.FEVER_URI)}>
            Template: Fever / URI
          </Button>
        </div>
      </div>

      {savedBanner && (
        <div className="no-print flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-[#16A34A]">
          <CheckCircle2 className="h-4 w-4" /> {savedBanner}
        </div>
      )}

      {allergyAlerts.length > 0 && (
        <div className="no-print rounded-lg border border-red-300 bg-red-50 px-4 py-3 text-xs text-[#DC2626]">
          <p className="font-bold flex items-center gap-1.5">
            <AlertTriangle className="h-4 w-4" /> Clinical Allergy Alert Triggered
          </p>
          <ul className="mt-1 list-disc pl-5">
            {allergyAlerts.map((a, i) => (
              <li key={i}>{a}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="grid gap-5 xl:grid-cols-12">
        {/* Left: Clinical Encounter & Prescription Builder */}
        <Card className="no-print xl:col-span-7 p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3">
            <div className="flex items-center gap-2">
              <FileHeart className="h-4 w-4 text-[#2563EB]" />
              <h2 className="text-sm font-semibold text-[#0F172A]">New Clinical Encounter & Rx</h2>
            </div>
            {activePatient?.allergies_summary && activePatient.allergies_summary !== "None Known" && (
              <Badge variant="danger">
                <AlertTriangle className="h-3 w-3" /> Allergy: {activePatient.allergies_summary}
              </Badge>
            )}
          </div>

          <div className="grid gap-3 sm:grid-cols-2 text-xs">
            <div>
              <label className="mb-1 block font-medium">Patient *</label>
              <Select value={patientId} onChange={(e) => setPatientId(e.target.value)}>
                {patients.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.full_name} ({p.uhid})
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <label className="mb-1 block font-medium">Prescribing Doctor *</label>
              <Select value={doctorId} onChange={(e) => setDoctorId(e.target.value)}>
                {doctors.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.full_name} ({d.department_name})
                  </option>
                ))}
              </Select>
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block font-medium">Chief Complaints *</label>
              <Input value={chiefComplaints} onChange={(e) => setChiefComplaints(e.target.value)} placeholder="e.g. Fever since 3 days, mild cough" />
            </div>
            <div>
              <label className="mb-1 block font-medium">ICD-10 Code</label>
              <Input value={icd10Code} onChange={(e) => setIcd10Code(e.target.value)} placeholder="e.g. J06.9" />
            </div>
            <div>
              <label className="mb-1 block font-medium">Provisional / Confirmed Diagnosis</label>
              <Input value={diagnosisDescription} onChange={(e) => setDiagnosisDescription(e.target.value)} placeholder="e.g. Acute Upper Respiratory Infection" />
            </div>
            <div>
              <label className="mb-1 block font-medium">Examination Findings</label>
              <Input value={examinationFindings} onChange={(e) => setExaminationFindings(e.target.value)} placeholder="Vitals stable, chest clear" />
            </div>
            <div>
              <label className="mb-1 block font-medium">Follow-up Date</label>
              <Input type="date" value={followUpDate} onChange={(e) => setFollowUpDate(e.target.value)} />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block font-medium">Treatment Plan & Advice</label>
              <Input value={treatmentPlan} onChange={(e) => setTreatmentPlan(e.target.value)} placeholder="Hydration, rest, review with CBC if fever persists" />
            </div>
          </div>

          {/* Rx Items */}
          <div className="border-t border-[#E2E8F0] pt-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#64748B] flex items-center gap-1.5">
                <Pill className="h-3.5 w-3.5 text-[#16A34A]" /> Prescription Medications
              </h3>
              <Button
                size="sm"
                variant="outline"
                onClick={() =>
                  setRxItems((prev) => [
                    ...prev,
                    {
                      medicineId: "",
                      medicineName: "",
                      genericName: "",
                      strength: "",
                      dosage: "1 Tablet",
                      frequency: "1-0-1 (BD)",
                      durationDays: 5,
                      route: "Oral",
                      quantity: 10,
                      foodTiming: "After Food",
                      instructions: "",
                    },
                  ])
                }
              >
                <Plus className="h-3.5 w-3.5" /> Add Medicine
              </Button>
            </div>

            {rxItems.map((item, idx) => (
              <div key={idx} className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3 space-y-2 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-[11px] font-medium text-[#64748B]">Select from Master or Type</label>
                    <Select value={item.medicineId} onChange={(e) => handlePickMedicine(idx, e.target.value)}>
                      <option value="">-- Pick Pharmacy Medicine --</option>
                      {medicines.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name} ({m.generic_name} · {m.strength})
                        </option>
                      ))}
                    </Select>
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-medium text-[#64748B]">Medicine Name</label>
                    <Input
                      value={item.medicineName}
                      onChange={(e) => setRxItems((p) => p.map((x, i) => (i === idx ? { ...x, medicineName: e.target.value } : x)))}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-medium text-[#64748B]">Frequency</label>
                    <Select
                      value={item.frequency}
                      onChange={(e) => setRxItems((p) => p.map((x, i) => (i === idx ? { ...x, frequency: e.target.value } : x)))}
                    >
                      <option value="1-0-0 (OD)">1-0-0 (OD)</option>
                      <option value="1-0-1 (BD)">1-0-1 (BD)</option>
                      <option value="1-1-1 (TDS)">1-1-1 (TDS)</option>
                      <option value="0-0-1 (HS)">0-0-1 (HS)</option>
                      <option value="SOS">SOS</option>
                    </Select>
                  </div>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 items-end">
                  <div>
                    <label className="mb-1 block text-[11px] font-medium text-[#64748B]">Dosage</label>
                    <Input value={item.dosage} onChange={(e) => setRxItems((p) => p.map((x, i) => (i === idx ? { ...x, dosage: e.target.value } : x)))} />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-medium text-[#64748B]">Days</label>
                    <Input
                      type="number"
                      value={item.durationDays}
                      onChange={(e) => setRxItems((p) => p.map((x, i) => (i === idx ? { ...x, durationDays: Number(e.target.value) } : x)))}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-medium text-[#64748B]">Qty</label>
                    <Input
                      type="number"
                      value={item.quantity}
                      onChange={(e) => setRxItems((p) => p.map((x, i) => (i === idx ? { ...x, quantity: Number(e.target.value) } : x)))}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-medium text-[#64748B]">Timing</label>
                    <Select
                      value={item.foodTiming}
                      onChange={(e) => setRxItems((p) => p.map((x, i) => (i === idx ? { ...x, foodTiming: e.target.value } : x)))}
                    >
                      <option value="After Food">After Food</option>
                      <option value="Before Food">Before Food</option>
                      <option value="Empty Stomach">Empty Stomach</option>
                    </Select>
                  </div>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="text-[#DC2626]"
                    onClick={() => setRxItems((p) => p.filter((_, i) => i !== idx))}
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Remove
                  </Button>
                </div>
              </div>
            ))}
          </div>

          <div className="flex justify-end pt-2">
            <Button onClick={handleSaveConsultation}>Sign & Issue Prescription</Button>
          </div>
        </Card>

        {/* Right: Printable Prescription Preview & History */}
        <div className="xl:col-span-5 space-y-4">
          {selectedRxPreview && (
            <Card className="p-5">
              <div className="no-print flex items-center justify-between border-b border-[#E2E8F0] pb-3 mb-4">
                <span className="text-xs font-semibold text-[#0F172A]">Printable Rx Preview</span>
                <Button size="sm" variant="outline" onClick={() => window.print()}>
                  <Printer className="h-3.5 w-3.5" /> Print / PDF
                </Button>
              </div>

              <div className="space-y-3 text-xs">
                <div className="flex items-start justify-between border-b border-[#E2E8F0] pb-3">
                  <div>
                    <p className="text-sm font-bold text-[#0F172A]">Aarogya Medicity Hospital</p>
                    <p className="text-[11px] text-[#64748B]">Indiranagar, Bengaluru · HFR IN2910004821</p>
                  </div>
                  <div className="text-right">
                    <p className="font-mono font-bold text-[#2563EB]">{selectedRxPreview.rx_no}</p>
                    <p className="text-[11px] text-[#64748B]">{formatDate(selectedRxPreview.created_at)}</p>
                  </div>
                </div>

                <div className="flex justify-between rounded-lg bg-[#F8FAFC] p-2.5">
                  <div>
                    <p className="font-semibold text-[#0F172A]">{selectedRxPreview.patient_name}</p>
                    <p className="text-[11px] text-[#64748B]">UHID: {selectedRxPreview.uhid}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-semibold text-[#0F172A]">{selectedRxPreview.doctor_name}</p>
                    <p className="text-[11px] text-[#64748B]">Reg: {selectedRxPreview.registration_number}</p>
                  </div>
                </div>

                <div>
                  <p className="mb-1.5 font-bold text-[#0F172A]">Rx</p>
                  <div className="divide-y divide-[#E2E8F0] border-y border-[#E2E8F0]">
                    {(selectedRxPreview.items || []).map((it: any) => (
                      <div key={it.id} className="py-2 flex justify-between">
                        <div>
                          <p className="font-semibold text-[#0F172A]">{it.medicine_name} {it.strength}</p>
                          <p className="text-[11px] text-[#64748B]">{it.generic_name} · {it.route} · {it.food_timing}</p>
                        </div>
                        <div className="text-right font-mono">
                          <p>{it.frequency}</p>
                          <p className="text-[11px] text-[#64748B]">{it.duration_days} days (Qty {it.quantity})</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="pt-4 flex items-center justify-between text-[11px] text-[#64748B]">
                  <span>Digitally Signed · {selectedRxPreview.doctor_name}</span>
                  <Badge variant="success">Verified Rx</Badge>
                </div>
              </div>
            </Card>
          )}

          <Card className="no-print">
            <CardHeader title="Recent Issued Prescriptions" />
            <div className="divide-y divide-[#E2E8F0] px-4 max-h-64 overflow-y-auto text-xs">
              {prescriptions.map((pr) => (
                <button
                  key={pr.id}
                  type="button"
                  onClick={() => setSelectedRxPreview(pr)}
                  className="flex w-full items-center justify-between py-2.5 text-left hover:bg-slate-50 cursor-pointer"
                >
                  <div>
                    <p className="font-mono font-semibold text-[#2563EB]">{pr.rx_no}</p>
                    <p className="text-[#0F172A]">{pr.patient_name}</p>
                  </div>
                  <span className="text-[#64748B]">{pr.doctor_name}</span>
                </button>
              ))}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
