import {
  Activity,
  Ambulance,
  BarChart3,
  BedDouble,
  Building2,
  CalendarClock,
  ClipboardCheck,
  CreditCard,
  Droplets,
  FileHeart,
  FileText,
  FlaskConical,
  HeartPulse,
  LayoutDashboard,
  Megaphone,
  Package,
  Pill,
  ReceiptIndianRupee,
  ScanLine,
  Scissors,
  Settings,
  ShieldCheck,
  ShoppingCart,
  Stethoscope,
  UserCheck,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";

export interface NavItem {
  id: string;
  label: string;
  href: string;
  icon: LucideIcon;
  module: string;
  badge?: string;
}

export interface NavGroup {
  id: string;
  label: string;
  items: NavItem[];
}

export const NAV_GROUPS: NavGroup[] = [
  {
    id: "command",
    label: "Command Center",
    items: [
      { id: "overview", label: "Overview", href: "/overview", icon: Activity, module: "dashboard" },
      { id: "dashboard", label: "Dashboard", href: "/dashboard", icon: LayoutDashboard, module: "dashboard" },
    ],
  },
  {
    id: "clinical",
    label: "Clinical & Care",
    items: [
      { id: "patients", label: "Patients", href: "/patients", icon: Users, module: "patients" },
      { id: "appointments", label: "Appointments", href: "/appointments", icon: CalendarClock, module: "appointments" },
      { id: "opd", label: "OPD Management", href: "/opd", icon: ClipboardCheck, module: "opd" },
      { id: "ipd", label: "IPD Management", href: "/ipd", icon: Building2, module: "ipd" },
      { id: "doctors", label: "Doctors", href: "/doctors", icon: Stethoscope, module: "doctors" },
      { id: "nursing", label: "Nursing", href: "/nursing", icon: HeartPulse, module: "nursing" },
      { id: "emr", label: "EMR / EHR", href: "/emr", icon: FileHeart, module: "emr" },
    ],
  },
  {
    id: "diagnostics",
    label: "Diagnostics & Critical",
    items: [
      { id: "pharmacy", label: "Pharmacy", href: "/pharmacy", icon: Pill, module: "pharmacy" },
      { id: "laboratory", label: "Laboratory", href: "/laboratory", icon: FlaskConical, module: "laboratory" },
      { id: "radiology", label: "Radiology", href: "/radiology", icon: ScanLine, module: "radiology" },
      { id: "ot", label: "Operation Theatre", href: "/ot", icon: Scissors, module: "ot" },
      { id: "icu", label: "ICU", href: "/icu", icon: Activity, module: "icu" },
      { id: "beds", label: "Bed Management", href: "/beds", icon: BedDouble, module: "beds" },
    ],
  },
  {
    id: "revenue",
    label: "Revenue & Supply Chain",
    items: [
      { id: "billing", label: "Billing & Payments", href: "/billing", icon: ReceiptIndianRupee, module: "billing" },
      { id: "insurance", label: "Insurance & TPA", href: "/insurance", icon: ShieldCheck, module: "insurance" },
      { id: "inventory", label: "Inventory", href: "/inventory", icon: Package, module: "inventory" },
      { id: "procurement", label: "Purchase & Vendors", href: "/procurement", icon: ShoppingCart, module: "procurement" },
    ],
  },
  {
    id: "enterprise",
    label: "Enterprise & Support",
    items: [
      { id: "hr", label: "HR & Payroll", href: "/hr", icon: UserCheck, module: "hr" },
      { id: "finance", label: "Finance & Accounting", href: "/finance", icon: Wallet, module: "finance" },
      { id: "crm", label: "CRM", href: "/crm", icon: Megaphone, module: "crm" },
      { id: "ambulance", label: "Ambulance", href: "/ambulance", icon: Ambulance, module: "ambulance" },
      { id: "blood-bank", label: "Blood Bank", href: "/blood-bank", icon: Droplets, module: "blood_bank" },
      { id: "reports", label: "Reports & Analytics", href: "/reports", icon: BarChart3, module: "reports" },
      { id: "documents", label: "Documents", href: "/documents", icon: FileText, module: "documents" },
      { id: "settings", label: "Settings", href: "/settings", icon: Settings, module: "settings" },
    ],
  },
];

export const ALL_NAV_ITEMS: NavItem[] = NAV_GROUPS.flatMap((g) => g.items);
