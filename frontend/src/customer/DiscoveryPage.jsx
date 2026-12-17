import React, { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { BadgeCheck, Clock, Heart, MapPin, Search, SlidersHorizontal, Star, X } from "lucide-react";
import api from "../api/client";
import { AvatarBadge } from "../components/ui";
import { useApp } from "../context/AppContext";
import { COIMBATORE_AREAS } from "../i18n";

export default function DiscoveryPage() {
  const [searchParams] = useSearchParams();
  const { categories, services, area, user, notify, lang } = useApp();
  const navigate = useNavigate();

  const [q, setQ] = useState(searchParams.get("q") || "");
  const [categoryId, setCategoryId] = useState(searchParams.get("category") || "");
  const [filterArea, setFilterArea] = useState("");
  const [minRating, setMinRating] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [onlineOnly, setOnlineOnly] = useState(false);
  const [sort, setSort] = useState("relevance");
  const [professionals, setProfessionals] = useState([]);
  const [selectedPro, setSelectedPro] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadProfessionals = async () => {
    setLoading(true);
    try {
      const res = await api.get("/api/professionals", {
        params: {
          q: q || undefined,
          category_id: categoryId || undefined,
          area: filterArea || undefined,
          min_rating: minRating || undefined,
          max_price: maxPrice || undefined,
          online_only: onlineOnly ? "true" : undefined,
          sort,
          city: "Coimbatore",
        },
      });
      setProfessionals(res.data || []);
    } catch {
      setProfessionals([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProfessionals();
  }, [categoryId, filterArea, minRating, maxPrice, onlineOnly, sort]);

  useEffect(() => {
    const proId = searchParams.get("pro");
    if (proId) {
      api.get(`/api/professionals/${proId}`).then((r) => setSelectedPro(r.data)).catch(() => {});
    }
  }, [searchParams]);

  const toggleFavorite = async (proId) => {
    if (!user || user.role !== "customer") {
      notify("Sign in as a customer to save favorites");
      return;
    }
    try {
      await api.post("/api/customers/favorites", { professional_id: proId });
      notify("Professional saved to favorites");
    } catch {
      notify("Could not update favorite", "error");
    }
  };

  const bookPro = (pro) => {
    if (!user) {
      navigate("/auth?mode=register");
      return;
    }
    navigate(`/customer?pro=${pro.id}&service=${encodeURIComponent(pro.services?.[0]?.name || "Plumbing")}`);
  };

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-teal-400">DISCOVER COIMBATORE</p>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-white mt-1">
            Verified Professionals &amp; Services
          </h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setCategoryId("")}
            className={`px-3.5 py-1.5 rounded-full text-xs font-bold border transition ${
              categoryId === ""
                ? "bg-teal-400 text-[#031518] border-teal-400"
                : "bg-white/[0.04] border-white/10 text-slate-300 hover:border-white/25"
            }`}
          >
            All
          </button>
          {categories.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setCategoryId(String(c.id))}
              className={`px-3.5 py-1.5 rounded-full text-xs font-bold border transition ${
                String(categoryId) === String(c.id)
                  ? "bg-teal-400 text-[#031518] border-teal-400"
                  : "bg-white/[0.04] border-white/10 text-slate-300 hover:border-white/25"
              }`}
            >
              {lang === "ta" && c.name_ta ? c.name_ta : c.name}
            </button>
          ))}
        </div>
      </div>

      {/* Filters */}
      <div className="glass-card rounded-2xl p-4 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-5 flex items-center gap-2.5 bg-[#07111e] border border-white/15 rounded-xl px-3.5">
            <Search className="w-4 h-4 text-teal-400" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && loadProfessionals()}
              placeholder="Search skills, service, keyword..."
              className="w-full bg-transparent py-2.5 text-sm text-white outline-none"
            />
          </div>

          <select
            value={filterArea}
            onChange={(e) => setFilterArea(e.target.value)}
            className="md:col-span-3 bg-[#07111e] border border-white/15 rounded-xl px-3 py-2.5 text-sm text-white"
          >
            <option value="">All Coimbatore ({area})</option>
            {COIMBATORE_AREAS.map((a) => (
              <option key={a} value={a}>{a}</option>
            ))}
          </select>

          <select
            value={minRating}
            onChange={(e) => setMinRating(e.target.value)}
            className="md:col-span-2 bg-[#07111e] border border-white/15 rounded-xl px-3 py-2.5 text-sm text-white"
          >
            <option value="">Any Rating</option>
            <option value="4.5">4.5★ &amp; above</option>
            <option value="4.0">4.0★ &amp; above</option>
          </select>

          <select
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            className="md:col-span-2 bg-[#07111e] border border-white/15 rounded-xl px-3 py-2.5 text-sm text-white"
          >
            <option value="relevance">Relevance</option>
            <option value="rating">Highest Rated</option>
            <option value="price_low">Lowest Price</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-300">
          <div className="flex flex-wrap items-center gap-4">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={onlineOnly}
                onChange={(e) => setOnlineOnly(e.target.checked)}
                className="accent-teal-400"
              />
              <span>Online &amp; available now</span>
            </label>
            <div className="flex items-center gap-2">
              <SlidersHorizontal className="w-3.5 h-3.5 text-teal-400" />
              <span>Max ₹/visit:</span>
              <input
                type="number"
                value={maxPrice}
                onChange={(e) => setMaxPrice(e.target.value)}
                placeholder="e.g. 600"
                className="w-24 bg-[#07111e] border border-white/15 rounded-lg px-2.5 py-1 text-white"
              />
            </div>
          </div>
          <button type="button" onClick={loadProfessionals} className="glow-btn px-4 py-1.5 rounded-xl text-xs">
            Apply Filters
          </button>
        </div>
      </div>

      {/* Professionals Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-56 rounded-2xl glass-card animate-pulse" />
          ))}
        </div>
      ) : professionals.length === 0 ? (
        <div className="glass-card rounded-2xl border-dashed p-12 text-center text-slate-400">
          No verified professionals match those filters yet. Try clearing filters or searching another Coimbatore area.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {professionals.map((pro) => (
            <article key={pro.id} className="glass-card glass-card-hover rounded-2xl p-6 flex flex-col justify-between space-y-4">
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <AvatarBadge name={pro.name} online={pro.is_online} />
                    <div>
                      <div className="flex items-center gap-1.5 font-bold text-base text-white">
                        <span>{pro.name}</span>
                        {pro.verification_status === "VERIFIED" && <BadgeCheck className="w-4 h-4 text-teal-400" />}
                      </div>
                      <div className="text-xs text-slate-400 mt-0.5">
                        {pro.years_experience} yrs exp · {pro.completed_jobs} jobs
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleFavorite(pro.id)}
                    className="p-2 rounded-xl bg-white/5 hover:bg-rose-500/15 text-rose-300 transition"
                    title="Save favorite"
                  >
                    <Heart className="w-4 h-4" />
                  </button>
                </div>

                <p className="text-xs text-slate-300 mt-3.5 leading-relaxed">{pro.bio}</p>

                <div className="flex flex-wrap gap-1.5 mt-3">
                  {(pro.skills || []).map((sk) => (
                    <span key={sk} className="px-2.5 py-0.5 rounded-full bg-teal-400/10 border border-teal-400/20 text-teal-200 text-[11px]">
                      {sk}
                    </span>
                  ))}
                </div>

                <div className="text-xs text-slate-400 mt-3 flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-teal-400 shrink-0" />
                  <span className="truncate">{(pro.service_areas || []).join(", ")}</span>
                </div>
              </div>

              <div className="pt-4 border-t border-white/10 flex items-center justify-between">
                <div>
                  <div className="text-base font-extrabold text-white">₹{pro.hourly_rate}<span className="text-xs font-normal text-slate-400">/visit</span></div>
                  <div className="text-xs text-amber-300 flex items-center gap-1">
                    <Star className="w-3 h-3 fill-amber-300" /> {pro.avg_rating.toFixed(1)} ({pro.total_reviews} reviews)
                  </div>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => api.get(`/api/professionals/${pro.id}`).then((r) => setSelectedPro(r.data))}
                    className="px-3.5 py-2 rounded-xl border border-white/15 text-xs font-semibold text-slate-200 hover:bg-white/5"
                  >
                    Profile
                  </button>
                  <button type="button" onClick={() => bookPro(pro)} className="glow-btn px-4 py-2 rounded-xl text-xs">
                    Book
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Service Catalog */}
      <section className="pt-8 border-t border-white/10">
        <h2 className="text-xl font-extrabold text-white mb-5">Service Catalog ({services.length})</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          {services.map((s) => (
            <div key={s.id} className="glass-card glass-card-hover rounded-2xl p-4 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-teal-300 font-semibold">{s.category}</span>
                  <span className="text-slate-400 flex items-center gap-1">
                    <Clock className="w-3 h-3" /> {s.estimated_duration_mins}m
                  </span>
                </div>
                <div className="font-bold text-white mt-1">{lang === "ta" && s.name_ta ? s.name_ta : s.name}</div>
                <p className="text-xs text-slate-400 mt-1 line-clamp-2">{s.description}</p>
              </div>
              <div className="mt-4 pt-3 border-t border-white/10 flex items-center justify-between text-xs">
                <span className="text-teal-300 font-extrabold">₹{s.base_price}</span>
                <button
                  type="button"
                  onClick={() => navigate(user ? `/customer?service=${encodeURIComponent(s.name)}` : "/auth?mode=register")}
                  className="text-white hover:text-teal-300 font-semibold"
                >
                  Book Now →
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Profile Modal */}
      {selectedPro && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="glass-card w-full max-w-2xl rounded-3xl p-6 space-y-4 max-h-[85vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <AvatarBadge name={selectedPro.name} size="lg" online={selectedPro.is_online} />
                <div>
                  <div className="flex items-center gap-2 text-2xl font-extrabold text-white">
                    <span>{selectedPro.name}</span>
                    {selectedPro.verification_status === "VERIFIED" && <BadgeCheck className="w-5 h-5 text-teal-400" />}
                  </div>
                  <p className="text-xs text-slate-400 mt-1">
                    {selectedPro.city} · {selectedPro.years_experience} yrs exp · {selectedPro.completed_jobs} jobs
                  </p>
                </div>
              </div>
              <button type="button" onClick={() => setSelectedPro(null)} className="p-2 rounded-xl bg-white/5 text-slate-300">
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-sm text-slate-300 leading-relaxed">{selectedPro.bio}</p>
            <div className="text-xs text-slate-300">
              <b className="text-white">Service Areas:</b> {(selectedPro.service_areas || []).join(", ")}
            </div>
            <div className="space-y-2 pt-3 border-t border-white/10">
              <h4 className="text-sm font-bold text-white">Customer Reviews ({selectedPro.reviews?.length || 0})</h4>
              {selectedPro.reviews?.length ? (
                selectedPro.reviews.map((r) => (
                  <div key={r.id} className="p-3.5 rounded-2xl bg-[#07111e] border border-white/10 text-xs">
                    <div className="flex justify-between font-semibold text-white">
                      <span>{r.customer_name}</span>
                      <span className="text-amber-300">{r.rating}★</span>
                    </div>
                    <p className="text-slate-300 mt-1">{r.comment}</p>
                  </div>
                ))
              ) : (
                <p className="text-xs text-slate-500">No reviews yet.</p>
              )}
            </div>
            <div className="flex justify-end pt-2">
              <button type="button" onClick={() => bookPro(selectedPro)} className="glow-btn px-6 py-2.5 rounded-xl text-sm">
                Book {selectedPro.name}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
