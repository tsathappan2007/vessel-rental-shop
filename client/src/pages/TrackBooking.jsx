import React, { useState, useEffect, useRef } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { toast } from 'react-toastify';
import {
  Phone,
  Search,
  Calendar,
  Download,
  CheckCircle2,
  Clock,
  AlertCircle,
  Sparkles,
  ArrowRight,
  RefreshCw,
  IndianRupee,
  Layers,
  MapPin,
  ExternalLink,
  ArrowLeft,
  QrCode,
  Copy,
  Store,
} from 'lucide-react';
import { trackBookings, downloadPDF, getShopInfo, submitBalancePayment } from '../services/api';
import LocalQrCode from '../components/LocalQrCode';
import { FieldError, fieldInputBorder, focusFirstInvalidField } from '../components/FieldError';
import { calculateRentalDays } from '../utils/rentalDuration';
import {
  normalizeIndianPhone,
  validateUpiRef,
  validateWholeRupeeAmount,
} from '../utils/bookingValidation';
import { SHOP_GMAPS_LINK } from '../utils/shopLocation';

const STATUS_CONFIG = {
  Booked: {
    label: 'Booked / முன்பதிவு உறுதியானது',
    bg: 'bg-amber-50 text-amber-800 border-amber-200',
    dot: 'bg-amber-500',
    desc: 'Your reservation is confirmed. Vessels are allocated for your event date.',
  },
  Issued: {
    label: 'Issued / பாத்திரங்கள் வழங்கப்பட்டது',
    bg: 'bg-blue-50 text-blue-800 border-blue-200',
    dot: 'bg-blue-500',
    desc: 'Vessels have been dispatched / picked up for the event.',
  },
  'Partially Returned': {
    label: 'Partially Returned / பகுதி ஒப்படைப்பு',
    bg: 'bg-purple-50 text-purple-800 border-purple-200',
    dot: 'bg-purple-500',
    desc: 'Some items have been returned. Awaiting remaining utensils.',
  },
  Returned: {
    label: 'Returned & Settled / நிறைவடைந்தது',
    bg: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    dot: 'bg-emerald-500',
    desc: 'All vessels returned and final settlement completed.',
  },
};

function BalanceSettlementCard({ booking, shop, searchPhone, onSuccess }) {
  const total = Number(booking.totalAmount || 0);
  const advance = Number(booking.advanceAmount || 0);
  const received = Number(booking.receivedAmount || 0);
  const balance = Math.max(0, total - advance - received);

  const [mode, setMode] = useState('UPI');
  const [payAmount, setPayAmount] = useState(String(Math.round(balance)));
  const [utr, setUtr] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState({ payAmount: '', utr: '' });
  const [touched, setTouched] = useState({ payAmount: false, utr: false });
  const fieldRefs = useRef({});

  useEffect(() => {
    setPayAmount(String(Math.round(balance)));
    setErrors({ payAmount: '', utr: '' });
    setTouched({ payAmount: false, utr: false });
  }, [balance, booking._id]);

  if (!['Partially Returned', 'Returned'].includes(booking.status) || balance <= 0) {
    return null;
  }

  const amountCheck = validateWholeRupeeAmount(payAmount, {
    min: 1,
    max: balance,
    required: true,
    label: 'Amount Paid',
  });
  // Only bound amount inside the QR/UPI intent URL preview; never clamp validation itself
  const safeUpiAmount = amountCheck.valid ? amountCheck.value : balance;
  const upiId = shop.upiId || '9443401815@upi';
  const payeeName = shop.upiPayeeName || shop.name || 'Amman Vessels';
  const balanceUpiUrl = `upi://pay?pa=${encodeURIComponent(upiId)}&pn=${encodeURIComponent(
    payeeName
  )}&am=${safeUpiAmount}&cu=INR&tn=${encodeURIComponent(`${booking.bookingNumber || 'Booking'} Balance`)}`;

  const handleModeSwitch = (nextMode) => {
    setMode(nextMode);
    if (nextMode === 'Cash') {
      setErrors({ payAmount: '', utr: '' });
      setTouched({ payAmount: false, utr: false });
    }
  };

  const handlePayAmountChange = (val) => {
    setPayAmount(val);
    if (touched.payAmount || errors.payAmount) {
      const check = validateWholeRupeeAmount(val, {
        min: 1,
        max: balance,
        required: true,
        label: 'Amount Paid',
      });
      setErrors((prev) => ({ ...prev, payAmount: check.error }));
    }
  };

  const handlePayAmountBlur = () => {
    setTouched((prev) => ({ ...prev, payAmount: true }));
    setErrors((prev) => ({ ...prev, payAmount: amountCheck.error }));
  };

  const handleUtrChange = (val) => {
    setUtr(val);
    if (touched.utr || errors.utr) {
      const check = validateUpiRef(val, { required: true });
      setErrors((prev) => ({ ...prev, utr: check.error }));
    }
  };

  const handleUtrBlur = () => {
    setTouched((prev) => ({ ...prev, utr: true }));
    setErrors((prev) => ({ ...prev, utr: validateUpiRef(utr, { required: true }).error }));
  };

  const handleUpiSubmit = async (e) => {
    e.preventDefault();
    const payCheck = validateWholeRupeeAmount(payAmount, {
      min: 1,
      max: balance,
      required: true,
      label: 'Amount Paid',
    });
    const utrCheck = validateUpiRef(utr, { required: true });

    const nextErrors = {
      payAmount: payCheck.error,
      utr: utrCheck.error,
    };
    setErrors(nextErrors);
    setTouched({ payAmount: true, utr: true });

    const firstKey = focusFirstInvalidField(fieldRefs, ['payAmount', 'utr'], nextErrors);
    if (firstKey) {
      toast.warning(nextErrors[firstKey]);
      return;
    }

    const phoneRes = normalizeIndianPhone(searchPhone || booking.phone);
    setSubmitting(true);
    try {
      await submitBalancePayment(booking._id, {
        phone: phoneRes.valid ? phoneRes.clean : searchPhone || booking.phone,
        receiptToken: booking.receiptToken,
        mode: 'UPI',
        amount: payCheck.value,
        upiTransactionRef: utrCheck.clean,
      });
      toast.success('UPI balance payment submitted for store verification!');
      setUtr('');
      setErrors({ payAmount: '', utr: '' });
      setTouched({ payAmount: false, utr: false });
      onSuccess();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to submit UPI balance payment');
    } finally {
      setSubmitting(false);
    }
  };

  const handlePayInStore = async () => {
    const phoneRes = normalizeIndianPhone(searchPhone || booking.phone);
    setSubmitting(true);
    try {
      await submitBalancePayment(booking._id, {
        phone: phoneRes.valid ? phoneRes.clean : searchPhone || booking.phone,
        receiptToken: booking.receiptToken,
        mode: 'Cash',
      });
      toast.success('Pay in Store option saved!');
      onSuccess();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to record Pay in Store selection');
    } finally {
      setSubmitting(false);
    }
  };

  if (booking.balancePaymentStatus === 'Pending Verification') {
    return (
      <div className="p-4 rounded-2xl bg-amber-50 border-2 border-amber-300 text-amber-950 text-xs space-y-1.5">
        <div className="flex items-center gap-2 font-black">
          <Clock className="w-4 h-4 text-amber-600 animate-spin shrink-0" />
          <span>
            UPI Balance Payment of ₹{Number(booking.submittedBalanceAmount || 0).toLocaleString('en-IN')} Awaiting Store Verification
          </span>
        </div>
        <p className="text-[11px] text-amber-800">
          UTR / Reference: <strong className="font-mono">{booking.balanceUpiTransactionRef || 'Submitted'}</strong>. Your balance will be updated as soon as the store confirms receipt.
        </p>
      </div>
    );
  }

  return (
    <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-br from-amber-50/80 via-white to-orange-50/70 border-2 border-amber-200 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-amber-200/70">
        <div>
          <h4 className="text-sm font-black text-slate-900 flex items-center gap-1.5">
            <IndianRupee className="w-4 h-4 text-amber-600" />
            <span>Complete Remaining Balance Payment</span>
          </h4>
          <p className="text-[11px] text-slate-500 mt-0.5">
            Pay via UPI now or select Pay in Store to settle at the shop counter.
          </p>
        </div>
        <span className="self-start sm:self-auto px-3 py-1 rounded-full bg-rose-100 text-rose-800 border border-rose-200 text-xs font-black shrink-0">
          Due: ₹{balance.toLocaleString('en-IN')}
        </span>
      </div>

      {booking.balancePaymentStatus === 'Rejected' && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs">
          <strong>Previous UPI submission could not be verified.</strong> Please verify your UTR number and resubmit, or choose Pay in Store.
        </div>
      )}

      {booking.balancePaymentStatus === 'Pay in Store' && (
        <div className="p-3 rounded-xl bg-blue-50 border border-blue-200 text-blue-900 text-xs flex items-center gap-2">
          <Store className="w-4 h-4 text-blue-600 shrink-0" />
          <span>
            <strong>Pay in Store selected</strong> for ₹{balance.toLocaleString('en-IN')}. You can also pay online via UPI below anytime.
          </span>
        </div>
      )}

      {/* Mode Switcher */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => handleModeSwitch('UPI')}
          className={`p-3.5 rounded-2xl border-2 text-left transition-all flex items-start gap-2.5 ${
            mode === 'UPI'
              ? 'border-amber-500 bg-amber-50/60 shadow-sm'
              : 'border-slate-200 bg-white hover:border-slate-300'
          }`}
        >
          <QrCode className={`w-4 h-4 mt-0.5 shrink-0 ${mode === 'UPI' ? 'text-amber-600' : 'text-slate-400'}`} />
          <div>
            <p className="text-xs font-black text-slate-900">Pay via UPI</p>
            <p className="text-[11px] text-slate-500">Scan QR or pay using GPay / PhonePe / Paytm</p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => handleModeSwitch('Cash')}
          className={`p-3.5 rounded-2xl border-2 text-left transition-all flex items-start gap-2.5 ${
            mode === 'Cash'
              ? 'border-amber-500 bg-amber-50/60 shadow-sm'
              : 'border-slate-200 bg-white hover:border-slate-300'
          }`}
        >
          <Store className={`w-4 h-4 mt-0.5 shrink-0 ${mode === 'Cash' ? 'text-amber-600' : 'text-slate-400'}`} />
          <div>
            <p className="text-xs font-black text-slate-900">Pay in Store</p>
            <p className="text-[11px] text-slate-500">Pay balance by cash / card at our store counter</p>
          </div>
        </button>
      </div>

      {mode === 'UPI' ? (
        <form onSubmit={handleUpiSubmit} noValidate className="space-y-4 pt-1">
          <div className="flex flex-col md:flex-row items-center gap-4 p-4 rounded-2xl bg-white border border-amber-200/80">
            <div className="bg-white p-2.5 rounded-xl border border-slate-200 shadow-sm text-center shrink-0">
              {shop.upiQrImage ? (
                <img
                  src={shop.upiQrImage}
                  alt="Shop UPI QR Code"
                  className="w-32 h-32 object-contain mx-auto rounded-lg"
                />
              ) : (
                <LocalQrCode
                  value={balanceUpiUrl}
                  alt="Shop UPI QR Code"
                  className="w-32 h-32 object-contain mx-auto rounded-lg"
                />
              )}
              <p className="text-[10px] font-bold text-slate-500 mt-1.5 uppercase">Scan &amp; Pay</p>
            </div>

            <div className="space-y-2.5 flex-1 text-center md:text-left min-w-0">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-amber-800 block">
                  Store UPI ID
                </span>
                <div className="flex items-center justify-center md:justify-start gap-1.5 mt-1">
                  <code className="text-sm font-black text-slate-900 bg-slate-50 px-2.5 py-1 rounded-lg border border-slate-200 truncate">
                    {upiId}
                  </code>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(upiId);
                      toast.info('UPI ID copied!');
                    }}
                    className="p-1.5 rounded-lg bg-slate-100 hover:bg-amber-100 text-slate-600 hover:text-amber-800 transition-colors"
                    title="Copy UPI ID"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <a
                href={balanceUpiUrl}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-amber-300 font-bold text-xs shadow-sm transition-all active:scale-95"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Open in UPI App (₹{safeUpiAmount.toLocaleString('en-IN')})</span>
              </a>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                Amount Paid (₹) <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <span className="absolute left-3 top-2.5 text-slate-400 font-bold text-xs">₹</span>
                <input
                  ref={(el) => {
                    fieldRefs.current.payAmount = el;
                  }}
                  type="text"
                  inputMode="numeric"
                  maxLength={8}
                  value={payAmount}
                  onChange={(e) => handlePayAmountChange(e.target.value)}
                  onBlur={handlePayAmountBlur}
                  aria-invalid={Boolean(errors.payAmount)}
                  placeholder={`1 - ${balance}`}
                  className={`w-full border bg-white rounded-xl pl-7 pr-3 py-2 text-sm font-bold text-slate-900 focus:outline-none focus:ring-2 ${fieldInputBorder(
                    errors.payAmount,
                    'border-slate-300 focus:ring-amber-500'
                  )}`}
                />
              </div>
              <FieldError message={errors.payAmount} />
              <span className="text-[10px] text-slate-500 mt-1 block">
                Allowed whole rupees: ₹1 – ₹{balance.toLocaleString('en-IN')}
              </span>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                UPI UTR / Reference No. <span className="text-rose-500">*</span>
              </label>
              <input
                ref={(el) => {
                  fieldRefs.current.utr = el;
                }}
                type="text"
                maxLength={40}
                value={utr}
                onChange={(e) => handleUtrChange(e.target.value)}
                onBlur={handleUtrBlur}
                aria-invalid={Boolean(errors.utr)}
                placeholder="e.g. 412389123456"
                className={`w-full border bg-white rounded-xl px-3 py-2 text-sm font-mono font-bold text-slate-900 focus:outline-none focus:ring-2 ${fieldInputBorder(
                  errors.utr,
                  'border-slate-300 focus:ring-amber-500'
                )}`}
              />
              <FieldError message={errors.utr} />
              <span className="text-[10px] text-slate-500 mt-1 block">
                6-40 alphanumeric chars (e.g. 12-digit UTR) from your UPI receipt
              </span>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 disabled:opacity-50 text-white font-bold text-xs sm:text-sm shadow-md transition-all flex items-center justify-center gap-1.5 active:scale-95"
          >
            {submitting ? <RefreshCw className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
            <span>{submitting ? 'Submitting Payment...' : 'Submit Balance UPI Payment'}</span>
          </button>
        </form>
      ) : (
        <div className="p-4 rounded-2xl bg-white border border-slate-200 space-y-3 text-xs">
          <div className="space-y-1.5">
            <p className="text-slate-600 leading-relaxed">
              Settle your remaining balance of <strong>₹{balance.toLocaleString('en-IN')}</strong> directly at our Devakottai store counter ({shop.address || 'Manthoppu Street, Devakottai'}).
            </p>
            <a
              href={shop.gmapsLink || SHOP_GMAPS_LINK}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-700 hover:text-amber-900 hover:underline"
            >
              <MapPin className="w-3.5 h-3.5" />
              <span>View Store Location on Google Maps</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>
          <button
            type="button"
            disabled={submitting || booking.balancePaymentStatus === 'Pay in Store'}
            onClick={handlePayInStore}
            className="w-full py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-amber-300 font-bold text-xs shadow-sm transition-all flex items-center justify-center gap-1.5 active:scale-95"
          >
            <Store className="w-4 h-4" />
            <span>
              {booking.balancePaymentStatus === 'Pay in Store'
                ? 'Pay in Store Already Selected'
                : submitting
                ? 'Saving Selection...'
                : 'Confirm Pay in Store'}
            </span>
          </button>
        </div>
      )}
    </div>
  );
}

export default function TrackBooking() {
  useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();
  const [phone, setPhone] = useState(searchParams.get('phone') || '');
  const [phoneError, setPhoneError] = useState('');
  const [phoneTouched, setPhoneTouched] = useState(false);
  const phoneInputRef = useRef(null);

  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [shop, setShop] = useState({ phone: '+91 9443401815' });

  useEffect(() => {
    getShopInfo()
      .then((res) => {
        if (res.data?.data) setShop(res.data.data);
      })
      .catch(() => {});
  }, []);

  const handlePhoneChange = (val) => {
    setPhone(val);
    if (phoneTouched || phoneError) {
      setPhoneError(normalizeIndianPhone(val).error);
    }
  };

  const handlePhoneBlur = () => {
    setPhoneTouched(true);
    setPhoneError(normalizeIndianPhone(phone).error);
  };

  const handleSearch = async (phoneToQuery) => {
    const rawTarget = phoneToQuery !== undefined ? phoneToQuery : phone;
    const phoneCheck = normalizeIndianPhone(rawTarget);
    setPhoneTouched(true);
    setPhoneError(phoneCheck.error);

    if (!phoneCheck.valid) {
      phoneInputRef.current?.focus();
      toast.warning(phoneCheck.error);
      return;
    }

    setLoading(true);
    setHasSearched(true);
    try {
      const res = await trackBookings(phoneCheck.clean);
      const data = res.data?.data || [];
      setBookings(data);
      setSearchParams({ phone: phoneCheck.clean });
      if (data.length === 0) {
        toast.info('No bookings found for this mobile number.');
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to search bookings. Please try again.');
      setBookings([]);
    } finally {
      setLoading(false);
    }
  };

  // Automatically validate & search if phone is passed in URL query param
  useEffect(() => {
    const paramPhone = searchParams.get('phone');
    if (paramPhone) {
      setPhone(paramPhone);
      const check = normalizeIndianPhone(paramPhone);
      if (check.valid) {
        handleSearch(check.clean);
      } else {
        setPhoneTouched(true);
        setPhoneError(check.error);
      }
    }
  }, []);

  const formatDate = (dateStr) => {
    if (!dateStr) return 'N/A';
    try {
      return new Date(dateStr).toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      });
    } catch {
      return dateStr;
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-3.5 sm:px-6 py-6 sm:py-8 space-y-6 sm:space-y-8">
      {/* ── HEADER BANNER ── */}
      <div className="text-center space-y-3">
        <div className="flex justify-center sm:justify-start">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-700 hover:text-amber-900 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Home / முகப்பு</span>
          </Link>
        </div>
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-amber-100/80 border border-amber-300 text-amber-900 text-xs font-black tracking-wider uppercase shadow-sm">
          <Sparkles className="w-3.5 h-3.5 text-amber-600" />
          <span>முன்பதிவு நிலை அறிதல் • Instant Tracking</span>
        </div>
        <h1 className="text-2xl sm:text-4xl font-black text-slate-900 tracking-tight">
          Track Your Vessel Booking &amp; Receipts
        </h1>
        <p className="text-xs sm:text-sm text-slate-600 max-w-xl mx-auto">
          Enter your registered mobile number to view live booking status, check advance verification, and download official PDF invoices.
        </p>
      </div>

      {/* ── SEARCH BAR CARD ── */}
      <div className="bg-white rounded-3xl p-5 sm:p-7 border border-slate-200/90 shadow-xl space-y-4">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSearch();
          }}
          noValidate
          className="space-y-2"
        >
          <div className="flex flex-col sm:flex-row gap-3 items-start">
            <div className="w-full flex-1">
              <div className="relative">
                <Phone className="w-5 h-5 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
                <input
                  ref={phoneInputRef}
                  type="tel"
                  inputMode="tel"
                  maxLength={15}
                  value={phone}
                  onChange={(e) => handlePhoneChange(e.target.value)}
                  onBlur={handlePhoneBlur}
                  aria-invalid={Boolean(phoneError)}
                  placeholder="Enter 10-digit Mobile Number (e.g. 9876543210)"
                  className={`w-full pl-12 pr-4 py-3.5 rounded-2xl border text-slate-900 placeholder-slate-400 text-sm sm:text-base font-semibold focus:outline-none focus:ring-2 shadow-inner transition-all ${fieldInputBorder(
                    phoneError,
                    'border-slate-300 focus:ring-amber-500 focus:border-amber-500'
                  )}`}
                />
              </div>
              <FieldError message={phoneError} />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full sm:w-auto px-8 py-3.5 rounded-2xl bg-gradient-to-r from-amber-500 via-amber-600 to-amber-700 hover:from-amber-600 hover:to-amber-800 disabled:opacity-50 text-white font-black text-sm sm:text-base shadow-lg shadow-amber-500/25 active:scale-95 transition-all flex items-center justify-center gap-2"
            >
              {loading ? (
                <RefreshCw className="w-5 h-5 animate-spin" />
              ) : (
                <Search className="w-5 h-5" />
              )}
              <span>{loading ? 'Searching...' : 'Track Status'}</span>
            </button>
          </div>
        </form>

        <p className="text-[11px] text-slate-400 text-center sm:text-left">
          💡 Tip: Enter your 10-digit mobile number (starts with 6-9) to download GST &amp; non-GST PDF receipts anytime.
        </p>
      </div>

      {/* ── RESULTS SECTION ── */}
      {loading ? (
        <div className="py-16 text-center space-y-3">
          <RefreshCw className="w-8 h-8 text-amber-500 animate-spin mx-auto" />
          <p className="text-sm font-semibold text-slate-600">Retrieving bookings for {phone}...</p>
        </div>
      ) : hasSearched && bookings.length === 0 ? (
        <div className="bg-white rounded-3xl p-10 text-center border border-slate-200/90 shadow-sm space-y-4">
          <div className="w-16 h-16 rounded-full bg-amber-50 text-amber-600 flex items-center justify-center mx-auto">
            <AlertCircle className="w-8 h-8" />
          </div>
          <div className="space-y-1">
            <h3 className="text-lg font-bold text-slate-800">No Bookings Found</h3>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              We couldn't find any reservations associated with <strong>{phone}</strong>. Please ensure you entered the exact number provided during booking.
            </p>
          </div>
          <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
            <Link
              to="/book"
              className="px-6 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-bold text-xs shadow-md transition-all flex items-center gap-2"
            >
              <span>Create New Booking</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
            <a
              href={`tel:${shop.phone.replace(/[^0-9+]/g, '')}`}
              className="px-6 py-2.5 rounded-xl border border-slate-300 text-slate-700 hover:bg-slate-50 font-bold text-xs transition-all flex items-center gap-2"
            >
              <Phone className="w-3.5 h-3.5" />
              <span>Contact Shop Assistance</span>
            </a>
          </div>
        </div>
      ) : (
        bookings.length > 0 && (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <h2 className="text-base sm:text-lg font-bold text-slate-900">
                Found {bookings.length} {bookings.length === 1 ? 'Booking' : 'Bookings'} for{' '}
                <span className="text-amber-700">{phone}</span>
              </h2>
            </div>

            <div className="space-y-5">
              {bookings.map((booking) => {
                const statusConf = STATUS_CONFIG[booking.status] || STATUS_CONFIG.Booked;
                const rentalDays = Math.max(
                  1,
                  Number(booking.rentalDays || calculateRentalDays(booking.eventDate, booking.returnDate))
                );
                const total = Number(booking.totalAmount || 0);
                const advance = Number(booking.advanceAmount || 0);
                const received = Number(booking.receivedAmount || 0);
                const balance = Math.max(0, total - advance - received);

                return (
                  <div
                    key={booking._id}
                    className="bg-white rounded-3xl border border-slate-200/90 shadow-md hover:shadow-xl transition-all duration-300 overflow-hidden"
                  >
                    {/* Top Header Card */}
                    <div className="p-5 sm:p-6 bg-slate-50/70 border-b border-slate-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2.5 flex-wrap">
                          <span className="text-lg font-black text-slate-950 font-mono tracking-tight">
                            {booking.bookingNumber || 'BK-PENDING'}
                          </span>
                          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-slate-200/80 text-slate-700">
                            {booking.eventType || 'Event'}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500">
                          Booked by <strong>{booking.customerName}</strong> on {formatDate(booking.createdAt)}
                        </p>
                      </div>

                      <div className="flex items-center gap-2 self-start sm:self-auto">
                        <div
                          className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full border text-xs font-bold ${statusConf.bg}`}
                        >
                          <span className={`w-2 h-2 rounded-full ${statusConf.dot} animate-pulse`} />
                          <span>{statusConf.label}</span>
                        </div>
                      </div>
                    </div>

                    <div className="p-5 sm:p-6 space-y-6">
                      {/* Dates & Status Explanation */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                        <div className="flex items-center gap-3 p-3 rounded-2xl bg-slate-50 border border-slate-100">
                          <Calendar className="w-5 h-5 text-amber-600 flex-shrink-0" />
                          <div>
                            <span className="block text-slate-400 font-semibold text-[10px] uppercase">
                              Event Date
                            </span>
                            <span className="font-bold text-slate-800 text-sm">
                              {formatDate(booking.eventDate)}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-3 p-3 rounded-2xl bg-slate-50 border border-slate-100">
                          <Clock className="w-5 h-5 text-indigo-600 flex-shrink-0" />
                          <div>
                            <span className="block text-slate-400 font-semibold text-[10px] uppercase">
                              Agreed Return Date
                            </span>
                            <span className="font-bold text-slate-800 text-sm">
                              {booking.returnDate ? formatDate(booking.returnDate) : 'Not Specified'}
                              {rentalDays > 1 && booking.returnDate && (
                                <span className="ml-1.5 text-xs font-bold text-amber-700">
                                  ({rentalDays} Days)
                                </span>
                              )}
                            </span>
                          </div>
                        </div>
                      </div>

                      {(booking.address || /^https?:\/\//i.test(booking.gmapsLink || '')) && (
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 rounded-2xl bg-slate-50 border border-slate-100">
                          {booking.address && (
                            <div className="flex items-start gap-3 min-w-0">
                              <MapPin className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
                              <div className="min-w-0">
                                <span className="block text-slate-400 font-semibold text-[10px] uppercase">
                                  Delivery / Event Address
                                </span>
                                <span className="font-bold text-slate-800 text-sm break-words">
                                  {booking.address}
                                </span>
                              </div>
                            </div>
                          )}
                          {/^https?:\/\//i.test(booking.gmapsLink || '') && (
                            <a
                              href={booking.gmapsLink}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white hover:bg-amber-50 text-amber-700 border border-amber-200 font-bold text-xs transition-colors flex-shrink-0 self-start sm:self-center"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                              Google Maps
                            </a>
                          )}
                        </div>
                      )}

                      {/* Advance Payment Verification Banner */}
                      {booking.advancePaymentStatus === 'Pending Verification' ? (
                        <div className="p-4 rounded-2xl bg-amber-50 border border-amber-300 text-amber-900 text-xs space-y-1">
                          <div className="flex items-center gap-2 font-black text-amber-950">
                            <Clock className="w-4 h-4 text-amber-600 animate-spin" />
                            <span>UPI Advance of ₹{booking.submittedAdvanceAmount} Awaiting Store Verification</span>
                          </div>
                          <p className="text-[11px] text-amber-800">
                            UTR / Reference: <strong>{booking.upiTransactionRef || 'Submitted'}</strong>. The shop owner is verifying your transaction. Your official receipt will reflect this upon confirmation.
                          </p>
                        </div>
                      ) : booking.advancePaymentStatus === 'Verified' ? (
                        <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs flex items-center gap-2.5">
                          <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                          <span>
                            <strong>Advance Verified:</strong> ₹{booking.advanceAmount} has been credited to your booking.
                          </span>
                        </div>
                      ) : (
                        <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 text-slate-600 text-xs flex items-center gap-2">
                          <IndianRupee className="w-4 h-4 text-slate-400" />
                          <span>Advance payment scheduled for pickup at store.</span>
                        </div>
                      )}

                      {/* Items Summary */}
                      <div className="space-y-2.5">
                        <div className="flex items-center justify-between text-xs font-bold text-slate-700 uppercase tracking-wider">
                          <span className="flex items-center gap-1.5">
                            <Layers className="w-3.5 h-3.5 text-amber-600" />
                            <span>Vessels &amp; Appliances Reserved ({booking.items?.length || 0})</span>
                          </span>
                        </div>

                        <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200/80 overflow-hidden text-xs">
                          {booking.items?.map((item, idx) => (
                            <div
                              key={idx}
                              className="p-3 flex items-center justify-between hover:bg-slate-50/60 transition-colors"
                            >
                              <div className="min-w-0 pr-2">
                                <p className="font-bold text-slate-900 truncate">{item.itemName}</p>
                                <p className="text-[11px] text-slate-400">
                                  {item.pricePerUnit > 0 ? `₹${item.pricePerUnit} / unit` : 'Event tariff included'}
                                </p>
                              </div>

                              <div className="text-right flex-shrink-0">
                                <span className="inline-block px-2.5 py-0.5 rounded-lg bg-slate-100 font-black text-slate-800">
                                  Qty: {item.quantity}
                                </span>
                                {item.totalPrice > 0 && (
                                  <p className="text-[11px] font-bold text-slate-700 mt-0.5">
                                    ₹{item.totalPrice.toLocaleString('en-IN')}
                                  </p>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Financial Card & Actions */}
                      <div className="pt-2 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div className="flex items-center gap-3 text-xs flex-wrap">
                          <div>
                            <span className="block text-[10px] uppercase font-bold text-slate-400">Total</span>
                            <span className="font-black text-base text-slate-900">
                              ₹{total.toLocaleString('en-IN')}
                            </span>
                          </div>

                          <div className="h-6 w-px bg-slate-200" />

                          <div>
                            <span className="block text-[10px] uppercase font-bold text-slate-400">Advance Paid</span>
                            <span className="font-bold text-sm text-emerald-700">
                              ₹{advance.toLocaleString('en-IN')}
                            </span>
                          </div>

                          <div className="h-6 w-px bg-slate-200" />

                          <div>
                            <span className="block text-[10px] uppercase font-bold text-slate-400">Balance Due</span>
                            <span
                              className={`font-black text-sm ${
                                balance > 0 ? 'text-amber-700' : 'text-emerald-700'
                              }`}
                            >
                              ₹{balance.toLocaleString('en-IN')}
                            </span>
                          </div>
                        </div>

                        <a
                          href={downloadPDF(booking._id, booking.receiptToken)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-amber-300 hover:text-white font-bold text-xs shadow-md transition-all flex items-center justify-center gap-2"
                        >
                          <Download className="w-4 h-4" />
                          <span>Download Receipt (PDF)</span>
                        </a>
                      </div>

                      <BalanceSettlementCard
                        booking={booking}
                        shop={shop}
                        searchPhone={phone}
                        onSuccess={() => handleSearch(phone)}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )
      )}
    </div>
  );
}
