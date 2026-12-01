import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ShieldCheck, FileText, Phone, MapPin } from 'lucide-react';
import { getShopInfo } from '../services/api';

const FALLBACK_SHOP = {
  name: 'Amman Vessels Rental Shop',
  phone: '+91 9443401815',
  address: '110 N-1, Manthoppu Street, Devakottai - 630302',
};

export default function Privacy() {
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
            <ShieldCheck className="w-4 h-4" />
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
            Privacy Policy
          </h1>
        </div>
        <p className="text-xs sm:text-sm text-slate-600">
          How {shop.name} collects and protects your reservation details.
        </p>
      </div>

      <div className="bg-white rounded-3xl border border-slate-200/90 shadow-sm p-5 sm:p-8 space-y-6 text-xs sm:text-sm text-slate-700 leading-relaxed">
        <section className="space-y-1.5">
          <h2 className="text-sm sm:text-base font-black text-slate-900">1. Information We Collect</h2>
          <p>
            When you place a vessel rental booking, we collect only the details needed to fulfill your order: your name, mobile number, event/delivery address, optional Google Maps link, event and return dates, vessel item quantities, special delivery notes, and (if paying via UPI) your submitted advance amount and UTR/transaction reference.
          </p>
        </section>

        <section className="space-y-1.5">
          <h2 className="text-sm sm:text-base font-black text-slate-900">2. How We Use Your Details</h2>
          <p>
            Your reservation details are used strictly to manage stock allocation, coordinate delivery or pickup, verify UPI advance payments, alert store staff about new orders, generate official PDF rental receipts, and allow you to look up booking status on the Track Booking page using your mobile number.
          </p>
        </section>

        <section className="space-y-1.5">
          <h2 className="text-sm sm:text-base font-black text-slate-900">3. Cookies &amp; Session Security</h2>
          <p>
            We do not use third-party advertising trackers. Administrative logins use an encrypted, <code className="font-mono text-xs bg-slate-100 px-1 py-0.5 rounded">HttpOnly</code> session cookie strictly for store authentication, and receipt download links use signed verification tokens to protect booking documents.
          </p>
        </section>

        <section className="space-y-1.5">
          <h2 className="text-sm sm:text-base font-black text-slate-900">4. Data Sharing &amp; Updates</h2>
          <p>
            We never sell, rent, or trade customer contact details to third parties. To update or correct your booking information, please call our store directly using the helpline below. &copy; {currentYear} {shop.name}. All rights reserved.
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
              to="/terms"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold transition-colors"
            >
              <FileText className="w-3.5 h-3.5 text-amber-600" />
              <span>Terms &amp; Conditions</span>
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
