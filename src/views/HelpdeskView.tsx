import React, { useState } from 'react';
import {
  Headphones,
  Plus,
  Send,
  MessageSquare,
  Clock,
  CheckCircle2,
  AlertCircle,
  User,
  Shield,
  Briefcase,
  X,
  RefreshCw,
} from 'lucide-react';
import { useAttendance } from '../context/AttendanceContext';
import { HelpdeskTicket } from '../types/attendance';
import { UserAvatar } from '../components/UserAvatar';

export const HelpdeskView: React.FC = () => {
  const {
    currentUser,
    helpdeskTickets,
    createHelpdeskTicket,
    replyHelpdeskTicket,
    updateTicketStatus,
    refreshRealtimeData,
  } = useAttendance();
  const [isRefreshing, setIsRefreshing] = useState(false);

  const handleRefresh = () => {
    setIsRefreshing(true);
    refreshRealtimeData();
    setTimeout(() => setIsRefreshing(false), 600);
  };

  const isHR = currentUser.role === 'manager' || currentUser.role === 'admin';

  const [selectedTicketId, setSelectedTicketId] = useState<string>(
    helpdeskTickets[0]?.id || ''
  );
  const [replyMessage, setReplyMessage] = useState('');
  const [isNewTicketModalOpen, setIsNewTicketModalOpen] = useState(false);

  // New ticket form state
  const [category, setCategory] = useState<HelpdeskTicket['category']>('Koreksi Absensi');
  const [subject, setSubject] = useState('');
  const [initialMessage, setInitialMessage] = useState('');
  const [priority, setPriority] = useState<HelpdeskTicket['priority']>('medium');

  const selectedTicket = helpdeskTickets.find((t) => t.id === selectedTicketId) || helpdeskTickets[0];

  const handleSendReply = (e: React.FormEvent) => {
    e.preventDefault();
    if (!replyMessage.trim() || !selectedTicket) return;

    replyHelpdeskTicket(selectedTicket.id, replyMessage.trim());
    setReplyMessage('');
  };

  const handleCreateTicket = (e: React.FormEvent) => {
    e.preventDefault();
    if (!subject.trim() || !initialMessage.trim()) return;

    createHelpdeskTicket(category, subject.trim(), initialMessage.trim(), priority);
    setIsNewTicketModalOpen(false);
    setSubject('');
    setInitialMessage('');
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white dark:bg-slate-900 p-5 rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-xs">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight">
            Pusat Bantuan & Komunikasi Kepegawaian (HR Helpdesk)
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
            Komunikasi Interaktif Karyawan dan Manajemen HRD Terkait Absensi, Lembur & Urusan Kerja
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleRefresh}
            disabled={isRefreshing}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-2xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold text-xs border border-slate-200 dark:border-slate-700 transition-colors cursor-pointer disabled:opacity-60"
            title="Muat ulang tiket & pesan bantuan"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400 ${isRefreshing ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>

          <button
            onClick={() => setIsNewTicketModalOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs shadow-md shadow-indigo-500/25 transition-all active:scale-95 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Buka Tiket Aduan / Pertanyaan</span>
          </button>
        </div>
      </div>

      {/* Main 2-Column Chat & Ticket Interface */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 min-h-[580px]">
        {/* Left Column: Tickets Queue (4 Cols) */}
        <div className="lg:col-span-5 p-4 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs flex flex-col space-y-3">
          <div className="flex items-center justify-between px-2 pt-1">
            <h3 className="text-xs font-black text-slate-900 dark:text-white uppercase tracking-wider">
              Daftar Tiket Aduan ({helpdeskTickets.length})
            </h3>
            <span className="text-[10px] text-slate-500 dark:text-slate-400 font-semibold">
              {helpdeskTickets.filter((t) => t.status !== 'resolved').length} Perlu Respon
            </span>
          </div>

          <div className="flex-1 overflow-y-auto space-y-2 pr-1">
            {helpdeskTickets.map((tkt) => {
              const isSelected = selectedTicket?.id === tkt.id;
              const ticketMsgs = Array.isArray(tkt.messages) ? tkt.messages : [];
              const lastMsg = ticketMsgs[ticketMsgs.length - 1];

              return (
                <div
                  key={tkt.id}
                  onClick={() => setSelectedTicketId(tkt.id)}
                  className={`p-3.5 rounded-2xl cursor-pointer transition-all border ${
                    isSelected
                      ? 'bg-indigo-50/80 dark:bg-indigo-950/50 border-indigo-300 dark:border-indigo-700 shadow-2xs'
                      : 'bg-white dark:bg-slate-800/60 hover:bg-slate-50 dark:hover:bg-slate-800 border-slate-200/80 dark:border-slate-700/80'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="font-mono text-[10px] font-bold text-indigo-700 dark:text-indigo-300 bg-white dark:bg-slate-900 px-2 py-0.5 rounded border border-indigo-100 dark:border-indigo-800/60">
                      {tkt.ticketNumber}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[9px] font-bold ${
                        tkt.status === 'resolved'
                          ? 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300'
                          : tkt.status === 'in_progress'
                          ? 'bg-blue-100 dark:bg-blue-950/60 text-blue-800 dark:text-blue-300'
                          : 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300'
                      }`}
                    >
                      {tkt.status === 'resolved'
                        ? 'Selesai'
                        : tkt.status === 'in_progress'
                        ? 'Diproses'
                        : 'Terbuka'}
                    </span>
                  </div>

                  <h4 className="text-xs font-bold text-slate-900 dark:text-white line-clamp-1">
                    {tkt.subject}
                  </h4>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2 mt-1">
                    {lastMsg ? lastMsg.message : 'Belum ada pesan.'}
                  </p>

                  <div className="mt-2.5 pt-2 border-t border-slate-100 dark:border-slate-700/60 flex items-center justify-between text-[10px] text-slate-400 dark:text-slate-500">
                    <span className="font-semibold text-slate-600 dark:text-slate-300 truncate max-w-[150px]">
                      {tkt.userName} ({tkt.userDepartment})
                    </span>
                    <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-700/60 text-slate-600 dark:text-slate-300 font-semibold">
                      {tkt.category}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right Column: Live Chat Conversation Thread (7 Cols) */}
        <div className="lg:col-span-7 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs flex flex-col overflow-hidden">
          {selectedTicket ? (
            <>
              {/* Thread Header */}
              <div className="p-4 sm:p-5 border-b border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold text-indigo-700 dark:text-indigo-300 bg-white dark:bg-slate-900 px-2 py-0.5 rounded border border-indigo-200 dark:border-indigo-800">
                      {selectedTicket.ticketNumber}
                    </span>
                    <span className="text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400 bg-slate-200 dark:bg-slate-700 px-2 py-0.5 rounded">
                      {selectedTicket.category}
                    </span>
                  </div>
                  <h3 className="text-xs sm:text-sm font-black text-slate-900 dark:text-white mt-1 truncate">
                    {selectedTicket.subject}
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Pengirim: <strong className="text-slate-800 dark:text-slate-200">{selectedTicket.userName}</strong> ({selectedTicket.userDepartment})
                  </p>
                </div>

                {/* Status Switcher for HR */}
                {isHR && (
                  <div className="shrink-0 flex items-center gap-1.5">
                    {selectedTicket.status !== 'resolved' ? (
                      <button
                        onClick={() => updateTicketStatus(selectedTicket.id, 'resolved')}
                        className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-2xs flex items-center gap-1 cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Tandai Selesai</span>
                      </button>
                    ) : (
                      <button
                        onClick={() => updateTicketStatus(selectedTicket.id, 'in_progress')}
                        className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold text-xs cursor-pointer"
                      >
                        Buka Kembali
                      </button>
                    )}
                  </div>
                )}
              </div>

              {/* Messages Body */}
              <div className="flex-1 p-4 sm:p-6 overflow-y-auto space-y-4 bg-gradient-to-b from-slate-50/40 dark:from-slate-950/20 to-white dark:to-slate-900">
                {(Array.isArray(selectedTicket.messages) ? selectedTicket.messages : []).map((msg) => {
                  const isSenderCurrentUser = msg.senderId === currentUser.id;
                  const isManagerSender = msg.senderRole === 'manager' || msg.senderRole === 'admin';

                  return (
                    <div
                      key={msg.id}
                      className={`flex gap-3 ${
                        isSenderCurrentUser ? 'justify-end' : 'justify-start'
                      }`}
                    >
                      {!isSenderCurrentUser && (
                        <UserAvatar
                          src={msg.senderAvatar}
                          alt={msg.senderName}
                          className="w-8 h-8 rounded-xl ring-1 ring-slate-200 dark:ring-slate-700 mt-1"
                        />
                      )}

                      <div
                        className={`max-w-md sm:max-w-lg rounded-2xl p-4 space-y-1 shadow-2xs ${
                          isSenderCurrentUser
                            ? 'bg-indigo-600 text-white rounded-br-xs'
                            : isManagerSender
                            ? 'bg-amber-50/80 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 text-amber-950 dark:text-amber-200 rounded-bl-xs'
                            : 'bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 rounded-bl-xs'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 text-[10px] font-bold opacity-80 mb-1">
                          <span>{msg.senderName}</span>
                          <span className="font-normal font-mono">{msg.timestamp.substring(11, 16)} WIB</span>
                        </div>
                        <p className="text-xs leading-relaxed whitespace-pre-wrap">
                          {msg.message}
                        </p>
                      </div>

                      {isSenderCurrentUser && (
                        <UserAvatar
                          src={currentUser.avatar}
                          alt={currentUser.name}
                          className="w-8 h-8 rounded-xl ring-1 ring-indigo-500 mt-1"
                        />
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Reply Input Form */}
              <form
                onSubmit={handleSendReply}
                className="p-3 sm:p-4 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center gap-2"
              >
                <input
                  type="text"
                  value={replyMessage}
                  onChange={(e) => setReplyMessage(e.target.value)}
                  placeholder={`Ketik balasan sebagai ${currentUser.name} (${currentUser.role.toUpperCase()})...`}
                  className="flex-1 px-4 py-2.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:bg-white dark:focus:bg-slate-800 focus:outline-hidden focus:ring-2 focus:ring-indigo-500 font-medium"
                />
                <button
                  type="submit"
                  disabled={!replyMessage.trim()}
                  className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-300 dark:disabled:bg-slate-700 text-white font-bold text-xs shadow-md shadow-indigo-500/20 transition-all flex items-center gap-1.5 cursor-pointer disabled:cursor-not-allowed"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Kirim Balasan</span>
                </button>
              </form>
            </>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-slate-400">
              <Headphones className="w-12 h-12 mb-2 text-slate-300 dark:text-slate-600" />
              <p className="text-xs font-bold text-slate-500 dark:text-slate-400">Pilih salah satu tiket untuk melihat obrolan.</p>
            </div>
          )}
        </div>
      </div>

      {/* Modal: Create New Ticket */}
      {isNewTicketModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto">
          <div className="relative w-full max-w-lg bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden my-auto animate-in fade-in zoom-in-95 duration-200">
            <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-800/60">
              <h2 className="text-sm font-black text-slate-900 dark:text-white">
                Buka Tiket Bantuan HRD Baru
              </h2>
              <button
                onClick={() => setIsNewTicketModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateTicket} className="p-6 space-y-4 text-xs">
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Kategori Permasalahan:
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as any)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-semibold"
                >
                  <option value="Koreksi Absensi">Koreksi Jam Absensi (Clock In/Out)</option>
                  <option value="Kendala GPS / Kamera">Kendala Kamera Selfie / Sinyal GPS</option>
                  <option value="Gaji & Lembur">Perhitungan Gaji & Upah Lembur</option>
                  <option value="Cuti & Izin">Hak Cuti & Surat Izin</option>
                  <option value="Pertanyaan Umum">Pertanyaan Kepegawaian Umum</option>
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Prioritas:
                </label>
                <select
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as any)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-semibold"
                >
                  <option value="low">Rendah (Low)</option>
                  <option value="medium">Sedang (Medium)</option>
                  <option value="high">Tinggi (High - Kebutuhan Urgent)</option>
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Subjek Aduan:
                </label>
                <input
                  type="text"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="Contoh: Koreksi clock-out tanggal 26 September karena pemadaman listrik"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-semibold"
                  required
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Deskripsi / Rincian Masalah:
                </label>
                <textarea
                  value={initialMessage}
                  onChange={(e) => setInitialMessage(e.target.value)}
                  placeholder="Tuliskan kronologi dan kendala yang dihadapi secara rinci agar HRD dapat menindaklanjuti..."
                  rows={4}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-medium"
                  required
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsNewTicketModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-slate-600 dark:text-slate-300 font-bold hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold shadow-md cursor-pointer"
                >
                  Kirim Tiket Sekarang
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
