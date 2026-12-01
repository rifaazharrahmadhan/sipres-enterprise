import {
  AttendanceRecord,
  Holiday,
  LeaveRequest,
  PayrollRecapItem,
  RemoteWorkRequest,
  Shift,
  User,
} from '../types/attendance';

/**
 * Parse 'HH:mm', 'HH:mm:ss', or 'HH.mm.ss' into minutes since midnight.
 */
export function parseTimeToMinutes(timeStr?: string): number | null {
  if (!timeStr) return null;
  const cleaned = timeStr.trim().replace(/\s*WIB$/i, '').replace(/\./g, ':');
  const parts = cleaned.split(':').map((n) => parseInt(n, 10));
  if (parts.length < 2 || Number.isNaN(parts[0]) || Number.isNaN(parts[1])) {
    return null;
  }
  const h = parts[0];
  const m = parts[1];
  if (h < 0 || h > 23 || m < 0 || m > 59) return null;
  return h * 60 + m;
}

/**
 * Determine whether the assigned shift has finished at `now`.
 */
export function isShiftFinishedForTime(shift: Shift | undefined, now: Date): boolean {
  const startMin = parseTimeToMinutes(shift?.startTime);
  const endMin = parseTimeToMinutes(shift?.endTime);
  if (startMin === null || endMin === null) return false;
  const nowMin = now.getHours() * 60 + now.getMinutes();
  if (startMin < endMin) {
    return nowMin >= endMin;
  }
  // Overnight shift (e.g., 21:00 - 06:00)
  return nowMin >= endMin && nowMin < startMin;
}

/**
 * Compute elapsed whole minutes since clockIn on `dateStr` (local time).
 * Returns null if clockIn cannot be parsed or dateStr is not today.
 */
export function getElapsedMinutesSinceClockIn(
  clockInStr: string | undefined,
  dateStr: string | undefined,
  now: Date
): number | null {
  if (!clockInStr || !dateStr) return null;
  const todayLocal = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
    now.getDate()
  ).padStart(2, '0')}`;
  if (dateStr !== todayLocal) return null;

  const cleaned = clockInStr.trim().replace(/\s*WIB$/i, '').replace(/\./g, ':');
  const parts = cleaned.split(':').map((n) => parseInt(n, 10));
  if (parts.length < 2 || Number.isNaN(parts[0]) || Number.isNaN(parts[1])) {
    return null;
  }
  const clockInDate = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
    parts[0],
    parts[1],
    Number.isNaN(parts[2]) ? 0 : parts[2]
  );
  const diffMs = now.getTime() - clockInDate.getTime();
  return Math.max(0, Math.floor(diffMs / 60000));
}

/**
 * Check if a YYYY-MM-DD date string is a standard weekday (Mon-Fri) and not a holiday.
 */
export function isWorkingDayDate(dateStr: string, holidays: Holiday[]): boolean {
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return false;
  const dt = new Date(y, m - 1, d);
  const day = dt.getDay();
  if (day === 0 || day === 6) return false;
  return !holidays.some((h) => h.date === dateStr);
}

/**
 * Determine whether an employee should be marked as `Alpa` on `dateStr`.
 * True when:
 * - Employee is active with role === 'employee'
 * - dateStr is a working day >= joinDate and <= todayStr
 * - No clockIn attendance on dateStr
 * - No approved leave request covering dateStr
 * - No approved WFH/WFA request on dateStr
 * - Either dateStr < todayStr OR (dateStr === todayStr && shift end time has passed)
 */
export function isEmployeeAlpaOnDate(params: {
  employee: User;
  dateStr: string;
  todayStr: string;
  now?: Date;
  shifts: Shift[];
  holidays: Holiday[];
  attendances: AttendanceRecord[];
  leaveRequests: LeaveRequest[];
  remoteWorkRequests: RemoteWorkRequest[];
}): boolean {
  const {
    employee,
    dateStr,
    todayStr,
    now = new Date(),
    shifts,
    holidays,
    attendances,
    leaveRequests,
    remoteWorkRequests,
  } = params;

  if (employee.role !== 'employee' || employee.status === 'inactive') return false;
  if (dateStr > todayStr) return false;
  if (employee.joinDate && dateStr < employee.joinDate) return false;
  if (!isWorkingDayDate(dateStr, holidays)) return false;

  const hasClockIn = attendances.some(
    (a) => a.userId === employee.id && a.date === dateStr && Boolean(a.clockIn)
  );
  if (hasClockIn) return false;

  const hasApprovedLeave = leaveRequests.some(
    (l) =>
      l.userId === employee.id &&
      l.status === 'approved' &&
      l.startDate <= dateStr &&
      l.endDate >= dateStr
  );
  if (hasApprovedLeave) return false;

  const hasApprovedRemote = remoteWorkRequests.some(
    (r) => r.userId === employee.id && r.date === dateStr && r.status === 'approved'
  );
  if (hasApprovedRemote) return false;

  if (dateStr < todayStr) return true;

  const assignedShift = shifts.find((s) => s.id === employee.shiftId) || shifts[0];
  return isShiftFinishedForTime(assignedShift, now);
}

/**
 * Generate date strings YYYY-MM-DD from startDate to endDate inclusive.
 */
export function enumerateDateRange(startDate: string, endDate: string): string[] {
  const [sy, sm, sd] = startDate.split('-').map(Number);
  const [ey, em, ed] = endDate.split('-').map(Number);
  if (!sy || !sm || !sd || !ey || !em || !ed) return [];

  const start = new Date(sy, sm - 1, sd);
  const end = new Date(ey, em - 1, ed);
  if (start > end) return [];

  const dates: string[] = [];
  const cursor = new Date(start);
  let guard = 0;
  while (cursor <= end && guard < 366) {
    const y = cursor.getFullYear();
    const m = String(cursor.getMonth() + 1).padStart(2, '0');
    const d = String(cursor.getDate()).padStart(2, '0');
    dates.push(`${y}-${m}-${d}`);
    cursor.setDate(cursor.getDate() + 1);
    guard++;
  }
  return dates;
}

/**
 * Compute daily late deduction:
 * - 1..10 minutes late: Rp 20.000
 * - > 10 minutes late: Rp 20.000 + Rp 10.000 per started 10-minute block
 *   (e.g. 15 min / 19 min => Rp 30.000; 21 min => Rp 40.000)
 */
export function calculateDailyLateDeduction(lateMinutes: number): number {
  if (!lateMinutes || lateMinutes <= 0) return 0;
  if (lateMinutes <= 10) return 20000;
  const extraTenMinBlocks = Math.ceil((lateMinutes - 10) / 10);
  return 20000 + extraTenMinBlocks * 10000;
}

/**
 * Build dynamic monthly recap rows (`PayrollRecapItem[]`) for all active employees
 * in the current month up to `todayStr`, integrating real-time attendances, approved
 * leave/sick days, overtime minutes, and automatic `Alpa` detection past shift end.
 */
export function buildMonthlyRecapRows(params: {
  users: User[];
  shifts: Shift[];
  holidays: Holiday[];
  attendances: AttendanceRecord[];
  leaveRequests: LeaveRequest[];
  remoteWorkRequests: RemoteWorkRequest[];
  todayStr: string;
  now?: Date;
}): PayrollRecapItem[] {
  const {
    users,
    shifts,
    holidays,
    attendances,
    leaveRequests,
    remoteWorkRequests,
    todayStr,
    now = new Date(),
  } = params;

  const monthStart = `${todayStr.slice(0, 7)}-01`;
  const monthDatesUpToToday = enumerateDateRange(monthStart, todayStr);
  const employees = users.filter((u) => u.role === 'employee' && u.status !== 'inactive');

  return employees.map((emp) => {
    const empMonthDates = monthDatesUpToToday.filter(
      (d) => (!emp.joinDate || d >= emp.joinDate) && isWorkingDayDate(d, holidays)
    );

    const empMonthAtt = attendances.filter(
      (a) => a.userId === emp.id && a.date >= monthStart && a.date <= todayStr && Boolean(a.clockIn)
    );

    const presentDays = empMonthAtt.length;
    const lateDays = empMonthAtt.filter(
      (a) => a.status === 'terlambat' || (a.lateMinutes || 0) > 0
    ).length;
    const onTimeDays = empMonthAtt.filter(
      (a) => a.status !== 'terlambat' && (a.lateMinutes || 0) === 0
    ).length;
    const totalLateMinutes = empMonthAtt.reduce((sum, a) => sum + (a.lateMinutes || 0), 0);
    const totalOvertimeMins = empMonthAtt.reduce((sum, a) => sum + (a.overtimeMinutes || 0), 0);
    const overtimeHours = Number((totalOvertimeMins / 60).toFixed(2));

    let sickDays = 0;
    let leaveDays = 0;
    let alphaDays = 0;

    empMonthDates.forEach((d) => {
      const hasPresent = empMonthAtt.some((a) => a.date === d);
      if (hasPresent) return;

      const approvedLeave = leaveRequests.find(
        (l) =>
          l.userId === emp.id &&
          l.status === 'approved' &&
          l.startDate <= d &&
          l.endDate >= d
      );
      if (approvedLeave) {
        if (approvedLeave.type === 'sakit' || approvedLeave.categoryKind === 'sakit') {
          sickDays++;
        } else {
          leaveDays++;
        }
        return;
      }

      if (
        isEmployeeAlpaOnDate({
          employee: emp,
          dateStr: d,
          todayStr,
          now,
          shifts,
          holidays,
          attendances,
          leaveRequests,
          remoteWorkRequests,
        })
      ) {
        alphaDays++;
      }
    });

    const workDaysCount = Math.max(empMonthDates.length, presentDays + sickDays + leaveDays + alphaDays);
    const basicSalary = emp.basicSalary || 6500000;
    const attendanceAllowance = 0;
    const lateDeduction = empMonthAtt.reduce((sum, a) => {
      const mins = a.lateMinutes > 0 ? a.lateMinutes : a.status === 'terlambat' ? 1 : 0;
      return sum + calculateDailyLateDeduction(mins);
    }, 0);
    const alphaDeduction = alphaDays * 200000;
    const overtimePay = Math.round((totalOvertimeMins / 60) * 100000);
    // Late deductions (minus) and overtime pay (plus) are always calculated independently together
    const netSalaryEstimate = Math.max(
      0,
      basicSalary + overtimePay - lateDeduction - alphaDeduction
    );

    return {
      userId: emp.id,
      nik: emp.nik,
      name: emp.name,
      department: emp.department || 'Operasional',
      position: emp.position || 'Staf Karyawan',
      basicSalary,
      workDaysCount,
      presentDays,
      onTimeDays,
      lateDays,
      totalLateMinutes,
      overtimeHours,
      sickDays,
      leaveDays,
      alphaDays,
      attendanceAllowance,
      lateDeduction,
      alphaDeduction,
      overtimePay,
      netSalaryEstimate,
    };
  });
}
