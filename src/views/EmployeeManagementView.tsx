import React, { useState, useMemo, useEffect } from 'react';
import {
  Users,
  Plus,
  Search,
  X,
  ChevronLeft,
  ChevronRight,
  Shield,
  Briefcase,
  UserCheck,
  CheckCircle,
  Building,
  Filter,
  Trash2,
  AlertTriangle,
  CheckSquare,
  Square,
  AlertCircle,
  Pencil,
  Pin,
  Lock,
  Upload,
  RefreshCw,
} from 'lucide-react';
import {
  useAttendance,
  findDuplicateNikUser,
  normalizeNikValue,
  isProtectedManagementUser,
} from '../context/AttendanceContext';
import { User, UserRole, UserStatus } from '../types/attendance';
import { CompanyProfileModal } from '../components/CompanyProfileModal';
import { UserAvatar } from '../components/UserAvatar';
import { processProofPhotoFile } from '../utils/imageUtils';

interface ConfirmModalState {
  isOpen: boolean;
  mode: 'single' | 'bulk' | 'all';
  targetUser?: User;
  count?: number;
}

export const EmployeeManagementView: React.FC = () => {
  const {
    users,
    addUser,
    updateUser,
    deleteUser,
    deleteUsers,
    deleteAllUsers,
    offices,
    shifts,
    refreshRealtimeData,
    showToast,
  } = useAttendance();
  const [isRefreshing, setIsRefreshing] = useState(false);

  const handleRefresh = () => {
    setIsRefreshing(true);
    refreshRealtimeData();
    setTimeout(() => setIsRefreshing(false), 600);
  };

  // 1. Search & Filter State
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | UserRole>('all');
  const [officeFilter, setOfficeFilter] = useState<string>('all');

  // 2. Pagination State
  const [currentPage, setCurrentPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState<number>(5);

  // 3. Multi-Select State
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  // 4. Confirmation Dialog State
  const [confirmModal, setConfirmModal] = useState<ConfirmModalState>({
    isOpen: false,
    mode: 'single',
  });
  const [isCompanyModalOpen, setIsCompanyModalOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  // 5. Add Employee Modal Form State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [nik, setNik] = useState('');
  const [nikWarning, setNikWarning] = useState('');
  const [role, setRole] = useState<UserRole>('employee');
  const [department, setDepartment] = useState('Engineering');
  const [position, setPosition] = useState('Software Engineer');
  const [phone, setPhone] = useState('0812-3344-5566');
  const [officeId, setOfficeId] = useState(offices[0]?.id || '');
  const [shiftId, setShiftId] = useState(shifts[0]?.id || '');

  // 6. Edit Employee / Admin / HRD Modal Form State
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [editName, setEditName] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editNik, setEditNik] = useState('');
  const [editRole, setEditRole] = useState<UserRole>('employee');
  const [editDepartment, setEditDepartment] = useState('');
  const [editPosition, setEditPosition] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editOfficeId, setEditOfficeId] = useState('');
  const [editShiftId, setEditShiftId] = useState('');
  const [editStatus, setEditStatus] = useState<UserStatus>('active');
  const [editPin, setEditPin] = useState('');
  const [editLeaveQuota, setEditLeaveQuota] = useState<number>(12);
  const [editRemainingLeave, setEditRemainingLeave] = useState<number>(12);
  const [editAvatar, setEditAvatar] = useState('');
  const [isProcessingEditAvatar, setIsProcessingEditAvatar] = useState(false);
  const [isSubmittingEdit, setIsSubmittingEdit] = useState(false);

  // Reset to page 1 whenever search query or filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, roleFilter, officeFilter, rowsPerPage]);

  // Clean up selectedIds if deleted users are no longer in users list
  useEffect(() => {
    const existingIds = new Set(users.map((u) => u.id));
    setSelectedIds((prev) => prev.filter((id) => existingIds.has(id)));
  }, [users]);

  // Live duplicate NIK detection for Add & Edit Modals
  const addDuplicateUser = useMemo(
    () => findDuplicateNikUser(users, nik),
    [users, nik]
  );

  const editDuplicateUser = useMemo(
    () => (editingUser ? findDuplicateNikUser(users, editNik, editingUser.id) : undefined),
    [users, editNik, editingUser]
  );

  // Real-time filtering + Pinning Admin (priority 0) & HRD (priority 1) at top
  const filteredUsers = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    const matched = users.filter((u) => {
      // 1. Search filter: Nama, ID Karyawan (NIK/id), Role
      if (query) {
        const matchName = (u.name || '').toLowerCase().includes(query);
        const matchNik = (u.nik || '').toLowerCase().includes(query);
        const matchId = (u.id || '').toLowerCase().includes(query);
        const matchRoleRaw = (u.role || '').toLowerCase().includes(query);
        const matchRoleIndo =
          (u.role === 'admin' && ('admin'.includes(query) || 'admin sistem'.includes(query))) ||
          (u.role === 'manager' && ('manajer'.includes(query) || 'manager'.includes(query) || 'hrd'.includes(query))) ||
          (u.role === 'employee' && ('karyawan'.includes(query) || 'employee'.includes(query) || 'pegawai'.includes(query)));
        const matchDept = (u.department || '').toLowerCase().includes(query);

        if (!matchName && !matchNik && !matchId && !matchRoleRaw && !matchRoleIndo && !matchDept) {
          return false;
        }
      }

      // 2. Role filter dropdown
      if (roleFilter !== 'all' && u.role !== roleFilter) {
        return false;
      }

      // 3. Office filter dropdown
      if (officeFilter !== 'all' && u.officeId !== officeFilter) {
        return false;
      }

      return true;
    });

    const rolePriority = (r: UserRole) => (r === 'admin' ? 0 : r === 'manager' ? 1 : 2);
    return [...matched].sort((a, b) => rolePriority(a.role) - rolePriority(b.role));
  }, [users, searchQuery, roleFilter, officeFilter]);

  // Separate pinned Admin (usr-admin-1) & HRD (usr-hrd-1) so only those 2 remain pinned at top
  const pinnedManagementUsers = useMemo(() => {
    if (roleFilter !== 'all') return [];
    return filteredUsers.filter((u) => isProtectedManagementUser(u));
  }, [filteredUsers, roleFilter]);

  const paginatableUsers = useMemo(() => {
    if (roleFilter !== 'all') return filteredUsers;
    return filteredUsers.filter((u) => !isProtectedManagementUser(u));
  }, [filteredUsers, roleFilter]);

  // Pagination calculations
  const totalItems = filteredUsers.length;
  const totalPaginatable = paginatableUsers.length;
  const totalPages = Math.max(1, Math.ceil(totalPaginatable / rowsPerPage));
  const validCurrentPage = Math.min(currentPage, totalPages);

  const startIndex = (validCurrentPage - 1) * rowsPerPage;
  const endIndex = Math.min(startIndex + rowsPerPage, totalPaginatable);
  const paginatedRegularUsers = paginatableUsers.slice(startIndex, endIndex);
  const paginatedUsers = useMemo(
    () => [...pinnedManagementUsers, ...paginatedRegularUsers],
    [pinnedManagementUsers, paginatedRegularUsers]
  );

  // Deletable (non-Admin/non-HRD) users for bulk/all delete protections
  const deletableUsers = useMemo(
    () => users.filter((u) => !isProtectedManagementUser(u)),
    [users]
  );

  const selectablePageUsers = useMemo(
    () => paginatedUsers.filter((u) => !isProtectedManagementUser(u)),
    [paginatedUsers]
  );

  // Multi-select calculations for current active page (excluding protected Admin & HRD)
  const isAllPageSelected =
    selectablePageUsers.length > 0 &&
    selectablePageUsers.every((u) => selectedIds.includes(u.id));

  const isSomePageSelected =
    selectablePageUsers.some((u) => selectedIds.includes(u.id)) && !isAllPageSelected;

  const toggleSelectAllPage = () => {
    if (isAllPageSelected) {
      // Uncheck all deletable rows on current page
      const pageIds = new Set(selectablePageUsers.map((u) => u.id));
      setSelectedIds((prev) => prev.filter((id) => !pageIds.has(id)));
    } else {
      // Check all deletable rows on current page
      const newIds = new Set([...selectedIds, ...selectablePageUsers.map((u) => u.id)]);
      setSelectedIds(Array.from(newIds));
    }
  };

  const toggleSelectUser = (userId: string) => {
    const target = users.find((u) => u.id === userId);
    if (isProtectedManagementUser(target)) return;
    setSelectedIds((prev) =>
      prev.includes(userId) ? prev.filter((id) => id !== userId) : [...prev, userId]
    );
  };

  const handlePrevPage = () => {
    if (validCurrentPage > 1) {
      setCurrentPage((prev) => prev - 1);
    }
  };

  const handleNextPage = () => {
    if (validCurrentPage < totalPages) {
      setCurrentPage((prev) => prev + 1);
    }
  };

  const handleClearSearch = () => {
    setSearchQuery('');
    setRoleFilter('all');
    setOfficeFilter('all');
  };

  // Trigger Confirmation Dialogs
  const handleRequestDeleteSingle = (user: User) => {
    if (isProtectedManagementUser(user)) {
      showToast(
        'Akun Dilindungi',
        'Akun Admin dan HRD tidak dapat dihapus, hanya dapat diedit.',
        'warning'
      );
      return;
    }
    setConfirmModal({
      isOpen: true,
      mode: 'single',
      targetUser: user,
    });
  };

  const handleRequestDeleteBulk = () => {
    if (selectedIds.length === 0) return;
    setConfirmModal({
      isOpen: true,
      mode: 'bulk',
      count: selectedIds.length,
    });
  };

  const handleRequestDeleteAll = () => {
    if (deletableUsers.length === 0) {
      showToast(
        'Akun Dilindungi',
        'Tidak ada akun karyawan yang dapat dihapus. Akun Admin dan HRD tetap dipertahankan.',
        'info'
      );
      return;
    }
    setConfirmModal({
      isOpen: true,
      mode: 'all',
      count: deletableUsers.length,
    });
  };

  // Execution after confirmation
  const handleExecuteDelete = async () => {
    setIsDeleting(true);
    try {
      if (confirmModal.mode === 'single' && confirmModal.targetUser) {
        const target = confirmModal.targetUser;
        await deleteUser(target.id);
        setSelectedIds((prev) => prev.filter((id) => id !== target.id));
        showToast(
          'Karyawan Dihapus',
          `Data pegawai ${target.name} (${target.nik}) berhasil dihapus dari Firestore.`,
          'info'
        );
      } else if (confirmModal.mode === 'bulk') {
        const count = selectedIds.length;
        await deleteUsers(selectedIds);
        setSelectedIds([]);
        showToast(
          'Hapus Massal Berhasil',
          `${count} data karyawan terpilih telah dihapus dari sistem.`,
          'info'
        );
      } else if (confirmModal.mode === 'all') {
        const count = deletableUsers.length;
        await deleteAllUsers();
        setSelectedIds([]);
        showToast(
          'Seluruh Data Karyawan Dihapus',
          `${count} data karyawan telah dihapus. Akun Admin & HRD tetap dipertahankan.`,
          'info'
        );
      }
    } catch (err) {
      console.error('Delete error:', err);
      showToast('Gagal Menghapus', 'Terjadi kesalahan saat memproses penghapusan.', 'warning');
    } finally {
      setIsDeleting(false);
      setConfirmModal({ isOpen: false, mode: 'single' });
    }
  };

  // Handle Add New Employee (Saved directly to Firestore collection "employees")
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim() || !nik.trim()) {
      showToast('Form Belum Lengkap', 'Nama, Email, dan NIK wajib diisi.', 'warning');
      return;
    }

    if (!/^\d+$/.test(nik.trim())) {
      setNikWarning('Wajib angka! NIK hanya boleh diisi angka (0-9). Huruf atau simbol tidak diperbolehkan.');
      showToast('Wajib Angka', 'NIK wajib diisi menggunakan angka saja (0-9).', 'warning');
      return;
    }

    if (!normalizeNikValue(nik)) {
      showToast('NIK Tidak Valid', 'Wajib angka! NIK harus berisi angka yang valid.', 'warning');
      return;
    }

    if (addDuplicateUser) {
      showToast(
        'NIK Sudah Terdaftar',
        `NIK "${nik.trim()}" sudah digunakan oleh ${addDuplicateUser.name}. NIK tidak diperbolehkan sama.`,
        'error'
      );
      return;
    }

    setIsSubmitting(true);
    try {
      await addUser({
        nik: nik.trim(),
        name: name.trim(),
        email: email.trim(),
        role: 'employee',
        department,
        position,
        phone,
        avatar: '',
        officeId: officeId || offices[0]?.id || '',
        shiftId: shiftId || shifts[0]?.id || '',
        annualLeaveQuota: 12,
        remainingLeave: 12,
        status: 'active',
        basicSalary: 8500000,
        joinDate: new Date().toISOString().substring(0, 10),
      });

      setIsModalOpen(false);
      setName('');
      setEmail('');
      setNik('');
      setNikWarning('');
    } catch (err: any) {
      console.error('Failed to add employee:', err);
      showToast('Gagal Menyimpan', err?.message || 'Terjadi kesalahan saat menyimpan data pegawai.', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Handle Open & Save Edit Employee / Admin / HRD
  const handleOpenEdit = (userToEdit: User) => {
    setEditingUser(userToEdit);
    setEditName(userToEdit.name || '');
    setEditEmail(userToEdit.email || '');
    setEditNik(userToEdit.nik || '');
    setEditRole(userToEdit.role || 'employee');
    setEditDepartment(userToEdit.department || '');
    setEditPosition(userToEdit.position || '');
    setEditPhone(userToEdit.phone || '');
    setEditOfficeId(userToEdit.officeId || offices[0]?.id || 'ofc-jkt-01');
    setEditShiftId(userToEdit.shiftId || shifts[0]?.id || 'shift-01');
    setEditStatus(userToEdit.status || 'active');
    setEditPin(userToEdit.pin || '');
    setEditLeaveQuota(userToEdit.annualLeaveQuota ?? 12);
    setEditRemainingLeave(userToEdit.remainingLeave ?? 12);
    setEditAvatar(userToEdit.avatar || '');
  };

  const handleCloseEdit = () => {
    setEditingUser(null);
  };

  const handleEditAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsProcessingEditAvatar(true);
    try {
      const compressed = await processProofPhotoFile(file);
      setEditAvatar(compressed);
    } catch (err: any) {
      showToast('Gagal Memproses Foto', err?.message || 'Format gambar tidak valid.', 'warning');
    } finally {
      setIsProcessingEditAvatar(false);
      e.target.value = '';
    }
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;
    if (!editName.trim() || !editNik.trim() || !editEmail.trim()) {
      showToast('Form Belum Lengkap', 'Nama, NIK, dan Email wajib diisi.', 'warning');
      return;
    }

    if (editDuplicateUser) {
      showToast(
        'NIK Sudah Terdaftar',
        `NIK "${editNik.trim()}" sudah digunakan oleh ${editDuplicateUser.name}. NIK tidak diperbolehkan sama.`,
        'error'
      );
      return;
    }

    setIsSubmittingEdit(true);
    try {
      const updatedFields: Partial<User> = {
        name: editName.trim(),
        nik: editNik.trim(),
        email: editEmail.trim(),
        role: editRole,
        department: editDepartment.trim(),
        position: editPosition.trim(),
        phone: editPhone.trim(),
        officeId: editOfficeId,
        shiftId: editShiftId,
        status: editStatus,
        pin: editPin.trim() || editingUser.pin || '1234',
        annualLeaveQuota: Number(editLeaveQuota) || 12,
        remainingLeave: Number(editRemainingLeave) || 12,
        avatar: editAvatar,
      };

      const res = updateUser(editingUser.id, updatedFields);
      if (res && !res.success) {
        return;
      }
      setEditingUser(null);
      showToast(
        'Data Pegawai Berhasil Diperbarui',
        `Perubahan data ${updatedFields.name} (${updatedFields.role?.toUpperCase()}) telah disimpan.`,
        'success'
      );
    } catch (err) {
      console.error('Error saving user edit:', err);
      showToast('Gagal Menyimpan', 'Terjadi kesalahan saat memperbarui data pegawai.', 'error');
    } finally {
      setIsSubmittingEdit(false);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-200 pb-12">
      {/* 1. Header & Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white dark:bg-slate-900 p-5 rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-xs">
        <div>
          <div className="flex items-center gap-2 mb-1.5">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 text-[11px] font-bold border border-indigo-200/60 dark:border-indigo-800/60">
              <Users className="w-3.5 h-3.5" />
              <span>SIPRES Human Resource Suite</span>
            </span>
            <span className="text-[11px] text-slate-400 font-mono font-medium">
              Total {users.length} Akun Terdaftar
            </span>
          </div>
          <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight">
            Manajemen Karyawan & Akun Pengguna
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 font-medium mt-0.5">
            Kelola Master Data Pegawai, Hak Akses Role, Penugasan Kantor, Multi-Select, dan Penghapusan Data.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto shrink-0">
          {/* Tombol Refresh Data Pegawai */}
          <button
            type="button"
            onClick={handleRefresh}
            disabled={isRefreshing}
            title="Muat ulang data pegawai real-time"
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-2xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 active:scale-95 text-slate-800 dark:text-slate-100 font-bold text-xs border border-slate-200 dark:border-slate-700 transition-all cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400 ${isRefreshing ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>

          {/* Tombol Edit Nama PT & Website */}
          <button
            type="button"
            onClick={() => setIsCompanyModalOpen(true)}
            title="Ubah Nama PT, Website, dan Alamat untuk Kop Surat Cetak PDF"
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-2xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 active:scale-95 text-slate-800 dark:text-slate-100 font-bold text-xs border border-slate-200 dark:border-slate-700 transition-all cursor-pointer"
          >
            <Building className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
            <span>Edit PT &amp; Web</span>
          </button>

          {/* Tombol Hapus Semua Data Karyawan (Admin & HRD tetap dipertahankan) */}
          {deletableUsers.length > 0 && (
            <button
              onClick={handleRequestDeleteAll}
              title="Hapus seluruh data karyawan (Admin & HRD tetap dilindungi)"
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-2xl bg-rose-600 hover:bg-rose-700 active:scale-95 text-white font-bold text-xs shadow-md shadow-rose-500/20 transition-all cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
              <span>Hapus Semua Karyawan</span>
            </button>
          )}

          {/* Tombol Tambah Karyawan Baru */}
          <button
            onClick={() => setIsModalOpen(true)}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl bg-indigo-600 hover:bg-indigo-700 active:scale-95 text-white font-bold text-xs shadow-md shadow-indigo-500/25 transition-all"
          >
            <Plus className="w-4 h-4" />
            <span>Tambah Karyawan Baru</span>
          </button>
        </div>
      </div>

      {/* 2. Enterprise Table Container */}
      <div className="p-5 sm:p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-4 transition-colors duration-200">
        
        {/* FITUR PENCARIAN & ACTION TOOLBAR (Termasuk Tombol "Hapus Terpilih") */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
          
          {/* Search Bar Real-time */}
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari berdasarkan Nama, ID Karyawan (NIK), atau Role..."
              className="w-full pl-10 pr-9 py-2 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-0.5 rounded-full"
                title="Hapus kata kunci"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Action Toolbar: Tombol "Hapus Terpilih (X)", Filter Role, dan Filter Cabang */}
          <div className="flex flex-wrap items-center gap-2 text-xs">
            
            {/* Tombol Hapus Terpilih (Muncul jika ada baris yang di-checklist) */}
            {selectedIds.length > 0 && (
              <button
                onClick={handleRequestDeleteBulk}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-300 border border-rose-200 dark:border-rose-800 hover:bg-rose-100 dark:hover:bg-rose-900/60 font-bold text-xs shadow-2xs transition-all animate-in fade-in zoom-in-95 duration-150"
              >
                <Trash2 className="w-3.5 h-3.5 text-rose-500" />
                <span>Hapus Terpilih ({selectedIds.length})</span>
              </button>
            )}

            {/* Filter Role */}
            <div className="flex items-center gap-1.5 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700">
              <Filter className="w-3.5 h-3.5 text-slate-400" />
              <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">Role:</span>
              <select
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value as any)}
                className="bg-transparent text-xs font-bold text-slate-800 dark:text-slate-200 focus:outline-hidden cursor-pointer"
              >
                <option value="all" className="dark:bg-slate-900">Semua Role</option>
                <option value="employee" className="dark:bg-slate-900">Karyawan</option>
                <option value="manager" className="dark:bg-slate-900">Manajer / HRD</option>
                <option value="admin" className="dark:bg-slate-900">Admin Sistem</option>
              </select>
            </div>

            {/* Filter Cabang */}
            <div className="hidden sm:flex items-center gap-1.5 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700">
              <Building className="w-3.5 h-3.5 text-slate-400" />
              <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">Kantor:</span>
              <select
                value={officeFilter}
                onChange={(e) => setOfficeFilter(e.target.value)}
                className="bg-transparent text-xs font-bold text-slate-800 dark:text-slate-200 focus:outline-hidden cursor-pointer max-w-[130px] truncate"
              >
                <option value="all" className="dark:bg-slate-900">Semua Cabang</option>
                {offices.map((o) => (
                  <option key={o.id} value={o.id} className="dark:bg-slate-900">
                    {o.name.split(' - ')[0]}
                  </option>
                ))}
              </select>
            </div>

            {/* Rows Per Page Selector */}
            <div className="flex items-center gap-1.5 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 ml-auto sm:ml-0">
              <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">Tampilkan:</span>
              <select
                value={rowsPerPage}
                onChange={(e) => setRowsPerPage(Number(e.target.value))}
                className="bg-transparent text-xs font-bold text-slate-800 dark:text-slate-200 focus:outline-hidden cursor-pointer"
              >
                <option value={5} className="dark:bg-slate-900">5 baris</option>
                <option value={10} className="dark:bg-slate-900">10 baris</option>
                <option value={20} className="dark:bg-slate-900">20 baris</option>
                <option value={25} className="dark:bg-slate-900">25 baris</option>
                <option value={50} className="dark:bg-slate-900">50 baris</option>
              </select>
            </div>
          </div>
        </div>

        {/* 3. TABEL DATA DENGAN CHECKBOX MULTI-SELECT & AKSI INDIVIDU */}
        <div className="border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50/80 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300 font-bold border-b border-slate-200 dark:border-slate-800 whitespace-nowrap text-[11px] uppercase tracking-wider">
                
                {/* Kolom Checkbox "Select All" di Header Tabel */}
                <th className="p-3.5 w-12 text-center">
                  <div className="flex items-center justify-center">
                    <input
                      type="checkbox"
                      checked={isAllPageSelected}
                      disabled={selectablePageUsers.length === 0}
                      ref={(el) => {
                        if (el) el.indeterminate = isSomePageSelected;
                      }}
                      onChange={toggleSelectAllPage}
                      title="Pilih Semua Baris Karyawan di Halaman Ini (Admin & HRD tidak ikut terhapus)"
                      aria-label="Select All"
                      className="w-4 h-4 rounded-md border-slate-300 dark:border-slate-600 text-indigo-600 focus:ring-indigo-500 focus:ring-offset-0 cursor-pointer accent-indigo-600 disabled:opacity-40 disabled:cursor-not-allowed"
                    />
                  </div>
                </th>

                <th className="p-3.5">Karyawan</th>
                <th className="p-3.5">ID Karyawan (NIK)</th>
                <th className="p-3.5">Peran (Role)</th>
                <th className="p-3.5">Departemen & Jabatan</th>
                <th className="p-3.5">Cabang Kantor</th>
                <th className="p-3.5">Shift Kerja</th>
                <th className="p-3.5">Sisa Cuti</th>
                <th className="p-3.5 text-center">Status</th>

                {/* Kolom Paling Kanan: Aksi Individu */}
                <th className="p-3.5 text-center w-24">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 whitespace-nowrap">
              {paginatedUsers.length > 0 ? (
                paginatedUsers.map((u) => {
                  const ofc = offices.find((o) => o.id === u.officeId);
                  const shf = shifts.find((s) => s.id === u.shiftId);
                  const isSelected = selectedIds.includes(u.id);
                  const isPinnedMgmt = u.role === 'admin' || u.role === 'manager';

                  return (
                    <tr
                      key={u.id}
                      className={`transition-colors group ${
                        u.role === 'admin'
                          ? 'border-l-4 border-l-purple-500'
                          : u.role === 'manager'
                          ? 'border-l-4 border-l-amber-500'
                          : ''
                      } ${
                        isSelected
                          ? 'bg-indigo-50/60 dark:bg-indigo-950/40'
                          : u.role === 'admin'
                          ? 'bg-purple-50/35 dark:bg-purple-950/20 hover:bg-purple-50/60 dark:hover:bg-purple-950/35'
                          : u.role === 'manager'
                          ? 'bg-amber-50/35 dark:bg-amber-950/20 hover:bg-amber-50/60 dark:hover:bg-amber-950/35'
                          : 'hover:bg-slate-50/70 dark:hover:bg-slate-800/40'
                      }`}
                    >
                      {/* Kolom Checkbox Per Baris (Dinonaktifkan untuk Admin & HRD) */}
                      <td className="p-3.5 text-center">
                        <div className="flex items-center justify-center">
                          {isProtectedManagementUser(u) ? (
                            <span
                              title="Akun Admin & HRD tidak dapat dihapus (hanya dapat diedit)"
                              className="inline-flex items-center justify-center w-6 h-6 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-500"
                            >
                              <Lock className="w-3.5 h-3.5" />
                            </span>
                          ) : (
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={() => toggleSelectUser(u.id)}
                              title={`Pilih ${u.name}`}
                              aria-label={`Select ${u.name}`}
                              className="w-4 h-4 rounded-md border-slate-300 dark:border-slate-600 text-indigo-600 focus:ring-indigo-500 focus:ring-offset-0 cursor-pointer accent-indigo-600"
                            />
                          )}
                        </div>
                      </td>

                      {/* Nama & Email Pegawai */}
                      <td className="p-3.5">
                        <div className="flex items-center gap-3">
                          <UserAvatar
                            src={u.avatar}
                            alt={u.name}
                            className="w-9 h-9 rounded-xl ring-1 ring-slate-200 dark:ring-slate-700"
                          />
                          <div>
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <p className="font-bold text-slate-900 dark:text-white group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
                                {u.name}
                              </p>
                              {isPinnedMgmt && (
                                <span
                                  className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md text-[9px] font-extrabold uppercase tracking-wide border ${
                                    u.role === 'admin'
                                      ? 'bg-purple-100/90 dark:bg-purple-950/80 text-purple-700 dark:text-purple-300 border-purple-200 dark:border-purple-800'
                                      : 'bg-amber-100/90 dark:bg-amber-950/80 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800'
                                  }`}
                                  title="Akun manajemen disematkan di atas tabel"
                                >
                                  <Pin className="w-2.5 h-2.5" />
                                  <span>Disematkan</span>
                                </span>
                              )}
                            </div>
                            <p className="text-[10px] text-slate-400 dark:text-slate-500 font-medium">
                              {u.email}
                            </p>
                          </div>
                        </div>
                      </td>

                      {/* ID Karyawan (NIK) */}
                      <td className="p-3.5 font-mono font-bold text-slate-700 dark:text-slate-300">
                        <span className="px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px]">
                          {u.nik || u.id}
                        </span>
                      </td>

                      {/* Peran (Role) */}
                      <td className="p-3.5">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-extrabold uppercase tracking-wide border ${
                            u.role === 'admin'
                              ? 'bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 border-purple-200 dark:border-purple-800'
                              : u.role === 'manager'
                              ? 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800'
                              : 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                          }`}
                        >
                          {u.role === 'admin' && <Shield className="w-3 h-3" />}
                          {u.role === 'manager' && <Briefcase className="w-3 h-3" />}
                          {u.role === 'employee' && <UserCheck className="w-3 h-3" />}
                          <span>
                            {u.role === 'admin'
                              ? 'Admin Sistem'
                              : u.role === 'manager'
                              ? 'Manajer HRD'
                              : 'Karyawan'}
                          </span>
                        </span>
                      </td>

                      {/* Departemen & Jabatan */}
                      <td className="p-3.5">
                        <p className="font-bold text-slate-800 dark:text-slate-200">{u.department}</p>
                        <p className="text-[10px] text-slate-500 dark:text-slate-400 font-medium">{u.position}</p>
                      </td>

                      {/* Cabang Kantor */}
                      <td className="p-3.5 text-slate-700 dark:text-slate-300 font-medium">
                        <div className="flex items-center gap-1.5">
                          <Building className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <span className="truncate max-w-[150px]">{ofc?.name.split(' - ')[0] || 'Kantor Pusat'}</span>
                        </div>
                      </td>

                      {/* Shift Kerja */}
                      <td className="p-3.5">
                        <span className="inline-block px-2 py-0.5 rounded-lg bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 font-semibold border border-indigo-200/50 dark:border-indigo-800/50 text-[11px]">
                          {shf?.name || 'Shift Reguler'}
                        </span>
                      </td>

                      {/* Sisa Cuti */}
                      <td className="p-3.5 font-mono font-bold text-slate-900 dark:text-slate-100">
                        <span className="text-emerald-600 dark:text-emerald-400">{u.remainingLeave}</span>
                        <span className="text-slate-400 text-[10px]"> / {u.annualLeaveQuota} Hari</span>
                      </td>

                      {/* Status */}
                      <td className="p-3.5 text-center">
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200/60 dark:border-emerald-800/60">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                          Aktif
                        </span>
                      </td>

                      {/* AKSI INDIVIDU: Tombol Edit & Hapus (Admin & HRD hanya bisa diedit) */}
                      <td className="p-3.5 text-center">
                        <div className="flex items-center justify-center gap-1">
                          <button
                            onClick={() => handleOpenEdit(u)}
                            title={`Edit data ${u.name} (${u.role.toUpperCase()})`}
                            className="p-1.5 rounded-xl text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/60 transition-colors inline-flex items-center justify-center group/btn cursor-pointer"
                          >
                            <Pencil className="w-4 h-4 group-hover/btn:scale-110 transition-transform" />
                          </button>
                          {!isProtectedManagementUser(u) && (
                            <button
                              onClick={() => handleRequestDeleteSingle(u)}
                              title={`Hapus data ${u.name}`}
                              className="p-1.5 rounded-xl text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/60 transition-colors inline-flex items-center justify-center group/btn cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4 group-hover/btn:scale-110 transition-transform" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              ) : (
                /* Empty Search Result State */
                <tr>
                  <td colSpan={10} className="p-8 text-center">
                    <div className="max-w-xs mx-auto space-y-3">
                      <div className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-400 flex items-center justify-center mx-auto">
                        <Search className="w-6 h-6" />
                      </div>
                      <div className="space-y-1">
                        <p className="text-xs font-bold text-slate-900 dark:text-white">
                          {searchQuery ? 'Tidak Ada Karyawan Ditemukan' : 'Belum Ada Karyawan Terdaftar'}
                        </p>
                        <p className="text-[11px] text-slate-400 dark:text-slate-500">
                          {searchQuery ? (
                            <>Tidak ada data karyawan yang cocok dengan kata kunci &ldquo;<strong className="text-slate-700 dark:text-slate-300">{searchQuery}</strong>&rdquo;.</>
                          ) : (
                            'Sistem siap didemonstrasikan dari awal. Daftarkan karyawan baru via form registrasi depan atau klik tombol "+ Tambah Karyawan" di atas.'
                          )}
                        </p>
                      </div>
                      {searchQuery ? (
                        <button
                          onClick={handleClearSearch}
                          className="px-3.5 py-1.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 font-bold text-xs hover:bg-indigo-100 transition-colors inline-flex items-center gap-1.5"
                        >
                          <X className="w-3.5 h-3.5" />
                          <span>Reset Pencarian & Filter</span>
                        </button>
                      ) : (
                        <button
                          onClick={() => setIsModalOpen(true)}
                          className="px-3.5 py-1.5 rounded-xl bg-indigo-600 text-white font-bold text-xs hover:bg-indigo-700 transition-colors inline-flex items-center gap-1.5 shadow-sm"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Tambah Karyawan Pertama</span>
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* 4. SISTEM PAGINATION CONTROLS */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs">
          {/* Summary Information */}
          <div className="text-slate-500 dark:text-slate-400 font-medium flex flex-wrap items-center gap-2">
            {totalItems > 0 ? (
              <span>
                {roleFilter === 'all' && pinnedManagementUsers.length > 0 ? (
                  <>
                    <strong className="text-indigo-600 dark:text-indigo-400 font-mono">
                      {pinnedManagementUsers.length} disematkan (Admin &amp; HRD)
                    </strong>
                    {totalPaginatable > 0 && (
                      <>
                        {' · '}Menampilkan <strong className="text-slate-900 dark:text-white font-mono">{startIndex + 1}</strong> - <strong className="text-slate-900 dark:text-white font-mono">{endIndex}</strong> dari <strong className="text-slate-900 dark:text-white font-mono">{totalPaginatable}</strong> karyawan
                      </>
                    )}
                  </>
                ) : (
                  <>
                    Menampilkan <strong className="text-slate-900 dark:text-white font-mono">{startIndex + 1}</strong> - <strong className="text-slate-900 dark:text-white font-mono">{endIndex}</strong> dari <strong className="text-slate-900 dark:text-white font-mono">{totalItems}</strong> karyawan
                  </>
                )}
              </span>
            ) : (
              <span>0 data karyawan</span>
            )}
            {selectedIds.length > 0 && (
              <span className="text-[11px] font-bold text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/60 px-2 py-0.5 rounded-md">
                ({selectedIds.length} dipilih)
              </span>
            )}
          </div>

          {/* Navigation Controls (Previous, Page 1 of X, Next) */}
          <div className="flex items-center gap-2 self-end sm:self-auto">
            {/* Tombol Previous */}
            <button
              onClick={handlePrevPage}
              disabled={validCurrentPage <= 1}
              className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border text-xs font-bold transition-all ${
                validCurrentPage <= 1
                  ? 'border-slate-200 dark:border-slate-800 text-slate-300 dark:text-slate-600 cursor-not-allowed bg-slate-50/50 dark:bg-slate-800/30'
                  : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 active:scale-95 shadow-2xs'
              }`}
            >
              <ChevronLeft className="w-4 h-4" />
              <span>Previous</span>
            </button>

            {/* Informasi Halaman: "Page 1 of X" */}
            <div className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 font-bold text-xs select-none">
              <span>Page </span>
              <span className="font-mono text-indigo-600 dark:text-indigo-400">{validCurrentPage}</span>
              <span> of </span>
              <span className="font-mono">{totalPages}</span>
            </div>

            {/* Tombol Next */}
            <button
              onClick={handleNextPage}
              disabled={validCurrentPage >= totalPages}
              className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border text-xs font-bold transition-all ${
                validCurrentPage >= totalPages
                  ? 'border-slate-200 dark:border-slate-800 text-slate-300 dark:text-slate-600 cursor-not-allowed bg-slate-50/50 dark:bg-slate-800/30'
                  : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 active:scale-95 shadow-2xs'
              }`}
            >
              <span>Next</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* 5. MODAL / DIALOG KONFIRMASI PENGHAPUSAN (WAJIB SEBELUM EKSEKUSI) */}
      {confirmModal.isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="relative w-full max-w-md bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden my-auto animate-in zoom-in-95 duration-200 p-6 space-y-5">
            
            {/* Warning Icon Badge */}
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200/80 dark:border-rose-900/60 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-base font-black text-slate-900 dark:text-white">
                  Konfirmasi Penghapusan Data
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Tindakan ini akan menghapus data dari Firestore.
                </p>
              </div>
            </div>

            {/* Description Text */}
            <div className="p-4 rounded-2xl bg-rose-50/60 dark:bg-rose-950/30 border border-rose-100 dark:border-rose-900/40 text-xs text-slate-700 dark:text-slate-300 space-y-2">
              <p className="font-bold text-rose-800 dark:text-rose-300 text-sm">
                Apakah Anda yakin ingin menghapus data ini?
              </p>

              {confirmModal.mode === 'single' && confirmModal.targetUser && (
                <div className="bg-white dark:bg-slate-800/80 p-3 rounded-xl border border-rose-200/60 dark:border-rose-800/40 space-y-1">
                  <p className="font-extrabold text-slate-900 dark:text-white">
                    {confirmModal.targetUser.name}
                  </p>
                  <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                    NIK: {confirmModal.targetUser.nik} • Role: {confirmModal.targetUser.role.toUpperCase()}
                  </p>
                  <p className="text-[10px] text-slate-400">
                    Departemen: {confirmModal.targetUser.department}
                  </p>
                </div>
              )}

              {confirmModal.mode === 'bulk' && (
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  Sebanyak <strong className="text-rose-600 dark:text-rose-400 font-bold">{confirmModal.count} data karyawan terpilih</strong> akan dihapus permanen dari sistem.
                </p>
              )}

              {confirmModal.mode === 'all' && (
                <p className="text-xs text-rose-700 dark:text-rose-300 font-semibold">
                  PERINGATAN: Seluruh <strong className="font-bold">{confirmModal.count} data karyawan</strong> akan dihapus permanen. Akun Admin &amp; HRD tetap dipertahankan.
                </p>
              )}
            </div>

            {/* Modal Action Buttons */}
            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setConfirmModal({ isOpen: false, mode: 'single' })}
                disabled={isDeleting}
                className="px-4 py-2.5 rounded-2xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-bold transition-colors"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleExecuteDelete}
                disabled={isDeleting}
                className="px-5 py-2.5 rounded-2xl bg-rose-600 hover:bg-rose-700 active:scale-95 text-white text-xs font-bold shadow-md shadow-rose-500/25 transition-all inline-flex items-center gap-1.5"
              >
                {isDeleting ? (
                  <>
                    <span className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    <span>Menghapus...</span>
                  </>
                ) : (
                  <>
                    <Trash2 className="w-4 h-4" />
                    <span>Ya, Hapus Data</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 6. MODAL FORM: TAMBAH KARYAWAN BARU */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto animate-in fade-in duration-200">
          <div className="relative w-full max-w-lg bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden my-auto animate-in zoom-in-95 duration-200">
            <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-800/60">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-indigo-600/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
                  <Plus className="w-4 h-4" />
                </div>
                <h2 className="text-sm font-black text-slate-900 dark:text-white">Tambah Karyawan Baru</h2>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 font-bold p-1 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">NIK KTP / Kartu Keluarga:</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    maxLength={16}
                    value={nik}
                    onChange={(e) => {
                      const raw = e.target.value;
                      const digitsOnly = raw.replace(/\D/g, '');
                      if (raw !== digitsOnly) {
                        setNikWarning('Wajib angka! NIK hanya boleh diisi angka (0-9).');
                      } else {
                        setNikWarning('');
                      }
                      setNik(digitsOnly);
                    }}
                    placeholder="Masukkan 16 Digit Angka NIK"
                    className={`w-full px-3 py-2 rounded-xl border dark:bg-slate-800 dark:text-white font-mono font-semibold focus:outline-hidden focus:ring-2 ${
                      addDuplicateUser || nikWarning
                        ? 'border-rose-500 focus:ring-rose-500/20 bg-rose-50/40 dark:bg-rose-950/30'
                        : 'border-slate-200 dark:border-slate-700 focus:ring-indigo-500/20'
                    }`}
                    required
                  />
                  {nikWarning && (
                    <p className="mt-1 text-[11px] font-bold text-amber-700 dark:text-amber-300 flex items-center gap-1">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0 text-amber-600" />
                      <span>{nikWarning}</span>
                    </p>
                  )}
                  {addDuplicateUser && (
                    <p className="mt-1 text-[11px] font-bold text-rose-600 dark:text-rose-400 flex items-center gap-1">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                      <span>NIK sudah terdaftar ({addDuplicateUser.name})! NIK tidak diperbolehkan sama.</span>
                    </p>
                  )}
                </div>
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Peran (Role):</label>
                  <select
                    value="employee"
                    disabled
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800/70 dark:text-slate-300 font-semibold opacity-80 cursor-not-allowed"
                  >
                    <option value="employee">Karyawan</option>
                  </select>
                  <p className="mt-1 text-[10px] text-slate-400">
                    Admin &amp; HRD hanya 1 akun; pegawai baru otomatis Karyawan.
                  </p>
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Nama Lengkap:</label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Masukkan nama lengkap pegawai..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 dark:bg-slate-800 dark:text-white font-semibold focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Email / Akun Gmail:</label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="nama.karyawan@gmail.com"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 dark:bg-slate-800 dark:text-white font-semibold focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20"
                    required
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Departemen:</label>
                  <input
                    type="text"
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 dark:bg-slate-800 dark:text-white font-semibold focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Jabatan (Posisi):</label>
                  <input
                    type="text"
                    value={position}
                    onChange={(e) => setPosition(e.target.value)}
                    placeholder="Contoh: Frontend Developer"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 dark:bg-slate-800 dark:text-white font-semibold focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Nomor Telepon:</label>
                  <input
                    type="text"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="0812-xxxx-xxxx"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 dark:bg-slate-800 dark:text-white font-semibold focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Cabang Kantor:</label>
                  <select
                    value={officeId}
                    onChange={(e) => setOfficeId(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 dark:bg-slate-800 dark:text-white font-semibold focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20"
                  >
                    {offices.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Shift Kerja:</label>
                  <select
                    value={shiftId}
                    onChange={(e) => setShiftId(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 dark:bg-slate-800 dark:text-white font-semibold focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20"
                  >
                    {shifts.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({s.startTime} - {s.endTime})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-slate-600 dark:text-slate-300 font-bold hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting || Boolean(addDuplicateUser)}
                  className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-bold shadow-md shadow-indigo-500/20 transition-all cursor-pointer disabled:cursor-not-allowed"
                >
                  {isSubmitting ? 'Menyimpan ke Firestore...' : 'Simpan Pegawai'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 6. MODAL EDIT PEGAWAI / ADMIN / HRD */}
      {editingUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl p-6 sm:p-7 max-w-xl w-full max-h-[90vh] overflow-y-auto space-y-4 animate-in zoom-in-95 duration-150">
            {/* Header Modal */}
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center font-bold">
                  <Pencil className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
                    <span>Edit Data Pegawai & Manajemen</span>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-500 font-normal">
                      {editingUser.id}
                    </span>
                  </h3>
                  <p className="text-[10px] text-slate-400 dark:text-slate-500">
                    Ubah identitas, NIK, peran (Admin, HRD, Karyawan), email, dan parameter akun.
                  </p>
                </div>
              </div>
              <button
                onClick={handleCloseEdit}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 text-xs font-bold p-1 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Form Edit */}
            <form onSubmit={handleSaveEdit} className="space-y-4 text-xs">
              {/* Foto Profil Pegawai / Manajemen */}
              <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 flex items-center gap-4">
                <UserAvatar
                  src={editAvatar}
                  alt={editName || editingUser.name}
                  className="w-16 h-16 rounded-2xl ring-2 ring-indigo-500/30 shadow-xs shrink-0"
                  iconClassName="w-7 h-7"
                />
                <div className="flex-1 space-y-1.5">
                  <label className="block font-bold text-slate-700 dark:text-slate-200">
                    Foto Profil / Avatar:
                  </label>
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-[11px] shadow-xs cursor-pointer transition-colors">
                      <Upload className="w-3.5 h-3.5" />
                      <span>
                        {isProcessingEditAvatar
                          ? 'Memproses...'
                          : editAvatar
                          ? 'Ganti Foto'
                          : 'Unggah Foto'}
                      </span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleEditAvatarChange}
                        className="hidden"
                      />
                    </label>
                    {editAvatar && (
                      <button
                        type="button"
                        onClick={() => setEditAvatar('')}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300 hover:text-rose-600 font-bold text-[10px] cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                        <span>Hapus Foto</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    NIK KTP / Kartu Keluarga: *
                  </label>
                  <input
                    type="text"
                    value={editNik}
                    onChange={(e) => setEditNik(e.target.value)}
                    placeholder="Contoh: 3171012304950001"
                    className={`w-full px-3 py-2 rounded-xl border dark:bg-slate-800 dark:text-white font-mono font-semibold focus:outline-hidden focus:ring-2 ${
                      editDuplicateUser
                        ? 'border-rose-500 focus:ring-rose-500/20 bg-rose-50/40 dark:bg-rose-950/30'
                        : 'border-slate-200 dark:border-slate-700 focus:ring-indigo-500/20'
                    }`}
                    required
                  />
                  {editDuplicateUser && (
                    <p className="mt-1 text-[11px] font-bold text-rose-600 dark:text-rose-400 flex items-center gap-1">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                      <span>NIK sudah dipakai {editDuplicateUser.name}! NIK tidak boleh sama.</span>
                    </p>
                  )}
                </div>
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Peran (Role): *
                  </label>
                  <select
                    value={editRole}
                    disabled
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 dark:bg-slate-800 dark:text-white font-semibold opacity-60 cursor-not-allowed"
                  >
                    <option value="admin">Admin Sistem (1 Akun Utama)</option>
                    <option value="manager">Manajer HRD (1 Akun Utama)</option>
                    <option value="employee">Karyawan (Layanan Mandiri)</option>
                  </select>
                  <p className="mt-1 text-[10px] text-slate-400">
                    {isProtectedManagementUser(editingUser)
                      ? 'Role Admin/HRD dikunci agar akun tetap tersemat.'
                      : 'Admin dan HRD hanya 1 akun; akun ini berstatus Karyawan.'}
                  </p>
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Nama Lengkap: *
                </label>
                <input
                  type="text"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  placeholder="Nama lengkap pegawai / admin / HRD"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 dark:bg-slate-800 dark:text-white font-semibold focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Email / Akun Gmail: *
                  </label>
                  <input
                    type="email"
                    value={editEmail}
                    onChange={(e) => setEditEmail(e.target.value)}
                    placeholder="nama.karyawan@gmail.com"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 dark:bg-slate-800 dark:text-white font-semibold focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20"
                    required
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Departemen / Divisi:
                  </label>
                  <input
                    type="text"
                    value={editDepartment}
                    onChange={(e) => setEditDepartment(e.target.value)}
                    placeholder="Contoh: Human Resources & GA"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 dark:bg-slate-800 dark:text-white font-semibold focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Jabatan (Posisi):
                  </label>
                  <input
                    type="text"
                    value={editPosition}
                    onChange={(e) => setEditPosition(e.target.value)}
                    placeholder="Contoh: Lead System Administrator"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 dark:bg-slate-800 dark:text-white font-semibold focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Nomor Telepon:
                  </label>
                  <input
                    type="text"
                    value={editPhone}
                    onChange={(e) => setEditPhone(e.target.value)}
                    placeholder="0812-xxxx-xxxx"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 dark:bg-slate-800 dark:text-white font-semibold focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Cabang Kantor:
                  </label>
                  <select
                    value={editOfficeId}
                    onChange={(e) => setEditOfficeId(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 dark:bg-slate-800 dark:text-white font-semibold focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20"
                  >
                    {offices.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Shift Kerja:
                  </label>
                  <select
                    value={editShiftId}
                    onChange={(e) => setEditShiftId(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 dark:bg-slate-800 dark:text-white font-semibold focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20"
                  >
                    {shifts.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({s.startTime} - {s.endTime})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Status Akun:
                  </label>
                  <select
                    value={editStatus}
                    onChange={(e) => setEditStatus(e.target.value as UserStatus)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 dark:bg-slate-800 dark:text-white font-semibold focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20"
                  >
                    <option value="active">Aktif</option>
                    <option value="on_leave">Sedang Cuti</option>
                    <option value="inactive">Nonaktif</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    PIN Keamanan / Password Login:
                  </label>
                  <input
                    type="password"
                    maxLength={10}
                    value={editPin}
                    onChange={(e) => setEditPin(e.target.value)}
                    placeholder="PIN akun (default: 1234)"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 dark:bg-slate-800 dark:text-white font-mono font-bold tracking-widest focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Kuota Cuti Tahunan (Hari):
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={60}
                    value={editLeaveQuota}
                    onChange={(e) => setEditLeaveQuota(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 dark:bg-slate-800 dark:text-white font-semibold focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Sisa Cuti Tersedia (Hari):
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={60}
                    value={editRemainingLeave}
                    onChange={(e) => setEditRemainingLeave(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 dark:bg-slate-800 dark:text-white font-semibold focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={handleCloseEdit}
                  className="px-4 py-2 rounded-xl text-slate-600 dark:text-slate-300 font-bold hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingEdit || isProcessingEditAvatar || Boolean(editDuplicateUser)}
                  className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-bold shadow-md shadow-indigo-500/20 transition-all cursor-pointer disabled:cursor-not-allowed flex items-center gap-1.5"
                >
                  {isSubmittingEdit ? (
                    <>
                      <span className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      <span>Menyimpan...</span>
                    </>
                  ) : (
                    <span>Simpan Perubahan</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Edit Nama PT & Website */}
      <CompanyProfileModal
        isOpen={isCompanyModalOpen}
        onClose={() => setIsCompanyModalOpen(false)}
      />
    </div>
  );
};
