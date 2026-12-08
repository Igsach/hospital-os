import { NextRequest } from "next/server";
import { z } from "zod";
import { getDb } from "@/server/db/client";
import { requireAuth, writeAuditLog } from "@/server/auth/session";
import { apiError, apiSuccess } from "@/server/http/response";

const rxItemSchema = z.object({
  medicineId: z.string().uuid().optional().nullable(),
  medicineName: z.string().min(1),
  genericName: z.string().optional().nullable(),
  strength: z.string().optional().nullable(),
  dosage: z.string().min(1),
  frequency: z.string().min(1),
  durationDays: z.coerce.number().int().min(1).max(365),
  route: z.string().default("Oral"),
  quantity: z.coerce.number().int().min(1),
  foodTiming: z.string().default("After Food"),
  instructions: z.string().optional().nullable(),
});

const createEmrSchema = z.object({
  patientId: z.string().uuid(),
  doctorId: z.string().uuid(),
  visitId: z.string().uuid().optional().nullable(),
  chiefComplaints: z.string().min(2),
  symptoms: z.string().optional().nullable(),
  examinationFindings: z.string().optional().nullable(),
  clinicalNotes: z.string().optional().nullable(),
  treatmentPlan: z.string().optional().nullable(),
  icd10Code: z.string().optional().nullable(),
  diagnosisDescription: z.string().optional().nullable(),
  followUpDate: z.string().optional().nullable(),
  prescriptionNotes: z.string().optional().nullable(),
  items: z.array(rxItemSchema).default([]),
});

export async function GET(req: NextRequest) {
  try {
    const ctx = await requireAuth("emr", "view");
    const db = await getDb();
    const patientId = req.nextUrl.searchParams.get("patientId");

    const [medicines, prescriptions, consultations] = await Promise.all([
      db.query(`SELECT id, sku, name, generic_name, strength, unit, category FROM medicines WHERE hospital_id = $1 AND is_active = TRUE ORDER BY name ASC`, [ctx.hospitalId]),
      db.query(
        `SELECT pr.*, p.full_name AS patient_name, p.uhid, p.allergies_summary, d.full_name AS doctor_name, d.registration_number, d.qualification,
                (SELECT json_agg(pi.*) FROM prescription_items pi WHERE pi.prescription_id = pr.id) AS items
         FROM prescriptions pr
         JOIN patients p ON p.id = pr.patient_id
         JOIN doctors d ON d.id = pr.doctor_id
         WHERE pr.hospital_id = $1 ${patientId ? "AND pr.patient_id = $2" : ""}
         ORDER BY pr.created_at DESC LIMIT 30`,
        patientId ? [ctx.hospitalId, patientId] : [ctx.hospitalId]
      ),
      db.query(
        `SELECT c.*, p.full_name AS patient_name, p.uhid, d.full_name AS doctor_name,
                (SELECT json_agg(dg.*) FROM diagnoses dg WHERE dg.consultation_id = c.id) AS diagnoses
         FROM consultations c
         JOIN patients p ON p.id = c.patient_id
         JOIN doctors d ON d.id = c.doctor_id
         WHERE c.hospital_id = $1 ${patientId ? "AND c.patient_id = $2" : ""}
         ORDER BY c.created_at DESC LIMIT 30`,
        patientId ? [ctx.hospitalId, patientId] : [ctx.hospitalId]
      ),
    ]);

    return apiSuccess({ medicines: medicines.rows, prescriptions: prescriptions.rows, consultations: consultations.rows });
  } catch (err) {
    return apiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const ctx = await requireAuth("emr", "create");
    const body = await req.json();
    const data = createEmrSchema.parse(body);
    const db = await getDb();

    const result = await db.transaction(async (tx) => {
      // Check known allergies for clinical safety alert
      const patAllergies = await tx.query<{ allergen: string }>(
        `SELECT allergen FROM allergies WHERE patient_id = $1 AND status = 'ACTIVE'`,
        [data.patientId]
      );
      const allergyAlerts: string[] = [];
      for (const item of data.items) {
        const medStr = `${item.medicineName} ${item.genericName || ""}`.toLowerCase();
        for (const al of patAllergies.rows) {
          const allergen = al.allergen.toLowerCase();
          if (
            medStr.includes(allergen) ||
            (allergen.includes("penicillin") && medStr.includes("amoxicillin")) ||
            (allergen.includes("aspirin") && medStr.includes("aspirin"))
          ) {
            allergyAlerts.push(`Allergy Alert: ${item.medicineName} matches recorded allergy "${al.allergen}"`);
          }
        }
      }

      const consRes = await tx.query<{ id: string }>(
        `INSERT INTO consultations (hospital_id, visit_id, patient_id, doctor_id, chief_complaints, symptoms, examination_findings, clinical_notes, treatment_plan, follow_up_date, is_signed, signed_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,true,NOW()) RETURNING *`,
        [
          ctx.hospitalId, data.visitId || null, data.patientId, data.doctorId,
          data.chiefComplaints, data.symptoms || null, data.examinationFindings || null,
          data.clinicalNotes || null, data.treatmentPlan || null, data.followUpDate || null,
        ]
      );

      if (data.diagnosisDescription) {
        await tx.query(
          `INSERT INTO diagnoses (hospital_id, consultation_id, patient_id, icd10_code, description)
           VALUES ($1,$2,$3,$4,$5)`,
          [ctx.hospitalId, consRes.rows[0].id, data.patientId, data.icd10Code || null, data.diagnosisDescription]
        );
      }

      let prescription = null;
      if (data.items.length > 0) {
        const rxCount = await tx.query<{ count: string }>(`SELECT COUNT(*)::text AS count FROM prescriptions WHERE hospital_id = $1`, [ctx.hospitalId]);
        const rxNo = `RX-2026-${String(Number(rxCount.rows[0]?.count ?? 0) + 301)}`;

        const rxRes = await tx.query<{ id: string }>(
          `INSERT INTO prescriptions (hospital_id, rx_no, consultation_id, visit_id, patient_id, doctor_id, status, notes, doctor_signed, signed_at)
           VALUES ($1,$2,$3,$4,$5,$6,'ISSUED',$7,true,NOW()) RETURNING *`,
          [ctx.hospitalId, rxNo, consRes.rows[0].id, data.visitId || null, data.patientId, data.doctorId, data.prescriptionNotes || null]
        );
        prescription = rxRes.rows[0];

        for (const item of data.items) {
          await tx.query(
            `INSERT INTO prescription_items (prescription_id, medicine_id, medicine_name, generic_name, strength, dosage, frequency, duration_days, route, quantity, food_timing, instructions)
             VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`,
            [
              rxRes.rows[0].id, item.medicineId || null, item.medicineName, item.genericName || null,
              item.strength || null, item.dosage, item.frequency, item.durationDays,
              item.route, item.quantity, item.foodTiming, item.instructions || null,
            ]
          );
        }
      }

      if (data.visitId) {
        await tx.query(`UPDATE visits SET queue_status = 'COMPLETED', completed_at = NOW() WHERE id = $1`, [data.visitId]);
      }

      await writeAuditLog(tx, {
        hospitalId: ctx.hospitalId,
        userId: ctx.userId,
        userName: ctx.fullName,
        action: "CREATE",
        module: "emr",
        entityType: "consultation",
        entityId: consRes.rows[0].id,
        summary: `Saved signed clinical consultation & ${data.items.length} Rx items`,
      });

      return { consultation: consRes.rows[0], prescription, allergyAlerts };
    });

    return apiSuccess(result, 201);
  } catch (err) {
    return apiError(err);
  }
}
