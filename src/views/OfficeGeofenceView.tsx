import React, { useState } from 'react';
import {
  MapPin,
  Plus,
  Building,
  Edit2,
  CheckCircle,
  Compass,
  Radio,
  Sliders,
  Trash2,
} from 'lucide-react';
import { useAttendance } from '../context/AttendanceContext';
import { OfficeLocation } from '../types/attendance';
import { GoogleGeofenceMap } from '../components/GoogleGeofenceMap';

export const OfficeGeofenceView: React.FC = () => {
  const { offices, addOffice, updateOffice, deleteOffice, showToast } = useAttendance();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [address, setAddress] = useState('');
  const [latitude, setLatitude] = useState('-6.2238472');
  const [longitude, setLongitude] = useState('106.8301145');
  const [radiusMeters, setRadiusMeters] = useState(100);

  // Edit Office Modal State
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editingOffice, setEditingOffice] = useState<OfficeLocation | null>(null);
  const [editName, setEditName] = useState('');
  const [editLat, setEditLat] = useState('');
  const [editLng, setEditLng] = useState('');
  const [editRadius, setEditRadius] = useState(100);

  // Delete Office Modal State
  const [deletingOffice, setDeletingOffice] = useState<OfficeLocation | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !code || !address) {
      showToast('Form Belum Lengkap', 'Nama, Kode, dan Alamat wajib diisi.', 'warning');
      return;
    }

    addOffice({
      name,
      code,
      address,
      latitude: parseFloat(latitude),
      longitude: parseFloat(longitude),
      radiusMeters: Number(radiusMeters),
      isHeadquarters: false,
      isActive: true,
    });

    setIsModalOpen(false);
    setName('');
    setCode('');
    setAddress('');
  };

  const handleUpdateRadius = (officeId: string, newRadius: number) => {
    updateOffice(officeId, { radiusMeters: newRadius });
  };

  const handleOpenEdit = (ofc: OfficeLocation) => {
    setEditingOffice(ofc);
    setEditName(ofc.name);
    setEditLat(ofc.latitude.toString());
    setEditLng(ofc.longitude.toString());
    setEditRadius(ofc.radiusMeters);
    setIsEditModalOpen(true);
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingOffice) return;

    const lat = parseFloat(editLat);
    const lng = parseFloat(editLng);
    const rad = Number(editRadius);

    if (isNaN(lat) || isNaN(lng) || isNaN(rad)) {
      showToast('Input Tidak Valid', 'Pastikan Latitude, Longitude, dan Radius berupa angka valid.', 'warning');
      return;
    }

    updateOffice(editingOffice.id, {
      name: editName.trim() || editingOffice.name,
      latitude: lat,
      longitude: lng,
      radiusMeters: rad,
    });

    setIsEditModalOpen(false);
    showToast('Pengaturan Berhasil Disimpan', `Pengaturan ${editName} (Radius: ${rad}m) telah diperbarui.`, 'success');
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white dark:bg-slate-900 p-5 rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-xs">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight">
            Lokasi Kantor & Konfigurasi Geofence GPS
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
            Penetapan Titik Koordinat Presisi dan Batas Radius (Geofence) Validasi Absensi Masuk/Pulang
          </p>
        </div>

        <button
          onClick={() => setIsModalOpen(true)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs shadow-md shadow-indigo-500/25 transition-all cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Tambah Cabang Baru</span>
        </button>
      </div>

      {/* Interactive Google Maps Overview for All Branches */}
      {offices.length > 0 && (
        <div className="p-4 sm:p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
                <MapPin className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                <span>Peta Sebaran Kantor &amp; Radius Geofence (Google Maps)</span>
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Klik penanda gedung kantor pada peta untuk melihat detail koordinat dan radius toleransi presensi.
              </p>
            </div>
            <span className="text-[11px] font-bold text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-950/60 px-3 py-1 rounded-xl border border-indigo-200 dark:border-indigo-800">
              {offices.length} Lokasi Aktif
            </span>
          </div>
          <GoogleGeofenceMap
            officeLat={offices[0].latitude}
            officeLng={offices[0].longitude}
            officeName={offices[0].name}
            radiusMeters={offices[0].radiusMeters}
            officesList={offices}
            heightClassName="h-64 sm:h-72"
          />
        </div>
      )}

      {/* Offices Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {offices.map((ofc) => (
          <div
            key={ofc.id}
            className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs flex flex-col justify-between space-y-4 hover:border-indigo-300 dark:hover:border-indigo-600 transition-colors"
          >
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-10 h-10 rounded-2xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center font-bold">
                    <Building className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-xs font-bold text-slate-900 dark:text-white">{ofc.name}</h3>
                    <p className="font-mono text-[10px] text-slate-400 dark:text-slate-500 font-semibold">{ofc.code}</p>
                  </div>
                </div>

                {ofc.isHeadquarters ? (
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-indigo-100 dark:bg-indigo-950/80 text-indigo-800 dark:text-indigo-300">
                    Kantor Pusat
                  </span>
                ) : (
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                    Cabang
                  </span>
                )}
              </div>

              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">{ofc.address}</p>

              {/* Coordinates details */}
              <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 font-mono text-[11px] space-y-1">
                <div className="flex items-center justify-between text-slate-600 dark:text-slate-400">
                  <span>Latitude:</span>
                  <span className="font-bold text-slate-900 dark:text-white">{ofc.latitude}</span>
                </div>
                <div className="flex items-center justify-between text-slate-600 dark:text-slate-400">
                  <span>Longitude:</span>
                  <span className="font-bold text-slate-900 dark:text-white">{ofc.longitude}</span>
                </div>
              </div>

              {/* Radius Adjustment Slider */}
              <div className="space-y-1.5 pt-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1">
                    <Radio className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                    Radius Toleransi Geofence:
                  </span>
                  <span className="font-mono font-bold text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-950/60 px-2 py-0.5 rounded border border-indigo-200 dark:border-indigo-800/60">
                    {ofc.radiusMeters} Meter
                  </span>
                </div>
                <input
                  type="range"
                  min={30}
                  max={250}
                  step={5}
                  value={ofc.radiusMeters}
                  onChange={(e) => handleUpdateRadius(ofc.id, Number(e.target.value))}
                  className="w-full accent-indigo-600 cursor-pointer"
                />
                <div className="flex justify-between text-[10px] text-slate-400 dark:text-slate-500 font-mono">
                  <span>30m (Ketat)</span>
                  <span>100m (Ideal)</span>
                  <span>250m (Luas)</span>
                </div>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span className="flex items-center gap-1 font-semibold text-emerald-600 dark:text-emerald-400">
                <CheckCircle className="w-3.5 h-3.5" />
                Validasi Haversine
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => handleOpenEdit(ofc)}
                  className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold text-xs inline-flex items-center gap-1.5 border border-slate-200 dark:border-slate-700 cursor-pointer transition-colors"
                  title="Edit Nama Kantor, Titik Koordinat, dan Radius Geofence"
                >
                  <Edit2 className="w-3 h-3 text-indigo-500" />
                  <span>Edit</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDeletingOffice(ofc)}
                  className="p-1.5 rounded-xl bg-rose-50 dark:bg-rose-950/60 hover:bg-rose-100 dark:hover:bg-rose-900/60 text-rose-600 dark:text-rose-400 font-bold text-xs inline-flex items-center gap-1 border border-rose-200 dark:border-rose-900/60 cursor-pointer transition-colors"
                  title="Hapus Cabang Kantor"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Modal Add Office */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto">
          <div className="relative w-full max-w-lg bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden my-auto animate-in fade-in zoom-in-95 duration-200">
            <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-800/60">
              <h2 className="text-sm font-black text-slate-900 dark:text-white">Tambah Cabang Kantor & Geofence</h2>
              <button
                onClick={() => setIsModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Nama Kantor:</label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Contoh: Kantor Cabang Medan"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-semibold"
                    required
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Kode Cabang:</label>
                  <input
                    type="text"
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    placeholder="MDN-BR3"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-semibold"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Alamat Gedung:</label>
                <textarea
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Jl. Balai Kota No. 1, Medan..."
                  rows={2}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-medium"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Latitude GPS:</label>
                  <input
                    type="text"
                    value={latitude}
                    onChange={(e) => setLatitude(e.target.value)}
                    placeholder="-6.2238472"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono"
                    required
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Longitude GPS:</label>
                  <input
                    type="text"
                    value={longitude}
                    onChange={(e) => setLongitude(e.target.value)}
                    placeholder="106.8301145"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Radius Geofence: {radiusMeters} Meter
                </label>
                <input
                  type="range"
                  min={30}
                  max={250}
                  value={radiusMeters}
                  onChange={(e) => setRadiusMeters(Number(e.target.value))}
                  className="w-full accent-indigo-600 cursor-pointer"
                />
              </div>

              <GoogleGeofenceMap
                officeLat={Number.isFinite(parseFloat(latitude)) ? parseFloat(latitude) : -6.2238472}
                officeLng={Number.isFinite(parseFloat(longitude)) ? parseFloat(longitude) : 106.8301145}
                officeName={name || 'Cabang Baru'}
                radiusMeters={Number(radiusMeters) || 100}
                onPickLocation={(lat, lng) => {
                  setLatitude(lat.toFixed(6));
                  setLongitude(lng.toFixed(6));
                }}
                heightClassName="h-44"
              />

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-slate-600 dark:text-slate-300 font-bold hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold shadow-md cursor-pointer"
                >
                  Simpan Kantor
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Edit Office */}
      {isEditModalOpen && editingOffice && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto animate-in fade-in duration-150">
          <div className="relative w-full max-w-lg bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden my-auto animate-in zoom-in-95 duration-200">
            <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-800/60">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-indigo-50 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400 flex items-center justify-center font-bold">
                  <MapPin className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-sm font-black text-slate-900 dark:text-white">Edit Pengaturan Kantor & Geofence</h2>
                  <p className="text-[10px] text-slate-400">{editingOffice.code} - {editingOffice.name}</p>
                </div>
              </div>
              <button
                onClick={() => setIsEditModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="p-6 space-y-4 text-xs">
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Nama Kantor / Cabang:</label>
                <input
                  type="text"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white font-semibold"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Latitude:</label>
                  <input
                    type="text"
                    value={editLat}
                    onChange={(e) => setEditLat(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white font-mono"
                    required
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Longitude:</label>
                  <input
                    type="text"
                    value={editLng}
                    onChange={(e) => setEditLng(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white font-mono"
                    required
                  />
                </div>
              </div>

              <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-700 dark:text-slate-300">Radius Aman Geofence:</span>
                  <span className="font-mono font-black text-indigo-600 dark:text-indigo-400">{editRadius} Meter</span>
                </div>
                <input
                  type="range"
                  min={20}
                  max={500}
                  step={5}
                  value={editRadius}
                  onChange={(e) => setEditRadius(Number(e.target.value))}
                  className="w-full accent-indigo-600 cursor-pointer"
                />
                <div className="flex items-center justify-between pt-1 text-[10px] text-slate-400">
                  <span>20m</span>
                  <span>100m</span>
                  <span>250m</span>
                  <span>500m</span>
                </div>
              </div>

              <GoogleGeofenceMap
                officeLat={Number.isFinite(parseFloat(editLat)) ? parseFloat(editLat) : editingOffice.latitude}
                officeLng={Number.isFinite(parseFloat(editLng)) ? parseFloat(editLng) : editingOffice.longitude}
                officeName={editName || editingOffice.name}
                radiusMeters={Number(editRadius) || 100}
                onPickLocation={(lat, lng) => {
                  setEditLat(lat.toFixed(6));
                  setEditLng(lng.toFixed(6));
                }}
                heightClassName="h-44"
              />

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsEditModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-slate-600 dark:text-slate-300 font-bold hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold shadow-md cursor-pointer flex items-center gap-1.5"
                >
                  <CheckCircle className="w-4 h-4" />
                  <span>Simpan Perubahan</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Confirm Delete Office */}
      {deletingOffice && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="relative w-full max-w-sm bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-4 animate-in zoom-in-95 duration-150">
            <div className="w-11 h-11 rounded-2xl bg-rose-100 dark:bg-rose-950/80 text-rose-600 dark:text-rose-400 flex items-center justify-center mx-auto">
              <Trash2 className="w-5 h-5" />
            </div>
            <div className="text-center space-y-1">
              <h3 className="text-sm font-black text-slate-900 dark:text-white">
                Hapus Cabang Kantor?
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Apakah Anda yakin ingin menghapus <strong>{deletingOffice.name}</strong> ({deletingOffice.code})? Tindakan ini tidak dapat dibatalkan.
              </p>
            </div>
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setDeletingOffice(null)}
                className="flex-1 py-2 rounded-xl text-slate-600 dark:text-slate-300 font-bold hover:bg-slate-100 dark:hover:bg-slate-800 text-xs transition-colors cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => {
                  deleteOffice(deletingOffice.id);
                  setDeletingOffice(null);
                }}
                className="flex-1 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs transition-colors cursor-pointer shadow-md"
              >
                Hapus Cabang
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
