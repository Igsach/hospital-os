"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Calendar,
  CalendarClock,
  CheckCircle2,
  Clock,
  List,
  Plus,
  Search,
  UserCheck,
  XCircle,
} from "lucide-react";
import { Badge, Button, Card, CardHeader, Input, Modal, Select, statusVariant } from "@/components/ui/primitives";
import { formatINR } from "@/lib/utils";

interface AppointmentRow {
  id: string;
  appointment_no: string;
  patient_id: string;
  patient_name: string;
  uhid: string;
  patient_mobile: string;
  doctor_id: string;
  doctor_name: string;
  specialization: string;
  department_name: string;
  appointment_date_str: string;
  slot_time: string;
  appointment_type: string;
  token_number: number;
  consultation_fee: string;
  status: string;
  reason: string | null;
}

const TIME_SLOTS = [
  "09:00", "09:15", "09:30", "09:45", "10:00", "10:15", "10:30", "10:45",
  "11:00", "11:15", "11:30", "11:45", "14:00", "14:30", "15:00", "15:30", "16:00", "16:30",
];

export default function AppointmentsPage() {
  const [appointments, setAppointments] = useState<AppointmentRow[]>([]);
  const [patients, setPatients] = useState<Array<{ id: string; uhid: string; full_name: string; mobile: string }>>([]);
  const [doctors, setDoctors] = useState<Array<{ id: string; full_name: string; specialization: string; department_id: string; department_name: string; consultation_fee: string }>>([]);
  const [view, setView] = useState<"list" | "calendar" | "queue">("list");

  const [filterDate, setFilterDate] = useState("");
  const [filterDoctor, setFilterDoctor] = useState("");
  const [filterStatus, setFilterStatus] = useState("");
  const [q, setQ] = useState("");

  const [bookOpen, setBookOpen] = useState(false);
  const [reschedAppt, setReschedAppt] = useState<AppointmentRow | null>(null);
  const [reschedDate, setReschedDate] = useState("");
  const [reschedSlot, setReschedSlot] = useState("10:00");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [form, setForm] = useState({
    patientId: "",
    doctorId: "",
    appointmentDate: new Date().toISOString().slice(0, 10),
    slotTime: "10:00",
    appointmentType: "IN_PERSON",
    reason: "",
  });

  const loadData = async () => {
    const qs = new URLSearchParams();
    if (filterDate) qs.set("date", filterDate);
    if (filterDoctor) qs.set("doctorId", filterDoctor);
    if (filterStatus) qs.set("status", filterStatus);
    if (q) qs.set("q", q);

    const [apptRes, patRes, docRes] = await Promise.all([
      fetch(`/api/v1/appointments?${qs.toString()}`, { cache: "no-store" }),
      fetch("/api/v1/patients?pageSize=100", { cache: "no-store" }),
      fetch("/api/v1/doctors", { cache: "no-store" }),
    ]);

    if (apptRes.ok) {
      const j = await apptRes.json();
      setAppointments(j.data.items || []);
    }
    if (patRes.ok) {
      const j = await patRes.json();
      setPatients(j.data.items || []);
      if (!form.patientId && j.data.items?.[0]) {
        setForm((f) => ({ ...f, patientId: j.data.items[0].id }));
      }
    }
    if (docRes.ok) {
      const j = await docRes.json();
      setDoctors(j.data.doctors || []);
      if (!form.doctorId && j.data.doctors?.[0]) {
        setForm((f) => ({ ...f, doctorId: j.data.doctors[0].id }));
      }
    }
  };

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filterDate, filterDoctor, filterStatus, q]);

  const handleBook = async () => {
    setErrorMsg(null);
    const res = await fetch("/api/v1/appointments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    const json = await res.json();
    if (!res.ok || !json.ok) {
      setErrorMsg(json.error || "Booking failed");
      return;
    }
    setBookOpen(false);
    loadData();
  };

  const handleStatus = async (id: string, status: string, cancellationReason?: string) => {
    const res = await fetch(`/api/v1/appointments/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status, cancellationReason }),
    });
    if (res.ok) loadData();
  };

  const handleReschedule = async () => {
    if (!reschedAppt) return;
    const res = await fetch(`/api/v1/appointments/${reschedAppt.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ appointmentDate: reschedDate, slotTime: reschedSlot, status: "CONFIRMED" }),
    });
    if (res.ok) {
      setReschedAppt(null);
      loadData();
    }
  };

  const selectedDoc = doctors.find((d) => d.id === form.doctorId);

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[#0F172A]">Appointment Scheduling & Queue</h1>
          <p className="text-xs text-[#64748B]">
            Doctor availability, slot conflict protection, auto token generation & OPD check-in
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-lg border border-[#E2E8F0] bg-white p-0.5">
            {[
              { id: "list", label: "List", icon: List },
              { id: "calendar", label: "Doctor Schedule", icon: Calendar },
              { id: "queue", label: "Waiting Queue", icon: Clock },
            ].map((v) => {
              const Icon = v.icon;
              return (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => setView(v.id as "list" | "calendar" | "queue")}
                  className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium cursor-pointer ${
                    view === v.id ? "bg-[#2563EB] text-white" : "text-[#64748B] hover:text-[#0F172A]"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" /> {v.label}
                </button>
              );
            })}
          </div>
          <Button size="sm" onClick={() => setBookOpen(true)}>
            <Plus className="h-3.5 w-3.5" /> Book Appointment
          </Button>
        </div>
      </div>

      {/* Filters */}
      <Card className="p-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search Appt #, Patient, UHID, Doctor..." className="pl-9" />
          </div>
          <Input type="date" value={filterDate} onChange={(e) => setFilterDate(e.target.value)} className="w-40" />
          <Select value={filterDoctor} onChange={(e) => setFilterDoctor(e.target.value)} className="w-48">
            <option value="">All Doctors</option>
            {doctors.map((d) => (
              <option key={d.id} value={d.id}>{d.full_name}</option>
            ))}
          </Select>
          <Select value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)} className="w-40">
            <option value="">All Statuses</option>
            {["BOOKED", "CONFIRMED", "CHECKED_IN", "WAITING", "IN_CONSULTATION", "COMPLETED", "CANCELLED", "NO_SHOW"].map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </Select>
        </div>
      </Card>

      {view === "list" && (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-semibold uppercase text-[#64748B]">
                  <th className="px-4 py-3">Appt / Token</th>
                  <th className="px-4 py-3">Patient</th>
                  <th className="px-4 py-3">Doctor & Dept</th>
                  <th className="px-4 py-3">Schedule</th>
                  <th className="px-4 py-3">Fee</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Workflow Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] text-xs">
                {appointments.map((a) => (
                  <tr key={a.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <p className="font-mono font-semibold text-[#2563EB]">{a.appointment_no}</p>
                      <p className="text-[11px] text-[#64748B]">Token #{a.token_number} · {a.appointment_type}</p>
                    </td>
                    <td className="px-4 py-3">
                      <Link href={`/patients/${a.patient_id}`} className="font-semibold text-[#0F172A] hover:text-[#2563EB]">
                        {a.patient_name}
                      </Link>
                      <p className="text-[11px] text-[#64748B]">{a.uhid} · {a.patient_mobile}</p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-[#0F172A]">{a.doctor_name}</p>
                      <p className="text-[11px] text-[#64748B]">{a.department_name}</p>
                    </td>
                    <td className="px-4 py-3 font-mono">
                      <p>{a.appointment_date_str}</p>
                      <p className="text-[11px] text-[#64748B]">{a.slot_time}</p>
                    </td>
                    <td className="px-4 py-3 font-mono font-semibold">{formatINR(a.consultation_fee)}</td>
                    <td className="px-4 py-3">
                      <Badge variant={statusVariant(a.status)}>{a.status}</Badge>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {(a.status === "BOOKED" || a.status === "CONFIRMED") && (
                          <Button size="sm" variant="outline" onClick={() => handleStatus(a.id, "CHECKED_IN")}>
                            <UserCheck className="h-3 w-3 text-[#16A34A]" /> Check In
                          </Button>
                        )}
                        {a.status === "CHECKED_IN" && (
                          <Button size="sm" variant="outline" onClick={() => handleStatus(a.id, "IN_CONSULTATION")}>
                            Start Consult
                          </Button>
                        )}
                        {a.status === "IN_CONSULTATION" && (
                          <Button size="sm" variant="outline" onClick={() => handleStatus(a.id, "COMPLETED")}>
                            <CheckCircle2 className="h-3 w-3 text-[#16A34A]" /> Complete
                          </Button>
                        )}
                        {!["COMPLETED", "CANCELLED"].includes(a.status) && (
                          <>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => {
                                setReschedAppt(a);
                                setReschedDate(a.appointment_date_str);
                                setReschedSlot(a.slot_time);
                              }}
                            >
                              Reschedule
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              className="text-[#DC2626]"
                              onClick={() => handleStatus(a.id, "CANCELLED", "Cancelled by desk")}
                            >
                              <XCircle className="h-3 w-3" />
                            </Button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {view === "calendar" && (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {doctors.map((doc) => {
            const docAppts = appointments.filter((a) => a.doctor_id === doc.id && a.status !== "CANCELLED");
            return (
              <Card key={doc.id}>
                <CardHeader title={doc.full_name} subtitle={`${doc.specialization} · ${docAppts.length} scheduled`} />
                <div className="p-4 space-y-2 text-xs">
                  {docAppts.length === 0 ? (
                    <p className="text-[#64748B]">No appointments scheduled.</p>
                  ) : (
                    docAppts.map((a) => (
                      <div key={a.id} className="flex items-center justify-between rounded-lg border border-[#E2E8F0] px-3 py-2">
                        <div>
                          <span className="font-mono font-semibold text-[#2563EB] mr-2">{a.slot_time}</span>
                          <span className="font-medium text-[#0F172A]">{a.patient_name}</span>
                        </div>
                        <Badge variant={statusVariant(a.status)}>{a.status}</Badge>
                      </div>
                    ))
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {view === "queue" && (
        <div className="grid gap-4 md:grid-cols-3">
          {["CHECKED_IN", "WAITING", "IN_CONSULTATION"].map((stage) => {
            const list = appointments.filter((a) => a.status === stage);
            return (
              <Card key={stage}>
                <CardHeader title={stage.replaceAll("_", " ")} subtitle={`${list.length} patients`} />
                <div className="p-4 space-y-2.5 text-xs">
                  {list.map((a) => (
                    <div key={a.id} className="rounded-lg border border-[#E2E8F0] p-3">
                      <div className="flex items-center justify-between">
                        <span className="font-mono font-bold text-[#2563EB]">Token #{a.token_number}</span>
                        <span className="text-[#64748B]">{a.slot_time}</span>
                      </div>
                      <p className="mt-1 font-semibold text-[#0F172A]">{a.patient_name}</p>
                      <p className="text-[#64748B]">{a.doctor_name}</p>
                    </div>
                  ))}
                  {list.length === 0 && <p className="text-[#64748B]">Queue clear.</p>}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Book Modal */}
      <Modal
        open={bookOpen}
        onClose={() => {
          setBookOpen(false);
          setErrorMsg(null);
        }}
        title="Book Appointment / Walk-in Registration"
        subtitle="Automatically checks slot availability and assigns sequential token number"
      >
        <div className="space-y-4 text-xs">
          {errorMsg && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 font-medium text-[#DC2626]">
              {errorMsg}
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-medium">Select Patient *</label>
              <Select value={form.patientId} onChange={(e) => setForm({ ...form, patientId: e.target.value })}>
                {patients.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.full_name} ({p.uhid})
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <label className="mb-1 block font-medium">Select Doctor *</label>
              <Select value={form.doctorId} onChange={(e) => setForm({ ...form, doctorId: e.target.value })}>
                {doctors.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.full_name} — {d.department_name} ({formatINR(d.consultation_fee)})
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <label className="mb-1 block font-medium">Appointment Date *</label>
              <Input type="date" value={form.appointmentDate} onChange={(e) => setForm({ ...form, appointmentDate: e.target.value })} />
            </div>
            <div>
              <label className="mb-1 block font-medium">Appointment Type</label>
              <Select value={form.appointmentType} onChange={(e) => setForm({ ...form, appointmentType: e.target.value })}>
                <option value="IN_PERSON">In-Person Consultation</option>
                <option value="FOLLOW_UP">Follow-up Visit</option>
                <option value="WALK_IN">Walk-In (Instant OPD Check-in)</option>
                <option value="TELECONSULT">Teleconsultation</option>
              </Select>
            </div>
          </div>

          <div>
            <label className="mb-1.5 block font-medium">Available Time Slots</label>
            <div className="grid grid-cols-6 gap-1.5">
              {TIME_SLOTS.map((slot) => (
                <button
                  key={slot}
                  type="button"
                  onClick={() => setForm({ ...form, slotTime: slot })}
                  className={`rounded-md border py-1.5 font-mono text-[11px] cursor-pointer ${
                    form.slotTime === slot
                      ? "border-[#2563EB] bg-[#2563EB] text-white font-semibold"
                      : "border-[#E2E8F0] bg-white text-[#0F172A] hover:bg-slate-50"
                  }`}
                >
                  {slot}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="mb-1 block font-medium">Chief Reason / Notes</label>
            <Input value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} placeholder="e.g. Chest discomfort / Routine follow-up" />
          </div>

          {selectedDoc && (
            <div className="flex items-center justify-between rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2">
              <span className="text-[#64748B]">Applicable Consultation Fee</span>
              <span className="font-mono text-sm font-bold text-[#0F172A]">{formatINR(selectedDoc.consultation_fee)}</span>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setBookOpen(false)}>Cancel</Button>
            <Button onClick={handleBook}>
              <CalendarClock className="h-4 w-4" /> Confirm Booking
            </Button>
          </div>
        </div>
      </Modal>

      {/* Reschedule Modal */}
      <Modal open={!!reschedAppt} onClose={() => setReschedAppt(null)} title={`Reschedule ${reschedAppt?.appointment_no}`}>
        <div className="space-y-3 text-xs">
          <div>
            <label className="mb-1 block font-medium">New Date</label>
            <Input type="date" value={reschedDate} onChange={(e) => setReschedDate(e.target.value)} />
          </div>
          <div>
            <label className="mb-1 block font-medium">New Slot</label>
            <Select value={reschedSlot} onChange={(e) => setReschedSlot(e.target.value)}>
              {TIME_SLOTS.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </Select>
          </div>
          <div className="flex justify-end gap-2 pt-3">
            <Button variant="outline" onClick={() => setReschedAppt(null)}>Cancel</Button>
            <Button onClick={handleReschedule}>Save New Slot</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
