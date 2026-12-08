"use client";

import React, { useEffect, useState } from "react";
import { CreditCard, Plus, Printer, ReceiptIndianRupee } from "lucide-react";
import { Badge, Button, Card, CardHeader, Input, Modal, Select, statusVariant } from "@/components/ui/primitives";
import { formatDateTime, formatINR } from "@/lib/utils";

export default function BillingPage() {
  const [invoices, setInvoices] = useState<any[]>([]);
  const [payments, setPayments] = useState<any[]>([]);
  const [taxRules, setTaxRules] = useState<any[]>([]);
  const [patients, setPatients] = useState<any[]>([]);

  const [createOpen, setCreateOpen] = useState(false);
  const [payInv, setPayInv] = useState<any | null>(null);
  const [payAmount, setPayAmount] = useState("");
  const [payMethod, setPayMethod] = useState("UPI");

  const [invForm, setInvForm] = useState({
    patientId: "",
    category: "OPD",
    description: "Specialist Consultation & Procedures",
    quantity: "1",
    unitPrice: "900",
    taxRuleId: "",
    discountAmount: "0",
    initialPaymentAmount: "900",
    paymentMethod: "UPI",
  });

  const load = async () => {
    const [bRes, pRes] = await Promise.all([
      fetch("/api/v1/billing", { cache: "no-store" }),
      fetch("/api/v1/patients?pageSize=100", { cache: "no-store" }),
    ]);
    if (bRes.ok) {
      const j = await bRes.json();
      setInvoices(j.data.invoices || []);
      setPayments(j.data.payments || []);
      setTaxRules(j.data.taxRules || []);
      if (!invForm.taxRuleId && j.data.taxRules?.[0]) {
        setInvForm((f) => ({ ...f, taxRuleId: j.data.taxRules[0].id }));
      }
    }
    if (pRes.ok) {
      const j = await pRes.json();
      setPatients(j.data.items || []);
      if (!invForm.patientId && j.data.items?.[0]) {
        setInvForm((f) => ({ ...f, patientId: j.data.items[0].id }));
      }
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleCreateInvoice = async () => {
    const res = await fetch("/api/v1/billing", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "CREATE_INVOICE",
        patientId: invForm.patientId,
        category: invForm.category,
        discountAmount: Number(invForm.discountAmount),
        initialPaymentAmount: Number(invForm.initialPaymentAmount),
        paymentMethod: invForm.paymentMethod,
        items: [
          {
            description: invForm.description,
            quantity: Number(invForm.quantity),
            unitPrice: Number(invForm.unitPrice),
            taxRuleId: invForm.taxRuleId || null,
          },
        ],
      }),
    });
    if (res.ok) {
      setCreateOpen(false);
      load();
    }
  };

  const handleRecordPayment = async () => {
    if (!payInv) return;
    const res = await fetch("/api/v1/billing", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "RECORD_PAYMENT",
        invoiceId: payInv.id,
        amount: Number(payAmount),
        paymentMethod: payMethod,
      }),
    });
    if (res.ok) {
      setPayInv(null);
      load();
    }
  };

  return (
    <div className="space-y-5">
      <div className="no-print flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[#0F172A]">Billing, Tax Rules & Payment Ledger</h1>
          <p className="text-xs text-[#64748B]">
            Configurable GST rules, partial & advance payments, printable receipts & double-entry ledger
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => window.print()}>
            <Printer className="h-3.5 w-3.5" /> Print Ledger
          </Button>
          <Button size="sm" onClick={() => setCreateOpen(true)}>
            <Plus className="h-3.5 w-3.5" /> New Invoice
          </Button>
        </div>
      </div>

      <Card className="overflow-hidden">
        <CardHeader title="Hospital Invoices" subtitle="Automatic sequential invoice numbers with configured GST breakdown" />
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-semibold uppercase text-[#64748B]">
                <th className="px-4 py-3">Invoice #</th>
                <th className="px-4 py-3">Patient</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Total</th>
                <th className="px-4 py-3">Paid</th>
                <th className="px-4 py-3">Balance Due</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0] text-xs">
              {invoices.map((inv) => (
                <tr key={inv.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3">
                    <p className="font-mono font-semibold text-[#2563EB]">{inv.invoice_no}</p>
                    <p className="text-[11px] text-[#64748B]">{formatDateTime(inv.issued_at)}</p>
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-semibold text-[#0F172A]">{inv.patient_name}</p>
                    <p className="text-[11px] text-[#64748B]">{inv.uhid}</p>
                  </td>
                  <td className="px-4 py-3"><Badge variant="neutral">{inv.category}</Badge></td>
                  <td className="px-4 py-3 font-mono font-semibold">{formatINR(inv.total_amount)}</td>
                  <td className="px-4 py-3 font-mono text-[#16A34A]">{formatINR(inv.paid_amount)}</td>
                  <td className="px-4 py-3 font-mono font-semibold text-[#DC2626]">{formatINR(inv.balance_due)}</td>
                  <td className="px-4 py-3"><Badge variant={statusVariant(inv.status)}>{inv.status}</Badge></td>
                  <td className="px-4 py-3">
                    {Number(inv.balance_due) > 0 && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setPayInv(inv);
                          setPayAmount(String(inv.balance_due));
                        }}
                      >
                        <CreditCard className="h-3.5 w-3.5 text-[#16A34A]" /> Collect
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Card>
        <CardHeader title="Recent Payment Receipts" action={<ReceiptIndianRupee className="h-4 w-4 text-[#16A34A]" />} />
        <div className="divide-y divide-[#E2E8F0] px-5 text-xs">
          {payments.map((p) => (
            <div key={p.id} className="flex items-center justify-between py-2.5">
              <div>
                <p className="font-mono font-semibold text-[#0F172A]">{p.receipt_no} · {p.invoice_no}</p>
                <p className="text-[#64748B]">{p.patient_name} · {p.payment_method}</p>
              </div>
              <span className="font-mono font-bold text-[#16A34A]">{formatINR(p.amount)}</span>
            </div>
          ))}
        </div>
      </Card>

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Generate Hospital Invoice">
        <div className="grid grid-cols-2 gap-3 text-xs">
          <div className="col-span-2">
            <label className="mb-1 block font-medium">Patient *</label>
            <Select value={invForm.patientId} onChange={(e) => setInvForm({ ...invForm, patientId: e.target.value })}>
              {patients.map((p) => (
                <option key={p.id} value={p.id}>{p.full_name} ({p.uhid})</option>
              ))}
            </Select>
          </div>
          <div>
            <label className="mb-1 block font-medium">Category</label>
            <Select value={invForm.category} onChange={(e) => setInvForm({ ...invForm, category: e.target.value })}>
              {["OPD", "IPD", "PHARMACY", "LAB", "RADIOLOGY", "PROCEDURE", "EMERGENCY", "PACKAGE"].map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </Select>
          </div>
          <div>
            <label className="mb-1 block font-medium">Configured Tax Rule</label>
            <Select value={invForm.taxRuleId} onChange={(e) => setInvForm({ ...invForm, taxRuleId: e.target.value })}>
              {taxRules.map((tr) => (
                <option key={tr.id} value={tr.id}>{tr.name} ({tr.rate_percent}%)</option>
              ))}
            </Select>
          </div>
          <div className="col-span-2">
            <label className="mb-1 block font-medium">Service / Line Description</label>
            <Input value={invForm.description} onChange={(e) => setInvForm({ ...invForm, description: e.target.value })} />
          </div>
          <div>
            <label className="mb-1 block font-medium">Unit Price (INR)</label>
            <Input type="number" value={invForm.unitPrice} onChange={(e) => setInvForm({ ...invForm, unitPrice: e.target.value })} />
          </div>
          <div>
            <label className="mb-1 block font-medium">Discount (INR)</label>
            <Input type="number" value={invForm.discountAmount} onChange={(e) => setInvForm({ ...invForm, discountAmount: e.target.value })} />
          </div>
          <div>
            <label className="mb-1 block font-medium">Initial Paid Amount</label>
            <Input type="number" value={invForm.initialPaymentAmount} onChange={(e) => setInvForm({ ...invForm, initialPaymentAmount: e.target.value })} />
          </div>
          <div>
            <label className="mb-1 block font-medium">Payment Method</label>
            <Select value={invForm.paymentMethod} onChange={(e) => setInvForm({ ...invForm, paymentMethod: e.target.value })}>
              <option value="UPI">UPI</option>
              <option value="CARD">Card</option>
              <option value="CASH">Cash</option>
              <option value="BANK_TRANSFER">Bank Transfer</option>
            </Select>
          </div>
          <div className="col-span-2 flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button onClick={handleCreateInvoice}>Issue Invoice</Button>
          </div>
        </div>
      </Modal>

      <Modal open={!!payInv} onClose={() => setPayInv(null)} title={`Collect Payment · ${payInv?.invoice_no}`}>
        <div className="space-y-3 text-xs">
          <p className="text-[#64748B]">Patient: <strong className="text-[#0F172A]">{payInv?.patient_name}</strong> · Balance Due: <strong className="text-[#DC2626]">{formatINR(payInv?.balance_due)}</strong></p>
          <div>
            <label className="mb-1 block font-medium">Amount (INR)</label>
            <Input type="number" value={payAmount} onChange={(e) => setPayAmount(e.target.value)} />
          </div>
          <div>
            <label className="mb-1 block font-medium">Payment Method</label>
            <Select value={payMethod} onChange={(e) => setPayMethod(e.target.value)}>
              <option value="UPI">UPI</option>
              <option value="CARD">Card</option>
              <option value="CASH">Cash</option>
              <option value="BANK_TRANSFER">Bank Transfer</option>
            </Select>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setPayInv(null)}>Cancel</Button>
            <Button onClick={handleRecordPayment}>Record Payment & Post Ledger</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
