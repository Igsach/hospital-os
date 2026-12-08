import { NextRequest } from "next/server";
import { z } from "zod";
import { getDb } from "@/server/db/client";
import { requireAuth, writeAuditLog } from "@/server/auth/session";
import { apiError, apiSuccess } from "@/server/http/response";

const createPatientSchema = z.object({
  fullName: z.string().min(2, "Full name is required"),
  dateOfBirth: z.string().optional().nullable(),
  ageYears: z.coerce.number().int().min(0).max(120).optional().nullable(),
  gender: z.enum(["Male", "Female", "Other"]),
  bloodGroup: z.string().optional().nullable(),
  mobile: z.string().regex(/^[0-9+\-\s]{10,15}$/, "Valid 10-digit mobile number required"),
  alternateMobile: z.string().optional().nullable(),
  email: z.string().email().optional().or(z.literal("")).nullable(),
  address: z.string().optional().nullable(),
  city: z.string().optional().nullable(),
  state: z.string().optional().nullable(),
  pinCode: z.string().optional().nullable(),
  abhaNumber: z.string().optional().nullable(),
  patientCategory: z.enum(["GENERAL", "INSURANCE", "CORPORATE", "SENIOR_CITIZEN", "STAFF"]).default("GENERAL"),
  insuranceProvider: z.string().optional().nullable(),
  insurancePolicyNo: z.string().optional().nullable(),
  allergiesSummary: z.string().optional().nullable(),
  chronicConditions: z.string().optional().nullable(),
  currentMedications: z.string().optional().nullable(),
  emergencyContactName: z.string().optional().nullable(),
  emergencyContactPhone: z.string().optional().nullable(),
  emergencyContactRelation: z.string().optional().nullable(),
  guardianName: z.string().optional().nullable(),
  consentSms: z.boolean().default(true),
  consentWhatsapp: z.boolean().default(true),
  consentEmail: z.boolean().default(true),
  forceCreate: z.boolean().default(false),
});

export async function GET(req: NextRequest) {
  try {
    const ctx = await requireAuth("patients", "view");
    const db = await getDb();
    const sp = req.nextUrl.searchParams;
    const q = (sp.get("q") || "").trim();
    const gender = sp.get("gender") || "";
    const category = sp.get("category") || "";
    const bloodGroup = sp.get("bloodGroup") || "";
    const status = sp.get("status") || "";
    const sortBy = sp.get("sortBy") || "registered_at";
    const sortDir = sp.get("sortDir") === "asc" ? "ASC" : "DESC";
    const page = Math.max(1, Number(sp.get("page") || 1));
    const pageSize = Math.min(100, Math.max(5, Number(sp.get("pageSize") || 15)));

    const allowedSorts: Record<string, string> = {
      registered_at: "p.registered_at",
      full_name: "p.full_name",
      uhid: "p.uhid",
      age_years: "p.age_years",
    };
    const orderCol = allowedSorts[sortBy] || "p.registered_at";

    const conditions = ["p.hospital_id = $1", "p.deleted_at IS NULL"];
    const params: unknown[] = [ctx.hospitalId];

    if (q) {
      params.push(`%${q}%`);
      conditions.push(`(p.full_name ILIKE $${params.length} OR p.uhid ILIKE $${params.length} OR p.mobile ILIKE $${params.length} OR COALESCE(p.abha_number,'') ILIKE $${params.length})`);
    }
    if (gender) {
      params.push(gender);
      conditions.push(`p.gender = $${params.length}`);
    }
    if (category) {
      params.push(category);
      conditions.push(`p.patient_category = $${params.length}`);
    }
    if (bloodGroup) {
      params.push(bloodGroup);
      conditions.push(`p.blood_group = $${params.length}`);
    }
    if (status) {
      params.push(status);
      conditions.push(`p.status = $${params.length}`);
    }

    const where = conditions.join(" AND ");
    const countRes = await db.query<{ count: string }>(`SELECT COUNT(*)::text AS count FROM patients p WHERE ${where}`, params);
    const total = Number(countRes.rows[0]?.count ?? 0);

    const offset = (page - 1) * pageSize;
    params.push(pageSize, offset);

    const rowsRes = await db.query(
      `SELECT p.*,
              (SELECT MAX(v.created_at) FROM visits v WHERE v.patient_id = p.id) AS last_visit_at
       FROM patients p
       WHERE ${where}
       ORDER BY ${orderCol} ${sortDir}
       LIMIT $${params.length - 1} OFFSET $${params.length}`,
      params
    );

    return apiSuccess({
      items: rowsRes.rows,
      total,
      page,
      pageSize,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    });
  } catch (err) {
    return apiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const ctx = await requireAuth("patients", "create");
    const body = await req.json();
    const data = createPatientSchema.parse(body);
    const db = await getDb();

    // Configurable Duplicate Patient Detection Rule:
    // Match exact mobile + similar full name OR exact ABHA number
    if (!data.forceCreate) {
      const dupRes = await db.query<{ id: string; uhid: string; full_name: string; mobile: string }>(
        `SELECT id, uhid, full_name, mobile
         FROM patients
         WHERE hospital_id = $1 AND deleted_at IS NULL
           AND (
             (mobile = $2 AND LOWER(full_name) = LOWER($3))
             OR ($4::text IS NOT NULL AND $4::text <> '' AND abha_number = $4)
           )
         LIMIT 3`,
        [ctx.hospitalId, data.mobile.trim(), data.fullName.trim(), data.abhaNumber || null]
      );
      if (dupRes.rows.length > 0) {
        return apiSuccess({ duplicateDetected: true, matches: dupRes.rows }, 409);
      }
    }

    const patient = await db.transaction(async (tx) => {
      const seqRes = await tx.query<{ count: string }>(
        `SELECT COUNT(*)::text AS count FROM patients WHERE hospital_id = $1`,
        [ctx.hospitalId]
      );
      const nextNum = Number(seqRes.rows[0]?.count ?? 0) + 1;
      const uhid = `HOS-2026-${String(nextNum).padStart(4, "0")}`;

      let computedAge = data.ageYears ?? null;
      if (!computedAge && data.dateOfBirth) {
        const dob = new Date(data.dateOfBirth);
        if (!Number.isNaN(dob.getTime())) {
          computedAge = Math.max(0, new Date().getFullYear() - dob.getFullYear());
        }
      }

      const ins = await tx.query<{ id: string }>(
        `INSERT INTO patients (
          hospital_id, branch_id, uhid, full_name, date_of_birth, age_years, gender, blood_group,
          mobile, alternate_mobile, email, address, city, state, pin_code, abha_number,
          patient_category, insurance_provider, insurance_policy_no, allergies_summary,
          chronic_conditions, current_medications, emergency_contact_name, emergency_contact_phone,
          emergency_contact_relation, guardian_name, consent_sms, consent_whatsapp, consent_email
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25,$26,$27,$28,$29)
        RETURNING *`,
        [
          ctx.hospitalId, ctx.branchId, uhid, data.fullName.trim(),
          data.dateOfBirth || null, computedAge, data.gender, data.bloodGroup || null,
          data.mobile.trim(), data.alternateMobile || null, data.email || null,
          data.address || null, data.city || null, data.state || null, data.pinCode || null,
          data.abhaNumber || null, data.patientCategory, data.insuranceProvider || null,
          data.insurancePolicyNo || null, data.allergiesSummary || null, data.chronicConditions || null,
          data.currentMedications || null, data.emergencyContactName || null, data.emergencyContactPhone || null,
          data.emergencyContactRelation || null, data.guardianName || null,
          data.consentSms, data.consentWhatsapp, data.consentEmail,
        ]
      );

      if (data.allergiesSummary && data.allergiesSummary.trim() && data.allergiesSummary.toLowerCase() !== "none known") {
        await tx.query(
          `INSERT INTO allergies (hospital_id, patient_id, allergen, allergen_type, reaction, severity, recorded_by)
           VALUES ($1,$2,$3,'DRUG',$4,'MODERATE',$5)`,
          [ctx.hospitalId, ins.rows[0].id, data.allergiesSummary.trim(), data.allergiesSummary.trim(), ctx.userId]
        );
      }

      await writeAuditLog(tx, {
        hospitalId: ctx.hospitalId,
        userId: ctx.userId,
        userName: ctx.fullName,
        action: "CREATE",
        module: "patients",
        entityType: "patient",
        entityId: ins.rows[0].id,
        summary: `Registered patient ${data.fullName} (${uhid})`,
      });

      return ins.rows[0];
    });

    return apiSuccess({ duplicateDetected: false, patient }, 201);
  } catch (err) {
    return apiError(err);
  }
}
