import { User, OfficeLocation, Shift, AttendanceRecord, LeaveRequest, HelpdeskTicket, Holiday, NotificationItem, PayrollRecapItem } from '../types/attendance';

export const INITIAL_OFFICES: OfficeLocation[] = [
  {
    id: 'ofc-jkt-01',
    name: 'Kantor Pusat Jakarta - Cyber 2 Tower',
    code: 'JKT-HQ',
    address: 'Jl. HR Rasuna Said Blok X-5 No. 13, Kuningan, Jakarta Selatan 12950',
    latitude: -6.2238472,
    longitude: 106.8301145,
    radiusMeters: 100,
    isHeadquarters: true,
    isActive: true,
  },
  {
    id: 'ofc-sby-02',
    name: 'Kantor Cabang Surabaya - Pakuwon Tower',
    code: 'SBY-BR1',
    address: 'Jl. Mayjen Sungkono No. 89, Sawahan, Surabaya, Jawa Timur 60256',
    latitude: -7.2891667,
    longitude: 112.7275000,
    radiusMeters: 80,
    isHeadquarters: false,
    isActive: true,
  },
  {
    id: 'ofc-bdg-03',
    name: 'Kantor Cabang Bandung - Dago Hub',
    code: 'BDG-BR2',
    address: 'Jl. Ir. H. Juanda No. 120, Coblong, Bandung, Jawa Barat 40132',
    latitude: -6.8925432,
    longitude: 107.6109432,
    radiusMeters: 75,
    isHeadquarters: false,
    isActive: true,
  },
];

export const INITIAL_SHIFTS: Shift[] = [
  {
    id: 'shift-01',
    name: 'Shift Reguler',
    code: 'SHIFT-REG',
    startTime: '08:00',
    endTime: '17:00',
    gracePeriodMinutes: 15,
    isNightShift: false,
    color: 'emerald',
  },
  {
    id: 'shift-pagi',
    name: 'Shift Pagi',
    code: 'SHIFT-PAGI',
    startTime: '07:00',
    endTime: '15:00',
    gracePeriodMinutes: 15,
    isNightShift: false,
    color: 'amber',
  },
  {
    id: 'shift-02',
    name: 'Shift Siang',
    code: 'SHIFT-SIANG',
    startTime: '13:00',
    endTime: '21:00',
    gracePeriodMinutes: 15,
    isNightShift: false,
    color: 'blue',
  },
  {
    id: 'shift-03',
    name: 'Shift Malam',
    code: 'SHIFT-MALAM',
    startTime: '21:00',
    endTime: '06:00',
    gracePeriodMinutes: 10,
    isNightShift: true,
    color: 'purple',
  },
];

export const INITIAL_USERS: User[] = [];

export const INITIAL_ATTENDANCES: AttendanceRecord[] = [];

export const INITIAL_LEAVES: LeaveRequest[] = [];

export const INITIAL_HELPDESK: HelpdeskTicket[] = [];

export const INDONESIAN_HOLIDAYS_2026: Holiday[] = [
  // === TAHUN 2026 (Sesuai Google Calendar Indonesia) ===
  { id: 'h-2026-01', name: 'Tahun Baru 2026 Masehi', englishName: "New Year's Day", date: '2026-01-01', isCutiBersama: false, description: 'Hari Libur Nasional' },
  { id: 'h-2026-02', name: "Isra Mi'raj Nabi Muhammad SAW", englishName: 'Ascension of the Prophet Muhammad', date: '2026-01-16', isCutiBersama: false, description: 'Peringatan Keagamaan Islam' },
  { id: 'h-2026-03', name: 'Cuti Bersama Tahun Baru Imlek', englishName: 'Chinese New Year Joint Holiday', date: '2026-02-16', isCutiBersama: true, description: 'SKB 3 Menteri Cuti Bersama' },
  { id: 'h-2026-04', name: 'Tahun Baru Imlek 2577 Kongzili', englishName: 'Chinese New Year', date: '2026-02-17', isCutiBersama: false, description: 'Hari Libur Nasional' },
  { id: 'h-2026-05', name: 'Cuti Bersama Hari Suci Nyepi', englishName: 'Nyepi Joint Holiday', date: '2026-03-18', isCutiBersama: true, description: 'SKB 3 Menteri Cuti Bersama' },
  { id: 'h-2026-06', name: 'Hari Suci Nyepi (Tahun Baru Saka 1948)', englishName: "Bali's Day of Silence", date: '2026-03-19', isCutiBersama: false, description: 'Hari Raya Umat Hindu' },
  { id: 'h-2026-07', name: 'Cuti Bersama Idul Fitri 1447 H', englishName: 'Idul Fitri Joint Holiday', date: '2026-03-20', isCutiBersama: true, description: 'SKB 3 Menteri Cuti Bersama' },
  { id: 'h-2026-08', name: 'Hari Raya Idul Fitri 1447 H', englishName: 'Idul Fitri', date: '2026-03-21', isCutiBersama: false, description: '1 Syawal 1447 H' },
  { id: 'h-2026-09', name: 'Hari Raya Idul Fitri Hari Ke-2', englishName: 'Idul Fitri Holiday', date: '2026-03-22', isCutiBersama: false, description: '2 Syawal 1447 H' },
  { id: 'h-2026-10', name: 'Cuti Bersama Idul Fitri 1447 H', englishName: 'Idul Fitri Joint Holiday', date: '2026-03-23', isCutiBersama: true, description: 'SKB 3 Menteri Cuti Bersama' },
  { id: 'h-2026-11', name: 'Cuti Bersama Idul Fitri 1447 H', englishName: 'Idul Fitri Joint Holiday', date: '2026-03-24', isCutiBersama: true, description: 'SKB 3 Menteri Cuti Bersama' },
  { id: 'h-2026-12', name: 'Wafat Yesus Kristus', englishName: 'Good Friday', date: '2026-04-03', isCutiBersama: false, description: 'Jumat Agung' },
  { id: 'h-2026-13', name: 'Hari Kebangkitan Yesus Kristus (Paskah)', englishName: 'Easter Sunday', date: '2026-04-05', isCutiBersama: false, description: 'Hari Raya Paskah' },
  { id: 'h-2026-14', name: 'Hari Buruh Internasional', englishName: 'International Labor Day', date: '2026-05-01', isCutiBersama: false, description: 'May Day' },
  { id: 'h-2026-15', name: 'Kenaikan Yesus Kristus', englishName: 'Ascension of Jesus Christ', date: '2026-05-14', isCutiBersama: false, description: 'Peringatan Keagamaan' },
  { id: 'h-2026-16', name: 'Cuti Bersama Kenaikan Yesus Kristus', englishName: 'Ascension Joint Holiday', date: '2026-05-15', isCutiBersama: true, description: 'SKB 3 Menteri Cuti Bersama' },
  { id: 'h-2026-17', name: 'Hari Raya Idul Adha 1447 H', englishName: 'Idul Adha', date: '2026-05-27', isCutiBersama: false, description: 'Hari Raya Qurban 10 Dzulhijjah' },
  { id: 'h-2026-18', name: 'Cuti Bersama Idul Adha 1447 H', englishName: 'Idul Adha Joint Holiday', date: '2026-05-28', isCutiBersama: true, description: 'SKB 3 Menteri Cuti Bersama' },
  { id: 'h-2026-19', name: 'Hari Raya Waisak 2570 BE', englishName: 'Waisak Day', date: '2026-05-31', isCutiBersama: false, description: 'Hari Raya Umat Buddha' },
  { id: 'h-2026-20', name: 'Hari Lahir Pancasila', englishName: 'Pancasila Day', date: '2026-06-01', isCutiBersama: false, description: 'Hari Libur Nasional' },
  { id: 'h-2026-21', name: 'Tahun Baru Islam 1448 Hijriah', englishName: 'Islamic New Year', date: '2026-06-16', isCutiBersama: false, description: '1 Muharram 1448 H' },
  { id: 'h-2026-22', name: 'Hari Kemerdekaan RI ke-81', englishName: 'Indonesian Independence Day', date: '2026-08-17', isCutiBersama: false, description: 'HUT Proklamasi Kemerdekaan RI' },
  { id: 'h-2026-23', name: 'Maulid Nabi Muhammad SAW', englishName: "Prophet Muhammad's Birthday", date: '2026-08-25', isCutiBersama: false, description: '12 Rabiul Awal 1448 H' },
  { id: 'h-2026-24', name: 'Cuti Bersama Hari Raya Natal', englishName: 'Christmas Joint Holiday', date: '2026-12-24', isCutiBersama: true, description: 'SKB 3 Menteri Cuti Bersama' },
  { id: 'h-2026-25', name: 'Hari Raya Natal', englishName: 'Christmas Day', date: '2026-12-25', isCutiBersama: false, description: 'Kelahiran Yesus Kristus' },

  // === TAHUN 2027 (Sesuai Google Calendar Indonesia) ===
  { id: 'h-2027-01', name: 'Tahun Baru 2027 Masehi', englishName: "New Year's Day", date: '2027-01-01', isCutiBersama: false, description: 'Hari Libur Nasional' },
  { id: 'h-2027-02', name: "Isra Mi'raj Nabi Muhammad SAW", englishName: 'Ascension of the Prophet Muhammad', date: '2027-01-05', isCutiBersama: false, description: '27 Rajab 1448 H' },
  { id: 'h-2027-03', name: 'Tahun Baru Imlek 2578 Kongzili', englishName: 'Chinese New Year', date: '2027-02-06', isCutiBersama: false, description: 'Hari Libur Nasional' },
  { id: 'h-2027-04', name: 'Hari Suci Nyepi (Tahun Baru Saka 1949)', englishName: "Bali's Day of Silence", date: '2027-03-08', isCutiBersama: false, description: 'Hari Raya Umat Hindu' },
  { id: 'h-2027-05', name: 'Cuti Bersama Idul Fitri', englishName: 'Idul Fitri Joint Holiday', date: '2027-03-09', isCutiBersama: true, description: 'Cuti Bersama Lebaran' },
  { id: 'h-2027-06', name: 'Hari Idul Fitri (belum pasti)', englishName: 'Idul Fitri (tentative)', date: '2027-03-10', isCutiBersama: false, description: '1 Syawal 1448 H' },
  { id: 'h-2027-07', name: 'Hari Idul Fitri (belum pasti)', englishName: 'Idul Fitri Holiday (tentative)', date: '2027-03-11', isCutiBersama: false, description: '2 Syawal 1448 H' },
  { id: 'h-2027-08', name: 'Cuti Bersama Idul Fitri', englishName: 'Idul Fitri Joint Holiday', date: '2027-03-12', isCutiBersama: true, description: 'Cuti Bersama Lebaran' },
  { id: 'h-2027-09', name: 'Cuti Bersama Idul Fitri', englishName: 'Idul Fitri Joint Holiday', date: '2027-03-15', isCutiBersama: true, description: 'Cuti Bersama Lebaran' },
  { id: 'h-2027-10', name: 'Cuti Bersama Wafat Isa Almasih', englishName: 'Joint Holiday for Good Friday', date: '2027-03-25', isCutiBersama: true, description: 'Cuti Bersama Paskah' },
  { id: 'h-2027-11', name: 'Wafat Isa Almasih', englishName: 'Good Friday', date: '2027-03-26', isCutiBersama: false, description: 'Jumat Agung' },
  { id: 'h-2027-12', name: 'Hari Paskah', englishName: 'Easter Sunday', date: '2027-03-28', isCutiBersama: false, description: 'Kebangkitan Yesus Kristus' },
  { id: 'h-2027-13', name: 'Hari Buruh Internasional', englishName: 'International Labor Day', date: '2027-05-01', isCutiBersama: false, description: 'May Day' },
  { id: 'h-2027-14', name: 'Kenaikan Yesus Kristus', englishName: 'Ascension of Jesus Christ', date: '2027-05-06', isCutiBersama: false, description: 'Peringatan Keagamaan' },
  { id: 'h-2027-15', name: 'Hari Raya Idul Adha 1448 H', englishName: 'Idul Adha', date: '2027-05-17', isCutiBersama: false, description: 'Hari Raya Qurban' },
  { id: 'h-2027-16', name: 'Hari Raya Waisak 2571 BE', englishName: 'Waisak Day', date: '2027-05-20', isCutiBersama: false, description: 'Hari Raya Umat Buddha' },
  { id: 'h-2027-17', name: 'Hari Lahir Pancasila', englishName: 'Pancasila Day', date: '2027-06-01', isCutiBersama: false, description: 'Hari Libur Nasional' },
  { id: 'h-2027-18', name: 'Tahun Baru Islam 1449 Hijriah', englishName: 'Islamic New Year', date: '2027-06-06', isCutiBersama: false, description: '1 Muharram 1449 H' },
  { id: 'h-2027-19', name: 'Maulid Nabi Muhammad SAW', englishName: "Prophet Muhammad's Birthday", date: '2027-08-15', isCutiBersama: false, description: '12 Rabiul Awal 1449 H' },
  { id: 'h-2027-20', name: 'Hari Kemerdekaan RI ke-82', englishName: 'Indonesian Independence Day', date: '2027-08-17', isCutiBersama: false, description: 'HUT Proklamasi Kemerdekaan RI' },
  { id: 'h-2027-21', name: 'Hari Raya Natal', englishName: 'Christmas Day', date: '2027-12-25', isCutiBersama: false, description: 'Kelahiran Yesus Kristus' },
];

export const INITIAL_NOTIFICATIONS: NotificationItem[] = [];

export const INITIAL_PAYROLL_DATA: PayrollRecapItem[] = [];
