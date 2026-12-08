"use client";

import React, { useEffect, useState } from "react";
import { ShieldCheck } from "lucide-react";
import { Badge, Card, CardHeader, statusVariant } from "@/components/ui/primitives";
import { formatDateTime, formatINR } from "@/lib/utils";

export default function InsurancePage() {
  const [claims, setClaims] = useState<any[]>([]);

  useEffect(() => {
    fetch("/api/v1/operations?section=insurance", { cache: "no-store" })
      .then((r) => r.json())
      .then((j) => j.ok && setClaims(j.data.claims || []));
  }, []);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-[#0F172A]">Insurance & TPA Cashless Desk</h1>
        <p className="text-xs text-[#64748B]">Pre-authorization requests, TPA tracking, NHCX-ready claims & settlements</p>
      </div>

      <Card className="overflow-hidden">
        <CardHeader title="Active Insurance & TPA Claims" action={<ShieldCheck className="h-4 w-4 text-[#2563EB]" />} />
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-semibold uppercase text-[#64748B]">
                <th className="px-4 py-3">Claim #</th>
                <th className="px-4 py-3">Patient</th>
                <th className="px-4 py-3">Insurer & TPA</th>
                <th className="px-4 py-3">Requested</th>
                <th className="px-4 py-3">Approved</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0] text-xs">
              {claims.map((c) => (
                <tr key={c.id}>
                  <td className="px-4 py-3">
                    <p className="font-mono font-semibold text-[#2563EB]">{c.claim_number}</p>
                    <p className="text-[11px] text-[#64748B]">{formatDateTime(c.submitted_at)}</p>
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-semibold text-[#0F172A]">{c.patient_name}</p>
                    <p className="text-[11px] text-[#64748B]">{c.uhid} · {c.policy_number}</p>
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-medium text-[#0F172A]">{c.insurer_name}</p>
                    <p className="text-[11px] text-[#64748B]">{c.tpa_name}</p>
                  </td>
                  <td className="px-4 py-3 font-mono">{formatINR(c.requested_amount)}</td>
                  <td className="px-4 py-3 font-mono font-semibold text-[#16A34A]">{formatINR(c.approved_amount)}</td>
                  <td className="px-4 py-3"><Badge variant={statusVariant(c.status)}>{c.status}</Badge></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
