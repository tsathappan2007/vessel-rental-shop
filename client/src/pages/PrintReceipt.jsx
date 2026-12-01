import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { Printer, ArrowLeft, CheckCircle2 } from 'lucide-react';
import { getBookingById, getShopInfo } from '../services/api';
import { calculateRentalDays } from '../utils/rentalDuration';

export default function PrintReceipt() {
  const { id } = useParams();
  const [booking, setBooking] = useState(null);
  const [shop, setShop] = useState({ name: '', phone: '', address: '' });

  useEffect(() => {
    let active = true;
    let timer = null;

    Promise.all([getBookingById(id), getShopInfo()]).then(([bRes, sRes]) => {
      if (!active) return;
      setBooking(bRes.data.data);
      setShop(sRes.data.data);
      timer = setTimeout(() => {
        if (active) window.print();
      }, 800);
    });

    return () => {
      active = false;
      if (timer) clearTimeout(timer);
    };
  }, [id]);

  if (!booking) {
    return (
      <div className="flex justify-center items-center py-32 text-xs font-semibold text-slate-500 uppercase tracking-wider animate-pulse">
        Preparing Printable Invoice...
      </div>
    );
  }

  const rentalDays = Math.max(1, Number(booking.rentalDays || calculateRentalDays(booking.eventDate, booking.returnDate)));
  const dailyTotal = (booking.items || []).reduce((sum, it) => {
    const rate = it.itemId?.pricePerUnit || it.pricePerUnit || 0;
    return sum + rate * (it.quantity || 0);
  }, 0);
  const total = Number(booking.totalAmount || 0);
  const advance = Number(booking.advanceAmount || 0);
  const received = Number(booking.receivedAmount || 0);
  const balance = total - advance - received;

  return (
    <div className="print-wrapper max-w-3xl mx-auto p-4 sm:p-8 font-sans text-sm">
      <style>{`
        @page {
          size: A4 portrait;
          margin: 10mm 12mm;
        }
        @media print {
          html, body {
            margin: 0 !important;
            padding: 0 !important;
            background: #ffffff !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          .no-print {
            display: none !important;
          }
          .print-wrapper {
            padding: 0 !important;
            margin: 0 !important;
            max-width: 100% !important;
          }
          .print-card {
            box-shadow: none !important;
            border: 1px solid #cbd5e1 !important;
            border-radius: 12px !important;
            padding: 0 !important;
            margin: 0 !important;
          }
          .avoid-break {
            page-break-inside: avoid !important;
            break-inside: avoid !important;
          }
          tr {
            page-break-inside: avoid !important;
            break-inside: avoid !important;
          }
        }
      `}</style>

      {/* Screen Controls */}
      <div className="no-print flex items-center justify-between gap-3 mb-6">
        <Link
          to={`/bookings/${id}`}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 text-xs font-bold transition-all shadow-sm"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Booking</span>
        </Link>

        <button
          onClick={() => window.print()}
          className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-white text-xs font-bold shadow-md shadow-amber-500/20 transition-all active:scale-95"
        >
          <Printer className="w-4 h-4" />
          <span>Print Receipt</span>
        </button>
      </div>

      {/* ── PRINT INVOICE CARD ── */}
      <div className="print-card bg-white rounded-3xl shadow-xl border border-slate-200/90 overflow-hidden">
        {/* Header Banner */}
        <div className="avoid-break bg-gradient-to-r from-slate-950 via-slate-900 to-slate-950 text-white p-4 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 border-b border-amber-500/30">
          <div className="flex items-center gap-3 sm:gap-4">
            <img
              src="/logo.png"
              alt="Shop Logo"
              className="w-12 h-12 sm:w-16 sm:h-16 object-contain rounded-2xl drop-shadow-md bg-white/5 p-1 border border-white/10 shrink-0"
            />
            <div className="min-w-0">
              <h1 className="text-lg sm:text-2xl font-black tracking-tight text-white">
                {shop.name}
              </h1>
              {shop.address && (
                <p className="text-xs text-slate-300 mt-0.5 break-words">📍 {shop.address}</p>
              )}
              {shop.phone && (
                <p className="text-xs text-amber-400 font-semibold mt-0.5">📞 {shop.phone}</p>
              )}
            </div>
          </div>

          <div className="sm:text-right">
            <span className="inline-block px-3 py-1 rounded-full text-xs font-bold bg-amber-400/20 text-amber-300 border border-amber-400/30 uppercase tracking-wider">
              Rental Slip
            </span>
          </div>
        </div>

        <div className="p-4 sm:p-6 space-y-4">
          {/* Order Metadata Row */}
          <div className="avoid-break flex flex-wrap justify-between items-center gap-3 pb-3 border-b border-slate-200">
            <div>
              <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Document</p>
              <h2 className="text-lg font-black text-slate-900">TAX & RENTAL INVOICE</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Issue Date: {new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
              </p>
            </div>

            <div className="text-right">
              <span className="font-mono text-sm font-bold text-amber-800 bg-amber-50 border border-amber-200 px-3 py-1 rounded-lg">
                {booking.bookingNumber}
              </span>
              <p className="text-xs font-bold text-slate-600 mt-1">
                Status: <span className="text-slate-900">{booking.status}</span>
              </p>
            </div>
          </div>

          {/* Customer & Event Schedule */}
          <div className="avoid-break grid grid-cols-2 sm:grid-cols-4 gap-4 p-3.5 rounded-2xl bg-slate-50/80 border border-slate-200 text-xs">
            <div>
              <p className="text-slate-400 font-semibold mb-0.5">Billed To</p>
              <p className="font-bold text-slate-900 text-sm">{booking.customerName}</p>
            </div>
            <div>
              <p className="text-slate-400 font-semibold mb-0.5">Contact Number</p>
              <p className="font-bold text-slate-900 text-sm">{booking.phone}</p>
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
                  : '—'}
                {rentalDays > 1 && (
                  <span className="ml-1.5 text-[11px] font-bold text-amber-700">
                    ({rentalDays} Days)
                  </span>
                )}
              </p>
            </div>

            {booking.address && (
              <div className="col-span-2 sm:col-span-4 pt-2 border-t border-slate-200">
                <p className="text-slate-400 font-semibold mb-0.5">Address</p>
                <p className="font-bold text-slate-900 break-words">{booking.address}</p>
              </div>
            )}
          </div>

          {/* Items Table */}
          <div className="overflow-x-auto rounded-2xl border border-slate-200">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-slate-100/80 text-[11px] font-bold uppercase tracking-wider text-slate-600 border-b border-slate-200">
                  <th className="px-4 py-2.5">#</th>
                  <th className="px-4 py-2.5">Vessel / Utensil Description</th>
                  <th className="px-3 py-2.5 text-center">Qty Booked</th>
                  <th className="px-3 py-2.5 text-center">Qty Returned</th>
                  <th className="px-4 py-2.5 text-right">Rate / Unit</th>
                  <th className="px-4 py-2.5 text-right">Subtotal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {booking.items.map((item, i) => {
                  const rate = item.itemId?.pricePerUnit || item.pricePerUnit || 0;
                  const itemSub = rate * item.quantity;

                  return (
                    <tr key={i} className="hover:bg-slate-50/50">
                      <td className="px-4 py-2.5 text-slate-400 font-mono">{i + 1}</td>
                      <td className="px-4 py-2.5 font-bold text-slate-900">{item.itemName}</td>
                      <td className="px-3 py-2.5 text-center font-bold text-slate-700">
                        {item.quantity}
                      </td>
                      <td className="px-3 py-2.5 text-center font-semibold text-slate-600">
                        {item.returnedQuantity || 0}
                      </td>
                      <td className="px-4 py-2.5 text-right font-medium text-slate-600">
                        {rate > 0 ? `₹${rate}` : '—'}
                      </td>
                      <td className="px-4 py-2.5 text-right font-bold text-slate-900">
                        {itemSub > 0 ? `₹${itemSub.toLocaleString('en-IN')}` : '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Financial Summary Calculation & Rental Terms */}
          <div className="avoid-break flex justify-between items-end gap-6 pt-3 border-t border-slate-200">
            <div className="space-y-1.5 text-xs text-slate-500 max-w-sm">
              <p className="font-bold text-slate-700 uppercase tracking-wider">Rental Terms</p>
              <p className="leading-relaxed">
                All vessels must be thoroughly cleaned and returned on or before the agreed return date.
                Any missing, damaged, or unreturned utensils will be assessed and billed against the security deposit.
              </p>
              {booking.notes && (
                <p className="p-2 rounded-lg bg-slate-50 border border-slate-200 text-slate-600">
                  <strong>Notes:</strong> {booking.notes}
                </p>
              )}
            </div>

            <div className="w-72 space-y-2 text-xs bg-slate-50 p-3.5 rounded-2xl border border-slate-200 shrink-0">
              {rentalDays > 1 && dailyTotal > 0 && (
                <div className="flex justify-between text-slate-500">
                  <span className="font-medium">Per-Day × {rentalDays} Days:</span>
                  <span className="font-semibold text-slate-700">
                    ₹{dailyTotal.toLocaleString('en-IN')} × {rentalDays}
                  </span>
                </div>
              )}
              <div className="flex justify-between text-slate-600">
                <span className="font-medium">Total Rental Tariff:</span>
                <span className="font-bold text-slate-900">₹{total.toLocaleString('en-IN')}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span className="font-medium">Advance Deposit Paid:</span>
                <span className="font-bold text-emerald-700">₹{advance.toLocaleString('en-IN')}</span>
              </div>
              {received > 0 && (
                <div className="flex justify-between text-slate-600">
                  <span className="font-medium">Post-Return Collection:</span>
                  <span className="font-bold text-blue-700">₹{received.toLocaleString('en-IN')}</span>
                </div>
              )}
              <div className="flex justify-between pt-2 border-t border-slate-300 text-sm font-black">
                <span className="text-slate-900">Balance Due:</span>
                <span className={balance > 0 ? 'text-rose-600' : 'text-emerald-700'}>
                  ₹{Math.max(0, balance).toLocaleString('en-IN')}
                  {balance <= 0 && <span className="text-xs ml-1 font-semibold"> (Settled)</span>}
                </span>
              </div>
            </div>
          </div>

          {/* Signatures */}
          <div className="avoid-break grid grid-cols-2 gap-8 pt-6 pb-2 text-xs text-slate-500 border-t border-slate-200">
            <div>
              <div className="border-b border-dashed border-slate-400 w-44 mb-2" />
              <p className="font-bold text-slate-700">Customer Signature</p>
            </div>
            <div className="text-right">
              <div className="border-b border-dashed border-slate-400 w-44 ml-auto mb-2" />
              <p className="font-bold text-slate-700">Authorized Signatory / Seal</p>
            </div>
          </div>

          {/* Footer note */}
          <div className="avoid-break text-center text-[11px] text-slate-400 pt-2 border-t border-slate-100">
            Thank you for choosing {shop.name}! For bookings & inquiries: {shop.phone}
          </div>
        </div>
      </div>
    </div>
  );
}
