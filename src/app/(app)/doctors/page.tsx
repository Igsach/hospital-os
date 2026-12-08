"use client";

import React, { useEffect, useState } from "react";
import { Award, Plus, Stethoscope } from "lucide-react";
import { Badge, Button, Card, CardHeader, Input, Modal, Select, statusVariant } from "@/components/ui/primitives";
import { formatINR } from "@/lib/utils";

export default function DoctorsPage() {
  const [doctors, setDoctors] = useState<any[]>([]);
  const [departments, setDepartments] = useState<any[]>([]);
  const [addOpen, setAddOpen] = useState(false);
  const [form, setForm] = useState({
    fullName: "",
    registrationNumber: "",
    hprId: "",
    qualification: "MBBS, MD",
    specialization: "",
    departmentId: "",
    experienceYears: "8",
    consultationFee: "700",
    phone: "",
    email: "",
  });

  const load = async () => {
    const res = await fetch("/api/v1/doctors", { cache: "no-store" });
    if (res.ok) {
      const json = await res.json();
      setDoctors(json.data.doctors || []);
      setDepartments(json.data.departments || []);
      if (!form.departmentId && json.data.departments?.[0]) {
        setForm((f) => ({ ...f, departmentId: json.data.departments[0].id }));
      }
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleCreate = async () => {
    const res = await fetch("/api/v1/doctors", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...form,
        experienceYears: Number(form.experienceYears),
        consultationFee: Number(form.consultationFee),
      }),
    });
    if (res.ok) {
      setAddOpen(false);
      load();
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[#0F172A]">Doctor Directory & Schedules</h1>
          <p className="text-xs text-[#64748B]">Specialist profiles, NMC/HPR credentials, OPD availability & performance</p>
        </div>
        <Button size="sm" onClick={() => setAddOpen(true)}>
          <Plus className="h-3.5 w-3.5" /> Add Doctor
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {doctors.map((d) => (
          <Card key={d.id} className="p-5">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-[#2563EB]">
                  <Stethoscope className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-[#0F172A]">{d.full_name}</h2>
                  <p className="text-xs text-[#64748B]">{d.qualification}</p>
                </div>
              </div>
              <Badge variant={statusVariant(d.status)}>{d.status}</Badge>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-2 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-xs">
              <div>
                <p className="text-[10px] uppercase text-[#64748B]">Department</p>
                <p className="font-semibold text-[#0F172A]">{d.department_name}</p>
              </div>
              <div>
                <p className="text-[10px] uppercase text-[#64748B]">Specialty</p>
                <p className="font-semibold text-[#0F172A] truncate">{d.specialization}</p>
              </div>
              <div>
                <p className="text-[10px] uppercase text-[#64748B]">Reg / HPR ID</p>
                <p className="font-mono text-[#0F172A]">{d.registration_number}</p>
              </div>
              <div>
                <p className="text-[10px] uppercase text-[#64748B]">Consult Fee</p>
                <p className="font-mono font-semibold text-[#16A34A]">{formatINR(d.consultation_fee)}</p>
              </div>
            </div>

            <div className="mt-3 flex items-center justify-between text-xs text-[#64748B]">
              <span className="flex items-center gap-1"><Award className="h-3.5 w-3.5 text-[#2563EB]" /> {d.experience_years} yrs exp</span>
              <span>Today: <strong className="text-[#0F172A]">{d.today_appointments}</strong> · Total: <strong className="text-[#0F172A]">{d.total_appointments}</strong></span>
            </div>
          </Card>
        ))}
      </div>

      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="Onboard Specialist Doctor">
        <div className="grid grid-cols-2 gap-3 text-xs">
          <div className="col-span-2">
            <label className="mb-1 block font-medium">Doctor Full Name *</label>
            <Input value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} placeholder="Dr. Rajesh Kulkarni" />
          </div>
          <div>
            <label className="mb-1 block font-medium">NMC / State Reg No *</label>
            <Input value={form.registrationNumber} onChange={(e) => setForm({ ...form, registrationNumber: e.target.value })} placeholder="KMC-61209" />
          </div>
          <div>
            <label className="mb-1 block font-medium">Department *</label>
            <Select value={form.departmentId} onChange={(e) => setForm({ ...form, departmentId: e.target.value })}>
              {departments.map((dep) => (
                <option key={dep.id} value={dep.id}>{dep.name}</option>
              ))}
            </Select>
          </div>
          <div>
            <label className="mb-1 block font-medium">Qualification *</label>
            <Input value={form.qualification} onChange={(e) => setForm({ ...form, qualification: e.target.value })} />
          </div>
          <div>
            <label className="mb-1 block font-medium">Specialization *</label>
            <Input value={form.specialization} onChange={(e) => setForm({ ...form, specialization: e.target.value })} placeholder="Endocrinology" />
          </div>
          <div>
            <label className="mb-1 block font-medium">Experience (Yrs)</label>
            <Input type="number" value={form.experienceYears} onChange={(e) => setForm({ ...form, experienceYears: e.target.value })} />
          </div>
          <div>
            <label className="mb-1 block font-medium">Consultation Fee (INR)</label>
            <Input type="number" value={form.consultationFee} onChange={(e) => setForm({ ...form, consultationFee: e.target.value })} />
          </div>
          <div className="col-span-2 flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setAddOpen(false)}>Cancel</Button>
            <Button onClick={handleCreate}>Save Doctor Profile</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
