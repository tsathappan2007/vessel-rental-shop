import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, FileText, ShieldCheck, Phone, MapPin } from 'lucide-react';
import { getShopInfo } from '../services/api';

const FALLBACK_SHOP = {
  name: 'Amman Vessels Rental Shop',
  phone: '+91 9443401815',
  address: '110 N-1, Manthoppu Street, Devakottai - 630302',
};

export default function Terms() {
  const [shop, setShop] = useState(FALLBACK_SHOP);

  useEffect(() => {
    getShopInfo()
      .then((res) => {
        if (res.data?.data) setShop(res.data.data);
      })
      .catch(() => {});
  }, []);

  const currentYear = new Date().getFullYear();

  return (
    <div className="max-w-4xl mx-auto px-3.5 sm:px-6 py-6 sm:py-10 space-y-6">
      <div className="p-5 sm:p-8 rounded-3xl bg-gradient-to-r from-amber-50 via-white to-orange-50 border border-amber-200/80 shadow-sm space-y-2">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-700 hover:text-amber-900 transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Home</span>
        </Link>
        <div className="flex items-center gap-2.5 pt-1">
          <div className="w-9 h-9 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
            <FileText className="w-4 h-4" />
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
            Terms &amp; Conditions
          </h1>
        </div>
        <p className="text-xs sm:text-sm text-slate-600">
          Rental guidelines and service terms for {shop.name}.
        </p>
      </div>

      <div className="bg-white rounded-3xl border border-slate-200/90 shadow-sm p-5 sm:p-8 space-y-6 text-xs sm:text-sm text-slate-700 leading-relaxed">
        <section className="space-y-1.5">
          <h2 className="text-sm sm:text-base font-black text-slate-900">1. Reservations &amp; Availability</h2>
          <p>
            Online vessel reservations submitted through this portal are subject to physical inventory verification and schedule confirmation by {shop.name}. Please ensure your event date, agreed return date, mobile number, and full delivery/event address are accurate.
          </p>
        </section>

        <section className="space-y-1.5">
          <h2 className="text-sm sm:text-base font-black text-slate-900">2. Rental Tariff &amp; Advance UPI Payments</h2>
          <p>
            Estimated rental totals are calculated per vessel unit based on current store rates. If you pay an advance via UPI and submit a UTR/transaction reference number, the store administrator verifies the transaction manually before crediting it to your official booking balance. Remaining rental balances are payable upon pickup or final return settlement.
          </p>
        </section>

        <section className="space-y-1.5">
          <h2 className="text-sm sm:text-base font-black text-slate-900">3. Delivery, Care &amp; Return Reconciliation</h2>
          <p>
            All cooking vessels, serving sets, stoves, and event equipment must be handled safely and returned on or before the agreed return date. Quantities are reconciled upon return; any missing, lost, or damaged vessels or accessories will be assessed and charged to the customer based on repair or replacement cost.
          </p>
        </section>

        <section className="space-y-1.5">
          <h2 className="text-sm sm:text-base font-black text-slate-900">4. Changes &amp; Cancellations</h2>
          <p>
            To modify item counts, change event dates, or cancel a reservation prior to dispatch, please contact our store directly by phone as early as possible.
          </p>
        </section>

        <section className="space-y-1.5">
          <h2 className="text-sm sm:text-base font-black text-slate-900">5. Ownership &amp; All Rights Reserved</h2>
          <p>
            All website content, branding, catalog structure, and service materials belong to {shop.name}. &copy; {currentYear} {shop.name}. All rights reserved.
          </p>
        </section>

        <div className="pt-4 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-slate-600">
          <div className="space-y-1">
            <p className="font-bold text-slate-900 flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-amber-600 shrink-0" />
              <span>{shop.address}</span>
            </p>
            <p className="font-semibold flex items-center gap-1.5">
              <Phone className="w-3.5 h-3.5 text-amber-600 shrink-0" />
              <span>{shop.phone}</span>
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              to="/privacy"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold transition-colors"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-amber-600" />
              <span>Privacy Policy</span>
            </Link>
            <Link
              to="/book"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-bold transition-colors"
            >
              <span>Book Vessels</span>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
