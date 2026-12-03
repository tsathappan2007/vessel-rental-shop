import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, Link } from 'react-router-dom';
import { toast } from 'react-toastify';
import {
  PlusCircle,
  Search,
  Calendar,
  User,
  Phone,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  ArrowLeft,
  IndianRupee,
  Layers,
  RefreshCw,
  Tag,
  MapPin,
  ExternalLink,
  QrCode,
  Store,
} from 'lucide-react';
import { getInventory, checkAvailability, createBooking } from '../services/api';
import { FieldError, fieldInputBorder, focusFirstInvalidField } from '../components/FieldError';
import { calculateRentalDays } from '../utils/rentalDuration';
import {
  EVENT_TYPES,
  MAX_ADDRESS_LENGTH,
  MAX_ADVANCE_BOOKING_DAYS,
  MAX_GMAPS_LENGTH,
  MAX_ITEM_QUANTITY,
  MAX_NAME_LENGTH,
  MAX_NOTES_LENGTH,
  MAX_RENTAL_DAYS,
  addDaysToYmd,
  formatLocalDateYmd,
  getRemainingItemLimit,
  normalizeIndianPhone,
  validateAddress,
  validateBookingItems,
  validateCustomerName,
  validateEventDates,
  validateEventType,
  validateGoogleMapsUrl,
  validateNotes,
  validateUpiRef,
  validateWholeRupeeAmount,
} from '../utils/bookingValidation';

const ORDERED_ERROR_KEYS = [
  'customerName',
  'phone',
  'eventType',
  'address',
  'gmapsLink',
  'eventDate',
  'returnDate',
  'notes',
  'items',
  'advanceAmount',
  'upiTransactionRef',
];

export default function NewBooking() {
  const { t } = useTranslation();
  const navigate = useNavigate();

  const todayStr = formatLocalDateYmd();
  const maxEventDateStr = addDaysToYmd(todayStr, MAX_ADVANCE_BOOKING_DAYS);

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
  const [paymentMode, setPaymentMode] = useState('Cash'); // 'Cash' or 'UPI'
  const [upiTransactionRef, setUpiTransactionRef] = useState('');
  const [itemRows, setItemRows] = useState([{ itemId: '', quantity: 1 }]);
  const [availability, setAvailability] = useState(null);
  const [checkLoading, setCheckLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [errors, setErrors] = useState({});
  const [rowErrors, setRowErrors] = useState([]);
  const [touched, setTouched] = useState({});
  const fieldRefs = useRef({});

  const registerRef = (key) => (el) => {
    fieldRefs.current[key] = el;
  };

  useEffect(() => {
    getInventory()
      .then((r) => setInventory(r.data.data || []))
      .catch(() => toast.error('Failed to load inventory items'));
  }, []);

  const getPrice = (id) => inventory.find((i) => i._id === id)?.pricePerUnit || 0;
  const getRowTotal = (row) => (row.itemId ? getPrice(row.itemId) * Math.max(0, Number(row.quantity) || 0) : 0);
  const dailyTotal = itemRows.reduce((sum, r) => sum + getRowTotal(r), 0);
  const rentalDays = calculateRentalDays(form.eventDate, form.returnDate);
  const grandTotal = dailyTotal * rentalDays;

  const maxReturnDateStr = form.eventDate
    ? addDaysToYmd(form.eventDate, MAX_RENTAL_DAYS)
    : addDaysToYmd(todayStr, MAX_ADVANCE_BOOKING_DAYS + MAX_RENTAL_DAYS);

  const advValidation = validateWholeRupeeAmount(form.advanceAmount, {
    min: 0,
    max: grandTotal,
    required: false,
    label: 'Advance amount',
  });
  const advance = advValidation.valid ? advValidation.value : 0;
  const balance = Math.max(0, grandTotal - advance);

  const computeFieldError = (
    name,
    nextForm = form,
    nextMode = paymentMode,
    nextUtr = upiTransactionRef,
    nextGrandTotal = grandTotal
  ) => {
    switch (name) {
      case 'customerName':
        return validateCustomerName(nextForm.customerName).error;
      case 'phone':
        return normalizeIndianPhone(nextForm.phone).error;
      case 'eventType':
        return validateEventType(nextForm.eventType).error;
      case 'address':
        return validateAddress(nextForm.address).error;
      case 'gmapsLink':
        return validateGoogleMapsUrl(nextForm.gmapsLink).error;
      case 'notes':
        return validateNotes(nextForm.notes).error;
      case 'eventDate':
      case 'returnDate':
        return validateEventDates(nextForm.eventDate, nextForm.returnDate, { minToday: true }).errors[name];
      case 'advanceAmount':
        return validateWholeRupeeAmount(nextForm.advanceAmount, {
          min: 0,
          max: nextGrandTotal,
          required: false,
          label: 'Advance amount',
        }).error;
      case 'upiTransactionRef': {
        const advCheck = validateWholeRupeeAmount(nextForm.advanceAmount, {
          min: 0,
          max: nextGrandTotal,
          required: false,
          label: 'Advance amount',
        });
        if (nextMode !== 'UPI' || !advCheck.valid || advCheck.value <= 0) return '';
        return validateUpiRef(nextUtr, { required: false }).error;
      }
      default:
        return '';
    }
  };

  const handleFieldBlur = (name) => {
    setTouched((prev) => ({ ...prev, [name]: true }));
    if (name === 'eventDate' || name === 'returnDate') {
      const dateRes = validateEventDates(form.eventDate, form.returnDate, { minToday: true });
      setErrors((prev) => ({
        ...prev,
        eventDate: touched.eventDate || name === 'eventDate' ? dateRes.errors.eventDate : prev.eventDate,
        returnDate: touched.returnDate || name === 'returnDate' ? dateRes.errors.returnDate : prev.returnDate,
      }));
      return;
    }
    setErrors((prev) => ({ ...prev, [name]: computeFieldError(name) }));
  };

  const setField = (e) => {
    const { name, value } = e.target;
    const nextForm = { ...form, [name]: value };
    setForm(nextForm);

    if (name === 'eventDate' || name === 'returnDate') {
      setAvailability(null);
      if (touched.eventDate || touched.returnDate || errors.eventDate || errors.returnDate) {
        const dateRes = validateEventDates(nextForm.eventDate, nextForm.returnDate, { minToday: true });
        setErrors((prev) => ({
          ...prev,
          eventDate: touched.eventDate || name === 'eventDate' ? dateRes.errors.eventDate : prev.eventDate,
          returnDate: touched.returnDate || name === 'returnDate' ? dateRes.errors.returnDate : prev.returnDate,
        }));
      }
      return;
    }

    if (touched[name] || errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: computeFieldError(name, nextForm) }));
    }
  };

  const syncItemValidation = (nextRows) => {
    const check = validateBookingItems(nextRows, inventory);
    setRowErrors(check.rowErrors);
    setErrors((prev) => ({ ...prev, items: check.valid ? '' : check.message }));
  };

  const addRow = () => {
    const nextRows = [...itemRows, { itemId: '', quantity: 1 }];
    setItemRows(nextRows);
    setRowErrors((prev) => [...prev, '']);
  };

  const removeRow = (i) => {
    const nextRows = itemRows.filter((_, idx) => idx !== i);
    setItemRows(nextRows);
    setAvailability(null);
    if (touched.items || rowErrors.some(Boolean)) {
      syncItemValidation(nextRows);
    }
  };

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
    if (touched.items || rowErrors[i] || errors.items) {
      syncItemValidation(updated);
    }
  };

  const handleQtyInput = (i, rawValue) => {
    const updated = [...itemRows];
    updated[i] = { ...updated[i], quantity: rawValue };
    setItemRows(updated);
    setAvailability(null);
    setTouched((prev) => ({ ...prev, items: true }));
    syncItemValidation(updated);
  };

  const handleQtyBlur = () => {
    setTouched((prev) => ({ ...prev, items: true }));
    syncItemValidation(itemRows);
  };

  const handleModeChange = (nextMode) => {
    setPaymentMode(nextMode);
    if (nextMode === 'Cash') {
      setErrors((prev) => ({ ...prev, upiTransactionRef: '' }));
    } else if (touched.upiTransactionRef || errors.upiTransactionRef) {
      setErrors((prev) => ({
        ...prev,
        upiTransactionRef: computeFieldError('upiTransactionRef', form, nextMode, upiTransactionRef, grandTotal),
      }));
    }
  };

  const handleUtrChange = (val) => {
    setUpiTransactionRef(val);
    if (touched.upiTransactionRef || errors.upiTransactionRef) {
      setErrors((prev) => ({
        ...prev,
        upiTransactionRef: computeFieldError('upiTransactionRef', form, paymentMode, val, grandTotal),
      }));
    }
  };

  const handleCheckStock = async () => {
    const dateRes = validateEventDates(form.eventDate, form.returnDate || form.eventDate, { minToday: true });
    const itemCheck = validateBookingItems(itemRows, inventory);

    if (!dateRes.valid || !itemCheck.valid) {
      setTouched((prev) => ({
        ...prev,
        eventDate: true,
        returnDate: Boolean(form.returnDate) || prev.returnDate,
        items: true,
      }));
      setErrors((prev) => ({
        ...prev,
        eventDate: dateRes.errors.eventDate,
        returnDate: form.returnDate ? dateRes.errors.returnDate : prev.returnDate,
        items: itemCheck.valid ? '' : itemCheck.message,
      }));
      setRowErrors(itemCheck.rowErrors);

      const firstErr = dateRes.errors.eventDate || (form.returnDate ? dateRes.errors.returnDate : '') || itemCheck.message;
      toast.warning(firstErr || 'Please check event dates and selected vessels');
      return;
    }

    setCheckLoading(true);
    try {
      const res = await checkAvailability({
        eventDate: form.eventDate,
        returnDate: form.returnDate || null,
        items: itemCheck.validItems,
      });
      setAvailability(res.data);
      if (res.data?.available) {
        toast.success('All requested vessels are in stock!');
      } else {
        toast.warning('Some vessels have stock shortages for this date');
      }
    } catch (err) {
      toast.error(err.response?.data?.message || t('error_occurred'));
    } finally {
      setCheckLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e?.preventDefault();

    const nameRes = validateCustomerName(form.customerName);
    const phoneRes = normalizeIndianPhone(form.phone);
    const eventTypeRes = validateEventType(form.eventType);
    const addressRes = validateAddress(form.address);
    const gmapsRes = validateGoogleMapsUrl(form.gmapsLink);
    const notesRes = validateNotes(form.notes);
    const datesRes = validateEventDates(form.eventDate, form.returnDate, { minToday: true });
    const itemCheck = validateBookingItems(itemRows, inventory);
    const advRes = validateWholeRupeeAmount(form.advanceAmount, {
      min: 0,
      max: grandTotal,
      required: false,
      label: 'Advance amount',
    });

    const utrRes =
      paymentMode === 'UPI' && advRes.valid && advRes.value > 0
        ? validateUpiRef(upiTransactionRef, { required: false })
        : { valid: true, clean: '', error: '' };

    const nextErrors = {
      customerName: nameRes.error,
      phone: phoneRes.error,
      eventType: eventTypeRes.error,
      address: addressRes.error,
      gmapsLink: gmapsRes.error,
      eventDate: datesRes.errors.eventDate,
      returnDate: datesRes.errors.returnDate,
      notes: notesRes.error,
      items: itemCheck.valid ? '' : itemCheck.message,
      advanceAmount: advRes.error,
      upiTransactionRef: utrRes.error,
    };

    setErrors(nextErrors);
    setRowErrors(itemCheck.rowErrors);
    setTouched({
      customerName: true,
      phone: true,
      eventType: true,
      address: true,
      gmapsLink: true,
      eventDate: true,
      returnDate: true,
      notes: true,
      items: true,
      advanceAmount: true,
      upiTransactionRef: true,
    });

    const firstKey = focusFirstInvalidField(fieldRefs, ORDERED_ERROR_KEYS, nextErrors);
    if (firstKey) {
      if (firstKey === 'items') {
        const firstRowIdx = itemCheck.rowErrors.findIndex(Boolean);
        const rowEl = fieldRefs.current?.[`item_${firstRowIdx}`];
        if (rowEl) {
          rowEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
          rowEl.focus({ preventScroll: true });
        }
      }
      toast.warning(nextErrors[firstKey]);
      return;
    }

    setSubmitting(true);
    try {
      const effectiveMode = advRes.value > 0 ? paymentMode : 'None';
      const res = await createBooking({
        customerName: nameRes.clean,
        phone: phoneRes.clean,
        eventType: eventTypeRes.clean,
        address: addressRes.clean,
        gmapsLink: gmapsRes.clean,
        eventDate: form.eventDate,
        returnDate: form.returnDate,
        notes: notesRes.clean,
        advanceAmount: advRes.value,
        paymentMode: effectiveMode,
        upiTransactionRef: effectiveMode === 'UPI' ? utrRes.clean : '',
        totalAmount: grandTotal,
        items: itemCheck.validItems,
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

      <form onSubmit={handleSubmit} noValidate className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* ── LEFT COLUMN: CUSTOMER & SCHEDULE (5 COLS) ── */}
        <div className="lg:col-span-5 space-y-4 sm:space-y-6">
          {/* Customer Details Card */}
          <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200/80 shadow-sm p-4 sm:p-6 space-y-4">
            <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100">
              <div className="w-8 h-8 rounded-xl bg-amber-500/10 text-amber-600 flex items-center justify-center">
                <User className="w-4 h-4" />
              </div>
              <div>
                <h3 className="font-bold text-slate-900 text-sm">Customer &amp; Contact</h3>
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
                    ref={registerRef('customerName')}
                    name="customerName"
                    type="text"
                    maxLength={MAX_NAME_LENGTH}
                    value={form.customerName}
                    onChange={setField}
                    onBlur={() => handleFieldBlur('customerName')}
                    aria-invalid={Boolean(errors.customerName)}
                    placeholder="e.g. Meenakshi Sundaram"
                    className={`w-full border rounded-xl pl-10 pr-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 text-slate-800 font-medium ${fieldInputBorder(
                      errors.customerName,
                      'border-slate-200 focus:ring-amber-500/30 focus:border-amber-500'
                    )}`}
                  />
                </div>
                <FieldError message={errors.customerName} />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                  {t('phone')} <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                  <input
                    ref={registerRef('phone')}
                    name="phone"
                    type="tel"
                    inputMode="tel"
                    maxLength={15}
                    value={form.phone}
                    onChange={setField}
                    onBlur={() => handleFieldBlur('phone')}
                    aria-invalid={Boolean(errors.phone)}
                    placeholder="e.g. 9876543210"
                    className={`w-full border rounded-xl pl-10 pr-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 text-slate-800 font-medium ${fieldInputBorder(
                      errors.phone,
                      'border-slate-200 focus:ring-amber-500/30 focus:border-amber-500'
                    )}`}
                  />
                </div>
                <FieldError message={errors.phone} />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                  {t('event_type')}
                </label>
                <div className="relative">
                  <Tag className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                  <select
                    ref={registerRef('eventType')}
                    name="eventType"
                    value={form.eventType}
                    onChange={setField}
                    onBlur={() => handleFieldBlur('eventType')}
                    aria-invalid={Boolean(errors.eventType)}
                    className={`w-full border rounded-xl pl-10 pr-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 text-slate-800 font-medium bg-white cursor-pointer ${fieldInputBorder(
                      errors.eventType,
                      'border-slate-200 focus:ring-amber-500/30 focus:border-amber-500'
                    )}`}
                  >
                    {EVENT_TYPES.map((ev) => (
                      <option key={ev} value={ev}>
                        {ev}
                      </option>
                    ))}
                  </select>
                </div>
                <FieldError message={errors.eventType} />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
                    Address <span className="text-rose-500">*</span>
                  </label>
                  <span className="text-[10px] font-semibold text-slate-400">
                    {form.address.length}/{MAX_ADDRESS_LENGTH}
                  </span>
                </div>
                <div className="relative">
                  <MapPin className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                  <textarea
                    ref={registerRef('address')}
                    name="address"
                    rows={2}
                    maxLength={MAX_ADDRESS_LENGTH}
                    value={form.address}
                    onChange={setField}
                    onBlur={() => handleFieldBlur('address')}
                    aria-invalid={Boolean(errors.address)}
                    placeholder="Street, town / village & landmark"
                    className={`w-full border rounded-xl pl-10 pr-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 text-slate-800 font-medium ${fieldInputBorder(
                      errors.address,
                      'border-slate-200 focus:ring-amber-500/30 focus:border-amber-500'
                    )}`}
                  />
                </div>
                <FieldError message={errors.address} />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                  Google Maps Link (Optional)
                </label>
                <div className="relative">
                  <ExternalLink className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                  <input
                    ref={registerRef('gmapsLink')}
                    name="gmapsLink"
                    type="url"
                    maxLength={MAX_GMAPS_LENGTH}
                    value={form.gmapsLink}
                    onChange={setField}
                    onBlur={() => handleFieldBlur('gmapsLink')}
                    aria-invalid={Boolean(errors.gmapsLink)}
                    placeholder="https://maps.google.com/... or maps.app.goo.gl/..."
                    className={`w-full border rounded-xl pl-10 pr-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 text-slate-800 font-medium ${fieldInputBorder(
                      errors.gmapsLink,
                      'border-slate-200 focus:ring-amber-500/30 focus:border-amber-500'
                    )}`}
                  />
                </div>
                <FieldError message={errors.gmapsLink} />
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
                  ref={registerRef('eventDate')}
                  type="date"
                  name="eventDate"
                  min={todayStr}
                  max={maxEventDateStr}
                  value={form.eventDate}
                  onChange={setField}
                  onBlur={() => handleFieldBlur('eventDate')}
                  aria-invalid={Boolean(errors.eventDate)}
                  className={`w-full border rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 text-slate-800 font-medium ${fieldInputBorder(
                    errors.eventDate,
                    'border-slate-200 focus:ring-amber-500/30 focus:border-amber-500'
                  )}`}
                />
                <FieldError message={errors.eventDate} />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                  {t('return_date')} <span className="text-rose-500">*</span>
                </label>
                <input
                  ref={registerRef('returnDate')}
                  type="date"
                  name="returnDate"
                  min={form.eventDate || todayStr}
                  max={maxReturnDateStr}
                  value={form.returnDate}
                  onChange={setField}
                  onBlur={() => handleFieldBlur('returnDate')}
                  aria-invalid={Boolean(errors.returnDate)}
                  className={`w-full border rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 text-slate-800 font-medium ${fieldInputBorder(
                    errors.returnDate,
                    'border-slate-200 focus:ring-amber-500/30 focus:border-amber-500'
                  )}`}
                />
                <FieldError message={errors.returnDate} />
                {!errors.returnDate &&
                  !errors.eventDate &&
                  form.eventDate &&
                  form.returnDate &&
                  form.returnDate >= form.eventDate && (
                    <p className="text-[11px] text-amber-700 font-semibold mt-1">
                      Duration: {rentalDays} {rentalDays === 1 ? 'Day' : 'Days'}
                      {rentalDays > 1 ? ` (${rentalDays}× daily rate)` : ''}
                    </p>
                  )}
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
                    {t('notes')} / Instructions
                  </label>
                  <span className="text-[10px] font-semibold text-slate-400">
                    {form.notes.length}/{MAX_NOTES_LENGTH}
                  </span>
                </div>
                <textarea
                  ref={registerRef('notes')}
                  name="notes"
                  rows={2}
                  maxLength={MAX_NOTES_LENGTH}
                  value={form.notes}
                  onChange={setField}
                  onBlur={() => handleFieldBlur('notes')}
                  aria-invalid={Boolean(errors.notes)}
                  placeholder="Special delivery notes, location hints..."
                  className={`w-full border rounded-xl p-3 text-xs focus:outline-none focus:ring-2 text-slate-800 ${fieldInputBorder(
                    errors.notes,
                    'border-slate-200 focus:ring-amber-500/30 focus:border-amber-500'
                  )}`}
                />
                <FieldError message={errors.notes} />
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
                  <h3 className="font-bold text-slate-900 text-sm">Vessels &amp; Items Required</h3>
                  <p className="text-[11px] text-slate-400">Select utensils and specify required quantities</p>
                </div>
              </div>

              <span className="text-xs font-bold text-slate-500 bg-slate-100 px-2.5 py-1 rounded-full">
                {itemRows.length} {itemRows.length === 1 ? 'Item' : 'Items'}
              </span>
            </div>

            <div className="space-y-3" ref={registerRef('items')}>
              {itemRows.map((row, i) => {
                const price = getPrice(row.itemId);
                const sub = getRowTotal(row);
                const rowErr = rowErrors[i];
                const selectedElsewhere = new Set(
                  itemRows.filter((_, idx) => idx !== i && Boolean(_.itemId)).map((r) => r.itemId)
                );

                return (
                  <div
                    key={i}
                    className={`p-3 sm:p-3.5 rounded-2xl border space-y-2.5 transition-colors ${
                      rowErr ? 'bg-rose-50/40 border-rose-300' : 'bg-slate-50/80 hover:bg-slate-50 border-slate-200/80'
                    }`}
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

                    <select
                      ref={registerRef(`item_${i}`)}
                      value={row.itemId}
                      onChange={(e) => updateRow(i, 'itemId', e.target.value)}
                      aria-invalid={Boolean(rowErr)}
                      className={`w-full border rounded-xl px-3 py-2 text-xs sm:text-sm focus:outline-none focus:ring-2 bg-white font-medium text-slate-800 cursor-pointer ${fieldInputBorder(
                        rowErr,
                        'border-slate-200 focus:ring-amber-500/30 focus:border-amber-500'
                      )}`}
                    >
                      <option value="">-- Choose Vessel / Appliance --</option>
                      {inventory.map((item) => {
                        const disabled = selectedElsewhere.has(item._id);
                        return (
                          <option key={item._id} value={item._id} disabled={disabled}>
                            {item.name} {item.pricePerUnit > 0 ? `(₹${item.pricePerUnit}/unit)` : ''}
                            {disabled ? ' (Already selected)' : ''}
                          </option>
                        );
                      })}
                    </select>

                    <div className="grid grid-cols-3 gap-2 text-xs pt-1 items-end">
                      <div>
                        <span className="block text-slate-400 font-semibold mb-1 text-[11px]">Qty</span>
                        {(() => {
                          const rowMax = getRemainingItemLimit(itemRows, i);
                          const qtyVal = Number(row.quantity) || 0;
                          const intQty = Math.floor(qtyVal);
                          return (
                            <div
                              className={`h-8 flex items-center border rounded-lg bg-white overflow-hidden shadow-sm ${
                                rowErr ? 'border-rose-400' : 'border-slate-200'
                              }`}
                            >
                              <button
                                type="button"
                                disabled={intQty <= 1}
                                onClick={() => updateRow(i, 'quantity', Math.max(1, intQty - 1))}
                                className="h-full px-2 text-slate-500 hover:bg-slate-100 disabled:opacity-40 font-black text-xs active:scale-95 flex items-center justify-center"
                              >
                                -
                              </button>
                              <input
                                type="text"
                                inputMode="numeric"
                                maxLength={4}
                                value={row.quantity}
                                onChange={(e) => handleQtyInput(i, e.target.value)}
                                onBlur={handleQtyBlur}
                                aria-label={`Quantity for vessel ${i + 1}`}
                                className="w-full h-full text-xs text-center font-bold text-slate-800 bg-transparent focus:outline-none"
                              />
                              <button
                                type="button"
                                disabled={intQty >= rowMax}
                                onClick={() => updateRow(i, 'quantity', Math.min(rowMax, intQty + 1))}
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
                    <FieldError message={rowErr} />
                  </div>
                );
              })}
            </div>
            {errors.items && !rowErrors.some(Boolean) && <FieldError message={errors.items} />}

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
                <h3 className="font-bold text-slate-900 text-sm">Payment &amp; Settlement</h3>
                <p className="text-[11px] text-slate-400">Total tariff calculation and advance deposit</p>
              </div>
            </div>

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

            {/* Payment Mode Selector */}
            <div>
              <span className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                Advance Payment Mode
              </span>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => handleModeChange('Cash')}
                  className={`p-3 rounded-xl border-2 text-left transition-all flex items-center gap-2.5 ${
                    paymentMode === 'Cash'
                      ? 'border-amber-500 bg-amber-50/50 text-slate-900'
                      : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                  }`}
                >
                  <Store className={`w-4 h-4 shrink-0 ${paymentMode === 'Cash' ? 'text-amber-600' : 'text-slate-400'}`} />
                  <div>
                    <p className="text-xs font-bold">Cash at Store</p>
                    <p className="text-[10px] text-slate-500">In-person cash deposit</p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => handleModeChange('UPI')}
                  className={`p-3 rounded-xl border-2 text-left transition-all flex items-center gap-2.5 ${
                    paymentMode === 'UPI'
                      ? 'border-amber-500 bg-amber-50/50 text-slate-900'
                      : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                  }`}
                >
                  <QrCode className={`w-4 h-4 shrink-0 ${paymentMode === 'UPI' ? 'text-amber-600' : 'text-slate-400'}`} />
                  <div>
                    <p className="text-xs font-bold">UPI Transfer</p>
                    <p className="text-[10px] text-slate-500">GPay / PhonePe / Paytm</p>
                  </div>
                </button>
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
                    ref={registerRef('advanceAmount')}
                    type="text"
                    inputMode="numeric"
                    maxLength={8}
                    name="advanceAmount"
                    value={form.advanceAmount}
                    onChange={setField}
                    onBlur={() => handleFieldBlur('advanceAmount')}
                    aria-invalid={Boolean(errors.advanceAmount)}
                    placeholder="0"
                    className={`w-full border rounded-xl pl-8 pr-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 text-slate-800 font-bold ${fieldInputBorder(
                      errors.advanceAmount,
                      'border-slate-200 focus:ring-amber-500/30 focus:border-amber-500'
                    )}`}
                  />
                </div>
                <FieldError message={errors.advanceAmount} />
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
                  <span>₹{balance.toLocaleString('en-IN')}</span>
                  <span className="text-[10px] uppercase font-bold">
                    {balance > 0 ? 'Pending' : 'Settled'}
                  </span>
                </div>
              </div>
            </div>

            {paymentMode === 'UPI' && advance > 0 && (
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                  UPI Reference / UTR Number (Optional)
                </label>
                <input
                  ref={registerRef('upiTransactionRef')}
                  type="text"
                  maxLength={40}
                  value={upiTransactionRef}
                  onChange={(e) => handleUtrChange(e.target.value)}
                  onBlur={() => handleFieldBlur('upiTransactionRef')}
                  aria-invalid={Boolean(errors.upiTransactionRef)}
                  placeholder="6-40 alphanumeric chars (e.g. 412389123456)"
                  className={`w-full border rounded-xl px-3.5 py-2.5 text-sm font-mono font-bold text-slate-800 focus:outline-none focus:ring-2 ${fieldInputBorder(
                    errors.upiTransactionRef,
                    'border-slate-200 focus:ring-amber-500/30 focus:border-amber-500'
                  )}`}
                />
                <FieldError message={errors.upiTransactionRef} />
              </div>
            )}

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
                    <span>Confirm &amp; Generate Booking</span>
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
