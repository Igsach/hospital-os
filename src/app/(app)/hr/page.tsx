"use client";

import React, { useEffect, useState } from "react";
import { UserCheck } from "lucide-react";
import { Badge, Card, CardHeader, statusVariant } from "@/components/ui/primitives";
import { formatDate, formatINR } from "@/lib/utils";

export default function HrPage() {
  const [employees, setEmployees] = useState<any[]>([]);

  useEffect(() => {
    fetch("/api/v1/operations?section=hr", { cache: "no-store" })
      .then((r) => r.json())
      .then((j) => j.ok && setEmployees(j.data.employees || []));
  }, []);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-[#0F172A]">HR, Attendance & Payroll</h1>
        <p className="text-xs text-[#64748B]">Hospital staff directory, designations, department allocation & base salary register</p>
      </div>

      <Card className="overflow-hidden">
        <CardHeader title="Employee Directory" action={<UserCheck className="h-4 w-4 text-[#2563EB]" />} />
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-semibold uppercase text-[#64748B]">
                <th className="px-4 py-3">Emp Code</th>
                <th className="px-4 py-3">Name</th>
                <th className="px-4 py-3">Designation</th>
                <th className="px-4 py-3">Department</th>
                <th className="px-4 py-3">Monthly Base</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0] text-xs">
              {employees.map((e) => (
                <tr key={e.id}>
                  <td className="px-4 py-3 font-mono font-semibold text-[#2563EB]">{e.employee_code}</td>
                  <td className="px-4 py-3 font-semibold text-[#0F172A]">{e.full_name}</td>
                  <td className="px-4 py-3 text-[#64748B]">{e.designation}</td>
                  <td className="px-4 py-3">{e.department_name || "Administration"}</td>
                  <td className="px-4 py-3 font-mono font-semibold">{formatINR(e.base_salary)}</td>
                  <td className="px-4 py-3"><Badge variant={statusVariant(e.status)}>{e.status}</Badge></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
