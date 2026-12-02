import React, { useEffect, useState, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { toast } from 'react-toastify';
import {
  Layers,
  PlusCircle,
  Pencil,
  Trash2,
  CheckCircle2,
  ArrowLeft,
  X,
  RefreshCw,
  Upload,
  Package,
  AlertTriangle,
  Sparkles,
  Eye,
  EyeOff,
  Save
} from 'lucide-react';
import {
  getAdminEventSets,
  getInventory,
  createEventSet,
  updateEventSet,
  deleteEventSet,
  addEventSetItem,
  updateEventSetItem,
  deleteEventSetItem,
} from '../services/api';

const EVENT_TYPES = [
  'Wedding',
  'Temple Festival',
  'Birthday',
  'Housewarming / Pooja',
  'Corporate / Catering',
  'Other',
];

function compressEventImage(file) {
  return new Promise((resolve, reject) => {
    const allowed = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp'];
    if (!allowed.includes(file.type)) {
      reject(new Error('Only PNG, JPEG, or WebP images are allowed.'));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file'));
      img.onload = () => {
        const MAX_W = 720;
        const MAX_H = 480;
        let { width, height } = img;
        if (width > MAX_W || height > MAX_H) {
          const ratio = Math.min(MAX_W / width, MAX_H / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);
        let dataUrl = canvas.toDataURL('image/webp', 0.8);
        if (!dataUrl.startsWith('data:image/webp')) {
          dataUrl = canvas.toDataURL('image/jpeg', 0.78);
        }
        if (dataUrl.length > 340000) {
          dataUrl = canvas.toDataURL('image/jpeg', 0.6);
        }
        if (dataUrl.length > 340000) {
          reject(new Error('Image is still too large after compression. Try a smaller photo or URL.'));
          return;
        }
        resolve(dataUrl);
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

function EventSetModal({ initial, isOpen, onClose, onSave }) {
  const [form, setForm] = useState({
    title: '',
    tamil: '',
    highlight: 'Curated Event Package',
    eventType: 'Wedding',
    desc: '',
    image: '',
    sortOrder: 0,
    isActive: true,
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (initial) {
      setForm({
        title: initial.title || '',
        tamil: initial.tamil || '',
        highlight: initial.highlight || '',
        eventType: initial.eventType || 'Wedding',
        desc: initial.desc || '',
        image: initial.image || '',
        sortOrder: initial.sortOrder ?? 0,
        isActive: initial.isActive !== false,
      });
    } else {
      setForm({
        title: '',
        tamil: '',
        highlight: 'Curated Event Package',
        eventType: 'Wedding',
        desc: '',
        image: '',
        sortOrder: 0,
        isActive: true,
      });
    }
  }, [initial, isOpen]);

  if (!isOpen) return null;

  const handleImageUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressEventImage(file);
      setForm((prev) => ({ ...prev, image: compressed }));
      toast.success('Event cover image compressed and attached');
    } catch (err) {
      toast.error(err.message);
    } finally {
      e.target.value = '';
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.title.trim()) {
      toast.warning('Event set title is required');
      return;
    }
    setSaving(true);
    try {
      await onSave({
        ...form,
        title: form.title.trim(),
        tamil: form.tamil.trim(),
        highlight: form.highlight.trim(),
        desc: form.desc.trim(),
        image: form.image.trim(),
        sortOrder: Number(form.sortOrder) || 0,
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-4 bg-slate-950/60 backdrop-blur-sm">
      <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-xl max-h-[92vh] flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-5 sm:px-6 py-4 border-b border-slate-100 bg-gradient-to-r from-amber-50/70 to-white">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-500/10 text-amber-600 flex items-center justify-center">
              {initial ? <Pencil className="w-4 h-4" /> : <PlusCircle className="w-5 h-5" />}
            </div>
            <div>
              <h3 className="font-bold text-slate-900 text-sm sm:text-base">
                {initial ? 'Edit Event Set Details' : 'Create New Event Set'}
              </h3>
              <p className="text-[11px] text-slate-500">
                Displayed in the "Tailored for Every Occasion" section on the landing page
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-4 overflow-y-auto">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                Title (English) <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                maxLength={100}
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="e.g. Weddings & Receptions"
                className="w-full border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                Tamil Subtitle
              </label>
              <input
                type="text"
                maxLength={120}
                value={form.tamil}
                onChange={(e) => setForm({ ...form, tamil: e.target.value })}
                placeholder="e.g. திருமண விழா & வரவேற்பு"
                className="w-full border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                Badge Label
              </label>
              <input
                type="text"
                maxLength={60}
                value={form.highlight}
                onChange={(e) => setForm({ ...form, highlight: e.target.value })}
                placeholder="e.g. Full Feast Package"
                className="w-full border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                Booking Event Type
              </label>
              <select
                value={form.eventType}
                onChange={(e) => setForm({ ...form, eventType: e.target.value })}
                className="w-full border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm font-medium bg-white focus:outline-none focus:ring-2 focus:ring-amber-500"
              >
                {EVENT_TYPES.map((et) => (
                  <option key={et} value={et}>
                    {et}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
              Description
            </label>
            <textarea
              rows={2}
              maxLength={400}
              value={form.desc}
              onChange={(e) => setForm({ ...form, desc: e.target.value })}
              placeholder="Short summary of the occasion & vessel setup..."
              className="w-full border border-slate-200 rounded-xl p-3 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
          </div>

          {/* Image URL or Upload */}
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                Cover Image (URL or Upload)
              </label>
              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-amber-50 border border-slate-300 text-xs font-bold text-slate-700 cursor-pointer">
                <Upload className="w-3.5 h-3.5 text-amber-600" />
                <span>Upload Photo</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleImageUpload}
                  className="hidden"
                />
              </label>
            </div>
            <input
              type="text"
              value={form.image.startsWith('data:image/') ? '' : form.image}
              onChange={(e) => setForm({ ...form, image: e.target.value })}
              placeholder={
                form.image.startsWith('data:image/')
                  ? 'Uploaded custom image attached (paste URL here to replace)'
                  : 'https://images.unsplash.com/...'
              }
              className="w-full border border-slate-200 bg-white rounded-xl px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
          </div>

          <div className="grid grid-cols-2 gap-4 items-center">
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                Display Order
              </label>
              <input
                type="number"
                value={form.sortOrder}
                onChange={(e) => setForm({ ...form, sortOrder: e.target.value })}
                className="w-full border border-slate-200 rounded-xl px-3.5 py-2 text-sm font-bold focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>

            <label className="flex items-center gap-2 pt-5 cursor-pointer">
              <input
                type="checkbox"
                checked={form.isActive}
                onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
                className="rounded text-amber-600 focus:ring-amber-500"
              />
              <span className="text-xs font-bold text-slate-800">Visible on Landing Page</span>
            </label>
          </div>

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
              <span>{saving ? 'Saving...' : initial ? 'Save Event Set' : 'Create Event Set'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
}

// Editable item row inside the selected Event Set
function EventSetItemRow({ row, eventSetId, inventory, onUpdated }) {
  const currentInvId = row.itemId?._id || row.itemId || '';
  const isInactive = row.itemId && row.itemId.isActive === false;
  const [itemId, setItemId] = useState(currentInvId);
  const [quantity, setQuantity] = useState(row.quantity || 1);
  const [saving, setSaving] = useState(false);
  const [removing, setRemoving] = useState(false);

  useEffect(() => {
    setItemId(row.itemId?._id || row.itemId || '');
    setQuantity(row.quantity || 1);
  }, [row]);

  const isDirty = String(itemId) !== String(currentInvId) || Number(quantity) !== Number(row.quantity);
  const matchedInv = inventory.find((i) => i._id === itemId);
  const unitPrice = matchedInv ? Number(matchedInv.pricePerUnit || 0) : Number(row.itemId?.pricePerUnit || 0);
  const lineEst = unitPrice * (Number(quantity) || 0);

  const handleSave = async () => {
    if (!itemId) {
      toast.warning('Please select a vessel item');
      return;
    }
    const qty = Math.max(1, Math.floor(Number(quantity) || 1));
    setSaving(true);
    try {
      const res = await updateEventSetItem(eventSetId, row._id, { itemId, quantity: qty });
      toast.success('Event set item updated');
      onUpdated(res.data.data);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update item');
    } finally {
      setSaving(false);
    }
  };

  const handleRemove = async () => {
    setRemoving(true);
    try {
      const res = await deleteEventSetItem(eventSetId, row._id);
      toast.success('Item removed from event set');
      onUpdated(res.data.data);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to remove item');
    } finally {
      setRemoving(false);
    }
  };

  return (
    <div
      className={`p-3.5 rounded-2xl border transition-all grid grid-cols-1 sm:grid-cols-12 gap-3 items-center ${
        isInactive
          ? 'bg-rose-50/60 border-rose-200'
          : isDirty
          ? 'bg-amber-50/50 border-amber-300'
          : 'bg-slate-50/70 border-slate-200/80'
      }`}
    >
      {/* Vessel Dropdown */}
      <div className="sm:col-span-6 space-y-1">
        <select
          value={itemId}
          onChange={(e) => setItemId(e.target.value)}
          className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs sm:text-sm font-semibold text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-amber-500"
        >
          {isInactive && (
            <option value={currentInvId}>
              {row.itemName || 'Archived Item'} (Inactive in Inventory)
            </option>
          )}
          {inventory.map((inv) => (
            <option key={inv._id} value={inv._id}>
              {inv.name} (₹{inv.pricePerUnit}/unit)
            </option>
          ))}
        </select>
        {isInactive && (
          <p className="text-[10px] font-bold text-rose-600 flex items-center gap-1">
            <AlertTriangle className="w-3 h-3" />
            <span>This vessel was deleted from Inventory. Swap or remove it.</span>
          </p>
        )}
      </div>

      {/* Quantity Stepper */}
      <div className="sm:col-span-3 flex items-center border border-slate-200 rounded-xl bg-white overflow-hidden shadow-sm">
        <button
          type="button"
          onClick={() => setQuantity((q) => Math.max(1, (Number(q) || 1) - 1))}
          className="px-2.5 py-2 text-slate-600 hover:bg-slate-100 font-black text-xs"
        >
          -
        </button>
        <input
          type="number"
          min="1"
          max="500"
          value={quantity}
          onChange={(e) => setQuantity(Math.min(500, Math.max(1, parseInt(e.target.value, 10) || 1)))}
          className="w-full py-2 text-xs sm:text-sm text-center font-bold text-slate-900 bg-transparent focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
        />
        <button
          type="button"
          onClick={() => setQuantity((q) => Math.min(500, (Number(q) || 1) + 1))}
          className="px-2.5 py-2 text-slate-600 hover:bg-slate-100 font-black text-xs"
        >
          +
        </button>
      </div>

      {/* Estimate & Row Actions */}
      <div className="sm:col-span-3 flex items-center justify-between sm:justify-end gap-2">
        <span className="text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1.5 rounded-lg">
          ₹{lineEst.toLocaleString('en-IN')}
        </span>

        {isDirty && (
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="px-3 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold shadow-sm flex items-center gap-1 active:scale-95"
            title="Save changes"
          >
            {saving ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
            <span>Save</span>
          </button>
        )}

        <button
          type="button"
          onClick={handleRemove}
          disabled={removing}
          className="p-2 rounded-xl bg-white hover:bg-rose-50 text-slate-400 hover:text-rose-600 border border-slate-200 hover:border-rose-200 transition-colors"
          title="Remove item from event set"
        >
          {removing ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
        </button>
      </div>
    </div>
  );
}

export default function EventSets() {
  const [eventSets, setEventSets] = useState([]);
  const [inventory, setInventory] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingSet, setEditingSet] = useState(null);

  // Add item bar state
  const [newItemId, setNewItemId] = useState('');
  const [newQty, setNewQty] = useState(1);
  const [addingItem, setAddingItem] = useState(false);
  const listRef = useRef(null);
  const detailRef = useRef(null);

  const handleSelectSet = (id) => {
    setSelectedId(id);
    if (window.innerWidth < 1024 && detailRef.current) {
      setTimeout(() => {
        detailRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 60);
    }
  };

  const loadAll = async (preserveSelected = true) => {
    setLoading(true);
    try {
      const [setsRes, invRes] = await Promise.all([getAdminEventSets(), getInventory()]);
      const sets = setsRes.data?.data || [];
      setEventSets(sets);
      setInventory(invRes.data?.data || []);

      if (sets.length > 0) {
        if (!preserveSelected || !sets.some((s) => s._id === selectedId)) {
          setSelectedId(sets[0]._id);
        }
      } else {
        setSelectedId(null);
      }
    } catch {
      toast.error('Failed to load event sets or inventory');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll(false);
  }, []);

  const selectedSet = eventSets.find((s) => s._id === selectedId) || null;

  const replaceSetInState = (updatedDoc) => {
    setEventSets((prev) => prev.map((s) => (s._id === updatedDoc._id ? updatedDoc : s)));
  };

  const handleSaveSet = async (payload) => {
    try {
      if (editingSet) {
        const res = await updateEventSet(editingSet._id, payload);
        toast.success('Event set updated!');
        replaceSetInState(res.data.data);
      } else {
        const res = await createEventSet(payload);
        toast.success('New event set created!');
        setEventSets((prev) => [...prev, res.data.data]);
        setSelectedId(res.data.data._id);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save event set');
      throw err;
    }
  };

  const handleDeleteSet = async (setDoc) => {
    if (!window.confirm(`Delete event set "${setDoc.title}"?`)) return;
    try {
      await deleteEventSet(setDoc._id);
      toast.success('Event set deleted');
      loadAll(false);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete event set');
    }
  };

  const handleToggleActive = async (setDoc) => {
    try {
      const res = await updateEventSet(setDoc._id, { isActive: !setDoc.isActive });
      replaceSetInState(res.data.data);
      toast.info(res.data.data.isActive ? 'Event set visible on landing page' : 'Event set hidden from landing page');
    } catch {
      toast.error('Failed to update visibility');
    }
  };

  const handleAddItem = async (e) => {
    e.preventDefault();
    if (!selectedSet) return;
    if (!newItemId) {
      toast.warning('Please select a vessel to add');
      return;
    }
    setAddingItem(true);
    try {
      const res = await addEventSetItem(selectedSet._id, {
        itemId: newItemId,
        quantity: Math.max(1, Math.floor(Number(newQty) || 1)),
      });
      toast.success('Vessel added to event set!');
      replaceSetInState(res.data.data);
      setNewItemId('');
      setNewQty(1);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to add vessel');
    } finally {
      setAddingItem(false);
    }
  };

  // Filter out items already in selectedSet from the Add dropdown
  const existingItemIds = new Set(
    (selectedSet?.items || []).map((it) => String(it.itemId?._id || it.itemId))
  );
  const availableToAdd = inventory.filter((inv) => !existingItemIds.has(String(inv._id)));

  const packageEstimate = (selectedSet?.items || []).reduce((sum, it) => {
    const price = Number(it.itemId?.pricePerUnit || 0);
    return sum + price * Number(it.quantity || 0);
  }, 0);

  return (
    <div className="max-w-7xl mx-auto px-3 sm:px-6 py-5 sm:py-8 space-y-6">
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
            Event Sets & Package Builder
          </h1>
          <p className="text-xs sm:text-sm text-slate-600">
            Manage landing page occasion sets and configure included vessels & default counts
          </p>
        </div>

        <button
          onClick={() => {
            setEditingSet(null);
            setModalOpen(true);
          }}
          className="px-5 py-3 rounded-2xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-white text-xs sm:text-sm font-bold shadow-md shadow-amber-500/20 flex items-center justify-center gap-2 active:scale-95 transition-all"
        >
          <PlusCircle className="w-4 h-4" />
          <span>New Event Set</span>
        </button>
      </div>

      {loading ? (
        <div className="py-24 text-center space-y-3">
          <RefreshCw className="w-8 h-8 text-amber-500 animate-spin mx-auto" />
          <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">Loading Event Sets...</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* ── LEFT COLUMN: EVENT SETS LIST (4 COLS) ── */}
          <div ref={listRef} className="lg:col-span-4 space-y-3 scroll-mt-20">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 px-1">
              Occasion Sets ({eventSets.length})
            </h2>

            {eventSets.length === 0 ? (
              <div className="bg-white rounded-3xl border border-slate-200 p-8 text-center space-y-3">
                <Sparkles className="w-8 h-8 text-amber-500 mx-auto" />
                <p className="text-sm font-bold text-slate-800">No Event Sets Yet</p>
                <p className="text-xs text-slate-500">Create your first event set to showcase on the home page.</p>
              </div>
            ) : (
              eventSets.map((setDoc) => {
                const isSelected = setDoc._id === selectedId;
                return (
                  <div
                    key={setDoc._id}
                    onClick={() => handleSelectSet(setDoc._id)}
                    className={`cursor-pointer rounded-2xl border-2 p-4 transition-all space-y-3 ${
                      isSelected
                        ? 'bg-amber-50/50 border-amber-500 shadow-md'
                        : 'bg-white border-slate-200/80 hover:border-amber-300 shadow-sm'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-slate-900 text-amber-300">
                            {setDoc.highlight || setDoc.eventType}
                          </span>
                          {!setDoc.isActive && (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-200 text-slate-600">
                              Hidden
                            </span>
                          )}
                        </div>
                        <h3 className="font-black text-sm sm:text-base text-slate-900 mt-1.5 truncate">
                          {setDoc.title}
                        </h3>
                        {setDoc.tamil && (
                          <p className="text-xs text-amber-700 font-semibold truncate">{setDoc.tamil}</p>
                        )}
                      </div>

                      <span className="px-2.5 py-1 rounded-xl bg-white border border-slate-200 text-xs font-black text-slate-800 shrink-0">
                        {setDoc.items?.length || 0} items
                      </span>
                    </div>

                    <div
                      className="flex items-center justify-between pt-2 border-t border-slate-200/60"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <span className="text-[11px] text-slate-500 font-medium">
                        Type: {setDoc.eventType}
                      </span>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleToggleActive(setDoc)}
                          className="p-1.5 rounded-lg bg-white hover:bg-slate-100 border border-slate-200 text-slate-600"
                          title={setDoc.isActive ? 'Hide from landing page' : 'Show on landing page'}
                        >
                          {setDoc.isActive ? <Eye className="w-3.5 h-3.5 text-emerald-600" /> : <EyeOff className="w-3.5 h-3.5" />}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingSet(setDoc);
                            setModalOpen(true);
                          }}
                          className="p-1.5 rounded-lg bg-white hover:bg-amber-50 border border-slate-200 text-slate-600 hover:text-amber-700"
                          title="Edit Event Set Details"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteSet(setDoc)}
                          className="p-1.5 rounded-lg bg-white hover:bg-rose-50 border border-slate-200 text-slate-500 hover:text-rose-600"
                          title="Delete Event Set"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* ── RIGHT COLUMN: ITEMS CRUD FOR SELECTED EVENT SET (8 COLS) ── */}
          <div ref={detailRef} className="lg:col-span-8 scroll-mt-20">
            {!selectedSet ? (
              <div className="bg-white rounded-3xl border border-slate-200 p-12 text-center text-slate-500">
                Select an Event Set on the left to add, edit, or remove vessels.
              </div>
            ) : (
              <div className="bg-white rounded-3xl border border-slate-200/90 shadow-sm p-5 sm:p-7 space-y-6">
                {/* Selected Set Summary Header */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-amber-700">
                        Editing Included Vessels For
                      </span>
                      <button
                        type="button"
                        onClick={() => listRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
                        className="lg:hidden px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 text-[11px] font-bold"
                      >
                        ↑ All Sets
                      </button>
                    </div>
                    <h2 className="text-xl sm:text-2xl font-black text-slate-900">{selectedSet.title}</h2>
                    {selectedSet.desc && (
                      <p className="text-xs text-slate-500 max-w-xl">{selectedSet.desc}</p>
                    )}
                  </div>

                  <div className="px-4 py-2.5 rounded-2xl bg-slate-900 text-white shrink-0 text-right">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                      Estimated Set Value
                    </span>
                    <span className="text-lg font-black text-amber-400">
                      ₹{packageEstimate.toLocaleString('en-IN')}
                    </span>
                  </div>
                </div>

                {/* ADD ITEM FORM */}
                <form
                  onSubmit={handleAddItem}
                  className="p-4 rounded-2xl bg-amber-50/60 border border-amber-200/90 space-y-3"
                >
                  <div className="flex items-center gap-2 text-xs font-black text-amber-950 uppercase tracking-wider">
                    <PlusCircle className="w-4 h-4 text-amber-600" />
                    <span>Add Vessel to "{selectedSet.title}"</span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
                    <div className="sm:col-span-7">
                      <select
                        value={newItemId}
                        onChange={(e) => setNewItemId(e.target.value)}
                        className="w-full border border-slate-300 bg-white rounded-xl px-3.5 py-2.5 text-xs sm:text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500"
                      >
                        <option value="">
                          {availableToAdd.length === 0
                            ? '-- All inventory vessels already added --'
                            : '-- Choose Vessel / Appliance --'}
                        </option>
                        {availableToAdd.map((inv) => (
                          <option key={inv._id} value={inv._id}>
                            {inv.name} (₹{inv.pricePerUnit}/unit)
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="sm:col-span-2">
                      <input
                        type="number"
                        min="1"
                        max="500"
                        value={newQty}
                        onChange={(e) => setNewQty(Math.min(500, Math.max(1, parseInt(e.target.value, 10) || 1)))}
                        placeholder="Count"
                        className="w-full border border-slate-300 bg-white rounded-xl px-3 py-2.5 text-xs sm:text-sm text-center font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500"
                      />
                    </div>

                    <div className="sm:col-span-3">
                      <button
                        type="submit"
                        disabled={addingItem || !newItemId}
                        className="w-full py-2.5 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-amber-300 font-bold text-xs sm:text-sm shadow-sm flex items-center justify-center gap-1.5 transition-all active:scale-95"
                      >
                        {addingItem ? (
                          <RefreshCw className="w-4 h-4 animate-spin" />
                        ) : (
                          <PlusCircle className="w-4 h-4" />
                        )}
                        <span>Add Item</span>
                      </button>
                    </div>
                  </div>
                </form>

                {/* EXISTING ITEMS LIST */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between text-xs font-bold text-slate-600 uppercase tracking-wider">
                    <span className="flex items-center gap-1.5">
                      <Package className="w-4 h-4 text-amber-600" />
                      <span>Included Vessels & Counts ({selectedSet.items?.length || 0})</span>
                    </span>
                    <span className="text-[11px] font-medium text-slate-400 normal-case">
                      Change vessel or count and click Save
                    </span>
                  </div>

                  {!selectedSet.items || selectedSet.items.length === 0 ? (
                    <div className="p-8 rounded-2xl border border-dashed border-slate-300 text-center space-y-1.5 text-slate-500">
                      <Layers className="w-8 h-8 text-slate-300 mx-auto" />
                      <p className="text-sm font-bold text-slate-700">No vessels assigned to this set yet</p>
                      <p className="text-xs">
                        Add vessels above so customers clicking "Reserve Event Set" get this package pre-filled automatically.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {selectedSet.items.map((row) => (
                        <EventSetItemRow
                          key={row._id}
                          row={row}
                          eventSetId={selectedSet._id}
                          inventory={inventory}
                          onUpdated={replaceSetInState}
                        />
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      <EventSetModal
        initial={editingSet}
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        onSave={handleSaveSet}
      />
    </div>
  );
}
