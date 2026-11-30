import {
  Activity,
  BarChart3,
  BedDouble,
  Briefcase,
  Building2,
  CalendarDays,
  ClipboardList,
  FileText,
  FlaskConical,
  LayoutDashboard,
  Pill,
  Receipt,
  ScrollText,
  ShieldCheck,
  Stethoscope,
  UserCircle,
  Users,
} from 'lucide-react';

export const REPORT_PERMISSIONS = [
  'reports.patients',
  'reports.appointments',
  'reports.revenue',
  'reports.pharmacy',
  'reports.laboratory',
  'reports.staff',
];

/**
 * Sidebar navigation. An item is shown only when the user has `perm` or any of
 * `anyPerm` - users never see modules they cannot access.
 */
export const NAV_SECTIONS = [
  {
    title: null,
    items: [{ label: 'Dashboard', to: '/', icon: LayoutDashboard, perm: 'dashboard.view', end: true }],
  },
  {
    title: 'Patient care',
    items: [
      { label: 'Patients', to: '/patients', icon: Users, perm: 'patients.view' },
      { label: 'Appointments', to: '/appointments', icon: CalendarDays, perm: 'appointments.view' },
      { label: 'Outpatients', to: '/outpatients', icon: Activity, perm: 'visits.view' },
      { label: 'Admissions', to: '/admissions', icon: BedDouble, perm: 'admissions.view' },
      { label: 'Medical Records', to: '/medical-records', icon: FileText, perm: 'medical_records.view' },
      { label: 'Laboratory', to: '/laboratory', icon: FlaskConical, perm: 'lab.view' },
      { label: 'Prescriptions', to: '/prescriptions', icon: ClipboardList, perm: 'prescriptions.view' },
      { label: 'Pharmacy', to: '/pharmacy', icon: Pill, perm: 'pharmacy.view' },
    ],
  },
  {
    title: 'Operations',
    items: [
      { label: 'Billing', to: '/billing', icon: Receipt, perm: 'billing.view' },
      { label: 'Doctors', to: '/doctors', icon: Stethoscope, perm: 'doctors.view' },
      { label: 'Departments', to: '/departments', icon: Building2, perm: 'departments.view' },
      { label: 'Staff', to: '/staff', icon: Briefcase, anyPerm: ['staff.view', 'attendance.manage', 'leave.manage'] },
      { label: 'Reports', to: '/reports', icon: BarChart3, anyPerm: REPORT_PERMISSIONS },
    ],
  },
  {
    title: 'Administration',
    items: [
      { label: 'Users', to: '/users', icon: UserCircle, perm: 'users.manage' },
      { label: 'Roles & Permissions', to: '/roles', icon: ShieldCheck, anyPerm: ['roles.manage'] },
      { label: 'Audit Log', to: '/audit-logs', icon: ScrollText, perm: 'audit.view' },
    ],
  },
];

export function isAllowed(item, can, canAny) {
  if (item.perm) return can(item.perm);
  if (item.anyPerm) return canAny(item.anyPerm);
  return true;
}
