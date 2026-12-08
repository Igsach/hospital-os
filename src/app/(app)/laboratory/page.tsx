"use client";

import React, { useEffect, useState } from "react";
import { CheckCircle2, FlaskConical, Plus, Printer } from "lucide-react";
import { Badge, Button, Card, CardHeader, Input, Modal, Select, statusVariant } from "@/components/ui/primitives";
import { formatDateTime, formatINR } from "@/lib/utils";

export default function LaboratoryPage() {
  const [tests, setTests] = useState<any[]>([]);
  const [orders, setOrders] = useState<any[]>([]);
  const [patients, setPatients] = useState<any[]>([]);
  const [createOpen, setCreateOpen] = useState(false);
  const [resultOrder, setResultOrder] = useState<any | null>(null);
  const [resultVal, setResultVal] = useState("");
  const [abnormalFlag, setAbnormalFlag] = useState("NORMAL");

  const [orderForm, setOrderForm] = useState({ patientId: "", labTestId: "", priority: "ROUTINE" });

  const load = async () => {
    const [lRes, pRes] = await Promise.all([
      fetch("/api/v1/laboratory", { cache: "no-store" }),
      fetch("/api/v1/patients?pageSize=100", { cache: "no-store" }),
    ]);
    if (lRes.ok) {
      const j = await lRes.json();
      setTests(j.data.tests || []);
      setOrders(j.data.orders || []);
      if (!orderForm.labTestId && j.data.tests?.[0]) setOrderForm((f) => ({ ...f, labTestId: j.data.tests[0].id }));
    }
    if (pRes.ok) {
      const j = await pRes.json();
      setPatients(j.data.items || []);
      if (!orderForm.patientId && j.data.items?.[0]) setOrderForm((f) => ({ ...f, patientId: j.data.items[0].id }));
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleCreateOrder = async () => {
    const res = await fetch("/api/v1/laboratory", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "CREATE_ORDER", ...orderForm }),
    });
    if (res.ok) {
      setCreateOpen(false);
      load();
    }
  };

  const handleStage = async (orderId: string, status: string, val?: string, flag?: string) => {
    const res = await fetch("/api/v1/laboratory", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "UPDATE_STAGE",
        orderId,
        status,
        resultValue: val,
        abnormalFlag: flag,
      }),
    });
    if (res.ok) {
      setResultOrder(null);
      load();
    }
  };

  return (
    <div className="space-y-5">
      <div className="no-print flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[#0F172A]">Laboratory Information System (LIS)</h1>
          <p className="text-xs text-[#64748B]">Order → Sample Collection → Processing → Result Entry → Verification → Release</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => window.print()}>
            <Printer className="h-3.5 w-3.5" /> Print Lab Sheet
          </Button>
          <Button size="sm" onClick={() => setCreateOpen(true)}>
            <Plus className="h-3.5 w-3.5" /> New Lab Order
          </Button>
        </div>
      </div>

      <Card className="overflow-hidden">
        <CardHeader title="Diagnostic Lab Orders & Workflow" action={<FlaskConical className="h-4 w-4 text-[#0EA5E9]" />} />
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-semibold uppercase text-[#64748B]">
                <th className="px-4 py-3">Order #</th>
                <th className="px-4 py-3">Patient</th>
                <th className="px-4 py-3">Tests & Results</th>
                <th className="px-4 py-3">Priority</th>
                <th className="px-4 py-3">Workflow Status</th>
                <th className="px-4 py-3">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0] text-xs">
              {orders.map((lo) => (
                <tr key={lo.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3">
                    <p className="font-mono font-semibold text-[#2563EB]">{lo.order_no}</p>
                    <p className="text-[11px] text-[#64748B]">{formatDateTime(lo.ordered_at)}</p>
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-semibold text-[#0F172A]">{lo.patient_name}</p>
                    <p className="text-[11px] text-[#64748B]">{lo.uhid}</p>
                  </td>
                  <td className="px-4 py-3">
                    {(lo.results || []).map((r: any) => (
                      <div key={r.id}>
                        <span className="font-medium text-[#0F172A]">{r.test_name}: </span>
                        <span className="font-mono">{r.result_value ?? "Pending"} {r.unit || ""}</span>
                        {r.abnormal_flag && r.abnormal_flag !== "NORMAL" && (
                          <Badge variant="danger" className="ml-1.5">{r.abnormal_flag}</Badge>
                        )}
                      </div>
                    ))}
                  </td>
                  <td className="px-4 py-3"><Badge variant={statusVariant(lo.priority)}>{lo.priority}</Badge></td>
                  <td className="px-4 py-3"><Badge variant={statusVariant(lo.status)}>{lo.status}</Badge></td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-1.5">
                      {lo.status === "ORDERED" && (
                        <Button size="sm" variant="outline" onClick={() => handleStage(lo.id, "SAMPLE_COLLECTED")}>
                          Collect Sample
                        </Button>
                      )}
                      {lo.status === "SAMPLE_COLLECTED" && (
                        <Button size="sm" variant="outline" onClick={() => handleStage(lo.id, "PROCESSING")}>
                          Start Processing
                        </Button>
                      )}
                      {lo.status === "PROCESSING" && (
                        <Button
                          size="sm"
                          onClick={() => {
                            setResultOrder(lo);
                            setResultVal("");
                          }}
                        >
                          Enter & Verify
                        </Button>
                      )}
                      {lo.status === "VERIFIED" && (
                        <Button size="sm" variant="outline" onClick={() => handleStage(lo.id, "RELEASED")}>
                          <CheckCircle2 className="h-3.5 w-3.5 text-[#16A34A]" /> Release Report
                        </Button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Card>
        <CardHeader title="Lab Test Master & Reference Ranges" />
        <div className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-3 text-xs">
          {tests.map((t) => (
            <div key={t.id} className="rounded-lg border border-[#E2E8F0] p-3">
              <div className="flex justify-between">
                <span className="font-semibold text-[#0F172A]">{t.name}</span>
                <span className="font-mono font-semibold text-[#16A34A]">{formatINR(t.price)}</span>
              </div>
              <p className="mt-1 text-[#64748B]">{t.category} · {t.sample_type} · Ref: {t.reference_text}</p>
            </div>
          ))}
        </div>
      </Card>

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Create Laboratory Order">
        <div className="space-y-3 text-xs">
          <div>
            <label className="mb-1 block font-medium">Patient</label>
            <Select value={orderForm.patientId} onChange={(e) => setOrderForm({ ...orderForm, patientId: e.target.value })}>
              {patients.map((p) => (
                <option key={p.id} value={p.id}>{p.full_name} ({p.uhid})</option>
              ))}
            </Select>
          </div>
          <div>
            <label className="mb-1 block font-medium">Lab Test</label>
            <Select value={orderForm.labTestId} onChange={(e) => setOrderForm({ ...orderForm, labTestId: e.target.value })}>
              {tests.map((t) => (
                <option key={t.id} value={t.id}>{t.name} ({formatINR(t.price)})</option>
              ))}
            </Select>
          </div>
          <div>
            <label className="mb-1 block font-medium">Priority</label>
            <Select value={orderForm.priority} onChange={(e) => setOrderForm({ ...orderForm, priority: e.target.value })}>
              <option value="ROUTINE">Routine</option>
              <option value="URGENT">Urgent</option>
              <option value="STAT">STAT</option>
            </Select>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button onClick={handleCreateOrder}>Submit Lab Order</Button>
          </div>
        </div>
      </Modal>

      <Modal open={!!resultOrder} onClose={() => setResultOrder(null)} title={`Enter & Verify Result · ${resultOrder?.order_no}`}>
        <div className="space-y-3 text-xs">
          <div>
            <label className="mb-1 block font-medium">Measured Result Value</label>
            <Input value={resultVal} onChange={(e) => setResultVal(e.target.value)} placeholder="e.g. 6.8" />
          </div>
          <div>
            <label className="mb-1 block font-medium">Flag</label>
            <Select value={abnormalFlag} onChange={(e) => setAbnormalFlag(e.target.value)}>
              <option value="NORMAL">NORMAL</option>
              <option value="LOW">LOW</option>
              <option value="HIGH">HIGH</option>
              <option value="CRITICAL">CRITICAL</option>
            </Select>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setResultOrder(null)}>Cancel</Button>
            <Button onClick={() => handleStage(resultOrder.id, "VERIFIED", resultVal, abnormalFlag)}>Pathologist Verify</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
