"use client";

import React, { useEffect, useState } from "react";
import { Building2, Plus, Shield, Users } from "lucide-react";
import { Badge, Button, Card, CardHeader, Input, Modal, Select, statusVariant } from "@/components/ui/primitives";
import { formatDateTime } from "@/lib/utils";

export default function SettingsPage() {
  const [data, setData] = useState<any>(null);
  const [tab, setTab] = useState("hospital");
  const [hospForm, setHospForm] = useState({ name: "", phone: "", email: "", address: "", gstNumber: "", abdmHfrId: "" });
  const [userOpen, setUserOpen] = useState(false);
  const [userForm, setUserForm] = useState({ fullName: "", email: "", phone: "", roleId: "", password: "" });
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  const load = async () => {
    const res = await fetch("/api/v1/settings", { cache: "no-store" });
    if (res.ok) {
      const j = await res.json();
      setData(j.data);
      const h = j.data.hospital;
      if (h) {
        setHospForm({
          name: h.name || "",
          phone: h.phone || "",
          email: h.email || "",
          address: h.address || "",
          gstNumber: h.gst_number || "",
          abdmHfrId: h.abdm_hfr_id || "",
        });
      }
      if (!userForm.roleId && j.data.roles?.[0]) {
        setUserForm((f) => ({ ...f, roleId: j.data.roles[0].id }));
      }
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSaveHospital = async () => {
    setSavedMsg(null);
    const res = await fetch("/api/v1/settings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "UPDATE_HOSPITAL", ...hospForm }),
    });
    if (res.ok) {
      setSavedMsg("Hospital profile updated & audited.");
      load();
    }
  };

  const handleCreateUser = async () => {
    const res = await fetch("/api/v1/settings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "CREATE_USER", ...userForm }),
    });
    if (res.ok) {
      setUserOpen(false);
      setUserForm({ ...userForm, fullName: "", email: "", password: "" });
      load();
    }
  };

  if (!data) return <div className="p-8 text-center text-xs text-[#64748B]">Loading Admin Settings...</div>;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-[#0F172A]">Enterprise Settings, RBAC & Audit Logs</h1>
        <p className="text-xs text-[#64748B]">Hospital profile, multi-branch setup, staff accounts, roles & immutable audit trail</p>
      </div>

      {savedMsg && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs font-medium text-[#16A34A]">
          {savedMsg}
        </div>
      )}

      <div className="flex flex-wrap gap-1 border-b border-[#E2E8F0]">
        {[
          { id: "hospital", label: "Hospital & Branches" },
          { id: "users", label: "Users & RBAC Roles" },
          { id: "departments", label: "Departments" },
          { id: "audit", label: "Security Audit Logs" },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`px-4 py-2.5 text-xs font-semibold border-b-2 cursor-pointer ${
              tab === t.id ? "border-[#2563EB] text-[#2563EB]" : "border-transparent text-[#64748B]"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === "hospital" && (
        <div className="grid gap-5 lg:grid-cols-2">
          <Card className="p-5 space-y-3 text-xs">
            <h2 className="text-sm font-semibold text-[#0F172A]">Hospital Profile & Compliance IDs</h2>
            <div>
              <label className="mb-1 block font-medium">Hospital Name</label>
              <Input value={hospForm.name} onChange={(e) => setHospForm({ ...hospForm, name: e.target.value })} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block font-medium">ABDM HFR ID</label>
                <Input value={hospForm.abdmHfrId} onChange={(e) => setHospForm({ ...hospForm, abdmHfrId: e.target.value })} />
              </div>
              <div>
                <label className="mb-1 block font-medium">GSTIN</label>
                <Input value={hospForm.gstNumber} onChange={(e) => setHospForm({ ...hospForm, gstNumber: e.target.value })} />
              </div>
              <div>
                <label className="mb-1 block font-medium">Phone</label>
                <Input value={hospForm.phone} onChange={(e) => setHospForm({ ...hospForm, phone: e.target.value })} />
              </div>
              <div>
                <label className="mb-1 block font-medium">Email</label>
                <Input value={hospForm.email} onChange={(e) => setHospForm({ ...hospForm, email: e.target.value })} />
              </div>
            </div>
            <div>
              <label className="mb-1 block font-medium">Address</label>
              <Input value={hospForm.address} onChange={(e) => setHospForm({ ...hospForm, address: e.target.value })} />
            </div>
            <Button onClick={handleSaveHospital}>Save Hospital Profile</Button>
          </Card>

          <Card>
            <CardHeader title="Registered Branches" action={<Building2 className="h-4 w-4 text-[#2563EB]" />} />
            <div className="divide-y divide-[#E2E8F0] px-5 text-xs">
              {data.branches.map((b: any) => (
                <div key={b.id} className="py-3 flex items-center justify-between">
                  <div>
                    <p className="font-semibold text-[#0F172A]">{b.name} ({b.code})</p>
                    <p className="text-[#64748B]">{b.address}, {b.city} · {b.phone}</p>
                  </div>
                  <Badge variant={b.is_primary ? "primary" : "neutral"}>{b.is_primary ? "PRIMARY" : "BRANCH"}</Badge>
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}

      {tab === "users" && (
        <div className="grid gap-5 lg:grid-cols-3">
          <Card className="lg:col-span-2 overflow-hidden">
            <CardHeader
              title="Staff User Accounts"
              action={
                <Button size="sm" onClick={() => setUserOpen(true)}>
                  <Plus className="h-3.5 w-3.5" /> Add Staff User
                </Button>
              }
            />
            <div className="divide-y divide-[#E2E8F0] px-5 text-xs">
              {data.users.map((u: any) => (
                <div key={u.id} className="py-3 flex items-center justify-between">
                  <div>
                    <p className="font-semibold text-[#0F172A]">{u.full_name}</p>
                    <p className="text-[#64748B]">{u.email} · Last login: {formatDateTime(u.last_login_at)}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant="primary">{u.role_name}</Badge>
                    <Badge variant={statusVariant(u.status)}>{u.status}</Badge>
                  </div>
                </div>
              ))}
            </div>
          </Card>

          <Card>
            <CardHeader title="RBAC Roles Matrix" action={<Shield className="h-4 w-4 text-[#16A34A]" />} />
            <div className="divide-y divide-[#E2E8F0] px-4 text-xs">
              {data.roles.map((r: any) => (
                <div key={r.id} className="py-2.5 flex items-center justify-between">
                  <div>
                    <p className="font-semibold text-[#0F172A]">{r.name}</p>
                    <p className="text-[11px] text-[#64748B]">{r.description}</p>
                  </div>
                  <Badge variant="neutral">{r.permission_count} perms</Badge>
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}

      {tab === "departments" && (
        <Card>
          <CardHeader title="Clinical & Operational Departments" />
          <div className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4 text-xs">
            {data.departments.map((d: any) => (
              <div key={d.id} className="rounded-lg border border-[#E2E8F0] p-3">
                <div className="flex justify-between">
                  <span className="font-semibold text-[#0F172A]">{d.name}</span>
                  <Badge variant="primary">{d.code}</Badge>
                </div>
                <p className="mt-1 text-[#64748B]">{d.floor_wing}</p>
              </div>
            ))}
          </div>
        </Card>
      )}

      {tab === "audit" && (
        <Card>
          <CardHeader title="Immutable Security & Clinical Audit Trail" action={<Users className="h-4 w-4 text-[#0F172A]" />} />
          <div className="divide-y divide-[#E2E8F0] px-5 text-xs">
            {data.auditLogs.map((l: any) => (
              <div key={l.id} className="py-2.5 flex items-center justify-between gap-3">
                <div>
                  <span className="font-semibold text-[#0F172A]">{l.user_name || "System"}</span>
                  <span className="mx-1.5 text-[#64748B]">·</span>
                  <Badge variant="neutral">{l.module}.{l.action}</Badge>
                  <p className="mt-0.5 text-[#64748B]">{l.summary}</p>
                </div>
                <span className="text-[11px] text-[#64748B] whitespace-nowrap">{formatDateTime(l.created_at)}</span>
              </div>
            ))}
          </div>
        </Card>
      )}

      <Modal open={userOpen} onClose={() => setUserOpen(false)} title="Create Staff User Account">
        <div className="space-y-3 text-xs">
          <div>
            <label className="mb-1 block font-medium">Full Name *</label>
            <Input value={userForm.fullName} onChange={(e) => setUserForm({ ...userForm, fullName: e.target.value })} />
          </div>
          <div>
            <label className="mb-1 block font-medium">Email *</label>
            <Input type="email" value={userForm.email} onChange={(e) => setUserForm({ ...userForm, email: e.target.value })} />
          </div>
          <div>
            <label className="mb-1 block font-medium">Role *</label>
            <Select value={userForm.roleId} onChange={(e) => setUserForm({ ...userForm, roleId: e.target.value })}>
              {data.roles.map((r: any) => (
                <option key={r.id} value={r.id}>{r.name}</option>
              ))}
            </Select>
          </div>
          <div>
            <label className="mb-1 block font-medium">Initial Password (min 8 chars) *</label>
            <Input type="password" value={userForm.password} onChange={(e) => setUserForm({ ...userForm, password: e.target.value })} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setUserOpen(false)}>Cancel</Button>
            <Button onClick={handleCreateUser}>Create Account</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
