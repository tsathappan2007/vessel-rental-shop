import React, { useState, useEffect } from 'react';
import { BrowserRouter, Routes, Route, NavLink, Link, useLocation, Navigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import {
  LayoutDashboard,
  Package,
  CalendarCheck,
  PlusCircle,
  Home as HomeIcon,
  LogOut,
  Sparkles,
  Menu,
  X,
  ChefHat,
  Search,
  QrCode,
  Layers,
  MoreHorizontal
} from 'lucide-react';
import Home from './pages/Home';
import Dashboard from './pages/Dashboard';
import Inventory from './pages/Inventory';
import Bookings from './pages/Bookings';
import NewBooking from './pages/NewBooking';
import CustomerBooking from './pages/CustomerBooking';
import TrackBooking from './pages/TrackBooking';
import BookingDetail from './pages/BookingDetail';
import PrintReceipt from './pages/PrintReceipt';
import AdvanceSettings from './pages/AdvanceSettings';
import EventSets from './pages/EventSets';
import Login from './pages/Login';
import Terms from './pages/Terms';
import Privacy from './pages/Privacy';
import { AuthProvider, useAuth } from './context/AuthContext';

const NAV_LINKS = (t, isAdmin) => {
  if (isAdmin) {
    return [
      { to: '/', label: t('nav_dashboard'), icon: LayoutDashboard, end: true },
      { to: '/inventory', label: t('nav_inventory'), icon: Package, end: false },
      { to: '/bookings', label: t('nav_bookings'), icon: CalendarCheck, end: false },
      { to: '/event-sets', label: 'Event Sets', icon: Layers, end: false },
      { to: '/advance-settings', label: 'Advance UPI', icon: QrCode, end: false },
      { to: '/bookings/new', label: t('nav_new_booking'), icon: PlusCircle, end: false, highlight: true },
    ];
  }
  return [
    { to: '/', label: 'Home / முகப்பு', icon: HomeIcon, end: true },
    { to: '/book', label: 'Book Vessels / முன்பதிவு', icon: PlusCircle, end: false, highlight: true },
    { to: '/track', label: 'Track Booking / நிலை', icon: Search, end: false },
  ];
};

function Navbar({ open, setOpen }) {
  const { t } = useTranslation();
  const [scrolled, setScrolled] = useState(false);
  const location = useLocation();
  const { isAdmin, logout, alerts } = useAuth();
  const bookingBadge = isAdmin ? (alerts?.unseenCount || 0) + (alerts?.pendingUpiCount || 0) : 0;

  useEffect(() => {
    setOpen(false);
  }, [location.pathname, setOpen]);

  useEffect(() => {
    const fn = () => setScrolled(window.scrollY > 8);
    window.addEventListener('scroll', fn);
    return () => window.removeEventListener('scroll', fn);
  }, []);

  const links = NAV_LINKS(t, isAdmin);

  return (
    <>
      <header
        className={`sticky top-0 z-40 no-print transition-all duration-300 ${
          scrolled
            ? 'bg-white/90 backdrop-blur-xl border-b border-slate-200/80 shadow-md py-2.5'
            : 'bg-white border-b border-slate-200/60 py-3.5'
        }`}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex items-center justify-between">
          {/* Logo / Brand */}
          <NavLink to="/" className="flex items-center gap-2.5 sm:gap-3 group min-w-0">
            <div className="relative w-9 h-9 sm:w-10 sm:h-10 flex-shrink-0 flex items-center justify-center group-hover:scale-105 transition-transform duration-300">
              <img
                src="/logo.png"
                alt="Amman Vessels Logo"
                className="w-9 h-9 sm:w-10 sm:h-10 object-contain drop-shadow-sm"
              />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="font-black text-sm sm:text-base md:text-lg tracking-tight text-slate-900 group-hover:text-amber-600 transition-colors truncate max-w-[235px] sm:max-w-none">
                  {t('shop_name')}
                </span>
                <span className="hidden sm:inline-block px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-200">
                  {isAdmin ? 'ADMIN' : 'RENTALS'}
                </span>
              </div>
              <p className="text-[10px] text-slate-500 tracking-wider uppercase font-semibold hidden sm:block">
                Devakottai • Catering & Event Vessels
              </p>
            </div>
          </NavLink>

          {/* Desktop Navigation */}
          <div className={`hidden ${isAdmin ? 'lg:flex' : 'md:flex'} items-center gap-1.5`}>
            {links.map((l) => {
              const Icon = l.icon;
              return (
                <NavLink
                  key={l.to}
                  to={l.to}
                  end={l.end}
                  className={({ isActive }) =>
                    `relative px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all duration-200 flex items-center gap-2 whitespace-nowrap ${
                      l.highlight
                        ? isActive
                          ? 'bg-gradient-to-r from-amber-500 to-amber-600 text-white shadow-md shadow-amber-500/25 font-bold'
                          : 'bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-white shadow-md font-bold'
                        : isActive
                        ? 'bg-slate-100 text-slate-900 font-bold border border-slate-200/80 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100/80'
                    }`
                  }
                >
                  <Icon className="w-4 h-4" />
                  <span>{l.label}</span>
                  {l.to === '/bookings' && bookingBadge > 0 && (
                    <span className="ml-0.5 px-1.5 py-0.5 rounded-full text-[10px] font-black bg-rose-600 text-white leading-none shadow-sm animate-pulse">
                      {bookingBadge}
                    </span>
                  )}
                </NavLink>
              );
            })}

            {/* Admin Logout */}
            {isAdmin && (
              <button
                onClick={logout}
                className="ml-1 px-3 py-1.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 hover:bg-rose-100 hover:text-rose-800 text-xs font-semibold transition-all duration-200 flex items-center gap-1.5"
                title="Log out from Admin"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Logout</span>
              </button>
            )}
          </div>

          {/* Mobile Right Controls */}
          <div className={`flex ${isAdmin ? 'lg:hidden' : 'md:hidden'} items-center gap-2`}>
            <button
              onClick={() => setOpen((o) => !o)}
              className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 transition-all"
              aria-label="Toggle navigation menu"
            >
              {open ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile dropdown drawer */}
        {open && (
          <div className={`${isAdmin ? 'lg:hidden' : 'md:hidden'} border-t border-slate-200 px-4 pt-3 pb-4 space-y-1.5 bg-white shadow-xl max-h-[calc(100dvh-4.5rem)] overflow-y-auto`}>
            {links.map((l) => {
              const Icon = l.icon;
              return (
                <NavLink
                  key={l.to}
                  to={l.to}
                  end={l.end}
                  className={({ isActive }) =>
                    `flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold transition-all duration-200 ${
                      l.highlight
                        ? 'bg-gradient-to-r from-amber-500 to-amber-600 text-white font-bold shadow-md'
                        : isActive
                        ? 'bg-slate-100 text-slate-900 font-bold border border-slate-200'
                        : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                    }`
                  }
                >
                  <Icon className="w-5 h-5" />
                  <span>{l.label}</span>
                  {l.to === '/bookings' && bookingBadge > 0 && (
                    <span className="ml-auto px-2 py-0.5 rounded-full text-[10px] font-black bg-rose-600 text-white">
                      {bookingBadge}
                    </span>
                  )}
                </NavLink>
              );
            })}

            {isAdmin && (
              <button
                onClick={logout}
                className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold text-rose-700 bg-rose-50 border border-rose-200 mt-2"
              >
                <LogOut className="w-5 h-5" />
                <span>Logout from Admin</span>
              </button>
            )}
          </div>
        )}
      </header>
    </>
  );
}

function ScrollToTop() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (hash) {
      const target = document.getElementById(hash.slice(1));
      if (target) {
        target.scrollIntoView({ behavior: 'smooth' });
        return;
      }
    }
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
  }, [pathname, hash]);
  return null;
}

function BottomTabs({ menuOpen, setMenuOpen }) {
  const { t } = useTranslation();
  const location = useLocation();
  const { isAdmin, alerts } = useAuth();
  const links = NAV_LINKS(t, isAdmin);
  const bookingBadge = isAdmin ? (alerts?.unseenCount || 0) + (alerts?.pendingUpiCount || 0) : 0;

  if (location.pathname.includes('/print')) return null;

  // On mobile, show 4 primary tabs for admins + "More" trigger so tabs never squish on narrow screens
  const visibleLinks = isAdmin
    ? links.filter((l) => ['/', '/bookings', '/inventory', '/bookings/new'].includes(l.to))
    : links;
  const isMoreRoute =
    isAdmin &&
    ['/event-sets', '/advance-settings'].some((p) => location.pathname.startsWith(p));

  return (
    <nav className={`${isAdmin ? 'lg:hidden' : 'md:hidden'} fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-xl border-t border-slate-200 shadow-2xl no-print pb-[max(env(safe-area-inset-bottom),6px)]`}>
      <div className="flex">
        {visibleLinks.map((l) => {
          const Icon = l.icon;
          const isActive = l.end
            ? location.pathname === l.to
            : location.pathname.startsWith(l.to);
          return (
            <NavLink
              key={l.to}
              to={l.to}
              end={l.end}
              className={`flex-1 min-w-0 flex flex-col items-center justify-center py-2 sm:py-2.5 px-1 gap-1 transition-all relative ${
                isActive ? 'text-amber-600 font-bold' : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <div className="relative">
                <Icon className={`w-5 h-5 transition-transform ${isActive ? 'scale-110 stroke-[2.5]' : ''}`} />
                {l.to === '/bookings' && bookingBadge > 0 && (
                  <span className="absolute -top-1.5 -right-2.5 px-1.5 py-0.5 rounded-full text-[9px] font-black bg-rose-600 text-white leading-none">
                    {bookingBadge}
                  </span>
                )}
              </div>
              <span className="text-[10px] leading-tight text-center truncate max-w-full">{l.label}</span>
              {isActive && (
                <span className="absolute bottom-1 w-6 h-1 bg-amber-500 rounded-full shadow-[0_0_8px_rgba(245,158,11,0.5)]" />
              )}
            </NavLink>
          );
        })}

        {isAdmin && (
          <button
            type="button"
            onClick={() => setMenuOpen((o) => !o)}
            className={`flex-1 min-w-0 flex flex-col items-center justify-center py-2 sm:py-2.5 px-1 gap-1 transition-all relative ${
              menuOpen || isMoreRoute ? 'text-amber-600 font-bold' : 'text-slate-500 hover:text-slate-800'
            }`}
            aria-label="More admin navigation options"
          >
            <MoreHorizontal className={`w-5 h-5 ${menuOpen || isMoreRoute ? 'scale-110 stroke-[2.5]' : ''}`} />
            <span className="text-[10px] leading-tight text-center">More</span>
            {(menuOpen || isMoreRoute) && (
              <span className="absolute bottom-1 w-6 h-1 bg-amber-500 rounded-full shadow-[0_0_8px_rgba(245,158,11,0.5)]" />
            )}
          </button>
        )}
      </div>
    </nav>
  );
}

function AppRoutes() {
  const { isAdmin, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex justify-center items-center py-32">
        <div className="relative flex items-center justify-center">
          <div className="w-14 h-14 rounded-full border-4 border-amber-400/20 border-t-amber-500 animate-spin" />
          <img
            src="/logo.png"
            alt="Loading"
            className="w-7 h-7 object-contain absolute inset-0 m-auto animate-pulse"
          />
        </div>
      </div>
    );
  }

  return (
    <Routes>
      {/* Root: Shows Dashboard directly when logged in as admin; Shows Landing Page for public visitors */}
      <Route path="/" element={isAdmin ? <Dashboard /> : <Home />} />

      {/* Public customer booking & tracking routes */}
      <Route path="/book" element={<CustomerBooking />} />
      <Route path="/track" element={<TrackBooking />} />
      <Route path="/terms" element={<Terms />} />
      <Route path="/privacy" element={<Privacy />} />
      <Route path="/bookings/new" element={isAdmin ? <NewBooking /> : <CustomerBooking />} />

      {/* Admin Login: Accessible only if not logged in */}
      <Route path="/login" element={!isAdmin ? <Login /> : <Navigate to="/" replace />} />

      {/* Protected Admin routes */}
      <Route path="/inventory" element={isAdmin ? <Inventory /> : <Navigate to="/login" replace />} />
      <Route path="/bookings" element={isAdmin ? <Bookings /> : <Navigate to="/login" replace />} />
      <Route path="/event-sets" element={isAdmin ? <EventSets /> : <Navigate to="/login" replace />} />
      <Route path="/advance-settings" element={isAdmin ? <AdvanceSettings /> : <Navigate to="/login" replace />} />
      <Route path="/bookings/:id" element={isAdmin ? <BookingDetail /> : <Navigate to="/login" replace />} />
      <Route path="/bookings/:id/print" element={isAdmin ? <PrintReceipt /> : <Navigate to="/login" replace />} />

      {/* Fallback */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

function LegalFooter() {
  const location = useLocation();
  const { isAdmin } = useAuth();
  if (location.pathname === '/' && !isAdmin) return null;
  if (location.pathname.includes('/print')) return null;

  return (
    <footer className={`no-print border-t border-slate-200/80 bg-white/80 px-4 pt-5 text-center text-xs text-slate-500 ${isAdmin ? 'pb-24 lg:pb-6' : 'pb-24 md:pb-6'}`}>
      <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2.5">
        <p>&copy; {new Date().getFullYear()} Amman Vessels Rental Shop. All rights reserved.</p>
        <div className="flex items-center gap-4 font-semibold">
          <Link to="/terms" className="hover:text-amber-700 transition-colors">
            Terms &amp; Conditions
          </Link>
          <span className="text-slate-300">•</span>
          <Link to="/privacy" className="hover:text-amber-700 transition-colors">
            Privacy Policy
          </Link>
        </div>
      </div>
    </footer>
  );
}

function AppShell() {
  const [menuOpen, setMenuOpen] = useState(false);
  const { isAdmin } = useAuth();
  const location = useLocation();
  const isPublicHome = location.pathname === '/' && !isAdmin;
  const isPrintPage = location.pathname.includes('/print');

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 flex flex-col font-sans selection:bg-amber-400 selection:text-slate-950 overflow-x-hidden">
      <ScrollToTop />
      <Navbar open={menuOpen} setOpen={setMenuOpen} />
      <main className={`flex-1 w-full ${isPrintPage ? 'pb-6' : isPublicHome ? 'pb-20 md:pb-0' : 'pb-6'}`}>
        <AppRoutes />
      </main>
      <LegalFooter />
      <BottomTabs menuOpen={menuOpen} setMenuOpen={setMenuOpen} />
      <ToastContainer
        position="top-center"
        autoClose={2500}
        theme="light"
        toastClassName="text-sm rounded-2xl shadow-xl bg-white border border-slate-200 text-slate-800"
      />
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <AppShell />
      </BrowserRouter>
    </AuthProvider>
  );
}
