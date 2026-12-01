import React, { useEffect, useState, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { toast } from 'react-toastify';
import {
  Package,
  PlusCircle,
  FileSpreadsheet,
  Search,
  CalendarCheck,
  Pencil,
  Trash2,
  AlertTriangle,
  Layers,
  Sparkles,
  X,
  CheckCircle2,
  Calendar,
  IndianRupee,
  Store,
  RefreshCw,
  Clock,
  Filter
} from 'lucide-react';
import {
  getInventory,
  createInventory,
  updateInventory,
  deleteInventory,
  bulkInsertInventory,
  checkStockForDate,
} from '../services/api';

// Helper to categorize items based on traditional Tamil prefixes
function getItemMaterial(name = '') {
  const trimmed = name.trim();
  if (trimmed.startsWith('சி.')) {
    return { label: 'Steel', color: 'bg-slate-100 text-slate-700 border-slate-200' };
  }
  if (trimmed.startsWith('அ.') || trimmed.startsWith('அ ')) {
    return { label: 'Aluminium', color: 'bg-sky-50 text-sky-700 border-sky-200' };
  }
  if (trimmed.startsWith('பி.')) {
    return { label: 'Brass', color: 'bg-amber-50 text-amber-700 border-amber-200' };
  }
  return { label: 'Equipment', color: 'bg-orange-50 text-orange-700 border-orange-200' };
}

// Modal for Adding or Editing Item
function ItemModal({ initial, isOpen, onClose, onSave }) {
  const { t } = useTranslation();
  const [form, setForm] = useState({
    name: '',
    totalStock: '',
    pricePerUnit: '',
    alertThreshold: 20,
    externalVendor: '',
  });

  useEffect(() => {
    if (initial) {
      setForm({
        name: initial.name || '',
        totalStock: initial.totalStock ?? '',
        pricePerUnit: initial.pricePerUnit ?? '',
        alertThreshold: initial.alertThreshold ?? 20,
        externalVendor: initial.externalVendor || '',
      });
    } else {
      setForm({ name: '', totalStock: '', pricePerUnit: '', alertThreshold: 20, externalVendor: '' });
    }
  }, [initial, isOpen]);

  if (!isOpen) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form.name.trim()) {
      toast.error('Item name is required');
      return;
    }
    onSave(form);
  };

  return createPortal(
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-4 bg-slate-950/60 backdrop-blur-sm animate-fadeIn">
      <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-lg max-h-[92vh] flex flex-col overflow-hidden transition-all transform scale-100 my-auto">
        {/* Modal Header */}
        <div className="flex items-center justify-between px-5 sm:px-6 py-4 border-b border-slate-100 bg-gradient-to-r from-amber-50/60 to-white flex-shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-amber-500/10 text-amber-600 flex items-center justify-center flex-shrink-0">
              {initial ? <Pencil className="w-4 h-4" /> : <PlusCircle className="w-5 h-5" />}
            </div>
            <div className="min-w-0">
              <h3 className="font-bold text-slate-900 text-sm sm:text-base truncate">
                {initial ? t('edit') : t('add_item')}
              </h3>
              <p className="text-[11px] sm:text-xs text-slate-500 truncate">
                {initial ? 'Update vessel specifications & rental pricing' : 'Register a new vessel or equipment to inventory'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-xl hover:bg-slate-100 text-slate-400 hover:text-slate-600 transition-colors flex-shrink-0 ml-2"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <form onSubmit={handleSubmit} className="p-4 sm:p-6 space-y-4 overflow-y-auto flex-1">
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
              {t('item_name')} <span className="text-rose-500">*</span>
            </label>
            <input
              name="name"
              type="text"
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="e.g. அ. இட்லி சட்டி / Large Cooking Pot"
              className="w-full border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/30 focus:border-amber-500 transition-all font-medium text-slate-800"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                {t('total_stock')} <span className="text-rose-500">*</span>
              </label>
              <input
                name="totalStock"
                type="number"
                min="0"
                required
                value={form.totalStock}
                onChange={(e) => setForm({ ...form, totalStock: e.target.value })}
                placeholder="e.g. 50"
                className="w-full border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/30 focus:border-amber-500 transition-all text-slate-800"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                Price / Unit (₹) <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <span className="absolute left-3.5 top-2.5 text-slate-400 text-sm font-bold">₹</span>
                <input
                  name="pricePerUnit"
                  type="number"
                  min="0"
                  step="any"
                  required
                  value={form.pricePerUnit}
                  onChange={(e) => setForm({ ...form, pricePerUnit: e.target.value })}
                  placeholder="0"
                  className="w-full border border-slate-200 rounded-xl pl-8 pr-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/30 focus:border-amber-500 transition-all text-slate-800"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                {t('alert_threshold')}
              </label>
              <div className="relative">
                <input
                  name="alertThreshold"
                  type="number"
                  min="1"
                  max="100"
                  value={form.alertThreshold}
                  onChange={(e) => setForm({ ...form, alertThreshold: e.target.value })}
                  className="w-full border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/30 focus:border-amber-500 transition-all text-slate-800"
                />
                <span className="absolute right-3.5 top-2.5 text-xs text-slate-400 font-bold">%</span>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                {t('external_vendor')}
              </label>
              <input
                name="externalVendor"
                type="text"
                value={form.externalVendor}
                onChange={(e) => setForm({ ...form, externalVendor: e.target.value })}
                placeholder="Optional supplier name"
                className="w-full border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/30 focus:border-amber-500 transition-all text-slate-800"
              />
            </div>
          </div>

          {/* Modal Actions */}
          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold transition-all"
            >
              {t('cancel')}
            </button>
            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-white text-xs font-bold shadow-md shadow-amber-500/20 transition-all flex items-center gap-1.5"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{t('save')}</span>
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
}

// Modal for Bulk JSON Import
function BulkModal({ isOpen, onClose, onInsert }) {
  const { t } = useTranslation();
  const [jsonText, setJsonText] = useState('');

  if (!isOpen) return null;

  const sampleJSON = `[\n  { "name": "Cooking Pot (20L)", "totalStock": 50, "pricePerUnit": 80 },\n  { "name": "Large Ladle", "totalStock": 100, "pricePerUnit": 10 }\n]`;

  const handleFillSample = () => {
    setJsonText(sampleJSON);
  };

  const handleSubmit = () => {
    try {
      const parsed = JSON.parse(jsonText);
      if (!Array.isArray(parsed) || parsed.length === 0) {
        toast.error('JSON must be a non-empty array of items');
        return;
      }
      onInsert(parsed);
      setJsonText('');
    } catch (e) {
      toast.error('Invalid JSON format: ' + e.message);
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-4 bg-slate-950/60 backdrop-blur-sm animate-fadeIn">
      <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-xl max-h-[92vh] flex flex-col overflow-hidden my-auto">
        <div className="flex items-center justify-between px-5 sm:px-6 py-4 border-b border-slate-100 bg-gradient-to-r from-amber-50/60 to-white flex-shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-amber-500/10 text-amber-600 flex items-center justify-center flex-shrink-0">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="font-bold text-slate-900 text-sm sm:text-base truncate">{t('bulk_insert')}</h3>
              <p className="text-[11px] sm:text-xs text-slate-500 truncate">Paste JSON array containing item specifications</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-xl hover:bg-slate-100 text-slate-400 hover:text-slate-600 transition-colors flex-shrink-0 ml-2"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 sm:p-6 space-y-3 overflow-y-auto flex-1">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Expected format: Array of objects</span>
            <button
              onClick={handleFillSample}
              className="text-amber-600 hover:text-amber-700 font-bold underline"
            >
              Paste Sample Template
            </button>
          </div>

          <textarea
            rows={8}
            value={jsonText}
            onChange={(e) => setJsonText(e.target.value)}
            placeholder={sampleJSON}
            className="w-full font-mono text-xs border border-slate-200 rounded-xl p-3.5 focus:outline-none focus:ring-2 focus:ring-amber-500/30 focus:border-amber-500 bg-slate-50/50 text-slate-800"
          />

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
            <button
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold transition-all"
            >
              {t('cancel')}
            </button>
            <button
              onClick={handleSubmit}
              disabled={!jsonText.trim()}
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 disabled:opacity-50 text-white text-xs font-bold shadow-md shadow-amber-500/20 transition-all flex items-center gap-1.5"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{t('insert')}</span>
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}

export default function Inventory() {
  const { t } = useTranslation();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [activeTab, setActiveTab] = useState('ALL'); // ALL, STEEL, ALUMINIUM, BRASS, EQUIPMENT, LOW_STOCK

  // Modals state
  const [showItemModal, setShowItemModal] = useState(false);
  const [editItem, setEditItem] = useState(null);
  const [showBulkModal, setShowBulkModal] = useState(false);

  // Availability state
  const [showAvailabilityDrawer, setShowAvailabilityDrawer] = useState(false);
  const [checkDate, setCheckDate] = useState('');
  const [availability, setAvailability] = useState(null);
  const [checkLoading, setCheckLoading] = useState(false);

  const loadData = async () => {
    try {
      const res = await getInventory();
      setItems(res.data.data || []);
    } catch {
      toast.error(t('error_occurred'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleSave = async (formData) => {
    try {
      if (editItem) {
        await updateInventory(editItem._id, formData);
        toast.success(t('success_saved'));
      } else {
        await createInventory(formData);
        toast.success(t('success_saved'));
      }
      setShowItemModal(false);
      setEditItem(null);
      loadData();
    } catch (err) {
      toast.error(err.response?.data?.message || t('error_occurred'));
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm(t('delete_confirm'))) return;
    try {
      await deleteInventory(id);
      toast.success(t('success_deleted'));
      loadData();
    } catch {
      toast.error(t('error_occurred'));
    }
  };

  const handleBulkInsert = async (parsedItems) => {
    try {
      await bulkInsertInventory(parsedItems);
      toast.success(t('success_saved'));
      setShowBulkModal(false);
      loadData();
    } catch (e) {
      toast.error(e.response?.data?.message || 'Failed to import items');
    }
  };

  const handleCheckDate = async (e) => {
    e?.preventDefault();
    if (!checkDate) return;
    setCheckLoading(true);
    try {
      const r = await checkStockForDate(checkDate);
      setAvailability(r.data.data || []);
    } catch {
      toast.error(t('error_occurred'));
    } finally {
      setCheckLoading(false);
    }
  };

  // Metrics computation
  const metrics = useMemo(() => {
    const totalItems = items.length;
    const totalStockUnits = items.reduce((sum, item) => sum + (item.totalStock || 0), 0);
    const lowStockCount = items.filter((item) => (item.totalStock || 0) <= 0).length;
    const vendorItems = items.filter((item) => item.externalVendor?.trim()).length;
    return { totalItems, totalStockUnits, lowStockCount, vendorItems };
  }, [items]);

  // Tab Counts
  const tabCounts = useMemo(() => {
    let steel = 0;
    let aluminium = 0;
    let brass = 0;
    let equipment = 0;
    let lowStock = 0;

    items.forEach((item) => {
      const mat = getItemMaterial(item.name);
      if (mat.label === 'Steel') steel++;
      else if (mat.label === 'Aluminium') aluminium++;
      else if (mat.label === 'Brass') brass++;
      else equipment++;

      if ((item.totalStock || 0) <= (item.alertThreshold || 20) / 100 * (item.totalStock || 10) || item.totalStock === 0) {
        lowStock++;
      }
    });

    return { steel, aluminium, brass, equipment, lowStock };
  }, [items]);

  // Filtering items
  const filtered = useMemo(() => {
    return items.filter((item) => {
      // Tab filter
      if (activeTab === 'STEEL' && !item.name.trim().startsWith('சி.')) return false;
      if (activeTab === 'ALUMINIUM' && !item.name.trim().startsWith('அ.') && !item.name.trim().startsWith('அ ')) return false;
      if (activeTab === 'BRASS' && !item.name.trim().startsWith('பி.')) return false;
      if (activeTab === 'EQUIPMENT') {
        const trimmed = item.name.trim();
        if (trimmed.startsWith('சி.') || trimmed.startsWith('அ.') || trimmed.startsWith('அ ') || trimmed.startsWith('பி.')) return false;
      }
      if (activeTab === 'LOW_STOCK') {
        const threshold = (item.alertThreshold || 20) / 100 * item.totalStock;
        if (item.totalStock > threshold && item.totalStock > 0) return false;
      }

      // Search query
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          item.name.toLowerCase().includes(q) ||
          item.externalVendor?.toLowerCase().includes(q)
        );
      }

      return true;
    });
  }, [items, search, activeTab]);

  if (loading) {
    return (
      <div className="flex flex-col justify-center items-center py-36 space-y-4">
        <div className="relative">
          <div className="w-14 h-14 rounded-full border-4 border-amber-400/20 border-t-amber-500 animate-spin" />
          <Package className="w-6 h-6 text-amber-500 absolute inset-0 m-auto animate-pulse" />
        </div>
        <p className="text-xs text-slate-500 font-semibold tracking-wider uppercase animate-pulse">
          Loading Vessel Inventory...
        </p>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      {/* ── HEADER BANNER ── */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-4 sm:p-6 md:p-8 rounded-2xl sm:rounded-3xl bg-gradient-to-r from-amber-50 via-white to-orange-50 border border-amber-200/80 shadow-sm">
        <div className="space-y-1 sm:space-y-1.5">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-100 border border-amber-300 text-amber-800 text-[11px] sm:text-xs font-bold">
            <Package className="w-3.5 h-3.5 text-amber-600" />
            <span>Store Asset Catalog</span>
          </div>
          <h1 className="text-xl sm:text-2xl md:text-3xl font-black text-slate-900 tracking-tight">
            {t('inventory_title')}
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 flex items-center gap-2">
            <Store className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
            <span className="truncate">Manage cooking vessels, cutlery, appliances, pricing & stock units</span>
          </p>
        </div>

        {/* Action Buttons */}
        <div className="grid grid-cols-1 sm:flex sm:items-center gap-2 w-full sm:w-auto">
          <button
            onClick={() => {
              setEditItem(null);
              setShowItemModal(true);
            }}
            className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-white text-xs font-bold shadow-md shadow-amber-500/20 transition-all flex items-center justify-center gap-1.5 active:scale-95"
          >
            <PlusCircle className="w-4 h-4" />
            <span>{t('add_item')}</span>
          </button>

          <button
            onClick={() => setShowBulkModal(true)}
            className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 text-xs font-semibold shadow-sm transition-all flex items-center justify-center gap-1.5 active:scale-95"
          >
            <FileSpreadsheet className="w-4 h-4 text-amber-600" />
            <span>{t('bulk_insert')}</span>
          </button>

          <button
            onClick={() => setShowAvailabilityDrawer(!showAvailabilityDrawer)}
            className={`w-full sm:w-auto px-4 py-2.5 rounded-xl border text-xs font-semibold transition-all flex items-center justify-center gap-1.5 active:scale-95 ${
              showAvailabilityDrawer
                ? 'bg-amber-100 text-amber-900 border-amber-300 shadow-inner'
                : 'bg-white hover:bg-slate-50 border-slate-200 text-slate-700 shadow-sm'
            }`}
          >
            <CalendarCheck className="w-4 h-4 text-slate-500" />
            <span>Check Availability</span>
          </button>
        </div>
      </div>

      {/* ── METRIC STATS ROW ── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
        <div className="bg-white p-3.5 sm:p-5 rounded-2xl border border-slate-200/80 shadow-sm flex items-center gap-3 sm:gap-4">
          <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl bg-amber-500/10 text-amber-600 flex items-center justify-center flex-shrink-0">
            <Package className="w-5 h-5 sm:w-6 sm:h-6" />
          </div>
          <div className="min-w-0">
            <p className="text-[10px] sm:text-xs font-bold text-slate-400 uppercase tracking-wider truncate">Total Items</p>
            <p className="text-lg sm:text-2xl font-black text-slate-900 mt-0.5">{metrics.totalItems}</p>
          </div>
        </div>

        <div className="bg-white p-3.5 sm:p-5 rounded-2xl border border-slate-200/80 shadow-sm flex items-center gap-3 sm:gap-4">
          <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl bg-sky-500/10 text-sky-600 flex items-center justify-center flex-shrink-0">
            <Layers className="w-5 h-5 sm:w-6 sm:h-6" />
          </div>
          <div className="min-w-0">
            <p className="text-[10px] sm:text-xs font-bold text-slate-400 uppercase tracking-wider truncate">Stock Units</p>
            <p className="text-lg sm:text-2xl font-black text-slate-900 mt-0.5">{metrics.totalStockUnits}</p>
          </div>
        </div>

        <div className="bg-white p-3.5 sm:p-5 rounded-2xl border border-slate-200/80 shadow-sm flex items-center gap-3 sm:gap-4">
          <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl bg-rose-500/10 text-rose-600 flex items-center justify-center flex-shrink-0">
            <AlertTriangle className="w-5 h-5 sm:w-6 sm:h-6" />
          </div>
          <div className="min-w-0">
            <p className="text-[10px] sm:text-xs font-bold text-slate-400 uppercase tracking-wider truncate">Out of Stock</p>
            <p className="text-lg sm:text-2xl font-black text-slate-900 mt-0.5">{metrics.lowStockCount}</p>
          </div>
        </div>

        <div className="bg-white p-3.5 sm:p-5 rounded-2xl border border-slate-200/80 shadow-sm flex items-center gap-3 sm:gap-4">
          <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center flex-shrink-0">
            <Store className="w-5 h-5 sm:w-6 sm:h-6" />
          </div>
          <div className="min-w-0">
            <p className="text-[10px] sm:text-xs font-bold text-slate-400 uppercase tracking-wider truncate">Vendor Sourced</p>
            <p className="text-lg sm:text-2xl font-black text-slate-900 mt-0.5">{metrics.vendorItems}</p>
          </div>
        </div>
      </div>

      {/* ── COLLAPSIBLE AVAILABILITY CHECKER ── */}
      {showAvailabilityDrawer && (
        <div className="bg-white rounded-3xl border border-slate-200/90 shadow-sm p-6 space-y-5 animate-fadeIn">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-amber-500/10 text-amber-600 flex items-center justify-center">
                <CalendarCheck className="w-4 h-4" />
              </div>
              <div>
                <h2 className="font-bold text-slate-900 text-sm sm:text-base">{t('check_availability')}</h2>
                <p className="text-xs text-slate-500">Query booked vs available quantities for upcoming event dates</p>
              </div>
            </div>
            <button
              onClick={() => {
                setShowAvailabilityDrawer(false);
                setAvailability(null);
              }}
              className="p-1 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-600 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <form onSubmit={handleCheckDate} className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <div className="relative flex-1">
              <Calendar className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
              <input
                type="date"
                required
                value={checkDate}
                onChange={(e) => {
                  setCheckDate(e.target.value);
                  setAvailability(null);
                }}
                className="w-full border border-slate-200 rounded-xl pl-10 pr-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/30 focus:border-amber-500 text-slate-800 font-medium"
              />
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  const today = new Date().toISOString().split('T')[0];
                  setCheckDate(today);
                }}
                className="px-3 py-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600 text-xs font-semibold"
              >
                Today
              </button>
              <button
                type="button"
                onClick={() => {
                  const tomorrow = new Date();
                  tomorrow.setDate(tomorrow.getDate() + 1);
                  setCheckDate(tomorrow.toISOString().split('T')[0]);
                }}
                className="px-3 py-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600 text-xs font-semibold"
              >
                Tomorrow
              </button>
              <button
                type="submit"
                disabled={!checkDate || checkLoading}
                className="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-white text-xs font-bold transition-all shadow-sm flex items-center justify-center gap-1.5"
              >
                {checkLoading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
                <span>{checkLoading ? 'Checking...' : t('check')}</span>
              </button>
            </div>
          </form>

          {/* Availability Results */}
          {availability && (
            <>
              {/* Desktop Table */}
              <div className="hidden md:block overflow-x-auto rounded-2xl border border-slate-200">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="bg-slate-50 text-left text-slate-500 uppercase tracking-wider font-bold">
                      <th className="px-4 py-3">{t('item_name')}</th>
                      <th className="px-3 py-3 text-center">{t('total_stock')}</th>
                      <th className="px-3 py-3 text-center">{t('booked')}</th>
                      <th className="px-3 py-3 text-center">{t('available')}</th>
                      <th className="px-3 py-3 text-center">Rental (₹)</th>
                      <th className="px-4 py-3 text-center">{t('status')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {availability.map((a) => (
                      <tr key={a._id} className={`hover:bg-slate-50/60 transition-colors ${a.isLow ? 'bg-rose-50/40' : ''}`}>
                        <td className="px-4 py-2.5 font-semibold text-slate-800">{a.name}</td>
                        <td className="px-3 py-2.5 text-center text-slate-600">{a.totalStock}</td>
                        <td className="px-3 py-2.5 text-center font-bold text-amber-600">{a.bookedQty}</td>
                        <td className="px-3 py-2.5 text-center font-bold text-emerald-700">{a.availableQty}</td>
                        <td className="px-3 py-2.5 text-center text-slate-700">₹{a.pricePerUnit || 0}</td>
                        <td className="px-4 py-2.5 text-center">
                          {a.isLow ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-800 border border-rose-200">
                              <AlertTriangle className="w-3 h-3" /> Low Stock
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
                              <CheckCircle2 className="w-3 h-3" /> Available
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mobile Availability Cards */}
              <div className="md:hidden space-y-2.5">
                {availability.map((a) => (
                  <div
                    key={a._id}
                    className={`p-3 rounded-2xl border space-y-2 ${
                      a.isLow ? 'bg-rose-50/50 border-rose-200' : 'bg-slate-50/70 border-slate-200'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-bold text-slate-900 text-xs">{a.name}</p>
                      {a.isLow ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-800 border border-rose-200 shrink-0">
                          <AlertTriangle className="w-3 h-3" /> Low
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200 shrink-0">
                          <CheckCircle2 className="w-3 h-3" /> OK
                        </span>
                      )}
                    </div>
                    <div className="grid grid-cols-4 gap-1.5 text-center text-[11px]">
                      <div className="p-1.5 rounded-lg bg-white border border-slate-100">
                        <span className="block text-[9px] text-slate-400 font-semibold">Total</span>
                        <span className="font-bold text-slate-700">{a.totalStock}</span>
                      </div>
                      <div className="p-1.5 rounded-lg bg-white border border-slate-100">
                        <span className="block text-[9px] text-slate-400 font-semibold">Booked</span>
                        <span className="font-bold text-amber-600">{a.bookedQty}</span>
                      </div>
                      <div className="p-1.5 rounded-lg bg-white border border-slate-100">
                        <span className="block text-[9px] text-slate-400 font-semibold">Avail</span>
                        <span className="font-bold text-emerald-700">{a.availableQty}</span>
                      </div>
                      <div className="p-1.5 rounded-lg bg-white border border-slate-100">
                        <span className="block text-[9px] text-slate-400 font-semibold">Rate</span>
                        <span className="font-bold text-slate-700">₹{a.pricePerUnit || 0}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      )}

      {/* ── MAIN INVENTORY DIRECTORY CARD ── */}
      <div className="bg-white rounded-3xl border border-slate-200/80 shadow-sm overflow-hidden">
        {/* Search & Category Filter Toolbar */}
        <div className="p-4 sm:p-6 border-b border-slate-100 space-y-4">
          {/* Top row: search + quick counts */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by vessel name in Tamil or English..."
                className="w-full border border-slate-200 rounded-xl pl-10 pr-9 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/30 focus:border-amber-500 transition-all font-medium text-slate-800"
              />
              {search && (
                <button
                  onClick={() => setSearch('')}
                  className="absolute right-3 top-3 text-slate-400 hover:text-slate-600"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            <div className="text-xs text-slate-500 font-medium">
              Showing <strong className="text-slate-800">{filtered.length}</strong> of{' '}
              <strong className="text-slate-800">{items.length}</strong> catalog items
            </div>
          </div>

          {/* Bottom row: Material category pills */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs -mx-4 px-4 sm:mx-0 sm:px-0">
            <button
              onClick={() => setActiveTab('ALL')}
              className={`px-3 py-1.5 rounded-xl font-bold transition-all whitespace-nowrap ${
                activeTab === 'ALL'
                  ? 'bg-slate-900 text-white shadow-sm'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              All Items ({items.length})
            </button>

            <button
              onClick={() => setActiveTab('STEEL')}
              className={`px-3 py-1.5 rounded-xl font-semibold transition-all whitespace-nowrap ${
                activeTab === 'STEEL'
                  ? 'bg-amber-500 text-white font-bold shadow-sm'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              Steel / சி. ({tabCounts.steel})
            </button>

            <button
              onClick={() => setActiveTab('ALUMINIUM')}
              className={`px-3 py-1.5 rounded-xl font-semibold transition-all whitespace-nowrap ${
                activeTab === 'ALUMINIUM'
                  ? 'bg-amber-500 text-white font-bold shadow-sm'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              Aluminium / அ. ({tabCounts.aluminium})
            </button>

            <button
              onClick={() => setActiveTab('BRASS')}
              className={`px-3 py-1.5 rounded-xl font-semibold transition-all whitespace-nowrap ${
                activeTab === 'BRASS'
                  ? 'bg-amber-500 text-white font-bold shadow-sm'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              Brass / பி. ({tabCounts.brass})
            </button>

            <button
              onClick={() => setActiveTab('EQUIPMENT')}
              className={`px-3 py-1.5 rounded-xl font-semibold transition-all whitespace-nowrap ${
                activeTab === 'EQUIPMENT'
                  ? 'bg-amber-500 text-white font-bold shadow-sm'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              Appliances & Stoves ({tabCounts.equipment})
            </button>

            {tabCounts.lowStock > 0 && (
              <button
                onClick={() => setActiveTab('LOW_STOCK')}
                className={`px-3 py-1.5 rounded-xl font-semibold transition-all whitespace-nowrap flex items-center gap-1 ${
                  activeTab === 'LOW_STOCK'
                    ? 'bg-rose-600 text-white font-bold shadow-sm'
                    : 'bg-rose-50 text-rose-700 hover:bg-rose-100'
                }`}
              >
                <AlertTriangle className="w-3.5 h-3.5" />
                <span>Low / Zero Stock ({tabCounts.lowStock})</span>
              </button>
            )}
          </div>
        </div>

        {/* ── DESKTOP TABLE ── */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="bg-slate-50/80 text-[11px] font-bold uppercase tracking-wider text-slate-500 border-b border-slate-200/80">
                <th className="px-6 py-3.5">Material & Item Name</th>
                <th className="px-4 py-3.5 text-center">Total Stock</th>
                <th className="px-4 py-3.5 text-center">Rental Price</th>
                <th className="px-4 py-3.5 text-center">Alert Limit</th>
                <th className="px-4 py-3.5">External Vendor</th>
                <th className="px-6 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="text-center py-16 text-slate-400">
                    <Package className="w-10 h-10 mx-auto text-slate-300 mb-2" />
                    <p className="text-sm font-semibold text-slate-600">No vessels found</p>
                    <p className="text-xs text-slate-400 mt-0.5">Try altering your search or category filter</p>
                  </td>
                </tr>
              ) : (
                filtered.map((item) => {
                  const mat = getItemMaterial(item.name);
                  const isLow = (item.totalStock || 0) <= 0;

                  return (
                    <tr key={item._id} className="hover:bg-slate-50/70 transition-colors group">
                      {/* Name & Material Tag */}
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <span
                            className={`px-2 py-0.5 rounded-md text-[10px] font-bold border uppercase tracking-wider ${mat.color}`}
                          >
                            {mat.label}
                          </span>
                          <span className="font-bold text-slate-900 group-hover:text-amber-600 transition-colors">
                            {item.name}
                          </span>
                        </div>
                      </td>

                      {/* Stock */}
                      <td className="px-4 py-4 text-center">
                        <span
                          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold ${
                            isLow
                              ? 'bg-rose-50 text-rose-700 border border-rose-200'
                              : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${isLow ? 'bg-rose-500' : 'bg-emerald-500'}`}
                          />
                          {item.totalStock} units
                        </span>
                      </td>

                      {/* Price */}
                      <td className="px-4 py-4 text-center font-bold text-slate-800">
                        {item.pricePerUnit > 0 ? (
                          <span className="text-slate-900 font-extrabold">₹{item.pricePerUnit}</span>
                        ) : (
                          <span className="text-slate-400 text-xs font-semibold">₹0 (Unpriced)</span>
                        )}
                      </td>

                      {/* Alert Limit */}
                      <td className="px-4 py-4 text-center text-xs font-medium text-slate-500">
                        {item.alertThreshold || 20}%
                      </td>

                      {/* Vendor */}
                      <td className="px-4 py-4 text-xs">
                        {item.externalVendor ? (
                          <span className="inline-block px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 font-medium">
                            {item.externalVendor}
                          </span>
                        ) : (
                          <span className="text-slate-300 font-semibold">—</span>
                        )}
                      </td>

                      {/* Actions */}
                      <td className="px-6 py-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => {
                              setEditItem(item);
                              setShowItemModal(true);
                            }}
                            className="p-2 rounded-xl text-slate-600 hover:text-amber-600 hover:bg-amber-50 border border-transparent hover:border-amber-200 transition-all"
                            title={t('edit')}
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleDelete(item._id)}
                            className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 border border-transparent hover:border-rose-200 transition-all"
                            title={t('delete')}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* ── MOBILE CARDS ── */}
        <div className="md:hidden divide-y divide-slate-100">
          {filtered.length === 0 ? (
            <div className="text-center py-12 text-slate-400 p-4">
              <Package className="w-10 h-10 mx-auto text-slate-300 mb-2" />
              <p className="text-sm font-semibold text-slate-600">No vessels found</p>
            </div>
          ) : (
            filtered.map((item) => {
              const mat = getItemMaterial(item.name);
              const isLow = (item.totalStock || 0) <= 0;

              return (
                <div key={item._id} className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold border mb-1 ${mat.color}`}>
                        {mat.label}
                      </span>
                      <p className="font-bold text-slate-900 text-sm">{item.name}</p>
                    </div>
                    <span className="text-sm font-black text-slate-900">
                      ₹{item.pricePerUnit || 0}
                    </span>
                  </div>

                  <div className="flex items-center gap-3 text-xs text-slate-500">
                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full font-bold ${
                        isLow ? 'bg-rose-50 text-rose-700' : 'bg-emerald-50 text-emerald-800'
                      }`}
                    >
                      Stock: {item.totalStock}
                    </span>
                    <span>Alert: {item.alertThreshold || 20}%</span>
                    {item.externalVendor && <span>Vendor: {item.externalVendor}</span>}
                  </div>

                  <div className="flex gap-2 pt-1 border-t border-slate-50">
                    <button
                      onClick={() => {
                        setEditItem(item);
                        setShowItemModal(true);
                      }}
                      className="flex-1 flex items-center justify-center gap-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 py-2 rounded-xl text-xs font-bold transition-all"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      <span>{t('edit')}</span>
                    </button>
                    <button
                      onClick={() => handleDelete(item._id)}
                      className="flex-1 flex items-center justify-center gap-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 py-2 rounded-xl text-xs font-bold transition-all"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>{t('delete')}</span>
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* ── MODALS ── */}
      <ItemModal
        initial={editItem}
        isOpen={showItemModal}
        onClose={() => {
          setShowItemModal(false);
          setEditItem(null);
        }}
        onSave={handleSave}
      />

      <BulkModal
        isOpen={showBulkModal}
        onClose={() => setShowBulkModal(false)}
        onInsert={handleBulkInsert}
      />
    </div>
  );
}
