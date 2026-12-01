import React, { useEffect, useState } from 'react';
import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
  useOutletContext,
} from 'react-router-dom';
import { APIProvider } from '@vis.gl/react-google-maps';
import { AttendanceProvider } from './context/AttendanceContext';

// Layouts
import { AdminLayout } from './layouts/AdminLayout';
import { EmployeeLayout } from './layouts/EmployeeLayout';

// Views
import { LandingView } from './views/LandingView';
import { EmployeeLogin } from './views/EmployeeLogin';
import { EmployeePortal } from './components/EmployeePortal';
import { KioskScanner } from './views/KioskScanner';
import { AdminDashboardView } from './views/AdminDashboardView';
import { EmployeeManagementView } from './views/EmployeeManagementView';
import { LeaveManagementView } from './views/LeaveManagementView';
import { BarcodeAttendanceView } from './views/BarcodeAttendanceView';
import { AttendanceVerificationView } from './views/AttendanceVerificationView';
import { OfficeGeofenceView } from './views/OfficeGeofenceView';
import { ShiftManagementView } from './views/ShiftManagementView';
import { PayrollReportsView } from './views/PayrollReportsView';
import { HistoryView } from './views/HistoryView';
import { CalendarView } from './views/CalendarView';
import { HelpdeskView } from './views/HelpdeskView';
import { FirebaseGuideView } from './views/FirebaseGuideView';
import { AttendanceRecordView } from './views/AttendanceRecordView';
import { ToastContainer } from './components/ToastContainer';
import { LeaveRequest } from './types/attendance';

// Route Adapter Components for Outlet Context
const AdminDashboardRoute: React.FC = () => {
  const context = useOutletContext<{ onOpenPDF: (req: LeaveRequest) => void }>();
  return <AdminDashboardView onOpenPDF={context?.onOpenPDF} />;
};

const LeaveManagementRoute: React.FC = () => {
  const context = useOutletContext<{ onOpenPDF: (req: LeaveRequest) => void }>();
  return <LeaveManagementView onOpenPDF={context?.onOpenPDF || (() => {})} />;
};

const AttendanceRecordRoute: React.FC = () => {
  const context = useOutletContext<{ onOpenClockIn: () => void }>();
  return <AttendanceRecordView onOpenClockIn={context?.onOpenClockIn || (() => {})} />;
};

// Fullscreen Standalone Kiosk Terminal Page
const StandaloneKioskPage: React.FC = () => {
  return (
    <div className="min-h-screen bg-slate-950 text-white font-sans antialiased p-4 sm:p-6 lg:p-8 flex flex-col justify-between selection:bg-amber-600 selection:text-white">
      <div className="max-w-7xl w-full mx-auto flex-1 flex flex-col justify-center">
        <KioskScanner />
      </div>
      <ToastContainer />
    </div>
  );
};

export default function App() {
  const [isGmpQuotaExceeded, setIsGmpQuotaExceeded] = useState(false);
  const mapsApiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';

  useEffect(() => {
    const handleQuotaExceeded = () => setIsGmpQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', handleQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', handleQuotaExceeded);
  }, []);

  const appTree = (
    <AttendanceProvider>
      {isGmpQuotaExceeded && (
        <div
          role="alert"
          className="sticky top-0 z-50 bg-amber-50 border-b border-amber-300 px-4 py-3 text-amber-900 shadow-xs"
        >
          <p className="text-sm font-medium max-w-6xl mx-auto">
            <strong>Kunci Demo Google Maps Mencapai Batas Kuota.</strong> Kunci demo gratis dari Google AI Studio memiliki batas kuota bersama yang ketat.{' '}
            <a
              href="https://console.cloud.google.com/google/maps-apis/credentials"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold"
            >
              Tambahkan kunci API proyek Google Cloud Anda sendiri
            </a>{' '}
            untuk mengaktifkan tampilan Google Maps secara penuh.
          </p>
        </div>
      )}
      <BrowserRouter>
        <Routes>
          {/* 1. Landing Gateway */}
          <Route path="/" element={<LandingView />} />

          {/* 2. Alur Portal Karyawan (Login Terlebih Dahulu -> Portal Mobile-First Tanpa Sidebar) */}
          <Route path="/employee/login" element={<EmployeeLogin />} />
          <Route path="/employee" element={<Navigate to="/employee/login" replace />} />
          <Route element={<EmployeeLayout />}>
            <Route path="/employee/portal" element={<EmployeePortal />} />
          </Route>

          {/* 3. Kiosk Terminal Scanner (Fullscreen Standalone Terpisah Mutlak dari Admin) */}
          <Route path="/kiosk" element={<StandaloneKioskPage />} />

          {/* 4. Konsol Admin (AdminLayout dengan Header & Sidebar Admin Lengkap) */}
          <Route path="/admin" element={<AdminLayout />}>
            <Route index element={<AdminDashboardRoute />} />
            <Route path="dashboard" element={<AdminDashboardRoute />} />
            <Route path="users" element={<EmployeeManagementView />} />
            <Route path="leaves" element={<LeaveManagementRoute />} />
            <Route path="barcode-attendance" element={<BarcodeAttendanceView />} />
            <Route path="hr-verification" element={<AttendanceVerificationView />} />
            <Route path="offices" element={<OfficeGeofenceView />} />
            <Route path="shifts" element={<ShiftManagementView />} />
            <Route path="payroll" element={<PayrollReportsView />} />
            <Route path="history" element={<HistoryView />} />
            <Route path="calendar" element={<CalendarView />} />
            <Route path="helpdesk" element={<HelpdeskView />} />
            <Route path="firebase-guide" element={<FirebaseGuideView />} />
            <Route path="record-attendance" element={<AttendanceRecordRoute />} />
          </Route>

          {/* Catch-all fallback */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AttendanceProvider>
  );

  if (!mapsApiKey) {
    return appTree;
  }

  return (
    <APIProvider apiKey={mapsApiKey} language="id" region="ID">
      {appTree}
    </APIProvider>
  );
}
