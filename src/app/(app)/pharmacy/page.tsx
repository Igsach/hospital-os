"use client";

import React, { useEffect, useState } from "react";
import { AlertTriangle, Pill, Plus, ShoppingBag } from "lucide-react";
import { Badge, Button, Card, CardHeader, Input, Modal, Select, statusVariant } from "@/components/ui/primitives";
import { formatDateTime, formatINR } from "@/lib/utils";

export default function PharmacyPage() {
  const [medicines, setMedicines] = useState<any[]>([]);
  const [batches, setBatches] = useState<any[]>([]);
  const [transactions, setTransactions] = useState<any[]>([]);
  const [patients, setPatients] = useState<any[]>([]);

  const [dispenseMed, setDispenseMed] = useState<any | null>(null);
  const [dispQty, setDispQty] = useState("10");
  const [dispPatientId, setDispPatientId] = useState("");
  const [msg, setMsg] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  const load = async () => {
    const [phRes, patRes] = await Promise.all([
      fetch("/api/v1/pharmacy", { cache: "no-store" }),
      fetch("/api/v1/patients?pageSize=100", { cache: "no-store" }),
    ]);
    if (phRes.ok) {
      const j = await phRes.json();
      setMedicines(j.data.medicines || []);
      setBatches(j.data.batches || []);
      setTransactions(j.data.transactions || []);
    }
    if (patRes.ok) {
      const j = await patRes.json();
      setPatients(j.data.items || []);
      if (!dispPatientId && j.data.items?.[0]) setDispPatientId(j.data.items[0].id);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleDispense = async () => {
    if (!dispenseMed) return;
    setMsg(null);
    const res = await fetch("/api/v1/pharmacy", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "DISPENSE",
        medicineId: dispenseMed.id,
        quantity: Number(dispQty),
        patientId: dispPatientId || null,
      }),
    });
    const j = await res.json();
    if (!res.ok || !j.ok) {
      setMsg({ kind: "err", text: j.error || "Dispense failed" });
      return;
    }
    setMsg({ kind: "ok", text: `FEFO dispensed ${j.data.dispensed} units from ${j.data.batches.join(", ")}` });
    setDispenseMed(null);
    load();
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[#0F172A]">Pharmacy ERP & FEFO Inventory</h1>
          <p className="text-xs text-[#64748B]">
            First-Expired First-Out (FEFO) batch dispensing, expired stock lock & reorder alerts
          </p>
        </div>
      </div>

      {msg && (
        <div
          className={`rounded-lg border px-4 py-2.5 text-xs font-medium ${
            msg.kind === "ok" ? "border-emerald-200 bg-emerald-50 text-[#16A34A]" : "border-red-200 bg-red-50 text-[#DC2626]"
          }`}
        >
          {msg.text}
        </div>
      )}

      <Card className="overflow-hidden">
        <CardHeader title="Medicine Master & Live Non-Expired Stock" />
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-semibold uppercase text-[#64748B]">
                <th className="px-4 py-3">SKU / Medicine</th>
                <th className="px-4 py-3">Generic & Strength</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Available Stock</th>
                <th className="px-4 py-3">Earliest Expiry</th>
                <th className="px-4 py-3">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0] text-xs">
              {medicines.map((m) => {
                const low = m.available_stock <= m.reorder_level;
                return (
                  <tr key={m.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-[#0F172A]">{m.name}</p>
                      <p className="font-mono text-[11px] text-[#64748B]">{m.sku} · {m.manufacturer}</p>
                    </td>
                    <td className="px-4 py-3 text-[#64748B]">{m.generic_name} · {m.strength}</td>
                    <td className="px-4 py-3"><Badge variant="neutral">{m.category}</Badge></td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1.5">
                        <span className={`font-mono font-bold ${low ? "text-[#DC2626]" : "text-[#16A34A]"}`}>
                          {m.available_stock} {m.unit}
                        </span>
                        {low && <Badge variant="warning">Low Stock</Badge>}
                      </div>
                    </td>
                    <td className="px-4 py-3 font-mono text-[11px] text-[#64748B]">{m.earliest_expiry || "—"}</td>
                    <td className="px-4 py-3">
                      <Button size="sm" variant="outline" onClick={() => setDispenseMed(m)}>
                        <ShoppingBag className="h-3.5 w-3.5 text-[#2563EB]" /> FEFO Dispense
                      </Button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader title="Batch-wise Inventory (Ordered by Expiry)" action={<AlertTriangle className="h-4 w-4 text-[#F59E0B]" />} />
          <div className="divide-y divide-[#E2E8F0] px-4 text-xs">
            {batches.map((b) => (
              <div key={b.id} className="flex items-center justify-between py-2.5">
                <div>
                  <p className="font-semibold text-[#0F172A]">{b.medicine_name} · {b.batch_number}</p>
                  <p className="text-[#64748B]">MRP {formatINR(b.mrp)} · Exp: {b.expiry_date?.slice(0, 10)}</p>
                </div>
                <Badge variant={b.quantity_on_hand <= 40 ? "warning" : "success"}>{b.quantity_on_hand} qty</Badge>
              </div>
            ))}
          </div>
        </Card>

        <Card>
          <CardHeader title="Recent Dispensing Transactions" action={<Pill className="h-4 w-4 text-[#16A34A]" />} />
          <div className="divide-y divide-[#E2E8F0] px-4 text-xs">
            {transactions.length === 0 ? (
              <p className="py-6 text-center text-[#64748B]">No recent dispense transactions yet. Click FEFO Dispense above to test.</p>
            ) : (
              transactions.map((t) => (
                <div key={t.id} className="flex items-center justify-between py-2.5">
                  <div>
                    <p className="font-semibold text-[#0F172A]">{t.medicine_name} ({t.quantity})</p>
                    <p className="text-[#64748B]">{t.batch_number} · {t.patient_name || "Counter Sale"}</p>
                  </div>
                  <div className="text-right">
                    <span className="font-mono font-semibold text-[#0F172A]">{formatINR(t.total_amount)}</span>
                    <p className="text-[10px] text-[#64748B]">{formatDateTime(t.created_at)}</p>
                  </div>
                </div>
              ))
            )}
          </div>
        </Card>
      </div>

      <Modal open={!!dispenseMed} onClose={() => setDispenseMed(null)} title={`FEFO Dispense · ${dispenseMed?.name}`}>
        <div className="space-y-3 text-xs">
          <div>
            <label className="mb-1 block font-medium">Patient</label>
            <Select value={dispPatientId} onChange={(e) => setDispPatientId(e.target.value)}>
              {patients.map((p) => (
                <option key={p.id} value={p.id}>{p.full_name} ({p.uhid})</option>
              ))}
            </Select>
          </div>
          <div>
            <label className="mb-1 block font-medium">Quantity ({dispenseMed?.unit})</label>
            <Input type="number" value={dispQty} onChange={(e) => setDispQty(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setDispenseMed(null)}>Cancel</Button>
            <Button onClick={handleDispense}>Dispense via FEFO</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
