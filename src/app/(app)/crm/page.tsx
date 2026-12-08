"use client";

import React, { useEffect, useState } from "react";
import { Megaphone, Plus, Star } from "lucide-react";
import { Badge, Button, Card, CardHeader, Input, Modal, Select, statusVariant } from "@/components/ui/primitives";
import { formatDate } from "@/lib/utils";

export default function CrmPage() {
  const [followups, setFollowups] = useState<any[]>([]);
  const [feedback, setFeedback] = useState<any[]>([]);
  const [patients, setPatients] = useState<any[]>([]);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ patientId: "", scheduledDate: new Date().toISOString().slice(0, 10), channel: "WHATSAPP", purpose: "" });

  const load = async () => {
    const [cRes, pRes] = await Promise.all([
      fetch("/api/v1/operations?section=crm", { cache: "no-store" }),
      fetch("/api/v1/patients?pageSize=100", { cache: "no-store" }),
    ]);
    if (cRes.ok) {
      const j = await cRes.json();
      setFollowups(j.data.followups || []);
      setFeedback(j.data.feedback || []);
    }
    if (pRes.ok) {
      const j = await pRes.json();
      setPatients(j.data.items || []);
      if (!form.patientId && j.data.items?.[0]) setForm((f) => ({ ...f, patientId: j.data.items[0].id }));
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleAdd = async () => {
    const res = await fetch("/api/v1/operations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind: "CREATE_FOLLOWUP", ...form }),
    });
    if (res.ok) {
      setOpen(false);
      setForm((f) => ({ ...f, purpose: "" }));
      load();
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[#0F172A]">Healthcare CRM & Patient Engagement</h1>
          <p className="text-xs text-[#64748B]">Follow-up reminders, WhatsApp/SMS consent tracking & patient feedback</p>
        </div>
        <Button size="sm" onClick={() => setOpen(true)}>
          <Plus className="h-3.5 w-3.5" /> Schedule Follow-up
        </Button>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader title="Scheduled Follow-ups & Reminders" action={<Megaphone className="h-4 w-4 text-[#2563EB]" />} />
          <div className="divide-y divide-[#E2E8F0] px-5 text-xs">
            {followups.map((f) => (
              <div key={f.id} className="flex items-center justify-between py-3">
                <div>
                  <p className="font-semibold text-[#0F172A]">{f.patient_name} ({f.uhid})</p>
                  <p className="text-[#64748B]">{f.purpose} · {f.channel} · {formatDate(f.scheduled_date)}</p>
                </div>
                <Badge variant={statusVariant(f.status)}>{f.status}</Badge>
              </div>
            ))}
          </div>
        </Card>

        <Card>
          <CardHeader title="Patient Feedback & Care Ratings" action={<Star className="h-4 w-4 text-[#F59E0B]" />} />
          <div className="divide-y divide-[#E2E8F0] px-5 text-xs">
            {feedback.map((fb) => (
              <div key={fb.id} className="py-3">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[#0F172A]">{fb.patient_name} · {fb.department_name}</span>
                  <Badge variant="success">{fb.rating} / 5 ★</Badge>
                </div>
                <p className="mt-1 text-[#64748B]">{fb.comments}</p>
              </div>
            ))}
          </div>
        </Card>
      </div>

      <Modal open={open} onClose={() => setOpen(false)} title="Schedule Patient Follow-up">
        <div className="space-y-3 text-xs">
          <div>
            <label className="mb-1 block font-medium">Patient</label>
            <Select value={form.patientId} onChange={(e) => setForm({ ...form, patientId: e.target.value })}>
              {patients.map((p) => (
                <option key={p.id} value={p.id}>{p.full_name} ({p.uhid})</option>
              ))}
            </Select>
          </div>
          <div>
            <label className="mb-1 block font-medium">Follow-up Date</label>
            <Input type="date" value={form.scheduledDate} onChange={(e) => setForm({ ...form, scheduledDate: e.target.value })} />
          </div>
          <div>
            <label className="mb-1 block font-medium">Channel (Respects Patient Consent)</label>
            <Select value={form.channel} onChange={(e) => setForm({ ...form, channel: e.target.value })}>
              <option value="WHATSAPP">WhatsApp</option>
              <option value="SMS">SMS</option>
              <option value="EMAIL">Email</option>
              <option value="CALL">Phone Call</option>
            </Select>
          </div>
          <div>
            <label className="mb-1 block font-medium">Purpose</label>
            <Input value={form.purpose} onChange={(e) => setForm({ ...form, purpose: e.target.value })} placeholder="Post-op wound check / Vaccination reminder" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button onClick={handleAdd}>Save Follow-up</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
