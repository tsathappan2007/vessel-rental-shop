import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { toast } from 'react-toastify';
import {
  QrCode,
  PlusCircle,
  Pencil,
  Trash2,
  CheckCircle2,
  ArrowLeft,
  Upload,
  X,
  RefreshCw,
  IndianRupee,
  ShieldCheck,
  Sparkles,
  Smartphone,
  Copy
} from 'lucide-react';
import {
  getUpiSettings,
  createUpiSetting,
  updateUpiSetting,
  activateUpiSetting,
  deleteUpiSetting,
} from '../services/api';
import LocalQrCode from '../components/LocalQrCode';

const UPI_REGEX = /^[a-zA-Z0-9._-]{2,100}@[a-zA-Z0-9.-]{2,64}$/;

// Resize and compress uploaded QR image safely via HTML5 Canvas (strips metadata, prevents huge payloads)
function compressQrImage(file) {
  return new Promise((resolve, reject) => {
    const allowedTypes = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp'];
    if (!allowedTypes.includes(file.type)) {
      reject(new Error('Only PNG, JPEG, or WebP images are allowed (SVG is blocked for security).'));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image file'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file'));
      img.onload = () => {
        const MAX_DIM = 420;
        let { width, height } = img;
        if (width > MAX_DIM || height > MAX_DIM) {
          const ratio = Math.min(MAX_DIM / width, MAX_DIM / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);

        let dataUrl = canvas.toDataURL('image/webp', 0.85);
        if (!dataUrl.startsWith('data:image/webp')) {
          dataUrl = canvas.toDataURL('image/png');
        }
        if (dataUrl.length > 340000) {
          dataUrl = canvas.toDataURL('image/jpeg', 0.78);
        }
        if (dataUrl.length > 340000) {
          reject(new Error('Image is still too large after compression. Please choose a simpler QR image.'));
          return;
        }
        resolve(dataUrl);
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

function UpiModal({ initial, isOpen, onClose, onSave }) {
  const [form, setForm] = useState({
    label: '',
    upiId: '',
    payeeName: '',
    defaultAdvanceAmount: 500,
    qrImage: '',
    isActive: false,
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (initial) {
      setForm({
        label: initial.label || '',
        upiId: initial.upiId || '',
        payeeName: initial.payeeName || '',
        defaultAdvanceAmount: initial.defaultAdvanceAmount ?? 500,
        qrImage: initial.qrImage || '',
        isActive: Boolean(initial.isActive),
      });
    } else {
      setForm({
        label: '',
        upiId: '',
        payeeName: '',
        defaultAdvanceAmount: 500,
        qrImage: '',
        isActive: true,
      });
    }
  }, [initial, isOpen]);

  if (!isOpen) return null;

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressQrImage(file);
      setForm((prev) => ({ ...prev, qrImage: compressed }));
      toast.success('Custom QR image loaded');
    } catch (err) {
      toast.error(err.message);
    } finally {
      e.target.value = '';
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.label.trim()) {
      toast.warning('Please enter a label (e.g., Shop Main GPay)');
      return;
    }
    if (!UPI_REGEX.test(form.upiId.trim())) {
      toast.warning('Please enter a valid UPI ID (e.g. 9443401815@upi or shop@okaxis)');
      return;
    }

    setSaving(true);
    try {
      await onSave({
        ...form,
        label: form.label.trim(),
        upiId: form.upiId.trim(),
        payeeName: form.payeeName.trim(),
        defaultAdvanceAmount: Math.max(0, Number(form.defaultAdvanceAmount) || 0),
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const previewUpiUrl = `upi://pay?pa=${encodeURIComponent(form.upiId.trim() || 'example@upi')}&pn=${encodeURIComponent(
    form.payeeName.trim() || 'Amman Vessels'
  )}&am=${Math.max(0, Number(form.defaultAdvanceAmount) || 0)}&cu=INR`;

  return createPortal(
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-4 bg-slate-950/60 backdrop-blur-sm">
      <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-xl max-h-[92vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 sm:px-6 py-4 border-b border-slate-100 bg-gradient-to-r from-amber-50/70 to-white">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-500/10 text-amber-600 flex items-center justify-center">
              {initial ? <Pencil className="w-4 h-4" /> : <PlusCircle className="w-5 h-5" />}
            </div>
            <div>
              <h3 className="font-bold text-slate-900 text-sm sm:text-base">
                {initial ? 'Edit Advance UPI Profile' : 'Add Advance UPI Profile'}
              </h3>
              <p className="text-[11px] text-slate-500">
                Configure UPI ID and custom or auto-generated QR code
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-4 overflow-y-auto">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                Profile Label <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                maxLength={60}
                value={form.label}
                onChange={(e) => setForm({ ...form, label: e.target.value })}
                placeholder="e.g. Shop Main GPay"
                className="w-full border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                UPI ID <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                maxLength={120}
                value={form.upiId}
                onChange={(e) => setForm({ ...form, upiId: e.target.value })}
                placeholder="e.g. 9443401815@okbizaxis"
                className="w-full border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm font-mono font-bold focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                Payee Name (Optional)
              </label>
              <input
                type="text"
                maxLength={80}
                value={form.payeeName}
                onChange={(e) => setForm({ ...form, payeeName: e.target.value })}
                placeholder="e.g. Amman Vessels Rental"
                className="w-full border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                Default Advance (₹)
              </label>
              <input
                type="number"
                min="0"
                max="1000000"
                value={form.defaultAdvanceAmount}
                onChange={(e) => setForm({ ...form, defaultAdvanceAmount: e.target.value })}
                className="w-full border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm font-bold focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>
          </div>

          {/* QR Code Section */}
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/90 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                  QR Code Display
                </h4>
                <p className="text-[11px] text-slate-500">
                  {form.qrImage
                    ? 'Using uploaded custom merchant QR image'
                    : 'Auto-generating dynamic QR from your UPI ID'}
                </p>
              </div>

              {form.qrImage && (
                <button
                  type="button"
                  onClick={() => setForm({ ...form, qrImage: '' })}
                  className="px-3 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold border border-rose-200 transition-colors"
                >
                  Remove Custom QR
                </button>
              )}
            </div>

            <div className="flex flex-col sm:flex-row items-center gap-4">
              <div className="bg-white p-2.5 rounded-2xl border border-slate-200 shadow-sm shrink-0">
                {form.qrImage ? (
                  <img
                    src={form.qrImage}
                    alt="Custom UPI QR"
                    className="w-32 h-32 object-contain rounded-lg"
                  />
                ) : (
                  <LocalQrCode value={previewUpiUrl} className="w-32 h-32 object-contain rounded-lg" />
                )}
              </div>

              <div className="space-y-2.5 flex-1 text-center sm:text-left">
                <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white hover:bg-amber-50 border border-slate-300 hover:border-amber-400 text-slate-800 text-xs font-bold cursor-pointer shadow-sm transition-all">
                  <Upload className="w-4 h-4 text-amber-600" />
                  <span>{form.qrImage ? 'Replace Custom QR Image' : 'Upload Custom QR Image'}</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={handleFileChange}
                    className="hidden"
                  />
                </label>
                <p className="text-[11px] text-slate-500 leading-relaxed">
                  Upload your GPay / PhonePe / Paytm merchant QR screenshot (PNG, JPG, or WebP), or leave empty to auto-generate a scannable QR with pre-filled advance amount.
                </p>
              </div>
            </div>
          </div>

          <label className="flex items-center gap-2.5 p-3 rounded-xl bg-amber-50/70 border border-amber-200 cursor-pointer">
            <input
              type="checkbox"
              checked={form.isActive}
              onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
              className="rounded text-amber-600 focus:ring-amber-500"
            />
            <span className="text-xs font-bold text-amber-950">
              Set as Active UPI shown to customers on the booking page
            </span>
          </label>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl border border-slate-200 text-slate-700 text-xs font-bold hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 disabled:opacity-50 text-white text-xs font-bold shadow-md flex items-center gap-1.5"
            >
              {saving ? <RefreshCw className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
              <span>{saving ? 'Saving...' : initial ? 'Save Changes' : 'Create UPI Profile'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
}

export default function AdvanceSettings() {
  const [settings, setSettings] = useState([]);
  const [fallbackUpiId, setFallbackUpiId] = useState('9443401815@upi');
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);

  const loadSettings = async () => {
    setLoading(true);
    try {
      const res = await getUpiSettings();
      setSettings(res.data?.data || []);
      if (res.data?.fallbackUpiId) setFallbackUpiId(res.data.fallbackUpiId);
    } catch {
      toast.error('Failed to load UPI advance settings');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSettings();
  }, []);

  const handleSave = async (payload) => {
    try {
      if (editingItem) {
        await updateUpiSetting(editingItem._id, payload);
        toast.success('UPI advance profile updated!');
      } else {
        await createUpiSetting(payload);
        toast.success('UPI advance profile created!');
      }
      loadSettings();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save UPI setting');
      throw err;
    }
  };

  const handleActivate = async (id) => {
    try {
      await activateUpiSetting(id);
      toast.success('Active UPI account switched!');
      loadSettings();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to activate UPI account');
    }
  };

  const handleDelete = async (item) => {
    if (!window.confirm(`Delete "${item.label}" (${item.upiId})?`)) return;
    try {
      await deleteUpiSetting(item._id);
      toast.success('UPI profile deleted');
      loadSettings();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete UPI profile');
    }
  };

  const activeItem = settings.find((s) => s.isActive);

  return (
    <div className="max-w-6xl mx-auto px-3 sm:px-6 py-5 sm:py-8 space-y-6">
      {/* ── HEADER ── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 sm:p-8 rounded-3xl bg-gradient-to-r from-amber-50 via-white to-orange-50 border border-amber-200/80 shadow-sm">
        <div className="space-y-1.5">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-700 hover:text-amber-900"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Dashboard</span>
          </Link>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
            Advance UPI & QR Management
          </h1>
          <p className="text-xs sm:text-sm text-slate-600">
            Create, edit, switch, or remove the UPI ID and QR code displayed to customers during booking
          </p>
        </div>

        <button
          onClick={() => {
            setEditingItem(null);
            setModalOpen(true);
          }}
          className="px-5 py-3 rounded-2xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-white text-xs sm:text-sm font-bold shadow-md shadow-amber-500/20 flex items-center justify-center gap-2 active:scale-95 transition-all"
        >
          <PlusCircle className="w-4 h-4" />
          <span>Add UPI Account</span>
        </button>
      </div>

      {/* ── CURRENTLY LIVE STATUS BANNER ── */}
      <div className="p-4 sm:p-5 rounded-2xl bg-white border border-slate-200/90 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center shrink-0">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Currently Live on Customer Booking Page
            </p>
            {activeItem ? (
              <p className="text-sm font-black text-slate-900">
                {activeItem.label} • <span className="font-mono text-amber-700">{activeItem.upiId}</span>
                <span className="ml-2 text-xs font-semibold text-emerald-700">
                  ({activeItem.qrImage ? 'Custom QR Image' : 'Dynamic Auto-QR'})
                </span>
              </p>
            ) : (
              <p className="text-sm font-bold text-slate-800">
                Fallback Environment UPI: <span className="font-mono text-amber-700">{fallbackUpiId}</span>
              </p>
            )}
          </div>
        </div>

        <Link
          to="/book"
          target="_blank"
          className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold text-center transition-colors"
        >
          Preview Customer Booking Page ➔
        </Link>
      </div>

      {/* ── UPI PROFILES GRID ── */}
      {loading ? (
        <div className="py-20 text-center space-y-3">
          <RefreshCw className="w-8 h-8 text-amber-500 animate-spin mx-auto" />
          <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">Loading UPI Profiles...</p>
        </div>
      ) : settings.length === 0 ? (
        <div className="bg-white rounded-3xl p-10 text-center border border-slate-200 shadow-sm space-y-4">
          <div className="w-16 h-16 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center mx-auto">
            <QrCode className="w-8 h-8" />
          </div>
          <div className="space-y-1">
            <h3 className="text-lg font-bold text-slate-900">No Custom UPI Profiles Saved Yet</h3>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              Customers are currently using the fallback UPI ID (<strong>{fallbackUpiId}</strong>). Add a UPI profile to customize your UPI ID, default advance amount, or upload your shop's merchant QR code.
            </p>
          </div>
          <button
            onClick={() => {
              setEditingItem(null);
              setModalOpen(true);
            }}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold shadow-md transition-all"
          >
            <PlusCircle className="w-4 h-4" />
            <span>Create First UPI Profile</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {settings.map((item) => {
            const qrUrl = `upi://pay?pa=${encodeURIComponent(item.upiId)}&pn=${encodeURIComponent(
              item.payeeName || 'Amman Vessels'
            )}&am=${item.defaultAdvanceAmount || 0}&cu=INR`;

            return (
              <div
                key={item._id}
                className={`bg-white rounded-3xl border-2 p-5 shadow-sm transition-all flex flex-col justify-between space-y-4 ${
                  item.isActive ? 'border-emerald-400 shadow-md' : 'border-slate-200/90 hover:border-amber-300'
                }`}
              >
                <div className="space-y-4">
                  {/* Top Badge Row */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="font-black text-base text-slate-900 truncate">{item.label}</h3>
                      {item.payeeName && (
                        <p className="text-[11px] text-slate-500 truncate">Payee: {item.payeeName}</p>
                      )}
                    </div>

                    {item.isActive ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-black uppercase bg-emerald-100 text-emerald-800 border border-emerald-300 shrink-0">
                        <CheckCircle2 className="w-3 h-3" />
                        <span>Active</span>
                      </span>
                    ) : (
                      <span className="px-2.5 py-1 rounded-full text-[10px] font-bold uppercase bg-slate-100 text-slate-500 shrink-0">
                        Standby
                      </span>
                    )}
                  </div>

                  {/* QR Preview */}
                  <div className="flex items-center gap-4 p-3 rounded-2xl bg-slate-50 border border-slate-100">
                    <div className="bg-white p-1.5 rounded-xl border border-slate-200 shrink-0">
                      {item.qrImage ? (
                        <img
                          src={item.qrImage}
                          alt={item.label}
                          className="w-20 h-20 object-contain rounded-lg"
                        />
                      ) : (
                        <LocalQrCode value={qrUrl} className="w-20 h-20 object-contain rounded-lg" />
                      )}
                    </div>

                    <div className="min-w-0 space-y-1.5 text-xs">
                      <div>
                        <span className="text-[10px] font-bold uppercase text-slate-400 block">UPI ID</span>
                        <div className="flex items-center gap-1">
                          <code className="font-mono font-bold text-slate-900 truncate block">
                            {item.upiId}
                          </code>
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard?.writeText(item.upiId);
                              toast.info('UPI ID copied');
                            }}
                            className="p-1 text-slate-400 hover:text-amber-600"
                            title="Copy UPI ID"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      <div>
                        <span className="text-[10px] font-bold uppercase text-slate-400 block">
                          Default Advance
                        </span>
                        <span className="font-bold text-slate-800">
                          ₹{Number(item.defaultAdvanceAmount || 0).toLocaleString('en-IN')}
                        </span>
                      </div>

                      <span className="inline-block text-[10px] font-semibold text-amber-700 bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                        {item.qrImage ? 'Custom Uploaded QR' : 'Auto-Generated QR'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Actions */}
                <div className="flex items-center gap-2 pt-3 border-t border-slate-100">
                  {!item.isActive && (
                    <button
                      type="button"
                      onClick={() => handleActivate(item._id)}
                      className="flex-1 py-2 px-3 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-bold transition-colors"
                    >
                      Set Active
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setEditingItem(item);
                      setModalOpen(true);
                    }}
                    className="flex-1 py-2 px-3 rounded-xl bg-slate-100 hover:bg-amber-50 text-slate-700 hover:text-amber-800 border border-slate-200 hover:border-amber-300 text-xs font-bold transition-colors flex items-center justify-center gap-1"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    <span>Edit</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleDelete(item)}
                    className="p-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 transition-colors"
                    title="Delete UPI Profile"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <UpiModal
        initial={editingItem}
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        onSave={handleSave}
      />
    </div>
  );
}
