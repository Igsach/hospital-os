"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { flexRender, type RowSelectionState } from "@tanstack/react-table";
import {
  getCoreRowModel,
  legacyCreateColumnHelper,
  useLegacyTable,
  type LegacyColumnDef,
} from "@tanstack/react-table/legacy";
import {
  AlertCircle,
  Columns3,
  Download,
  Eye,
  Plus,
  Search,
  Trash2,
  UserPlus,
} from "lucide-react";
import {
  Badge,
  Button,
  Card,
  Input,
  Modal,
  Select,
  statusVariant,
} from "@/components/ui/primitives";
import { exportToCsv, formatDate } from "@/lib/utils";

interface PatientRow {
  id: string;
  uhid: string;
  full_name: string;
  gender: string;
  age_years: number | null;
  mobile: string;
  blood_group: string | null;
  patient_category: string;
  abha_number: string | null;
  city: string | null;
  allergies_summary: string | null;
  registered_at: string;
  last_visit_at: string | null;
  status: string;
}

const columnHelper = legacyCreateColumnHelper<PatientRow>();

export default function PatientsPage() {
  const [items, setItems] = useState<PatientRow[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);

  const [q, setQ] = useState("");
  const [gender, setGender] = useState("");
  const [category, setCategory] = useState("");
  const [bloodGroup, setBloodGroup] = useState("");
  const [sortBy, setSortBy] = useState("registered_at");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");

  const [rowSelection, setRowSelection] = useState<RowSelectionState>({});
  const [columnVisibility, setColumnVisibility] = useState<Record<string, boolean>>({
    blood_group: true,
    abha_number: true,
    last_visit_at: true,
  });
  const [colMenuOpen, setColMenuOpen] = useState(false);

  // Registration modal state
  const [regOpen, setRegOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [dupMatches, setDupMatches] = useState<Array<{ id: string; uhid: string; full_name: string; mobile: string }>>([]);
  const [form, setForm] = useState({
    fullName: "",
    dateOfBirth: "",
    ageYears: "",
    gender: "Male",
    bloodGroup: "O+",
    mobile: "",
    alternateMobile: "",
    email: "",
    address: "",
    city: "Bengaluru",
    state: "Karnataka",
    pinCode: "560038",
    abhaNumber: "",
    patientCategory: "GENERAL",
    insuranceProvider: "",
    insurancePolicyNo: "",
    allergiesSummary: "",
    chronicConditions: "",
    currentMedications: "",
    emergencyContactName: "",
    emergencyContactPhone: "",
    emergencyContactRelation: "Spouse",
    guardianName: "",
  });

  const loadPatients = async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        page: String(page),
        pageSize: "12",
        sortBy,
        sortDir,
      });
      if (q) qs.set("q", q);
      if (gender) qs.set("gender", gender);
      if (category) qs.set("category", category);
      if (bloodGroup) qs.set("bloodGroup", bloodGroup);

      const res = await fetch(`/api/v1/patients?${qs.toString()}`, { cache: "no-store" });
      if (res.ok) {
        const json = await res.json();
        setItems(json.data.items || []);
        setTotal(json.data.total || 0);
        setTotalPages(json.data.totalPages || 1);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const t = setTimeout(loadPatients, 180);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, gender, category, bloodGroup, page, sortBy, sortDir]);

  const handleRegister = async (forceCreate = false) => {
    setSubmitting(true);
    setFormError(null);
    try {
      const res = await fetch("/api/v1/patients", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          ageYears: form.ageYears ? Number(form.ageYears) : null,
          forceCreate,
        }),
      });
      const json = await res.json();
      if (res.status === 409 && json.data?.duplicateDetected) {
        setDupMatches(json.data.matches);
        return;
      }
      if (!res.ok || !json.ok) {
        setFormError(json.details?.[0]?.message || json.error || "Registration failed");
        return;
      }
      setDupMatches([]);
      setRegOpen(false);
      setForm({
        ...form,
        fullName: "",
        mobile: "",
        email: "",
        abhaNumber: "",
        allergiesSummary: "",
        chronicConditions: "",
      });
      loadPatients();
    } finally {
      setSubmitting(false);
    }
  };

  const handleBulkExport = () => {
    const selectedIds = Object.keys(rowSelection).filter((k) => rowSelection[k]);
    const rowsToExport =
      selectedIds.length > 0
        ? items.filter((_, idx) => selectedIds.includes(String(idx)))
        : items;
    exportToCsv(
      "hospitalos-patients.csv",
      rowsToExport.map((p) => ({
        UHID: p.uhid,
        Name: p.full_name,
        Gender: p.gender,
        Age: p.age_years ?? "",
        Mobile: p.mobile,
        BloodGroup: p.blood_group ?? "",
        Category: p.patient_category,
        ABHA: p.abha_number ?? "",
        Registered: formatDate(p.registered_at),
        Status: p.status,
      }))
    );
  };

  const handleArchivePatient = async (id: string, name: string) => {
    if (!confirm(`Archive patient record for ${name}?`)) return;
    const res = await fetch(`/api/v1/patients/${id}`, { method: "DELETE" });
    if (res.ok) loadPatients();
  };

  const columns = useMemo<LegacyColumnDef<PatientRow, any>[]>(
    () => [
      columnHelper.display({
        id: "select",
        header: ({ table }) => (
          <input
            type="checkbox"
            checked={table.getIsAllRowsSelected()}
            onChange={table.getToggleAllRowsSelectedHandler()}
            aria-label="Select all patients"
          />
        ),
        cell: ({ row }) => (
          <input
            type="checkbox"
            checked={row.getIsSelected()}
            onChange={row.getToggleSelectedHandler()}
            aria-label={`Select ${row.original.full_name}`}
          />
        ),
      }),
      columnHelper.accessor("uhid", {
        header: "UHID",
        cell: (info) => <span className="font-mono text-xs font-semibold text-[#2563EB]">{info.getValue()}</span>,
      }),
      columnHelper.accessor("full_name", {
        header: "Patient Name",
        cell: (info) => (
          <div>
            <Link href={`/patients/${info.row.original.id}`} className="font-semibold text-[#0F172A] hover:text-[#2563EB]">
              {info.getValue()}
            </Link>
            {info.row.original.allergies_summary && info.row.original.allergies_summary !== "None Known" && (
              <p className="text-[11px] text-[#DC2626]">Allergy: {info.row.original.allergies_summary}</p>
            )}
          </div>
        ),
      }),
      columnHelper.display({
        id: "demographics",
        header: "Gender / Age",
        cell: ({ row }) => (
          <span className="text-xs text-[#0F172A]">
            {row.original.gender} · {row.original.age_years ?? "—"} yrs
          </span>
        ),
      }),
      columnHelper.accessor("mobile", {
        header: "Mobile",
        cell: (info) => <span className="font-mono text-xs text-[#0F172A]">{info.getValue()}</span>,
      }),
      columnHelper.accessor("blood_group", {
        header: "Blood",
        cell: (info) => <Badge variant="danger">{info.getValue() || "N/A"}</Badge>,
      }),
      columnHelper.accessor("patient_category", {
        header: "Category",
        cell: (info) => <Badge variant="neutral">{info.getValue()}</Badge>,
      }),
      columnHelper.accessor("abha_number", {
        header: "ABHA ID",
        cell: (info) => <span className="font-mono text-[11px] text-[#64748B]">{info.getValue() || "—"}</span>,
      }),
      columnHelper.accessor("last_visit_at", {
        header: "Last Visit",
        cell: (info) => <span className="text-xs text-[#64748B]">{formatDate(info.getValue())}</span>,
      }),
      columnHelper.accessor("registered_at", {
        header: "Registered",
        cell: (info) => <span className="text-xs text-[#64748B]">{formatDate(info.getValue())}</span>,
      }),
      columnHelper.accessor("status", {
        header: "Status",
        cell: (info) => <Badge variant={statusVariant(info.getValue())}>{info.getValue()}</Badge>,
      }),
      columnHelper.display({
        id: "actions",
        header: "Actions",
        cell: ({ row }) => (
          <div className="flex items-center gap-1">
            <Link
              href={`/patients/${row.original.id}`}
              className="rounded-md p-1.5 text-[#2563EB] hover:bg-blue-50"
              title="Open Patient 360 Profile"
            >
              <Eye className="h-3.5 w-3.5" />
            </Link>
            <button
              type="button"
              onClick={() => handleArchivePatient(row.original.id, row.original.full_name)}
              className="rounded-md p-1.5 text-[#64748B] hover:bg-red-50 hover:text-[#DC2626] cursor-pointer"
              title="Archive Patient"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        ),
      }),
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [items]
  );

  const table = useLegacyTable({
    data: items,
    columns: columns as LegacyColumnDef<PatientRow, any>[],
    state: { rowSelection, columnVisibility },
    onRowSelectionChange: setRowSelection,
    onColumnVisibilityChange: setColumnVisibility,
    getCoreRowModel: getCoreRowModel(),
  });

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[#0F172A]">Patient Management & Directory</h1>
          <p className="text-xs text-[#64748B]">
            {total} registered patients · Duplicate mobile & ABHA protection enabled
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={handleBulkExport}>
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </Button>
          <Button size="sm" onClick={() => setRegOpen(true)}>
            <UserPlus className="h-3.5 w-3.5" />
            Register Patient
          </Button>
        </div>
      </div>

      {/* Filters & Toolbar */}
      <Card className="p-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
            <Input
              value={q}
              onChange={(e) => {
                setPage(1);
                setQ(e.target.value);
              }}
              placeholder="Search by Name, UHID, Mobile, ABHA..."
              className="pl-9"
            />
          </div>

          <Select
            value={gender}
            onChange={(e) => {
              setPage(1);
              setGender(e.target.value);
            }}
            className="w-32"
          >
            <option value="">All Genders</option>
            <option value="Male">Male</option>
            <option value="Female">Female</option>
            <option value="Other">Other</option>
          </Select>

          <Select
            value={category}
            onChange={(e) => {
              setPage(1);
              setCategory(e.target.value);
            }}
            className="w-40"
          >
            <option value="">All Categories</option>
            <option value="GENERAL">General</option>
            <option value="INSURANCE">Insurance</option>
            <option value="CORPORATE">Corporate</option>
            <option value="SENIOR_CITIZEN">Senior Citizen</option>
          </Select>

          <Select
            value={bloodGroup}
            onChange={(e) => {
              setPage(1);
              setBloodGroup(e.target.value);
            }}
            className="w-32"
          >
            <option value="">Blood Group</option>
            {["A+", "A-", "B+", "B-", "O+", "O-", "AB+", "AB-"].map((bg) => (
              <option key={bg} value={bg}>
                {bg}
              </option>
            ))}
          </Select>

          <Select
            value={`${sortBy}:${sortDir}`}
            onChange={(e) => {
              const [sb, sd] = e.target.value.split(":");
              setSortBy(sb);
              setSortDir(sd as "asc" | "desc");
            }}
            className="w-44"
          >
            <option value="registered_at:desc">Newest Registered</option>
            <option value="full_name:asc">Name (A-Z)</option>
            <option value="uhid:asc">UHID Ascending</option>
            <option value="age_years:desc">Age (High-Low)</option>
          </Select>

          <div className="relative">
            <Button variant="outline" size="sm" onClick={() => setColMenuOpen((v) => !v)}>
              <Columns3 className="h-3.5 w-3.5" /> Columns
            </Button>
            {colMenuOpen && (
              <div className="absolute right-0 top-10 z-20 w-44 rounded-lg border border-[#E2E8F0] bg-white p-2 shadow-lg text-xs">
                {table
                  .getAllLeafColumns()
                  .filter((c) => c.id !== "select" && c.id !== "actions")
                  .map((col) => (
                    <label key={col.id} className="flex items-center gap-2 py-1 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={col.getIsVisible()}
                        onChange={col.getToggleVisibilityHandler()}
                      />
                      <span className="capitalize">{col.id.replaceAll("_", " ")}</span>
                    </label>
                  ))}
              </div>
            )}
          </div>
        </div>
      </Card>

      {/* Data Table */}
      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              {table.getHeaderGroups().map((hg) => (
                <tr key={hg.id} className="border-b border-[#E2E8F0] bg-[#F8FAFC]">
                  {hg.headers.map((header) => (
                    <th key={header.id} className="px-4 py-3 text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                      {header.isPlaceholder ? null : flexRender(header.column.columnDef.header, header.getContext())}
                    </th>
                  ))}
                </tr>
              ))}
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {loading ? (
                <tr>
                  <td colSpan={12} className="px-4 py-10 text-center text-xs text-[#64748B]">
                    Loading patient directory...
                  </td>
                </tr>
              ) : table.getRowModel().rows.length === 0 ? (
                <tr>
                  <td colSpan={12} className="px-4 py-10 text-center text-xs text-[#64748B]">
                    No patients match your active search or filters.
                  </td>
                </tr>
              ) : (
                table.getRowModel().rows.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50/70">
                    {row.getVisibleCells().map((cell) => (
                      <td key={cell.id} className="px-4 py-3 text-xs">
                        {flexRender(cell.column.columnDef.cell, cell.getContext())}
                      </td>
                    ))}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="flex items-center justify-between border-t border-[#E2E8F0] px-4 py-3 text-xs text-[#64748B]">
          <span>
            Showing page {page} of {totalPages} ({total} total patients)
          </span>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
              Previous
            </Button>
            <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
              Next
            </Button>
          </div>
        </div>
      </Card>

      {/* Register Patient Modal */}
      <Modal
        open={regOpen}
        onClose={() => {
          setRegOpen(false);
          setDupMatches([]);
          setFormError(null);
        }}
        title="Register New Patient"
        subtitle="UHID is automatically generated upon registration. Duplicate mobile/ABHA checks run automatically."
        maxWidth="max-w-3xl"
      >
        <div className="space-y-4">
          {formError && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-[#DC2626]">
              {formError}
            </div>
          )}

          {dupMatches.length > 0 && (
            <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs">
              <div className="flex items-center gap-2 font-semibold text-amber-900">
                <AlertCircle className="h-4 w-4 text-amber-600" />
                Potential Duplicate Patient Detected
              </div>
              <div className="mt-2 space-y-1">
                {dupMatches.map((m) => (
                  <div key={m.id} className="flex items-center justify-between">
                    <span>{m.full_name} ({m.uhid}) · {m.mobile}</span>
                    <Link href={`/patients/${m.id}`} className="font-semibold text-[#2563EB] underline">
                      Open Existing Profile
                    </Link>
                  </div>
                ))}
              </div>
              <div className="mt-3 flex justify-end gap-2">
                <Button variant="outline" size="sm" onClick={() => setDupMatches([])}>
                  Cancel
                </Button>
                <Button size="sm" onClick={() => handleRegister(true)}>
                  Override & Register Anyway
                </Button>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 text-xs">
            <div className="sm:col-span-2">
              <label className="mb-1 block font-medium">Full Name *</label>
              <Input value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} placeholder="e.g. Karthikeya Deshmukh" />
            </div>
            <div>
              <label className="mb-1 block font-medium">Mobile Number *</label>
              <Input value={form.mobile} onChange={(e) => setForm({ ...form, mobile: e.target.value })} placeholder="9845012345" />
            </div>

            <div>
              <label className="mb-1 block font-medium">Gender *</label>
              <Select value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value })}>
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Other">Other</option>
              </Select>
            </div>
            <div>
              <label className="mb-1 block font-medium">Date of Birth</label>
              <Input type="date" value={form.dateOfBirth} onChange={(e) => setForm({ ...form, dateOfBirth: e.target.value })} />
            </div>
            <div>
              <label className="mb-1 block font-medium">Age (Years)</label>
              <Input type="number" value={form.ageYears} onChange={(e) => setForm({ ...form, ageYears: e.target.value })} placeholder="Auto if DOB set" />
            </div>

            <div>
              <label className="mb-1 block font-medium">Blood Group</label>
              <Select value={form.bloodGroup} onChange={(e) => setForm({ ...form, bloodGroup: e.target.value })}>
                {["O+", "O-", "A+", "A-", "B+", "B-", "AB+", "AB-"].map((bg) => (
                  <option key={bg} value={bg}>{bg}</option>
                ))}
              </Select>
            </div>
            <div>
              <label className="mb-1 block font-medium">Patient Category</label>
              <Select value={form.patientCategory} onChange={(e) => setForm({ ...form, patientCategory: e.target.value })}>
                <option value="GENERAL">General</option>
                <option value="INSURANCE">Insurance</option>
                <option value="CORPORATE">Corporate</option>
                <option value="SENIOR_CITIZEN">Senior Citizen</option>
              </Select>
            </div>
            <div>
              <label className="mb-1 block font-medium">ABHA Number (Optional)</label>
              <Input value={form.abhaNumber} onChange={(e) => setForm({ ...form, abhaNumber: e.target.value })} placeholder="91-XXXX-XXXX-XXXX" />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block font-medium">Address</label>
              <Input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} placeholder="Street, Locality" />
            </div>
            <div>
              <label className="mb-1 block font-medium">City / PIN</label>
              <Input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} />
            </div>

            <div>
              <label className="mb-1 block font-medium">Allergies</label>
              <Input value={form.allergiesSummary} onChange={(e) => setForm({ ...form, allergiesSummary: e.target.value })} placeholder="e.g. Penicillin, Sulfa" />
            </div>
            <div>
              <label className="mb-1 block font-medium">Chronic Conditions</label>
              <Input value={form.chronicConditions} onChange={(e) => setForm({ ...form, chronicConditions: e.target.value })} placeholder="e.g. Diabetes, Hypertension" />
            </div>
            <div>
              <label className="mb-1 block font-medium">Emergency Contact Phone</label>
              <Input value={form.emergencyContactPhone} onChange={(e) => setForm({ ...form, emergencyContactPhone: e.target.value })} placeholder="Kin phone" />
            </div>
          </div>

          <div className="flex justify-end gap-2 border-t border-[#E2E8F0] pt-4">
            <Button variant="outline" onClick={() => setRegOpen(false)}>
              Cancel
            </Button>
            <Button disabled={submitting} onClick={() => handleRegister(false)}>
              <Plus className="h-4 w-4" />
              {submitting ? "Registering..." : "Register Patient"}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
