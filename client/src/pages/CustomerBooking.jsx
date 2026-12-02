import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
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
  ArrowLeft,
  IndianRupee,
  Layers,
  Sparkles,
  RefreshCw,
  QrCode,
  ShieldCheck,
  Tag,
  ArrowRight,
  ExternalLink,
  ChefHat,
  Copy,
  MapPin
} from 'lucide-react';
import { getInventory, createBooking, getShopInfo, getPublicEventSetById } from '../services/api';
import LocalQrCode from '../components/LocalQrCode';
import { calculateRentalDays } from '../utils/rentalDuration';
import { MAX_ITEM_QUANTITY, getRemainingItemLimit, validateBookingItems } from '../utils/bookingValidation';

const EVENT_TYPES = ['Wedding', 'Temple Festival', 'Birthday', 'Housewarming / Pooja', 'Corporate / Catering', 'Other'];

export default function CustomerBooking() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const preselectedItemId = searchParams.get('item');
  const preselectedEventSetId = searchParams.get('eventSet');

  const [inventory, setInventory] = useState([]);
  const [loadedEventSetName, setLoadedEventSetName] = useState('');
  const [shop, setShop] = useState({
    name: 'Amman Vessels Rental Shop',
    phone: '+91 9443401815',
    upiId: '9443401815@upi'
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

  // Load shop info & inventory
  useEffect(() => {
    getShopInfo()
      .then((r) => {
        const info = r.data?.data;
        if (info) {
          setShop(info);
          if (info.defaultAdvanceAmount !== undefined) {
            setAdvanceAmount(String(info.defaultAdvanceAmount));
          }
        }
      })
      .catch(() => {});

    getInventory()
      .then((r) => {
        const items = r.data?.data || [];
        setInventory(items);

        // Preselect item if query parameter provided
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
            setItemRows(
              setDoc.items.map((it) => ({
                itemId: it.itemId,
                quantity: it.quantity || 1,
              }))
            );
          }
        })
        .catch(() => {});
    }
  }, [preselectedItemId, preselectedEventSetId]);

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
      toast.warning(`Maximum ${MAX_ITEM_QUANTITY} units allowed per vessel item`, { toastId: 'max-qty-warn' });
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
  const numericAdvance = paymentMode === 'UPI' ? Math.max(0, Number(advanceAmount) || 0) : 0;
  const estBalance = Math.max(0, grandTotal - numericAdvance);

  // Construct standard UPI intent link
  const upiPayUrl = `upi://pay?pa=${encodeURIComponent(shop.upiId || '9443401815@upi')}&pn=${encodeURIComponent(
    shop.upiPayeeName || shop.name || 'Amman Vessels'
  )}&am=${numericAdvance}&cu=INR&tn=${encodeURIComponent('Vessel Rental Advance')}`;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.customerName.trim() || !form.phone.trim() || !form.address.trim() || !form.eventDate || !form.returnDate) {
      toast.warning('Please fill in your name, mobile number, address, event date, and return date');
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
    const cleanPhone = form.phone.replace(/[^0-9]/g, '');
    if (cleanPhone.length < 10) {
      toast.warning('Please enter a valid 10-digit mobile number');
      return;
    }
    if (form.returnDate < form.eventDate) {
      toast.warning('Return date cannot be earlier than event date');
      return;
    }
    const itemCheck = validateBookingItems(itemRows, inventory);
    if (!itemCheck.valid) {
      toast.warning(itemCheck.message);
      return;
    }
    const validItems = itemCheck.validItems;
    if (paymentMode === 'UPI' && numericAdvance > grandTotal && grandTotal > 0) {
      toast.warning('Advance amount cannot exceed the total rental tariff');
      return;
    }

    if (paymentMode === 'UPI' && numericAdvance > 0) {
      const cleanUtr = upiTransactionRef.trim();
      if (!cleanUtr) {
        toast.warning('Please enter your 12-digit UPI UTR / Transaction Reference number after paying');
        return;
      }
      if (!/^[A-Za-z0-9]{6,40}$/.test(cleanUtr)) {
        toast.warning('UPI UTR / Transaction Reference must be 6-40 alphanumeric characters');
        return;
      }
    }

    setSubmitting(true);
    try {
      await createBooking({
        ...form,
        address: form.address.trim(),
        gmapsLink: cleanGmaps,
        phone: cleanPhone,
        totalAmount: grandTotal,
        items: validItems,
        paymentMode,
        submittedAdvanceAmount: numericAdvance,
        upiTransactionRef: paymentMode === 'UPI' ? upiTransactionRef.trim() : '',
      });

      toast.success('Your booking was submitted successfully!');
      // Navigate straight to tracking page using their mobile number
      navigate(`/track?phone=${cleanPhone}`);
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
            சுபநிகழ்ச்சிகளுக்கான பாத்திரங்கள் முன்பதிவு • Easy booking with instant tracking & invoice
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

      <form onSubmit={handleSubmit} className="space-y-8">
        {/* ── STEP 1: CONTACT & EVENT DETAILS ── */}
        <div className="bg-white rounded-3xl border border-slate-200/90 shadow-sm p-6 sm:p-8 space-y-5">
          <div className="flex items-center gap-3 pb-4 border-b border-slate-100">
            <div className="w-9 h-9 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center font-black text-sm">
              1
            </div>
            <div>
              <h2 className="font-bold text-slate-900 text-base">Customer & Event Schedule</h2>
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
                  name="customerName"
                  type="text"
                  required
                  value={form.customerName}
                  onChange={setField}
                  placeholder="e.g. Meenakshi Sundaram"
                  className="w-full border border-slate-200 rounded-2xl pl-10 pr-3.5 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500 font-medium text-slate-800"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                Mobile Number / அலைபேசி எண் <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                <input
                  name="phone"
                  type="tel"
                  required
                  value={form.phone}
                  onChange={setField}
                  placeholder="e.g. 9876543210 (Used for Tracking)"
                  className="w-full border border-slate-200 rounded-2xl pl-10 pr-3.5 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500 font-semibold text-slate-800"
                />
              </div>
              <span className="text-[11px] text-amber-700 font-medium mt-1 block">
                🔑 This mobile number will be your key to track status and download invoices.
              </span>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                Event Date / விழா தேதி <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <Calendar className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                <input
                  type="date"
                  name="eventDate"
                  required
                  value={form.eventDate}
                  onChange={setField}
                  className="w-full border border-slate-200 rounded-2xl pl-10 pr-3.5 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500 font-medium text-slate-800"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                Return Date / ஒப்படைக்கும் தேதி <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <Calendar className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                <input
                  type="date"
                  name="returnDate"
                  required
                  value={form.returnDate}
                  onChange={setField}
                  min={form.eventDate}
                  className="w-full border border-slate-200 rounded-2xl pl-10 pr-3.5 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500 font-medium text-slate-800"
                />
              </div>
              {form.eventDate && form.returnDate && form.returnDate >= form.eventDate && (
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
                  name="eventType"
                  value={form.eventType}
                  onChange={setField}
                  className="w-full border border-slate-200 rounded-2xl pl-10 pr-3.5 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500 font-medium text-slate-800 bg-white"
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
                Special Delivery Notes / குறிப்புகள்
              </label>
              <input
                type="text"
                name="notes"
                value={form.notes}
                onChange={setField}
                placeholder="e.g. Near Kalaiyar Kovil, morning pickup"
                className="w-full border border-slate-200 rounded-2xl px-3.5 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500 text-slate-800"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                Event / Delivery Address / முகவரி *
              </label>
              <div className="relative">
                <MapPin className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                <textarea
                  name="address"
                  rows={2}
                  maxLength={300}
                  value={form.address}
                  onChange={setField}
                  placeholder="Full street address, village/town & landmark / தெரு, ஊர், அடையாளம்"
                  className="w-full pl-10 pr-4 py-2.5 border border-slate-200 rounded-2xl text-sm focus:outline-none focus:ring-2 focus:ring-amber-500 text-slate-800"
                  required
                />
              </div>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                Google Maps Location Link (Optional) / கூகுள் மேப்ஸ் இணைப்பு
              </label>
              <div className="relative">
                <ExternalLink className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                <input
                  type="url"
                  name="gmapsLink"
                  maxLength={500}
                  value={form.gmapsLink}
                  onChange={setField}
                  placeholder="https://maps.google.com/... or https://maps.app.goo.gl/..."
                  className="w-full pl-10 pr-4 py-3 border border-slate-200 rounded-2xl text-sm focus:outline-none focus:ring-2 focus:ring-amber-500 text-slate-800"
                />
              </div>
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
                <h2 className="font-bold text-slate-900 text-base">Select Vessels & Quantities</h2>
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

          <div className="space-y-3.5">
            {itemRows.map((row, i) => {
              const price = getPrice(row.itemId);
              const sub = getRowTotal(row);

              return (
                <div
                  key={i}
                  className="p-4 bg-slate-50/80 rounded-2xl border border-slate-200/80 space-y-3 transition-colors"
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
                    {/* Vessel dropdown */}
                    <div className="sm:col-span-7">
                      <select
                        value={row.itemId}
                        onChange={(e) => updateRow(i, 'itemId', e.target.value)}
                        className="w-full border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-amber-500 bg-white font-medium text-slate-800 cursor-pointer"
                      >
                        <option value="">-- Choose Vessel / Appliance --</option>
                        {inventory.map((item) => (
                          <option key={item._id} value={item._id}>
                            {item.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* Quantity counter */}
                    <div className="sm:col-span-3 space-y-1">
                      {(() => {
                        const rowMax = getRemainingItemLimit(itemRows, i);
                        const qtyVal = Number(row.quantity) || 1;
                        return (
                          <div className="flex items-center border border-slate-200 rounded-xl bg-white overflow-hidden shadow-sm">
                            <button
                              type="button"
                              disabled={qtyVal <= 1}
                              onClick={() => updateRow(i, 'quantity', Math.max(1, qtyVal - 1))}
                              className="px-3 py-2 text-slate-600 hover:bg-slate-100 disabled:opacity-40 font-black text-sm active:scale-95"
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
                              className="w-full py-2 text-xs sm:text-sm text-center font-bold text-slate-900 bg-transparent focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                            />
                            <button
                              type="button"
                              disabled={qtyVal >= rowMax}
                              onClick={() => updateRow(i, 'quantity', Math.min(rowMax, qtyVal + 1))}
                              className="px-3 py-2 text-slate-600 hover:bg-slate-100 disabled:opacity-40 font-black text-sm active:scale-95"
                            >
                              +
                            </button>
                          </div>
                        );
                      })()}
                      <p className="text-[10px] text-slate-400 text-center">Max {MAX_ITEM_QUANTITY} per item</p>
                    </div>

                    {/* Subtotal */}
                    <div className="sm:col-span-2 text-right">
                      <span className="text-xs font-black text-emerald-700 bg-emerald-50 px-2.5 py-1.5 rounded-lg border border-emerald-200 block text-center truncate">
                        ₹{sub.toLocaleString('en-IN')}
                      </span>
                    </div>
                  </div>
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
              <h2 className="font-bold text-slate-900 text-base">Advance Payment & Confirmation</h2>
              <p className="text-xs text-slate-500">Pay your desired advance via UPI or choose cash upon store pickup</p>
            </div>
          </div>

          {/* Payment Mode Selector */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label
              className={`p-4 rounded-2xl border-2 cursor-pointer transition-all flex items-start gap-3 ${
                paymentMode === 'UPI'
                  ? 'border-amber-500 bg-amber-50/40 text-slate-900 shadow-sm'
                  : 'border-slate-200 hover:border-slate-300 text-slate-700'
              }`}
            >
              <input
                type="radio"
                name="paymentMode"
                value="UPI"
                checked={paymentMode === 'UPI'}
                onChange={() => setPaymentMode('UPI')}
                className="mt-1 text-amber-600 focus:ring-amber-500"
              />
              <div>
                <p className="font-black text-sm text-slate-900">Pay Advance via UPI (Recommended)</p>
                <p className="text-xs text-slate-500 mt-0.5">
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
                onChange={() => setPaymentMode('Cash')}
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

          {/* UPI Payment Drawer */}
          {paymentMode === 'UPI' && (
            <div className="p-6 rounded-2xl bg-amber-50/50 border border-amber-200 space-y-6">
              <div className="flex flex-col md:flex-row items-center gap-6">
                {/* Dynamic or Custom QR Code */}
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

                {/* UPI Details & Mobile Intent */}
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
                      type="number"
                      min="1"
                      value={advanceAmount}
                      onChange={(e) => setAdvanceAmount(e.target.value)}
                      placeholder="e.g. 500"
                      className="w-full border border-slate-300 bg-white rounded-xl pl-8 pr-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500 font-bold text-slate-800"
                    />
                  </div>
                  <span className="text-[11px] text-slate-500 mt-1 block">
                    Remaining balance: ₹{estBalance.toLocaleString('en-IN')}
                  </span>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-800 uppercase tracking-wider mb-1.5">
                    UPI Reference / UTR Number (12 Digits) <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required={paymentMode === 'UPI' && numericAdvance > 0}
                    value={upiTransactionRef}
                    onChange={(e) => setUpiTransactionRef(e.target.value)}
                    placeholder="e.g. 412389123456"
                    className="w-full border border-slate-300 bg-white rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500 font-mono text-slate-800 font-bold tracking-wider"
                  />
                  <span className="text-[11px] text-amber-800 mt-1 block">
                    Found in your UPI payment receipt screen under "UPI Transaction ID" or "UTR".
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
              </Link>.
            </p>
          </div>
        </div>
      </form>
    </div>
  );
}
