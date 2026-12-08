import React, { useEffect, useState, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Sparkles,
  ChevronRight,
  ChevronLeft,
  Calendar,
  Phone,
  MapPin,
  Clock,
  ShieldCheck,
  CheckCircle2,
  UtensilsCrossed,
  Flame,
  Award,
  Users,
  Lock,
  ArrowRight,
  Search,
  Soup,
  Coffee,
  Check,
  ChefHat,
  IndianRupee,
  ExternalLink
} from 'lucide-react';
import { getInventory, getShopInfo, getPublicEventSets } from '../services/api';
import { SHOP_GMAPS_EMBED_URL, SHOP_GMAPS_LINK } from '../utils/shopLocation';

// Local high-res imagery for the sliding hero carousel & celebrations
const HERO_SLIDES = [
  {
    image: '/banners/banner-feast.jpg',
    title: 'Grand Feast Cooking Vessels',
    tamilTitle: 'பாரம்பரிய சமையல் மற்றும் விருந்து பாத்திரங்கள்',
    subtitle: 'Heavy-duty aluminium, brass & stainless steel vessels engineered for massive wedding feasts & family celebrations.',
    badge: 'WEDDINGS & RECEPTIONS',
  },
  {
    image: '/banners/banner-festival.jpg',
    title: 'Festivals & Annadhanam Essentials',
    tamilTitle: 'கோவில் திருவிழா & அன்னதான பாத்திரங்கள்',
    subtitle: 'Extra-large capacity cooking vessels, serving sets, and event equipment tailored for non-stop community feeding.',
    badge: 'TEMPLE FESTIVALS & ANNADHANAM',
  },
  {
    image: '/banners/banner-serving.jpg',
    title: 'Pristine Polished Serving Sets',
    tamilTitle: 'பளபளக்கும் பரிமாறும் பாத்திரங்கள் & கரண்டிகள்',
    subtitle: 'Thoroughly sanitized and mirror-polished serving vessels, buckets, ladles, and dining collections.',
    badge: 'HYGIENICALLY SANITIZED',
  },
  {
    image: '/banners/banner-equipment.jpg',
    title: 'Stoves, Appliances & Event Gear',
    tamilTitle: 'அடுப்புகள், மின்சாதனங்கள் & நிகழ்வு உபகரணங்கள்',
    subtitle: 'Commercial cooking stoves, kitchen appliances, seating, and utility essentials ready for your celebration.',
    badge: 'COMPLETE EVENT INFRASTRUCTURE',
  }
];

const DEFAULT_TICKER_ITEMS = [
  '✨ Devakottai Event Vessel Rentals',
  '🥘 Sanitized Food-Grade Inventory',
  '📱 Easy Online Reservation',
  '🧾 Instant Mobile Tracking & PDF Receipts',
];

function getItemGroupKey(name = '') {
  const trimmed = name.trim();
  if (trimmed.startsWith('சி.')) return 'Steel';
  if (trimmed.startsWith('அ.') || trimmed.startsWith('அ ')) return 'Aluminium';
  if (trimmed.startsWith('பி.')) return 'Brass';
  return 'Equipment';
}

const OCCASIONS = [
  {
    title: 'Weddings & Receptions',
    tamil: 'திருமண விழா & வரவேற்பு',
    image: '/banners/banner-feast.jpg',
    desc: 'Grand multi-course feast vessel setups for 200 to 5,000+ guests. Complete cooking, serving, and dining infrastructure.',
    highlight: 'Full Feast Package',
  },
  {
    title: 'Temple Festivals & Annadhanam',
    tamil: 'கோவில் திருவிழா & அன்னதானம்',
    image: '/banners/banner-festival.jpg',
    desc: 'Heavy-duty cooking vessels, large-scale serving containers, and sturdy event equipment for mass community feeding.',
    highlight: 'Mega Scale Capacity',
  },
  {
    title: 'Birthdays & Private Parties',
    tamil: 'பிறந்தநாள் & சுபநிகழ்ச்சிகள்',
    image: '/banners/banner-serving.jpg',
    desc: 'Convenient medium-capacity cooking pots, serving utensils, and event essentials tailored for family gatherings.',
    highlight: 'Intimate & Modern',
  },
  {
    title: 'Housewarming & Poojas',
    tamil: 'கிரகப்பிரவேசம் & பூஜைகள்',
    image: '/banners/banner-equipment.jpg',
    desc: 'Traditional sanitized cooking and serving utensils selected for sacred rituals and home celebrations.',
    highlight: 'Traditional Sacred Sets',
  },
];

export default function Home() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [currentSlide, setCurrentSlide] = useState(0);
  const [trackPhone, setTrackPhone] = useState('');
  const [inventory, setInventory] = useState([]);
  const [eventSets, setEventSets] = useState([]);
  const [eventSetsLoaded, setEventSetsLoaded] = useState(false);
  const [shop, setShop] = useState({
    name: 'Amman Vessels Rental Shop',
    phone: '+91 9443401815',
    address: '110 N-1, Manthoppu Street, Devakottai - 630302',
    gmapsLink: SHOP_GMAPS_LINK,
    gmapsEmbedUrl: SHOP_GMAPS_EMBED_URL,
  });
  const [search, setSearch] = useState('');
  const [activeCategory, setActiveCategory] = useState('All');
  const [activeWorkStep, setActiveWorkStep] = useState(0);
  const [workflowVisible, setWorkflowVisible] = useState(false);
  const timerRef = useRef(null);
  const touchStartX = useRef(null);
  const workflowRef = useRef(null);

  const handleQuickTrack = (e) => {
    e.preventDefault();
    const clean = trackPhone.replace(/[^0-9]/g, '');
    if (clean) {
      navigate(`/track?phone=${clean}`);
    }
  };

  // Auto-advance hero slides
  useEffect(() => {
    timerRef.current = setInterval(() => {
      setCurrentSlide((prev) => (prev + 1) % HERO_SLIDES.length);
    }, 4500);

    return () => clearInterval(timerRef.current);
  }, []);

  // Animate and spotlight 4-step workflow progression
  useEffect(() => {
    const stepTimer = setInterval(() => {
      setActiveWorkStep((prev) => (prev + 1) % 4);
    }, 2400);

    const el = workflowRef.current;
    let observer = null;
    if (el && typeof IntersectionObserver !== 'undefined') {
      observer = new IntersectionObserver(
        ([entry]) => {
          if (entry.isIntersecting) {
            setWorkflowVisible(true);
            observer.disconnect();
          }
        },
        { threshold: 0.12 }
      );
      observer.observe(el);
    } else {
      setWorkflowVisible(true);
    }

    return () => {
      clearInterval(stepTimer);
      if (observer) observer.disconnect();
    };
  }, []);

  const nextSlide = () => {
    setCurrentSlide((prev) => (prev + 1) % HERO_SLIDES.length);
  };

  const prevSlide = () => {
    setCurrentSlide((prev) => (prev - 1 + HERO_SLIDES.length) % HERO_SLIDES.length);
  };

  const handleHeroTouchStart = (e) => {
    touchStartX.current = e.touches?.[0]?.clientX ?? null;
  };

  const handleHeroTouchEnd = (e) => {
    if (touchStartX.current === null) return;
    const endX = e.changedTouches?.[0]?.clientX;
    if (typeof endX !== 'number') return;
    const diff = touchStartX.current - endX;
    if (Math.abs(diff) >= 45) {
      if (diff > 0) nextSlide();
      else prevSlide();
    }
    touchStartX.current = null;
  };

  // Load inventory & shop details
  useEffect(() => {
    getInventory()
      .then((res) => {
        if (res.data?.data) setInventory(res.data.data);
      })
      .catch(() => {});

    getShopInfo()
      .then((res) => {
        if (res.data?.data) setShop(res.data.data);
      })
      .catch(() => {});

    getPublicEventSets()
      .then((res) => {
        setEventSets(Array.isArray(res.data?.data) ? res.data.data : []);
        setEventSetsLoaded(true);
      })
      .catch(() => {
        setEventSets(OCCASIONS);
        setEventSetsLoaded(true);
      });
  }, []);

  const filteredItems = inventory.filter((item) => {
    const matchesSearch = item.name.toLowerCase().includes(search.toLowerCase());
    const matchesCategory =
      activeCategory === 'All' || getItemGroupKey(item.name) === activeCategory;
    return matchesSearch && matchesCategory;
  });

  // Group real inventory items by category so no unstocked items are ever advertised
  const groupedInventory = {
    Aluminium: inventory.filter((i) => getItemGroupKey(i.name) === 'Aluminium'),
    Steel: inventory.filter((i) => getItemGroupKey(i.name) === 'Steel'),
    Brass: inventory.filter((i) => getItemGroupKey(i.name) === 'Brass'),
    Equipment: inventory.filter((i) => getItemGroupKey(i.name) === 'Equipment'),
  };

  const tickerItems =
    inventory.length > 0
      ? inventory.slice(0, 18).map((item) => `🍲 ${item.name}`)
      : DEFAULT_TICKER_ITEMS;

  return (
    <div className="space-y-14 sm:space-y-20 pb-8 sm:pb-16 overflow-hidden">
      {/* ── HERO SECTION WITH SLIDING IMAGES ── */}
      <section
        onTouchStart={handleHeroTouchStart}
        onTouchEnd={handleHeroTouchEnd}
        className="relative min-h-screen min-h-[100dvh] flex items-center justify-center overflow-hidden shadow-2xl bg-slate-950"
      >
        {/* Background Images with smooth fade transition */}
        {HERO_SLIDES.map((slide, idx) => (
          <div
            key={idx}
            className={`absolute inset-0 transition-opacity duration-1000 ease-in-out ${
              idx === currentSlide ? 'opacity-100 scale-100' : 'opacity-0 scale-105 pointer-events-none'
            }`}
          >
            <img
              src={slide.image}
              alt={slide.title}
              className="w-full h-full object-cover object-center filter brightness-[0.88] contrast-105 transition-transform duration-10000 ease-out"
            />
            {/* Light Gradient Overlays for readability without darkening the photo */}
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/55 via-transparent to-slate-950/25" />
            <div className="absolute inset-0 bg-gradient-to-r from-slate-950/55 via-slate-950/20 to-transparent" />
          </div>
        ))}

        {/* Hero Content Overlay */}
        <div className="relative z-10 w-full max-w-5xl mx-auto px-4 sm:px-6 pt-24 pb-32 md:pt-28 md:pb-24 text-center sm:text-left flex flex-col justify-center">
          <div className="space-y-6">
            {/* Top Pill */}
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-slate-950/50 backdrop-blur-xl border border-white/25 text-xs sm:text-sm font-semibold text-amber-300 shadow-lg">
              <Sparkles className="w-4 h-4 text-amber-400 animate-pulse" />
              <span>{HERO_SLIDES[currentSlide].badge}</span>
              <span className="text-white/40">•</span>
              <span className="text-slate-100">Devakottai</span>
            </div>

            {/* Headline */}
            <div className="space-y-2 drop-shadow-[0_2px_10px_rgba(0,0,0,0.65)]">
              <h1 className="text-3xl sm:text-5xl lg:text-6xl font-black text-white tracking-tight leading-tight">
                {HERO_SLIDES[currentSlide].title}
              </h1>
              <p className="text-lg sm:text-2xl font-bold bg-gradient-to-r from-amber-300 via-amber-200 to-yellow-400 bg-clip-text text-transparent">
                {HERO_SLIDES[currentSlide].tamilTitle}
              </p>
            </div>

            {/* Subtitle */}
            <p className="text-sm sm:text-lg text-slate-100 max-w-2xl leading-relaxed drop-shadow-[0_1px_6px_rgba(0,0,0,0.75)]">
              {HERO_SLIDES[currentSlide].subtitle}
            </p>

            {/* CTAs */}
            <div className="flex flex-col sm:flex-row items-center gap-3.5 pt-2">
              <Link
                to="/book"
                className="w-full sm:w-auto px-8 py-4 rounded-2xl bg-gradient-to-r from-amber-400 via-amber-500 to-amber-600 hover:from-amber-500 hover:to-amber-700 text-slate-950 font-black text-base shadow-xl shadow-amber-500/25 active:scale-95 transition-all flex items-center justify-center gap-2"
              >
                <span>Reserve Vessels for Event / முன்பதிவு</span>
                <ArrowRight className="w-5 h-5" />
              </Link>

              <a
                href="#catalogue"
                className="w-full sm:w-auto px-7 py-4 rounded-2xl bg-white/10 hover:bg-white/20 border border-white/20 text-white font-semibold text-base backdrop-blur-md active:scale-95 transition-all flex items-center justify-center gap-2"
              >
                <span>View Catalogue / பாத்திரங்கள்</span>
              </a>

              <a
                href={`tel:${shop.phone.replace(/[^0-9+]/g, '')}`}
                className="w-full sm:w-auto px-6 py-4 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-base shadow-lg shadow-emerald-600/30 active:scale-95 transition-all flex items-center justify-center gap-2"
              >
                <Phone className="w-4 h-4" />
                <span>Call Store</span>
              </a>
            </div>

            {/* Quick Mobile Tracking Bar on Hero */}
            <div className="pt-1 w-full max-w-2xl">
              <form
                onSubmit={handleQuickTrack}
                className="flex items-center gap-2 bg-slate-900/90 backdrop-blur-md p-1.5 rounded-2xl border border-white/20 shadow-2xl"
              >
                <div className="flex items-center gap-2.5 pl-3 sm:pl-4 flex-1 min-w-0">
                  <Phone className="w-4 h-4 text-amber-400 flex-shrink-0" />
                  <input
                    type="tel"
                    value={trackPhone}
                    onChange={(e) => setTrackPhone(e.target.value)}
                    placeholder="Track booking by mobile number..."
                    className="bg-transparent text-white text-sm placeholder-slate-400 focus:outline-none w-full font-medium py-1"
                  />
                </div>
                <button
                  type="submit"
                  className="px-4 sm:px-6 py-2.5 sm:py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs sm:text-sm transition-all active:scale-95 flex items-center gap-1.5 flex-shrink-0 whitespace-nowrap shadow-md"
                >
                  <Search className="w-4 h-4" />
                  <span>Track Status</span>
                </button>
              </form>
            </div>
          </div>
        </div>

        {/* Carousel Navigation Arrows (Desktop/Tablet side arrows) */}
        <button
          onClick={prevSlide}
          className="hidden sm:flex absolute left-3 sm:left-6 top-1/2 -translate-y-1/2 w-11 h-11 rounded-2xl bg-slate-900/60 hover:bg-slate-900 border border-white/20 text-white items-center justify-center backdrop-blur-md transition-all z-20 group"
          aria-label="Previous Slide"
        >
          <ChevronLeft className="w-6 h-6 group-hover:-translate-x-0.5 transition-transform" />
        </button>

        <button
          onClick={nextSlide}
          className="hidden sm:flex absolute right-3 sm:right-6 top-1/2 -translate-y-1/2 w-11 h-11 rounded-2xl bg-slate-900/60 hover:bg-slate-900 border border-white/20 text-white items-center justify-center backdrop-blur-md transition-all z-20 group"
          aria-label="Next Slide"
        >
          <ChevronRight className="w-6 h-6 group-hover:translate-x-0.5 transition-transform" />
        </button>

        {/* Slide Indicators / Mobile Prev-Next Controls */}
        <div className="absolute bottom-20 md:bottom-7 left-1/2 -translate-x-1/2 flex items-center gap-2 z-20 bg-slate-950/65 px-3 sm:px-4 py-1.5 sm:py-2 rounded-full border border-white/15 backdrop-blur-md">
          <button
            type="button"
            onClick={prevSlide}
            className="sm:hidden p-1 text-white/80 hover:text-amber-300"
            aria-label="Previous Slide"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          {HERO_SLIDES.map((_, i) => (
            <button
              key={i}
              onClick={() => setCurrentSlide(i)}
              className={`h-2 rounded-full transition-all duration-300 ${
                i === currentSlide
                  ? 'w-8 bg-amber-400 shadow-[0_0_10px_rgba(251,191,36,0.8)]'
                  : 'w-2 bg-white/30 hover:bg-white/60'
              }`}
              aria-label={`Go to slide ${i + 1}`}
            />
          ))}
          <button
            type="button"
            onClick={nextSlide}
            className="sm:hidden p-1 text-white/80 hover:text-amber-300"
            aria-label="Next Slide"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </section>

      {/* ── INFINITE SLIDING MARQUEE TICKER (LIVE INVENTORY ONLY) ── */}
      <div className="relative overflow-hidden bg-gradient-to-r from-amber-500 via-amber-400 to-amber-500 py-3.5 shadow-lg transform -rotate-1">
        <div className="animate-marquee whitespace-nowrap flex items-center gap-8 font-black text-slate-950 text-sm tracking-wide">
          {tickerItems.concat(tickerItems).map((item, idx) => (
            <span key={idx} className="flex items-center gap-4">
              <span>{item}</span>
              <span className="w-1.5 h-1.5 rounded-full bg-slate-950/40" />
            </span>
          ))}
        </div>
      </div>

      {/* ── TAMIL SLANG & SIGNATURE SPECIALTY SECTION (LIVE INVENTORY GROUPS) ── */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 space-y-10">
        <div className="text-center space-y-3">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-100 border border-amber-300 text-amber-800 text-xs font-bold tracking-wider uppercase">
            <span>🏺</span>
            <span>பாரம்பரிய & நவீன பாத்திரங்கள்</span>
          </div>
          <h2 className="text-2xl sm:text-4xl font-black text-slate-900 tracking-tight">
            Specialty Categories in Our Inventory
          </h2>
          <p className="text-sm sm:text-base text-slate-600 max-w-2xl mx-auto">
            Browse our live inventory across <span className="text-amber-700 font-bold">Aluminium, Stainless Steel, Brass, and Event Equipment</span> — every listed vessel is stocked and ready to book.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {[
            {
              key: 'Aluminium',
              title: 'அலுமினிய பாத்திரங்கள்',
              english: 'Aluminium Vessels',
              icon: Soup,
              tag: 'Cooking & Boiling',
            },
            {
              key: 'Steel',
              title: 'எவர்சில்வர் பாத்திரங்கள்',
              english: 'Stainless Steel Vessels',
              icon: UtensilsCrossed,
              tag: 'Serving & Dining',
            },
            {
              key: 'Brass',
              title: 'பித்தளை பாத்திரங்கள்',
              english: 'Traditional Brass Sets',
              icon: Award,
              tag: 'Traditional & Coffee',
            },
            {
              key: 'Equipment',
              title: 'அடுப்பு & சாதனங்கள்',
              english: 'Stoves, Appliances & Gear',
              icon: Coffee,
              tag: 'Event Infrastructure',
            },
          ].map((cat) => {
            const Icon = cat.icon;
            const catItems = groupedInventory[cat.key] || [];
            return (
              <a
                key={cat.key}
                href="#catalogue"
                onClick={() => setActiveCategory(cat.key)}
                className="group p-6 rounded-3xl bg-white border border-slate-200/90 hover:border-amber-400 shadow-md hover:shadow-xl transition-all duration-300 hover:-translate-y-1.5 flex flex-col justify-between"
              >
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="w-14 h-14 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-600 group-hover:scale-110 group-hover:bg-amber-500 group-hover:text-white transition-all duration-300">
                      <Icon className="w-7 h-7" />
                    </div>
                    <span className="text-[11px] font-black px-2.5 py-1 rounded-full bg-slate-100 text-slate-700">
                      {catItems.length} Items
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] uppercase font-bold tracking-wider text-amber-700">
                      {cat.tag}
                    </span>
                    <h3 className="text-xl font-bold text-slate-900 group-hover:text-amber-700 transition-colors">
                      {cat.title}
                    </h3>
                    <p className="text-xs text-slate-500 font-medium">{cat.english}</p>
                  </div>
                  <div className="text-xs text-slate-600 leading-relaxed space-y-1">
                    {catItems.length > 0 ? (
                      <p>
                        {catItems
                          .slice(0, 4)
                          .map((i) => i.name)
                          .join(' • ')}
                        {catItems.length > 4 ? ` • +${catItems.length - 4} more` : ''}
                      </p>
                    ) : (
                      <p>View available items in our live catalogue.</p>
                    )}
                  </div>
                </div>

                <div className="pt-4 mt-4 border-t border-slate-100 flex items-center justify-between text-xs font-bold text-amber-700">
                  <span>View in Catalogue</span>
                  <span className="group-hover:translate-x-1 transition-transform">➔</span>
                </div>
              </a>
            );
          })}
        </div>
      </section>

      {/* ── OCCASIONS SLIDING GALLERY ── */}
      {eventSetsLoaded && eventSets.length > 0 && (
      <section className="max-w-7xl mx-auto px-4 sm:px-6 space-y-10">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-100 border border-blue-200 text-blue-800 text-xs font-bold uppercase tracking-wider">
              <span>🎉</span>
              <span>சுபகாரிய நிகழ்வுகள்</span>
            </div>
            <h2 className="text-2xl sm:text-4xl font-black text-slate-900 tracking-tight">
              Tailored for Every Occasion
            </h2>
            <p className="text-sm text-slate-600">
              We cater complete vessel infrastructure for intimate ceremonies to mega gatherings.
            </p>
          </div>

          <Link
            to="/book"
            className="self-start sm:self-auto px-6 py-3 rounded-xl bg-white hover:bg-slate-50 border border-slate-300 text-slate-800 text-xs font-bold shadow-sm transition-all flex items-center gap-2"
          >
            <span>+ Book for Your Event</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {eventSets.map((occ, idx) => (
            <div
              key={occ._id || idx}
              className="group relative rounded-3xl overflow-hidden bg-white border border-slate-200/90 hover:border-amber-400 shadow-md hover:shadow-xl transition-all duration-300 flex flex-col justify-between hover:-translate-y-1"
            >
              {/* Image with zoom effect */}
              <div className="relative h-48 overflow-hidden bg-gradient-to-br from-slate-800 to-slate-900">
                <img
                  src={occ.image || '/banners/banner-serving.jpg'}
                  alt={occ.title}
                  onError={(e) => {
                    e.currentTarget.src = '/banners/banner-serving.jpg';
                  }}
                  className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700 ease-out"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/60 via-slate-950/20 to-transparent" />
                <span className="absolute top-3 left-3 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-slate-900/80 text-amber-300 border border-white/10 backdrop-blur-md">
                  {occ.highlight}
                </span>
              </div>

              {/* Card Details */}
              <div className="p-5 space-y-3 flex-1 flex flex-col justify-between">
                <div>
                  <h3 className="text-lg font-bold text-slate-900 group-hover:text-amber-700 transition-colors">
                    {occ.title}
                  </h3>
                  {occ.tamil && (
                    <p className="text-xs text-amber-700 font-semibold mb-2">{occ.tamil}</p>
                  )}
                  <p className="text-xs text-slate-600 leading-relaxed">{occ.desc}</p>

                  {occ.items && occ.items.length > 0 && (
                    <div className="mt-3 pt-2.5 border-t border-slate-100 space-y-1">
                      <span className="text-[10px] font-black uppercase tracking-wider text-emerald-700 block">
                        Includes {occ.items.length} {occ.items.length === 1 ? 'Vessel' : 'Vessels'}:
                      </span>
                      <div className="flex flex-wrap gap-1">
                        {occ.items.slice(0, 3).map((it, i) => (
                          <span
                            key={i}
                            className="text-[10px] px-2 py-0.5 rounded-md bg-amber-50 text-amber-900 border border-amber-200 font-semibold"
                          >
                            {it.itemName} × {it.quantity}
                          </span>
                        ))}
                        {occ.items.length > 3 && (
                          <span className="text-[10px] px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 font-bold">
                            +{occ.items.length - 3} more
                          </span>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                <div className="pt-3 border-t border-slate-100">
                  <Link
                    to={occ._id ? `/book?eventSet=${occ._id}` : '/book'}
                    className="w-full py-2.5 rounded-xl bg-slate-100 hover:bg-amber-500 hover:text-white text-slate-800 text-xs font-bold transition-all flex items-center justify-center gap-1.5 shadow-sm"
                  >
                    <span>Reserve Event Set</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>
      )}

      {/* ── 4-STEP BOOKING WORKFLOW (ABOVE VESSEL CATALOGUE) ── */}
      <section ref={workflowRef} className="max-w-7xl mx-auto px-4 sm:px-6 space-y-10">
        <div className="text-center space-y-2">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-100 border border-amber-300 text-amber-800 text-xs font-bold tracking-widest uppercase">
            <Sparkles className="w-3.5 h-3.5 text-amber-600" />
            <span>எளிய 4 படிகள்</span>
          </div>
          <h2 className="text-2xl sm:text-4xl font-black text-slate-900 tracking-tight">
            How Rental Booking Works
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 max-w-xl mx-auto">
            Hassle-free reservations with complete transparency from booking to return.
          </p>
        </div>

        <div className="relative">
          {/* Flowing animated connector track across desktop steps */}
          <div className="hidden lg:block absolute top-14 left-12 right-12 h-1 rounded-full bg-slate-200/80 overflow-hidden z-0">
            <div className="h-full w-1/3 bg-gradient-to-r from-transparent via-amber-500 to-transparent animate-flow-line" />
          </div>

          <div className="relative z-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 sm:gap-6">
            {[
              {
                step: '01',
                title: 'Pick Event Date',
                tamil: 'தேதி தேர்வு',
                desc: 'Select your event date, mandatory return date, and venue address.',
                Icon: Calendar,
              },
              {
                step: '02',
                title: 'Choose Vessels',
                tamil: 'பாத்திரங்கள் தேர்வு',
                desc: 'Select exact counts from our live cooking, serving, and event inventory.',
                Icon: ChefHat,
              },
              {
                step: '03',
                title: 'Confirm Booking',
                tamil: 'முன்பதிவு உறுதி',
                desc: 'Pay advance via UPI or store cash and get your dynamic PDF receipt.',
                Icon: CheckCircle2,
              },
              {
                step: '04',
                title: 'Return & Settle',
                tamil: 'திரும்ப ஒப்படைப்பு',
                desc: 'Return vessels post-event and pay any balance via UPI or in store.',
                Icon: IndianRupee,
              },
            ].map((s, idx) => {
              const Icon = s.Icon;
              const isHighlighted = activeWorkStep === idx;
              return (
                <div
                  key={idx}
                  onMouseEnter={() => setActiveWorkStep(idx)}
                  style={{ transitionDelay: `${idx * 110}ms` }}
                  className={`relative p-6 rounded-3xl bg-white border transition-all duration-500 group overflow-hidden ${
                    workflowVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-6'
                  } ${
                    isHighlighted
                      ? 'border-amber-400 shadow-xl shadow-amber-500/10 -translate-y-1.5 ring-2 ring-amber-400/20'
                      : 'border-slate-200/90 shadow-md hover:border-amber-400 hover:shadow-xl hover:-translate-y-1'
                  }`}
                >
                  <div
                    className={`text-5xl font-black absolute top-3 right-4 select-none transition-colors duration-300 ${
                      isHighlighted ? 'text-amber-200/70' : 'text-slate-100 group-hover:text-amber-100/70'
                    }`}
                  >
                    {s.step}
                  </div>

                  <div className="flex items-center gap-2.5 mb-3">
                    <div
                      className={`w-10 h-10 rounded-2xl flex items-center justify-center border transition-all duration-300 ${
                        isHighlighted
                          ? 'bg-gradient-to-br from-amber-500 to-amber-600 text-white border-amber-500 scale-110 -rotate-3 shadow-md shadow-amber-500/30'
                          : 'bg-amber-50 text-amber-700 border-amber-200 group-hover:scale-110 group-hover:bg-amber-500 group-hover:text-white'
                      }`}
                    >
                      <Icon className="w-5 h-5" />
                    </div>

                    <span className="inline-block px-3 py-1 rounded-full text-xs font-bold bg-amber-50 text-amber-800 border border-amber-200">
                      Step {s.step} • {s.tamil}
                    </span>
                  </div>

                  <h3 className="text-lg font-bold text-slate-900 mb-2">{s.title}</h3>
                  <p className="text-xs text-slate-600 leading-relaxed">{s.desc}</p>

                  {/* Bottom active progress indicator */}
                  <div className="mt-4 h-1 w-full bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full bg-gradient-to-r from-amber-400 to-amber-600 transition-all duration-500 ${
                        isHighlighted ? 'w-full' : 'w-0 group-hover:w-full'
                      }`}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ── VESSEL CATALOGUE & SEARCH SECTION (NO PRICE, NO STOCK) ── */}
      <section id="catalogue" className="max-w-7xl mx-auto px-4 sm:px-6 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 p-5 sm:p-8 rounded-3xl bg-gradient-to-br from-amber-50 via-orange-50 to-amber-100/60 border border-amber-200/80 shadow-md">
          <div className="space-y-2">
            <span className="text-xs font-bold uppercase tracking-wider text-amber-800">
              பாத்திரங்கள் பட்டியல்
            </span>
            <h2 className="text-2xl sm:text-4xl font-black text-slate-900 tracking-tight">
              Vessel Catalogue & Event Essentials
            </h2>
            <p className="text-sm text-slate-600 max-w-xl">
              Browse our verified, food-grade polished inventory available for instant online reservation.
            </p>
          </div>

          <div className="w-full sm:w-auto sm:min-w-[280px]">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search vessels in our inventory..."
                className="w-full pl-10 pr-4 py-3 rounded-2xl bg-white border border-slate-300 text-slate-900 placeholder-slate-400 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500 focus:border-amber-500 shadow-sm transition-all"
              />
            </div>
          </div>
        </div>

        {/* Category Filter Tabs */}
        <div className="flex flex-wrap items-center gap-2">
          {['All', 'Aluminium', 'Steel', 'Brass', 'Equipment'].map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setActiveCategory(cat)}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all border ${
                activeCategory === cat
                  ? 'bg-slate-900 text-amber-300 border-slate-900 shadow-sm'
                  : 'bg-white text-slate-600 border-slate-200 hover:border-amber-300 hover:text-slate-900'
              }`}
            >
              {cat === 'All'
                ? `All (${inventory.length})`
                : `${cat} (${(groupedInventory[cat] || []).length})`}
            </button>
          ))}
        </div>

        {filteredItems.length === 0 ? (
          <div className="bg-white rounded-3xl p-12 text-center text-slate-500 border border-slate-200 shadow-sm">
            <ChefHat className="w-12 h-12 text-slate-400 mx-auto mb-3" />
            <p className="text-base font-semibold text-slate-800">No vessels found matching your search</p>
            <p className="text-xs text-slate-500 mt-1">Try clearing your search or switching category tabs</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
            {filteredItems.map((item) => (
              <div
                key={item._id}
                className="group bg-white hover:bg-amber-50/20 border border-slate-200 hover:border-amber-400/80 rounded-3xl p-5 shadow-sm hover:shadow-xl transition-all duration-300 flex flex-col justify-between hover:-translate-y-1"
              >
                <div className="space-y-3">
                  <div className="flex items-start gap-3">
                    <div className="w-12 h-12 rounded-2xl bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center flex-shrink-0 group-hover:scale-110 group-hover:bg-amber-500 group-hover:text-white transition-all duration-300">
                      <Soup className="w-6 h-6" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <h3 className="font-bold text-base text-slate-900 group-hover:text-amber-700 transition-colors line-clamp-2">
                        {item.name}
                      </h3>
                      <p className="text-[11px] text-slate-500 font-medium mt-0.5">
                        Commercial Event Grade
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 pt-1 text-[11px] text-emerald-700 font-semibold">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Hygienically Sanitized & Polished</span>
                  </div>
                </div>

                <div className="pt-4 mt-4 border-t border-slate-100">
                  <Link
                    to={`/book?item=${item._id}`}
                    className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold transition-all flex items-center justify-center gap-1.5 shadow-md shadow-amber-500/20"
                  >
                    <span>Select for Booking / முன்பதிவு</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* ── LOCATION & DIRECT CALL HERO BANNER ── */}
      <section id="location" className="max-w-5xl mx-auto px-4 sm:px-6 space-y-6">
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-amber-500 via-amber-600 to-yellow-600 p-8 sm:p-12 text-slate-950 shadow-2xl flex flex-col md:flex-row items-center justify-between gap-8">
          <div className="space-y-3 text-center md:text-left z-10">
            <span className="px-3 py-1 rounded-full bg-slate-950/10 text-slate-950 text-xs font-black uppercase tracking-wider">
              DIRECT STORE ASSISTANCE
            </span>
            <h2 className="text-2xl sm:text-4xl font-black tracking-tight">{shop.name}</h2>
            <div className="text-xs sm:text-sm font-semibold space-y-1 text-slate-900/90">
              <a
                href={shop.gmapsLink || SHOP_GMAPS_LINK}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 justify-center md:justify-start hover:underline"
              >
                <MapPin className="w-4 h-4 shrink-0" />
                <span>{shop.address}</span>
                <ExternalLink className="w-3.5 h-3.5 shrink-0" />
              </a>
              <p className="flex items-center gap-2 justify-center md:justify-start">
                <Clock className="w-4 h-4 shrink-0" />
                <span>Open 7 Days a Week: 7:00 AM - 9:30 PM</span>
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row flex-wrap gap-3 w-full md:w-auto z-10">
            <a
              href={`tel:${shop.phone.replace(/[^0-9+]/g, '')}`}
              className="px-6 py-4 rounded-2xl bg-slate-950 hover:bg-slate-900 text-amber-300 font-bold text-sm shadow-xl active:scale-95 transition-all text-center flex items-center justify-center gap-2"
            >
              <Phone className="w-4 h-4" />
              <span>Call Helpline</span>
            </a>

            <a
              href={shop.gmapsLink || SHOP_GMAPS_LINK}
              target="_blank"
              rel="noopener noreferrer"
              className="px-6 py-4 rounded-2xl bg-slate-900/90 hover:bg-slate-950 text-white font-bold text-sm shadow-xl active:scale-95 transition-all text-center flex items-center justify-center gap-2"
            >
              <MapPin className="w-4 h-4 text-amber-400" />
              <span>Directions</span>
              <ExternalLink className="w-3.5 h-3.5 opacity-80" />
            </a>

            <Link
              to="/book"
              className="px-6 py-4 rounded-2xl bg-white hover:bg-slate-50 text-slate-950 font-black text-sm shadow-xl active:scale-95 transition-all text-center flex items-center justify-center gap-2"
            >
              <span>Book Online ➔</span>
            </Link>
          </div>
        </div>

        {/* Inline Interactive Google Maps Location Card */}
        <div className="bg-white rounded-3xl border border-slate-200/90 shadow-lg overflow-hidden">
          <div className="px-5 py-4 bg-slate-50/80 border-b border-slate-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                <MapPin className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h3 className="text-sm font-black text-slate-900 truncate">
                  Visit Our Store / கடை இருப்பிடம்
                </h3>
                <p className="text-xs text-slate-500 truncate">{shop.address}</p>
              </div>
            </div>
            <a
              href={shop.gmapsLink || SHOP_GMAPS_LINK}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-xs font-bold transition-colors self-start sm:self-auto shrink-0"
            >
              <span>Open in Google Maps</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
          <div className="w-full h-72 sm:h-96 bg-slate-100">
            <iframe
              title={`${shop.name} Google Maps Location`}
              src={shop.gmapsEmbedUrl || SHOP_GMAPS_EMBED_URL}
              className="w-full h-full border-0"
              loading="lazy"
              allowFullScreen
              referrerPolicy="no-referrer-when-downgrade"
            />
          </div>
        </div>
      </section>

      {/* ── MODERN FOOTER (WITH EXCLUSIVE ADMIN LOGIN) ── */}
      <footer className="border-t border-slate-200 bg-slate-100 pt-16 pb-12 px-4 sm:px-8">
        <div className="max-w-7xl mx-auto space-y-12">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-10">
            {/* Col 1 */}
            <div className="space-y-4 md:col-span-1">
              <div className="flex items-center gap-3">
                <div className="relative w-10 h-10 flex items-center justify-center">
                  <img src="/logo.png" alt="Amman Vessels Logo" className="w-10 h-10 object-contain drop-shadow-sm" />
                </div>
                <span className="font-black text-lg text-slate-900">{shop.name}</span>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                Devakottai’s premier event and wedding vessels rental center. Supplying quality Aluminium, Stainless Steel, Brass vessels, stoves, and event equipment.
              </p>
              <p className="text-xs text-amber-800 font-semibold">
                சுபகாரியங்களுக்கு தேவையான அனைத்து வாடகை பாத்திரங்களும் சிறந்த முறையில் கிடைக்கும்.
              </p>
            </div>

            {/* Col 2 */}
            <div className="space-y-3">
              <h4 className="text-sm font-bold text-slate-900 uppercase tracking-wider">Quick Navigation</h4>
              <ul className="space-y-2.5 text-xs text-slate-600">
                <li>
                  <Link to="/" className="hover:text-amber-600 transition-colors">Home / முகப்பு</Link>
                </li>
                <li>
                  <Link to="/book" className="hover:text-amber-600 transition-colors">Reserve Vessels / முன்பதிவு</Link>
                </li>
                <li>
                  <Link to="/track" className="hover:text-amber-600 transition-colors">Track Booking / நிலை அறிதல்</Link>
                </li>
                <li>
                  <a href="#catalogue" className="hover:text-amber-600 transition-colors">Vessel Catalogue</a>
                </li>
                <li>
                  <Link to="/terms" className="hover:text-amber-600 transition-colors">Terms &amp; Conditions</Link>
                </li>
                <li>
                  <Link to="/privacy" className="hover:text-amber-600 transition-colors">Privacy Policy</Link>
                </li>
              </ul>
            </div>

            {/* Col 3 */}
            <div className="space-y-3">
              <h4 className="text-sm font-bold text-slate-900 uppercase tracking-wider">Occasions</h4>
              <ul className="space-y-2.5 text-xs text-slate-600">
                <li>• Weddings & Receptions (திருமணம்)</li>
                <li>• Temple Festivals (கோவில் திருவிழா)</li>
                <li>• Annadhanam Feasts (அன்னதானம்)</li>
                <li>• Birthdays & Poojas (பிறந்தநாள்)</li>
              </ul>
            </div>

            {/* Col 4 */}
            <div className="space-y-3">
              <h4 className="text-sm font-bold text-slate-900 uppercase tracking-wider">Store Location</h4>
              <p className="text-xs text-slate-600 leading-relaxed">{shop.address}</p>
              <p className="text-xs text-slate-800 font-semibold">Phone: {shop.phone}</p>
              <p className="text-[11px] text-slate-500">Hours: Mon-Sun: 7:00 AM - 9:30 PM</p>
              <a
                href={shop.gmapsLink || SHOP_GMAPS_LINK}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-700 hover:text-amber-900 transition-colors"
              >
                <MapPin className="w-3.5 h-3.5" />
                <span>View on Google Maps</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </div>

          {/* Bottom Bar with Copyright & ADMIN LOGIN EXCLUSIVELY HERE */}
          <div className="border-t border-slate-200 pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
            <div className="flex flex-col sm:flex-row items-center gap-2 sm:gap-4 text-center sm:text-left">
              <p>© {new Date().getFullYear()} {shop.name}. All rights reserved.</p>
              <div className="flex items-center gap-3 font-semibold text-slate-600">
                <Link to="/terms" className="hover:text-amber-600 transition-colors">
                  Terms &amp; Conditions
                </Link>
                <span className="text-slate-300">•</span>
                <Link to="/privacy" className="hover:text-amber-600 transition-colors">
                  Privacy Policy
                </Link>
              </div>
            </div>

            {/* ── ADMIN LOGIN (EXCLUSIVE TO FOOTER) ── */}
            <div>
              <Link
                to="/login"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white hover:bg-slate-50 text-slate-700 hover:text-amber-700 border border-slate-300 hover:border-amber-400 text-xs font-bold transition-all shadow-sm group"
              >
                <Lock className="w-3.5 h-3.5 text-amber-600 group-hover:scale-110 transition-transform" />
                <span>Admin Login / நிர்வாகி உள்நுழைவு</span>
              </Link>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
