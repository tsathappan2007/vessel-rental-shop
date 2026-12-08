import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import { toast } from 'react-toastify';
import {
  Search,
  Calendar,
  User,
  Phone,
  Trash2,
  CheckCircle2,
  ArrowLeft,
  Sparkles,
  RefreshCw,
  Tag,
  ExternalLink,
  Copy,
  MapPin,
  PlusCircle,
} from 'lucide-react';
import { getInventory, createBooking, getShopInfo, getPublicEventSetById } from '../services/api';
import LocalQrCode from '../components/LocalQrCode';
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
import { SHOP_GMAPS_LINK } from '../utils/shopLocation';

const ORDERED_ERROR_KEYS = [
  'customerName',
  'phone',
  'eventDate',
  'returnDate',
  'eventType',
  'notes',
  'address',
  'gmapsLink',
  'items',
  'paymentMode',
  'advanceAmount',
  'upiTransactionRef',
];

export default function CustomerBooking() {
  useTranslation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const preselectedItemId = searchParams.get('item');
  const preselectedEventSetId = searchParams.get('eventSet');

  const todayStr = formatLocalDateYmd();
  const maxEventDateStr = addDaysToYmd(todayStr, MAX_ADVANCE_BOOKING_DAYS);

  const [inventory, setInventory] = useState([]);
  const [loadedEventSetName, setLoadedEventSetName] = useState('');
  const [shop, setShop] = useState({
    name: 'Amman Vessels Rental Shop',
    phone: '+91 9443401815',
    upiId: '9443401815@upi',
  });
  const [form, setForm] = useState({
    customerName: '',
    phone: '',
    address: '',
    gmapsLink: '',
    eventDate: '',
    returnDate: '',
    eventType: 'Wedding',
    notes: '',
  });

  const [itemRows, setItemRows] = useState([{ itemId: '', quantity: 1 }]);
  const [paymentMode, setPaymentMode] = useState('UPI'); // 'UPI' or 'Cash'
  const [advanceAmount, setAdvanceAmount] = useState('500');
  const [upiTransactionRef, setUpiTransactionRef] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [errors, setErrors] = useState({});
  const [rowErrors, setRowErrors] = useState([]);
  const [touched, setTouched] = useState({});
  const fieldRefs = useRef({});

  const registerRef = (key) => (el) => {
    fieldRefs.current[key] = el;
  };

  // Load shop info & inventory
  useEffect(() => {
    getShopInfo()
      .then((r) => {
        const info = r.data?.data;
        if (info) {
          setShop(info);
          if (info.defaultAdvanceAmount !== undefined) {
            setAdvanceAmount(String(Math.max(1, Math.round(Number(info.defaultAdvanceAmount) || 500))));
          }
        }
      })
      .catch(() => {});

    getInventory()
      .then((r) => {
        const items = r.data?.data || [];
        setInventory(items);

        if (preselectedItemId && items.some((i) => i._id === preselectedItemId)) {
          setItemRows([{ itemId: preselectedItemId, quantity: 1 }]);
        }
      })
      .catch(() => toast.error('Failed to load inventory items'));

    if (preselectedEventSetId) {
      getPublicEventSetById(preselectedEventSetId)
        .then((r) => {
          const setDoc = r.data?.data;
          if (!setDoc) return;
          setLoadedEventSetName(setDoc.title);
          if (setDoc.eventType) {
            setForm((prev) => ({
              ...prev,
              eventType: EVENT_TYPES.includes(setDoc.eventType) ? setDoc.eventType : prev.eventType,
            }));
          }
          if (setDoc.items && setDoc.items.length > 0) {
            // Merge duplicate itemIds if a saved EventSet contains any
            const merged = [];
            const idxById = new Map();
            for (const it of setDoc.items) {
              if (!it?.itemId) continue;
              if (idxById.has(it.itemId)) {
                const pos = idxById.get(it.itemId);
                merged[pos].quantity = Math.min(
                  MAX_ITEM_QUANTITY,
                  merged[pos].quantity + (Number(it.quantity) || 1)
                );
              } else {
                idxById.set(it.itemId, merged.length);
                merged.push({
                  itemId: it.itemId,
                  quantity: Math.min(MAX_ITEM_QUANTITY, Math.max(1, Number(it.quantity) || 1)),
                });
              }
            }
            if (merged.length > 0) {
              setItemRows(merged);
            }
          }
        })
        .catch(() => {});
    }
  }, [preselectedItemId, preselectedEventSetId]);

  const getPrice = (id) => inventory.find((i) => i._id === id)?.pricePerUnit || 0;
  const getRowTotal = (row) => (row.itemId ? getPrice(row.itemId) * Math.max(0, Number(row.quantity) || 0) : 0);
  const dailyTotal = itemRows.reduce((sum, r) => sum + getRowTotal(r), 0);
  const rentalDays = calculateRentalDays(form.eventDate, form.returnDate);
  const grandTotal = dailyTotal * rentalDays;
  const hasSelectedItems = itemRows.some((r) => Boolean(r.itemId));
  const isZeroTariffBooking = hasSelectedItems && grandTotal <= 0;

  // If all selected items have ₹0 tariff, online UPI advance cannot satisfy >= 1 and <= grandTotal
  useEffect(() => {
    if (isZeroTariffBooking && paymentMode === 'UPI') {
      setPaymentMode('Cash');
      setErrors((prev) => ({
        ...prev,
        paymentMode: '',
        advanceAmount: '',
        upiTransactionRef: '',
      }));
    }
  }, [isZeroTariffBooking, paymentMode]);

  const maxReturnDateStr = form.eventDate
    ? addDaysToYmd(form.eventDate, MAX_RENTAL_DAYS)
    : addDaysToYmd(todayStr, MAX_ADVANCE_BOOKING_DAYS + MAX_RENTAL_DAYS);

  const advValidation = validateWholeRupeeAmount(advanceAmount, {
    min: 1,
    max: Math.max(1, grandTotal),
    required: true,
    label: 'Advance amount',
  });
  const numericAdvance = paymentMode === 'UPI' && advValidation.valid ? advValidation.value : 0;
  const estBalance = Math.max(0, grandTotal - numericAdvance);

  const upiPayUrl = `upi://pay?pa=${encodeURIComponent(shop.upiId || '9443401815@upi')}&pn=${encodeURIComponent(
    shop.upiPayeeName || shop.name || 'Amman Vessels'
  )}&am=${numericAdvance}&cu=INR&tn=${encodeURIComponent('Vessel Rental Advance')}`;

  const computeFieldError = (
    name,
    nextForm = form,
    nextMode = paymentMode,
    nextAdvance = advanceAmount,
    nextUtr = upiTransactionRef,
    nextGrandTotal = grandTotal
  ) => {
    switch (name) {
      case 'customerName':
        return validateCustomerName(nextForm.customerName).error;
      case 'phone':
        return normalizeIndianPhone(nextForm.phone).error;
      case 'address':
        return validateAddress(nextForm.address).error;
      case 'gmapsLink':
        return validateGoogleMapsUrl(nextForm.gmapsLink).error;
      case 'notes':
        return validateNotes(nextForm.notes).error;
      case 'eventType':
        return validateEventType(nextForm.eventType).error;
      case 'eventDate':
      case 'returnDate':
        return validateEventDates(nextForm.eventDate, nextForm.returnDate, { minToday: true }).errors[name];
      case 'advanceAmount': {
        if (nextMode !== 'UPI') return '';
        if (nextGrandTotal <= 0) {
          return 'Online UPI advance requires an estimated tariff above ₹0';
        }
        return validateWholeRupeeAmount(nextAdvance, {
          min: 1,
          max: nextGrandTotal,
          required: true,
          label: 'Advance amount',
        }).error;
      }
      case 'upiTransactionRef': {
        if (nextMode !== 'UPI') return '';
        return validateUpiRef(nextUtr, { required: true }).error;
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
    if (touched.items || rowErrors[i] || errors.items) {
      syncItemValidation(updated);
    }
  };

  const handleQtyInput = (i, rawValue) => {
    const updated = [...itemRows];
    updated[i] = { ...updated[i], quantity: rawValue };
    setItemRows(updated);
    setTouched((prev) => ({ ...prev, items: true }));
    syncItemValidation(updated);
  };

  const handleQtyBlur = (i) => {
    setTouched((prev) => ({ ...prev, items: true }));
    syncItemValidation(itemRows);
  };

  const handleModeChange = (nextMode) => {
    setPaymentMode(nextMode);
    if (nextMode === 'Cash') {
      setErrors((prev) => ({
        ...prev,
        paymentMode: '',
        advanceAmount: '',
        upiTransactionRef: '',
      }));
    } else if (touched.advanceAmount || touched.upiTransactionRef) {
      setErrors((prev) => ({
        ...prev,
        paymentMode: '',
        advanceAmount: touched.advanceAmount
          ? computeFieldError('advanceAmount', form, nextMode, advanceAmount, upiTransactionRef, grandTotal)
          : '',
        upiTransactionRef: touched.upiTransactionRef
          ? computeFieldError('upiTransactionRef', form, nextMode, advanceAmount, upiTransactionRef, grandTotal)
          : '',
      }));
    }
  };

  const handleAdvanceChange = (val) => {
    setAdvanceAmount(val);
    if (touched.advanceAmount || errors.advanceAmount) {
      setErrors((prev) => ({
        ...prev,
        advanceAmount: computeFieldError('advanceAmount', form, paymentMode, val, upiTransactionRef, grandTotal),
      }));
    }
  };

  const handleUtrChange = (val) => {
    setUpiTransactionRef(val);
    if (touched.upiTransactionRef || errors.upiTransactionRef) {
      setErrors((prev) => ({
        ...prev,
        upiTransactionRef: computeFieldError('upiTransactionRef', form, paymentMode, advanceAmount, val, grandTotal),
      }));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    const nameRes = validateCustomerName(form.customerName);
    const phoneRes = normalizeIndianPhone(form.phone);
    const addressRes = validateAddress(form.address);
    const gmapsRes = validateGoogleMapsUrl(form.gmapsLink);
    const notesRes = validateNotes(form.notes);
    const eventTypeRes = validateEventType(form.eventType);
    const datesRes = validateEventDates(form.eventDate, form.returnDate, { minToday: true });
    const itemCheck = validateBookingItems(itemRows, inventory);

    let paymentModeError = '';
    let advanceError = '';
    let utrError = '';
    let cleanAdvance = 0;
    let cleanUtr = '';

    if (paymentMode === 'UPI') {
      if (grandTotal <= 0) {
        paymentModeError = 'Online UPI advance is unavailable when estimated tariff is ₹0. Please choose Cash at Store.';
      } else {
        const advRes = validateWholeRupeeAmount(advanceAmount, {
          min: 1,
          max: grandTotal,
          required: true,
          label: 'Advance amount',
        });
        advanceError = advRes.error;
        cleanAdvance = advRes.value;

        const utrRes = validateUpiRef(upiTransactionRef, { required: true });
        utrError = utrRes.error;
        cleanUtr = utrRes.clean;
      }
    }

    const nextErrors = {
      customerName: nameRes.error,
      phone: phoneRes.error,
      eventDate: datesRes.errors.eventDate,
      returnDate: datesRes.errors.returnDate,
      eventType: eventTypeRes.error,
      notes: notesRes.error,
      address: addressRes.error,
      gmapsLink: gmapsRes.error,
      items: itemCheck.valid ? '' : itemCheck.message,
      paymentMode: paymentModeError,
      advanceAmount: advanceError,
      upiTransactionRef: utrError,
    };

    setErrors(nextErrors);
    setRowErrors(itemCheck.rowErrors);
    setTouched({
      customerName: true,
      phone: true,
      eventDate: true,
      returnDate: true,
      eventType: true,
      notes: true,
      address: true,
      gmapsLink: true,
      items: true,
      paymentMode: true,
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
      await createBooking({
        customerName: nameRes.clean,
        phone: phoneRes.clean,
        address: addressRes.clean,
        gmapsLink: gmapsRes.clean,
        eventDate: form.eventDate,
        returnDate: form.returnDate,
        eventType: eventTypeRes.clean,
        notes: notesRes.clean,
        totalAmount: grandTotal,
        items: itemCheck.validItems,
        paymentMode,
        submittedAdvanceAmount: paymentMode === 'UPI' ? cleanAdvance : 0,
        upiTransactionRef: paymentMode === 'UPI' ? cleanUtr : '',
      });

      toast.success('Your booking was submitted successfully!');
      navigate(`/track?phone=${phoneRes.clean}`);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to submit booking. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-6 sm:py-10 space-y-8">
      {/* ── HEADER BANNER ── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-6 sm:p-8 rounded-3xl bg-gradient-to-r from-amber-50 via-white to-amber-100/60 border border-amber-200/90 shadow-sm">
        <div className="space-y-1.5">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-700 hover:text-amber-900 transition-colors mb-1"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Home / முகப்பு</span>
          </Link>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
            Reserve Vessels for Your Event
          </h1>
          <p className="text-xs sm:text-sm text-slate-600">
            சுபநிகழ்ச்சிகளுக்கான பாத்திரங்கள் முன்பதிவு • Easy booking with instant tracking &amp; invoice
          </p>
        </div>

        <Link
          to="/track"
          className="self-start sm:self-auto px-4 py-2 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 text-xs font-bold shadow-sm transition-all flex items-center gap-1.5"
        >
          <Search className="w-3.5 h-3.5 text-amber-600" />
          <span>Already Booked? Track Status</span>
        </Link>
      </div>

      <form onSubmit={handleSubmit} noValidate className="space-y-8">
        {/* ── STEP 1: CONTACT & EVENT DETAILS ── */}
        <div className="bg-white rounded-3xl border border-slate-200/90 shadow-sm p-6 sm:p-8 space-y-5">
          <div className="flex items-center gap-3 pb-4 border-b border-slate-100">
            <div className="w-9 h-9 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center font-black text-sm">
              1
            </div>
            <div>
              <h2 className="font-bold text-slate-900 text-base">Customer &amp; Event Schedule</h2>
              <p className="text-xs text-slate-500">Provide your contact details and event dates</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6">
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                Your Full Name / பெயர் <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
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
                  className={`w-full border rounded-2xl pl-10 pr-3.5 py-3 text-sm focus:outline-none focus:ring-2 font-medium text-slate-800 ${fieldInputBorder(
                    errors.customerName
                  )}`}
                />
              </div>
              <FieldError message={errors.customerName} />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                Mobile Number / அலைபேசி எண் <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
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
                  placeholder="e.g. 9876543210 (Used for Tracking)"
                  className={`w-full border rounded-2xl pl-10 pr-3.5 py-3 text-sm focus:outline-none focus:ring-2 font-semibold text-slate-800 ${fieldInputBorder(
                    errors.phone
                  )}`}
                />
              </div>
              <FieldError message={errors.phone} />
              <span className="text-[11px] text-amber-700 font-medium mt-1 block">
                🔑 10-digit Indian mobile number (starts with 6-9). Used to track status and download invoices.
              </span>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                Event Date / விழா தேதி <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <Calendar className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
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
                  className={`w-full border rounded-2xl pl-10 pr-3.5 py-3 text-sm focus:outline-none focus:ring-2 font-medium text-slate-800 ${fieldInputBorder(
                    errors.eventDate
                  )}`}
                />
              </div>
              <FieldError message={errors.eventDate} />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                Return Date / ஒப்படைக்கும் தேதி <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <Calendar className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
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
                  className={`w-full border rounded-2xl pl-10 pr-3.5 py-3 text-sm focus:outline-none focus:ring-2 font-medium text-slate-800 ${fieldInputBorder(
                    errors.returnDate
                  )}`}
                />
              </div>
              <FieldError message={errors.returnDate} />
              {!errors.returnDate &&
                !errors.eventDate &&
                form.eventDate &&
                form.returnDate &&
                form.returnDate >= form.eventDate && (
                  <span className="text-[11px] text-amber-700 font-semibold mt-1 block">
                    ⏱ Billing duration: {rentalDays} {rentalDays === 1 ? 'Day' : 'Days'}
                    {rentalDays > 1 ? ` (${rentalDays}× daily rate applied)` : ''}
                  </span>
                )}
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                Event Type / நிகழ்வு வகை
              </label>
              <div className="relative">
                <Tag className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                <select
                  ref={registerRef('eventType')}
                  name="eventType"
                  value={form.eventType}
                  onChange={setField}
                  onBlur={() => handleFieldBlur('eventType')}
                  aria-invalid={Boolean(errors.eventType)}
                  className={`w-full border rounded-2xl pl-10 pr-3.5 py-3 text-sm focus:outline-none focus:ring-2 font-medium text-slate-800 bg-white ${fieldInputBorder(
                    errors.eventType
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
                  Special Delivery Notes / குறிப்புகள்
                </label>
                <span className="text-[10px] font-semibold text-slate-400">
                  {form.notes.length}/{MAX_NOTES_LENGTH}
                </span>
              </div>
              <input
                ref={registerRef('notes')}
                type="text"
                name="notes"
                maxLength={MAX_NOTES_LENGTH}
                value={form.notes}
                onChange={setField}
                onBlur={() => handleFieldBlur('notes')}
                aria-invalid={Boolean(errors.notes)}
                placeholder="e.g. Near Kalaiyar Kovil, morning pickup"
                className={`w-full border rounded-2xl px-3.5 py-3 text-sm focus:outline-none focus:ring-2 text-slate-800 ${fieldInputBorder(
                  errors.notes
                )}`}
              />
              <FieldError message={errors.notes} />
            </div>

            <div className="sm:col-span-2">
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
                  Event / Delivery Address / முகவரி <span className="text-rose-500">*</span>
                </label>
                <span className="text-[10px] font-semibold text-slate-400">
                  {form.address.length}/{MAX_ADDRESS_LENGTH}
                </span>
              </div>
              <div className="relative">
                <MapPin className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                <textarea
                  ref={registerRef('address')}
                  name="address"
                  rows={2}
                  maxLength={MAX_ADDRESS_LENGTH}
                  value={form.address}
                  onChange={setField}
                  onBlur={() => handleFieldBlur('address')}
                  aria-invalid={Boolean(errors.address)}
                  placeholder="Full street address, village/town & landmark / தெரு, ஊர், அடையாளம்"
                  className={`w-full pl-10 pr-4 py-2.5 border rounded-2xl text-sm focus:outline-none focus:ring-2 text-slate-800 ${fieldInputBorder(
                    errors.address
                  )}`}
                />
              </div>
              <FieldError message={errors.address} />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                Google Maps Location Link (Optional) / கூகுள் மேப்ஸ் இணைப்பு
              </label>
              <div className="relative">
                <ExternalLink className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                <input
                  ref={registerRef('gmapsLink')}
                  type="url"
                  name="gmapsLink"
                  maxLength={MAX_GMAPS_LENGTH}
                  value={form.gmapsLink}
                  onChange={setField}
                  onBlur={() => handleFieldBlur('gmapsLink')}
                  aria-invalid={Boolean(errors.gmapsLink)}
                  placeholder="https://maps.google.com/... or https://maps.app.goo.gl/..."
                  className={`w-full pl-10 pr-4 py-3 border rounded-2xl text-sm focus:outline-none focus:ring-2 text-slate-800 ${fieldInputBorder(
                    errors.gmapsLink
                  )}`}
                />
              </div>
              <FieldError message={errors.gmapsLink} />
            </div>
          </div>
        </div>

        {/* ── STEP 2: SELECT VESSELS ── */}
        <div className="bg-white rounded-3xl border border-slate-200/90 shadow-sm p-6 sm:p-8 space-y-5">
          <div className="flex items-center justify-between pb-4 border-b border-slate-100">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center font-black text-sm">
                2
              </div>
              <div>
                <h2 className="font-bold text-slate-900 text-base">Select Vessels &amp; Quantities</h2>
                <p className="text-xs text-slate-500">Pick required cooking vessels, serving utensils, and event equipment</p>
              </div>
            </div>

            <span className="text-xs font-bold text-slate-600 bg-slate-100 px-3 py-1 rounded-full">
              {itemRows.length} {itemRows.length === 1 ? 'Vessel' : 'Vessels'}
            </span>
          </div>

          {loadedEventSetName && (
            <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>
                Pre-loaded <strong>{loadedEventSetName}</strong> event set! You can adjust counts or add/remove items below.
              </span>
            </div>
          )}

          <div className="space-y-3.5" ref={registerRef('items')}>
            {itemRows.map((row, i) => {
              const sub = getRowTotal(row);
              const rowErr = rowErrors[i];
              const selectedElsewhere = new Set(
                itemRows.filter((_, idx) => idx !== i && Boolean(_.itemId)).map((r) => r.itemId)
              );

              return (
                <div
                  key={i}
                  className={`p-4 rounded-2xl border space-y-3 transition-colors ${
                    rowErr ? 'bg-rose-50/40 border-rose-300' : 'bg-slate-50/80 border-slate-200/80'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                      Item #{i + 1}
                    </span>
                    {itemRows.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeRow(i)}
                        className="p-1 text-slate-400 hover:text-rose-600 rounded-lg transition-colors"
                        title="Remove item"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
                    <div className="sm:col-span-7">
                      <select
                        ref={registerRef(`item_${i}`)}
                        value={row.itemId}
                        onChange={(e) => updateRow(i, 'itemId', e.target.value)}
                        aria-invalid={Boolean(rowErr)}
                        className={`w-full h-11 border rounded-xl px-3.5 text-xs sm:text-sm focus:outline-none focus:ring-2 bg-white font-medium text-slate-800 cursor-pointer ${fieldInputBorder(
                          rowErr
                        )}`}
                      >
                        <option value="">-- Choose Vessel / Appliance --</option>
                        {inventory.map((item) => {
                          const disabled = selectedElsewhere.has(item._id);
                          return (
                            <option key={item._id} value={item._id} disabled={disabled}>
                              {item.name}
                              {disabled ? ' (Already selected)' : ''}
                            </option>
                          );
                        })}
                      </select>
                    </div>

                    {(() => {
                      const rowMax = getRemainingItemLimit(itemRows, i);
                      const qtyVal = Number(row.quantity) || 0;
                      const intQty = Math.floor(qtyVal);
                      return (
                        <div
                          className={`sm:col-span-3 h-11 flex items-center border rounded-xl bg-white overflow-hidden shadow-sm ${
                            rowErr ? 'border-rose-400' : 'border-slate-200'
                          }`}
                        >
                          <button
                            type="button"
                            disabled={intQty <= 1}
                            onClick={() => updateRow(i, 'quantity', Math.max(1, intQty - 1))}
                            className="h-full px-3 text-slate-600 hover:bg-slate-100 disabled:opacity-40 font-black text-sm active:scale-95 flex items-center justify-center"
                          >
                            -
                          </button>
                          <input
                            type="text"
                            inputMode="numeric"
                            maxLength={4}
                            value={row.quantity}
                            onChange={(e) => handleQtyInput(i, e.target.value)}
                            onBlur={() => handleQtyBlur(i)}
                            aria-label={`Quantity for item ${i + 1}`}
                            className="w-full h-full text-xs sm:text-sm text-center font-bold text-slate-900 bg-transparent focus:outline-none"
                          />
                          <button
                            type="button"
                            disabled={intQty >= rowMax}
                            onClick={() => updateRow(i, 'quantity', Math.min(rowMax, intQty + 1))}
                            className="h-full px-3 text-slate-600 hover:bg-slate-100 disabled:opacity-40 font-black text-sm active:scale-95 flex items-center justify-center"
                          >
                            +
                          </button>
                        </div>
                      );
                    })()}

                    <div className="sm:col-span-2 h-11 text-xs font-black text-emerald-700 bg-emerald-50 px-2.5 rounded-xl border border-emerald-200 flex items-center justify-center truncate">
                      ₹{sub.toLocaleString('en-IN')}
                    </div>
                  </div>
                  <FieldError message={rowErr} />
                </div>
              );
            })}

            <button
              type="button"
              onClick={addRow}
              className="w-full border border-dashed border-amber-300 hover:border-amber-400 bg-amber-50/50 hover:bg-amber-50 text-amber-800 py-3 rounded-2xl text-xs sm:text-sm font-bold transition-all flex items-center justify-center gap-2"
            >
              <PlusCircle className="w-4 h-4 text-amber-600" />
              <span>+ Add Another Vessel / Item</span>
            </button>
            {errors.items && !rowErrors.some(Boolean) && <FieldError message={errors.items} />}
          </div>

          {/* Real-time Bill Estimate Box */}
          <div className="p-5 rounded-2xl bg-gradient-to-r from-slate-900 to-slate-800 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-md">
            <div>
              <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Estimated Total Tariff</span>
              <p className="text-2xl sm:text-3xl font-black text-amber-400 mt-0.5">
                ₹{grandTotal.toLocaleString('en-IN')}
              </p>
              {rentalDays > 1 && dailyTotal > 0 && (
                <p className="text-xs text-slate-300 mt-1">
                  ₹{dailyTotal.toLocaleString('en-IN')} / day × {rentalDays} days
                </p>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs px-3 py-1.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-400/30 font-bold">
                {rentalDays} {rentalDays === 1 ? 'Day' : 'Days'}
              </span>
              <span className="text-xs px-3 py-1.5 rounded-full bg-slate-800 text-slate-300 border border-slate-700">
                {itemRows.filter((r) => r.itemId).length} Types Selected
              </span>
            </div>
          </div>
        </div>

        {/* ── STEP 3: ADVANCE PAYMENT (UPI / CASH) ── */}
        <div className="bg-white rounded-3xl border border-slate-200/90 shadow-sm p-6 sm:p-8 space-y-6">
          <div className="flex items-center gap-3 pb-4 border-b border-slate-100">
            <div className="w-9 h-9 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center font-black text-sm">
              3
            </div>
            <div>
              <h2 className="font-bold text-slate-900 text-base">Advance Payment &amp; Confirmation</h2>
              <p className="text-xs text-slate-500">Pay your desired advance via UPI or choose cash upon store pickup</p>
            </div>
          </div>

          {isZeroTariffBooking && (
            <div className="p-3.5 rounded-2xl bg-blue-50 border border-blue-200 text-blue-900 text-xs">
              Estimated tariff for the selected items is <strong>₹0</strong> (event tariff quoted offline). Online UPI advance is disabled — please proceed with <strong>Pay Cash at Store / Pickup</strong>.
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4" ref={registerRef('paymentMode')}>
            <label
              className={`p-4 rounded-2xl border-2 transition-all flex items-start gap-3 ${
                isZeroTariffBooking
                  ? 'border-slate-200 bg-slate-100/80 text-slate-400 cursor-not-allowed opacity-70'
                  : paymentMode === 'UPI'
                  ? 'border-amber-500 bg-amber-50/40 text-slate-900 shadow-sm cursor-pointer'
                  : 'border-slate-200 hover:border-slate-300 text-slate-700 cursor-pointer'
              }`}
            >
              <input
                type="radio"
                name="paymentMode"
                value="UPI"
                disabled={isZeroTariffBooking}
                checked={paymentMode === 'UPI'}
                onChange={() => handleModeChange('UPI')}
                className="mt-1 text-amber-600 focus:ring-amber-500"
              />
              <div>
                <p className="font-black text-sm">Pay Advance via UPI (Recommended)</p>
                <p className="text-xs opacity-80 mt-0.5">
                  Scan QR or tap to open GPay, PhonePe, or Paytm. Immediate reservation lock.
                </p>
              </div>
            </label>

            <label
              className={`p-4 rounded-2xl border-2 cursor-pointer transition-all flex items-start gap-3 ${
                paymentMode === 'Cash'
                  ? 'border-amber-500 bg-amber-50/40 text-slate-900 shadow-sm'
                  : 'border-slate-200 hover:border-slate-300 text-slate-700'
              }`}
            >
              <input
                type="radio"
                name="paymentMode"
                value="Cash"
                checked={paymentMode === 'Cash'}
                onChange={() => handleModeChange('Cash')}
                className="mt-1 text-amber-600 focus:ring-amber-500"
              />
              <div>
                <p className="font-black text-sm text-slate-900">Pay Cash at Store / Pickup</p>
                <p className="text-xs text-slate-500 mt-0.5">
                  Reserve now and pay your advance in person at our Devakottai store.
                </p>
              </div>
            </label>
          </div>
          <FieldError message={errors.paymentMode} />

          {paymentMode === 'Cash' && (
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-xs text-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-start gap-2">
                <MapPin className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <span>
                  <strong>Store Pickup &amp; Cash Counter:</strong>{' '}
                  {shop.address || '110 N-1, Manthoppu Street, Devakottai - 630302'}
                </span>
              </div>
              <a
                href={shop.gmapsLink || SHOP_GMAPS_LINK}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-amber-700 hover:text-amber-900 font-bold hover:underline shrink-0"
              >
                <span>Open in Google Maps</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          )}

          {/* UPI Payment Drawer */}
          {paymentMode === 'UPI' && (
            <div className="p-6 rounded-2xl bg-amber-50/50 border border-amber-200 space-y-6">
              <div className="flex flex-col md:flex-row items-center gap-6">
                <div className="bg-white p-3 rounded-2xl border border-amber-200 shadow-md text-center flex-shrink-0">
                  {shop.upiQrImage ? (
                    <img
                      src={shop.upiQrImage}
                      alt="Shop UPI QR Code"
                      className="w-36 h-36 sm:w-40 sm:h-40 object-contain mx-auto rounded-lg"
                    />
                  ) : (
                    <LocalQrCode
                      value={upiPayUrl}
                      alt="Shop UPI QR Code"
                      className="w-36 h-36 sm:w-40 sm:h-40 object-contain mx-auto rounded-lg"
                    />
                  )}
                  <p className="text-[10px] font-bold text-slate-500 mt-2 uppercase tracking-wider">
                    Scan with any UPI App
                  </p>
                </div>

                <div className="space-y-3 flex-1 text-center md:text-left">
                  <div className="space-y-1">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-amber-800">
                      Shop Official UPI ID
                    </span>
                    <div className="flex items-center justify-center md:justify-start gap-2">
                      <code className="text-base sm:text-lg font-black text-slate-900 bg-white px-3 py-1 rounded-xl border border-slate-200">
                        {shop.upiId || '9443401815@upi'}
                      </code>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard?.writeText(shop.upiId || '9443401815@upi');
                          toast.info('UPI ID copied!');
                        }}
                        className="p-2 rounded-xl bg-white hover:bg-amber-100 border border-slate-200 text-slate-600 hover:text-amber-800 transition-colors"
                        title="Copy UPI ID"
                      >
                        <Copy className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <p className="text-xs text-slate-600 leading-relaxed">
                    Paying on your phone? Tap the button below to open Google Pay, PhonePe, or Paytm directly with the amount pre-filled.
                  </p>

                  <a
                    href={upiPayUrl}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-amber-300 font-bold text-xs shadow-md transition-all active:scale-95"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Open in UPI App (GPay / PhonePe)</span>
                  </a>
                </div>
              </div>

              {/* Advance Amount & UTR Inputs */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-amber-200/70">
                <div>
                  <label className="block text-xs font-bold text-slate-800 uppercase tracking-wider mb-1.5">
                    Advance Amount Paid / முன்பணத் தொகை (₹) <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <span className="absolute left-3.5 top-3 text-slate-400 font-bold text-sm">₹</span>
                    <input
                      ref={registerRef('advanceAmount')}
                      type="text"
                      inputMode="numeric"
                      maxLength={8}
                      value={advanceAmount}
                      onChange={(e) => handleAdvanceChange(e.target.value)}
                      onBlur={() => handleFieldBlur('advanceAmount')}
                      aria-invalid={Boolean(errors.advanceAmount)}
                      placeholder="e.g. 500"
                      className={`w-full border bg-white rounded-xl pl-8 pr-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 font-bold text-slate-800 ${fieldInputBorder(
                        errors.advanceAmount,
                        'border-slate-300 focus:ring-amber-500'
                      )}`}
                    />
                  </div>
                  <FieldError message={errors.advanceAmount} />
                  <span className="text-[11px] text-slate-500 mt-1 block">
                    {grandTotal > 0
                      ? `Allowed: ₹1 – ₹${grandTotal.toLocaleString('en-IN')} • Remaining balance: ₹${estBalance.toLocaleString('en-IN')}`
                      : 'Select vessels above to calculate tariff'}
                  </span>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-800 uppercase tracking-wider mb-1.5">
                    UPI Reference / UTR Number (6–40 Alphanumeric) <span className="text-rose-500">*</span>
                  </label>
                  <input
                    ref={registerRef('upiTransactionRef')}
                    type="text"
                    maxLength={40}
                    value={upiTransactionRef}
                    onChange={(e) => handleUtrChange(e.target.value)}
                    onBlur={() => handleFieldBlur('upiTransactionRef')}
                    aria-invalid={Boolean(errors.upiTransactionRef)}
                    placeholder="e.g. 412389123456"
                    className={`w-full border bg-white rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 font-mono text-slate-800 font-bold tracking-wider ${fieldInputBorder(
                      errors.upiTransactionRef,
                      'border-slate-300 focus:ring-amber-500'
                    )}`}
                  />
                  <FieldError message={errors.upiTransactionRef} />
                  <span className="text-[11px] text-amber-800 mt-1 block">
                    6-40 alphanumeric characters (e.g. 12-digit UTR) from your UPI receipt screen.
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* Submit Button */}
          <div className="pt-4">
            <button
              type="submit"
              disabled={submitting}
              className="w-full py-4 rounded-2xl bg-gradient-to-r from-amber-500 via-amber-600 to-amber-700 hover:from-amber-600 hover:to-amber-800 disabled:opacity-50 text-white font-black text-base shadow-xl shadow-amber-500/25 active:scale-95 transition-all flex items-center justify-center gap-2"
            >
              {submitting ? (
                <>
                  <RefreshCw className="w-5 h-5 animate-spin" />
                  <span>Confirming Booking...</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-5 h-5" />
                  <span>Confirm Vessel Reservation / முன்பதிவு செய்</span>
                </>
              )}
            </button>

            <p className="text-[11px] text-slate-400 text-center mt-3">
              🔒 Safe &amp; verified reservation. By submitting, you agree to our{' '}
              <Link to="/terms" className="text-amber-700 hover:underline font-semibold">
                Terms &amp; Conditions
              </Link>{' '}
              and{' '}
              <Link to="/privacy" className="text-amber-700 hover:underline font-semibold">
                Privacy Policy
              </Link>
              .
            </p>
          </div>
        </div>
      </form>
    </div>
  );
}
