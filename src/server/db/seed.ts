import type { DbClient } from "./client";
import { hashPassword } from "../auth/crypto";

export async function seedDatabase(db: DbClient): Promise<void> {
  await db.transaction(async (tx) => {
    // 1. Hospital
    const hospRes = await tx.query<{ id: string }>(
      `INSERT INTO hospitals (name, code, registration_number, abdm_hfr_id, address, city, state, pin_code, phone, email, gst_number, uhid_prefix, invoice_prefix)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)
       RETURNING id`,
      [
        "Aarogya Medicity Hospital",
        "AAROGYA-BLR",
        "KA-BLR-HOSP-2021-8841",
        "IN2910004821",
        "100 Feet Road, HAL 2nd Stage, Indiranagar",
        "Bengaluru",
        "Karnataka",
        "560038",
        "+91-80-4820-9000",
        "care@aarogyamedicity.example.in",
        "29AABCA9021K1Z4",
        "HOS",
        "INV",
      ]
    );
    const hospitalId = hospRes.rows[0].id;

    // 2. Branches
    const branchMainRes = await tx.query<{ id: string }>(
      `INSERT INTO branches (hospital_id, name, code, address, city, state, pin_code, phone, email, is_primary)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING id`,
      [hospitalId, "Indiranagar Main Campus", "BLR-IND", "100 Feet Road, Indiranagar", "Bengaluru", "Karnataka", "560038", "+91-80-4820-9001", "indiranagar@aarogyamedicity.example.in", true]
    );
    const branchMainId = branchMainRes.rows[0].id;

    const branchWfRes = await tx.query<{ id: string }>(
      `INSERT INTO branches (hospital_id, name, code, address, city, state, pin_code, phone, email, is_primary)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING id`,
      [hospitalId, "Whitefield Heart & Trauma", "BLR-WFD", "ITPL Main Road, Whitefield", "Bengaluru", "Karnataka", "560066", "+91-80-4820-9002", "whitefield@aarogyamedicity.example.in", false]
    );
    const branchWfId = branchWfRes.rows[0].id;

    await tx.query(
      `INSERT INTO branches (hospital_id, name, code, address, city, state, pin_code, phone, email, is_primary)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
      [hospitalId, "Jayanagar Day-Care Clinic", "BLR-JYN", "11th Main Road, 4th Block, Jayanagar", "Bengaluru", "Karnataka", "560011", "+91-80-4820-9003", "jayanagar@aarogyamedicity.example.in", false]
    );

    // 3. Departments
    const deptDefs = [
      ["General Medicine", "GENMED", "Block A · Floor 1", "Primary internal medicine and chronic disease care"],
      ["Cardiology", "CARD", "Block B · Floor 2", "Interventional & non-invasive cardiology"],
      ["Orthopedics", "ORTHO", "Block A · Floor 3", "Joint replacement, spine & trauma surgery"],
      ["Pediatrics", "PED", "Block C · Floor 1", "Neonatology & pediatric care"],
      ["Obstetrics & Gynecology", "OBG", "Block C · Floor 2", "Maternity, high-risk obstetrics & gynecology"],
      ["Neurology", "NEURO", "Block B · Floor 3", "Stroke clinic, epilepsy & neurosciences"],
      ["Dermatology", "DERM", "Block A · Floor 2", "Clinical dermatology & cosmetology"],
      ["Emergency & Trauma", "EMER", "Ground Floor · ER Wing", "24x7 emergency resuscitation & trauma"],
    ] as const;

    const deptIds: Record<string, string> = {};
    for (const [name, code, floor, desc] of deptDefs) {
      const r = await tx.query<{ id: string }>(
        `INSERT INTO departments (hospital_id, branch_id, name, code, floor_wing, description)
         VALUES ($1,$2,$3,$4,$5,$6) RETURNING id`,
        [hospitalId, branchMainId, name, code, floor, desc]
      );
      deptIds[code] = r.rows[0].id;
    }

    // 4. Permissions & Roles
    const modules = [
      "dashboard", "patients", "appointments", "opd", "ipd", "doctors",
      "nursing", "emr", "pharmacy", "laboratory", "radiology", "ot", "icu",
      "beds", "billing", "insurance", "inventory", "procurement", "hr",
      "finance", "crm", "ambulance", "blood_bank", "reports", "documents", "settings",
    ];
    const actions = ["view", "create", "edit", "delete", "export"];
    const permMap: Record<string, string> = {};

    for (const mod of modules) {
      for (const act of actions) {
        const code = `${mod}.${act}`;
        const r = await tx.query<{ id: string }>(
          `INSERT INTO permissions (code, module, action, description)
           VALUES ($1,$2,$3,$4) ON CONFLICT (code) DO UPDATE SET description = EXCLUDED.description RETURNING id`,
          [code, mod, act, `${act.toUpperCase()} access on ${mod}`]
        );
        permMap[code] = r.rows[0].id;
      }
    }

    const roleDefs: Array<{ code: string; name: string; desc: string; perms: string[] }> = [
      {
        code: "SUPER_ADMIN",
        name: "Super Administrator",
        desc: "Full multi-branch enterprise platform access",
        perms: Object.keys(permMap),
      },
      {
        code: "HOSPITAL_ADMIN",
        name: "Hospital Administrator",
        desc: "Operations, clinical oversight, billing & settings",
        perms: Object.keys(permMap),
      },
      {
        code: "DOCTOR",
        name: "Consultant Doctor",
        desc: "Appointments, OPD, IPD, EMR, Prescriptions, Lab & Radiology orders",
        perms: [
          "dashboard.view", "patients.view", "patients.create", "patients.edit",
          "appointments.view", "appointments.edit", "opd.view", "opd.create", "opd.edit",
          "ipd.view", "ipd.create", "ipd.edit", "doctors.view", "emr.view", "emr.create", "emr.edit",
          "laboratory.view", "laboratory.create", "radiology.view", "radiology.create",
          "ot.view", "ot.create", "icu.view", "beds.view", "reports.view", "documents.view",
        ],
      },
      {
        code: "NURSE",
        name: "Nursing Officer",
        desc: "Vitals, OPD queue, IPD care, Bed management, ICU & Nursing",
        perms: [
          "dashboard.view", "patients.view", "appointments.view", "opd.view", "opd.edit",
          "ipd.view", "ipd.edit", "nursing.view", "nursing.create", "nursing.edit",
          "emr.view", "icu.view", "icu.create", "beds.view", "beds.edit", "pharmacy.view", "blood_bank.view",
        ],
      },
      {
        code: "RECEPTIONIST",
        name: "Front Desk & Appointments",
        desc: "Patient registration, appointments, OPD check-in, billing & CRM",
        perms: [
          "dashboard.view", "patients.view", "patients.create", "patients.edit",
          "appointments.view", "appointments.create", "appointments.edit",
          "opd.view", "opd.create", "doctors.view", "beds.view",
          "billing.view", "billing.create", "crm.view", "crm.create", "ambulance.view",
        ],
      },
      {
        code: "PHARMACIST",
        name: "Chief Pharmacist",
        desc: "Pharmacy inventory, FEFO dispensing, batches & procurement",
        perms: [
          "dashboard.view", "patients.view", "emr.view",
          "pharmacy.view", "pharmacy.create", "pharmacy.edit",
          "inventory.view", "inventory.create", "inventory.edit",
          "procurement.view", "procurement.create", "billing.view", "billing.create",
        ],
      },
      {
        code: "LAB_TECH",
        name: "Lab & Diagnostics Technician",
        desc: "Sample collection, result entry & radiology workflow",
        perms: [
          "dashboard.view", "patients.view", "laboratory.view", "laboratory.create", "laboratory.edit",
          "radiology.view", "radiology.create", "radiology.edit", "blood_bank.view",
        ],
      },
      {
        code: "BILLING_STAFF",
        name: "Billing & TPA Executive",
        desc: "Invoices, payments, refunds, insurance claims & finance",
        perms: [
          "dashboard.view", "patients.view", "billing.view", "billing.create", "billing.edit", "billing.export",
          "insurance.view", "insurance.create", "insurance.edit",
          "finance.view", "reports.view", "reports.export",
        ],
      },
    ];

    const roleIds: Record<string, string> = {};
    for (const rDef of roleDefs) {
      const rr = await tx.query<{ id: string }>(
        `INSERT INTO roles (hospital_id, name, code, description, is_system)
         VALUES ($1,$2,$3,$4,$5) RETURNING id`,
        [hospitalId, rDef.name, rDef.code, rDef.desc, true]
      );
      roleIds[rDef.code] = rr.rows[0].id;
      for (const pCode of rDef.perms) {
        if (permMap[pCode]) {
          await tx.query(
            `INSERT INTO role_permissions (role_id, permission_id) VALUES ($1,$2) ON CONFLICT DO NOTHING`,
            [rr.rows[0].id, permMap[pCode]]
          );
        }
      }
    }

    // 5. Users (Synthetic Demo Accounts)
    const userDefs = [
      { email: "admin@hospitalos.in", pass: "Admin@123", name: "Vikramaditya Rao", role: "SUPER_ADMIN", phone: "+91-98450-11001" },
      { email: "dr.sharma@hospitalos.in", pass: "Doctor@123", name: "Dr. Arvind Sharma", role: "DOCTOR", phone: "+91-98450-11002" },
      { email: "nurse.priya@hospitalos.in", pass: "Nurse@123", name: "Priya Nair", role: "NURSE", phone: "+91-98450-11003" },
      { email: "desk@hospitalos.in", pass: "Desk@123", name: "Sneha Kulkarni", role: "RECEPTIONIST", phone: "+91-98450-11004" },
      { email: "pharma@hospitalos.in", pass: "Pharma@123", name: "Raghavendra Menon", role: "PHARMACIST", phone: "+91-98450-11005" },
      { email: "lab@hospitalos.in", pass: "Lab@123", name: "Karthik Subramanian", role: "LAB_TECH", phone: "+91-98450-11006" },
      { email: "billing@hospitalos.in", pass: "Billing@123", name: "Ananya Deshmukh", role: "BILLING_STAFF", phone: "+91-98450-11007" },
    ];

    const userIds: Record<string, string> = {};
    for (const u of userDefs) {
      const ur = await tx.query<{ id: string }>(
        `INSERT INTO users (hospital_id, branch_id, role_id, full_name, email, phone, password_hash, status)
         VALUES ($1,$2,$3,$4,$5,$6,$7,'ACTIVE') RETURNING id`,
        [hospitalId, branchMainId, roleIds[u.role], u.name, u.email, u.phone, hashPassword(u.pass)]
      );
      userIds[u.email] = ur.rows[0].id;
    }

    // 6. Employees & Doctors
    const empDefs = [
      ["EMP-1001", "Vikramaditya Rao", "Medical Director & CEO", "GENMED", 240000],
      ["EMP-1002", "Dr. Arvind Sharma", "Senior Consultant Cardiologist", "CARD", 320000],
      ["EMP-1003", "Dr. Meenakshi Iyer", "Consultant General Physician", "GENMED", 210000],
      ["EMP-1004", "Dr. Rohan Verma", "Consultant Orthopedic Surgeon", "ORTHO", 275000],
      ["EMP-1005", "Dr. Kavita Hegde", "Senior Pediatrician", "PED", 195000],
      ["EMP-1006", "Dr. Siddharth Joshi", "Consultant Neurologist", "NEURO", 290000],
      ["EMP-1007", "Priya Nair", "Chief Nursing Superintendent", "EMER", 78000],
      ["EMP-1008", "Sneha Kulkarni", "Front Office Supervisor", "GENMED", 46000],
      ["EMP-1009", "Raghavendra Menon", "Chief Clinical Pharmacist", "GENMED", 68000],
      ["EMP-1010", "Karthik Subramanian", "Senior Lab Technologist", "GENMED", 54000],
    ] as const;

    const empIds: Record<string, string> = {};
    for (const [code, name, desig, deptCode, salary] of empDefs) {
      const er = await tx.query<{ id: string }>(
        `INSERT INTO employees (hospital_id, branch_id, department_id, employee_code, full_name, designation, base_salary)
         VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id`,
        [hospitalId, branchMainId, deptIds[deptCode], code, name, desig, salary]
      );
      empIds[code] = er.rows[0].id;
    }

    const docDefs = [
      {
        name: "Dr. Arvind Sharma", reg: "KMC-48291", hpr: "HPR-29-88412",
        qual: "MBBS, MD, DM (Cardiology)", spec: "Interventional Cardiology", dept: "CARD",
        exp: 16, fee: 900, fFee: 500, phone: "+91-98450-11002", email: "dr.sharma@hospitalos.in",
        userId: userIds["dr.sharma@hospitalos.in"], empId: empIds["EMP-1002"],
      },
      {
        name: "Dr. Meenakshi Iyer", reg: "KMC-51042", hpr: "HPR-29-88413",
        qual: "MBBS, MD (Internal Medicine)", spec: "Internal Medicine & Diabetology", dept: "GENMED",
        exp: 12, fee: 600, fFee: 350, phone: "+91-98450-22001", email: "dr.iyer@hospitalos.in",
        userId: null, empId: empIds["EMP-1003"],
      },
      {
        name: "Dr. Rohan Verma", reg: "KMC-49820", hpr: "HPR-29-88414",
        qual: "MBBS, MS (Ortho), MCh", spec: "Joint Replacement & Sports Injury", dept: "ORTHO",
        exp: 14, fee: 800, fFee: 450, phone: "+91-98450-22002", email: "dr.verma@hospitalos.in",
        userId: null, empId: empIds["EMP-1004"],
      },
      {
        name: "Dr. Kavita Hegde", reg: "KMC-53118", hpr: "HPR-29-88415",
        qual: "MBBS, MD (Pediatrics)", spec: "Pediatrics & Neonatology", dept: "PED",
        exp: 10, fee: 650, fFee: 350, phone: "+91-98450-22003", email: "dr.hegde@hospitalos.in",
        userId: null, empId: empIds["EMP-1005"],
      },
      {
        name: "Dr. Siddharth Joshi", reg: "KMC-46109", hpr: "HPR-29-88416",
        qual: "MBBS, DM (Neurology)", spec: "Stroke & Movement Disorders", dept: "NEURO",
        exp: 15, fee: 1000, fFee: 600, phone: "+91-98450-22004", email: "dr.joshi@hospitalos.in",
        userId: null, empId: empIds["EMP-1006"],
      },
      {
        name: "Dr. Nandini Rao", reg: "KMC-54920", hpr: "HPR-29-88417",
        qual: "MBBS, MS (OBG)", spec: "High-Risk Obstetrics & Laparoscopy", dept: "OBG",
        exp: 11, fee: 750, fFee: 400, phone: "+91-98450-22005", email: "dr.rao@hospitalos.in",
        userId: null, empId: null,
      },
    ];

    const docIds: string[] = [];
    for (const d of docDefs) {
      const dr = await tx.query<{ id: string }>(
        `INSERT INTO doctors (hospital_id, branch_id, user_id, employee_id, department_id, full_name, registration_number, hpr_id, qualification, specialization, experience_years, consultation_fee, follow_up_fee, phone, email, signature_text, status)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,'AVAILABLE') RETURNING id`,
        [hospitalId, branchMainId, d.userId, d.empId, deptIds[d.dept], d.name, d.reg, d.hpr, d.qual, d.spec, d.exp, d.fee, d.fFee, d.phone, d.email, d.name]
      );
      docIds.push(dr.rows[0].id);
      for (const dow of [1, 2, 3, 4, 5, 6]) {
        await tx.query(
          `INSERT INTO doctor_schedules (doctor_id, branch_id, day_of_week, start_time, end_time, max_patients)
           VALUES ($1,$2,$3,$4,$5,$6)`,
          [dr.rows[0].id, branchMainId, dow, "09:00", "17:00", 28]
        );
      }
    }

    // 7. Patients (Synthetic Indian Demographics)
    const patientDefs = [
      { uhid: "HOS-2026-0001", name: "Rajeshwari Venkataraman", age: 58, gender: "Female", bg: "B+", mob: "9845123401", city: "Bengaluru", cat: "SENIOR_CITIZEN", abha: "91-4820-1122-3301", allergy: "Penicillin (Skin Rash)", chronic: "Type 2 Diabetes, Hypertension" },
      { uhid: "HOS-2026-0002", name: "Suresh Babu Gowda", age: 45, gender: "Male", bg: "O+", mob: "9845123402", city: "Bengaluru", cat: "INSURANCE", abha: "91-4820-1122-3302", allergy: "None Known", chronic: "Coronary Artery Disease" },
      { uhid: "HOS-2026-0003", name: "Anjali Krishnan", age: 31, gender: "Female", bg: "A+", mob: "9845123403", city: "Mysuru", cat: "GENERAL", abha: "91-4820-1122-3303", allergy: "Sulfa Drugs", chronic: "Hypothyroidism" },
      { uhid: "HOS-2026-0004", name: "Aarav Malhotra", age: 7, gender: "Male", bg: "AB+", mob: "9845123404", city: "Bengaluru", cat: "GENERAL", abha: null, allergy: "Dust Mites", chronic: "Pediatric Asthma" },
      { uhid: "HOS-2026-0005", name: "Mohammed Farhan Siddiqui", age: 52, gender: "Male", bg: "O-", mob: "9845123405", city: "Bengaluru", cat: "CORPORATE", abha: "91-4820-1122-3305", allergy: "Aspirin (Bronchospasm)", chronic: "Hypertension, Dyslipidemia" },
      { uhid: "HOS-2026-0006", name: "Lakshmi Narayana Murthy", age: 67, gender: "Male", bg: "A-", mob: "9845123406", city: "Bengaluru", cat: "SENIOR_CITIZEN", abha: "91-4820-1122-3306", allergy: "None Known", chronic: "Osteoarthritis, BPH" },
      { uhid: "HOS-2026-0007", name: "Divya Bharati Shetty", age: 28, gender: "Female", bg: "B+", mob: "9845123407", city: "Mangaluru", cat: "INSURANCE", abha: "91-4820-1122-3307", allergy: "None Known", chronic: "Gestational Monitoring" },
      { uhid: "HOS-2026-0008", name: "Prashant Kumar Sinha", age: 39, gender: "Male", bg: "O+", mob: "9845123408", city: "Bengaluru", cat: "CORPORATE", abha: "91-4820-1122-3308", allergy: "Ibuprofen", chronic: "Cervical Spondylosis" },
      { uhid: "HOS-2026-0009", name: "Meera Subramanyam", age: 62, gender: "Female", bg: "A+", mob: "9845123409", city: "Bengaluru", cat: "SENIOR_CITIZEN", abha: "91-4820-1122-3309", allergy: "None Known", chronic: "Migraine, Vertigo" },
      { uhid: "HOS-2026-0010", name: "Nikhil Reddy", age: 34, gender: "Male", bg: "B-", mob: "9845123410", city: "Hyderabad", cat: "GENERAL", abha: null, allergy: "None Known", chronic: "None" },
      { uhid: "HOS-2026-0011", name: "Pooja Deshpande", age: 42, gender: "Female", bg: "O+", mob: "9845123411", city: "Pune", cat: "INSURANCE", abha: "91-4820-1122-3311", allergy: "Latex", chronic: "Rheumatoid Arthritis" },
      { uhid: "HOS-2026-0012", name: "Harishankar Nair", age: 71, gender: "Male", bg: "AB-", mob: "9845123412", city: "Bengaluru", cat: "SENIOR_CITIZEN", abha: "91-4820-1122-3312", allergy: "Contrast Dye", chronic: "CKD Stage 2, Hypertension" },
    ];

    const patientIds: string[] = [];
    for (let i = 0; i < patientDefs.length; i++) {
      const p = patientDefs[i];
      const daysAgo = (patientDefs.length - i) * 2;
      const pr = await tx.query<{ id: string }>(
        `INSERT INTO patients (hospital_id, branch_id, uhid, full_name, age_years, gender, blood_group, mobile, email, address, city, state, pin_code, abha_number, patient_category, insurance_provider, insurance_policy_no, allergies_summary, chronic_conditions, emergency_contact_name, emergency_contact_phone, emergency_contact_relation, registered_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,'Karnataka','560038',$12,$13,$14,$15,$16,$17,$18,$19,'Spouse', NOW() - ($20 || ' days')::INTERVAL)
         RETURNING id`,
        [
          hospitalId, branchMainId, p.uhid, p.name, p.age, p.gender, p.bg, p.mob,
          `${p.uhid.toLowerCase()}@patient.example.in`,
          `${12 + i}, 4th Cross, Indiranagar`,
          p.city, p.abha, p.cat,
          p.cat === "INSURANCE" ? "Star Health Insurance" : p.cat === "CORPORATE" ? "HDFC ERGO Corporate" : null,
          p.cat === "INSURANCE" || p.cat === "CORPORATE" ? `POL-KA-${88200 + i}` : null,
          p.allergy, p.chronic,
          `Kin of ${p.name.split(" ")[0]}`,
          `98459900${10 + i}`,
          String(daysAgo),
        ]
      );
      patientIds.push(pr.rows[0].id);

      if (p.allergy && p.allergy !== "None Known") {
        await tx.query(
          `INSERT INTO allergies (hospital_id, patient_id, allergen, allergen_type, reaction, severity, status)
           VALUES ($1,$2,$3,'DRUG',$4,'HIGH','ACTIVE')`,
          [hospitalId, pr.rows[0].id, p.allergy.split(" (")[0], p.allergy]
        );
      }
    }

    // 8. Wards & Beds (20 Beds across 5 Wards)
    const wardDefs = [
      { code: "WARD-GEN-A", name: "General Ward A", type: "GENERAL", floor: "Floor 1", rate: 1800, dept: "GENMED", beds: 6 },
      { code: "WARD-SEMI", name: "Semi-Private Wing", type: "SEMI_PRIVATE", floor: "Floor 2", rate: 3500, dept: "GENMED", beds: 4 },
      { code: "WARD-PVT", name: "Private Deluxe Suites", type: "PRIVATE", floor: "Floor 3", rate: 6500, dept: "ORTHO", beds: 4 },
      { code: "WARD-ICU", name: "Cardiac & Surgical ICU", type: "ICU", floor: "Floor 2", rate: 11500, dept: "CARD", beds: 4 },
      { code: "WARD-NICU", name: "Pediatric NICU", type: "NICU", floor: "Floor 1", rate: 9500, dept: "PED", beds: 2 },
    ];

    const bedIds: string[] = [];
    const wardIds: Record<string, string> = {};
    for (const w of wardDefs) {
      const wr = await tx.query<{ id: string }>(
        `INSERT INTO wards (hospital_id, branch_id, department_id, name, code, ward_type, floor, base_charge_per_day)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id`,
        [hospitalId, branchMainId, deptIds[w.dept], w.name, w.code, w.type, w.floor, w.rate]
      );
      wardIds[w.code] = wr.rows[0].id;
      for (let b = 1; b <= w.beds; b++) {
        const bedNum = `${w.code.replace("WARD-", "")}-${String(b).padStart(2, "0")}`;
        const br = await tx.query<{ id: string }>(
          `INSERT INTO beds (hospital_id, branch_id, ward_id, bed_number, bed_category, status, daily_rate)
           VALUES ($1,$2,$3,$4,$5,'AVAILABLE',$6) RETURNING id`,
          [hospitalId, branchMainId, wr.rows[0].id, bedNum, w.type, w.rate]
        );
        bedIds.push(br.rows[0].id);
      }
    }

    // Occupy 5 beds with Active IPD Admissions + 1 cleaning + 1 reserved
    const ipdConfigs = [
      { patIdx: 1, docIdx: 0, dept: "CARD", wardCode: "WARD-ICU", bedIdx: 14, admType: "EMERGENCY", diag: "Acute NSTEMI — Post-Angioplasty Monitoring", days: 2 },
      { patIdx: 5, docIdx: 2, dept: "ORTHO", wardCode: "WARD-PVT", bedIdx: 10, admType: "ELECTIVE", diag: "Right Total Knee Arthroplasty Recovery", days: 3 },
      { patIdx: 0, docIdx: 1, dept: "GENMED", wardCode: "WARD-SEMI", bedIdx: 6, admType: "URGENT", diag: "Uncontrolled Hyperglycemia with UTI", days: 1 },
      { patIdx: 11, docIdx: 0, dept: "CARD", wardCode: "WARD-ICU", bedIdx: 15, admType: "EMERGENCY", diag: "Hypertensive Urgency & Fluid Overload", days: 1 },
      { patIdx: 3, docIdx: 3, dept: "PED", wardCode: "WARD-NICU", bedIdx: 18, admType: "URGENT", diag: "Acute Bronchiolitis — Nebulization & Observation", days: 2 },
    ];

    const admissionIds: string[] = [];
    for (let i = 0; i < ipdConfigs.length; i++) {
      const c = ipdConfigs[i];
      const admNo = `IPD-2026-${String(i + 1).padStart(4, "0")}`;
      const ar = await tx.query<{ id: string }>(
        `INSERT INTO admissions (hospital_id, branch_id, admission_no, patient_id, attending_doctor_id, department_id, ward_id, bed_id, admission_type, admission_diagnosis, initial_assessment, treatment_plan, status, admitted_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,'ADMITTED', NOW() - ($13 || ' days')::INTERVAL)
         RETURNING id`,
        [
          hospitalId, branchMainId, admNo, patientIds[c.patIdx], docIds[c.docIdx],
          deptIds[c.dept], wardIds[c.wardCode], bedIds[c.bedIdx], c.admType,
          c.diag, "Hemodynamically stable at admission. Routine monitoring initiated.",
          "IV fluids, targeted pharmacotherapy, daily labs and consultant rounds.",
          String(c.days),
        ]
      );
      admissionIds.push(ar.rows[0].id);
      await tx.query(
        `UPDATE beds SET status = 'OCCUPIED', current_admission_id = $1 WHERE id = $2`,
        [ar.rows[0].id, bedIds[c.bedIdx]]
      );
      await tx.query(
        `INSERT INTO bed_allocations (hospital_id, admission_id, bed_id, patient_id) VALUES ($1,$2,$3,$4)`,
        [hospitalId, ar.rows[0].id, bedIds[c.bedIdx], patientIds[c.patIdx]]
      );
    }
    await tx.query(`UPDATE beds SET status = 'CLEANING' WHERE id = $1`, [bedIds[2]]);
    await tx.query(`UPDATE beds SET status = 'RESERVED' WHERE id = $1`, [bedIds[7]]);

    // 9. Appointments & OPD Visits (Today + Past/Future)
    const todayStr = new Date().toISOString().slice(0, 10);
    const apptStatuses = [
      "COMPLETED", "COMPLETED", "IN_CONSULTATION", "WAITING",
      "CHECKED_IN", "CONFIRMED", "BOOKED", "BOOKED", "CANCELLED",
    ];
    const apptSlots = ["09:15", "09:45", "10:15", "10:45", "11:15", "11:45", "14:00", "14:30", "15:00"];
    const apptIds: string[] = [];

    for (let i = 0; i < apptStatuses.length; i++) {
      const docIdx = i % docIds.length;
      const patIdx = i % patientIds.length;
      const deptCode = docDefs[docIdx].dept;
      const fee = docDefs[docIdx].fee;
      const apptNo = `APT-2026-${String(101 + i)}`;
      const ar = await tx.query<{ id: string }>(
        `INSERT INTO appointments (hospital_id, branch_id, appointment_no, patient_id, doctor_id, department_id, appointment_date, slot_time, appointment_type, token_number, consultation_fee, status, reason)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13) RETURNING id`,
        [
          hospitalId, branchMainId, apptNo, patientIds[patIdx], docIds[docIdx],
          deptIds[deptCode], todayStr, apptSlots[i], i % 4 === 0 ? "FOLLOW_UP" : "IN_PERSON",
          i + 1, fee, apptStatuses[i],
          i % 2 === 0 ? "Routine cardiac & BP evaluation" : "Follow-up diagnostic review",
        ]
      );
      apptIds.push(ar.rows[0].id);

      if (["COMPLETED", "IN_CONSULTATION", "WAITING", "CHECKED_IN"].includes(apptStatuses[i])) {
        const qStatus = apptStatuses[i] === "COMPLETED" ? "COMPLETED" : apptStatuses[i] === "IN_CONSULTATION" ? "IN_CONSULTATION" : "WAITING";
        const vr = await tx.query<{ id: string }>(
          `INSERT INTO visits (hospital_id, branch_id, visit_no, patient_id, appointment_id, doctor_id, department_id, visit_type, token_number, queue_status)
           VALUES ($1,$2,$3,$4,$5,$6,$7,'OPD',$8,$9) RETURNING id`,
          [hospitalId, branchMainId, `OPD-2026-${String(201 + i)}`, patientIds[patIdx], ar.rows[0].id, docIds[docIdx], deptIds[deptCode], i + 1, qStatus]
        );
        const visitId = vr.rows[0].id;

        await tx.query(
          `INSERT INTO vitals (hospital_id, visit_id, patient_id, bp_systolic, bp_diastolic, pulse, temperature_f, respiratory_rate, spo2, height_cm, weight_kg, bmi)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`,
          [hospitalId, visitId, patientIds[patIdx], 124 + (i * 3), 78 + (i % 8), 74 + i, 98.4, 16, 98, 168, 69 + i, 24.4]
        );

        if (apptStatuses[i] === "COMPLETED" || apptStatuses[i] === "IN_CONSULTATION") {
          const cr = await tx.query<{ id: string }>(
            `INSERT INTO consultations (hospital_id, visit_id, patient_id, doctor_id, chief_complaints, symptoms, examination_findings, clinical_notes, treatment_plan, is_signed, signed_at)
             VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,true,NOW()) RETURNING id`,
            [
              hospitalId, visitId, patientIds[patIdx], docIds[docIdx],
              "Mild exertional dyspnea and intermittent headache since 4 days",
              "Fatigue, occasional dizziness",
              "S1 S2 heard, no murmurs; lungs clear bilaterally",
              "Patient advised salt restriction and regular home BP logging.",
              "Continue antihypertensive therapy; review lipid profile after 14 days.",
            ]
          );

          await tx.query(
            `INSERT INTO diagnoses (hospital_id, consultation_id, patient_id, icd10_code, description, diagnosis_type)
             VALUES ($1,$2,$3,'I10','Essential (primary) hypertension','PRIMARY')`,
            [hospitalId, cr.rows[0].id, patientIds[patIdx]]
          );

          const rxr = await tx.query<{ id: string }>(
            `INSERT INTO prescriptions (hospital_id, rx_no, consultation_id, visit_id, patient_id, doctor_id, status, notes)
             VALUES ($1,$2,$3,$4,$5,$6,'ISSUED','Review with fasting blood sugar report in 2 weeks') RETURNING id`,
            [hospitalId, `RX-2026-${String(301 + i)}`, cr.rows[0].id, visitId, patientIds[patIdx], docIds[docIdx]]
          );

          await tx.query(
            `INSERT INTO prescription_items (prescription_id, medicine_name, generic_name, strength, dosage, frequency, duration_days, route, quantity, food_timing, instructions)
             VALUES ($1,'Telma 40','Telmisartan','40 mg','1 Tablet','1-0-0 (OD)',30,'Oral',30,'After Food','Take every morning at 8 AM'),
                    ($1,'Ecosprin 75','Aspirin','75 mg','1 Tablet','0-1-0 (OD)',30,'Oral',30,'After Food','Take after lunch')`,
            [rxr.rows[0].id]
          );
        }
      }
    }

    // 10. Pharmacy Suppliers, Medicines & Batches (FEFO)
    const supRes = await tx.query<{ id: string }>(
      `INSERT INTO suppliers (hospital_id, name, code, gstin, contact_person, phone, email, address)
       VALUES ($1,'MedPlus Institutional Distributors','SUP-MEDPLUS','29AAACM1234F1Z2','Sandeep Jain','+91-80-2211-4400','orders@medplusdist.example.in','Peenya Industrial Area, Bengaluru')
       RETURNING id`,
      [hospitalId]
    );
    const supId = supRes.rows[0].id;

    const medDefs = [
      { sku: "MED-001", name: "Telma 40", generic: "Telmisartan", mfg: "Glenmark", cat: "Cardiovascular", strength: "40 mg", unit: "Tablet", qty: 420, reorder: 100, price: 12.5, expDays: 280 },
      { sku: "MED-002", name: "Augmentin 625 Duo", generic: "Amoxicillin + Clavulanic Acid", mfg: "GSK", cat: "Antibiotic", strength: "625 mg", unit: "Tablet", qty: 35, reorder: 80, price: 24.0, expDays: 190 },
      { sku: "MED-003", name: "Dolo 650", generic: "Paracetamol", mfg: "Micro Labs", cat: "Analgesic", strength: "650 mg", unit: "Tablet", qty: 860, reorder: 200, price: 2.2, expDays: 340 },
      { sku: "MED-004", name: "Pan-D Capsule", generic: "Pantoprazole + Domperidone", mfg: "Alkem", cat: "Gastrointestinal", strength: "40 mg", unit: "Capsule", qty: 40, reorder: 120, price: 19.5, expDays: 22 },
      { sku: "MED-005", name: "Glycomet-GP 1", generic: "Glimepiride + Metformin", mfg: "USV", cat: "Antidiabetic", strength: "1mg/500mg", unit: "Tablet", qty: 240, reorder: 80, price: 14.0, expDays: 18 },
      { sku: "MED-006", name: "Atorva 20", generic: "Atorvastatin", mfg: "Zydus", cat: "Lipid Lowering", strength: "20 mg", unit: "Tablet", qty: 310, reorder: 75, price: 15.0, expDays: 310 },
      { sku: "MED-007", name: "Clexane 40mg Injection", generic: "Enoxaparin Sodium", mfg: "Sanofi", cat: "Anticoagulant", strength: "40 mg/0.4ml", unit: "Syringe", qty: 22, reorder: 30, price: 420.0, expDays: 150 },
    ];

    for (let i = 0; i < medDefs.length; i++) {
      const m = medDefs[i];
      const mr = await tx.query<{ id: string }>(
        `INSERT INTO medicines (hospital_id, sku, name, generic_name, manufacturer, category, strength, unit, reorder_level, gst_rate)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,12.00) RETURNING id`,
        [hospitalId, m.sku, m.name, m.generic, m.mfg, m.cat, m.strength, m.unit, m.reorder]
      );
      await tx.query(
        `INSERT INTO medicine_batches (hospital_id, branch_id, medicine_id, batch_number, supplier_id, purchase_price, selling_price, mrp, quantity_on_hand, expiry_date, barcode)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9, CURRENT_DATE + ($10 || ' days')::INTERVAL, $11)`,
        [hospitalId, branchMainId, mr.rows[0].id, `BTH-${2026}${i + 10}`, supId, m.price * 0.72, m.price, m.price * 1.1, m.qty, String(m.expDays), `8901234000${100 + i}`]
      );
    }

    // 11. Laboratory Tests & Orders
    const labTestDefs = [
      ["LAB-CBC", "Complete Blood Count (CBC)", "Hematology", "Whole Blood (EDTA)", "10^3/uL", 4.0, 11.0, "4.0 - 11.0", 450],
      ["LAB-LFT", "Liver Function Test (LFT)", "Biochemistry", "Serum", "U/L", 7.0, 56.0, "7 - 56", 850],
      ["LAB-KFT", "Kidney Function Test (KFT)", "Biochemistry", "Serum", "mg/dL", 0.6, 1.3, "0.6 - 1.3", 750],
      ["LAB-HBA1C", "HbA1c (Glycated Hemoglobin)", "Endocrinology", "Whole Blood", "%", 4.0, 5.6, "< 5.7% Normal", 650],
      ["LAB-LIPID", "Lipid Profile", "Biochemistry", "Serum (Fasting)", "mg/dL", 100, 200, "< 200 mg/dL", 900],
      ["LAB-TROP", "Troponin-I Quantitative", "Cardiology", "Plasma", "ng/mL", 0.0, 0.04, "< 0.04 ng/mL", 1400],
    ] as const;

    const labTestIds: string[] = [];
    for (const [code, name, cat, sample, unit, low, high, refTxt, price] of labTestDefs) {
      const tr = await tx.query<{ id: string }>(
        `INSERT INTO lab_tests (hospital_id, code, name, category, sample_type, unit, reference_range_low, reference_range_high, reference_text, price)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING id`,
        [hospitalId, code, name, cat, sample, unit, low, high, refTxt, price]
      );
      labTestIds.push(tr.rows[0].id);
    }

    const labOrderStatuses = ["ORDERED", "SAMPLE_COLLECTED", "PROCESSING", "VERIFIED", "RELEASED"];
    for (let i = 0; i < labOrderStatuses.length; i++) {
      const lor = await tx.query<{ id: string }>(
        `INSERT INTO lab_orders (hospital_id, branch_id, order_no, patient_id, doctor_id, priority, status)
         VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id`,
        [hospitalId, branchMainId, `LAB-2026-${String(501 + i)}`, patientIds[i], docIds[i % docIds.length], i === 0 ? "STAT" : "ROUTINE", labOrderStatuses[i]]
      );
      const testIdx = i % labTestIds.length;
      const isDone = labOrderStatuses[i] === "VERIFIED" || labOrderStatuses[i] === "RELEASED";
      await tx.query(
        `INSERT INTO lab_results (hospital_id, lab_order_id, lab_test_id, result_value, unit, reference_range, abnormal_flag, status)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
        [
          hospitalId, lor.rows[0].id, labTestIds[testIdx],
          isDone ? "7.4" : null,
          labTestDefs[testIdx][4], labTestDefs[testIdx][7],
          isDone && testIdx === 3 ? "HIGH" : "NORMAL",
          isDone ? "VERIFIED" : "PENDING",
        ]
      );
    }

    // 12. Tax Rules, Invoices, Payments & Ledger Entries (spanning past 14 days for real revenue charts)
    const taxZero = await tx.query<{ id: string }>(
      `INSERT INTO tax_rules (hospital_id, name, code, rate_percent, category)
       VALUES ($1,'Healthcare Services Exempt (0%)','GST-0',0,'CLINICAL') RETURNING id`,
      [hospitalId]
    );
    await tx.query(
      `INSERT INTO tax_rules (hospital_id, name, code, rate_percent, category)
       VALUES ($1,'Pharmacy Essential GST 5%','GST-5',5,'PHARMACY'),
              ($1,'Medical Consumables GST 12%','GST-12',12,'SUPPLIES')`,
      [hospitalId]
    );

    const invoiceSeeds = [
      { patIdx: 0, cat: "OPD", sub: 900, disc: 0, tax: 0, paid: 900, status: "PAID", method: "UPI", daysAgo: 0 },
      { patIdx: 1, cat: "IPD", sub: 48500, disc: 2500, tax: 0, paid: 25000, status: "PARTIAL", method: "CARD", daysAgo: 0 },
      { patIdx: 2, cat: "LAB", sub: 1950, disc: 0, tax: 0, paid: 1950, status: "PAID", method: "UPI", daysAgo: 0 },
      { patIdx: 4, cat: "PHARMACY", sub: 2400, disc: 100, tax: 115, paid: 2415, status: "PAID", method: "CASH", daysAgo: 0 },
      { patIdx: 5, cat: "IPD", sub: 64000, disc: 0, tax: 0, paid: 30000, status: "PARTIAL", method: "BANK_TRANSFER", daysAgo: 1 },
      { patIdx: 6, cat: "OPD", sub: 1500, disc: 0, tax: 0, paid: 0, status: "UNPAID", method: "UPI", daysAgo: 1 },
      { patIdx: 7, cat: "RADIOLOGY", sub: 6500, disc: 500, tax: 0, paid: 6000, status: "PAID", method: "CARD", daysAgo: 2 },
      { patIdx: 8, cat: "OPD", sub: 1000, disc: 0, tax: 0, paid: 1000, status: "PAID", method: "UPI", daysAgo: 3 },
      { patIdx: 9, cat: "PHARMACY", sub: 3200, disc: 0, tax: 160, paid: 3360, status: "PAID", method: "CASH", daysAgo: 4 },
      { patIdx: 10, cat: "IPD", sub: 38000, disc: 2000, tax: 0, paid: 36000, status: "PAID", method: "BANK_TRANSFER", daysAgo: 5 },
      { patIdx: 11, cat: "IPD", sub: 42000, disc: 0, tax: 0, paid: 15000, status: "PARTIAL", method: "CARD", daysAgo: 6 },
    ];

    for (let i = 0; i < invoiceSeeds.length; i++) {
      const inv = invoiceSeeds[i];
      const total = inv.sub - inv.disc + inv.tax;
      const due = Math.max(0, total - inv.paid);
      const invNo = `INV-2026-${String(1001 + i)}`;
      const ir = await tx.query<{ id: string }>(
        `INSERT INTO invoices (hospital_id, branch_id, invoice_no, patient_id, category, subtotal, discount_amount, tax_amount, total_amount, paid_amount, balance_due, status, issued_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12, NOW() - ($13 || ' days')::INTERVAL)
         RETURNING id`,
        [hospitalId, branchMainId, invNo, patientIds[inv.patIdx], inv.cat, inv.sub, inv.disc, inv.tax, total, inv.paid, due, inv.status, String(inv.daysAgo)]
      );
      await tx.query(
        `INSERT INTO invoice_items (invoice_id, item_type, description, quantity, unit_price, discount, tax_rule_id, tax_rate, tax_amount, line_total)
         VALUES ($1,$2,$3,1,$4,$5,$6,$7,$8,$9)`,
        [ir.rows[0].id, inv.cat, `${inv.cat} Services & Clinical Care`, inv.sub, inv.disc, taxZero.rows[0].id, inv.tax > 0 ? 5 : 0, inv.tax, total]
      );
      if (inv.paid > 0) {
        await tx.query(
          `INSERT INTO payments (hospital_id, branch_id, receipt_no, invoice_id, patient_id, amount, payment_method, reference_no, paid_at)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8, NOW() - ($9 || ' days')::INTERVAL)`,
          [hospitalId, branchMainId, `RCPT-2026-${String(2001 + i)}`, ir.rows[0].id, patientIds[inv.patIdx], inv.paid, inv.method, `TXN${884000 + i}`, String(inv.daysAgo)]
        );
        // Double-entry ledger
        await tx.query(
          `INSERT INTO ledger_entries (hospital_id, branch_id, entry_no, account_code, account_name, debit, credit, reference_type, reference_id, narration, posted_at)
           VALUES ($1,$2,$3,'1010','Cash & Bank Collections',$4,0,'PAYMENT',$5,$6, NOW() - ($7 || ' days')::INTERVAL),
                  ($1,$2,$3,'4010','Hospital Operating Revenue',0,$4,'PAYMENT',$5,$6, NOW() - ($7 || ' days')::INTERVAL)`,
          [hospitalId, branchMainId, `JRN-${3001 + i}`, inv.paid, ir.rows[0].id, `Payment collected for ${invNo}`, String(inv.daysAgo)]
        );
      }
    }

    // 13. CRM, Insurance, OT, Blood Bank, Ambulance, Radiology, Expenses, Audit Logs, Notifications
    await tx.query(
      `INSERT INTO radiology_orders (hospital_id, branch_id, order_no, patient_id, doctor_id, modality, study_name, technician_name, radiologist_name, scheduled_at, status)
       VALUES ($1,$2,'RAD-2026-001',$3,$4,'MRI','MRI Brain with Contrast','Manoj K','Dr. Sunita Rao',NOW(),'REPORT_APPROVED'),
              ($1,$2,'RAD-2026-002',$5,$6,'X-RAY','Chest X-Ray PA View','Manoj K','Dr. Sunita Rao',NOW(),'SCHEDULED')`,
      [hospitalId, branchMainId, patientIds[8], docIds[4], patientIds[1], docIds[0]]
    );

    await tx.query(
      `INSERT INTO ot_schedules (hospital_id, ot_room, patient_id, surgeon_id, anesthetist_name, procedure_name, scheduled_at, status, checklist_completed)
       VALUES ($1,'OT-1 (Modular Cardiac)',$2,$3,'Dr. Deepak Nair','Coronary Angiography & Stenting',NOW() + INTERVAL '3 hours','SCHEDULED',true),
              ($1,'OT-2 (Ortho Laminar)',$4,$5,'Dr. Asha Menon','Arthroscopic ACL Reconstruction',NOW() + INTERVAL '1 day','SCHEDULED',false)`,
      [hospitalId, patientIds[1], docIds[0], patientIds[7], docIds[2]]
    );

    await tx.query(
      `INSERT INTO insurance_claims (hospital_id, patient_id, admission_id, insurer_name, tpa_name, policy_number, claim_number, requested_amount, approved_amount, status)
       VALUES ($1,$2,$3,'Star Health & Allied Insurance','Medi Assist TPA','POL-KA-88201','CLM-2026-771',145000,115000,'PRE_AUTH_APPROVED'),
              ($1,$4,$5,'HDFC ERGO General Insurance','Vidal Health TPA','POL-KA-88205','CLM-2026-772',85000,0,'PRE_AUTH_REQUESTED')`,
      [hospitalId, patientIds[1], admissionIds[0], patientIds[11], admissionIds[3]]
    );

    await tx.query(
      `INSERT INTO followups (hospital_id, patient_id, doctor_id, scheduled_date, channel, purpose, status)
       VALUES ($1,$2,$3,CURRENT_DATE + INTERVAL '2 days','WHATSAPP','Post-Angioplasty Cardiac Review','SCHEDULED'),
              ($1,$4,$5,CURRENT_DATE + INTERVAL '5 days','SMS','HbA1c Follow-up & Diet Counselling','PENDING')`,
      [hospitalId, patientIds[1], docIds[0], patientIds[0], docIds[1]]
    );

    await tx.query(
      `INSERT INTO feedback (hospital_id, patient_id, department_id, rating, category, comments, status)
       VALUES ($1,$2,$3,5,'CLINICAL_CARE','Very smooth OPD check-in and clear explanation from Dr. Sharma.','RESOLVED')`,
      [hospitalId, patientIds[0], deptIds["CARD"]]
    );

    await tx.query(
      `INSERT INTO blood_bank_units (hospital_id, bag_number, blood_group, component, donor_name, collection_date, expiry_date, status)
       VALUES ($1,'BB-2026-101','O+','Packed RBC','Sathish Kumar',CURRENT_DATE - 5, CURRENT_DATE + 30,'AVAILABLE'),
              ($1,'BB-2026-102','A+','Fresh Frozen Plasma','Deepika R',CURRENT_DATE - 2, CURRENT_DATE + 90,'AVAILABLE'),
              ($1,'BB-2026-103','B-','Whole Blood','Harsha V',CURRENT_DATE - 8, CURRENT_DATE + 25,'RESERVED')`,
      [hospitalId]
    );

    await tx.query(
      `INSERT INTO ambulance_dispatches (hospital_id, vehicle_no, driver_name, driver_phone, patient_name, pickup_location, status)
       VALUES ($1,'KA-03-G-4821','Ramesh Gowda','+91-98451-77001',NULL,'Main Campus Bay 1','AVAILABLE'),
              ($1,'KA-03-G-4822','Syed Irfan','+91-98451-77002','Emergency Trauma Call','HAL Airport Road Junction','DISPATCHED')`,
      [hospitalId]
    );

    await tx.query(
      `INSERT INTO expenses (hospital_id, branch_id, expense_no, category, vendor_name, amount, payment_method, description)
       VALUES ($1,$2,'EXP-2026-01','MEDICAL_GAS','Inox Air Products',42000,'BANK_TRANSFER','Liquid Medical Oxygen Refill'),
              ($1,$2,'EXP-2026-02','UTILITIES','BESCOM Commercial',118500,'BANK_TRANSFER','Monthly Hospital Electricity Bill')`,
      [hospitalId, branchMainId]
    );

    await tx.query(
      `INSERT INTO notifications (hospital_id, title, message, severity, module, link_url)
       VALUES ($1,'Low Stock Alert: Augmentin 625 Duo','Stock is 35 Tablets (below reorder level 80).','WARNING','pharmacy','/pharmacy'),
              ($1,'Near Expiry Alert: Glycomet-GP 1','Batch BTH-202614 expires in 18 days.','CRITICAL','pharmacy','/pharmacy'),
              ($1,'STAT Lab Order Pending','Order LAB-2026-501 requires immediate sample collection.','INFO','laboratory','/laboratory')`,
      [hospitalId]
    );

    await tx.query(
      `INSERT INTO audit_logs (hospital_id, user_id, user_name, action, module, entity_type, summary, ip_address)
       VALUES ($1,$2,'Vikramaditya Rao','SYSTEM_SEED','settings','hospital','Initialized HospitalOS multi-tenant database with synthetic enterprise dataset','127.0.0.1')`,
      [hospitalId, userIds["admin@hospitalos.in"]]
    );
  });
}
