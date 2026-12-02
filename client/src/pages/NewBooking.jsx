import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, Link } from 'react-router-dom';
import { toast } from 'react-toastify';
import {
  CalendarCheck,
  PlusCircle,
  Search,
  Calendar,
  User,
  Phone,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  ArrowLeft,
  FileText,
  IndianRupee,
  Layers,
  Sparkles,
  RefreshCw,
  Tag,
  MapPin,
  ExternalLink
} from 'lucide-react';
import { getInventory, checkAvailability, createBooking } from '../services/api';
import { calculateRentalDays } from '../utils/rentalDuration';
import { MAX_ITEM_QUANTITY, getRemainingItemLimit, validateBookingItems } from '../utils/bookingValidation';

const EVENT_TYPES = ['Wedding', 'Temple Festival', 'Birthday', 'Corporate', 'Other'];

export default function NewBooking() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [inventory, setInventory] = useState([]);
  const [form, setForm] = useState({
    customerName: '',
    phone: '',
    address: '',
    gmapsLink: '',
    eventDate: '',
    returnDate: '',
    eventType: 'Wedding',
    advanceAmount: '',
    notes: '',
  });
  const [itemRows, setItemRows] = useState([{ itemId: '', quantity: 1 }]);
  const [availability, setAvailability] = useState(null);
  const [checkLoading, setCheckLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    getInventory()
      .then((r) => setInventory(r.data.data || []))
      .catch(() => toast.error('Failed to load inventory items'));
  }, []);

  const setField = (e) => setForm({ ...form, [e.target.name]: e.target.value });
  const addRow = () => setItemRows([...itemRows, { itemId: '', quantity: 1 }]);
  const removeRow = (i) => setItemRows(itemRows.filter((_, idx) => idx !== i));
  const updateRow = (i, field, val) => {
    const updated = [...itemRows];
    updated[i] = { ...updated[i], [field]: val };
    if (field === 'itemId' && val) {
      const limit = getRemainingItemLimit(updated, i);
      if ((Number(updated[i].quantity) || 1) > limit) {
        updated[i].quantity = limit;
        toast.warning(`Adjusted quantity to ${limit} (max ${MAX_ITEM_QUANTITY} per item)`);
      }
    }
    setItemRows(updated);
    setAvailability(null);
  };

  const handleQtyInput = (i, rawValue) => {
    if (rawValue === '') {
      updateRow(i, 'quantity', '');
      return;
    }
    const parsed = parseInt(String(rawValue).replace(/[^0-9]/g, ''), 10);
    if (Number.isNaN(parsed)) return;
    const maxForRow = getRemainingItemLimit(itemRows, i);
    if (parsed > maxForRow) {
      toast.warning(`Maximum ${MAX_ITEM_QUANTITY} units allowed per vessel item`, { toastId: 'admin-max-qty-warn' });
      updateRow(i, 'quantity', maxForRow);
      return;
    }
    updateRow(i, 'quantity', parsed);
  };

  const handleQtyBlur = (i) => {
    const num = Number(itemRows[i]?.quantity);
    const maxForRow = getRemainingItemLimit(itemRows, i);
    const normalized = !Number.isInteger(num) || num < 1 ? 1 : Math.min(maxForRow, num);
    if (normalized !== itemRows[i]?.quantity) {
      updateRow(i, 'quantity', normalized);
    }
  };

  const getPrice = (id) => inventory.find((i) => i._id === id)?.pricePerUnit || 0;
  const getRowTotal = (row) => (row.itemId ? getPrice(row.itemId) * Number(row.quantity || 0) : 0);
  const dailyTotal = itemRows.reduce((sum, r) => sum + getRowTotal(r), 0);
  const rentalDays = calculateRentalDays(form.eventDate, form.returnDate);
  const grandTotal = dailyTotal * rentalDays;
  const advance = Number(form.advanceAmount || 0);
  const balance = grandTotal - advance;

  const handleCheckStock = async () => {
    if (!form.eventDate) {
      toast.warning('Please select an event date first');
      return;
    }
    if (form.returnDate && form.returnDate < form.eventDate) {
      toast.warning('Return date cannot be earlier than event date');
      return;
    }
    const valid = itemRows.filter((r) => r.itemId && Number(r.quantity) > 0);
    if (!valid.length) {
      toast.warning('Select at least one vessel item to check availability');
      return;
    }
    setCheckLoading(true);
    try {
      const res = await checkAvailability({
        eventDate: form.eventDate,
        returnDate: form.returnDate || null,
        items: valid,
      });
      setAvailability(res.data);
      if (res.data?.available) {
        toast.success('All requested vessels are in stock!');
      } else {
        toast.warning('Some vessels have stock shortages for this date');
      }
    } catch {
      toast.error(t('error_occurred'));
    } finally {
      setCheckLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.customerName.trim() || !form.phone.trim() || !form.address.trim() || !form.eventDate || !form.returnDate) {
      toast.warning('Please complete all required customer fields including address and return date');
      return;
    }
    if (form.address.trim().length > 300) {
      toast.warning('Address must be 300 characters or fewer');
      return;
    }
    const cleanGmaps = form.gmapsLink.trim();
    if (cleanGmaps && !/^https?:\/\/.{4,}/i.test(cleanGmaps)) {
      toast.warning('Google Maps link must start with http:// or https://');
      return;
    }
    if (form.returnDate && form.returnDate < form.eventDate) {
      toast.warning('Return date cannot be earlier than event date');
      return;
    }
    if (advance > grandTotal && grandTotal > 0) {
      toast.warning('Advance payment cannot exceed the total rental amount');
      return;
    }
    const itemCheck = validateBookingItems(itemRows, inventory);
    if (!itemCheck.valid) {
      toast.warning(itemCheck.message);
      return;
    }
    const valid = itemCheck.validItems;

    setSubmitting(true);
    try {
      const res = await createBooking({
        ...form,
        address: form.address.trim(),
        gmapsLink: cleanGmaps,
        totalAmount: grandTotal,
        items: valid,
      });
      toast.success(t('booking_created'));
      navigate(`/bookings/${res.data.data._id}`);
    } catch (err) {
      toast.error(err.response?.data?.message || t('error_occurred'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      {/* ── HEADER BANNER ── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 sm:p-6 md:p-8 rounded-2xl sm:rounded-3xl bg-gradient-to-r from-amber-50 via-white to-orange-50 border border-amber-200/80 shadow-sm">
        <div className="space-y-1 sm:space-y-1.5">
          <Link
            to="/bookings"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-700 hover:text-amber-800 transition-colors mb-1"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to All Bookings</span>
          </Link>
          <h1 className="text-xl sm:text-2xl md:text-3xl font-black text-slate-900 tracking-tight">
            {t('new_booking')}
          </h1>
          <p className="text-xs sm:text-sm text-slate-500">
            Configure customer order, event schedule, vessel selection, and advance deposits
          </p>
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <button
            type="button"
            onClick={() => navigate('/bookings')}
            className="flex-1 sm:flex-none px-4 py-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold transition-all text-center"
          >
            {t('cancel')}
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={submitting}
            className="flex-1 sm:flex-none px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 disabled:opacity-50 text-white text-xs font-bold shadow-md shadow-amber-500/20 transition-all flex items-center justify-center gap-1.5 active:scale-95"
          >
            {submitting ? (
              <RefreshCw className="w-4 h-4 animate-spin" />
            ) : (
              <CheckCircle2 className="w-4 h-4" />
            )}
            <span>{submitting ? 'Confirming...' : 'Save & Issue Booking'}</span>
          </button>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* ── LEFT COLUMN: CUSTOMER & SCHEDULE (5 COLS) ── */}
        <div className="lg:col-span-5 space-y-4 sm:space-y-6">
          {/* Customer Details Card */}
          <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200/80 shadow-sm p-4 sm:p-6 space-y-4">
            <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100">
              <div className="w-8 h-8 rounded-xl bg-amber-500/10 text-amber-600 flex items-center justify-center">
                <User className="w-4 h-4" />
              </div>
              <div>
                <h3 className="font-bold text-slate-900 text-sm">Customer & Contact</h3>
                <p className="text-[11px] text-slate-400">Primary client contact information</p>
              </div>
            </div>

            <div className="space-y-3.5">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                  {t('customer_name')} <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                  <input
                    name="customerName"
                    type="text"
                    required
                    value={form.customerName}
                    onChange={setField}
                    placeholder="e.g. Meenakshi Sundaram"
                    className="w-full border border-slate-200 rounded-xl pl-10 pr-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/30 focus:border-amber-500 text-slate-800 font-medium"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                  {t('phone')} <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                  <input
                    name="phone"
                    type="tel"
                    required
                    value={form.phone}
                    onChange={setField}
                    placeholder="e.g. 9876543210"
                    className="w-full border border-slate-200 rounded-xl pl-10 pr-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/30 focus:border-amber-500 text-slate-800 font-medium"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                  {t('event_type')}
                </label>
                <div className="relative">
                  <Tag className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                  <select
                    name="eventType"
                    value={form.eventType}
                    onChange={setField}
                    className="w-full border border-slate-200 rounded-xl pl-10 pr-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/30 focus:border-amber-500 text-slate-800 font-medium bg-white cursor-pointer"
                  >
                    {EVENT_TYPES.map((e) => (
                      <option key={e} value={e}>
                        {e}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                  Address <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <MapPin className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                  <textarea
                    name="address"
                    rows={2}
                    required
                    maxLength={300}
                    value={form.address}
                    onChange={setField}
                    placeholder="Street, town / village & landmark"
                    className="w-full border border-slate-200 rounded-xl pl-10 pr-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/30 focus:border-amber-500 text-slate-800 font-medium"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                  Google Maps Link (Optional)
                </label>
                <div className="relative">
                  <ExternalLink className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                  <input
                    name="gmapsLink"
                    type="url"
                    maxLength={500}
                    value={form.gmapsLink}
                    onChange={setField}
                    placeholder="https://maps.google.com/... or maps.app.goo.gl/..."
                    className="w-full border border-slate-200 rounded-xl pl-10 pr-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/30 focus:border-amber-500 text-slate-800 font-medium"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Event Schedule Card */}
          <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200/80 shadow-sm p-4 sm:p-6 space-y-4">
            <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100">
              <div className="w-8 h-8 rounded-xl bg-amber-500/10 text-amber-600 flex items-center justify-center">
                <Calendar className="w-4 h-4" />
              </div>
              <div>
                <h3 className="font-bold text-slate-900 text-sm">Event Schedule</h3>
                <p className="text-[11px] text-slate-400">Dispatch and return booking timeline</p>
              </div>
            </div>

            <div className="space-y-3.5">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                  {t('event_date')} <span className="text-rose-500">*</span>
                </label>
                <input
                  type="date"
                  name="eventDate"
                  required
                  value={form.eventDate}
                  onChange={setField}
                  className="w-full border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/30 focus:border-amber-500 text-slate-800 font-medium"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                  {t('return_date')} <span className="text-rose-500">*</span>
                </label>
                <input
                  type="date"
                  name="returnDate"
                  required
                  value={form.returnDate}
                  onChange={setField}
                  min={form.eventDate}
                  className="w-full border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/30 focus:border-amber-500 text-slate-800 font-medium"
                />
                {form.eventDate && form.returnDate && form.returnDate >= form.eventDate && (
                  <p className="text-[11px] text-amber-700 font-semibold mt-1">
                    Duration: {rentalDays} {rentalDays === 1 ? 'Day' : 'Days'}
                    {rentalDays > 1 ? ` (${rentalDays}× daily rate)` : ''}
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                  {t('notes')} / Instructions
                </label>
                <textarea
                  name="notes"
                  rows={2}
                  value={form.notes}
                  onChange={setField}
                  placeholder="Special delivery notes, location hints..."
                  className="w-full border border-slate-200 rounded-xl p-3 text-xs focus:outline-none focus:ring-2 focus:ring-amber-500/30 focus:border-amber-500 text-slate-800"
                />
              </div>
            </div>
          </div>
        </div>

        {/* ── RIGHT COLUMN: VESSELS SELECTION & FINANCIALS (7 COLS) ── */}
        <div className="lg:col-span-7 space-y-4 sm:space-y-6">
          {/* Vessels Selection Card */}
          <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200/80 shadow-sm p-4 sm:p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-amber-500/10 text-amber-600 flex items-center justify-center">
                  <Layers className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 text-sm">Vessels & Items Required</h3>
                  <p className="text-[11px] text-slate-400">Select utensils and specify required quantities</p>
                </div>
              </div>

              <span className="text-xs font-bold text-slate-500 bg-slate-100 px-2.5 py-1 rounded-full">
                {itemRows.length} {itemRows.length === 1 ? 'Item' : 'Items'}
              </span>
            </div>

            {/* Items list */}
            <div className="space-y-3">
              {itemRows.map((row, i) => {
                const price = getPrice(row.itemId);
                const sub = getRowTotal(row);

                return (
                  <div
                    key={i}
                    className="p-3 sm:p-3.5 bg-slate-50/80 hover:bg-slate-50 rounded-2xl border border-slate-200/80 space-y-2.5 transition-colors"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                        Vessel #{i + 1}
                      </span>
                      {itemRows.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeRow(i)}
                          className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg transition-colors"
                          title="Remove item"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>

                    {/* Item Dropdown */}
                    <select
                      value={row.itemId}
                      onChange={(e) => updateRow(i, 'itemId', e.target.value)}
                      className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/30 focus:border-amber-500 bg-white font-medium text-slate-800 cursor-pointer"
                    >
                      <option value="">-- Choose Vessel / Appliance --</option>
                      {inventory.map((item) => (
                        <option key={item._id} value={item._id}>
                          {item.name} {item.pricePerUnit > 0 ? `(₹${item.pricePerUnit}/unit)` : ''}
                        </option>
                      ))}
                    </select>

                    {/* Quantity & Pricing Row */}
                    <div className="grid grid-cols-3 gap-2 text-xs pt-1 items-end">
                      <div>
                        <span className="block text-slate-400 font-semibold mb-1 text-[11px]">
                          Qty
                        </span>
                        {(() => {
                          const rowMax = getRemainingItemLimit(itemRows, i);
                          const qtyVal = Number(row.quantity) || 1;
                          return (
                            <div className="h-8 flex items-center border border-slate-200 rounded-lg bg-white overflow-hidden shadow-sm">
                              <button
                                type="button"
                                disabled={qtyVal <= 1}
                                onClick={() => updateRow(i, 'quantity', Math.max(1, qtyVal - 1))}
                                className="h-full px-2 text-slate-500 hover:bg-slate-100 disabled:opacity-40 font-black text-xs active:scale-95 flex items-center justify-center"
                              >
                                -
                              </button>
                              <input
                                type="number"
                                min="1"
                                max={rowMax}
                                step="1"
                                value={row.quantity}
                                onChange={(e) => handleQtyInput(i, e.target.value)}
                                onBlur={() => handleQtyBlur(i)}
                                className="w-full h-full text-xs text-center font-bold text-slate-800 bg-transparent focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                              />
                              <button
                                type="button"
                                disabled={qtyVal >= rowMax}
                                onClick={() => updateRow(i, 'quantity', Math.min(rowMax, qtyVal + 1))}
                                className="h-full px-2 text-slate-500 hover:bg-slate-100 disabled:opacity-40 font-black text-xs active:scale-95 flex items-center justify-center"
                              >
                                +
                              </button>
                            </div>
                          );
                        })()}
                      </div>

                      <div>
                        <span className="block text-slate-400 font-semibold mb-1 text-[11px]">Rate</span>
                        <div className="w-full h-8 border border-slate-200/80 rounded-lg px-2 flex items-center justify-center font-bold text-slate-700 bg-white truncate">
                          ₹{price}
                        </div>
                      </div>

                      <div>
                        <span className="block text-slate-400 font-semibold mb-1 text-[11px]">Subtotal</span>
                        <div className="w-full h-8 border border-emerald-200 rounded-lg px-2 flex items-center justify-center font-black text-emerald-700 bg-emerald-50 truncate">
                          ₹{sub.toLocaleString('en-IN')}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Action Bar for items */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-2">
              <button
                type="button"
                onClick={addRow}
                className="flex-1 border border-dashed border-amber-300 hover:border-amber-400 bg-amber-50/50 hover:bg-amber-50 text-amber-800 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5"
              >
                <PlusCircle className="w-4 h-4 text-amber-600" />
                <span>+ Add Another Vessel</span>
              </button>

              <button
                type="button"
                onClick={handleCheckStock}
                disabled={checkLoading}
                className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-all flex items-center justify-center gap-1.5 disabled:opacity-50"
              >
                {checkLoading ? (
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Search className="w-3.5 h-3.5 text-slate-500" />
                )}
                <span>Check Stock</span>
              </button>
            </div>

            {/* Stock Availability Feedback Card */}
            {availability && (
              <div
                className={`rounded-2xl p-4 border text-xs space-y-2 animate-fadeIn ${
                  availability.available
                    ? 'bg-emerald-50/70 border-emerald-200 text-emerald-800'
                    : 'bg-rose-50/70 border-rose-200 text-rose-800'
                }`}
              >
                <div className="flex items-center gap-2 font-bold text-sm">
                  {availability.available ? (
                    <>
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                      <span>All Items Available in Stock for Event Date!</span>
                    </>
                  ) : (
                    <>
                      <AlertTriangle className="w-4 h-4 text-rose-600" />
                      <span>Stock Shortage Detected for Event Date</span>
                    </>
                  )}
                </div>

                {availability.shortages?.length > 0 && (
                  <div className="space-y-1 pt-1 text-xs text-rose-700">
                    {availability.shortages.map((s, i) => (
                      <p key={i}>
                        • <strong>{s.itemName}</strong>: Need {s.shortageQty} more units
                        {s.externalVendor && (
                          <span className="text-slate-600"> (Vendor: {s.externalVendor})</span>
                        )}
                      </p>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Financials & Submission Card */}
          <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200/80 shadow-sm p-4 sm:p-6 space-y-4">
            <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100">
              <div className="w-8 h-8 rounded-xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center">
                <IndianRupee className="w-4 h-4" />
              </div>
              <div>
                <h3 className="font-bold text-slate-900 text-sm">Payment & Settlement</h3>
                <p className="text-[11px] text-slate-400">Total tariff calculation and advance deposit</p>
              </div>
            </div>

            {/* Grand Total Bar */}
            <div className="p-4 rounded-2xl bg-gradient-to-r from-slate-900 to-slate-800 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-2 shadow-md">
              <div>
                <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Estimated Total</p>
                <p className="text-2xl font-black text-amber-400 mt-0.5">
                  ₹{grandTotal.toLocaleString('en-IN')}
                </p>
                {rentalDays > 1 && dailyTotal > 0 && (
                  <p className="text-xs text-slate-300 mt-0.5">
                    ₹{dailyTotal.toLocaleString('en-IN')}/day × {rentalDays} days
                  </p>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs px-2.5 py-1 rounded-full bg-amber-500/20 text-amber-300 border border-amber-400/30 font-bold">
                  {rentalDays} {rentalDays === 1 ? 'Day' : 'Days'}
                </span>
                <span className="text-xs px-3 py-1 rounded-full bg-slate-800 text-slate-300 border border-slate-700">
                  {itemRows.filter((r) => r.itemId).length} Vessels Selected
                </span>
              </div>
            </div>

            {/* Advance Input */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                  {t('advance_amount')} (₹)
                </label>
                <div className="relative">
                  <span className="absolute left-3.5 top-2.5 text-slate-400 font-bold text-sm">₹</span>
                  <input
                    type="number"
                    min="0"
                    name="advanceAmount"
                    value={form.advanceAmount}
                    onChange={setField}
                    placeholder="0"
                    className="w-full border border-slate-200 rounded-xl pl-8 pr-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/30 focus:border-amber-500 text-slate-800 font-bold"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                  {t('balance_due')} (₹)
                </label>
                <div
                  className={`w-full border rounded-xl px-3.5 py-2.5 text-sm font-bold flex items-center justify-between ${
                    balance > 0
                      ? 'bg-amber-50 border-amber-200 text-amber-800'
                      : 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  }`}
                >
                  <span>₹{Math.max(0, balance).toLocaleString('en-IN')}</span>
                  <span className="text-[10px] uppercase font-bold">
                    {balance > 0 ? 'Pending' : 'Settled'}
                  </span>
                </div>
              </div>
            </div>

            {/* Final Form Actions */}
            <div className="pt-2">
              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 disabled:opacity-50 text-white font-bold text-sm shadow-md shadow-amber-500/20 active:scale-95 transition-all flex items-center justify-center gap-2"
              >
                {submitting ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Creating Booking...</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Confirm & Generate Booking</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </form>
    </div>
  );
}
