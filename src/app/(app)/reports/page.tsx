"use client";

import React, { useEffect, useState } from "react";
import { BarChart3, Download, Printer } from "lucide-react";
import { Button, Card, CardHeader } from "@/components/ui/primitives";
import { exportToCsv, formatINR } from "@/lib/utils";

export default function ReportsPage() {
  const [dash, setDash] = useState<any>(null);

  useEffect(() => {
    fetch("/api/v1/dashboard?range=month", { cache: "no-store" })
      .then((r) => r.json())
      .then((j) => j.ok && setDash(j.data));
  }, []);

  if (!dash) return <div className="p-8 text-center text-xs text-[#64748B]">Compiling analytics reports...</div>;

  return (
    <div className="space-y-5">
      <div className="no-print flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[#0F172A]">Reports & Executive Analytics</h1>
          <p className="text-xs text-[#64748B]">Patient growth, revenue collection, doctor performance & bed utilization exports</p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => exportToCsv("doctor-performance.csv", dash.charts.doctorPerformance)}
          >
            <Download className="h-3.5 w-3.5" /> Export Excel/CSV
          </Button>
          <Button size="sm" onClick={() => window.print()}>
            <Printer className="h-3.5 w-3.5" /> Print / PDF
          </Button>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-3 text-xs">
        <Card className="p-4">
          <p className="text-[#64748B]">Monthly Collected Revenue</p>
          <p className="mt-1 text-2xl font-bold text-[#16A34A] tabular-nums">{formatINR(dash.kpis.revenueInRange)}</p>
        </Card>
        <Card className="p-4">
          <p className="text-[#64748B]">Outstanding Receivables</p>
          <p className="mt-1 text-2xl font-bold text-[#DC2626] tabular-nums">{formatINR(dash.kpis.pendingPayments)}</p>
        </Card>
        <Card className="p-4">
          <p className="text-[#64748B]">Bed Utilization</p>
          <p className="mt-1 text-2xl font-bold text-[#2563EB] tabular-nums">
            {dash.kpis.occupiedBeds} / {dash.kpis.totalBeds} Beds
          </p>
        </Card>
      </div>

      <Card>
        <CardHeader title="Doctor Performance Summary" action={<BarChart3 className="h-4 w-4 text-[#2563EB]" />} />
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-semibold uppercase text-[#64748B]">
                <th className="px-4 py-3">Doctor</th>
                <th className="px-4 py-3">Specialty</th>
                <th className="px-4 py-3">Consultations</th>
                <th className="px-4 py-3">Fee Generated</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {dash.charts.doctorPerformance.map((d: any, i: number) => (
                <tr key={i}>
                  <td className="px-4 py-3 font-semibold text-[#0F172A]">Dr. {d.doctor}</td>
                  <td className="px-4 py-3 text-[#64748B]">{d.specialty}</td>
                  <td className="px-4 py-3 font-mono">{d.consultations}</td>
                  <td className="px-4 py-3 font-mono font-semibold text-[#16A34A]">{formatINR(d.revenue)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
