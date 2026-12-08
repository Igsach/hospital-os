"use client";

import React, { useEffect, useState } from "react";
import { Plus, Wallet } from "lucide-react";
import { Badge, Button, Card, CardHeader, Input, Modal, Select } from "@/components/ui/primitives";
import { formatDate, formatDateTime, formatINR } from "@/lib/utils";

export default function FinancePage() {
  const [expenses, setExpenses] = useState<any[]>([]);
  const [ledger, setLedger] = useState<any[]>([]);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ category: "UTILITIES", vendorName: "", amount: "", paymentMethod: "BANK_TRANSFER", description: "" });

  const load = async () => {
    const res = await fetch("/api/v1/operations?section=finance", { cache: "no-store" });
    if (res.ok) {
      const j = await res.json();
      setExpenses(j.data.expenses || []);
      setLedger(j.data.ledger || []);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleAddExpense = async () => {
    const res = await fetch("/api/v1/operations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind: "CREATE_EXPENSE", ...form }),
    });
    if (res.ok) {
      setOpen(false);
      setForm({ ...form, vendorName: "", amount: "", description: "" });
      load();
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[#0F172A]">Finance & Double-Entry General Ledger</h1>
          <p className="text-xs text-[#64748B]">Auditable double-entry journal postings, operating expenses & cash flow</p>
        </div>
        <Button size="sm" onClick={() => setOpen(true)}>
          <Plus className="h-3.5 w-3.5" /> Record Expense
        </Button>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader title="Operating Expenses" action={<Wallet className="h-4 w-4 text-[#DC2626]" />} />
          <div className="divide-y divide-[#E2E8F0] px-5 text-xs">
            {expenses.map((ex) => (
              <div key={ex.id} className="flex items-center justify-between py-3">
                <div>
                  <p className="font-semibold text-[#0F172A]">{ex.expense_no} · {ex.vendor_name}</p>
                  <p className="text-[#64748B]">{ex.category} · {ex.description} · {formatDate(ex.expense_date)}</p>
                </div>
                <span className="font-mono font-bold text-[#DC2626]">{formatINR(ex.amount)}</span>
              </div>
            ))}
          </div>
        </Card>

        <Card>
          <CardHeader title="Double-Entry General Ledger" />
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[10px] font-semibold uppercase text-[#64748B]">
                  <th className="px-3 py-2.5">Journal / Account</th>
                  <th className="px-3 py-2.5">Debit</th>
                  <th className="px-3 py-2.5">Credit</th>
                  <th className="px-3 py-2.5">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {ledger.map((l) => (
                  <tr key={l.id}>
                    <td className="px-3 py-2">
                      <p className="font-medium text-[#0F172A]">{l.account_code} · {l.account_name}</p>
                      <p className="text-[10px] text-[#64748B]">{l.entry_no} · {l.narration}</p>
                    </td>
                    <td className="px-3 py-2 font-mono text-[#16A34A]">{Number(l.debit) > 0 ? formatINR(l.debit) : "—"}</td>
                    <td className="px-3 py-2 font-mono text-[#2563EB]">{Number(l.credit) > 0 ? formatINR(l.credit) : "—"}</td>
                    <td className="px-3 py-2 text-[10px] text-[#64748B]">{formatDateTime(l.posted_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>

      <Modal open={open} onClose={() => setOpen(false)} title="Record Hospital Expense">
        <div className="space-y-3 text-xs">
          <div>
            <label className="mb-1 block font-medium">Category</label>
            <Select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
              <option value="UTILITIES">Utilities</option>
              <option value="MEDICAL_GAS">Medical Gas</option>
              <option value="EQUIPMENT_AMC">Equipment AMC</option>
              <option value="HOUSEKEEPING">Housekeeping & BMW</option>
            </Select>
          </div>
          <div>
            <label className="mb-1 block font-medium">Vendor Name</label>
            <Input value={form.vendorName} onChange={(e) => setForm({ ...form, vendorName: e.target.value })} />
          </div>
          <div>
            <label className="mb-1 block font-medium">Amount (INR)</label>
            <Input type="number" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} />
          </div>
          <div>
            <label className="mb-1 block font-medium">Description</label>
            <Input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button onClick={handleAddExpense}>Post Expense</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
