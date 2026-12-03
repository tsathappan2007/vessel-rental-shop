import React, { useState, useEffect, useLayoutEffect, useRef, useCallback } from 'react';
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

function Navbar({ open, setOpen, isPublicHome }) {
  const { t } = useTranslation();
  const [scrolled, setScrolled] = useState(false);
  const location = useLocation();
  const { isAdmin, logout, alerts } = useAuth();
  const bookingBadge = isAdmin ? (alerts?.unseenCount || 0) + (alerts?.pendingUpiCount || 0) : 0;

  const navContainerRef = useRef(null);
  const linkRefs = useRef([]);
  const [hoveredIndex, setHoveredIndex] = useState(null);
  const [activePill, setActivePill] = useState({ left: 0, width: 0, height: 0, top: 0, visible: false });
  const [hoverPill, setHoverPill] = useState({ left: 0, width: 0, height: 0, top: 0, visible: false });

  useEffect(() => {
    setOpen(false);
  }, [location.pathname, setOpen]);

  useEffect(() => {
    const fn = () => setScrolled(window.scrollY > 8);
    window.addEventListener('scroll', fn);
    return () => window.removeEventListener('scroll', fn);
  }, []);

  const links = NAV_LINKS(t, isAdmin);

  const activeIndex = links.findIndex((l) => {
    if (l.end) return location.pathname === l.to;
    if (!isAdmin && l.to === '/book' && location.pathname === '/bookings/new') return true;
    return location.pathname.startsWith(l.to);
  });

  const measureLink = useCallback((index) => {
    const container = navContainerRef.current;
    const el = linkRefs.current[index];
    if (!container || !el || index < 0) return null;
    return {
      left: el.offsetLeft,
      top: el.offsetTop,
      width: el.offsetWidth,
      height: el.offsetHeight,
      visible: true,
    };
  }, []);

  const syncActivePill = useCallback(() => {
    const rect = measureLink(activeIndex);
    if (rect) {
      setActivePill(rect);
    } else {
      setActivePill((prev) => ({ ...prev, visible: false }));
    }
  }, [activeIndex, measureLink]);

  useLayoutEffect(() => {
    const raf = requestAnimationFrame(syncActivePill);
    return () => cancelAnimationFrame(raf);
  }, [syncActivePill, links.length, bookingBadge, isAdmin, location.pathname]);

  useEffect(() => {
    const container = navContainerRef.current;
    if (!container) return undefined;
    const onResize = () => syncActivePill();
    window.addEventListener('resize', onResize);
    let observer;
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(onResize);
      observer.observe(container);
    }
    document.fonts?.ready?.then(onResize).catch(() => {});
    return () => {
      window.removeEventListener('resize', onResize);
      observer?.disconnect();
    };
  }, [syncActivePill]);

  useLayoutEffect(() => {
    if (hoveredIndex === null) {
      const activeRect = measureLink(activeIndex);
      if (activeRect) {
        setHoverPill({ ...activeRect, visible: false });
      } else {
        setHoverPill((prev) => ({ ...prev, visible: false }));
      }
      return;
    }
    const rect = measureLink(hoveredIndex);
    if (rect) {
      setHoverPill(rect);
    }
  }, [hoveredIndex, activeIndex, measureLink, links.length, bookingBadge]);

  return (
    <>
      <header
        className={`${
          isPublicHome ? 'fixed top-0 left-0 right-0' : 'sticky top-0'
        } z-40 no-print px-3 sm:px-6 pt-2.5 sm:pt-3 pb-1 pointer-events-none transition-all duration-300`}
      >
        <div
          className={`pointer-events-auto max-w-7xl mx-auto px-3.5 sm:px-5 rounded-2xl sm:rounded-full transition-all duration-300 backdrop-blur-2xl backdrop-saturate-150 border ${
            scrolled
              ? 'bg-white/80 border-white/75 shadow-[0_12px_36px_rgba(15,23,42,0.14)] py-2'
              : 'bg-white/65 border-white/60 shadow-[0_8px_32px_rgba(15,23,42,0.10)] py-2.5 sm:py-3'
          }`}
        >
          <div className="flex items-center justify-between gap-3">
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
                  <span className="hidden sm:inline-block px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-100/90 text-amber-800 border border-amber-200/80">
                    {isAdmin ? 'ADMIN' : 'RENTALS'}
                  </span>
                </div>
                <p className="text-[10px] text-slate-600 tracking-wider uppercase font-semibold hidden sm:block">
                  Devakottai • Catering &amp; Event Vessels
                </p>
              </div>
            </NavLink>

            {/* Desktop Glassmorphic Navigation Track */}
            <div className={`hidden ${isAdmin ? 'lg:flex' : 'md:flex'} items-center gap-2`}>
              <div
                ref={navContainerRef}
                onMouseLeave={() => setHoveredIndex(null)}
                className="relative flex items-center gap-1 p-1 rounded-full bg-white/55 backdrop-blur-xl border border-white/80 shadow-[inset_0_1px_1px_rgba(255,255,255,0.9),0_4px_18px_rgba(15,23,42,0.06)]"
              >
                {/* Hover Encircled Pill */}
                <span
                  aria-hidden="true"
                  style={{
                    left: `${hoverPill.left}px`,
                    top: `${hoverPill.top}px`,
                    width: `${hoverPill.width}px`,
                    height: `${hoverPill.height}px`,
                  }}
                  className={`pointer-events-none absolute z-0 rounded-full transition-all duration-300 ease-out ${
                    hoverPill.visible ? 'opacity-100 scale-100' : 'opacity-0 scale-95'
                  } ${
                    hoveredIndex === activeIndex
                      ? 'ring-2 ring-amber-400/80 bg-amber-400/15 shadow-[0_0_20px_rgba(245,158,11,0.35)]'
                      : 'bg-amber-500/10 border border-amber-500/50 shadow-[0_0_16px_rgba(245,158,11,0.18)] backdrop-blur-md'
                  }`}
                />

                {/* Active Encircled Pill (stays behind clicked/active route) */}
                <span
                  aria-hidden="true"
                  style={{
                    left: `${activePill.left}px`,
                    top: `${activePill.top}px`,
                    width: `${activePill.width}px`,
                    height: `${activePill.height}px`,
                  }}
                  className={`pointer-events-none absolute z-0 rounded-full bg-gradient-to-r from-amber-500 to-amber-600 shadow-md shadow-amber-500/30 ring-1 ring-amber-300/60 transition-all duration-300 ease-out ${
                    activePill.visible ? 'opacity-100 scale-100' : 'opacity-0 scale-95'
                  }`}
                />

                {links.map((l, idx) => {
                  const Icon = l.icon;
                  const isActive = idx === activeIndex;
                  const isHovered = idx === hoveredIndex;
                  return (
                    <NavLink
                      key={l.to}
                      ref={(el) => {
                        linkRefs.current[idx] = el;
                      }}
                      to={l.to}
                      end={l.end}
                      onMouseEnter={() => setHoveredIndex(idx)}
                      onFocus={() => setHoveredIndex(idx)}
                      onBlur={() => setHoveredIndex(null)}
                      className={`relative z-10 px-3.5 py-2 rounded-full text-xs sm:text-sm transition-colors duration-200 flex items-center gap-2 whitespace-nowrap ${
                        isActive
                          ? 'text-white font-bold'
                          : isHovered
                          ? 'text-amber-900 font-semibold'
                          : l.highlight
                          ? 'text-amber-700 font-bold'
                          : 'text-slate-700 hover:text-slate-900 font-semibold'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                      <span>{l.label}</span>
                      {l.to === '/bookings' && bookingBadge > 0 && (
                        <span
                          className={`ml-0.5 px-1.5 py-0.5 rounded-full text-[10px] font-black leading-none shadow-sm ${
                            isActive ? 'bg-white text-rose-600' : 'bg-rose-600 text-white animate-pulse'
                          }`}
                        >
                          {bookingBadge}
                        </span>
                      )}
                    </NavLink>
                  );
                })}
              </div>

              {/* Admin Logout */}
              {isAdmin && (
                <button
                  onClick={logout}
                  className="px-3.5 py-2 rounded-full bg-rose-50/85 backdrop-blur-md border border-rose-200/80 text-rose-700 hover:bg-rose-100 hover:text-rose-800 text-xs font-semibold transition-all duration-200 flex items-center gap-1.5 shadow-sm"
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
                className="p-2 rounded-full bg-white/70 hover:bg-white text-slate-700 border border-white/80 shadow-sm backdrop-blur-md transition-all"
                aria-label="Toggle navigation menu"
              >
                {open ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </button>
            </div>
          </div>

          {/* Mobile dropdown drawer */}
          {open && (
            <div
              className={`${
                isAdmin ? 'lg:hidden' : 'md:hidden'
              } mt-2.5 border-t border-slate-200/60 pt-3 pb-2 space-y-1.5 max-h-[calc(100dvh-5.5rem)] overflow-y-auto`}
            >
              {links.map((l) => {
                const Icon = l.icon;
                return (
                  <NavLink
                    key={l.to}
                    to={l.to}
                    end={l.end}
                    className={({ isActive }) =>
                      `flex items-center gap-3 px-4 py-3 rounded-full text-sm font-semibold transition-all duration-200 ${
                        isActive
                          ? 'bg-gradient-to-r from-amber-500 to-amber-600 text-white font-bold shadow-md shadow-amber-500/25'
                          : 'text-slate-700 hover:bg-amber-500/10 hover:text-amber-900 border border-transparent hover:border-amber-400/40'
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
                  className="w-full flex items-center gap-3 px-4 py-3 rounded-full text-sm font-semibold text-rose-700 bg-rose-50/90 border border-rose-200 mt-2"
                >
                  <LogOut className="w-5 h-5" />
                  <span>Logout from Admin</span>
                </button>
              )}
            </div>
          )}
        </div>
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
    <nav className={`${isAdmin ? 'lg:hidden' : 'md:hidden'} fixed bottom-0 left-0 right-0 z-40 bg-white/75 backdrop-blur-2xl backdrop-saturate-150 border-t border-white/60 shadow-[0_-8px_30px_rgba(15,23,42,0.08)] no-print pb-[max(env(safe-area-inset-bottom),6px)]`}>
      <div className="flex px-1.5 pt-1">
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
              className={`flex-1 min-w-0 flex flex-col items-center justify-center py-1.5 sm:py-2 px-1 gap-0.5 transition-all relative rounded-full ${
                isActive ? 'text-amber-700 font-bold' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <div
                className={`relative px-3 py-1 rounded-full transition-all duration-300 ${
                  isActive
                    ? 'bg-gradient-to-r from-amber-500 to-amber-600 text-white shadow-md shadow-amber-500/25'
                    : 'hover:bg-amber-500/10'
                }`}
              >
                <Icon className={`w-4 h-4 sm:w-5 sm:h-5 transition-transform ${isActive ? 'scale-105 stroke-[2.25]' : ''}`} />
                {l.to === '/bookings' && bookingBadge > 0 && (
                  <span className="absolute -top-1 -right-1.5 px-1.5 py-0.5 rounded-full text-[9px] font-black bg-rose-600 text-white leading-none">
                    {bookingBadge}
                  </span>
                )}
              </div>
              <span className="text-[10px] leading-tight text-center truncate max-w-full">{l.label}</span>
            </NavLink>
          );
        })}

        {isAdmin && (
          <button
            type="button"
            onClick={() => setMenuOpen((o) => !o)}
            className={`flex-1 min-w-0 flex flex-col items-center justify-center py-1.5 sm:py-2 px-1 gap-0.5 transition-all relative rounded-full ${
              menuOpen || isMoreRoute ? 'text-amber-700 font-bold' : 'text-slate-600 hover:text-slate-900'
            }`}
            aria-label="More admin navigation options"
          >
            <div
              className={`px-3 py-1 rounded-full transition-all duration-300 ${
                menuOpen || isMoreRoute
                  ? 'bg-gradient-to-r from-amber-500 to-amber-600 text-white shadow-md shadow-amber-500/25'
                  : 'hover:bg-amber-500/10'
              }`}
            >
              <MoreHorizontal className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
            <span className="text-[10px] leading-tight text-center">More</span>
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
      <Navbar open={menuOpen} setOpen={setMenuOpen} isPublicHome={isPublicHome} />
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
