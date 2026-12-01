import React, { createContext, useContext, useState, useEffect } from 'react';
import confetti from 'canvas-confetti';
import {
  User,
  OfficeLocation,
  Shift,
  AttendanceRecord,
  LeaveRequest,
  LeaveType,
  HelpdeskTicket,
  HelpdeskMessage,
  Holiday,
  NotificationItem,
  PayrollRecapItem,
  WorkMode,
  UserRole,
  CompanyProfile,
  RemoteWorkRequest,
  RemoteWorkMode,
  RemoteWorkStatus,
} from '../types/attendance';
import {
  INITIAL_OFFICES,
  INITIAL_SHIFTS,
  INITIAL_USERS,
  INITIAL_ATTENDANCES,
  INITIAL_LEAVES,
  INITIAL_HELPDESK,
  INDONESIAN_HOLIDAYS_2026,
  INITIAL_NOTIFICATIONS,
  INITIAL_PAYROLL_DATA,
} from '../data/mockData';
import {
  auth,
  isFirebaseConfigured,
  loginWithGoogle,
  logoutUser,
} from '../firebase';
import { onAuthStateChanged, User as FirebaseUser } from 'firebase/auth';
import { firebaseService } from '../services/firebaseService';
import {
  DEFAULT_BARCODE_RESET_TIME,
  normalizeResetTime,
  resolveEffectiveBarcodeCycle,
} from '../utils/barcodeUtils';
import {
  buildMonthlyRecapRows,
  parseTimeToMinutes,
} from '../utils/attendanceStatusUtils';

// Helper Haversine formula to compute distance in meters
export function getHaversineDistanceMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371e3; // Earth radius in meters
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return Math.round(R * c);
}

export function normalizeNikValue(nik: string): string {
  return (nik || '').trim().replace(/[^a-z0-9]/gi, '').toLowerCase();
}

export function findDuplicateNikUser(
  userList: User[],
  nik: string,
  excludeUserId?: string
): User | undefined {
  const target = normalizeNikValue(nik);
  if (!target) return undefined;
  return userList.find((u) => {
    if (excludeUserId && u.id === excludeUserId) return false;
    const uNorm = normalizeNikValue(u.nik || '');
    return uNorm !== '' && uNorm === target;
  });
}

const PROTECTED_MANAGEMENT_IDS = new Set(['usr-admin-1', 'usr-hrd-1']);

export function isProtectedManagementUser(user?: Partial<User> | null): boolean {
  if (!user) return false;
  return user.id === 'usr-admin-1' || user.id === 'usr-hrd-1';
}

export function getLocalTodayStr(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getDeletedUserIdsSet(): Set<string> {
  try {
    const saved = JSON.parse(localStorage.getItem('sipres_deleted_users') || '[]');
    if (Array.isArray(saved)) {
      const set = new Set(saved.filter((x): x is string => typeof x === 'string'));
      PROTECTED_MANAGEMENT_IDS.forEach((pid) => set.delete(pid));
      return set;
    }
  } catch {}
  return new Set<string>();
}

function getDeletedUserNiksSet(): Set<string> {
  try {
    const saved = JSON.parse(localStorage.getItem('sipres_deleted_user_niks') || '[]');
    if (Array.isArray(saved)) {
      return new Set(saved.filter((x): x is string => typeof x === 'string'));
    }
  } catch {}
  return new Set<string>();
}

function removeNikFromDeletedRegistry(nik: string) {
  const norm = normalizeNikValue(nik);
  if (!norm) return;
  try {
    const deletedNiks = getDeletedUserNiksSet();
    if (deletedNiks.has(norm)) {
      deletedNiks.delete(norm);
      localStorage.setItem('sipres_deleted_user_niks', JSON.stringify(Array.from(deletedNiks)));
    }
  } catch {}
}

const TAB_MODE_KEY = 'sipres_tab_mode';

function broadcastRealtimeSync(key: string) {
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      const ch = new BroadcastChannel('sipres_realtime_sync');
      ch.postMessage({ type: 'sipres-sync', key, ts: Date.now() });
      ch.close();
    }
  } catch {}
}

function isAttendanceRecordFlagged(att: AttendanceRecord): boolean {
  const vb = (att.verifiedBy || '').toLowerCase();
  return (
    att.isVerified === false &&
    (vb.includes('tolak') ||
      vb.includes('anomali') ||
      vb.includes('flag') ||
      vb.includes('peringatan') ||
      vb.includes('dicek ulang'))
  );
}

function isAttendanceRecordLocked(att?: AttendanceRecord | null): boolean {
  return Boolean(att && (att.isVerified === true || isAttendanceRecordFlagged(att)));
}

function mergeAttendanceRecordWithLock(
  localRec: AttendanceRecord | undefined,
  remoteRec: AttendanceRecord
): AttendanceRecord {
  if (localRec && isAttendanceRecordLocked(localRec) && !isAttendanceRecordLocked(remoteRec)) {
    return {
      ...remoteRec,
      isVerified: localRec.isVerified,
      verifiedBy: localRec.verifiedBy,
    };
  }
  return remoteRec;
}

function mergeRemoteWorkRequestWithLock(
  localReq: RemoteWorkRequest | undefined,
  remoteReq: RemoteWorkRequest
): RemoteWorkRequest {
  if (
    localReq &&
    localReq.status !== 'pending' &&
    remoteReq.status === 'pending' &&
    (!remoteReq.updatedAt || !localReq.reviewedAt || remoteReq.updatedAt <= localReq.reviewedAt)
  ) {
    return {
      ...remoteReq,
      status: localReq.status,
      reviewedBy: localReq.reviewedBy,
      reviewerNotes: localReq.reviewerNotes,
      reviewedAt: localReq.reviewedAt,
    };
  }
  return remoteReq;
}

function clearProtectedUsersFromDeletedRegistries(restoredUsers: User[]) {
  try {
    const rawDeletedIds = JSON.parse(localStorage.getItem('sipres_deleted_users') || '[]');
    if (Array.isArray(rawDeletedIds)) {
      const cleanedIds = rawDeletedIds.filter(
        (id: unknown) => typeof id === 'string' && !PROTECTED_MANAGEMENT_IDS.has(id)
      );
      if (cleanedIds.length !== rawDeletedIds.length) {
        localStorage.setItem('sipres_deleted_users', JSON.stringify(cleanedIds));
      }
    }
    const protectedNiks = new Set(
      restoredUsers
        .filter((u) => isProtectedManagementUser(u))
        .map((u) => normalizeNikValue(u.nik || ''))
        .filter(Boolean)
    );
    INITIAL_USERS.forEach((u) => {
      const norm = normalizeNikValue(u.nik || '');
      if (norm) protectedNiks.add(norm);
    });
    const rawDeletedNiks = JSON.parse(localStorage.getItem('sipres_deleted_user_niks') || '[]');
    if (Array.isArray(rawDeletedNiks)) {
      const cleanedNiks = rawDeletedNiks.filter(
        (n: unknown) => typeof n === 'string' && !protectedNiks.has(n)
      );
      if (cleanedNiks.length !== rawDeletedNiks.length) {
        localStorage.setItem('sipres_deleted_user_niks', JSON.stringify(cleanedNiks));
      }
    }
  } catch {}
}

function normalizeAndMigrateShifts(rawShifts: Shift[]): Shift[] {
  let alreadyMigrated = false;
  try {
    alreadyMigrated = localStorage.getItem('sipres_shifts_v4_migrated') === 'true';
  } catch {}

  if (alreadyMigrated) {
    return rawShifts;
  }

  const mapped = rawShifts.map((s) => {
    if (s.id === 'shift-01' || s.name === 'Shift Pagi (Reguler)') {
      return { ...s, name: 'Shift Reguler', code: s.code === 'SHIFT-REG' ? 'SHIFT-REG' : s.code, color: s.color || 'emerald' };
    }
    if (s.id === 'shift-02' && s.name === 'Shift Siang (Operasional)') {
      return { ...s, name: 'Shift Siang', code: s.code === 'SHIFT-MID' ? 'SHIFT-SIANG' : s.code };
    }
    if (s.id === 'shift-03' && s.name === 'Shift Malam (Monitoring)') {
      return { ...s, name: 'Shift Malam', code: s.code === 'SHIFT-NIGHT' ? 'SHIFT-MALAM' : s.code };
    }
    return s;
  });

  const hasPagi = mapped.some(
    (s) => s.id === 'shift-pagi' || s.name.trim().toLowerCase() === 'shift pagi'
  );
  if (!hasPagi) {
    const pagiShift = INITIAL_SHIFTS.find((s) => s.id === 'shift-pagi') || {
      id: 'shift-pagi',
      name: 'Shift Pagi',
      code: 'SHIFT-PAGI',
      startTime: '07:00',
      endTime: '15:00',
      gracePeriodMinutes: 15,
      isNightShift: false,
      color: 'amber',
    };
    const regIdx = mapped.findIndex((s) => s.id === 'shift-01');
    if (regIdx !== -1) {
      mapped.splice(regIdx + 1, 0, pagiShift);
    } else {
      mapped.unshift(pagiShift);
    }
  }

  const orderMap: Record<string, number> = {
    'shift-01': 0,
    'shift-pagi': 1,
    'shift-02': 2,
    'shift-03': 3,
  };
  const sorted = [...mapped].sort((a, b) => {
    const oa = orderMap[a.id] ?? 99;
    const ob = orderMap[b.id] ?? 99;
    return oa - ob;
  });

  try {
    localStorage.setItem('sipres_shifts_v4_migrated', 'true');
    localStorage.setItem('sipres_custom_shifts', JSON.stringify(sorted));
  } catch {}

  return sorted;
}

function deduplicateDailyRemoteRequests(requests: RemoteWorkRequest[]): RemoteWorkRequest[] {
  const byUserDate = new Map<string, RemoteWorkRequest>();
  requests.forEach((r) => {
    if (!r || !r.userId || !r.date) return;
    const key = `${r.userId}__${r.date}`;
    const existing = byUserDate.get(key);
    if (!existing) {
      byUserDate.set(key, r);
      return;
    }
    const existingTs = existing.updatedAt || existing.createdAt || '';
    const candidateTs = r.updatedAt || r.createdAt || '';
    if (candidateTs >= existingTs) {
      byUserDate.set(key, r);
    }
  });
  return Array.from(byUserDate.values()).sort((a, b) =>
    (b.updatedAt || b.createdAt || '').localeCompare(a.updatedAt || a.createdAt || '')
  );
}

interface ToastMessage {
  id: string;
  type: 'success' | 'warning' | 'info' | 'error';
  title: string;
  message: string;
}

interface AttendanceContextType {
  currentUser: User;
  setCurrentUser: (user: User) => void;
  switchUserById: (userId: string) => void;
  switchRole: (role: UserRole) => void;
  activeView: string;
  setActiveView: (view: string) => void;

  // Master Data
  offices: OfficeLocation[];
  shifts: Shift[];
  users: User[];
  holidays: Holiday[];
  companyProfile: CompanyProfile;
  updateCompanyProfile: (data: Partial<CompanyProfile>) => void;

  // Attendance Records
  attendances: AttendanceRecord[];
  setAttendances: React.Dispatch<React.SetStateAction<AttendanceRecord[]>>;
  todayAttendance: AttendanceRecord | undefined;
  todayDate: string;
  clockIn: (params: {
    latitude: number;
    longitude: number;
    selfieUrl?: string;
    workMode: WorkMode;
    officeId: string;
    notes?: string;
  }) => { success: boolean; distance: number; isInRadius: boolean; status: string };
  clockOut: (params: {
    latitude: number;
    longitude: number;
    selfieUrl?: string;
    notes?: string;
  }) => { success: boolean; overtimeMinutes: number };
  confirmEmployeeClockOut: (notes?: string) => { success: boolean; overtimeMinutes: number };
  toggleOvertime: () => { success: boolean; isOvertimeActive: boolean; overtimeMinutes: number };
  recordKioskAttendance: (user: {
    id: string;
    name: string;
    nik?: string;
    department?: string;
    avatar?: string;
  }) => { success: boolean; action: 'clockIn' | 'clockOut' | 'alreadyCompleted'; message: string; record: AttendanceRecord };
  resetTodayAttendance: (userId?: string) => void;
  verifyAttendance: (recordId: string, isVerified: boolean, note?: string, silentToast?: boolean) => void;
  verifyMultipleAttendances: (recordIds: string[], isVerified: boolean, note?: string) => void;

  // Leave & Medical Permits
  leaveRequests: LeaveRequest[];
  submitLeaveRequest: (
    req: Partial<LeaveRequest> & { type: LeaveType; startDate: string; endDate: string; totalDays: number; reason: string }
  ) => void;
  reviewLeaveRequest: (id: string, status: 'approved' | 'rejected', notes?: string) => void;
  deleteLeaveRequest: (id: string) => void;

  // Remote Work (WFH / WFA) Permission Requests with Proof Photo (Max 1 per day, editable location)
  remoteWorkRequests: RemoteWorkRequest[];
  submitRemoteWorkRequest: (params: {
    workMode: RemoteWorkMode;
    workLocation?: string;
    userName: string;
    userDepartment: string;
    requestedTime: string;
    reason: string;
    proofPhoto: string;
  }) => RemoteWorkRequest;
  reviewRemoteWorkRequest: (
    id: string,
    status: Exclude<RemoteWorkStatus, 'pending'>,
    notes?: string
  ) => void;
  refreshRealtimeData: (silent?: boolean) => Promise<void>;

  // Helpdesk
  helpdeskTickets: HelpdeskTicket[];
  createHelpdeskTicket: (
    category: HelpdeskTicket['category'],
    subject: string,
    initialMessage: string,
    priority: HelpdeskTicket['priority']
  ) => void;
  replyHelpdeskTicket: (ticketId: string, message: string) => void;
  updateTicketStatus: (ticketId: string, status: HelpdeskTicket['status']) => void;

  // Notifications
  notifications: NotificationItem[];
  unreadNotificationsCount: number;
  markNotificationAsRead: (id: string) => void;
  markAllNotificationsAsRead: () => void;
  triggerSampleNotification: (type: NotificationItem['type']) => void;

  // Payroll
  payrollData: PayrollRecapItem[];

  // Toast System
  toasts: ToastMessage[];
  dismissToast: (id: string) => void;
  showToast: (title: string, message: string, type?: ToastMessage['type']) => void;

  // Backend Status & Auth (Firebase)
  isFirebaseConfigured: boolean;
  firebaseUser: FirebaseUser | null;
  isAuthReady: boolean;
  loginGoogle: () => Promise<void>;
  logout: () => Promise<void>;

  // Dark Mode
  isDarkMode: boolean;
  toggleDarkMode: () => void;

  // Office & Shift Management
  addOffice: (office: Omit<OfficeLocation, 'id'>) => void;
  updateOffice: (id: string, office: Partial<OfficeLocation>) => void;
  deleteOffice: (id: string) => void;
  addShift: (shift: Omit<Shift, 'id'>) => void;
  updateShift: (id: string, data: Partial<Shift>) => void;
  deleteShift: (id: string) => void;
  addUser: (user: Omit<User, 'id'>) => Promise<User>;
  updateUser: (id: string, data: Partial<User>) => { success: boolean; message?: string };
  employeeProfileChangesCount: number;
  clearEmployeeProfileChanges: () => void;
  checkDuplicateNik: (nik: string, excludeUserId?: string) => User | undefined;
  deleteUser: (id: string) => Promise<void>;
  deleteUsers: (ids: string[]) => Promise<void>;
  deleteAllUsers: () => Promise<void>;
  deleteAttendance: (recordId: string) => void;

  // Barcode / QR Cycle Management (Auto-rotate daily at configurable time, default 05:30 WIB)
  barcodeCycleToken: string;
  barcodeCycleUpdatedAt: string;
  barcodeResetTime: string;
  regenerateAllBarcodes: () => { success: boolean; token: string; message: string };
  updateBarcodeResetTime: (newTime: string) => { success: boolean; resetTime: string; message: string };

  // Authentication State & Actions (Single PIN Gate for Admin & HRD)
  isAdminAuthenticated: boolean;
  isEmployeeAuthenticated: boolean;
  managementRole: 'admin' | 'hrd' | null;
  setManagementRole: (role: 'admin' | 'hrd' | null) => void;
  isHRD: boolean;
  isAdminRole: boolean;
  loginAdmin: (pin: string) => Promise<{ success: boolean; role?: 'admin' | 'hrd'; message?: string }>;
  updateDashboardPassword: (params: {
    targetRole: 'admin' | 'hrd';
    currentPin: string;
    newPin: string;
  }) => { success: boolean; message: string };
  logoutAdmin: () => void;
  registerEmployee: (params: {
    nik: string;
    name: string;
    pin: string;
    email?: string;
    department?: string;
    position?: string;
    shiftId?: string;
    avatar?: string;
  }) => Promise<{ success: boolean; message: string; user?: User }>;
  loginEmployee: (
    nikOrId: string,
    pin?: string
  ) => Promise<{ success: boolean; user?: User; message?: string }>;
  loginEmployeeByNik: (nikOrId: string, pin?: string) => Promise<{ success: boolean; user?: User; message?: string }>;
  logoutEmployee: () => void;
}

export const DEFAULT_COMPANY_PROFILE: CompanyProfile = {
  companyName: 'PT. SINERGI PRESENSI INDONESIA (PERSEROAN)',
  appBrandName: 'SIPRES ENTERPRISE HR SUITE',
  website: 'www.hadirku.co.id',
  email: 'hrd@hadirku.co.id',
  phone: '(021) 5290-8800',
  address: 'Cyber 2 Tower Lantai 18, Jl. H.R. Rasuna Said Blok X-5, Kav. 13, Jakarta Selatan 12950',
};

const AttendanceContext = createContext<AttendanceContextType | undefined>(undefined);

function ensureSingleEmployeeWorkspaceMigration() {
  if (typeof window === 'undefined') return;
  try {
    if (localStorage.getItem('sipres_clear_single_emp_v1') === 'true') return;

    localStorage.setItem('sipres_custom_users', JSON.stringify(INITIAL_USERS));
    localStorage.setItem('sipres_custom_attendances', JSON.stringify([]));
    localStorage.setItem('sipres_custom_leaves', JSON.stringify([]));
    localStorage.setItem('sipres_remote_work_requests', JSON.stringify([]));
    localStorage.setItem('sipres_custom_notifications', JSON.stringify([]));
    localStorage.setItem('sipres_employee_changes', JSON.stringify([]));
    localStorage.setItem('sipres_deleted_users', JSON.stringify([]));
    localStorage.setItem('sipres_deleted_user_niks', JSON.stringify([]));

    const allowedIds = new Set(INITIAL_USERS.map((u) => u.id));
    const savedEmpId =
      localStorage.getItem('sipres_employee_id') || sessionStorage.getItem('sipres_employee_id');
    if (savedEmpId && !allowedIds.has(savedEmpId)) {
      localStorage.removeItem('sipres_employee_auth');
      localStorage.removeItem('sipres_employee_id');
      localStorage.removeItem('sipres_employee_nik');
      sessionStorage.removeItem('sipres_employee_auth');
      sessionStorage.removeItem('sipres_employee_id');
      sessionStorage.removeItem('sipres_employee_nik');
    }

    localStorage.setItem('sipres_clear_single_emp_v1', 'true');
  } catch (e) {
    console.warn('Single-employee workspace migration warning:', e);
  }
}

export const AttendanceProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  ensureSingleEmployeeWorkspaceMigration();

  const [companyProfile, setCompanyProfile] = useState<CompanyProfile>(() => {
    try {
      const saved = localStorage.getItem('sipres_company_profile');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed === 'object') {
          return { ...DEFAULT_COMPANY_PROFILE, ...parsed };
        }
      }
    } catch {}
    return DEFAULT_COMPANY_PROFILE;
  });

  useEffect(() => {
    try {
      localStorage.setItem('sipres_company_profile', JSON.stringify(companyProfile));
    } catch {}
  }, [companyProfile]);

  // 1. Users state persisted in localStorage as simulated primary database (protects strictly 1 Admin & 1 HRD)
  const [users, setUsers] = useState<User[]>(() => {
    clearProtectedUsersFromDeletedRegistries(INITIAL_USERS);
    const deletedSet = getDeletedUserIdsSet();
    const deletedNikSet = getDeletedUserNiksSet();
    try {
      const v3Forced = localStorage.getItem('sipres_v3_names_forced') === 'true';
      const saved = localStorage.getItem('sipres_custom_users');
      if (saved !== null) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          // Keep non-deleted accounts + strictly 1 Admin (usr-admin-1) & 1 HRD (usr-hrd-1)
          const filtered = parsed
            .filter(
              (u: User) =>
                u &&
                u.id &&
                !u.id.startsWith('usr-emp-') &&
                (isProtectedManagementUser(u) || !deletedSet.has(u.id))
            )
            .map((u: User) => {
              const sanitizedAvatar =
                u.avatar &&
                !u.avatar.includes('images.unsplash.com') &&
                !u.avatar.startsWith('/src/assets/images/')
                  ? u.avatar
                  : '';
              if (u.id === 'usr-admin-1') {
                return {
                  ...u,
                  id: 'usr-admin-1',
                  role: 'admin' as UserRole,
                  avatar: sanitizedAvatar,
                  name: !v3Forced || u.name?.toLowerCase().includes('diana') ? 'Rifa Azhar Rahmadhan' : u.name,
                  email: !v3Forced || u.email?.toLowerCase().includes('diana') ? 'rifa.azhar@hadirku.co.id' : u.email,
                };
              }
              if (u.id === 'usr-hrd-1') {
                return {
                  ...u,
                  id: 'usr-hrd-1',
                  role: 'manager' as UserRole,
                  avatar: sanitizedAvatar,
                  name: !v3Forced || u.name?.toLowerCase().includes('rian') ? 'Marshela Sachio' : u.name,
                  email: !v3Forced || u.email?.toLowerCase().includes('rian') ? 'marshela.sachio@hadirku.co.id' : u.email,
                  position: u.position || 'Head of Human Resources & People Ops',
                };
              }
              // Every other user is strictly a regular employee
              return {
                ...u,
                role: 'employee' as UserRole,
                avatar: sanitizedAvatar,
              };
            });

          const byId = new Map<string, User>();
          filtered.forEach((u: User) => byId.set(u.id, u));

          // Ensure strictly 1 Admin, 1 HRD, and the 7 seed employee profiles exist unless explicitly deleted
          INITIAL_USERS.forEach((seedUser) => {
            if (isProtectedManagementUser(seedUser)) {
              if (!byId.has(seedUser.id)) {
                byId.set(seedUser.id, seedUser);
              }
            } else {
              const normSeedNik = normalizeNikValue(seedUser.nik || '');
              const dupExisting = findDuplicateNikUser(Array.from(byId.values()), seedUser.nik);
              if (
                !byId.has(seedUser.id) &&
                !deletedSet.has(seedUser.id) &&
                (!normSeedNik || !deletedNikSet.has(normSeedNik)) &&
                !dupExisting
              ) {
                byId.set(seedUser.id, seedUser);
              }
            }
          });

          const allUsers = Array.from(byId.values());
          const adminUser = allUsers.find((u) => u.id === 'usr-admin-1') || INITIAL_USERS[0];
          const hrdUser = allUsers.find((u) => u.id === 'usr-hrd-1') || INITIAL_USERS[1];
          const employees = allUsers.filter((u) => u.id !== 'usr-admin-1' && u.id !== 'usr-hrd-1');
          const result = [adminUser, hrdUser, ...employees];

          clearProtectedUsersFromDeletedRegistries(result);
          try {
            localStorage.setItem('sipres_custom_users', JSON.stringify(result));
            localStorage.setItem('sipres_v3_names_forced', 'true');
          } catch {}
          return result;
        }
      }
    } catch (e) {
      console.warn('Failed to parse sipres_custom_users from localStorage:', e);
    }
    const initialAllowed = INITIAL_USERS.filter(
      (u) => isProtectedManagementUser(u) || !deletedSet.has(u.id)
    );
    clearProtectedUsersFromDeletedRegistries(initialAllowed);
    try {
      localStorage.setItem('sipres_custom_users', JSON.stringify(initialAllowed));
      localStorage.setItem('sipres_v3_names_forced', 'true');
    } catch {}
    return initialAllowed;
  });

  // Automatically sync users to localStorage whenever state changes
  useEffect(() => {
    try {
      localStorage.setItem('sipres_custom_users', JSON.stringify(users));
    } catch (e) {
      console.warn('Failed to save sipres_custom_users to localStorage:', e);
    }
  }, [users]);

  const [currentUserState, setCurrentUserState] = useState<User>(() => {
    try {
      const tabMode = sessionStorage.getItem(TAB_MODE_KEY);
      if (tabMode === 'admin') {
        const mgmtRole =
          sessionStorage.getItem('sipres_management_role') ||
          localStorage.getItem('sipres_management_role');
        if (mgmtRole === 'hrd') {
          const hrdUser =
            users.find((u) => u?.role === 'manager' || u?.id === 'usr-hrd-1') ||
            INITIAL_USERS[1] ||
            INITIAL_USERS[0];
          if (hrdUser) return hrdUser;
        }
        const adminUser =
          users.find((u) => u?.role === 'admin' || u?.id === 'usr-admin-1') ||
          users[0] ||
          INITIAL_USERS[0];
        return adminUser;
      }

      const savedEmpId =
        sessionStorage.getItem('sipres_employee_id') ||
        localStorage.getItem('sipres_employee_id');
      const savedEmpNik =
        sessionStorage.getItem('sipres_employee_nik') ||
        localStorage.getItem('sipres_employee_nik');
      const isEmpAuth =
        sessionStorage.getItem('sipres_employee_auth') === 'true' ||
        (tabMode !== 'admin' && localStorage.getItem('sipres_employee_auth') === 'true');

      // If previous session belonged to one of the deleted mock employees, clear it out
      if (savedEmpId?.startsWith('usr-emp-') || savedEmpNik === '3171012304950001' || savedEmpNik === 'EMP-2026-101') {
        localStorage.removeItem('sipres_employee_auth');
        localStorage.removeItem('sipres_employee_id');
        localStorage.removeItem('sipres_employee_nik');
        sessionStorage.removeItem('sipres_employee_auth');
        sessionStorage.removeItem('sipres_employee_id');
        sessionStorage.removeItem('sipres_employee_nik');
        return INITIAL_USERS[0];
      }

      if (isEmpAuth && (savedEmpId || savedEmpNik)) {
        const u = users.find(
          (x) =>
            (savedEmpId && x?.id === savedEmpId) ||
            (savedEmpNik && (x?.nik || '').toLowerCase() === savedEmpNik.toLowerCase())
        );
        if (u) return u;
      }
    } catch {}

    try {
      const mgmtRole =
        sessionStorage.getItem('sipres_management_role') ||
        localStorage.getItem('sipres_management_role');
      if (mgmtRole === 'hrd') {
        const hrdUser = users.find((u) => u?.role === 'manager' || u?.id === 'usr-hrd-1') || INITIAL_USERS[1] || INITIAL_USERS[0];
        if (hrdUser) return hrdUser;
      }
    } catch {}

    const adminUser = users.find((u) => u?.role === 'admin' || u?.id === 'usr-admin-1') || users[0] || INITIAL_USERS[0];
    return adminUser;
  });

  const currentUser: User = currentUserState || users[0] || INITIAL_USERS[0];

  const setCurrentUser: React.Dispatch<React.SetStateAction<User>> = (value) => {
    setCurrentUserState((prev) => {
      const base = prev || INITIAL_USERS[0];
      const next = typeof value === 'function' ? value(base) : value;
      return next || base;
    });
  };

  const [activeView, setActiveView] = useState<string>('landing');

  // Offices state persisted in localStorage
  const [offices, setOffices] = useState<OfficeLocation[]>(() => {
    try {
      const saved = localStorage.getItem('sipres_custom_offices');
      if (saved !== null) {
        const parsed: OfficeLocation[] = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          return parsed;
        }
      }
    } catch (e) {
      console.warn('Failed to parse sipres_custom_offices from localStorage:', e);
    }
    return INITIAL_OFFICES;
  });

  useEffect(() => {
    try {
      localStorage.setItem('sipres_custom_offices', JSON.stringify(offices));
    } catch (e) {
      console.warn('Failed to save sipres_custom_offices to localStorage:', e);
    }
  }, [offices]);

  // Shifts state persisted in localStorage
  const [shifts, setShifts] = useState<Shift[]>(() => {
    try {
      const saved = localStorage.getItem('sipres_custom_shifts');
      if (saved !== null) {
        const parsed: Shift[] = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return normalizeAndMigrateShifts(parsed);
        }
      }
    } catch {}
    try {
      localStorage.setItem('sipres_shifts_v4_migrated', 'true');
    } catch {}
    return INITIAL_SHIFTS;
  });

  useEffect(() => {
    try {
      localStorage.setItem('sipres_custom_shifts', JSON.stringify(shifts));
    } catch {}
  }, [shifts]);

  // Attendances state persisted in localStorage (Immediately links Kiosk scans to Admin Dashboard)
  const [attendances, setAttendances] = useState<AttendanceRecord[]>(() => {
    const deletedSet = getDeletedUserIdsSet();
    const deletedNikSet = getDeletedUserNiksSet();
    try {
      const saved = localStorage.getItem('sipres_custom_attendances');
      if (saved !== null) {
        const parsed: AttendanceRecord[] = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          const filtered = parsed.filter(
            (a) =>
              a &&
              !a.userId?.startsWith('usr-emp-') &&
              !deletedSet.has(a.userId) &&
              !deletedNikSet.has(normalizeNikValue(a.userNik || ''))
          );
          try {
            localStorage.setItem('sipres_custom_attendances', JSON.stringify(filtered));
          } catch {}
          return filtered;
        }
      }
    } catch (e) {
      console.warn('Failed to parse sipres_custom_attendances:', e);
    }
    return INITIAL_ATTENDANCES;
  });

  useEffect(() => {
    try {
      localStorage.setItem('sipres_custom_attendances', JSON.stringify(attendances));
    } catch (e) {
      console.warn('Failed to save sipres_custom_attendances:', e);
    }
  }, [attendances]);

  // Cross-tab & same-session BroadcastChannel + storage listener for instant real-time sync
  useEffect(() => {
    const applyStorageKey = (key: string | null, newValue: string | null) => {
      if (!key || !newValue) return;
      if (key === 'sipres_custom_attendances') {
        try {
          const parsed = JSON.parse(newValue);
          if (Array.isArray(parsed)) setAttendances(parsed);
        } catch {}
      }
      if (key === 'sipres_custom_users') {
        try {
          const parsed = JSON.parse(newValue);
          if (Array.isArray(parsed)) setUsers(parsed);
        } catch {}
      }
      if (key === 'sipres_company_profile') {
        try {
          const parsed = JSON.parse(newValue);
          if (parsed && typeof parsed === 'object') {
            setCompanyProfile((prev) => ({ ...prev, ...parsed }));
          }
        } catch {}
      }
      if (key === 'sipres_custom_notifications') {
        try {
          const parsed = JSON.parse(newValue);
          if (Array.isArray(parsed)) setNotifications(parsed);
        } catch {}
      }
      if (key === 'sipres_barcode_reset_time') {
        setBarcodeResetTime(normalizeResetTime(newValue));
      }
      if (key === 'sipres_barcode_cycle_token') {
        setBarcodeCycleToken(newValue);
      }
      if (key === 'sipres_barcode_cycle_updated_at') {
        setBarcodeCycleUpdatedAt(newValue);
      }
      if (key === 'sipres_remote_work_requests') {
        try {
          const parsed = JSON.parse(newValue);
          if (Array.isArray(parsed)) setRemoteWorkRequests(deduplicateDailyRemoteRequests(parsed));
        } catch {}
      }
      if (key === 'sipres_custom_offices') {
        try {
          const parsed = JSON.parse(newValue);
          if (Array.isArray(parsed)) setOffices(parsed);
        } catch {}
      }
      if (key === 'sipres_custom_shifts') {
        try {
          const parsed = JSON.parse(newValue);
          if (Array.isArray(parsed)) setShifts(parsed);
        } catch {}
      }
      if (key === 'sipres_custom_leaves') {
        try {
          const parsed = JSON.parse(newValue);
          if (Array.isArray(parsed)) setLeaveRequests(parsed);
        } catch {}
      }
      if (key === 'sipres_helpdesk_tickets') {
        try {
          const parsed = JSON.parse(newValue);
          if (Array.isArray(parsed)) setHelpdeskTickets(parsed);
        } catch {}
      }
      if (key === 'sipres_employee_changes') {
        try {
          const parsed = JSON.parse(newValue);
          if (Array.isArray(parsed)) setEmployeeChangeIds(parsed);
        } catch {}
      }
    };

    const handleStorageChange = (e: StorageEvent) => {
      applyStorageKey(e.key, e.newValue);
    };

    const handleCustomUpdate = (e: any) => {
      if (e?.detail) {
        setAttendances((prev) => [
          e.detail,
          ...prev.filter((a) => a.id !== e.detail.id),
        ]);
      }
    };

    let channel: BroadcastChannel | null = null;
    try {
      if (typeof BroadcastChannel !== 'undefined') {
        channel = new BroadcastChannel('sipres_realtime_sync');
        channel.onmessage = (event) => {
          const key = event?.data?.key;
          if (typeof key === 'string') {
            try {
              applyStorageKey(key, localStorage.getItem(key));
            } catch {}
          }
        };
      }
    } catch {}

    window.addEventListener('storage', handleStorageChange);
    window.addEventListener('sipres_attendance_updated', handleCustomUpdate);
    return () => {
      window.removeEventListener('storage', handleStorageChange);
      window.removeEventListener('sipres_attendance_updated', handleCustomUpdate);
      try {
        channel?.close();
      } catch {}
    };
  }, []);

  // Barcode / QR Cycle Reset Schedule (Default 05:30 WIB) & Auto-Rotation
  const [barcodeResetTime, setBarcodeResetTime] = useState<string>(() => {
    try {
      const saved = localStorage.getItem('sipres_barcode_reset_time');
      if (saved) return normalizeResetTime(saved);
    } catch {}
    return DEFAULT_BARCODE_RESET_TIME;
  });

  const [barcodeCycleToken, setBarcodeCycleToken] = useState<string>(() => {
    let savedToken = '';
    let savedUpdatedAt = '';
    let savedResetTime = DEFAULT_BARCODE_RESET_TIME;
    try {
      savedToken = localStorage.getItem('sipres_barcode_cycle_token') || '';
      savedUpdatedAt = localStorage.getItem('sipres_barcode_cycle_updated_at') || '';
      savedResetTime = normalizeResetTime(localStorage.getItem('sipres_barcode_reset_time') || undefined);
    } catch {}
    const resolved = resolveEffectiveBarcodeCycle({
      now: new Date(),
      storedToken: savedToken,
      storedUpdatedAt: savedUpdatedAt,
      resetTime: savedResetTime,
    });
    if (resolved.didAutoRotate) {
      try {
        localStorage.setItem('sipres_barcode_cycle_token', resolved.token);
        localStorage.setItem('sipres_barcode_cycle_updated_at', resolved.updatedAt);
      } catch {}
    }
    return resolved.token;
  });

  const [barcodeCycleUpdatedAt, setBarcodeCycleUpdatedAt] = useState<string>(() => {
    let savedToken = '';
    let savedUpdatedAt = '';
    let savedResetTime = DEFAULT_BARCODE_RESET_TIME;
    try {
      savedToken = localStorage.getItem('sipres_barcode_cycle_token') || '';
      savedUpdatedAt = localStorage.getItem('sipres_barcode_cycle_updated_at') || '';
      savedResetTime = normalizeResetTime(localStorage.getItem('sipres_barcode_reset_time') || undefined);
    } catch {}
    const resolved = resolveEffectiveBarcodeCycle({
      now: new Date(),
      storedToken: savedToken,
      storedUpdatedAt: savedUpdatedAt,
      resetTime: savedResetTime,
    });
    return resolved.updatedAt;
  });

  useEffect(() => {
    const checkAndRotateBarcode = () => {
      const resolved = resolveEffectiveBarcodeCycle({
        now: new Date(),
        storedToken: barcodeCycleToken,
        storedUpdatedAt: barcodeCycleUpdatedAt,
        resetTime: barcodeResetTime,
      });

      if (resolved.token !== barcodeCycleToken || resolved.updatedAt !== barcodeCycleUpdatedAt) {
        setBarcodeCycleToken(resolved.token);
        setBarcodeCycleUpdatedAt(resolved.updatedAt);
        try {
          localStorage.setItem('sipres_barcode_cycle_token', resolved.token);
          localStorage.setItem('sipres_barcode_cycle_updated_at', resolved.updatedAt);
        } catch {}
        broadcastRealtimeSync('sipres_barcode_cycle_token');
        broadcastRealtimeSync('sipres_barcode_cycle_updated_at');
        if (currentUser?.role === 'admin' || currentUser?.role === 'manager') {
          firebaseService.saveBarcodeCycle({
            token: resolved.token,
            updatedAt: resolved.updatedAt,
            resetTime: resolved.resetTime,
          });
        }
      }
    };

    checkAndRotateBarcode();
    const interval = setInterval(checkAndRotateBarcode, 15000);
    window.addEventListener('focus', checkAndRotateBarcode);
    return () => {
      clearInterval(interval);
      window.removeEventListener('focus', checkAndRotateBarcode);
    };
  }, [barcodeCycleToken, barcodeCycleUpdatedAt, barcodeResetTime, currentUser?.role]);

  useEffect(() => {
    const handleBarcodeStorageSync = (e: StorageEvent) => {
      if (e.key === 'sipres_barcode_reset_time' && e.newValue) {
        setBarcodeResetTime(normalizeResetTime(e.newValue));
      }
      if (e.key === 'sipres_barcode_cycle_token' && e.newValue) {
        setBarcodeCycleToken(e.newValue);
      }
      if (e.key === 'sipres_barcode_cycle_updated_at' && e.newValue) {
        setBarcodeCycleUpdatedAt(e.newValue);
      }
    };
    window.addEventListener('storage', handleBarcodeStorageSync);
    return () => window.removeEventListener('storage', handleBarcodeStorageSync);
  }, []);

  const [leaveRequests, setLeaveRequests] = useState<LeaveRequest[]>(() => {
    const deletedSet = getDeletedUserIdsSet();
    const deletedNikSet = getDeletedUserNiksSet();
    try {
      const saved = localStorage.getItem('sipres_custom_leaves');
      if (saved !== null) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          const filtered = parsed.filter(
            (l: LeaveRequest) =>
              l &&
              !l.userId?.startsWith('usr-emp-') &&
              !deletedSet.has(l.userId) &&
              !deletedNikSet.has(normalizeNikValue(l.userNik || ''))
          );
          try {
            localStorage.setItem('sipres_custom_leaves', JSON.stringify(filtered));
          } catch {}
          return filtered;
        }
      }
    } catch {}
    return INITIAL_LEAVES;
  });

  useEffect(() => {
    try {
      localStorage.setItem('sipres_custom_leaves', JSON.stringify(leaveRequests));
    } catch {}
  }, [leaveRequests]);

  // Remote Work (WFH / WFA) Requests state persisted in localStorage (deduplicated 1 per user/day)
  const [remoteWorkRequests, setRemoteWorkRequests] = useState<RemoteWorkRequest[]>(() => {
    const deletedSet = getDeletedUserIdsSet();
    const deletedNikSet = getDeletedUserNiksSet();
    try {
      const saved = localStorage.getItem('sipres_remote_work_requests');
      if (saved !== null) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          const filtered = parsed.filter(
            (r: RemoteWorkRequest) =>
              r &&
              !deletedSet.has(r.userId) &&
              !deletedNikSet.has(normalizeNikValue(r.userNik || ''))
          );
          return deduplicateDailyRemoteRequests(filtered);
        }
      }
    } catch {}
    return [];
  });

  useEffect(() => {
    try {
      localStorage.setItem('sipres_remote_work_requests', JSON.stringify(remoteWorkRequests));
    } catch {}
  }, [remoteWorkRequests]);

  const [helpdeskTickets, setHelpdeskTickets] = useState<HelpdeskTicket[]>(() => {
    const deletedSet = getDeletedUserIdsSet();
    try {
      const saved = localStorage.getItem('sipres_helpdesk_tickets');
      if (saved !== null) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          return parsed.filter((t: HelpdeskTicket) => t && !deletedSet.has(t.userId));
        }
      }
    } catch {}
    return INITIAL_HELPDESK.filter((t) => !deletedSet.has(t.userId));
  });

  useEffect(() => {
    try {
      localStorage.setItem('sipres_helpdesk_tickets', JSON.stringify(helpdeskTickets));
    } catch {}
  }, [helpdeskTickets]);

  const [holidays] = useState<Holiday[]>(INDONESIAN_HOLIDAYS_2026);
  const [notifications, setNotifications] = useState<NotificationItem[]>(() => {
    const deletedSet = getDeletedUserIdsSet();
    try {
      const saved = localStorage.getItem('sipres_custom_notifications');
      if (saved !== null) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          return parsed.filter((n: NotificationItem) => !n.userId || !deletedSet.has(n.userId));
        }
      }
    } catch {}
    return INITIAL_NOTIFICATIONS;
  });

  useEffect(() => {
    try {
      localStorage.setItem('sipres_custom_notifications', JSON.stringify(notifications));
    } catch {}
  }, [notifications]);
  const [payrollData] = useState<PayrollRecapItem[]>(INITIAL_PAYROLL_DATA);

  const [employeeChangeIds, setEmployeeChangeIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('sipres_employee_changes');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed.filter((x): x is string => typeof x === 'string');
      }
    } catch {}
    return [];
  });

  const markEmployeeChange = (empId: string) => {
    setEmployeeChangeIds((prev) => {
      const next = prev.includes(empId) ? prev : [...prev, empId];
      try {
        localStorage.setItem('sipres_employee_changes', JSON.stringify(next));
      } catch {}
      broadcastRealtimeSync('sipres_employee_changes');
      return next;
    });
  };

  const clearEmployeeProfileChanges = () => {
    setEmployeeChangeIds([]);
    try {
      localStorage.setItem('sipres_employee_changes', JSON.stringify([]));
    } catch {}
    broadcastRealtimeSync('sipres_employee_changes');
  };

  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  // Management Role: Single Gate for Admin & HRD (sessionStorage checked first for per-tab isolation)
  const [managementRole, setManagementRole] = useState<'admin' | 'hrd' | null>(() => {
    try {
      const saved =
        sessionStorage.getItem('sipres_management_role') ||
        localStorage.getItem('sipres_management_role');
      if (saved === 'admin' || saved === 'hrd') return saved;
    } catch {}
    return 'admin';
  });

  const isHRD = managementRole === 'hrd';
  const isAdminRole = managementRole === 'admin';

  // 1. Explicit Authentication & Session State for Layout Separation (sessionStorage tab-mode first, localStorage fallback)
  const [isAdminAuthenticated, setIsAdminAuthenticated] = useState<boolean>(() => {
    try {
      const tabMode = sessionStorage.getItem(TAB_MODE_KEY);
      if (tabMode === 'employee') return false;
      return (
        sessionStorage.getItem('sipres_admin_auth') === 'true' ||
        localStorage.getItem('sipres_admin_auth') === 'true'
      );
    } catch {
      return false;
    }
  });

  const [isEmployeeAuthenticated, setIsEmployeeAuthenticated] = useState<boolean>(() => {
    try {
      const tabMode = sessionStorage.getItem(TAB_MODE_KEY);
      if (tabMode === 'admin') return false;
      return (
        sessionStorage.getItem('sipres_employee_auth') === 'true' ||
        localStorage.getItem('sipres_employee_auth') === 'true'
      );
    } catch {
      return false;
    }
  });

  // Restore authenticated employee from sessionStorage/localStorage if present
  useEffect(() => {
    try {
      const savedEmpId =
        sessionStorage.getItem('sipres_employee_id') ||
        localStorage.getItem('sipres_employee_id');
      const savedEmpNik =
        sessionStorage.getItem('sipres_employee_nik') ||
        localStorage.getItem('sipres_employee_nik');

      if (isEmployeeAuthenticated && (savedEmpId || savedEmpNik)) {
        const u = users.find(
          (x) =>
            (savedEmpId && x.id === savedEmpId) ||
            (savedEmpNik && (x.nik || '').toLowerCase() === savedEmpNik.toLowerCase())
        );
        if (u) {
          setCurrentUser(u);
        }
      }
    } catch {}
  }, [users, isEmployeeAuthenticated]);

  // Restore / sync authenticated Admin or HRD currentUser with users state silently
  useEffect(() => {
    if (isAdminAuthenticated && !isEmployeeAuthenticated) {
      if (managementRole === 'hrd') {
        const hrdUser =
          users.find(
            (u) =>
              u?.role === 'manager' ||
              u?.id === 'usr-hrd-1' ||
              u?.department?.toLowerCase().includes('human')
          ) || users[1] || INITIAL_USERS[1];
        if (
          hrdUser &&
          (currentUser?.id !== hrdUser.id ||
            currentUser?.name !== hrdUser.name ||
            currentUser?.email !== hrdUser.email ||
            currentUser?.avatar !== hrdUser.avatar ||
            currentUser?.position !== hrdUser.position ||
            currentUser?.department !== hrdUser.department)
        ) {
          setCurrentUser(hrdUser);
        }
      } else {
        const adminUser =
          users.find((u) => u?.role === 'admin' || u?.id === 'usr-admin-1') ||
          users[0] ||
          INITIAL_USERS[0];
        if (
          adminUser &&
          (currentUser?.id !== adminUser.id ||
            currentUser?.name !== adminUser.name ||
            currentUser?.email !== adminUser.email ||
            currentUser?.avatar !== adminUser.avatar ||
            currentUser?.position !== adminUser.position ||
            currentUser?.department !== adminUser.department)
        ) {
          setCurrentUser(adminUser);
        }
      }
    }
  }, [users, isAdminAuthenticated, isEmployeeAuthenticated, managementRole]);

  // Dark Mode State with LocalStorage Persistence
  const [isDarkMode, setIsDarkMode] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('hadirku_theme');
      if (saved) return saved === 'dark';
      return typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    } catch {
      return false;
    }
  });

  useEffect(() => {
    try {
      if (isDarkMode) {
        document.documentElement.classList.add('dark');
        localStorage.setItem('hadirku_theme', 'dark');
      } else {
        document.documentElement.classList.remove('dark');
        localStorage.setItem('hadirku_theme', 'light');
      }
    } catch (e) {
      console.warn('Failed to persist theme:', e);
    }
  }, [isDarkMode]);

  const toggleDarkMode = () => {
    setIsDarkMode((prev) => !prev);
  };

  const showToast = (title: string, message: string, type: ToastMessage['type'] = 'info') => {
    const newToast: ToastMessage = {
      id: `toast-${Date.now()}-${Math.random()}`,
      title,
      message,
      type,
    };
    setToasts((prev) => [newToast, ...prev].slice(0, 5));

    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== newToast.id));
    }, 5000);
  };

  const dismissToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [isAuthReady, setIsAuthReady] = useState(false);

  // Monitor Firebase Auth state WITHOUT overwriting SIPRES currentUser (Admin/HRD/Employee profile)
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setIsAuthReady(true);
    });
    return () => unsub();
  }, []);

  const loginGoogle = async () => {
    try {
      const user = await loginWithGoogle();
      showToast(
        'Firebase Terhubung',
        `Sinkronisasi Cloud Firestore aktif untuk akun ${user.displayName || user.email}.`,
        'success'
      );
    } catch (err) {
      console.warn('Google sign-in error:', err);
      showToast('Gagal Menghubungkan Firebase', 'Tidak dapat menyelesaikan otorisasi Google Firebase.', 'error');
    }
  };

  const logout = async () => {
    try {
      await logoutUser();
      setFirebaseUser(null);
      showToast('Berhasil Keluar', 'Sesi Firebase telah diakhiri.', 'info');
    } catch (err) {
      console.warn('Logout error:', err);
    }
  };

  // Seed master data & run one-time single-employee Firestore cleanup when owner Google account connects
  useEffect(() => {
    if (!isFirebaseConfigured || !isAuthReady || !firebaseUser) return;
    const isOwnerEmail =
      firebaseUser.email?.toLowerCase() === 'projectrifaazharr@gmail.com';
    const isPrivileged =
      isOwnerEmail ||
      currentUser?.role === 'admin' ||
      currentUser?.role === 'manager' ||
      isAdminAuthenticated;
    if (!isPrivileged) return;

    let cancelled = false;
    const initializeFirestoreWorkspace = async () => {
      try {
        if (isOwnerEmail && localStorage.getItem('sipres_firestore_single_emp_v1') !== 'true') {
          await firebaseService.cleanupWorkspaceToSingleEmployee(INITIAL_USERS);
          if (!cancelled) {
            localStorage.setItem('sipres_firestore_single_emp_v1', 'true');
          }
        }

        const deletedSet = getDeletedUserIdsSet();
        await firebaseService.seedMasterDataIfEmpty({
          offices: INITIAL_OFFICES,
          shifts: INITIAL_SHIFTS,
          users: INITIAL_USERS.filter((u) => isProtectedManagementUser(u) || !deletedSet.has(u.id)),
          leaveRequests: INITIAL_LEAVES,
          companyProfile,
          barcodeCycle: {
            token: barcodeCycleToken,
            updatedAt: barcodeCycleUpdatedAt,
            resetTime: barcodeResetTime,
          },
        });

        await firebaseService.seedEmployeesIfEmpty(INITIAL_USERS, Array.from(deletedSet));
        await firebaseService.seedAdminUsersIfEmpty();
        await firebaseService.syncLocalUsersToFirestore(users);
      } catch (err) {
        console.warn('Firestore workspace initialization warning:', err);
      }
    };

    initializeFirestoreWorkspace();
    return () => {
      cancelled = true;
    };
  }, [isAuthReady, firebaseUser, currentUser?.role, isAdminAuthenticated]);

  // Subscribe to live Firestore employee changes when authenticated
  useEffect(() => {
    if (!isFirebaseConfigured || !isAuthReady || !firebaseUser) return;

    const unsub = firebaseService.subscribeEmployees((liveEmployees) => {
      if (liveEmployees && liveEmployees.length > 0) {
        setUsers((prev) => {
          const deletedSet = getDeletedUserIdsSet();
          const deletedNikSet = getDeletedUserNiksSet();
          const map = new Map<string, User>();
          prev.forEach((p) => {
            if (
              p.id.startsWith('emp-') &&
              !p.id.startsWith('emp-seed-') &&
              !deletedSet.has(p.id) &&
              !deletedNikSet.has(normalizeNikValue(p.nik || ''))
            ) {
              map.set(p.id, { ...p, role: 'employee' });
            }
          });
          liveEmployees.forEach((u) => {
            if ((isProtectedManagementUser(u) || !deletedSet.has(u.id)) && !u.id.startsWith('usr-emp-')) {
              const cleanUser: User =
                u.id === 'usr-admin-1'
                  ? { ...u, id: 'usr-admin-1', role: 'admin' }
                  : u.id === 'usr-hrd-1'
                  ? { ...u, id: 'usr-hrd-1', role: 'manager' }
                  : { ...u, role: 'employee' };
              if (isProtectedManagementUser(cleanUser) || !deletedSet.has(cleanUser.id)) {
                map.set(cleanUser.id, cleanUser);
              }
            }
          });
          const merged = Array.from(map.values());
          if (!merged.some((u) => u.id === 'usr-admin-1') && INITIAL_USERS[0]) {
            merged.unshift(INITIAL_USERS[0]);
          }
          if (!merged.some((u) => u.id === 'usr-hrd-1') && INITIAL_USERS[1]) {
            merged.splice(Math.min(1, merged.length), 0, INITIAL_USERS[1]);
          }
          return merged;
        });
      }
    });

    return () => unsub();
  }, [isAuthReady, firebaseUser]);

  // Firebase Cloud Firestore Realtime Listeners (onSnapshot)
  useEffect(() => {
    if (!isFirebaseConfigured || !isAuthReady || !firebaseUser) {
      return;
    }

    const userRole = isAdminAuthenticated
      ? isHRD
        ? 'manager'
        : 'admin'
      : currentUser?.role || 'employee';

    const subAttendances = firebaseService.subscribeToAttendances(userRole, (records) => {
      const deletedSet = getDeletedUserIdsSet();
      const deletedNikSet = getDeletedUserNiksSet();
      const cleaned = records.filter(
        (r) => r && !deletedSet.has(r.userId) && !deletedNikSet.has(normalizeNikValue(r.userNik || ''))
      );
      if (cleaned.length > 0) {
        setAttendances((prev) => {
          const map = new Map<string, AttendanceRecord>();
          prev.forEach((p) => {
            if (!deletedSet.has(p.userId) && !deletedNikSet.has(normalizeNikValue(p.userNik || ''))) {
              map.set(p.id, p);
            }
          });
          cleaned.forEach((r) => {
            map.set(r.id, mergeAttendanceRecordWithLock(map.get(r.id), r));
          });
          return Array.from(map.values());
        });
      }
    });

    const subLeaves = firebaseService.subscribeToLeaveRequests(userRole, (leaves) => {
      const deletedSet = getDeletedUserIdsSet();
      const deletedNikSet = getDeletedUserNiksSet();
      const cleaned = leaves.filter(
        (l) => l && !deletedSet.has(l.userId) && !deletedNikSet.has(normalizeNikValue(l.userNik || ''))
      );
      if (cleaned.length > 0) {
        setLeaveRequests((prev) => {
          const map = new Map<string, LeaveRequest>();
          prev.forEach((l) => {
            if (!deletedSet.has(l.userId) && !deletedNikSet.has(normalizeNikValue(l.userNik || ''))) {
              map.set(l.id, l);
            }
          });
          cleaned.forEach((l) => map.set(l.id, l));
          return Array.from(map.values());
        });
      }
    });

    const subRemoteWork = firebaseService.subscribeRemoteWorkRequests(userRole, (requests) => {
      const deletedSet = getDeletedUserIdsSet();
      const deletedNikSet = getDeletedUserNiksSet();
      const cleaned = requests.filter(
        (r) =>
          r &&
          !deletedSet.has(r.userId) &&
          !deletedNikSet.has(normalizeNikValue(r.userNik || ''))
      );
      if (cleaned.length > 0) {
        setRemoteWorkRequests((prev) => {
          const map = new Map<string, RemoteWorkRequest>();
          prev.forEach((r) => {
            if (!deletedSet.has(r.userId) && !deletedNikSet.has(normalizeNikValue(r.userNik || ''))) {
              map.set(r.id, r);
            }
          });
          cleaned.forEach((r) => {
            map.set(r.id, mergeRemoteWorkRequestWithLock(map.get(r.id), r));
          });
          return deduplicateDailyRemoteRequests(Array.from(map.values()));
        });
      }
    });

    const subOffices = firebaseService.subscribeOffices((liveOffices) => {
      if (liveOffices.length > 0) {
        setOffices(liveOffices);
      }
    });

    const subShifts = firebaseService.subscribeShifts((liveShifts) => {
      if (liveShifts.length > 0) {
        setShifts(normalizeAndMigrateShifts(liveShifts));
      }
    });

    const mergeHelpdeskTicketRecord = (
      existing: HelpdeskTicket | undefined,
      incoming: HelpdeskTicket
    ): HelpdeskTicket => {
      const existingMsgs = Array.isArray(existing?.messages) ? existing.messages : [];
      const incomingMsgs = Array.isArray(incoming.messages) ? incoming.messages : [];
      const msgMap = new Map<string, HelpdeskMessage>();
      existingMsgs.forEach((m) => msgMap.set(m.id, m));
      incomingMsgs.forEach((m) => msgMap.set(m.id, m));
      const mergedMessages = Array.from(msgMap.values()).sort((a, b) =>
        (a.timestamp || '').localeCompare(b.timestamp || '')
      );
      return {
        ...(existing || {}),
        ...incoming,
        messages: mergedMessages,
      };
    };

    const subHelpdesk = firebaseService.subscribeHelpdeskTickets(userRole, (tickets) => {
      if (tickets.length > 0) {
        const deletedSet = getDeletedUserIdsSet();
        const validTickets = tickets.filter((t) => t && !deletedSet.has(t.userId));
        setHelpdeskTickets((prev) => {
          const map = new Map<string, HelpdeskTicket>();
          prev.forEach((t) => map.set(t.id, t));
          validTickets.forEach((t) => {
            map.set(t.id, mergeHelpdeskTicketRecord(map.get(t.id), t));
          });
          return Array.from(map.values()).sort((a, b) =>
            (b.updatedAt || b.createdAt || '').localeCompare(a.updatedAt || a.createdAt || '')
          );
        });
      }
    });

    const subSettings = firebaseService.subscribeAppSettings({
      onCompanyProfile: (profile) => {
        setCompanyProfile((prev) => ({
          ...prev,
          ...Object.fromEntries(Object.entries(profile).filter(([, v]) => Boolean(v))),
        }));
      },
      onBarcodeCycle: ({ token, updatedAt, resetTime }) => {
        const effectiveReset = resetTime ? normalizeResetTime(resetTime) : barcodeResetTime;
        if (resetTime) {
          setBarcodeResetTime(effectiveReset);
          try {
            localStorage.setItem('sipres_barcode_reset_time', effectiveReset);
          } catch {}
        }
        const resolved = resolveEffectiveBarcodeCycle({
          now: new Date(),
          storedToken: token,
          storedUpdatedAt: updatedAt,
          resetTime: effectiveReset,
        });
        if (resolved.token) {
          setBarcodeCycleToken(resolved.token);
          try {
            localStorage.setItem('sipres_barcode_cycle_token', resolved.token);
          } catch {}
        }
        if (resolved.updatedAt) {
          setBarcodeCycleUpdatedAt(resolved.updatedAt);
          try {
            localStorage.setItem('sipres_barcode_cycle_updated_at', resolved.updatedAt);
          } catch {}
        }
      },
    });

    const subNotifs = firebaseService.subscribeToNotifications((newNotifs) => {
      if (newNotifs && newNotifs.length > 0) {
        const deletedSet = getDeletedUserIdsSet();
        setNotifications((prev) => {
          const map = new Map<string, NotificationItem>();
          prev.forEach((n) => {
            if (!n.userId || !deletedSet.has(n.userId)) map.set(n.id, n);
          });
          newNotifs.forEach((n) => {
            if (!n.userId || !deletedSet.has(n.userId)) map.set(n.id, n);
          });
          return Array.from(map.values());
        });
      }
    }, userRole);

    return () => {
      subAttendances.unsubscribe();
      subLeaves.unsubscribe();
      subRemoteWork.unsubscribe();
      subOffices.unsubscribe();
      subShifts.unsubscribe();
      subHelpdesk.unsubscribe();
      subSettings.unsubscribe();
      subNotifs.unsubscribe();
    };
  }, [isAuthReady, firebaseUser, currentUser?.role, isAdminAuthenticated, isHRD]);

  // Today's local date (auto-rolls over daily so past scans become history tomorrow)
  const todayStr = getLocalTodayStr();
  const todayAttendance = attendances.find(
    (att) => att.userId === currentUser.id && att.date === todayStr
  );

  const switchUserById = (userId: string) => {
    const user = users.find((u) => u.id === userId);
    if (user) {
      setCurrentUser(user);
      showToast(
        'Akun Dialihkan',
        `Sekarang masuk sebagai: ${user.name} (${user.role.toUpperCase()})`,
        'info'
      );
      if (user.role === 'admin' && activeView === 'record-attendance') {
        setActiveView('dashboard');
      }
    }
  };

  const switchRole = (role: UserRole) => {
    const targetUser = users.find((u) => u.role === role);
    if (targetUser) {
      switchUserById(targetUser.id);
    }
  };

  // Clock In Action
  const clockIn = ({
    latitude,
    longitude,
    selfieUrl,
    workMode,
    officeId,
    notes,
  }: {
    latitude: number;
    longitude: number;
    selfieUrl?: string;
    workMode: WorkMode;
    officeId: string;
    notes?: string;
  }) => {
    const targetOffice = offices.find((o) => o.id === officeId) || offices[0];
    const distanceMtr = getHaversineDistanceMeters(
      latitude,
      longitude,
      targetOffice.latitude,
      targetOffice.longitude
    );

    const isInRadius = workMode === 'WFH' || workMode === 'WFA' ? true : distanceMtr <= targetOffice.radiusMeters;

    const now = new Date();
    const clockInTimeStr = now.toLocaleTimeString('id-ID', { hour12: false });

    // Determine status: Shift start is 08:00, grace 15 mins (up to 08:15)
    let status: AttendanceRecord['status'] = 'tepat_waktu';
    let lateMinutes = 0;

    const currentHours = now.getHours();
    const currentMins = now.getMinutes();

    if (currentHours > 8 || (currentHours === 8 && currentMins > 15)) {
      status = 'terlambat';
      lateMinutes = (currentHours - 8) * 60 + (currentMins - 15);
      if (lateMinutes < 0) lateMinutes = 0;
    }

    const docId = `att_${currentUser.id}_${todayStr}`;
    const isRemoteApproved = (workMode === 'WFH' || workMode === 'WFA') && Boolean(notes?.toLowerCase().includes('disetujui'));
    const newRecord: AttendanceRecord = {
      id: docId,
      userId: currentUser.id,
      userName: currentUser.name,
      userNik: currentUser.nik,
      userDepartment: currentUser.department,
      userAvatar: currentUser.avatar,
      date: todayStr,
      clockIn: clockInTimeStr,
      clockInSelfie: selfieUrl,
      clockInLat: latitude,
      clockInLng: longitude,
      clockInDistanceMtr: isInRadius && (workMode === 'WFH' || workMode === 'WFA') ? 0 : distanceMtr,
      clockInIsInRadius: isInRadius,
      workMode,
      status,
      lateMinutes,
      overtimeMinutes: 0,
      notes: notes || `Clock in ${workMode} di ${targetOffice.name}`,
      isVerified: isRemoteApproved ? true : isInRadius,
      verifiedBy: isRemoteApproved
        ? `Disetujui Admin (Izin ${workMode})`
        : isInRadius
        ? 'Otomatis (Geofence)'
        : undefined,
    };

    setAttendances((prev) => {
      const next = [
        newRecord,
        ...prev.filter((a) => !(a.userId === currentUser.id && a.date === todayStr)),
      ];
      try {
        localStorage.setItem('sipres_custom_attendances', JSON.stringify(next));
      } catch {}
      broadcastRealtimeSync('sipres_custom_attendances');
      return next;
    });

    // Push notification
    const notifTitle =
      status === 'terlambat' ? '⚠️ Presensi Masuk (Terlambat)' : '✅ Presensi Masuk Berhasil';
    const notifMsg = `Clock In tercatat pada ${clockInTimeStr} WIB (${workMode}). Jarak ke kantor: ${distanceMtr} meter.`;

    const newNotif: NotificationItem = {
      id: `notif-${Date.now()}`,
      userId: currentUser.id,
      title: notifTitle,
      message: notifMsg,
      type: status === 'terlambat' ? 'late_warning' : 'shift_reminder',
      timestamp: `${todayStr} ${clockInTimeStr}`,
      isRead: false,
      linkView: 'record-attendance',
    };

    setNotifications((prev) => {
      const next = [newNotif, ...prev];
      try {
        localStorage.setItem('sipres_custom_notifications', JSON.stringify(next));
      } catch {}
      broadcastRealtimeSync('sipres_custom_notifications');
      return next;
    });
    firebaseService.saveNotification(newNotif);
    showToast(notifTitle, notifMsg, status === 'terlambat' ? 'warning' : 'success');

    // Confetti celebratory effect
    confetti({
      particleCount: 80,
      spread: 70,
      origin: { y: 0.6 },
    });

    // 2. Persist to Firebase Cloud Firestore
    firebaseService.recordClockIn({
      userId: currentUser.id,
      userName: currentUser.name,
      userNik: currentUser.nik,
      userDepartment: currentUser.department,
      userAvatar: currentUser.avatar,
      latitude,
      longitude,
      distanceMeters: distanceMtr,
      isInRadius,
      selfieUrl,
      workMode,
      status,
      lateMinutes,
      notes,
      isVerified: newRecord.isVerified,
      verifiedBy: newRecord.verifiedBy,
    });

    return {
      success: true,
      distance: distanceMtr,
      isInRadius,
      status,
    };
  };

  // Clock Out Action
  const clockOut = ({
    latitude,
    longitude,
    selfieUrl,
    notes,
  }: {
    latitude: number;
    longitude: number;
    selfieUrl?: string;
    notes?: string;
  }) => {
    const now = new Date();
    const clockOutTimeStr = now.toLocaleTimeString('id-ID', { hour12: false });
    const currentHours = now.getHours();

    let overtimeMinutes = 0;
    if (currentHours >= 18) {
      overtimeMinutes = (currentHours - 17) * 60 + now.getMinutes();
    }

    setAttendances((prev) => {
      const next = prev.map((att) => {
        if (att.userId === currentUser.id && att.date === todayStr) {
          const finalOvertime = Math.max(overtimeMinutes, att.overtimeMinutes || 0);
          return {
            ...att,
            clockOut: clockOutTimeStr,
            clockOutSelfie: selfieUrl || att.clockInSelfie,
            clockOutLat: latitude,
            clockOutLng: longitude,
            overtimeMinutes: finalOvertime,
            employeeConfirmedOut: true,
            isOvertimeActive: false,
            overtimeEnd: att.isOvertimeActive ? clockOutTimeStr : att.overtimeEnd,
            status: finalOvertime > 60 && att.status !== 'terlambat' ? 'lembur' : att.status,
            notes: notes ? `${att.notes || ''} | Out: ${notes}` : att.notes,
          };
        }
        return att;
      });
      try {
        localStorage.setItem('sipres_custom_attendances', JSON.stringify(next));
      } catch {}
      broadcastRealtimeSync('sipres_custom_attendances');
      return next;
    });

    // Persist Clock Out to Firebase Cloud Firestore
    firebaseService.recordClockOut({
      userId: currentUser.id,
      latitude,
      longitude,
      selfieUrl,
      overtimeMinutes,
      employeeConfirmedOut: true,
      notes,
    });

    const notifMsg = `Clock Out sukses pada ${clockOutTimeStr} WIB.${
      overtimeMinutes > 0 ? ` Tercatat lembur ${overtimeMinutes} menit.` : ''
    }`;

    const newNotif: NotificationItem = {
      id: `notif-${Date.now()}`,
      userId: currentUser.id,
      title: 'Presensi Pulang Berhasil',
      message: notifMsg,
      type: 'clock_out_reminder',
      timestamp: `${todayStr} ${clockOutTimeStr}`,
      isRead: false,
    };

    setNotifications((prev) => {
      const next = [newNotif, ...prev];
      try {
        localStorage.setItem('sipres_custom_notifications', JSON.stringify(next));
      } catch {}
      broadcastRealtimeSync('sipres_custom_notifications');
      return next;
    });
    firebaseService.saveNotification(newNotif);
    showToast('Presensi Pulang Berhasil', notifMsg, 'success');

    return { success: true, overtimeMinutes };
  };

  // Confirm Employee Shift Completion / Clock-Out Button ("Selesai Bekerja & Pulang")
  const confirmEmployeeClockOut = (notes?: string) => {
    const existing = attendances.find(
      (a) => a.userId === currentUser.id && a.date === todayStr
    );
    if (!existing || !existing.clockIn) {
      showToast('Belum Presensi Masuk', 'Anda belum melakukan presensi masuk hari ini.', 'warning');
      return { success: false, overtimeMinutes: 0 };
    }

    const now = new Date();
    const clockOutTimeStr = now.toLocaleTimeString('id-ID', { hour12: false });
    let totalOvertime = existing.overtimeMinutes || 0;
    let overtimeEnd = existing.overtimeEnd;

    if (existing.isOvertimeActive && existing.overtimeStart) {
      const startMin = parseTimeToMinutes(existing.overtimeStart);
      const nowMin = now.getHours() * 60 + now.getMinutes();
      if (startMin !== null) {
        let diff = nowMin - startMin;
        if (diff < 0) diff += 1440;
        totalOvertime += Math.max(1, diff);
      }
      overtimeEnd = clockOutTimeStr;
    }

    const nextStatus: AttendanceRecord['status'] =
      existing.status === 'terlambat'
        ? 'terlambat'
        : totalOvertime > 0
        ? 'lembur'
        : existing.status;

    setAttendances((prev) => {
      const next = prev.map((att) =>
        att.id === existing.id
          ? {
              ...att,
              clockOut: clockOutTimeStr,
              employeeConfirmedOut: true,
              isOvertimeActive: false,
              overtimeEnd,
              overtimeMinutes: totalOvertime,
              status: nextStatus,
              notes: notes ? `${att.notes || ''} | ${notes}` : att.notes,
            }
          : att
      );
      try {
        localStorage.setItem('sipres_custom_attendances', JSON.stringify(next));
      } catch {}
      broadcastRealtimeSync('sipres_custom_attendances');
      return next;
    });

    firebaseService.recordClockOut({
      userId: currentUser.id,
      latitude: existing.clockInLat ?? -6.22384,
      longitude: existing.clockInLng ?? 106.83011,
      overtimeMinutes: totalOvertime,
      employeeConfirmedOut: true,
      isOvertimeActive: false,
      overtimeEnd,
      status: nextStatus,
      notes: notes || 'Konfirmasi Selesai Bekerja & Pulang',
    });

    showToast(
      'Konfirmasi Pulang Tercatat',
      `Kepulangan Anda tercatat pukul ${clockOutTimeStr} WIB${
        totalOvertime > 0 ? ` (Lembur ${totalOvertime} menit)` : ''
      }.`,
      'success'
    );

    return { success: true, overtimeMinutes: totalOvertime };
  };

  // Start / Stop Overtime ("Mulai Lembur" / "Selesai Lembur")
  const toggleOvertime = () => {
    const existing = attendances.find(
      (a) => a.userId === currentUser.id && a.date === todayStr
    );
    if (!existing || !existing.clockIn) {
      showToast('Belum Presensi Masuk', 'Silakan lakukan presensi masuk terlebih dahulu sebelum memulai lembur.', 'warning');
      return { success: false, isOvertimeActive: false, overtimeMinutes: 0 };
    }

    const now = new Date();
    const nowTimeStr = now.toLocaleTimeString('id-ID', { hour12: false });

    if (!existing.isOvertimeActive) {
      const nextStatus: AttendanceRecord['status'] =
        existing.status === 'terlambat' ? 'terlambat' : 'lembur';

      setAttendances((prev) => {
        const next = prev.map((att) =>
          att.id === existing.id
            ? {
                ...att,
                overtimeStart: nowTimeStr,
                overtimeEnd: undefined,
                isOvertimeActive: true,
                status: nextStatus,
              }
            : att
        );
        try {
          localStorage.setItem('sipres_custom_attendances', JSON.stringify(next));
        } catch {}
        broadcastRealtimeSync('sipres_custom_attendances');
        return next;
      });

      firebaseService.updateOvertimeRecord({
        userId: currentUser.id,
        overtimeStart: nowTimeStr,
        overtimeEnd: undefined,
        isOvertimeActive: true,
        overtimeMinutes: existing.overtimeMinutes || 0,
        status: nextStatus,
      });

      showToast(
        'Lembur Dimulai',
        `Sesi lembur Anda aktif sejak pukul ${nowTimeStr} WIB dan tampil di monitoring Admin & HRD.`,
        'info'
      );

      return {
        success: true,
        isOvertimeActive: true,
        overtimeMinutes: existing.overtimeMinutes || 0,
      };
    }

    // Finish overtime
    let addedMinutes = 1;
    if (existing.overtimeStart) {
      const startMin = parseTimeToMinutes(existing.overtimeStart);
      const nowMin = now.getHours() * 60 + now.getMinutes();
      if (startMin !== null) {
        let diff = nowMin - startMin;
        if (diff < 0) diff += 1440;
        addedMinutes = Math.max(1, diff);
      }
    }
    const totalOvertime = (existing.overtimeMinutes || 0) + addedMinutes;
    const nextStatus: AttendanceRecord['status'] =
      existing.status === 'terlambat' ? 'terlambat' : 'lembur';

    setAttendances((prev) => {
      const next = prev.map((att) =>
        att.id === existing.id
          ? {
              ...att,
              overtimeEnd: nowTimeStr,
              isOvertimeActive: false,
              overtimeMinutes: totalOvertime,
              status: nextStatus,
            }
          : att
      );
      try {
        localStorage.setItem('sipres_custom_attendances', JSON.stringify(next));
      } catch {}
      broadcastRealtimeSync('sipres_custom_attendances');
      return next;
    });

    firebaseService.updateOvertimeRecord({
      userId: currentUser.id,
      overtimeStart: existing.overtimeStart,
      overtimeEnd: nowTimeStr,
      isOvertimeActive: false,
      overtimeMinutes: totalOvertime,
      status: nextStatus,
    });

    showToast(
      'Lembur Selesai',
      `Durasi lembur tercatat ${totalOvertime} menit (selesai pukul ${nowTimeStr} WIB).`,
      'success'
    );

    return {
      success: true,
      isOvertimeActive: false,
      overtimeMinutes: totalOvertime,
    };
  };

  // Kiosk Terminal QR Attendance Record
  const recordKioskAttendance = (user: {
    id: string;
    name: string;
    nik?: string;
    department?: string;
    avatar?: string;
  }) => {
    const now = new Date();
    const timeStr = now.toLocaleTimeString('id-ID', { hour12: false });
    const currentHours = now.getHours();
    const currentMins = now.getMinutes();

    // Check existing record for today
    const existing = attendances.find((a) => a.userId === user.id && a.date === todayStr);

    if (existing && existing.clockIn && !existing.clockOut) {
      // Clock Out
      const overtimeMinutes = currentHours >= 17 ? (currentHours - 17) * 60 + currentMins : 0;
      const updated: AttendanceRecord = {
        ...existing,
        clockOut: timeStr,
        overtimeMinutes,
        employeeConfirmedOut: true,
        status: overtimeMinutes > 60 && existing.status !== 'terlambat' ? 'lembur' : existing.status,
      };

      setAttendances((prev) => {
        const next = prev.map((a) => (a.id === existing.id ? updated : a));
        try {
          localStorage.setItem('sipres_custom_attendances', JSON.stringify(next));
        } catch {}
        broadcastRealtimeSync('sipres_custom_attendances');
        return next;
      });

      firebaseService.recordClockOut({
        userId: user.id,
        latitude: -6.22384,
        longitude: 106.83011,
        overtimeMinutes,
        employeeConfirmedOut: true,
        notes: 'Absen Pulang via Kiosk Scanner Lobby',
      });

      showToast(
        'Absen Pulang Berhasil',
        `${user.name} berhasil melakukan Clock Out pada ${timeStr} WIB via Kiosk Scanner.`,
        'success'
      );

      return {
        success: true,
        action: 'clockOut' as const,
        message: `Clock Out Berhasil: ${user.name} (${timeStr} WIB)`,
        record: updated,
      };
    }

    if (existing && existing.clockIn && existing.clockOut) {
      showToast('Presensi Sudah Lengkap', `${user.name} sudah melakukan Clock In dan Clock Out hari ini.`, 'info');
      return {
        success: true,
        action: 'alreadyCompleted' as const,
        message: `Presensi hari ini sudah lengkap untuk ${user.name}.`,
        record: existing,
      };
    }

    // Determine status (tepat_waktu vs terlambat) based on the employee's assigned shift
    const matchedUser = users.find((u) => u.id === user.id);
    const assignedShift =
      shifts.find((s) => s.id === matchedUser?.shiftId) ||
      shifts[0] || {
        startTime: '08:00',
        gracePeriodMinutes: 15,
      };
    const [shiftHourStr, shiftMinStr] = (assignedShift.startTime || '08:00').split(':');
    const shiftStartMinutes =
      (parseInt(shiftHourStr, 10) || 8) * 60 + (parseInt(shiftMinStr, 10) || 0);
    const graceMinutes = Number(assignedShift.gracePeriodMinutes ?? 15);
    const deadlineMinutes = shiftStartMinutes + graceMinutes;
    const nowMinutes = currentHours * 60 + currentMins;

    let status: AttendanceRecord['status'] = 'tepat_waktu';
    let lateMinutes = 0;
    if (nowMinutes > deadlineMinutes) {
      status = 'terlambat';
      lateMinutes = nowMinutes - deadlineMinutes;
    }

    const docId = `att_${user.id}_${todayStr}`;
    const newRecord: AttendanceRecord = {
      id: docId,
      userId: user.id,
      userName: user.name,
      userNik: user.nik || 'EMP-2026',
      userDepartment: user.department || 'Operasional',
      userAvatar: user.avatar || '',
      date: todayStr,
      clockIn: timeStr,
      clockInLat: -6.22384,
      clockInLng: 106.83011,
      clockInDistanceMtr: 5,
      clockInIsInRadius: true,
      workMode: 'WFO',
      status,
      lateMinutes,
      overtimeMinutes: 0,
      notes: 'Presensi Masuk via Kiosk Scanner Lobby (QR Code)',
      isVerified: true,
      verifiedBy: 'Kiosk Terminal Lobby (QR Valid)',
    };

    setAttendances((prev) => {
      const next = [
        newRecord,
        ...prev.filter((a) => !(a.userId === user.id && a.date === todayStr)),
      ];
      try {
        localStorage.setItem('sipres_custom_attendances', JSON.stringify(next));
      } catch {}
      broadcastRealtimeSync('sipres_custom_attendances');
      return next;
    });

    firebaseService.recordClockIn({
      userId: user.id,
      userName: user.name,
      userNik: newRecord.userNik,
      userDepartment: newRecord.userDepartment,
      userAvatar: newRecord.userAvatar,
      latitude: -6.22384,
      longitude: 106.83011,
      distanceMeters: 5,
      isInRadius: true,
      workMode: 'WFO',
      status,
      lateMinutes,
      notes: newRecord.notes,
      isVerified: true,
      verifiedBy: 'Kiosk Terminal Lobby (QR Valid)',
    });

    showToast(
      'Absen Berhasil',
      `Selamat pagi, ${user.name}! Kehadiran Anda tercatat pada ${timeStr} WIB via Kiosk.`,
      status === 'terlambat' ? 'warning' : 'success'
    );

    return {
      success: true,
      action: 'clockIn' as const,
      message: `Clock In Berhasil: ${user.name} (${timeStr} WIB)`,
      record: newRecord,
    };
  };

  const resetTodayAttendance = (userId?: string) => {
    const targetId = userId || currentUser.id;
    const recordId = `att_${targetId}_${todayStr}`;
    setAttendances((prev) => {
      const next = prev.filter((a) => !(a.userId === targetId && a.date === todayStr));
      try {
        localStorage.setItem('sipres_custom_attendances', JSON.stringify(next));
      } catch {}
      broadcastRealtimeSync('sipres_custom_attendances');
      return next;
    });
    firebaseService.deleteAttendance(recordId);
    showToast('Reset Presensi', 'Data absensi hari ini telah di-reset.', 'info');
  };

  // Helper check whether a note means cancelling back to queue instead of flagging
  const isResetQueueNote = (note?: string) => {
    const lower = (note || '').toLowerCase();
    return (
      lower.includes('batal') ||
      lower.includes('cabut') ||
      lower.includes('antrean') ||
      lower.includes('menunggu')
    );
  };

  // HR Verify Attendance (One-Click Permanent Audit Lock)
  const verifyAttendance = (
    recordId: string,
    isVerified: boolean,
    note?: string,
    silentToast = false
  ) => {
    const targetAtt = attendances.find((att) => att.id === recordId);
    if (targetAtt && (targetAtt.isVerified === true || isAttendanceRecordFlagged(targetAtt))) {
      if (!silentToast) {
        showToast(
          'Keputusan Audit Terkunci',
          'Status verifikasi untuk data ini sudah final dan tidak dapat diubah lagi.',
          'info'
        );
      }
      return;
    }

    const isCancelToQueue = !isVerified && isResetQueueNote(note);
    const defaultNote = isVerified
      ? 'Absensi Diterima & Sah'
      : isCancelToQueue
      ? 'Menunggu pemeriksaan ulang Admin/HRD'
      : 'Ditolak: Lokasi atau jam absen perlu dicek ulang';
    const finalNote = note || defaultNote;
    const verifiedByStr = isCancelToQueue
      ? undefined
      : `${currentUser.name} (${finalNote})`;

    let didUpdate = false;
    setAttendances((prev) => {
      const next = prev.map((att) => {
        if (att.id === recordId) {
          if (isAttendanceRecordLocked(att)) {
            return att;
          }
          didUpdate = true;
          return {
            ...att,
            isVerified,
            verifiedBy: verifiedByStr,
          };
        }
        return att;
      });
      if (didUpdate) {
        try {
          localStorage.setItem('sipres_custom_attendances', JSON.stringify(next));
        } catch {}
        broadcastRealtimeSync('sipres_custom_attendances');
      }
      return didUpdate ? next : prev;
    });

    if (!didUpdate && !targetAtt) {
      return;
    }
    if (targetAtt && isAttendanceRecordLocked(targetAtt)) {
      return;
    }

    // Notify employee when flagged/rejected; clear flag warning notifications when accepted
    if (targetAtt) {
      const nowTs = new Date().toISOString().replace('T', ' ').substring(0, 19);
      if (!isVerified && !isCancelToQueue) {
        const empNotif: NotificationItem = {
          id: `notif-flag-${recordId}-${Date.now()}`,
          userId: targetAtt.userId,
          title: '⚠️ Peringatan Absensi: Ditolak / Dicek Ulang',
          message: `${currentUser.name} menandai absensi Anda tanggal ${targetAtt.date} (${targetAtt.clockIn || '--:--'} WIB) perlu konfirmasi ulang. Silakan hubungi Admin/HRD.`,
          type: 'late_warning',
          timestamp: nowTs,
          isRead: false,
          linkView: 'employee-portal',
        };
        setNotifications((prev) => {
          const next = [empNotif, ...prev];
          try {
            localStorage.setItem('sipres_custom_notifications', JSON.stringify(next));
          } catch {}
          broadcastRealtimeSync('sipres_custom_notifications');
          return next;
        });
        firebaseService.saveNotification(empNotif);
      } else {
        setNotifications((prev) => {
          const next = prev.map((n) =>
            n.id.startsWith(`notif-flag-${recordId}-`) ? { ...n, isRead: true } : n
          );
          try {
            localStorage.setItem('sipres_custom_notifications', JSON.stringify(next));
          } catch {}
          broadcastRealtimeSync('sipres_custom_notifications');
          return next;
        });
      }
    }

    // Sync to Firestore
    firebaseService.updateAttendanceVerification(
      recordId,
      isVerified,
      verifiedByStr || 'Menunggu Pemeriksaan',
      finalNote
    );

    if (!silentToast) {
      showToast(
        isVerified
          ? 'Absensi Diterima & Terkunci'
          : 'Absensi Ditolak & Terkunci',
        isVerified
          ? 'Catatan absensi sudah disahkan dan dikunci permanen.'
          : 'Status penolakan terkunci dan diteruskan ke akun karyawan yang bersangkutan.',
        isVerified ? 'success' : 'warning'
      );
    }
  };

  const verifyMultipleAttendances = (
    recordIds: string[],
    isVerified: boolean,
    note?: string
  ) => {
    if (recordIds.length === 0) return;
    const isCancelToQueue = !isVerified && isResetQueueNote(note);
    const defaultNote = isVerified
      ? 'Absensi Diterima Massal & Sah'
      : 'Ditolak: Lokasi atau jam absen perlu dicek ulang';
    const finalNote = note || defaultNote;
    const verifiedByStr = `${currentUser.name} (${finalNote})`;
    const unlockedIds = recordIds.filter((id) => {
      const att = attendances.find((a) => a.id === id);
      return att && !isAttendanceRecordLocked(att);
    });
    if (unlockedIds.length === 0) {
      showToast(
        'Semua Item Sudah Terkunci',
        'Data presensi yang dipilih sudah memiliki keputusan final dan tidak dapat diubah lagi.',
        'info'
      );
      return;
    }

    const idSet = new Set(unlockedIds);
    const targetRecords = attendances.filter((att) => idSet.has(att.id));

    setAttendances((prev) => {
      const next = prev.map((att) => {
        if (idSet.has(att.id) && !isAttendanceRecordLocked(att)) {
          return {
            ...att,
            isVerified,
            verifiedBy: verifiedByStr,
          };
        }
        return att;
      });
      try {
        localStorage.setItem('sipres_custom_attendances', JSON.stringify(next));
      } catch {}
      broadcastRealtimeSync('sipres_custom_attendances');
      return next;
    });

    const nowTs = new Date().toISOString().replace('T', ' ').substring(0, 19);
    if (!isVerified && !isCancelToQueue && targetRecords.length > 0) {
      const newNotifs: NotificationItem[] = targetRecords.map((att, idx) => ({
        id: `notif-flag-${att.id}-${Date.now()}-${idx}`,
        userId: att.userId,
        title: '⚠️ Peringatan Absensi: Ditolak / Dicek Ulang',
        message: `${currentUser.name} menandai absensi Anda tanggal ${att.date} (${att.clockIn || '--:--'} WIB) perlu konfirmasi ulang. Silakan hubungi Admin/HRD.`,
        type: 'late_warning',
        timestamp: nowTs,
        isRead: false,
        linkView: 'employee-portal',
      }));
      setNotifications((prev) => {
        const next = [...newNotifs, ...prev];
        try {
          localStorage.setItem('sipres_custom_notifications', JSON.stringify(next));
        } catch {}
        broadcastRealtimeSync('sipres_custom_notifications');
        return next;
      });
      newNotifs.forEach((n) => firebaseService.saveNotification(n));
    } else if (isVerified) {
      setNotifications((prev) => {
        const next = prev.map((n) => {
          const matchesCleared = unlockedIds.some((id) => n.id.startsWith(`notif-flag-${id}-`));
          return matchesCleared ? { ...n, isRead: true } : n;
        });
        try {
          localStorage.setItem('sipres_custom_notifications', JSON.stringify(next));
        } catch {}
        broadcastRealtimeSync('sipres_custom_notifications');
        return next;
      });
    }

    unlockedIds.forEach((id) => {
      firebaseService.updateAttendanceVerification(id, isVerified, verifiedByStr, finalNote);
    });

    showToast(
      isVerified ? 'Verifikasi Massal Berhasil' : 'Penolakan Massal Berhasil',
      isVerified
        ? `${unlockedIds.length} catatan absensi telah disahkan dan dikunci.`
        : `${unlockedIds.length} catatan absensi ditolak secara permanen dan diteruskan ke akun karyawan.`,
      isVerified ? 'success' : 'warning'
    );
  };

  // Submit Leave / Medical Permit / Official Letter
  const submitLeaveRequest = (
    req: Partial<LeaveRequest> & { type: LeaveType; startDate: string; endDate: string; totalDays: number; reason: string }
  ) => {
    const targetUser = (req.userId ? users.find((u) => u.id === req.userId) : null) || currentUser;
    const kind: 'izin' | 'sakit' | 'cuti' = req.categoryKind || (req.type === 'sakit' ? 'sakit' : req.type === 'cuti_tahunan' || req.type === 'cuti_khusus' ? 'cuti' : 'izin');
    const letterCode = kind === 'sakit' ? 'SAKIT' : kind === 'cuti' ? 'CUTI' : 'IZIN';
    const seq = Math.floor(100 + Math.random() * 900);
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const letterNo = req.letterNumber || `SIPRES/HRD/${letterCode}/${year}/${month}/${seq}`;

    const newReq: LeaveRequest = {
      id: req.id || `req-${Date.now()}`,
      letterNumber: letterNo,
      categoryKind: kind,
      userId: targetUser.id,
      userName: targetUser.name,
      userNik: targetUser.nik || targetUser.id,
      userDepartment: targetUser.department,
      userPosition: targetUser.position || 'Staf Karyawan',
      userPhone: targetUser.phone || '0812-3456-7890',
      userAvatar: targetUser.avatar,
      type: req.type,
      startDate: req.startDate,
      endDate: req.endDate,
      totalDays: req.totalDays,
      reason: req.reason,
      emergencyContact: req.emergencyContact || 'Keluarga Inti - 0812-9988-7766',
      employeeSignature: req.employeeSignature || `${targetUser.name} (Digital-Signed)`,
      signedAt: req.signedAt || new Date().toISOString().replace('T', ' ').substring(0, 19),
      doctorClinicName: req.doctorClinicName,
      doctorLetterNo: req.doctorLetterNo,
      documentUrl: req.documentUrl,
      documentName: req.documentName || `Surat_${letterCode}_${targetUser.name.split(' ')[0]}.pdf`,
      documentSize: req.documentSize || '850 KB',
      status: 'pending',
      createdAt: new Date().toISOString().replace('T', ' ').substring(0, 19),
    };

    setLeaveRequests((prev) => {
      const next = [newReq, ...prev];
      try {
        localStorage.setItem('sipres_custom_leaves', JSON.stringify(next));
      } catch {}
      broadcastRealtimeSync('sipres_custom_leaves');
      return next;
    });

    // Persist to Firebase
    firebaseService.saveLeaveRequest(newReq);

    // Add notification for HR
    const newNotif: NotificationItem = {
      id: `notif-${Date.now()}`,
      title: `📋 Surat Pengajuan ${kind.toUpperCase()} Baru`,
      message: `${targetUser.name} mengajukan Surat ${kind.toUpperCase()} (${newReq.letterNumber}) selama ${req.totalDays} hari. Menunggu persetujuan HRD.`,
      type: 'leave_update',
      timestamp: new Date().toISOString().replace('T', ' ').substring(0, 19),
      isRead: false,
      linkView: 'leaves',
    };
    setNotifications((prev) => {
      const next = [newNotif, ...prev];
      try {
        localStorage.setItem('sipres_custom_notifications', JSON.stringify(next));
      } catch {}
      broadcastRealtimeSync('sipres_custom_notifications');
      return next;
    });
    firebaseService.saveNotification(newNotif);

    showToast('Surat Pengajuan Diterbitkan', `Surat ${kind.toUpperCase()} (${letterNo}) berhasil disimpan & langsung diteruskan ke Dashboard HRD.`, 'success');
  };

  // HR Review Leave Request (HRD Only)
  const reviewLeaveRequest = (id: string, status: 'approved' | 'rejected', notes?: string) => {
    if (!isHRD && currentUser.role !== 'manager') {
      showToast(
        'Akses Khusus HRD',
        'Persetujuan atau penolakan pengajuan cuti/izin hanya dapat dilakukan melalui Dashboard HRD.',
        'warning'
      );
      return;
    }

    let updatedTarget: LeaveRequest | undefined;
    setLeaveRequests((prev) => {
      const next = prev.map((req) => {
        if (req.id === id) {
          const updated: LeaveRequest = {
            ...req,
            status,
            reviewerId: currentUser.id,
            reviewerName: currentUser.name,
            reviewerNotes: notes || (status === 'approved' ? 'Disetujui HRD' : 'Ditolak HRD'),
            hrSignature: status === 'approved' ? `${currentUser.name} (HR Operations Lead)` : undefined,
            reviewedAt: new Date().toISOString().replace('T', ' ').substring(0, 19),
          };
          updatedTarget = updated;
          return updated;
        }
        return req;
      });
      try {
        localStorage.setItem('sipres_custom_leaves', JSON.stringify(next));
      } catch {}
      broadcastRealtimeSync('sipres_custom_leaves');
      return next;
    });

    const existingReq = leaveRequests.find((r) => r.id === id);
    const targetPayload = updatedTarget || (existingReq ? { ...existingReq, status } : undefined);

    // Persist status update to Firebase
    firebaseService.updateLeaveStatus(
      id,
      status,
      {
        id: currentUser.id,
        name: currentUser.name,
        notes,
      },
      targetPayload
    );

    const targetReq = leaveRequests.find((r) => r.id === id);
    if (targetReq && status === 'approved' && targetReq.type === 'cuti_tahunan') {
      const targetEmp = users.find((u) => u.id === targetReq.userId);
      const nextRemaining = targetEmp
        ? Math.max(0, targetEmp.remainingLeave - targetReq.totalDays)
        : undefined;
      setUsers((prev) => {
        const next = prev.map((u) => {
          if (u.id === targetReq.userId) {
            return {
              ...u,
              remainingLeave: Math.max(0, u.remainingLeave - targetReq.totalDays),
            };
          }
          return u;
        });
        try {
          localStorage.setItem('sipres_custom_users', JSON.stringify(next));
        } catch {}
        broadcastRealtimeSync('sipres_custom_users');
        return next;
      });
      if (nextRemaining !== undefined) {
        firebaseService.updateEmployee(targetReq.userId, { remainingLeave: nextRemaining });
      }
    }

    const title = status === 'approved' ? '✅ Pengajuan Disetujui HRD' : '❌ Pengajuan Ditolak HRD';
    const msg = `Permohonan cuti/izin #${id} telah ${status === 'approved' ? 'disetujui' : 'ditolak'} oleh HRD.`;
    showToast(title, msg, status === 'approved' ? 'success' : 'warning');
  };

  // Delete Leave Request / Medical Permit
  const deleteLeaveRequest = (id: string) => {
    setLeaveRequests((prev) => {
      const next = prev.filter((r) => r.id !== id);
      try {
        localStorage.setItem('sipres_custom_leaves', JSON.stringify(next));
      } catch {}
      broadcastRealtimeSync('sipres_custom_leaves');
      return next;
    });
    if (isFirebaseConfigured) {
      firebaseService.deleteLeaveRequest(id);
    }
    showToast('Surat Pengajuan Dihapus', 'Surat izin/cuti/sakit berhasil dihapus dari sistem.', 'info');
  };

  // Submit or Update Remote Work (WFH / WFA) Permission Request (Strictly 1 request per employee per day)
  const submitRemoteWorkRequest = (params: {
    workMode: RemoteWorkMode;
    workLocation?: string;
    userName: string;
    userDepartment: string;
    requestedTime: string;
    reason: string;
    proofPhoto: string;
  }): RemoteWorkRequest => {
    const nowTs = new Date().toISOString().replace('T', ' ').substring(0, 19);
    const existingToday = remoteWorkRequests.find(
      (r) => r.userId === currentUser.id && r.date === todayStr
    );

    const safeUserIdSlug = (currentUser.id || 'emp').replace(/[^a-zA-Z0-9_-]/g, '');
    const targetId = existingToday?.id || `rwr-${safeUserIdSlug}-${todayStr}`;
    const cleanLocation = (params.workLocation || '').trim();

    const savedReq: RemoteWorkRequest = {
      id: targetId,
      userId: currentUser.id,
      userName: params.userName.trim() || currentUser.name,
      userNik: currentUser.nik || currentUser.id,
      userDepartment: params.userDepartment.trim() || currentUser.department,
      userAvatar: currentUser.avatar || '',
      workMode: params.workMode,
      workLocation: cleanLocation || undefined,
      date: todayStr,
      requestedTime: params.requestedTime,
      reason: params.reason.trim(),
      proofPhoto: params.proofPhoto,
      status: 'pending',
      createdAt: existingToday?.createdAt || nowTs,
      updatedAt: existingToday ? nowTs : undefined,
      reviewedBy: undefined,
      reviewerNotes: undefined,
      reviewedAt: undefined,
    };

    setRemoteWorkRequests((prev) => {
      const others = prev.filter(
        (r) => !(r.userId === currentUser.id && r.date === todayStr) && r.id !== targetId
      );
      const next = [savedReq, ...others];
      try {
        localStorage.setItem('sipres_remote_work_requests', JSON.stringify(next));
      } catch {}
      broadcastRealtimeSync('sipres_remote_work_requests');
      return next;
    });

    firebaseService.saveRemoteWorkRequest(savedReq);

    const hrNotif: NotificationItem = {
      id: `notif-rwr-${Date.now()}`,
      title: existingToday
        ? `Perubahan Lokasi/Izin ${params.workMode}`
        : `Permohonan Izin ${params.workMode} Baru`,
      message: existingToday
        ? `${savedReq.userName} (${savedReq.userDepartment}) memperbarui tempat/detail izin ${params.workMode}${
            cleanLocation ? ` ke "${cleanLocation}"` : ''
          } pukul ${params.requestedTime} WIB.`
        : `${savedReq.userName} (${savedReq.userDepartment}) mengajukan izin ${params.workMode}${
            cleanLocation ? ` di "${cleanLocation}"` : ''
          } pukul ${params.requestedTime} WIB dengan foto bukti.`,
      type: 'leave_update',
      timestamp: nowTs,
      isRead: false,
      linkView: 'hr-verification',
    };
    setNotifications((prev) => {
      const next = [hrNotif, ...prev];
      try {
        localStorage.setItem('sipres_custom_notifications', JSON.stringify(next));
      } catch {}
      broadcastRealtimeSync('sipres_custom_notifications');
      return next;
    });
    firebaseService.saveNotification(hrNotif);

    showToast(
      existingToday
        ? `Lokasi / Detail Izin ${params.workMode} Diperbarui`
        : `Permohonan ${params.workMode} Terkirim`,
      existingToday
        ? 'Pengajuan izin hari ini diperbarui (maks. 1 izin/hari) dan menunggu persetujuan Admin.'
        : 'Pengajuan dan foto bukti Anda sedang menunggu persetujuan Admin.',
      'success'
    );

    return savedReq;
  };

  // Admin Review Remote Work (WFH / WFA) Request (One-Click Permanent Lock)
  const reviewRemoteWorkRequest = (
    id: string,
    status: Exclude<RemoteWorkStatus, 'pending'>,
    notes?: string
  ) => {
    const targetReq = remoteWorkRequests.find((r) => r.id === id);
    if (targetReq && targetReq.status !== 'pending') {
      showToast(
        'Keputusan Audit Terkunci',
        `Permohonan ${targetReq.workMode} atas nama ${targetReq.userName} sudah diputuskan (${
          targetReq.status === 'approved' ? 'Diterima' : 'Ditolak'
        }) dan tidak dapat diubah lagi.`,
        'info'
      );
      return;
    }

    const nowTs = new Date().toISOString().replace('T', ' ').substring(0, 19);
    const finalNotes =
      notes?.trim() ||
      (status === 'approved'
        ? 'Izin WFH/WFA disetujui oleh Admin.'
        : 'Izin WFH/WFA ditolak oleh Admin.');

    let didUpdate = false;
    setRemoteWorkRequests((prev) => {
      const next = prev.map((r) => {
        if (r.id === id) {
          if (r.status !== 'pending') {
            return r;
          }
          didUpdate = true;
          return {
            ...r,
            status,
            reviewedBy: currentUser.name,
            reviewerNotes: finalNotes,
            reviewedAt: nowTs,
          };
        }
        return r;
      });
      if (didUpdate) {
        try {
          localStorage.setItem('sipres_remote_work_requests', JSON.stringify(next));
        } catch {}
        broadcastRealtimeSync('sipres_remote_work_requests');
      }
      return didUpdate ? next : prev;
    });

    if (!didUpdate && targetReq) {
      return;
    }

    firebaseService.updateRemoteWorkStatus(id, status, currentUser.name, finalNotes, targetReq);

    if (targetReq) {
      const empNotif: NotificationItem = {
        id: `notif-rwr-rev-${id}-${Date.now()}`,
        userId: targetReq.userId,
        title:
          status === 'approved'
            ? `Izin ${targetReq.workMode} Disetujui Admin`
            : `Izin ${targetReq.workMode} Ditolak Admin`,
        message:
          status === 'approved'
            ? `Permohonan ${targetReq.workMode} Anda disetujui oleh ${currentUser.name}. Anda sekarang diperbolehkan melakukan absen ${targetReq.workMode}.`
            : `Permohonan ${targetReq.workMode} Anda ditolak oleh ${currentUser.name}. Alasan: ${finalNotes}`,
        type: 'leave_update',
        timestamp: nowTs,
        isRead: false,
        linkView: 'employee-portal',
      };
      setNotifications((prev) => {
        const next = [empNotif, ...prev];
        try {
          localStorage.setItem('sipres_custom_notifications', JSON.stringify(next));
        } catch {}
        broadcastRealtimeSync('sipres_custom_notifications');
        return next;
      });
      firebaseService.saveNotification(empNotif);
    }

    showToast(
      status === 'approved' ? 'Izin WFH/WFA Disetujui' : 'Izin WFH/WFA Ditolak',
      targetReq
        ? `Permohonan ${targetReq.workMode} atas nama ${targetReq.userName} telah ${
            status === 'approved' ? 'disetujui' : 'ditolak'
          } dan dikunci.`
        : 'Status permohonan telah diperbarui dan dikunci.',
      status === 'approved' ? 'success' : 'warning'
    );
  };

  // Create Helpdesk Ticket
  const createHelpdeskTicket = (
    category: HelpdeskTicket['category'],
    subject: string,
    initialMessage: string,
    priority: HelpdeskTicket['priority']
  ) => {
    const ticketNum = `TKT-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
    const ticketId = `tkt-${Date.now()}`;
    const newTicket: HelpdeskTicket = {
      id: ticketId,
      ticketNumber: ticketNum,
      userId: currentUser.id,
      userName: currentUser.name,
      userDepartment: currentUser.department || 'Operasional',
      userAvatar: currentUser.avatar || '',
      category,
      subject,
      priority,
      status: 'open',
      createdAt: new Date().toISOString().replace('T', ' ').substring(0, 19),
      updatedAt: new Date().toISOString().replace('T', ' ').substring(0, 19),
      messages: [
        {
          id: `msg-${Date.now()}`,
          ticketId,
          senderId: currentUser.id,
          senderName: currentUser.name,
          senderRole: currentUser.role,
          senderAvatar: currentUser.avatar || '',
          message: initialMessage,
          timestamp: new Date().toISOString().replace('T', ' ').substring(0, 19),
        },
      ],
    };

    setHelpdeskTickets((prev) => {
      const next = [newTicket, ...prev];
      try {
        localStorage.setItem('sipres_helpdesk_tickets', JSON.stringify(next));
      } catch {}
      broadcastRealtimeSync('sipres_helpdesk_tickets');
      return next;
    });

    // Persist ticket to Firebase Firestore
    firebaseService.saveHelpdeskTicket(newTicket);

    showToast('Tiket Bantuan Terbuka', `Tiket ${ticketNum} telah dikirimkan ke HRD.`, 'success');
  };

  // Reply in Helpdesk Ticket
  const replyHelpdeskTicket = (ticketId: string, message: string) => {
    const newMsg: HelpdeskMessage = {
      id: `msg-${Date.now()}`,
      ticketId,
      senderId: currentUser.id,
      senderName: currentUser.name,
      senderRole: currentUser.role,
      senderAvatar: currentUser.avatar,
      message,
      timestamp: new Date().toISOString().replace('T', ' ').substring(0, 19),
    };

    setHelpdeskTickets((prev) => {
      const next = prev.map((tkt) => {
        if (tkt.id === ticketId) {
          return {
            ...tkt,
            status: currentUser.role === 'manager' ? 'in_progress' : tkt.status,
            updatedAt: new Date().toISOString().replace('T', ' ').substring(0, 19),
            messages: [...tkt.messages, newMsg],
          };
        }
        return tkt;
      });
      try {
        localStorage.setItem('sipres_helpdesk_tickets', JSON.stringify(next));
      } catch {}
      broadcastRealtimeSync('sipres_helpdesk_tickets');
      return next;
    });

    // Persist reply message to Firebase Firestore
    firebaseService.sendHelpdeskMessage(ticketId, newMsg);

    showToast('Pesan Terkirim', 'Balasan Anda berhasil dikirimkan secara real-time.', 'info');
  };

  const updateTicketStatus = (ticketId: string, status: HelpdeskTicket['status']) => {
    setHelpdeskTickets((prev) => {
      const next = prev.map((tkt) => (tkt.id === ticketId ? { ...tkt, status } : tkt));
      try {
        localStorage.setItem('sipres_helpdesk_tickets', JSON.stringify(next));
      } catch {}
      broadcastRealtimeSync('sipres_helpdesk_tickets');
      return next;
    });
    firebaseService.updateTicketStatus(ticketId, status);
    showToast('Status Tiket Diperbarui', `Status tiket diubah menjadi ${status.toUpperCase()}.`, 'info');
  };

  // Notification controls
  const markNotificationAsRead = (id: string) => {
    setNotifications((prev) => {
      const next = prev.map((n) => (n.id === id ? { ...n, isRead: true } : n));
      try {
        localStorage.setItem('sipres_custom_notifications', JSON.stringify(next));
      } catch {}
      broadcastRealtimeSync('sipres_custom_notifications');
      return next;
    });
    firebaseService.markNotificationRead(id);
  };

  const markAllNotificationsAsRead = () => {
    const unreadIds = notifications.filter((n) => !n.isRead).map((n) => n.id);
    setNotifications((prev) => {
      const next = prev.map((n) => ({ ...n, isRead: true }));
      try {
        localStorage.setItem('sipres_custom_notifications', JSON.stringify(next));
      } catch {}
      broadcastRealtimeSync('sipres_custom_notifications');
      return next;
    });
    firebaseService.markAllNotificationsRead(unreadIds);
    showToast('Notifikasi', 'Semua notifikasi ditandai telah dibaca.', 'info');
  };

  const triggerSampleNotification = (type: NotificationItem['type']) => {
    let title = '⏰ Pengingat Absensi';
    let message = 'Segera lakukan absensi masuk!';
    if (type === 'shift_reminder') {
      title = '⏰ Pengingat: Jam Masuk Shift Pagi (08:00 WIB)';
      message = 'Waktu tersisa 25 menit menuju jam mulai kerja. Jangan lupa aktifkan sensor GPS presensi.';
    } else if (type === 'late_warning') {
      title = '⚠️ Peringatan: Jam Masuk Melewati Batas Toleransi';
      message = 'Pukul 08:20 WIB. Anda tercatat terlambat 5 menit untuk shift reguler.';
    } else if (type === 'clock_out_reminder') {
      title = '👋 Pengingat: Waktu Jam Pulang Kerja (17:00 WIB)';
      message = 'Shift reguler Anda telah berakhir. Silakan lakukan Clock-Out sebelum meninggalkan kantor.';
    } else if (type === 'leave_update') {
      title = '📄 Pembaruan Status Surat Sakit';
      message = 'Surat keterangan dokter Anda telah diverifikasi oleh tim HRD.';
    }

    const item: NotificationItem = {
      id: `notif-${Date.now()}`,
      userId: currentUser.id,
      title,
      message,
      type,
      timestamp: new Date().toISOString().replace('T', ' ').substring(0, 19),
      isRead: false,
    };
    setNotifications((prev) => {
      const next = [item, ...prev];
      try {
        localStorage.setItem('sipres_custom_notifications', JSON.stringify(next));
      } catch {}
      broadcastRealtimeSync('sipres_custom_notifications');
      return next;
    });
    firebaseService.saveNotification(item);
    showToast(title, message, type === 'late_warning' ? 'warning' : 'info');
  };

  // Office management
  const addOffice = (office: Omit<OfficeLocation, 'id'>) => {
    const newOffice: OfficeLocation = {
      ...office,
      id: `ofc-${Date.now()}`,
    };
    setOffices((prev) => {
      const next = [...prev, newOffice];
      try {
        localStorage.setItem('sipres_custom_offices', JSON.stringify(next));
      } catch {}
      broadcastRealtimeSync('sipres_custom_offices');
      return next;
    });
    firebaseService.saveOffice(newOffice);
    showToast('Kantor Ditambahkan', `Cabang ${office.name} berhasil disimpan.`, 'success');
  };

  const updateOffice = (id: string, updated: Partial<OfficeLocation>) => {
    setOffices((prev) => {
      const next = prev.map((o) => (o.id === id ? { ...o, ...updated } : o));
      try {
        localStorage.setItem('sipres_custom_offices', JSON.stringify(next));
      } catch {}
      broadcastRealtimeSync('sipres_custom_offices');
      return next;
    });
    firebaseService.updateOffice(id, updated);
    showToast('Pengaturan Geofence Diperbarui', 'Radius koordinat kantor berhasil diperbarui.', 'success');
  };

  const deleteOffice = (id: string) => {
    setOffices((prev) => {
      const next = prev.filter((o) => o.id !== id);
      try {
        localStorage.setItem('sipres_custom_offices', JSON.stringify(next));
      } catch {}
      broadcastRealtimeSync('sipres_custom_offices');
      return next;
    });
    firebaseService.deleteOffice(id);
    showToast('Cabang Dihapus', 'Lokasi kantor cabang berhasil dihapus.', 'info');
  };

  // Shift management
  const addShift = (shift: Omit<Shift, 'id'>) => {
    const newShift: Shift = {
      ...shift,
      id: `shift-${Date.now()}`,
    };
    setShifts((prev) => {
      const next = [...prev, newShift];
      try {
        localStorage.setItem('sipres_custom_shifts', JSON.stringify(next));
      } catch {}
      broadcastRealtimeSync('sipres_custom_shifts');
      return next;
    });
    firebaseService.saveShift(newShift);
    showToast('Shift Kerja Ditambahkan', `Shift ${shift.name} berhasil disimpan.`, 'success');
  };

  const updateShift = (id: string, updated: Partial<Shift>) => {
    setShifts((prev) => {
      const next = prev.map((s) => (s.id === id ? { ...s, ...updated } : s));
      try {
        localStorage.setItem('sipres_custom_shifts', JSON.stringify(next));
      } catch {}
      broadcastRealtimeSync('sipres_custom_shifts');
      return next;
    });
    firebaseService.updateShift(id, updated);
    showToast('Pengaturan Shift Diperbarui', 'Jam operasional & toleransi shift berhasil disimpan.', 'success');
  };

  const deleteShift = (id: string) => {
    setShifts((prev) => {
      const next = prev.filter((s) => s.id !== id);
      try {
        localStorage.setItem('sipres_custom_shifts', JSON.stringify(next));
      } catch {}
      broadcastRealtimeSync('sipres_custom_shifts');
      return next;
    });
    firebaseService.deleteShift(id);
    showToast('Shift Dihapus', 'Konfigurasi shift kerja berhasil dihapus.', 'info');
  };

  // Barcode / QR Cycle Management (Auto-rotate daily at configurable time, default 05:30 WIB)
  const regenerateAllBarcodes = () => {
    const now = new Date();
    const dStr = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}`;
    const timeCode = `${String(now.getHours()).padStart(2, '0')}${String(now.getMinutes()).padStart(2, '0')}${String(now.getSeconds()).padStart(2, '0')}`;
    const newToken = `CYC-${dStr}-${timeCode}`;
    const updatedTimeStr = `Manual Hari Ini, ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')} WIB (Otomatis jam ${barcodeResetTime} WIB)`;

    setBarcodeCycleToken(newToken);
    setBarcodeCycleUpdatedAt(updatedTimeStr);

    try {
      localStorage.setItem('sipres_barcode_cycle_token', newToken);
      localStorage.setItem('sipres_barcode_cycle_updated_at', updatedTimeStr);
    } catch {}
    broadcastRealtimeSync('sipres_barcode_cycle_token');
    broadcastRealtimeSync('sipres_barcode_cycle_updated_at');

    firebaseService.saveBarcodeCycle({
      token: newToken,
      updatedAt: updatedTimeStr,
      resetTime: barcodeResetTime,
    });

    window.dispatchEvent(
      new CustomEvent('sipres_barcode_cycle_updated', {
        detail: { token: newToken, updatedAt: updatedTimeStr, resetTime: barcodeResetTime },
      })
    );

    showToast(
      'Barcode Karyawan Diperbarui',
      `Siklus barcode semua karyawan berhasil diperbarui (${newToken}). Barcode lama & kemarin otomatis tidak berlaku!`,
      'success'
    );

    return {
      success: true,
      token: newToken,
      message: 'Barcode semua karyawan berhasil diperbarui.',
    };
  };

  const updateBarcodeResetTime = (newTime: string) => {
    const cleanTime = normalizeResetTime(newTime);
    setBarcodeResetTime(cleanTime);

    const resolved = resolveEffectiveBarcodeCycle({
      now: new Date(),
      storedToken: barcodeCycleToken,
      storedUpdatedAt: barcodeCycleUpdatedAt,
      resetTime: cleanTime,
    });

    setBarcodeCycleToken(resolved.token);
    setBarcodeCycleUpdatedAt(resolved.updatedAt);

    try {
      localStorage.setItem('sipres_barcode_reset_time', cleanTime);
      localStorage.setItem('sipres_barcode_cycle_token', resolved.token);
      localStorage.setItem('sipres_barcode_cycle_updated_at', resolved.updatedAt);
    } catch {}
    broadcastRealtimeSync('sipres_barcode_reset_time');
    broadcastRealtimeSync('sipres_barcode_cycle_token');
    broadcastRealtimeSync('sipres_barcode_cycle_updated_at');

    firebaseService.saveBarcodeCycle({
      token: resolved.token,
      updatedAt: resolved.updatedAt,
      resetTime: cleanTime,
    });

    showToast(
      'Jadwal Perubahan Barcode Disimpan',
      `Barcode semua karyawan akan otomatis berganti setiap hari pukul ${cleanTime} WIB.`,
      'success'
    );

    return {
      success: true,
      resetTime: cleanTime,
      message: `Jadwal perubahan barcode diatur ke ${cleanTime} WIB.`,
    };
  };

  // Attendance Record Deletion
  const deleteAttendance = (recordId: string) => {
    setAttendances((prev) => {
      const next = prev.filter((a) => a.id !== recordId);
      try {
        localStorage.setItem('sipres_custom_attendances', JSON.stringify(next));
      } catch {}
      broadcastRealtimeSync('sipres_custom_attendances');
      return next;
    });
    firebaseService.deleteAttendance(recordId);
    showToast('Presensi Dihapus', 'Catatan log kehadiran berhasil dihapus.', 'info');
  };

  const checkDuplicateNik = (nik: string, excludeUserId?: string): User | undefined => {
    return findDuplicateNikUser(users, nik, excludeUserId);
  };

  const cascadeDeleteLocalRecords = (removedIds: string[], removedNiks: string[]) => {
    const idSet = new Set(removedIds.filter(Boolean));
    const nikSet = new Set(removedNiks.map((n) => normalizeNikValue(n)).filter(Boolean));

    // Persist deleted user IDs & NIKs so deleted accounts cannot resurrect or leak via Firestore
    try {
      const deletedIds = Array.from(new Set([...getDeletedUserIdsSet(), ...idSet]));
      localStorage.setItem('sipres_deleted_users', JSON.stringify(deletedIds));
      const deletedNiks = Array.from(new Set([...getDeletedUserNiksSet(), ...nikSet]));
      localStorage.setItem('sipres_deleted_user_niks', JSON.stringify(deletedNiks));
    } catch {}

    // 1. Attendances (Verifikasi Audit GPS, Riwayat Kehadiran, Dashboard Admin/HR, Kiosk)
    setAttendances((prev) => {
      const next = prev.filter(
        (a) => !idSet.has(a.userId) && !nikSet.has(normalizeNikValue(a.userNik || ''))
      );
      try {
        localStorage.setItem('sipres_custom_attendances', JSON.stringify(next));
      } catch {}
      broadcastRealtimeSync('sipres_custom_attendances');
      return next;
    });

    // 2. Leave & Medical Permits
    setLeaveRequests((prev) => {
      const next = prev.filter(
        (r) => !idSet.has(r.userId) && !nikSet.has(normalizeNikValue(r.userNik || ''))
      );
      try {
        localStorage.setItem('sipres_custom_leaves', JSON.stringify(next));
      } catch {}
      broadcastRealtimeSync('sipres_custom_leaves');
      return next;
    });

    // 3. Helpdesk Tickets
    setHelpdeskTickets((prev) => {
      const next = prev.filter((t) => !idSet.has(t.userId));
      try {
        localStorage.setItem('sipres_helpdesk_tickets', JSON.stringify(next));
      } catch {}
      broadcastRealtimeSync('sipres_helpdesk_tickets');
      return next;
    });

    // 4. Notifications
    setNotifications((prev) => {
      const next = prev.filter((n) => !n.userId || !idSet.has(n.userId));
      try {
        localStorage.setItem('sipres_custom_notifications', JSON.stringify(next));
      } catch {}
      broadcastRealtimeSync('sipres_custom_notifications');
      return next;
    });

    // 5. Clear logged-in employee session if the active employee account was deleted
    try {
      const savedEmpId =
        sessionStorage.getItem('sipres_employee_id') || localStorage.getItem('sipres_employee_id');
      const savedEmpNik =
        sessionStorage.getItem('sipres_employee_nik') || localStorage.getItem('sipres_employee_nik');
      if (
        (savedEmpId && idSet.has(savedEmpId)) ||
        (savedEmpNik && nikSet.has(normalizeNikValue(savedEmpNik)))
      ) {
        setIsEmployeeAuthenticated(false);
        localStorage.removeItem('sipres_employee_auth');
        localStorage.removeItem('sipres_employee_id');
        localStorage.removeItem('sipres_employee_nik');
        sessionStorage.removeItem('sipres_employee_auth');
        sessionStorage.removeItem('sipres_employee_id');
        sessionStorage.removeItem('sipres_employee_nik');
      }
    } catch {}
  };

  // User management (Synchronized with Firestore collection "employees")
  const addUser = async (userData: Omit<User, 'id'>): Promise<User> => {
    const cleanNik = (userData.nik || '').trim();
    const normNik = normalizeNikValue(cleanNik);
    if (!normNik) {
      const msg = 'NIK wajib diisi dengan karakter angka yang valid.';
      showToast('NIK Tidak Valid', msg, 'warning');
      throw new Error(msg);
    }

    const dupLocal = findDuplicateNikUser(users, cleanNik);
    if (dupLocal) {
      const msg = `NIK "${cleanNik}" sudah terdaftar atas nama ${dupLocal.name}. NIK tidak diperbolehkan sama.`;
      showToast('NIK Sudah Terdaftar', msg, 'error');
      throw new Error(msg);
    }

    if (isFirebaseConfigured) {
      const dupRemote = await firebaseService.checkNikExists(cleanNik);
      if (dupRemote) {
        const msg = `NIK "${cleanNik}" sudah terdaftar di database. NIK tidak diperbolehkan sama.`;
        showToast('NIK Sudah Terdaftar', msg, 'error');
        throw new Error(msg);
      }
    }

    removeNikFromDeletedRegistry(cleanNik);

    const newId = `emp-${normNik}-${Date.now().toString(36)}`;
    // Strictly enforce only 1 Admin and 1 HRD; all newly added users are regular employees
    const newUser: User = {
      ...userData,
      role: 'employee',
      nik: cleanNik,
      id: newId,
    };

    setUsers((prev) => {
      const next = [...prev, newUser];
      try {
        localStorage.setItem('sipres_custom_users', JSON.stringify(next));
      } catch {}
      broadcastRealtimeSync('sipres_custom_users');
      return next;
    });

    if (isFirebaseConfigured) {
      try {
        await firebaseService.addEmployee(newUser);
      } catch (err) {
        console.warn('Failed to add employee to Firestore:', err);
      }
    }

    showToast('Karyawan Baru Ditambahkan', `${userData.name} (${cleanNik}) tersimpan ke sistem.`, 'success');
    return newUser;
  };

  const updateUser = (id: string, data: Partial<User>): { success: boolean; message?: string } => {
    const existingTarget = users.find((u) => u.id === id);
    const sanitizedData: Partial<User> = { ...data };
    // Strictly lock roles: only usr-admin-1 is Admin, only usr-hrd-1 is HRD, everyone else is Employee
    if (id === 'usr-admin-1') {
      sanitizedData.role = 'admin';
    } else if (id === 'usr-hrd-1') {
      sanitizedData.role = 'manager';
    } else if (existingTarget) {
      sanitizedData.role = 'employee';
    }

    if (sanitizedData.nik !== undefined) {
      const cleanNik = sanitizedData.nik.trim();
      if (!normalizeNikValue(cleanNik)) {
        const msg = 'NIK tidak boleh kosong.';
        showToast('NIK Tidak Valid', msg, 'warning');
        return { success: false, message: msg };
      }
      const dup = findDuplicateNikUser(users, cleanNik, id);
      if (dup) {
        const msg = `NIK "${cleanNik}" sudah digunakan oleh ${dup.name}. NIK tidak diperbolehkan sama.`;
        showToast('NIK Sudah Terdaftar', msg, 'error');
        return { success: false, message: msg };
      }
    }

    setUsers((prev) => {
      const next = prev.map((u) => {
        if (u.id === id) {
          return { ...u, ...sanitizedData };
        }
        return u;
      });
      try {
        localStorage.setItem('sipres_custom_users', JSON.stringify(next));
      } catch {}
      broadcastRealtimeSync('sipres_custom_users');
      return next;
    });

    // Propagate profile display fields (name, department, avatar, nik) to operational records so Admin & HRD see updated info everywhere
    if (
      sanitizedData.name !== undefined ||
      sanitizedData.department !== undefined ||
      sanitizedData.avatar !== undefined ||
      sanitizedData.nik !== undefined
    ) {
      setAttendances((prev) => {
        let changed = false;
        const next = prev.map((a) => {
          if (a.userId !== id) return a;
          changed = true;
          return {
            ...a,
            userName: sanitizedData.name ?? a.userName,
            userDepartment: sanitizedData.department ?? a.userDepartment,
            userAvatar: sanitizedData.avatar ?? a.userAvatar,
            userNik: sanitizedData.nik ?? a.userNik,
          };
        });
        if (changed) {
          try {
            localStorage.setItem('sipres_custom_attendances', JSON.stringify(next));
          } catch {}
          broadcastRealtimeSync('sipres_custom_attendances');
        }
        return changed ? next : prev;
      });

      setLeaveRequests((prev) => {
        let changed = false;
        const next = prev.map((r) => {
          if (r.userId !== id) return r;
          changed = true;
          return {
            ...r,
            userName: sanitizedData.name ?? r.userName,
            userDepartment: sanitizedData.department ?? r.userDepartment,
            userAvatar: sanitizedData.avatar ?? r.userAvatar,
            userNik: sanitizedData.nik ?? r.userNik,
          };
        });
        if (changed) {
          try {
            localStorage.setItem('sipres_custom_leaves', JSON.stringify(next));
          } catch {}
          broadcastRealtimeSync('sipres_custom_leaves');
        }
        return changed ? next : prev;
      });

      setRemoteWorkRequests((prev) => {
        let changed = false;
        const next = prev.map((r) => {
          if (r.userId !== id) return r;
          changed = true;
          return {
            ...r,
            userName: sanitizedData.name ?? r.userName,
            userDepartment: sanitizedData.department ?? r.userDepartment,
            userAvatar: sanitizedData.avatar ?? r.userAvatar,
            userNik: sanitizedData.nik ?? r.userNik,
          };
        });
        if (changed) {
          try {
            localStorage.setItem('sipres_remote_work_requests', JSON.stringify(next));
          } catch {}
          broadcastRealtimeSync('sipres_remote_work_requests');
        }
        return changed ? next : prev;
      });
    }

    if (
      isEmployeeAuthenticated &&
      id !== 'usr-admin-1' &&
      id !== 'usr-hrd-1' &&
      currentUser?.id === id
    ) {
      markEmployeeChange(id);
    }

    setCurrentUser((prev) => {
      if (!prev) return prev;
      if (
        prev.id === id ||
        (sanitizedData.role && prev.role === sanitizedData.role && (sanitizedData.role === 'admin' || sanitizedData.role === 'manager'))
      ) {
        return { ...prev, ...sanitizedData };
      }
      return prev;
    });

    if (isFirebaseConfigured) {
      try {
        firebaseService.updateEmployee(id, sanitizedData, existingTarget);
      } catch (err) {
        console.warn('Firebase updateEmployee note:', err);
      }
    }

    return { success: true };
  };

  const deleteUser = async (userId: string) => {
    const targetUser = users.find((u) => u.id === userId);
    if (isProtectedManagementUser(targetUser) || PROTECTED_MANAGEMENT_IDS.has(userId)) {
      showToast(
        'Akun Dilindungi',
        'Akun Admin dan HRD tidak dapat dihapus, hanya dapat diedit melalui tombol Edit.',
        'warning'
      );
      return;
    }
    const removedNiks = targetUser?.nik ? [targetUser.nik] : [];
    setUsers((prev) => {
      const next = prev.filter((u) => u.id !== userId);
      try {
        localStorage.setItem('sipres_custom_users', JSON.stringify(next));
      } catch {}
      broadcastRealtimeSync('sipres_custom_users');
      return next;
    });
    cascadeDeleteLocalRecords([userId], removedNiks);

    if (isFirebaseConfigured) {
      try {
        await firebaseService.deleteUser(userId);
      } catch (e) {
        console.warn('Firebase delete error:', e);
      }
    }
  };

  const deleteUsers = async (userIds: string[]) => {
    const idSet = new Set(userIds);
    const deletableUsers = users.filter(
      (u) => idSet.has(u.id) && !isProtectedManagementUser(u) && !PROTECTED_MANAGEMENT_IDS.has(u.id)
    );
    if (deletableUsers.length === 0) {
      showToast(
        'Akun Dilindungi',
        'Akun Admin dan HRD tidak dapat dihapus, hanya dapat diedit.',
        'warning'
      );
      return;
    }

    const deletableIdSet = new Set(deletableUsers.map((u) => u.id));
    const deletableIds = deletableUsers.map((u) => u.id);
    const removedNiks = deletableUsers.map((u) => u.nik).filter(Boolean);

    setUsers((prev) => {
      const next = prev.filter((u) => !deletableIdSet.has(u.id));
      try {
        localStorage.setItem('sipres_custom_users', JSON.stringify(next));
      } catch {}
      broadcastRealtimeSync('sipres_custom_users');
      return next;
    });
    cascadeDeleteLocalRecords(deletableIds, removedNiks);

    if (isFirebaseConfigured) {
      try {
        await firebaseService.deleteUsers(deletableIds);
      } catch (e) {
        console.warn('Firebase bulk delete error:', e);
      }
    }
  };

  const deleteAllUsers = async () => {
    // Preserve Admin & HRD accounts; only delete regular employee accounts
    const deletableUsers = users.filter(
      (u) => !isProtectedManagementUser(u) && !PROTECTED_MANAGEMENT_IDS.has(u.id)
    );
    if (deletableUsers.length === 0) {
      showToast(
        'Akun Dilindungi',
        'Tidak ada akun karyawan yang dihapus. Akun Admin dan HRD tetap dipertahankan.',
        'info'
      );
      return;
    }

    const deletableIds = deletableUsers.map((u) => u.id);
    const deletableNiks = deletableUsers.map((u) => u.nik).filter(Boolean);
    const deletableIdSet = new Set(deletableIds);

    setUsers((prev) => {
      const next = prev.filter((u) => !deletableIdSet.has(u.id));
      try {
        localStorage.setItem('sipres_custom_users', JSON.stringify(next));
      } catch {}
      broadcastRealtimeSync('sipres_custom_users');
      return next;
    });
    cascadeDeleteLocalRecords(deletableIds, deletableNiks);

    if (isFirebaseConfigured) {
      try {
        await firebaseService.deleteUsers(deletableIds);
      } catch (e) {
        console.warn('Firebase delete all error:', e);
      }
    }
  };

  // Registrasi Karyawan Mandiri
  const registerEmployee = async (params: {
    nik: string;
    name: string;
    pin: string;
    email?: string;
    department?: string;
    position?: string;
    shiftId?: string;
    avatar?: string;
  }): Promise<{ success: boolean; message: string; user?: User }> => {
    const cleanNik = params.nik.trim();
    const cleanName = params.name.trim();
    const cleanPin = params.pin.trim();

    if (!cleanNik || !cleanName || !cleanPin) {
      return { success: false, message: 'NIK KTP/KK, Nama Lengkap, dan PIN wajib diisi.' };
    }

    if (!/^\d+$/.test(cleanNik)) {
      return {
        success: false,
        message: 'NIK wajib diisi menggunakan angka saja (0-9). Huruf atau simbol tidak diperbolehkan.',
      };
    }

    if (!normalizeNikValue(cleanNik)) {
      return { success: false, message: 'NIK harus berisi angka yang valid.' };
    }

    if (cleanPin.length < 4) {
      return { success: false, message: 'PIN minimal 4 karakter / angka.' };
    }

    // Check duplicate NIK (normalized alphanumeric across all accounts)
    const dupLocal = findDuplicateNikUser(users, cleanNik);
    if (dupLocal) {
      return {
        success: false,
        message: `NIK "${cleanNik}" sudah terdaftar! Tidak diperbolehkan mendaftar dengan NIK yang sama.`,
      };
    }

    if (isFirebaseConfigured) {
      const dupRemote = await firebaseService.checkNikExists(cleanNik);
      if (dupRemote) {
        return {
          success: false,
          message: `NIK "${cleanNik}" sudah terdaftar di sistem! Tidak diperbolehkan menggunakan NIK yang sama.`,
        };
      }
    }

    removeNikFromDeletedRegistry(cleanNik);

    const newUser: User = {
      id: `emp-${Date.now()}`,
      nik: cleanNik,
      name: cleanName,
      email:
        params.email?.trim() ||
        `${cleanNik.toLowerCase().replace(/[^a-z0-9]/g, '')}@perusahaan.co.id`,
      role: 'employee',
      department: params.department?.trim() || 'Teknologi Informasi & Operasional',
      position: params.position?.trim() || 'Staff Karyawan',
      phone: '081234567890',
      avatar: params.avatar || '',
      officeId: offices[0]?.id || 'ofc-jkt-01',
      shiftId:
        params.shiftId && shifts.some((s) => s.id === params.shiftId)
          ? params.shiftId
          : shifts[0]?.id || 'shift-01',
      annualLeaveQuota: 12,
      remainingLeave: 12,
      status: 'active',
      basicSalary: 6500000,
      joinDate: new Date().toISOString().slice(0, 10),
      pin: cleanPin,
    };

    setUsers((prev) => {
      const nextUsers = [newUser, ...prev];
      try {
        localStorage.setItem('sipres_custom_users', JSON.stringify(nextUsers));
      } catch {}
      broadcastRealtimeSync('sipres_custom_users');
      return nextUsers;
    });

    markEmployeeChange(newUser.id);

    if (isFirebaseConfigured) {
      try {
        await firebaseService.addEmployee(newUser);
      } catch (err) {
        console.warn('Firebase addEmployee error:', err);
      }
    }

    showToast(
      'Registrasi Berhasil',
      `Akun untuk ${newUser.name} (NIK: ${newUser.nik}) berhasil didaftarkan!`,
      'success'
    );

    return { success: true, message: 'Registrasi berhasil.', user: newUser };
  };

  // Dynamic Employee Login via Firestore & Local State dengan verifikasi NIK KTP/KK dan PIN
  const loginEmployee = async (
    nikOrId: string,
    pin?: string
  ): Promise<{ success: boolean; user?: User; message?: string }> => {
    const clean = nikOrId.trim();
    if (!clean) {
      return { success: false, message: 'Silakan masukkan NIK KTP / KK Anda.' };
    }

    try {
      // 1. Query Firestore collection 'employees'
      const deletedSet = getDeletedUserIdsSet();
      let targetUser: User | undefined;
      if (isFirebaseConfigured) {
        const firestoreUser = await firebaseService.findEmployeeByNikOrId(clean, users);
        if (firestoreUser && !deletedSet.has(firestoreUser.id)) {
          targetUser = firestoreUser;
        }
      }

      // 2. Fallback to local users state
      if (!targetUser) {
        const upper = clean.toUpperCase();
        const cleanDigits = clean.replace(/[^0-9]/g, '');

        targetUser = users.find((u) => {
          const uNik = (u.nik || '').toUpperCase();
          const uNikDigits = (u.nik || '').replace(/[^0-9]/g, '');
          const uName = (u.name || '').toUpperCase();
          const uId = (u.id || '').toUpperCase();

          // Direct match by NIK, ID, or partial Name
          if (uNik === upper || uId === upper || uName.includes(upper)) return true;
          // Match by pure digits (supports 16-digit KTP entered with spaces/dashes)
          if (cleanDigits.length >= 4 && uNikDigits === cleanDigits) return true;
          return false;
        });
      }

      if (!targetUser) {
        return { success: false, message: 'NIK tidak terdaftar dalam sistem.' };
      }

      // Validasi PIN Karyawan
      const expectedPin = targetUser.pin || '1234';
      const cleanPin = (pin || '').trim();

      if (!cleanPin) {
        return { success: false, message: 'Silakan masukkan PIN atau Password akun Anda.' };
      }

      if (targetUser.pin && targetUser.pin !== '1234') {
        if (cleanPin !== targetUser.pin) {
          return { success: false, message: 'PIN atau Password tidak sesuai dengan data registrasi akun Anda.' };
        }
      } else {
        if (cleanPin !== expectedPin && cleanPin !== '1234' && cleanPin !== '123456') {
          return { success: false, message: 'PIN salah! Silakan coba lagi.' };
        }
      }

      setCurrentUser(targetUser);
      setIsAdminAuthenticated(false);
      setIsEmployeeAuthenticated(true);
      try {
        sessionStorage.setItem(TAB_MODE_KEY, 'employee');
        sessionStorage.setItem('sipres_employee_auth', 'true');
        sessionStorage.setItem('sipres_employee_id', targetUser.id);
        sessionStorage.setItem('sipres_employee_nik', targetUser.nik || '');
        localStorage.setItem('sipres_employee_auth', 'true');
        localStorage.setItem('sipres_employee_id', targetUser.id);
        localStorage.setItem('sipres_employee_nik', targetUser.nik || '');
      } catch {}

      if (isFirebaseConfigured) {
        firebaseService.addEmployee(targetUser);
      }

      showToast(
        'Autentikasi Berhasil',
        `Selamat datang di Layanan Mandiri Karyawan, ${targetUser.name}!`,
        'success'
      );
      return { success: true, user: targetUser };
    } catch (err) {
      console.warn('loginEmployee error:', err);
      return { success: false, message: 'Terjadi kesalahan saat login.' };
    }
  };

  const loginEmployeeByNik = async (
    nikOrId: string,
    pin?: string
  ): Promise<{ success: boolean; user?: User; message?: string }> => {
    return loginEmployee(nikOrId, pin);
  };

  const logoutEmployee = () => {
    setIsEmployeeAuthenticated(false);
    try {
      if (sessionStorage.getItem(TAB_MODE_KEY) === 'employee') {
        sessionStorage.removeItem(TAB_MODE_KEY);
      }
      localStorage.removeItem('sipres_employee_auth');
      localStorage.removeItem('sipres_employee_id');
      localStorage.removeItem('sipres_employee_nik');
      sessionStorage.removeItem('sipres_employee_auth');
      sessionStorage.removeItem('sipres_employee_id');
      sessionStorage.removeItem('sipres_employee_nik');
    } catch {}
    showToast('Sesi Berakhir', 'Anda telah keluar dari Layanan Mandiri Karyawan.', 'info');
  };

  // Management Verification (Single PIN Gate for Admin & HRD)
  const loginAdmin = async (
    pin: string
  ): Promise<{ success: boolean; role?: 'admin' | 'hrd'; message?: string }> => {
    const cleanPin = pin.trim();
    if (!cleanPin) {
      return { success: false, message: 'Silakan masukkan PIN Otoritas Manajemen (Admin atau HRD).' };
    }

    let customHrdPin: string | null = null;
    let customAdminPin: string | null = null;
    try {
      customHrdPin = localStorage.getItem('sipres_hrd_pin');
      customAdminPin = localStorage.getItem('sipres_admin_pin');
    } catch {}

    // Check HRD PIN (uses custom PIN once changed, otherwise default 8888 / 5678)
    const isHrdPin = customHrdPin
      ? cleanPin === customHrdPin
      : cleanPin === '8888' || cleanPin === '5678';
    // Check Admin PIN (uses custom PIN once changed, otherwise default 1234 / 123456)
    const isAdminPin = customAdminPin
      ? cleanPin === customAdminPin
      : cleanPin === '1234' || cleanPin === '123456';

    if (isHrdPin) {
      setIsEmployeeAuthenticated(false);
      setManagementRole('hrd');
      setIsAdminAuthenticated(true);
      try {
        sessionStorage.setItem(TAB_MODE_KEY, 'admin');
        sessionStorage.removeItem('sipres_employee_auth');
        sessionStorage.removeItem('sipres_employee_id');
        sessionStorage.removeItem('sipres_employee_nik');
        localStorage.setItem('sipres_admin_auth', 'true');
        sessionStorage.setItem('sipres_admin_auth', 'true');
        localStorage.setItem('sipres_management_role', 'hrd');
        sessionStorage.setItem('sipres_management_role', 'hrd');
      } catch {}

      const hrdUser =
        users.find((u) => u?.id === 'usr-hrd-1' || u?.role === 'manager') ||
        INITIAL_USERS[1] ||
        INITIAL_USERS[0];
      setCurrentUser({ ...hrdUser, role: 'manager' });

      showToast(
        'Akses HRD Terverifikasi',
        'PIN HRD valid. Seluruh data operasional & persetujuan cuti/izin tersinkron real-time.',
        'success'
      );
      return { success: true, role: 'hrd' };
    }

    if (isAdminPin) {
      setIsEmployeeAuthenticated(false);
      setManagementRole('admin');
      setIsAdminAuthenticated(true);
      try {
        sessionStorage.setItem(TAB_MODE_KEY, 'admin');
        sessionStorage.removeItem('sipres_employee_auth');
        sessionStorage.removeItem('sipres_employee_id');
        sessionStorage.removeItem('sipres_employee_nik');
        localStorage.setItem('sipres_admin_auth', 'true');
        sessionStorage.setItem('sipres_admin_auth', 'true');
        localStorage.setItem('sipres_management_role', 'admin');
        sessionStorage.setItem('sipres_management_role', 'admin');
      } catch {}

      const adminUser =
        users.find((u) => u?.id === 'usr-admin-1' || u?.role === 'admin') || INITIAL_USERS[0];
      setCurrentUser({ ...adminUser, role: 'admin' });

      showToast(
        'Akses Admin Terverifikasi',
        'PIN Administrator valid. Anda memiliki akses operasional sistem & geofence.',
        'success'
      );
      return { success: true, role: 'admin' };
    }

    // Firebase fallback verification if configured
    try {
      const isValid = await firebaseService.verifyAdminPinOrFirestore(cleanPin);
      if (isValid) {
        setIsEmployeeAuthenticated(false);
        setManagementRole('admin');
        setIsAdminAuthenticated(true);
        const adminUser =
          users.find((u) => u?.role === 'admin') || users[0] || INITIAL_USERS[0];
        setCurrentUser(adminUser);
        try {
          sessionStorage.setItem(TAB_MODE_KEY, 'admin');
          sessionStorage.removeItem('sipres_employee_auth');
          sessionStorage.removeItem('sipres_employee_id');
          sessionStorage.removeItem('sipres_employee_nik');
          localStorage.setItem('sipres_admin_auth', 'true');
          sessionStorage.setItem('sipres_admin_auth', 'true');
          localStorage.setItem('sipres_management_role', 'admin');
          sessionStorage.setItem('sipres_management_role', 'admin');
        } catch {}
        return { success: true, role: 'admin' };
      }
    } catch {}

    return {
      success: false,
      message: 'PIN salah! Pastikan Anda memasukkan PIN Admin atau PIN HRD yang benar.',
    };
  };

  const updateDashboardPassword = (params: {
    targetRole: 'admin' | 'hrd';
    currentPin: string;
    newPin: string;
  }): { success: boolean; message: string } => {
    const cleanCurrent = params.currentPin.trim();
    const cleanNew = params.newPin.trim();

    if (!cleanCurrent || !cleanNew) {
      return {
        success: false,
        message: 'Password/PIN saat ini dan password baru wajib diisi.',
      };
    }

    if (cleanNew.length < 4) {
      return {
        success: false,
        message: 'Password/PIN baru minimal 4 karakter.',
      };
    }

    const storageKey = params.targetRole === 'admin' ? 'sipres_admin_pin' : 'sipres_hrd_pin';
    const otherStorageKey = params.targetRole === 'admin' ? 'sipres_hrd_pin' : 'sipres_admin_pin';
    let savedCurrent: string | null = null;
    let savedOther: string | null = null;
    try {
      savedCurrent = localStorage.getItem(storageKey);
      savedOther = localStorage.getItem(otherStorageKey);
    } catch {}

    const isCurrentValid =
      params.targetRole === 'admin'
        ? savedCurrent
          ? cleanCurrent === savedCurrent
          : cleanCurrent === '1234' || cleanCurrent === '123456'
        : savedCurrent
        ? cleanCurrent === savedCurrent
        : cleanCurrent === '8888' || cleanCurrent === '5678';

    if (!isCurrentValid) {
      return {
        success: false,
        message: `Password/PIN ${params.targetRole === 'admin' ? 'Admin' : 'HRD'} saat ini tidak sesuai.`,
      };
    }

    // Prevent Admin and HRD PIN collision so the single login gate unambiguously recognizes each role
    const otherDefaultMatch =
      params.targetRole === 'admin'
        ? !savedOther && (cleanNew === '8888' || cleanNew === '5678')
        : !savedOther && (cleanNew === '1234' || cleanNew === '123456');
    if ((savedOther && cleanNew === savedOther) || otherDefaultMatch) {
      return {
        success: false,
        message: `Password baru tidak boleh sama dengan Password/PIN ${
          params.targetRole === 'admin' ? 'HRD' : 'Admin'
        }.`,
      };
    }

    try {
      localStorage.setItem(storageKey, cleanNew);
    } catch {}

    const targetUserId = params.targetRole === 'admin' ? 'usr-admin-1' : 'usr-hrd-1';
    updateUser(targetUserId, { pin: cleanNew });

    const label = params.targetRole === 'admin' ? 'Dashboard Admin' : 'Dashboard HRD';
    showToast(
      `Password ${label} Diperbarui`,
      `Password/PIN baru untuk ${label} telah disimpan dan langsung aktif untuk login berikutnya.`,
      'success'
    );
    return {
      success: true,
      message: `Password/PIN ${label} berhasil diperbarui.`,
    };
  };

  const logoutAdmin = () => {
    setIsAdminAuthenticated(false);
    setManagementRole(null);
    try {
      if (sessionStorage.getItem(TAB_MODE_KEY) === 'admin') {
        sessionStorage.removeItem(TAB_MODE_KEY);
      }
      localStorage.removeItem('sipres_admin_auth');
      localStorage.removeItem('sipres_management_role');
      sessionStorage.removeItem('sipres_admin_auth');
      sessionStorage.removeItem('sipres_management_role');
    } catch {}
    showToast('Keluar', 'Sesi otoritas manajemen telah diakhiri.', 'info');
  };

  const lastSyncedStorageRef = React.useRef<Record<string, string | null>>({});

  const refreshRealtimeData = async (silent: boolean = false) => {
    const deletedSet = getDeletedUserIdsSet();
    const deletedNikSet = getDeletedUserNiksSet();

    const readIfChanged = (key: string): string | null => {
      try {
        const val = localStorage.getItem(key);
        if (!silent) return val;
        if (lastSyncedStorageRef.current[key] === val) return null;
        lastSyncedStorageRef.current[key] = val;
        return val;
      } catch {
        return null;
      }
    };

    try {
      const savedUsers = readIfChanged('sipres_custom_users');
      if (savedUsers) {
        const parsed = JSON.parse(savedUsers);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setUsers(parsed);
        }
      }

      const savedAtt = readIfChanged('sipres_custom_attendances');
      if (savedAtt) {
        const parsed = JSON.parse(savedAtt);
        if (Array.isArray(parsed)) {
          setAttendances(
            parsed.filter(
              (a: AttendanceRecord) =>
                a &&
                !deletedSet.has(a.userId) &&
                !deletedNikSet.has(normalizeNikValue(a.userNik || ''))
            )
          );
        }
      }

      const savedLeaves = readIfChanged('sipres_custom_leaves');
      if (savedLeaves) {
        const parsed = JSON.parse(savedLeaves);
        if (Array.isArray(parsed)) {
          setLeaveRequests(
            parsed.filter(
              (l: LeaveRequest) =>
                l &&
                !deletedSet.has(l.userId) &&
                !deletedNikSet.has(normalizeNikValue(l.userNik || ''))
            )
          );
        }
      }

      const savedRemote = readIfChanged('sipres_remote_work_requests');
      if (savedRemote) {
        const parsed = JSON.parse(savedRemote);
        if (Array.isArray(parsed)) {
          const cleaned = parsed.filter(
            (r: RemoteWorkRequest) =>
              r &&
              !deletedSet.has(r.userId) &&
              !deletedNikSet.has(normalizeNikValue(r.userNik || ''))
          );
          setRemoteWorkRequests(deduplicateDailyRemoteRequests(cleaned));
        }
      }

      const savedHelpdesk = readIfChanged('sipres_helpdesk_tickets');
      if (savedHelpdesk) {
        const parsed = JSON.parse(savedHelpdesk);
        if (Array.isArray(parsed)) {
          setHelpdeskTickets(
            parsed.filter((t: HelpdeskTicket) => t && !deletedSet.has(t.userId))
          );
        }
      }

      const savedShifts = readIfChanged('sipres_custom_shifts');
      if (savedShifts) {
        const parsed = JSON.parse(savedShifts);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setShifts(parsed);
        }
      }

      const savedOffices = readIfChanged('sipres_custom_offices');
      if (savedOffices) {
        const parsed = JSON.parse(savedOffices);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setOffices(parsed);
        }
      }

      const savedNotifs = readIfChanged('sipres_custom_notifications');
      if (savedNotifs) {
        const parsed = JSON.parse(savedNotifs);
        if (Array.isArray(parsed)) {
          setNotifications(
            parsed.filter((n: NotificationItem) => !n.userId || !deletedSet.has(n.userId))
          );
        }
      }

      const savedEmpChanges = readIfChanged('sipres_employee_changes');
      if (savedEmpChanges) {
        const parsed = JSON.parse(savedEmpChanges);
        if (Array.isArray(parsed)) {
          setEmployeeChangeIds(parsed.filter((x): x is string => typeof x === 'string'));
        }
      }

      const savedProfile = readIfChanged('sipres_company_profile');
      if (savedProfile) {
        const parsed = JSON.parse(savedProfile);
        if (parsed && typeof parsed === 'object') {
          setCompanyProfile((prev) => ({ ...prev, ...parsed }));
        }
      }

      const savedResetTime = readIfChanged('sipres_barcode_reset_time');
      if (savedResetTime) setBarcodeResetTime(normalizeResetTime(savedResetTime));
      const savedToken = readIfChanged('sipres_barcode_cycle_token');
      if (savedToken) setBarcodeCycleToken(savedToken);
      const savedTokenUpdatedAt = readIfChanged('sipres_barcode_cycle_updated_at');
      if (savedTokenUpdatedAt) setBarcodeCycleUpdatedAt(savedTokenUpdatedAt);

      if (isFirebaseConfigured && firebaseUser) {
        const effectiveRole = isAdminAuthenticated
          ? isHRD
            ? 'manager'
            : 'admin'
          : currentUser?.role || 'employee';
        const remote = await firebaseService.fetchAllSnapshot(effectiveRole);
        if (remote) {
          if (remote.employees && remote.employees.length > 0) {
            setUsers((prev) => {
              const map = new Map<string, User>();
              prev.forEach((p) => {
                if (isProtectedManagementUser(p) || !deletedSet.has(p.id)) {
                  map.set(p.id, p);
                }
              });
              remote.employees?.forEach((u) => {
                if ((isProtectedManagementUser(u) || !deletedSet.has(u.id)) && !u.id.startsWith('usr-emp-')) {
                  map.set(u.id, u);
                }
              });
              return Array.from(map.values());
            });
          }
          if (remote.attendances && remote.attendances.length > 0) {
            const validAtt = remote.attendances.filter(
              (a) => a && !deletedSet.has(a.userId) && !deletedNikSet.has(normalizeNikValue(a.userNik || ''))
            );
            setAttendances((prev) => {
              const map = new Map<string, AttendanceRecord>();
              prev.forEach((p) => map.set(p.id, p));
              validAtt.forEach((r) => {
                map.set(r.id, mergeAttendanceRecordWithLock(map.get(r.id), r));
              });
              return Array.from(map.values());
            });
          }
          if (remote.leaveRequests && remote.leaveRequests.length > 0) {
            const validLeaves = remote.leaveRequests.filter(
              (l) => l && !deletedSet.has(l.userId) && !deletedNikSet.has(normalizeNikValue(l.userNik || ''))
            );
            setLeaveRequests((prev) => {
              const map = new Map<string, LeaveRequest>();
              prev.forEach((l) => map.set(l.id, l));
              validLeaves.forEach((l) => map.set(l.id, l));
              return Array.from(map.values());
            });
          }
          if (remote.remoteWorkRequests && remote.remoteWorkRequests.length > 0) {
            const validRemote = remote.remoteWorkRequests.filter(
              (r) => r && !deletedSet.has(r.userId) && !deletedNikSet.has(normalizeNikValue(r.userNik || ''))
            );
            setRemoteWorkRequests((prev) => {
              const map = new Map<string, RemoteWorkRequest>();
              prev.forEach((r) => map.set(r.id, r));
              validRemote.forEach((r) => {
                map.set(r.id, mergeRemoteWorkRequestWithLock(map.get(r.id), r));
              });
              return deduplicateDailyRemoteRequests(Array.from(map.values()));
            });
          }
          if (remote.helpdeskTickets && remote.helpdeskTickets.length > 0) {
            const validTickets = remote.helpdeskTickets.filter((t) => t && !deletedSet.has(t.userId));
            setHelpdeskTickets((prev) => {
              const map = new Map<string, HelpdeskTicket>();
              prev.forEach((t) => map.set(t.id, t));
              validTickets.forEach((t) => {
                const existing = map.get(t.id);
                const msgMap = new Map<string, HelpdeskMessage>();
                (Array.isArray(existing?.messages) ? existing.messages : []).forEach((m) =>
                  msgMap.set(m.id, m)
                );
                (Array.isArray(t.messages) ? t.messages : []).forEach((m) =>
                  msgMap.set(m.id, m)
                );
                const mergedMessages = Array.from(msgMap.values()).sort((a, b) =>
                  (a.timestamp || '').localeCompare(b.timestamp || '')
                );
                map.set(t.id, { ...(existing || {}), ...t, messages: mergedMessages });
              });
              return Array.from(map.values()).sort((a, b) =>
                (b.updatedAt || b.createdAt || '').localeCompare(a.updatedAt || a.createdAt || '')
              );
            });
          }
          if (remote.offices && remote.offices.length > 0) {
            setOffices(remote.offices);
          }
          if (remote.shifts && remote.shifts.length > 0) {
            setShifts(normalizeAndMigrateShifts(remote.shifts));
          }
          if (remote.notifications && remote.notifications.length > 0) {
            const validNotifs = remote.notifications.filter((n) => !n.userId || !deletedSet.has(n.userId));
            setNotifications((prev) => {
              const map = new Map<string, NotificationItem>();
              prev.forEach((n) => map.set(n.id, n));
              validNotifs.forEach((n) => map.set(n.id, n));
              return Array.from(map.values());
            });
          }
          if (remote.companyProfile) {
            setCompanyProfile((prev) => ({
              ...prev,
              ...Object.fromEntries(Object.entries(remote.companyProfile || {}).filter(([, v]) => Boolean(v))),
            }));
          }
          if (remote.barcodeCycle?.token) {
            setBarcodeCycleToken(remote.barcodeCycle.token);
            if (remote.barcodeCycle.updatedAt) setBarcodeCycleUpdatedAt(remote.barcodeCycle.updatedAt);
            if (remote.barcodeCycle.resetTime) setBarcodeResetTime(normalizeResetTime(remote.barcodeCycle.resetTime));
          }
        }
      }
    } catch (e) {
      console.warn('refreshRealtimeData warning:', e);
    }

    if (!silent) {
      showToast(
        'Data Berhasil Diperbarui',
        firebaseUser
          ? 'Seluruh data presensi, izin, cuti, shift, dan profil karyawan telah disinkronkan dengan Firebase.'
          : 'Seluruh data presensi, izin, cuti, shift, dan profil karyawan telah diperbarui.',
        'info'
      );
    }
  };

  // Auto-sync real-time saat tab fokus/aktif & polling ringan agar HRD/Admin selalu menerima data terbaru
  useEffect(() => {
    const syncOnResume = () => {
      refreshRealtimeData(true);
    };
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        syncOnResume();
      }
    };

    window.addEventListener('focus', syncOnResume);
    document.addEventListener('visibilitychange', handleVisibility);

    let intervalId: ReturnType<typeof setInterval> | null = null;
    if (isAdminAuthenticated || isEmployeeAuthenticated) {
      intervalId = setInterval(() => {
        refreshRealtimeData(true);
      }, 2500);
    }

    return () => {
      window.removeEventListener('focus', syncOnResume);
      document.removeEventListener('visibilitychange', handleVisibility);
      if (intervalId) clearInterval(intervalId);
    };
  }, [isAdminAuthenticated, isEmployeeAuthenticated, isHRD, firebaseUser]);

  const updateCompanyProfile = (data: Partial<CompanyProfile>) => {
    const nextProfile: CompanyProfile = {
      ...companyProfile,
      ...data,
      companyName: (data.companyName ?? companyProfile.companyName).trim() || DEFAULT_COMPANY_PROFILE.companyName,
      appBrandName: (data.appBrandName ?? companyProfile.appBrandName).trim() || DEFAULT_COMPANY_PROFILE.appBrandName,
      website: (data.website ?? companyProfile.website).trim() || DEFAULT_COMPANY_PROFILE.website,
      email: (data.email ?? companyProfile.email).trim() || DEFAULT_COMPANY_PROFILE.email,
      phone: (data.phone ?? companyProfile.phone).trim() || DEFAULT_COMPANY_PROFILE.phone,
      address: (data.address ?? companyProfile.address).trim() || DEFAULT_COMPANY_PROFILE.address,
    };
    setCompanyProfile(nextProfile);
    try {
      localStorage.setItem('sipres_company_profile', JSON.stringify(nextProfile));
    } catch {}
    broadcastRealtimeSync('sipres_company_profile');
    firebaseService.saveCompanyProfile(nextProfile);
    showToast(
      'Profil Perusahaan Disimpan',
      'Nama PT dan website terbaru akan langsung digunakan di dokumen Cetak PDF.',
      'success'
    );
  };

  // Active-account filtering: deleted accounts from Kelola Pegawai never appear in any other menu
  const activeUserIds = React.useMemo(() => new Set(users.map((u) => u.id)), [users]);

  const visibleAttendances = React.useMemo(() => {
    const deletedSet = getDeletedUserIdsSet();
    const deletedNikSet = getDeletedUserNiksSet();
    return attendances.filter((a) => {
      if (deletedSet.has(a.userId)) return false;
      if (deletedNikSet.has(normalizeNikValue(a.userNik || ''))) return false;
      if (activeUserIds.has(a.userId)) return true;
      if (firebaseUser && a.userId === firebaseUser.uid) return true;
      return false;
    });
  }, [attendances, activeUserIds, firebaseUser]);

  const visibleLeaveRequests = React.useMemo(() => {
    const deletedSet = getDeletedUserIdsSet();
    const deletedNikSet = getDeletedUserNiksSet();
    return leaveRequests.filter((r) => {
      if (deletedSet.has(r.userId)) return false;
      if (deletedNikSet.has(normalizeNikValue(r.userNik || ''))) return false;
      if (activeUserIds.has(r.userId)) return true;
      if (firebaseUser && r.userId === firebaseUser.uid) return true;
      return false;
    });
  }, [leaveRequests, activeUserIds, firebaseUser]);

  const visibleRemoteWorkRequests = React.useMemo(() => {
    const deletedSet = getDeletedUserIdsSet();
    const deletedNikSet = getDeletedUserNiksSet();
    return remoteWorkRequests.filter((r) => {
      if (deletedSet.has(r.userId)) return false;
      if (deletedNikSet.has(normalizeNikValue(r.userNik || ''))) return false;
      if (activeUserIds.has(r.userId)) return true;
      if (firebaseUser && r.userId === firebaseUser.uid) return true;
      return false;
    });
  }, [remoteWorkRequests, activeUserIds, firebaseUser]);

  const visibleHelpdeskTickets = React.useMemo(() => {
    const deletedSet = getDeletedUserIdsSet();
    return helpdeskTickets.filter((t) => {
      if (deletedSet.has(t.userId)) return false;
      if (activeUserIds.has(t.userId)) return true;
      if (firebaseUser && t.userId === firebaseUser.uid) return true;
      return false;
    });
  }, [helpdeskTickets, activeUserIds, firebaseUser]);

  const visibleNotifications = React.useMemo(() => {
    const deletedSet = getDeletedUserIdsSet();
    return notifications.filter((n) => {
      if (!n.userId) return true;
      if (deletedSet.has(n.userId)) return false;
      return activeUserIds.has(n.userId) || (firebaseUser ? n.userId === firebaseUser.uid : false);
    });
  }, [notifications, activeUserIds, firebaseUser]);

  const visiblePayrollData = React.useMemo(() => {
    const deletedSet = getDeletedUserIdsSet();
    const activeEmployees = users.filter((u) => !deletedSet.has(u.id));
    const computed = buildMonthlyRecapRows({
      users: activeEmployees,
      shifts,
      holidays,
      attendances: visibleAttendances,
      leaveRequests: visibleLeaveRequests,
      remoteWorkRequests: visibleRemoteWorkRequests,
      todayStr,
    });
    if (computed.length > 0) return computed;
    return payrollData.filter(
      (p) => !deletedSet.has(p.userId) && activeUserIds.has(p.userId)
    );
  }, [
    users,
    shifts,
    holidays,
    visibleAttendances,
    visibleLeaveRequests,
    visibleRemoteWorkRequests,
    todayStr,
    payrollData,
    activeUserIds,
  ]);

  return (
    <AttendanceContext.Provider
      value={{
        currentUser,
        setCurrentUser,
        switchUserById,
        switchRole,
        activeView,
        setActiveView,

        offices,
        shifts,
        users,
        holidays,
        companyProfile,
        updateCompanyProfile,

        attendances: visibleAttendances,
        setAttendances,
        todayAttendance,
        todayDate: todayStr,
        clockIn,
        clockOut,
        confirmEmployeeClockOut,
        toggleOvertime,
        recordKioskAttendance,
        resetTodayAttendance,
        verifyAttendance,
        verifyMultipleAttendances,

        leaveRequests: visibleLeaveRequests,
        submitLeaveRequest,
        reviewLeaveRequest,
        deleteLeaveRequest,

        remoteWorkRequests: visibleRemoteWorkRequests,
        submitRemoteWorkRequest,
        reviewRemoteWorkRequest,
        refreshRealtimeData,

        helpdeskTickets: visibleHelpdeskTickets,
        createHelpdeskTicket,
        replyHelpdeskTicket,
        updateTicketStatus,

        notifications: visibleNotifications,
        unreadNotificationsCount: visibleNotifications.filter((n) => !n.isRead).length,
        markNotificationAsRead,
        markAllNotificationsAsRead,
        triggerSampleNotification,

        payrollData: visiblePayrollData,

        toasts,
        dismissToast,
        showToast,

        isFirebaseConfigured,
        firebaseUser,
        isAuthReady,
        loginGoogle,
        logout,

        isDarkMode,
        toggleDarkMode,

        addOffice,
        updateOffice,
        deleteOffice,
        addShift,
        updateShift,
        deleteShift,
        addUser,
        updateUser,
        employeeProfileChangesCount: employeeChangeIds.length,
        clearEmployeeProfileChanges,
        checkDuplicateNik,
        deleteUser,
        deleteUsers,
        deleteAllUsers,
        deleteAttendance,

        barcodeCycleToken,
        barcodeCycleUpdatedAt,
        barcodeResetTime,
        regenerateAllBarcodes,
        updateBarcodeResetTime,

        isAdminAuthenticated,
        isEmployeeAuthenticated,
        managementRole,
        setManagementRole,
        isHRD,
        isAdminRole,
        loginAdmin,
        updateDashboardPassword,
        logoutAdmin,
        registerEmployee,
        loginEmployee,
        loginEmployeeByNik,
        logoutEmployee,
      }}
    >
      {children}
    </AttendanceContext.Provider>
  );
};

export const useAttendance = () => {
  const context = useContext(AttendanceContext);
  if (!context) {
    throw new Error('useAttendance must be used within an AttendanceProvider');
  }
  return context;
};
