import React, { useState } from 'react';
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
} from 'lucide-react';
import { useAttendance } from '../context/AttendanceContext';
import { CalendarSyncModal } from '../components/CalendarSyncModal';

export const CalendarView: React.FC = () => {
  const { holidays } = useAttendance();

  const now = new Date();
  const [selectedDay, setSelectedDay] = useState<number>(now.getDate());
  const [currentMonth, setCurrentMonth] = useState<number>(now.getMonth());
  const [currentYear, setCurrentYear] = useState<number>(now.getFullYear());
  const [isSyncModalOpen, setIsSyncModalOpen] = useState(false);

  const monthNames = [
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
  ];

  const yearOptions = [2024, 2025, 2026, 2027, 2028, 2029, 2030];

  const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();
  const safeSelectedDay = Math.min(selectedDay, daysInMonth);

  const handleMonthChange = (nextMonth: number) => {
    const maxDays = new Date(currentYear, nextMonth + 1, 0).getDate();
    setCurrentMonth(nextMonth);
    setSelectedDay((prev) => Math.min(prev, maxDays));
  };

  const handleYearChange = (nextYear: number) => {
    const maxDays = new Date(nextYear, currentMonth + 1, 0).getDate();
    setCurrentYear(nextYear);
    setSelectedDay((prev) => Math.min(prev, maxDays));
  };

  const handlePrevMonth = () => {
    if (currentMonth === 0) {
      const nextY = currentYear - 1;
      const maxDays = new Date(nextY, 12, 0).getDate();
      setCurrentMonth(11);
      setCurrentYear(nextY);
      setSelectedDay((prev) => Math.min(prev, maxDays));
    } else {
      handleMonthChange(currentMonth - 1);
    }
  };

  const handleNextMonth = () => {
    if (currentMonth === 11) {
      const nextY = currentYear + 1;
      const maxDays = new Date(nextY, 1, 0).getDate();
      setCurrentMonth(0);
      setCurrentYear(nextY);
      setSelectedDay((prev) => Math.min(prev, maxDays));
    } else {
      handleMonthChange(currentMonth + 1);
    }
  };

  const firstDayIndex = new Date(currentYear, currentMonth, 1).getDay(); // 0 is Sunday

  const calendarDays: (number | null)[] = [];
  for (let i = 0; i < firstDayIndex; i++) {
    calendarDays.push(null);
  }
  for (let d = 1; d <= daysInMonth; d++) {
    calendarDays.push(d);
  }

  const getHolidaysForDate = (day: number) => {
    const formatted = `${currentYear}-${String(currentMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    return holidays.filter((h) => h.date === formatted);
  };

  const monthPrefix = `${currentYear}-${String(currentMonth + 1).padStart(2, '0')}-`;
  const monthHolidays = holidays
    .filter((h) => h.date.startsWith(monthPrefix))
    .sort((a, b) => a.date.localeCompare(b.date));

  const isToday = (day: number) => {
    const today = new Date();
    return (
      currentYear === today.getFullYear() &&
      currentMonth === today.getMonth() &&
      day === today.getDate()
    );
  };

  const selectedDateObj = new Date(currentYear, currentMonth, safeSelectedDay);
  const selectedDateHolidays = getHolidaysForDate(safeSelectedDay);
  const selectedDayOfWeek = selectedDateObj.getDay();
  const isSelectedWeekend = selectedDayOfWeek === 0 || selectedDayOfWeek === 6;

  return (
    <div className="space-y-4 animate-in fade-in duration-200">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white dark:bg-slate-900 p-4 sm:p-5 rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-xs">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight">
            Kalender
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
            Pemetaan Tanggal Kerja, Hari Libur Nasional &amp; Cuti Bersama (Google Calendar Indonesia)
          </p>
        </div>

        <button
          onClick={() => setIsSyncModalOpen(true)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs shadow-md shadow-indigo-500/25 transition-all cursor-pointer active:scale-95 shrink-0"
        >
          <RefreshCw className="w-4 h-4" />
          <span>Sinkronkan ke Google Calendar (API)</span>
        </button>
      </div>

      {/* Compact Calendar Grid Container */}
      <div className="p-4 sm:p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-3">
        {/* Month Header + Tanggal / Bulan / Tahun Dropdown Selectors */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <h2 className="text-base sm:text-lg font-black text-slate-900 dark:text-white">
              {safeSelectedDay} {monthNames[currentMonth]} {currentYear}
            </h2>
            <span className="text-[11px] font-bold text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-950/60 px-2.5 py-0.5 rounded-md border border-indigo-100 dark:border-indigo-800/60">
              Kalender Kerja {currentYear}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={handlePrevMonth}
              className="p-1.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 transition-colors cursor-pointer"
              title="Bulan Sebelumnya"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            {/* Dropdown Tanggal */}
            <select
              value={safeSelectedDay}
              onChange={(e) => setSelectedDay(Number(e.target.value))}
              aria-label="Pilih Tanggal"
              className="px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 text-xs font-bold font-mono focus:outline-hidden focus:ring-2 focus:ring-indigo-500/30 cursor-pointer"
            >
              {Array.from({ length: daysInMonth }, (_, i) => i + 1).map((d) => (
                <option key={d} value={d}>
                  Tgl {String(d).padStart(2, '0')}
                </option>
              ))}
            </select>

            {/* Dropdown Bulan */}
            <select
              value={currentMonth}
              onChange={(e) => handleMonthChange(Number(e.target.value))}
              aria-label="Pilih Bulan"
              className="px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 text-xs font-bold focus:outline-hidden focus:ring-2 focus:ring-indigo-500/30 cursor-pointer"
            >
              {monthNames.map((mName, idx) => (
                <option key={mName} value={idx}>
                  {mName}
                </option>
              ))}
            </select>

            {/* Dropdown Tahun */}
            <select
              value={currentYear}
              onChange={(e) => handleYearChange(Number(e.target.value))}
              aria-label="Pilih Tahun"
              className="px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 text-xs font-bold font-mono focus:outline-hidden focus:ring-2 focus:ring-indigo-500/30 cursor-pointer"
            >
              {yearOptions.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={handleNextMonth}
              className="p-1.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 transition-colors cursor-pointer"
              title="Bulan Berikutnya"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Selected Date Summary Bar */}
        <div className="px-3.5 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/60 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2">
            <CalendarIcon className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
            <span className="font-bold text-slate-900 dark:text-white">
              {selectedDateObj.toLocaleDateString('id-ID', {
                weekday: 'long',
                day: 'numeric',
                month: 'long',
                year: 'numeric',
              })}
            </span>
          </div>
          <div className="text-[11px] font-bold">
            {selectedDateHolidays.length > 0 ? (
              <span className="text-[#188038] dark:text-emerald-400">
                {selectedDateHolidays.map((h) => h.name).join(' · ')}
              </span>
            ) : isSelectedWeekend ? (
              <span className="text-rose-600 dark:text-rose-400">
                Akhir Pekan (Libur Perusahaan)
              </span>
            ) : (
              <span className="text-emerald-700 dark:text-emerald-400">
                Hari Kerja Perusahaan (Shift Reguler)
              </span>
            )}
          </div>
        </div>

        {/* Days of week header */}
        <div className="grid grid-cols-7 gap-1.5 text-center text-[11px] font-bold text-slate-500 dark:text-slate-400 py-1.5 border-b border-slate-100 dark:border-slate-800">
          <span className="text-rose-600 dark:text-rose-400">Min</span>
          <span>Sen</span>
          <span>Sel</span>
          <span>Rab</span>
          <span>Kam</span>
          <span>Jum</span>
          <span className="text-indigo-600 dark:text-indigo-400">Sab</span>
        </div>

        {/* Compact Calendar days grid */}
        <div className="grid grid-cols-7 gap-1.5">
          {calendarDays.map((day, idx) => {
            if (!day) {
              return (
                <div
                  key={`empty-${idx}`}
                  className="min-h-[68px] sm:min-h-[76px] rounded-xl bg-slate-50/50 dark:bg-slate-800/20 border border-slate-100/50 dark:border-slate-800/40"
                />
              );
            }

            const dayHolidays = getHolidaysForDate(day);
            const hasHoliday = dayHolidays.length > 0;
            const todayActive = isToday(day);
            const isSelected = day === safeSelectedDay;
            const isSunday = idx % 7 === 0;
            const isSaturday = idx % 7 === 6;

            return (
              <button
                type="button"
                key={`day-${day}`}
                onClick={() => setSelectedDay(day)}
                title={
                  hasHoliday
                    ? dayHolidays
                        .map((h) => `${h.name}${h.englishName ? ` (${h.englishName})` : ''}`)
                        .join(' | ')
                    : !isSunday && !isSaturday
                    ? 'Hari Kerja Perusahaan (Shift Reguler)'
                    : 'Akhir Pekan (Libur)'
                }
                className={`min-h-[68px] sm:min-h-[76px] p-1.5 rounded-xl border transition-all flex flex-col justify-between text-left cursor-pointer ${
                  isSelected
                    ? 'border-indigo-600 bg-indigo-50/60 dark:bg-indigo-950/40 ring-2 ring-indigo-500/25'
                    : todayActive
                    ? 'border-indigo-400 bg-indigo-50/30 dark:bg-indigo-950/20'
                    : hasHoliday
                    ? 'border-rose-200 dark:border-rose-800/60 bg-rose-50/40 dark:bg-rose-950/20'
                    : isSunday
                    ? 'border-slate-200/60 dark:border-slate-800/60 bg-rose-50/20 dark:bg-rose-950/10'
                    : 'border-slate-200/70 dark:border-slate-800 bg-white dark:bg-slate-900/60 hover:border-indigo-200 dark:hover:border-indigo-700'
                }`}
              >
                <div className="flex items-center justify-between gap-1 w-full">
                  <span
                    className={`w-5 h-5 rounded-full flex items-center justify-center font-bold text-[11px] font-mono ${
                      isSelected || todayActive
                        ? 'bg-indigo-600 text-white font-black'
                        : isSunday || hasHoliday
                        ? 'text-rose-600 dark:text-rose-400 font-extrabold'
                        : 'text-slate-800 dark:text-slate-200'
                    }`}
                  >
                    {day}
                  </span>

                  {todayActive ? (
                    <span className="hidden sm:inline-block text-[8px] font-black uppercase text-indigo-700 dark:text-indigo-400">
                      Hari Ini
                    </span>
                  ) : !hasHoliday && !isSunday && !isSaturday ? (
                    <span
                      className="w-1.5 h-1.5 rounded-full bg-emerald-500/80 shrink-0"
                      title="Hari Kerja Reguler"
                    />
                  ) : null}
                </div>

                {hasHoliday ? (
                  <div className="mt-1 space-y-0.5 w-full">
                    {dayHolidays.map((h) => (
                      <div key={h.id} className="space-y-0.5">
                        <div className="px-1.5 py-0.5 rounded bg-[#188038] text-white text-[9px] font-bold truncate leading-tight">
                          {h.name}
                        </div>
                        {h.englishName && (
                          <div className="hidden sm:block px-1.5 py-0.5 rounded bg-[#188038]/90 text-white/95 text-[8px] font-semibold truncate leading-tight">
                            {h.englishName}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                ) : null}
              </button>
            );
          })}
        </div>

        {/* Compact Legend + Monthly Holiday Celebration List */}
        <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-4 text-[11px] text-slate-600 dark:text-slate-400">
            <span className="inline-flex items-center gap-1.5 font-medium">
              <span className="w-2 h-2 rounded-full bg-emerald-500" />
              <span>Hari Kerja Operasional (Shift Reguler)</span>
            </span>
            <span className="inline-flex items-center gap-1.5 font-medium">
              <span className="w-3 h-2 rounded bg-[#188038]" />
              <span>Hari Libur Nasional &amp; Cuti Bersama (Google Calendar)</span>
            </span>
            <span className="inline-flex items-center gap-1.5 font-medium">
              <span className="w-2 h-2 rounded-full bg-rose-500" />
              <span>Tanggal Merah / Akhir Pekan</span>
            </span>
          </div>

          {monthHolidays.length > 0 && (
            <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700/60 space-y-1.5">
              <p className="text-[11px] font-black text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                <CalendarIcon className="w-3.5 h-3.5 text-[#188038] dark:text-emerald-400" />
                <span>Daftar Hari Besar &amp; Cuti Bersama — {monthNames[currentMonth]} {currentYear}:</span>
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-1.5">
                {monthHolidays.map((h) => (
                  <div
                    key={h.id}
                    className="flex items-start gap-2 px-2.5 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-700 text-[11px]"
                  >
                    <span className="px-1.5 py-0.5 rounded bg-[#188038] text-white font-mono font-bold text-[10px] shrink-0">
                      {h.date.slice(8, 10)} {monthNames[currentMonth].slice(0, 3)}
                    </span>
                    <div className="min-w-0">
                      <p className="font-bold text-slate-800 dark:text-white leading-tight truncate">
                        {h.name}
                      </p>
                      <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                        {h.englishName ? `${h.englishName} • ` : ''}{h.isCutiBersama ? 'Cuti Bersama' : h.description}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Sync Modal */}
      <CalendarSyncModal
        isOpen={isSyncModalOpen}
        onClose={() => setIsSyncModalOpen(false)}
      />
    </div>
  );
};
