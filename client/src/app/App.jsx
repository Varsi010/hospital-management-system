import { lazy, Suspense } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider } from '../context/AuthContext';
import { ConfigProvider } from '../context/ConfigContext';
import { ToastProvider } from '../context/ToastContext';
import AppLayout from '../layouts/AppLayout';
import { RequireAuth, RequirePermission } from '../components/RouteGuards';
import { PageLoader } from '../components/ui';
import { REPORT_PERMISSIONS } from './navigation';

// Pages are loaded on demand to keep the initial bundle small.
const LoginPage = lazy(() => import('../features/auth/LoginPage'));
const ChangePasswordPage = lazy(() => import('../features/auth/ChangePasswordPage'));
const DashboardPage = lazy(() => import('../features/dashboard/DashboardPage'));
const PatientsPage = lazy(() => import('../features/patients/PatientsPage'));
const PatientFormPage = lazy(() => import('../features/patients/PatientFormPage'));
const PatientProfilePage = lazy(() => import('../features/patients/PatientProfilePage'));
const DoctorsPage = lazy(() => import('../features/doctors/DoctorsPage'));
const DoctorFormPage = lazy(() => import('../features/doctors/DoctorFormPage'));
const DoctorProfilePage = lazy(() => import('../features/doctors/DoctorProfilePage'));
const DepartmentsPage = lazy(() => import('../features/departments/DepartmentsPage'));
const AppointmentsPage = lazy(() => import('../features/appointments/AppointmentsPage'));
const AppointmentCalendarPage = lazy(() => import('../features/appointments/AppointmentCalendarPage'));
const AppointmentFormPage = lazy(() => import('../features/appointments/AppointmentFormPage'));
const AppointmentDetailPage = lazy(() => import('../features/appointments/AppointmentDetailPage'));
const OutpatientsPage = lazy(() => import('../features/admissions/OutpatientsPage'));
const AdmissionsPage = lazy(() => import('../features/admissions/AdmissionsPage'));
const AdmissionFormPage = lazy(() => import('../features/admissions/AdmissionFormPage'));
const AdmissionDetailPage = lazy(() => import('../features/admissions/AdmissionDetailPage'));
const MedicalRecordsPage = lazy(() => import('../features/medical-records/MedicalRecordsPage'));
const MedicalRecordFormPage = lazy(() => import('../features/medical-records/MedicalRecordFormPage'));
const MedicalRecordDetailPage = lazy(() => import('../features/medical-records/MedicalRecordDetailPage'));
const LabRequestsPage = lazy(() => import('../features/laboratory/LabRequestsPage'));
const LabRequestFormPage = lazy(() => import('../features/laboratory/LabRequestFormPage'));
const LabRequestDetailPage = lazy(() => import('../features/laboratory/LabRequestDetailPage'));
const PharmacyPage = lazy(() => import('../features/pharmacy/PharmacyPage'));
const MedicineDetailPage = lazy(() => import('../features/pharmacy/MedicineDetailPage'));
const PrescriptionsPage = lazy(() => import('../features/prescriptions/PrescriptionsPage'));
const PrescriptionFormPage = lazy(() => import('../features/prescriptions/PrescriptionFormPage'));
const PrescriptionDetailPage = lazy(() => import('../features/prescriptions/PrescriptionDetailPage'));
const BillingPage = lazy(() => import('../features/billing/BillingPage'));
const InvoiceFormPage = lazy(() => import('../features/billing/InvoiceFormPage'));
const InvoiceDetailPage = lazy(() => import('../features/billing/InvoiceDetailPage'));
const ReceiptPage = lazy(() => import('../features/billing/ReceiptPage'));
const StaffPage = lazy(() => import('../features/staff/StaffPage'));
const StaffFormPage = lazy(() => import('../features/staff/StaffFormPage'));
const StaffProfilePage = lazy(() => import('../features/staff/StaffProfilePage'));
const ReportsPage = lazy(() => import('../features/reports/ReportsPage'));
const UsersPage = lazy(() => import('../features/users/UsersPage'));
const RolesPage = lazy(() => import('../features/users/RolesPage'));
const AuditLogPage = lazy(() => import('../features/users/AuditLogPage'));
const NotFoundPage = lazy(() => import('../features/common/NotFoundPage'));

function P({ perm, anyPerm, children }) {
  return (
    <RequirePermission perm={perm} anyPerm={anyPerm}>
      {children}
    </RequirePermission>
  );
}

export default function App() {
  return (
    <ConfigProvider>
      <ToastProvider>
        <AuthProvider>
          <BrowserRouter>
            <Suspense fallback={<PageLoader />}>
              <Routes>
                <Route path="/login" element={<LoginPage />} />
                <Route path="/change-password" element={<RequireAuth><ChangePasswordPage /></RequireAuth>} />

                <Route element={<RequireAuth><AppLayout /></RequireAuth>}>
                  <Route index element={<P perm="dashboard.view"><DashboardPage /></P>} />

                  <Route path="patients" element={<P perm="patients.view"><PatientsPage /></P>} />
                  <Route path="patients/new" element={<P perm="patients.create"><PatientFormPage /></P>} />
                  <Route path="patients/:id" element={<P perm="patients.view"><PatientProfilePage /></P>} />
                  <Route path="patients/:id/edit" element={<P perm="patients.update"><PatientFormPage /></P>} />

                  <Route path="doctors" element={<P perm="doctors.view"><DoctorsPage /></P>} />
                  <Route path="doctors/new" element={<P perm="doctors.manage"><DoctorFormPage /></P>} />
                  <Route path="doctors/:id" element={<P perm="doctors.view"><DoctorProfilePage /></P>} />
                  <Route path="doctors/:id/edit" element={<P perm="doctors.manage"><DoctorFormPage /></P>} />
                  <Route path="departments" element={<P perm="departments.view"><DepartmentsPage /></P>} />

                  <Route path="appointments" element={<P perm="appointments.view"><AppointmentsPage /></P>} />
                  <Route path="appointments/calendar" element={<P perm="appointments.view"><AppointmentCalendarPage /></P>} />
                  <Route path="appointments/new" element={<P perm="appointments.manage"><AppointmentFormPage /></P>} />
                  <Route path="appointments/:id" element={<P perm="appointments.view"><AppointmentDetailPage /></P>} />

                  <Route path="outpatients" element={<P perm="visits.view"><OutpatientsPage /></P>} />
                  <Route path="admissions" element={<P perm="admissions.view"><AdmissionsPage /></P>} />
                  <Route path="admissions/new" element={<P perm="admissions.manage"><AdmissionFormPage /></P>} />
                  <Route path="admissions/:id" element={<P perm="admissions.view"><AdmissionDetailPage /></P>} />

                  <Route path="medical-records" element={<P perm="medical_records.view"><MedicalRecordsPage /></P>} />
                  <Route path="medical-records/new" element={<P perm="medical_records.create"><MedicalRecordFormPage /></P>} />
                  <Route path="medical-records/:id" element={<P perm="medical_records.view"><MedicalRecordDetailPage /></P>} />
                  <Route path="medical-records/:id/edit" element={<P perm="medical_records.create"><MedicalRecordFormPage /></P>} />

                  <Route path="laboratory" element={<P anyPerm={['lab.view', 'lab.catalog.manage']}><LabRequestsPage /></P>} />
                  <Route path="laboratory/new" element={<P perm="lab.request"><LabRequestFormPage /></P>} />
                  <Route path="laboratory/:id" element={<P perm="lab.view"><LabRequestDetailPage /></P>} />

                  <Route path="pharmacy" element={<P perm="pharmacy.view"><PharmacyPage /></P>} />
                  <Route path="pharmacy/medicines/:id" element={<P perm="pharmacy.view"><MedicineDetailPage /></P>} />

                  <Route path="prescriptions" element={<P perm="prescriptions.view"><PrescriptionsPage /></P>} />
                  <Route path="prescriptions/new" element={<P perm="prescriptions.create"><PrescriptionFormPage /></P>} />
                  <Route path="prescriptions/:id" element={<P perm="prescriptions.view"><PrescriptionDetailPage /></P>} />

                  <Route path="billing" element={<P perm="billing.view"><BillingPage /></P>} />
                  <Route path="billing/invoices/new" element={<P perm="billing.manage"><InvoiceFormPage /></P>} />
                  <Route path="billing/invoices/:id" element={<P perm="billing.view"><InvoiceDetailPage /></P>} />
                  <Route path="billing/payments/:id/receipt" element={<P perm="billing.view"><ReceiptPage /></P>} />

                  <Route path="staff" element={<P anyPerm={['staff.view', 'attendance.manage', 'leave.manage']}><StaffPage /></P>} />
                  <Route path="staff/new" element={<P perm="staff.manage"><StaffFormPage /></P>} />
                  <Route path="staff/:id" element={<P perm="staff.view"><StaffProfilePage /></P>} />
                  <Route path="staff/:id/edit" element={<P perm="staff.manage"><StaffFormPage /></P>} />

                  <Route path="reports" element={<P anyPerm={REPORT_PERMISSIONS}><ReportsPage /></P>} />

                  <Route path="users" element={<P perm="users.manage"><UsersPage /></P>} />
                  <Route path="roles" element={<P anyPerm={['roles.manage']}><RolesPage /></P>} />
                  <Route path="audit-logs" element={<P perm="audit.view"><AuditLogPage /></P>} />

                  <Route path="*" element={<NotFoundPage />} />
                </Route>
              </Routes>
            </Suspense>
          </BrowserRouter>
        </AuthProvider>
      </ToastProvider>
    </ConfigProvider>
  );
}
