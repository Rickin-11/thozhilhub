import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowRight,
  BadgeCheck,
  CheckCircle2,
  Clock,
  MapPin,
  Quote,
  Search,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Star,
  Zap,
} from "lucide-react";
import api from "../api/client";
import { AvatarBadge, CategoryBadge } from "../components/ui";
import { useApp } from "../context/AppContext";

const QUICK_TAGS = ["Plumbing", "AC Repair", "Electrical Work", "Bike Repair", "Cleaning"];

const TESTIMONIALS = [
  {
    name: "Divya Natarajan",
    area: "RS Puram, Coimbatore",
    quote: "Booked a plumber at 9 AM and Karthik arrived in 18 minutes with transparent upfront pricing.",
    service: "Plumbing",
  },
  {
    name: "Raghavendra S.",
    area: "Peelamedu, Coimbatore",
    quote: "Compared three quotations for split AC servicing and got an instant GST-style invoice after payment.",
    service: "AC Repair",
  },
  {
    name: "Priyadharshini M.",
    area: "Race Course, Coimbatore",
    quote: "Knowing every technician is ID-verified before entering our home makes all the difference.",
    service: "Deep Cleaning",
  },
];

export default function LandingPage() {
  const { t, lang, area, categories, services, user } = useApp();
  const [searchText, setSearchText] = useState("");
  const [featuredPros, setFeaturedPros] = useState([]);
  const navigate = useNavigate();

  useEffect(() => {
    api
      .get("/api/professionals", { params: { sort: "rating" } })
      .then((res) => setFeaturedPros((res.data || []).slice(0, 4)))
      .catch(() => setFeaturedPros([]));
  }, []);

  const handleSearch = (e) => {
    e.preventDefault();
    navigate(`/discover?q=${encodeURIComponent(searchText)}`);
  };

  return (
    <main className="overflow-hidden">
      {/* Hero */}
      <section className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 pb-16 lg:pt-20 lg:pb-24 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
        <div className="lg:col-span-7 space-y-7">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-teal-400/10 border border-teal-400/30 text-xs font-bold uppercase tracking-widest text-teal-300 shadow-lg shadow-teal-500/10">
            <Sparkles className="w-3.5 h-3.5" />
            <span>{t.tagline} · Coimbatore Launch</span>
          </div>

          <h1 className="text-4xl sm:text-5xl lg:text-[3.75rem] font-extrabold tracking-tight text-white leading-[1.04]">
            {t.heroTitle1}
            <br />
            <span className="gradient-text">{t.heroTitle2}</span>
          </h1>

          <p className="text-slate-300 text-base sm:text-lg max-w-2xl leading-relaxed">{t.heroSubtitle}</p>

          {/* Search bar */}
          <div className="space-y-3">
            <form
              onSubmit={handleSearch}
              className="glass-card flex flex-col sm:flex-row gap-2 rounded-2xl p-2"
            >
              <div className="flex-1 flex items-center gap-3 px-3">
                <Search className="w-4 h-4 text-teal-400 shrink-0" />
                <input
                  value={searchText}
                  onChange={(e) => setSearchText(e.target.value)}
                  placeholder={t.searchPlaceholder}
                  className="w-full bg-transparent text-sm text-white placeholder:text-slate-400 outline-none py-2.5"
                />
              </div>
              <button
                type="submit"
                className="glow-btn px-6 py-3 rounded-xl text-sm flex items-center justify-center gap-2"
              >
                <span>{t.exploreServices}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="text-slate-500">Popular:</span>
              {QUICK_TAGS.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => navigate(`/discover?q=${encodeURIComponent(tag)}`)}
                  className="px-3 py-1 rounded-full bg-white/[0.04] hover:bg-teal-400/15 border border-white/10 hover:border-teal-400/35 text-slate-300 hover:text-teal-200 transition"
                >
                  {tag}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-4 pt-2 max-w-xl">
            <div className="rounded-2xl bg-white/[0.03] border border-white/10 p-3.5">
              <div className="text-lg font-extrabold text-white">100%</div>
              <div className="text-[11px] text-slate-400 mt-0.5">ID-Verified Pros</div>
            </div>
            <div className="rounded-2xl bg-white/[0.03] border border-white/10 p-3.5">
              <div className="text-lg font-extrabold text-teal-300">12+ Zones</div>
              <div className="text-[11px] text-slate-400 mt-0.5">Across Coimbatore</div>
            </div>
            <div className="rounded-2xl bg-white/[0.03] border border-white/10 p-3.5">
              <div className="text-lg font-extrabold text-amber-300">4.8★</div>
              <div className="text-[11px] text-slate-400 mt-0.5">Avg Pro Rating</div>
            </div>
          </div>
        </div>

        {/* Hero Live Showcase */}
        <div className="lg:col-span-5 relative">
          <div className="glass-card rounded-3xl p-6 sm:p-7 relative overflow-hidden">
            <div className="dot-grid absolute inset-0 opacity-35 pointer-events-none" />
            <div className="relative z-10 space-y-5">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-400/15 border border-emerald-400/30 text-emerald-300 text-xs font-bold">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
                  <span>Live in {area}</span>
                </span>
                <span className="text-xs font-medium text-slate-400">Coimbatore, TN</span>
              </div>

              {/* Stylized Coimbatore Radar Card */}
              <div className="relative h-44 rounded-2xl bg-gradient-to-br from-[#0b1f35] to-[#06101e] border border-teal-400/20 overflow-hidden p-4 flex flex-col justify-between">
                <div className="flex items-center justify-between text-[11px] text-slate-400">
                  <span>Smart Matching Engine</span>
                  <span className="text-teal-300 font-semibold">~15 min ETA</span>
                </div>
                <div className="absolute right-8 top-10 w-16 h-16 rounded-full bg-teal-400/15 border border-teal-400/30 grid place-items-center animate-float-slow">
                  <div className="w-10 h-10 rounded-full bg-gradient-to-br from-teal-300 to-cyan-400 text-[#031518] grid place-items-center shadow-lg shadow-teal-400/40">
                    <MapPin className="w-5 h-5" />
                  </div>
                </div>
                <div className="space-y-1 max-w-[65%]">
                  <div className="text-xs font-bold text-white">Real-time Dispatch</div>
                  <div className="text-[11px] text-slate-400">
                    Instant booking, scheduled slots, or compare multiple quotations.
                  </div>
                </div>
              </div>

              {/* Mini live pro cards */}
              <div className="space-y-2.5">
                {(featuredPros.length ? featuredPros.slice(0, 2) : []).map((p) => (
                  <div
                    key={p.id}
                    className="rounded-2xl bg-white/[0.04] border border-white/10 p-3 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <AvatarBadge name={p.name} size="sm" online={p.is_online} />
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-white flex items-center gap-1 truncate">
                          <span>{p.name}</span>
                          <BadgeCheck className="w-3.5 h-3.5 text-teal-400 shrink-0" />
                        </div>
                        <div className="text-[11px] text-slate-400 truncate">
                          {(p.skills || []).slice(0, 2).join(" · ")}
                        </div>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-xs font-extrabold text-teal-300">₹{p.hourly_rate}</div>
                      <div className="text-[10px] text-amber-300">{p.avg_rating.toFixed(1)}★</div>
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-white/10">
                <div className="text-xs text-slate-300">
                  Use <span className="px-2 py-0.5 rounded bg-teal-400/20 text-teal-300 font-bold">CBE100</span> for ₹100 off
                </div>
                <Link
                  to={user ? (user.role === "customer" ? "/customer" : `/${user.role}`) : "/auth?mode=register"}
                  className="glow-btn px-4 py-2 rounded-xl text-xs"
                >
                  Book Now
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Categories */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="flex items-end justify-between mb-8">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-teal-400">CATEGORIES</p>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-white mt-1">{t.popularCategories}</h2>
          </div>
          <Link to="/discover" className="text-xs sm:text-sm font-semibold text-teal-300 hover:text-teal-200 flex items-center gap-1">
            Explore catalog <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {categories.map((cat) => (
            <Link
              key={cat.id}
              to={`/discover?category=${cat.id}`}
              className="glass-card glass-card-hover rounded-2xl p-5 flex flex-col justify-between group"
            >
              <div>
                <CategoryBadge slug={cat.slug} />
                <h3 className="font-bold text-white mt-4 group-hover:text-teal-300 transition">
                  {lang === "ta" && cat.name_ta ? cat.name_ta : cat.name}
                </h3>
                <p className="text-xs text-slate-400 mt-1.5 leading-relaxed line-clamp-2">{cat.description}</p>
              </div>
              <span className="mt-5 text-xs font-bold text-teal-300 flex items-center gap-1">
                Browse experts <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition" />
              </span>
            </Link>
          ))}
        </div>

        {services.length > 0 && (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 mt-6">
            {services.slice(0, 6).map((s) => (
              <Link
                key={s.id}
                to={`/discover?q=${encodeURIComponent(s.name)}`}
                className="rounded-2xl bg-white/[0.03] hover:bg-white/[0.06] border border-white/10 hover:border-teal-400/35 p-4 transition"
              >
                <div className="text-xs text-slate-400">{s.category}</div>
                <div className="text-sm font-bold text-white mt-0.5">
                  {lang === "ta" && s.name_ta ? s.name_ta : s.name}
                </div>
                <div className="text-xs font-bold text-teal-300 mt-2">From ₹{s.base_price}</div>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* How It Works */}
      <section className="py-16 border-y border-white/10 bg-white/[0.02]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <p className="text-xs font-bold uppercase tracking-widest text-teal-400">SEAMLESS PROCESS</p>
            <h2 className="text-3xl font-extrabold text-white mt-2">{t.howItWorks}</h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[
              ["01", Zap, "Pick Instant, Scheduled, or Quote", "Select a service in Coimbatore, attach photos of the issue, or request multiple quotations."],
              ["02", BadgeCheck, "Match with Verified Experts", "Compare ratings, distance, and experience—with atomic single-pro job locks."],
              ["03", Clock, "Track Live & Pay Securely", "Chat in real time, follow arrival ETA, pay via Razorpay-ready checkout, and download invoices."],
            ].map(([num, Icon, title, desc]) => (
              <div key={num} className="glass-card rounded-2xl p-6 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="w-10 h-10 rounded-xl bg-teal-400/15 border border-teal-400/30 text-teal-300 grid place-items-center">
                    <Icon className="w-5 h-5" />
                  </span>
                  <span className="text-xs font-extrabold text-slate-500">STEP {num}</span>
                </div>
                <h3 className="text-lg font-bold text-white">{title}</h3>
                <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Featured Professionals */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="flex items-end justify-between mb-8">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-teal-400">TOP RATED IN COIMBATORE</p>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-white mt-1">{t.featuredPros}</h2>
          </div>
          <Link to="/discover" className="text-xs sm:text-sm font-semibold text-teal-300 hover:underline">
            View full directory →
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {featuredPros.map((pro) => (
            <div key={pro.id} className="glass-card glass-card-hover rounded-2xl p-5 flex flex-col justify-between">
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <AvatarBadge name={pro.name} online={pro.is_online} />
                    <div className="min-w-0">
                      <div className="font-bold text-white text-sm flex items-center gap-1 truncate">
                        <span className="truncate">{pro.name}</span>
                        {pro.verification_status === "VERIFIED" && <BadgeCheck className="w-4 h-4 text-teal-400 shrink-0" />}
                      </div>
                      <p className="text-[11px] text-slate-400">
                        {pro.years_experience} yrs · {pro.completed_jobs} jobs
                      </p>
                    </div>
                  </div>
                  <span className="px-2 py-0.5 rounded-lg bg-amber-400/15 border border-amber-400/25 text-xs font-bold text-amber-300 flex items-center gap-1 shrink-0">
                    <Star className="w-3 h-3 fill-amber-300" /> {pro.avg_rating.toFixed(1)}
                  </span>
                </div>

                <p className="text-xs text-slate-300 mt-3.5 line-clamp-2 leading-relaxed">{pro.bio}</p>

                <div className="flex flex-wrap gap-1.5 mt-3">
                  {(pro.skills || []).slice(0, 3).map((sk) => (
                    <span key={sk} className="px-2 py-0.5 rounded-md bg-white/5 border border-white/10 text-[11px] text-slate-300">
                      {sk}
                    </span>
                  ))}
                </div>
              </div>

              <div className="mt-5 pt-3.5 border-t border-white/10 flex items-center justify-between">
                <span className="text-sm font-extrabold text-teal-300">₹{pro.hourly_rate}<span className="text-[11px] font-normal text-slate-400">/visit</span></span>
                <Link
                  to={`/discover?pro=${pro.id}`}
                  className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-teal-400/15 text-xs font-semibold text-white hover:text-teal-200 transition"
                >
                  View Profile →
                </Link>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Testimonials */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-16">
        <div className="mb-8">
          <p className="text-xs font-bold uppercase tracking-widest text-teal-400">COMMUNITY TRUST</p>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-white mt-1">{t.testimonials}</h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {TESTIMONIALS.map((item) => (
            <div key={item.name} className="glass-card rounded-2xl p-6 space-y-4">
              <Quote className="w-6 h-6 text-teal-400/60" />
              <p className="text-sm text-slate-200 leading-relaxed">&ldquo;{item.quote}&rdquo;</p>
              <div className="pt-3 border-t border-white/10 flex items-center justify-between text-xs">
                <div>
                  <div className="font-bold text-white">{item.name}</div>
                  <div className="text-slate-400">{item.area}</div>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-teal-400/10 text-teal-300 font-semibold">
                  {item.service}
                </span>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Trust & CTA */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-8 grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="glass-card rounded-3xl p-7 space-y-4">
          <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-teal-400">
            <ShieldCheck className="w-4 h-4" />
            <span>{t.trustSafety}</span>
          </div>
          <h3 className="text-2xl font-extrabold text-white">Engineered for accountability</h3>
          <ul className="space-y-2.5 text-sm text-slate-300">
            <li className="flex items-start gap-2.5"><CheckCircle2 className="w-4 h-4 text-teal-400 mt-0.5 shrink-0" /> Admin ID &amp; certificate verification before professionals claim jobs.</li>
            <li className="flex items-start gap-2.5"><CheckCircle2 className="w-4 h-4 text-teal-400 mt-0.5 shrink-0" /> Concurrency-safe database locking prevents duplicate job assignment.</li>
            <li className="flex items-start gap-2.5"><CheckCircle2 className="w-4 h-4 text-teal-400 mt-0.5 shrink-0" /> Server-verified Razorpay signatures, commissions, and INR invoices.</li>
            <li className="flex items-start gap-2.5"><CheckCircle2 className="w-4 h-4 text-teal-400 mt-0.5 shrink-0" /> Street addresses remain private until a specialist is assigned.</li>
          </ul>
        </div>

        <div className="rounded-3xl bg-gradient-to-br from-teal-500/20 via-[#0d2236] to-[#081322] border border-teal-400/30 p-7 flex flex-col justify-between shadow-2xl">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-teal-400/15 text-teal-200 text-xs font-bold uppercase tracking-widest">
              <Smartphone className="w-3.5 h-3.5" /> Ready Across Coimbatore
            </div>
            <h3 className="text-2xl sm:text-3xl font-extrabold text-white mt-3">
              Serving RS Puram to Saravanampatti
            </h3>
            <p className="text-sm text-slate-200 mt-2.5 leading-relaxed">
              Apply promo code <span className="px-2 py-0.5 rounded bg-teal-400/25 text-teal-200 font-extrabold">CBE100</span> on
              any booking above ₹300 for instant ₹100 launch savings.
            </p>
          </div>
          <div className="flex flex-wrap gap-3 mt-7">
            <Link to="/auth?mode=register" className="glow-btn px-6 py-3 rounded-xl text-sm">
              Book a Service
            </Link>
            <Link
              to="/auth?mode=register&role=professional"
              className="px-6 py-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/20 text-white text-sm font-semibold transition"
            >
              {t.becomePro}
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
