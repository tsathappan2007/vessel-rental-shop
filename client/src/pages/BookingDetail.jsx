import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import {
  CalendarCheck,
  ArrowLeft,
  FileDown,
  Printer,
  Trash2,
  User,
  Phone,
  Calendar,
  IndianRupee,
  Package,
  Layers,
  AlertTriangle,
  CheckCircle2,
  Clock,
  RefreshCw,
  FileText,
  Tag,
  ShieldCheck,
  MapPin,
  ExternalLink
} from 'lucide-react';
import {
  getBookingById,
  updateBooking,
  updateReturn,
  deleteBooking,
  downloadPDF,
  verifyAdvancePayment,
  verifyBalancePayment,
} from '../services/api';
import { useAuth } from '../context/AuthContext';
import { calculateRentalDays } from '../utils/rentalDuration';

const STATUS_CONFIG = {
  Booked: {
    label: 'Booked',
    badge: 'bg-blue-50 text-blue-700 border-blue-200',
    dot: 'bg-blue-500',
  },
  Issued: {
    label: 'Issued',
    badge: 'bg-amber-50 text-amber-700 border-amber-200',
    dot: 'bg-amber-500',
  },
  'Partially Returned': {
    label: 'Partially Returned',
    badge: 'bg-orange-50 text-orange-700 border-orange-200',
    dot: 'bg-orange-500',
  },
  Returned: {
    label: 'Returned',
    badge: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    dot: 'bg-emerald-500',
  },
};

const STATUS_OPTIONS = ['Booked', 'Issued', 'Partially Returned', 'Returned'];

function UPIAdvanceVerificationCard({ booking, onUpdate }) {
  const [verifying, setVerifying] = useState(false);
  const [editAmount, setEditAmount] = useState(booking.submittedAdvanceAmount || 0);

  useEffect(() => {
    setEditAmount(booking.submittedAdvanceAmount || 0);
  }, [booking.submittedAdvanceAmount]);

  const handleAction = async (action) => {
    setVerifying(true);
    try {
      await verifyAdvancePayment(booking._id, {
        action,
        verifiedAmount: Number(editAmount),
      });
      toast.success(action === 'approve' ? 'UPI Advance approved and credited!' : 'UPI Advance rejected');
      onUpdate();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update advance payment');
    } finally {
      setVerifying(false);
    }
  };

  if (booking.advancePaymentStatus === 'Pending Verification') {
    return (
      <div className="bg-amber-50 rounded-2xl sm:rounded-3xl border-2 border-amber-300 p-4 sm:p-6 space-y-4 shadow-sm">
        <div className="flex items-center gap-2.5 pb-2 border-b border-amber-200">
          <div className="w-8 h-8 rounded-xl bg-amber-500 text-white flex items-center justify-center font-black">
            ₹
          </div>
          <div>
            <h3 className="font-black text-amber-950 text-sm">UPI Advance Awaiting Approval</h3>
            <p className="text-[11px] text-amber-800">Customer submitted online UPI payment</p>
          </div>
        </div>

        <div className="space-y-2 text-xs">
          <div className="flex justify-between items-center py-1 border-b border-amber-200/60">
            <span className="text-amber-800 font-semibold">Submitted UTR / Ref:</span>
            <span className="font-mono font-black text-slate-900 bg-white px-2 py-0.5 rounded border border-amber-200">
              {booking.upiTransactionRef || 'N/A'}
            </span>
          </div>

          <div className="flex items-center justify-between py-1">
            <span className="text-amber-800 font-semibold">Verified Amount (₹):</span>
            <div className="relative w-28">
              <span className="absolute left-2.5 top-1.5 text-slate-400 font-bold">₹</span>
              <input
                type="number"
                min="0"
                value={editAmount}
                onChange={(e) => setEditAmount(e.target.value)}
                className="w-full border border-amber-300 rounded-lg pl-6 pr-2 py-1 text-xs font-bold text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 pt-1">
          <button
            type="button"
            onClick={() => handleAction('approve')}
            disabled={verifying}
            className="py-2.5 px-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shadow-md transition-all flex items-center justify-center gap-1 active:scale-95"
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>{verifying ? 'Updating...' : 'Approve & Credit'}</span>
          </button>

          <button
            type="button"
            onClick={() => handleAction('reject')}
            disabled={verifying}
            className="py-2.5 px-3 bg-white hover:bg-rose-50 text-rose-700 border border-rose-300 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1 active:scale-95"
          >
            <span>Reject</span>
          </button>
        </div>
      </div>
    );
  }

  if (booking.advancePaymentStatus === 'Verified' && booking.paymentMode === 'UPI') {
    return (
      <div className="bg-emerald-50 rounded-2xl border border-emerald-200 p-3.5 sm:p-4 text-xs space-y-1">
        <div className="flex items-center gap-2 font-bold text-emerald-900">
          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          <span>UPI Advance Verified (₹{booking.advanceAmount})</span>
        </div>
        {booking.upiTransactionRef && (
          <p className="text-[11px] text-emerald-700">
            UTR: <span className="font-mono font-semibold">{booking.upiTransactionRef}</span>
          </p>
        )}
      </div>
    );
  }

  return null;
}

function UPIBalanceVerificationCard({ booking, onUpdate }) {
  const [verifying, setVerifying] = useState(false);
  const remainingBalance = Math.max(
    0,
    Number(booking.totalAmount || 0) - Number(booking.advanceAmount || 0) - Number(booking.receivedAmount || 0)
  );
  const [editAmount, setEditAmount] = useState(
    Math.min(remainingBalance, Number(booking.submittedBalanceAmount || remainingBalance))
  );

  useEffect(() => {
    setEditAmount(
      Math.min(remainingBalance, Number(booking.submittedBalanceAmount || remainingBalance))
    );
  }, [booking.submittedBalanceAmount, remainingBalance]);

  const handleAction = async (action) => {
    setVerifying(true);
    try {
      await verifyBalancePayment(booking._id, {
        action,
        verifiedAmount: Number(editAmount),
      });
      toast.success(
        action === 'approve'
          ? 'UPI Balance payment approved and credited!'
          : 'UPI Balance payment rejected'
      );
      onUpdate();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update balance payment');
    } finally {
      setVerifying(false);
    }
  };

  if (booking.balancePaymentStatus === 'Pending Verification') {
    return (
      <div className="bg-amber-50 rounded-2xl sm:rounded-3xl border-2 border-amber-300 p-4 sm:p-6 space-y-4 shadow-sm">
        <div className="flex items-center gap-2.5 pb-2 border-b border-amber-200">
          <div className="w-8 h-8 rounded-xl bg-amber-500 text-white flex items-center justify-center font-black">
            ₹
          </div>
          <div>
            <h3 className="font-black text-amber-950 text-sm">Balance UPI Awaiting Approval</h3>
            <p className="text-[11px] text-amber-800">Customer submitted post-return balance UPI payment</p>
          </div>
        </div>

        <div className="space-y-2 text-xs">
          <div className="flex justify-between items-center py-1 border-b border-amber-200/60">
            <span className="text-amber-800 font-semibold">Submitted UTR / Ref:</span>
            <span className="font-mono font-black text-slate-900 bg-white px-2 py-0.5 rounded border border-amber-200">
              {booking.balanceUpiTransactionRef || 'N/A'}
            </span>
          </div>

          <div className="flex items-center justify-between py-1">
            <span className="text-amber-800 font-semibold">Verified Amount (₹):</span>
            <div className="relative w-28">
              <span className="absolute left-2.5 top-1.5 text-slate-400 font-bold">₹</span>
              <input
                type="number"
                min="1"
                max={remainingBalance}
                value={editAmount}
                onChange={(e) => setEditAmount(e.target.value)}
                className="w-full border border-amber-300 rounded-lg pl-6 pr-2 py-1 text-xs font-bold text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 pt-1">
          <button
            type="button"
            onClick={() => handleAction('approve')}
            disabled={verifying}
            className="py-2.5 px-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shadow-md transition-all flex items-center justify-center gap-1 active:scale-95"
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>{verifying ? 'Updating...' : 'Approve & Credit'}</span>
          </button>

          <button
            type="button"
            onClick={() => handleAction('reject')}
            disabled={verifying}
            className="py-2.5 px-3 bg-white hover:bg-rose-50 text-rose-700 border border-rose-300 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1 active:scale-95"
          >
            <span>Reject</span>
          </button>
        </div>
      </div>
    );
  }

  if (booking.balancePaymentStatus === 'Pay in Store' && remainingBalance > 0) {
    return (
      <div className="bg-blue-50 rounded-2xl border border-blue-200 p-3.5 sm:p-4 text-xs space-y-1">
        <div className="flex items-center gap-2 font-bold text-blue-900">
          <Clock className="w-4 h-4 text-blue-600 shrink-0" />
          <span>Customer Selected: Pay in Store (₹{remainingBalance.toLocaleString('en-IN')})</span>
        </div>
        <p className="text-[11px] text-blue-700">
          Update the collected amount in Financial Settlement once paid at the store counter.
        </p>
      </div>
    );
  }

  if (booking.balancePaymentStatus === 'Verified' && booking.balanceUpiTransactionRef) {
    return (
      <div className="bg-emerald-50 rounded-2xl border border-emerald-200 p-3.5 sm:p-4 text-xs space-y-1">
        <div className="flex items-center gap-2 font-bold text-emerald-900">
          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          <span>Balance UPI Verified (UTR: {booking.balanceUpiTransactionRef})</span>
        </div>
      </div>
    );
  }

  return null;
}

function FinancialPanel({ booking, onUpdate }) {
  const { t } = useTranslation();
  const [received, setReceived] = useState(Number(booking.receivedAmount || 0));
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setReceived(Number(booking.receivedAmount || 0));
  }, [booking.receivedAmount]);

  const total = Number(booking.totalAmount || 0);
  const advance = Number(booking.advanceAmount || 0);
  const balance = total - advance - received;

  const handleSave = async (e) => {
    e?.preventDefault();
    setSaving(true);
    try {
      await updateBooking(booking._id, { receivedAmount: received });
      toast.success('Payment details updated');
      onUpdate();
    } catch {
      toast.error('Failed to update payment');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200/80 shadow-sm p-4 sm:p-6 space-y-4">
      <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100">
        <div className="w-8 h-8 rounded-xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center">
          <IndianRupee className="w-4 h-4" />
        </div>
        <div>
          <h3 className="font-bold text-slate-900 text-sm">Financial Settlement</h3>
          <p className="text-[11px] text-slate-400">Total tariff, advances & collections</p>
        </div>
      </div>

      <div className="space-y-2.5 text-xs">
        {Number(booking.rentalDays || calculateRentalDays(booking.eventDate, booking.returnDate)) > 1 && (
          <div className="flex justify-between py-1.5 border-b border-slate-100 text-slate-500">
            <span className="font-medium">Billing Duration</span>
            <span className="font-bold text-amber-700">
              {booking.rentalDays || calculateRentalDays(booking.eventDate, booking.returnDate)} Days (× daily rate)
            </span>
          </div>
        )}
        <div className="flex justify-between py-1.5 border-b border-slate-100 text-slate-600">
          <span className="font-medium">Total Rental Amount</span>
          <span className="font-bold text-slate-900">₹{total.toLocaleString('en-IN')}</span>
        </div>

        <div className="flex justify-between py-1.5 border-b border-slate-100 text-slate-600">
          <span className="font-medium">Advance Paid</span>
          <span className="font-bold text-emerald-700">₹{advance.toLocaleString('en-IN')}</span>
        </div>

        <div className="flex justify-between py-1.5 border-b border-slate-100 text-slate-600">
          <span className="font-medium">Collected on Return</span>
          <span className="font-bold text-blue-700">₹{received.toLocaleString('en-IN')}</span>
        </div>
      </div>

      {/* Post-Return Payment Update Box */}
      <div className="p-3.5 bg-slate-50/80 rounded-2xl border border-slate-200/80 space-y-2">
        <label className="block text-[11px] font-bold text-slate-600 uppercase tracking-wider">
          Update Amount Received (₹)
        </label>
        <div className="flex gap-2">
          <div className="relative flex-1">
            <span className="absolute left-3 top-2.5 text-slate-400 font-bold text-xs">₹</span>
            <input
              type="number"
              min={0}
              value={received}
              onChange={(e) => setReceived(Number(e.target.value) || 0)}
              className="w-full border border-slate-200 rounded-xl pl-7 pr-3 py-2 text-xs font-bold text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-amber-500/30"
            />
          </div>
          <button
            onClick={handleSave}
            disabled={saving}
            className="px-4 py-2 bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white rounded-xl text-xs font-bold transition-all shadow-sm"
          >
            {saving ? 'Saving...' : 'Update'}
          </button>
        </div>
        <p className="text-[10px] text-slate-400">
          Total collected: ₹{(advance + received).toLocaleString('en-IN')}
        </p>
      </div>

      {/* Balance Due Banner */}
      <div
        className={`p-4 rounded-2xl border flex items-center justify-between ${
          balance > 0
            ? 'bg-rose-50 border-rose-200 text-rose-800'
            : 'bg-emerald-50 border-emerald-200 text-emerald-800'
        }`}
      >
        <div>
          <p className="text-[10px] font-bold uppercase tracking-wider opacity-80">Balance Status</p>
          <p className="text-xl font-black mt-0.5">₹{Math.max(0, balance).toLocaleString('en-IN')}</p>
        </div>
        <span
          className={`px-3 py-1 rounded-full text-xs font-bold ${
            balance > 0 ? 'bg-rose-100 text-rose-800' : 'bg-emerald-100 text-emerald-800'
          }`}
        >
          {balance > 0 ? '⚠️ Due' : '✅ Settled'}
        </span>
      </div>
    </div>
  );
}

export default function BookingDetail() {
  const { t } = useTranslation();
  const { id } = useParams();
  const navigate = useNavigate();
  const { refreshAlerts } = useAuth();

  const [booking, setBooking] = useState(null);
  const [loading, setLoading] = useState(true);
  const [returnedItems, setReturnedItems] = useState([]);
  const [newStatus, setNewStatus] = useState('');
  const [savingReturns, setSavingReturns] = useState(false);
  const [savingStatus, setSavingStatus] = useState(false);

  const loadData = async () => {
    try {
      const res = await getBookingById(id);
      const b = res.data.data;
      setBooking(b);
      setReturnedItems(
        b.items.map((i) => ({
          itemId: i.itemId?._id || i.itemId,
          returnedQuantity: i.returnedQuantity || 0,
        }))
      );
      setNewStatus(b.status);
      refreshAlerts();
    } catch {
      toast.error(t('error_occurred'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [id]);

  const handleReturnUpdate = async () => {
    setSavingReturns(true);
    try {
      await updateReturn(id, { returnedItems });
      toast.success(t('success_saved'));
      loadData();
    } catch {
      toast.error(t('error_occurred'));
    } finally {
      setSavingReturns(false);
    }
  };

  const handleStatusUpdate = async () => {
    setSavingStatus(true);
    try {
      await updateBooking(id, { status: newStatus });
      toast.success(t('success_saved'));
      loadData();
    } catch {
      toast.error(t('error_occurred'));
    } finally {
      setSavingStatus(false);
    }
  };

  const handleDelete = async () => {
    if (!window.confirm(t('delete_confirm'))) return;
    try {
      await deleteBooking(id);
      toast.success(t('success_deleted'));
      navigate('/bookings');
    } catch {
      toast.error(t('error_occurred'));
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col justify-center items-center py-36 space-y-4">
        <div className="relative">
          <div className="w-14 h-14 rounded-full border-4 border-amber-400/20 border-t-amber-500 animate-spin" />
          <CalendarCheck className="w-6 h-6 text-amber-500 absolute inset-0 m-auto animate-pulse" />
        </div>
        <p className="text-xs text-slate-500 font-semibold tracking-wider uppercase animate-pulse">
          Loading Booking Details...
        </p>
      </div>
    );
  }

  if (!booking) {
    return (
      <div className="max-w-md mx-auto text-center py-24 p-8 bg-white rounded-3xl border border-slate-200 shadow-sm space-y-3">
        <AlertTriangle className="w-12 h-12 text-rose-500 mx-auto" />
        <h2 className="text-lg font-bold text-slate-900">Booking Not Found</h2>
        <p className="text-xs text-slate-500">The requested booking order could not be loaded.</p>
        <Link
          to="/bookings"
          className="inline-block mt-2 px-4 py-2 bg-slate-900 text-white rounded-xl text-xs font-bold"
        >
          Return to Bookings
        </Link>
      </div>
    );
  }

  const statusCfg = STATUS_CONFIG[booking.status] || {
    label: booking.status,
    badge: 'bg-slate-100 text-slate-700 border-slate-200',
    dot: 'bg-slate-500',
  };

  return (
    <div className="max-w-6xl mx-auto px-3 sm:px-6 py-4 sm:py-6 space-y-4 sm:space-y-6">
      {/* ── HEADER BANNER ── */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-4 sm:p-6 md:p-8 rounded-2xl sm:rounded-3xl bg-gradient-to-r from-amber-50 via-white to-orange-50 border border-amber-200/80 shadow-sm">
        <div className="space-y-2">
          <Link
            to="/bookings"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-700 hover:text-amber-800 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>All Bookings</span>
          </Link>

          <div className="flex items-center gap-2 sm:gap-3 flex-wrap">
            <span className="font-mono text-xs sm:text-sm font-bold text-amber-800 bg-amber-100 border border-amber-300 px-2.5 sm:px-3 py-1 rounded-xl">
              {booking.bookingNumber}
            </span>

            <span
              className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1 rounded-full text-xs font-bold border ${statusCfg.badge}`}
            >
              <span className={`w-1.5 h-1.5 rounded-full ${statusCfg.dot}`} />
              {statusCfg.label}
            </span>
          </div>

          <h1 className="text-xl sm:text-3xl font-black text-slate-900 tracking-tight break-words">
            {booking.customerName}
          </h1>
          <p className="text-xs text-slate-500 flex flex-wrap items-center gap-2 sm:gap-3">
            <span>📞 {booking.phone}</span>
            <span className="hidden xs:inline">•</span>
            <span>📅 Event: {new Date(booking.eventDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
          </p>
        </div>

        {/* Action Controls */}
        <div className="grid grid-cols-2 sm:flex sm:items-center gap-2 w-full sm:w-auto">
          <a
            href={downloadPDF(booking._id, booking.receiptToken)}
            target="_blank"
            rel="noreferrer"
            className="px-3 sm:px-4 py-2.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 rounded-xl text-xs font-bold shadow-sm transition-all flex items-center justify-center gap-1.5 active:scale-95"
          >
            <FileDown className="w-4 h-4 text-emerald-600" />
            <span>Download PDF</span>
          </a>

          <Link
            to={`/bookings/${id}/print`}
            className="px-3 sm:px-4 py-2.5 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 rounded-xl text-xs font-bold shadow-sm transition-all flex items-center justify-center gap-1.5 active:scale-95"
          >
            <Printer className="w-4 h-4 text-slate-500" />
            <span>Print Receipt</span>
          </Link>

          <button
            onClick={handleDelete}
            className="col-span-2 sm:col-span-1 p-2.5 bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 rounded-xl transition-all flex items-center justify-center gap-1.5"
            title="Delete Booking"
          >
            <Trash2 className="w-4 h-4" />
            <span className="sm:hidden text-xs font-bold">Delete Booking</span>
          </button>
        </div>
      </div>

      {/* ── 2-COLUMN MAIN CONTENT ── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6">
        {/* LEFT COLUMN: ORDER INFO & VESSELS RETURN FLOW (7 COLS) */}
        <div className="lg:col-span-7 space-y-4 sm:space-y-6">
          {/* Customer & Event Schedule Card */}
          <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200/80 shadow-sm p-4 sm:p-6 space-y-4">
            <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100">
              <div className="w-8 h-8 rounded-xl bg-amber-500/10 text-amber-600 flex items-center justify-center">
                <User className="w-4 h-4" />
              </div>
              <h3 className="font-bold text-slate-900 text-sm">Customer & Order Details</h3>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-4 text-xs">
              <div>
                <p className="text-slate-400 font-semibold mb-0.5">Customer Name</p>
                <p className="font-bold text-slate-900 break-words">{booking.customerName}</p>
              </div>

              <div>
                <p className="text-slate-400 font-semibold mb-0.5">Phone Number</p>
                <p className="font-bold text-slate-900">{booking.phone}</p>
              </div>

              <div>
                <p className="text-slate-400 font-semibold mb-0.5">Event Type</p>
                <p className="font-bold text-slate-900">{booking.eventType || 'General'}</p>
              </div>

              <div>
                <p className="text-slate-400 font-semibold mb-0.5">Event Date</p>
                <p className="font-bold text-slate-900">
                  {new Date(booking.eventDate).toLocaleDateString('en-IN', {
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric',
                  })}
                </p>
              </div>

              <div>
                <p className="text-slate-400 font-semibold mb-0.5">Return Date</p>
                <p className="font-bold text-slate-900">
                  {booking.returnDate
                    ? new Date(booking.returnDate).toLocaleDateString('en-IN', {
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                      })
                    : 'Not specified'}
                  {Number(booking.rentalDays || calculateRentalDays(booking.eventDate, booking.returnDate)) > 1 && booking.returnDate && (
                    <span className="ml-1.5 text-[11px] font-bold text-amber-700">
                      ({booking.rentalDays || calculateRentalDays(booking.eventDate, booking.returnDate)} Days)
                    </span>
                  )}
                </p>
              </div>

              <div>
                <p className="text-slate-400 font-semibold mb-0.5">Booking Created</p>
                <p className="font-medium text-slate-600">
                  {new Date(booking.createdAt).toLocaleDateString('en-IN', {
                    day: 'numeric',
                    month: 'short',
                  })}
                </p>
              </div>

              {(booking.address || /^https?:\/\//i.test(booking.gmapsLink || '')) && (
                <div className="col-span-full pt-2.5 mt-0.5 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  {booking.address && (
                    <div className="min-w-0">
                      <p className="text-slate-400 font-semibold mb-0.5 flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 text-amber-600 flex-shrink-0" />
                        Delivery / Event Address
                      </p>
                      <p className="font-bold text-slate-900 break-words">{booking.address}</p>
                    </div>
                  )}
                  {/^https?:\/\//i.test(booking.gmapsLink || '') && (
                    <a
                      href={booking.gmapsLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 font-bold text-xs transition-colors flex-shrink-0 self-start sm:self-center"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      Open Google Maps
                    </a>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Booked Items & Return Flow Card */}
          <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200/80 shadow-sm p-4 sm:p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-amber-500/10 text-amber-600 flex items-center justify-center">
                  <Package className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 text-sm">Vessels & Return Reconciliation</h3>
                  <p className="text-[11px] text-slate-400">Record physical returns to track missing items</p>
                </div>
              </div>

              <span className="text-xs font-bold text-slate-500 bg-slate-100 px-2.5 py-1 rounded-full whitespace-nowrap">
                {booking.items.length} {booking.items.length === 1 ? 'Vessel' : 'Vessels'}
              </span>
            </div>

            {/* Desktop Items Return Table */}
            <div className="hidden md:block overflow-x-auto rounded-2xl border border-slate-200">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500 border-b border-slate-200">
                    <th className="px-4 py-3">Vessel Item</th>
                    <th className="px-3 py-3 text-center">Booked</th>
                    <th className="px-3 py-3 text-center">Returned</th>
                    <th className="px-4 py-3 text-center">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {booking.items.map((item, i) => {
                    const ret = returnedItems.find(
                      (r) => r.itemId === (item.itemId?._id || item.itemId)
                    );
                    const retQty = ret?.returnedQuantity || 0;
                    const missing = Math.max(0, item.quantity - retQty);

                    return (
                      <tr key={i} className="hover:bg-slate-50/70 transition-colors">
                        <td className="px-4 py-3 font-bold text-slate-800">{item.itemName}</td>
                        <td className="px-3 py-3 text-center font-bold text-slate-700">
                          {item.quantity}
                        </td>
                        <td className="px-3 py-3 text-center">
                          <input
                            type="number"
                            min={0}
                            max={item.quantity}
                            value={retQty}
                            onChange={(e) => {
                              const val = Math.min(
                                item.quantity,
                                Math.max(0, parseInt(e.target.value) || 0)
                              );
                              setReturnedItems((prev) =>
                                prev.map((r) =>
                                  r.itemId === (item.itemId?._id || item.itemId)
                                    ? { ...r, returnedQuantity: val }
                                    : r
                                )
                              );
                            }}
                            className="w-16 border border-slate-200 rounded-lg px-2 py-1 text-center font-bold text-slate-800 bg-white focus:outline-none focus:ring-1 focus:ring-amber-500"
                          />
                        </td>
                        <td className="px-4 py-3 text-center">
                          {missing > 0 ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                              -{missing} Missing
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                              <CheckCircle2 className="w-3 h-3" /> Returned
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Touch Cards for Vessel Return Reconciliation */}
            <div className="md:hidden space-y-3">
              {booking.items.map((item, i) => {
                const ret = returnedItems.find(
                  (r) => r.itemId === (item.itemId?._id || item.itemId)
                );
                const retQty = ret?.returnedQuantity || 0;
                const missing = Math.max(0, item.quantity - retQty);

                const updateQty = (val) => {
                  const clamped = Math.min(item.quantity, Math.max(0, val));
                  setReturnedItems((prev) =>
                    prev.map((r) =>
                      r.itemId === (item.itemId?._id || item.itemId)
                        ? { ...r, returnedQuantity: clamped }
                        : r
                    )
                  );
                };

                return (
                  <div
                    key={i}
                    className="p-3.5 rounded-2xl border border-slate-200 bg-slate-50/50 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="space-y-0.5">
                        <p className="font-bold text-slate-900 text-sm">{item.itemName}</p>
                        <p className="text-[11px] text-slate-500">
                          Booked: <span className="font-bold text-slate-700">{item.quantity}</span> units
                        </p>
                      </div>

                      {missing > 0 ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200 shrink-0">
                          -{missing} Missing
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200 shrink-0">
                          <CheckCircle2 className="w-3 h-3" /> Returned
                        </span>
                      )}
                    </div>

                    <div className="flex items-center justify-between pt-1 border-t border-slate-200/60">
                      <span className="text-xs font-semibold text-slate-600">Returned Quantity:</span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => updateQty(retQty - 1)}
                          className="w-8 h-8 rounded-lg bg-white border border-slate-200 text-slate-700 font-bold text-sm flex items-center justify-center active:bg-slate-100 shadow-sm"
                        >
                          -
                        </button>
                        <input
                          type="number"
                          min={0}
                          max={item.quantity}
                          value={retQty}
                          onChange={(e) => updateQty(parseInt(e.target.value) || 0)}
                          className="w-14 h-8 border border-slate-200 rounded-lg text-center font-bold text-xs text-slate-800 bg-white focus:outline-none focus:ring-1 focus:ring-amber-500"
                        />
                        <button
                          type="button"
                          onClick={() => updateQty(retQty + 1)}
                          className="w-8 h-8 rounded-lg bg-white border border-slate-200 text-slate-700 font-bold text-sm flex items-center justify-center active:bg-slate-100 shadow-sm"
                        >
                          +
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="pt-2">
              <button
                onClick={handleReturnUpdate}
                disabled={savingReturns}
                className="w-full py-3 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 disabled:opacity-50 text-white rounded-xl text-xs font-bold shadow-md shadow-amber-500/20 active:scale-95 transition-all flex items-center justify-center gap-1.5"
              >
                {savingReturns ? (
                  <RefreshCw className="w-4 h-4 animate-spin" />
                ) : (
                  <CheckCircle2 className="w-4 h-4" />
                )}
                <span>{savingReturns ? 'Saving Returns...' : 'Save Returned Quantities'}</span>
              </button>
            </div>
          </div>

          {/* Shortage Alert (if any) */}
          {booking.shortageItems?.length > 0 && (
            <div className="bg-amber-50 border border-amber-200/90 rounded-2xl sm:rounded-3xl p-4 sm:p-5 space-y-2">
              <div className="flex items-center gap-2 text-amber-800 font-bold text-xs uppercase tracking-wider">
                <AlertTriangle className="w-4 h-4 text-amber-600" />
                <span>External Vendor Sourcing Required</span>
              </div>
              <div className="space-y-1 text-xs text-amber-900">
                {booking.shortageItems.map((s, i) => (
                  <p key={i}>
                    • <strong>{s.itemName}</strong>: {s.shortageQty} units sourced externally
                  </p>
                ))}
              </div>
            </div>
          )}

          {/* Notes Card */}
          {booking.notes && (
            <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200/80 shadow-sm p-4 sm:p-6 space-y-2">
              <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Special Notes</p>
              <p className="text-xs text-slate-700 leading-relaxed">{booking.notes}</p>
            </div>
          )}
        </div>

        {/* RIGHT COLUMN: FINANCIALS & STATUS FLOW (5 COLS) */}
        <div className="lg:col-span-5 space-y-4 sm:space-y-6">
          {/* UPI Advance Verification Card */}
          <UPIAdvanceVerificationCard booking={booking} onUpdate={loadData} />

          {/* UPI Balance Verification Card */}
          <UPIBalanceVerificationCard booking={booking} onUpdate={loadData} />

          {/* Financial Summary */}
          <FinancialPanel booking={booking} onUpdate={loadData} />

          {/* Status Workflow Card */}
          <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200/80 shadow-sm p-4 sm:p-6 space-y-4">
            <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100">
              <div className="w-8 h-8 rounded-xl bg-amber-500/10 text-amber-600 flex items-center justify-center">
                <Clock className="w-4 h-4" />
              </div>
              <div>
                <h3 className="font-bold text-slate-900 text-sm">Order Status Workflow</h3>
                <p className="text-[11px] text-slate-400">Update fulfillment and dispatch lifecycle</p>
              </div>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                  Select Status
                </label>
                <select
                  value={newStatus}
                  onChange={(e) => setNewStatus(e.target.value)}
                  className="w-full border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm font-bold text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-amber-500/30 cursor-pointer"
                >
                  {STATUS_OPTIONS.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>

              <button
                onClick={handleStatusUpdate}
                disabled={savingStatus || newStatus === booking.status}
                className="w-full py-3 bg-slate-900 hover:bg-slate-800 disabled:opacity-40 text-white rounded-xl text-xs font-bold shadow-sm transition-all flex items-center justify-center gap-1.5 active:scale-95"
              >
                {savingStatus ? (
                  <RefreshCw className="w-4 h-4 animate-spin" />
                ) : (
                  <CheckCircle2 className="w-4 h-4" />
                )}
                <span>Update Lifecycle Status</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
