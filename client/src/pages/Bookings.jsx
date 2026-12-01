import React, { useEffect, useState, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { toast } from 'react-toastify';
import {
  CalendarCheck,
  PlusCircle,
  Search,
  Calendar,
  Eye,
  FileDown,
  Trash2,
  Clock,
  CheckCircle2,
  AlertCircle,
  User,
  Phone,
  IndianRupee,
  X,
  Filter,
  Sparkles,
  ArrowUpRight,
  PackageOpen,
  CheckCheck
} from 'lucide-react';
import { getBookings, deleteBooking, downloadPDF } from '../services/api';
import { useAuth } from '../context/AuthContext';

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

export default function Bookings() {
  const { t } = useTranslation();
  const { alerts, markAllRead, refreshAlerts } = useAuth();
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState('');
  const [filterDate, setFilterDate] = useState('');
  const [search, setSearch] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      const params = {};
      if (filterStatus) params.status = filterStatus;
      if (filterDate) params.date = filterDate;
      if (search) params.search = search;
      const res = await getBookings(params);
      setBookings(res.data.data || []);
    } catch {
      toast.error(t('error_occurred'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [filterStatus, filterDate, search]);

  const handleDelete = async (id) => {
    if (!window.confirm(t('delete_confirm'))) return;
    try {
      await deleteBooking(id);
      toast.success(t('success_deleted'));
      load();
    } catch {
      toast.error(t('error_occurred'));
    }
  };

  // Metrics calculation
  const metrics = useMemo(() => {
    const total = bookings.length;
    let booked = 0;
    let issued = 0;
    let partial = 0;
    let returned = 0;

    bookings.forEach((b) => {
      if (b.status === 'Booked') booked++;
      else if (b.status === 'Issued') issued++;
      else if (b.status === 'Partially Returned') partial++;
      else if (b.status === 'Returned') returned++;
    });

    return { total, booked, issued, partial, returned };
  }, [bookings]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      {/* ── HEADER BANNER ── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 sm:p-6 md:p-8 rounded-2xl sm:rounded-3xl bg-gradient-to-r from-amber-50 via-white to-orange-50 border border-amber-200/80 shadow-sm">
        <div className="space-y-1 sm:space-y-1.5">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-100 border border-amber-300 text-amber-800 text-[11px] sm:text-xs font-bold">
            <CalendarCheck className="w-3.5 h-3.5 text-amber-600" />
            <span>Rental Operations</span>
          </div>
          <h1 className="text-xl sm:text-2xl md:text-3xl font-black text-slate-900 tracking-tight">
            {t('bookings_title')} & Customer Orders
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 flex items-center gap-2">
            <Clock className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
            <span className="truncate">Track customer reservations, dispatch dates, returns & payment balances</span>
          </p>
        </div>

        {/* Action Button */}
        <div className="flex items-center gap-2 w-full sm:w-auto">
          {(alerts?.unseenCount || 0) > 0 && (
            <button
              type="button"
              onClick={async () => {
                await markAllRead();
                load();
              }}
              className="px-4 py-2.5 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 text-xs font-bold shadow-sm flex items-center justify-center gap-1.5 whitespace-nowrap"
            >
              <CheckCheck className="w-4 h-4 text-emerald-600" />
              <span>Mark All Read ({alerts.unseenCount})</span>
            </button>
          )}
          <Link
            to="/bookings/new"
            className="flex-1 sm:flex-none px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-white text-xs font-bold shadow-md shadow-amber-500/20 transition-all flex items-center justify-center gap-1.5 active:scale-95 whitespace-nowrap"
          >
            <PlusCircle className="w-4 h-4" />
            <span>{t('new_booking')}</span>
          </Link>
        </div>
      </div>

      {/* ── KPI METRICS SUMMARY ROW ── */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-4">
        <div className="bg-white p-3.5 sm:p-5 rounded-2xl border border-slate-200/80 shadow-sm flex items-center gap-3 sm:gap-3.5">
          <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center flex-shrink-0">
            <CalendarCheck className="w-4 h-4 sm:w-5 sm:h-5" />
          </div>
          <div className="min-w-0">
            <p className="text-[10px] sm:text-xs font-bold text-slate-400 uppercase tracking-wider truncate">Total Orders</p>
            <p className="text-lg sm:text-2xl font-black text-slate-900 mt-0.5">{metrics.total}</p>
          </div>
        </div>

        <div className="bg-white p-3.5 sm:p-5 rounded-2xl border border-slate-200/80 shadow-sm flex items-center gap-3 sm:gap-3.5">
          <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center flex-shrink-0">
            <Clock className="w-4 h-4 sm:w-5 sm:h-5" />
          </div>
          <div className="min-w-0">
            <p className="text-[10px] sm:text-xs font-bold text-slate-400 uppercase tracking-wider truncate">Booked</p>
            <p className="text-lg sm:text-2xl font-black text-slate-900 mt-0.5">{metrics.booked}</p>
          </div>
        </div>

        <div className="bg-white p-3.5 sm:p-5 rounded-2xl border border-slate-200/80 shadow-sm flex items-center gap-3 sm:gap-3.5">
          <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center flex-shrink-0">
            <AlertCircle className="w-4 h-4 sm:w-5 sm:h-5" />
          </div>
          <div className="min-w-0">
            <p className="text-[10px] sm:text-xs font-bold text-slate-400 uppercase tracking-wider truncate">Issued / Out</p>
            <p className="text-lg sm:text-2xl font-black text-slate-900 mt-0.5">{metrics.issued}</p>
          </div>
        </div>

        <div className="bg-white p-3.5 sm:p-5 rounded-2xl border border-slate-200/80 shadow-sm flex items-center gap-3 sm:gap-3.5">
          <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center flex-shrink-0">
            <CheckCircle2 className="w-4 h-4 sm:w-5 sm:h-5" />
          </div>
          <div className="min-w-0">
            <p className="text-[10px] sm:text-xs font-bold text-slate-400 uppercase tracking-wider truncate">Returned</p>
            <p className="text-lg sm:text-2xl font-black text-slate-900 mt-0.5">{metrics.returned}</p>
          </div>
        </div>
      </div>

      {/* ── TOOLBAR: SEARCH & FILTERS ── */}
      <div className="bg-white rounded-3xl border border-slate-200/80 shadow-sm p-4 sm:p-5 space-y-3">
        <div className="flex flex-col md:flex-row items-stretch md:items-center gap-3">
          {/* Search Input */}
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by customer name, phone number, or booking #..."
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

          {/* Status Dropdown */}
          <div className="relative min-w-[160px]">
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="w-full border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/30 focus:border-amber-500 bg-white text-slate-800 font-medium cursor-pointer"
            >
              <option value="">All Statuses</option>
              <option value="Booked">{t('status_booked')}</option>
              <option value="Issued">{t('status_issued')}</option>
              <option value="Partially Returned">{t('status_partial')}</option>
              <option value="Returned">{t('status_returned')}</option>
            </select>
          </div>

          {/* Date Picker */}
          <div className="relative min-w-[170px]">
            <Calendar className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
            <input
              type="date"
              value={filterDate}
              onChange={(e) => setFilterDate(e.target.value)}
              className="w-full border border-slate-200 rounded-xl pl-10 pr-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/30 focus:border-amber-500 text-slate-800 font-medium cursor-pointer"
            />
          </div>

          {/* Reset button */}
          {(filterStatus || filterDate || search) && (
            <button
              onClick={() => {
                setFilterStatus('');
                setFilterDate('');
                setSearch('');
              }}
              className="px-3.5 py-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600 text-xs font-bold transition-all whitespace-nowrap"
            >
              Clear Filters
            </button>
          )}
        </div>
      </div>

      {/* ── BOOKINGS CONTENT ── */}
      {loading ? (
        <div className="flex flex-col justify-center items-center py-28 space-y-4">
          <div className="relative">
            <div className="w-12 h-12 rounded-full border-4 border-amber-400/20 border-t-amber-500 animate-spin" />
            <CalendarCheck className="w-5 h-5 text-amber-500 absolute inset-0 m-auto animate-pulse" />
          </div>
          <p className="text-xs text-slate-500 font-semibold tracking-wider uppercase animate-pulse">
            Loading Bookings...
          </p>
        </div>
      ) : bookings.length === 0 ? (
        /* Modern Clean Empty State */
        <div className="bg-white rounded-3xl border border-slate-200/80 shadow-sm p-12 text-center max-w-xl mx-auto space-y-4">
          <div className="w-16 h-16 rounded-3xl bg-amber-500/10 text-amber-600 flex items-center justify-center mx-auto shadow-inner">
            <PackageOpen className="w-8 h-8" />
          </div>
          <div className="space-y-1">
            <h2 className="text-lg font-bold text-slate-900">No Bookings Found</h2>
            <p className="text-xs sm:text-sm text-slate-500">
              {filterStatus || filterDate || search
                ? 'No rental orders match your filter criteria. Try resetting the filters.'
                : 'There are currently no vessel bookings recorded. Create your first booking to start managing orders.'}
            </p>
          </div>
          <div className="pt-2">
            {filterStatus || filterDate || search ? (
              <button
                onClick={() => {
                  setFilterStatus('');
                  setFilterDate('');
                  setSearch('');
                }}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-all"
              >
                Reset All Filters
              </button>
            ) : (
              <Link
                to="/bookings/new"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-white text-xs font-bold shadow-md shadow-amber-500/20 transition-all"
              >
                <PlusCircle className="w-4 h-4" />
                <span>Create First Booking</span>
              </Link>
            )}
          </div>
        </div>
      ) : (
        <>
          {/* ── MOBILE CARDS VIEW ── */}
          <div className="md:hidden space-y-3">
            {bookings.map((b) => {
              const statusCfg = STATUS_CONFIG[b.status] || {
                label: b.status,
                badge: 'bg-slate-100 text-slate-700 border-slate-200',
                dot: 'bg-slate-500',
              };

              return (
                <div
                  key={b._id}
                  className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-4 space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-mono text-xs font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-md border border-amber-200">
                          {b.bookingNumber}
                        </span>
                        {b.isAdminSeen === false && (
                          <span className="px-1.5 py-0.5 rounded-full text-[9px] font-black uppercase bg-rose-600 text-white">
                            NEW
                          </span>
                        )}
                      </div>
                      <h3 className="font-bold text-slate-900 text-base mt-1.5">{b.customerName}</h3>
                      <p className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
                        <Phone className="w-3 h-3 text-slate-400" />
                        <span>{b.phone}</span>
                      </p>
                    </div>

                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold border ${statusCfg.badge}`}
                    >
                      <span className={`w-1.5 h-1.5 rounded-full ${statusCfg.dot}`} />
                      {statusCfg.label}
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-xs text-slate-500 pt-2 border-t border-slate-100">
                    <span className="flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5 text-slate-400" />
                      {new Date(b.eventDate).toLocaleDateString('en-IN', {
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                      })}
                    </span>
                    <div className="text-right">
                      <span className="font-black text-slate-900 text-sm block">
                        ₹{b.totalAmount?.toLocaleString('en-IN') || 0}
                      </span>
                      {b.advancePaymentStatus === 'Pending Verification' ? (
                        <span className="text-[10px] bg-amber-100 text-amber-900 font-bold px-1.5 py-0.5 rounded border border-amber-300">
                          UPI Adv: ₹{b.submittedAdvanceAmount} ⏳
                        </span>
                      ) : b.advanceAmount > 0 ? (
                        <span className="text-[10px] text-emerald-600 font-bold">
                          Adv: ₹{b.advanceAmount.toLocaleString('en-IN')}
                        </span>
                      ) : null}
                      {b.balancePaymentStatus === 'Pending Verification' ? (
                        <span className="block mt-0.5 text-[10px] bg-amber-100 text-amber-900 font-bold px-1.5 py-0.5 rounded border border-amber-300">
                          UPI Bal: ₹{b.submittedBalanceAmount} ⏳
                        </span>
                      ) : b.balancePaymentStatus === 'Pay in Store' ? (
                        <span className="block mt-0.5 text-[10px] bg-blue-50 text-blue-800 font-bold px-1.5 py-0.5 rounded border border-blue-200">
                          Pay in Store
                        </span>
                      ) : null}
                    </div>
                  </div>

                  <div className="flex gap-2 pt-1 border-t border-slate-50">
                    <Link
                      to={`/bookings/${b._id}`}
                      className="flex-1 flex items-center justify-center gap-1 bg-slate-100 hover:bg-slate-200 text-slate-700 py-2 rounded-xl text-xs font-bold transition-all"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>{t('view_details')}</span>
                    </Link>

                    <a
                      href={downloadPDF(b._id, b.receiptToken)}
                      target="_blank"
                      rel="noreferrer"
                      className="flex-1 flex items-center justify-center gap-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 py-2 rounded-xl text-xs font-bold transition-all"
                    >
                      <FileDown className="w-3.5 h-3.5" />
                      <span>PDF</span>
                    </a>

                    <button
                      onClick={() => handleDelete(b._id)}
                      className="p-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 text-xs transition-all"
                      title={t('delete')}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* ── DESKTOP TABLE VIEW ── */}
          <div className="hidden md:block bg-white rounded-3xl border border-slate-200/80 shadow-sm overflow-hidden">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="bg-slate-50/80 text-[11px] font-bold uppercase tracking-wider text-slate-500 border-b border-slate-200/80">
                  <th className="px-6 py-3.5">{t('booking_number')}</th>
                  <th className="px-5 py-3.5">{t('customer_name')} & Contact</th>
                  <th className="px-4 py-3.5">{t('event_date')}</th>
                  <th className="px-4 py-3.5 text-right">{t('total_amount')}</th>
                  <th className="px-5 py-3.5 text-center">{t('status')}</th>
                  <th className="px-6 py-3.5 text-right">{t('actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {bookings.map((b) => {
                  const statusCfg = STATUS_CONFIG[b.status] || {
                    label: b.status,
                    badge: 'bg-slate-100 text-slate-700 border-slate-200',
                    dot: 'bg-slate-500',
                  };

                  return (
                    <tr key={b._id} className="hover:bg-slate-50/70 transition-colors group">
                      {/* Booking Number */}
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono text-xs font-bold text-amber-700 bg-amber-50 px-2.5 py-1 rounded-md border border-amber-200">
                            {b.bookingNumber}
                          </span>
                          {b.isAdminSeen === false && (
                            <span className="px-1.5 py-0.5 rounded-full text-[9px] font-black uppercase bg-rose-600 text-white">
                              NEW
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Customer Name & Phone */}
                      <td className="px-5 py-4">
                        <div>
                          <p className="font-bold text-slate-900 group-hover:text-amber-600 transition-colors">
                            {b.customerName}
                          </p>
                          <p className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
                            <Phone className="w-3 h-3 text-slate-400" />
                            <span>{b.phone}</span>
                          </p>
                        </div>
                      </td>

                      {/* Event Date */}
                      <td className="px-4 py-4 text-xs">
                        <div className="flex items-center gap-1.5 text-slate-700 font-semibold">
                          <Calendar className="w-3.5 h-3.5 text-slate-400" />
                          <span>
                            {new Date(b.eventDate).toLocaleDateString('en-IN', {
                              day: 'numeric',
                              month: 'short',
                              year: 'numeric',
                            })}
                          </span>
                        </div>
                        {b.returnDate && (
                          <p className="text-[10px] text-slate-400 mt-0.5">
                            Return: {new Date(b.returnDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
                          </p>
                        )}
                      </td>

                      {/* Total Amount */}
                      <td className="px-4 py-4 text-right">
                        <p className="font-extrabold text-slate-900">
                          ₹{b.totalAmount?.toLocaleString('en-IN') || 0}
                        </p>
                        {b.advancePaymentStatus === 'Pending Verification' ? (
                          <span className="inline-block text-[10px] bg-amber-100 text-amber-900 font-bold px-1.5 py-0.5 rounded border border-amber-300 mt-0.5">
                            UPI Adv: ₹{b.submittedAdvanceAmount} ⏳
                          </span>
                        ) : b.advanceAmount > 0 ? (
                          <p className="text-[10px] text-emerald-600 font-bold mt-0.5">
                            Adv: ₹{b.advanceAmount.toLocaleString('en-IN')}
                          </p>
                        ) : null}
                        {b.balancePaymentStatus === 'Pending Verification' ? (
                          <span className="inline-block text-[10px] bg-amber-100 text-amber-900 font-bold px-1.5 py-0.5 rounded border border-amber-300 mt-0.5 ml-1">
                            UPI Bal: ₹{b.submittedBalanceAmount} ⏳
                          </span>
                        ) : b.balancePaymentStatus === 'Pay in Store' ? (
                          <span className="inline-block text-[10px] bg-blue-50 text-blue-800 font-bold px-1.5 py-0.5 rounded border border-blue-200 mt-0.5 ml-1">
                            Pay in Store
                          </span>
                        ) : null}
                      </td>

                      {/* Status */}
                      <td className="px-5 py-4 text-center">
                        <span
                          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border ${statusCfg.badge}`}
                        >
                          <span className={`w-1.5 h-1.5 rounded-full ${statusCfg.dot}`} />
                          {statusCfg.label}
                        </span>
                      </td>

                      {/* Actions */}
                      <td className="px-6 py-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <Link
                            to={`/bookings/${b._id}`}
                            className="p-2 rounded-xl text-slate-600 hover:text-amber-600 hover:bg-amber-50 border border-transparent hover:border-amber-200 transition-all flex items-center gap-1 text-xs font-semibold"
                            title={t('view_details')}
                          >
                            <Eye className="w-4 h-4" />
                            <span className="hidden lg:inline">{t('view_details')}</span>
                          </Link>

                          <a
                            href={downloadPDF(b._id, b.receiptToken)}
                            target="_blank"
                            rel="noreferrer"
                            className="p-2 rounded-xl text-emerald-700 hover:bg-emerald-50 border border-transparent hover:border-emerald-200 transition-all flex items-center gap-1 text-xs font-semibold"
                            title="Download PDF"
                          >
                            <FileDown className="w-4 h-4" />
                            <span className="hidden lg:inline">PDF</span>
                          </a>

                          <button
                            onClick={() => handleDelete(b._id)}
                            className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 border border-transparent hover:border-rose-200 transition-all"
                            title={t('delete')}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
