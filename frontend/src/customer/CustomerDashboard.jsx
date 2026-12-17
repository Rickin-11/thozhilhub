import React, { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  Calendar,
  CheckCircle2,
  ClipboardList,
  CreditCard,
  Heart,
  MapPin,
  Plus,
  Sparkles,
  Tag,
  Trash2,
  Upload,
} from "lucide-react";
import api from "../api/client";
import BookingDetailModal from "../components/BookingDetailModal";
import { StatCard, StatusPill } from "../components/ui";
import { useApp } from "../context/AppContext";
import { COIMBATORE_AREAS } from "../i18n";

export default function CustomerDashboard() {
  const [searchParams] = useSearchParams();
  const { user, services, area, notify } = useApp();
  const [tab, setTab] = useState("bookings");
  const [bookings, setBookings] = useState([]);
  const [addresses, setAddresses] = useState([]);
  const [favorites, setFavorites] = useState([]);
  const [payments, setPayments] = useState([]);
  const [selectedBooking, setSelectedBooking] = useState(null);
  const [couponInfo, setCouponInfo] = useState(null);

  const [form, setForm] = useState({
    service: searchParams.get("service") || "Plumbing",
    booking_type: "INSTANT",
    urgency: "NORMAL",
    description: "",
    address: "",
    area: area || "RS Puram",
    scheduled_at: "",
    coupon_code: "",
    special_instructions: "",
    professional_id: searchParams.get("pro") || "",
    image_urls: [],
  });

  const [addrForm, setAddrForm] = useState({
    label: "Home",
    line1: "",
    area: area || "RS Puram",
    pincode: "641002",
  });

  const loadData = async () => {
    try {
      const [bRes, aRes, fRes, pRes] = await Promise.all([
        api.get("/api/bookings"),
        api.get("/api/customers/addresses"),
        api.get("/api/customers/favorites"),
        api.get("/api/payments/history"),
      ]);
      setBookings(bRes.data || []);
      setAddresses(aRes.data || []);
      setFavorites(fRes.data || []);
      setPayments(pRes.data || []);
      if (!form.address && aRes.data?.length) {
        setForm((prev) => ({
          ...prev,
          address: aRes.data[0].line1,
          area: aRes.data[0].area || prev.area,
        }));
      }
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const uploadIssuePhoto = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("subfolder", "bookings");
      const res = await api.post("/api/uploads", fd);
      setForm((prev) => ({ ...prev, image_urls: [...prev.image_urls, res.data.file_url] }));
      notify("Issue photo attached");
    } catch (err) {
      notify(err.response?.data?.error || "Photo upload failed", "error");
    }
  };

  const validateCoupon = async () => {
    if (!form.coupon_code.trim()) return;
    const matchedSvc = services.find((s) => s.name === form.service);
    try {
      const res = await api.post("/api/coupons/validate", {
        code: form.coupon_code,
        amount: matchedSvc?.base_price || 399,
      });
      setCouponInfo(res.data);
      notify(`Coupon ${res.data.code} applied: -₹${res.data.discount_amount}`);
    } catch (err) {
      setCouponInfo(null);
      notify(err.response?.data?.error || "Invalid coupon", "error");
    }
  };

  const createBooking = async (e) => {
    e.preventDefault();
    try {
      const payload = {
        ...form,
        professional_id: form.professional_id ? Number(form.professional_id) : undefined,
        scheduled_at: form.booking_type === "SCHEDULED" && form.scheduled_at ? form.scheduled_at : undefined,
      };
      const res = await api.post("/api/bookings", payload);
      setBookings([res.data, ...bookings]);
      setForm((prev) => ({ ...prev, description: "", special_instructions: "", image_urls: [], coupon_code: "" }));
      setCouponInfo(null);
      notify(`Booking ${res.data.public_id} created!`);
    } catch (err) {
      notify(err.response?.data?.error || "Could not create booking", "error");
    }
  };

  const saveAddress = async (e) => {
    e.preventDefault();
    try {
      const res = await api.post("/api/customers/addresses", addrForm);
      setAddresses([res.data, ...addresses]);
      setAddrForm({ label: "Home", line1: "", area: area || "RS Puram", pincode: "641002" });
      notify("Address saved");
    } catch (err) {
      notify(err.response?.data?.error || "Failed to save address", "error");
    }
  };

  const deleteAddress = async (id) => {
    await api.delete(`/api/customers/addresses/${id}`);
    setAddresses(addresses.filter((a) => a.id !== id));
    notify("Address removed");
  };

  const removeFavorite = async (proId) => {
    await api.delete(`/api/customers/favorites/${proId}`);
    setFavorites(favorites.filter((f) => f.id !== proId));
  };

  const activeCount = bookings.filter((b) => !["COMPLETED", "PAID", "CANCELLED", "REFUNDED"].includes(b.status)).length;
  const completedCount = bookings.filter((b) => ["COMPLETED", "PAID"].includes(b.status)).length;

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="glass-card rounded-3xl p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div>
          <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-teal-300">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Customer Workspace</span>
          </div>
          <h1 className="text-3xl font-extrabold text-white mt-1.5">Welcome back, {user?.name}</h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            Coimbatore · Share referral code <span className="px-2 py-0.5 rounded bg-teal-400/15 text-teal-300 font-bold">{user?.referral_code || "—"}</span>
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {[
            ["bookings", "Bookings & Request", ClipboardList],
            ["addresses", "Addresses", MapPin],
            ["favorites", "Favorites", Heart],
            ["payments", "Payments", CreditCard],
          ].map(([k, label, Icon]) => (
            <button
              key={k}
              type="button"
              onClick={() => setTab(k)}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition ${
                tab === k
                  ? "glow-btn"
                  : "bg-white/[0.04] text-slate-300 border border-white/10 hover:border-white/25"
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{label}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Active Requests" value={activeCount} icon={ClipboardList} accent="cyan" />
        <StatCard label="Completed Jobs" value={completedCount} icon={CheckCircle2} accent="emerald" />
        <StatCard label="Saved Addresses" value={addresses.length} icon={MapPin} accent="teal" />
        <StatCard label="Favorite Pros" value={favorites.length} icon={Heart} accent="indigo" />
      </div>

      {tab === "bookings" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <section className="lg:col-span-5 glass-card rounded-3xl p-6 space-y-4">
            <h2 className="text-lg font-extrabold text-white">Request a Service</h2>
            <form onSubmit={createBooking} className="space-y-3.5 text-sm">
              <div>
                <label className="block text-xs text-slate-300 mb-1">Service</label>
                <select
                  value={form.service}
                  onChange={(e) => setForm({ ...form, service: e.target.value })}
                  className="w-full bg-[#07111e] border border-white/15 rounded-xl px-3.5 py-2.5 text-white"
                >
                  {(services.length ? services : [{ id: 1, name: "Plumbing" }]).map((s) => (
                    <option key={s.id} value={s.name}>
                      {s.name} {s.base_price ? `(₹${s.base_price})` : ""}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-3 gap-2">
                {[
                  ["INSTANT", "Instant"],
                  ["SCHEDULED", "Scheduled"],
                  ["QUOTATION", "Quotes"],
                ].map(([val, label]) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setForm({ ...form, booking_type: val })}
                    className={`py-2 rounded-xl text-xs font-bold border transition ${
                      form.booking_type === val
                        ? "bg-teal-400/20 border-teal-400 text-teal-200"
                        : "bg-[#07111e] border-white/10 text-slate-400"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-slate-300 mb-1">Urgency</label>
                  <select
                    value={form.urgency}
                    onChange={(e) => setForm({ ...form, urgency: e.target.value })}
                    className="w-full bg-[#07111e] border border-white/15 rounded-xl px-3 py-2.5 text-white"
                  >
                    <option value="NORMAL">Normal</option>
                    <option value="URGENT">Urgent</option>
                    <option value="EMERGENCY">Emergency</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-slate-300 mb-1">Coimbatore Area</label>
                  <select
                    value={form.area}
                    onChange={(e) => setForm({ ...form, area: e.target.value })}
                    className="w-full bg-[#07111e] border border-white/15 rounded-xl px-3 py-2.5 text-white"
                  >
                    {COIMBATORE_AREAS.map((a) => (
                      <option key={a} value={a}>{a}</option>
                    ))}
                  </select>
                </div>
              </div>

              {form.booking_type === "SCHEDULED" && (
                <div>
                  <label className="block text-xs text-slate-300 mb-1">Preferred Date &amp; Time</label>
                  <input
                    type="datetime-local"
                    required
                    value={form.scheduled_at}
                    onChange={(e) => setForm({ ...form, scheduled_at: e.target.value })}
                    className="w-full bg-[#07111e] border border-white/15 rounded-xl px-3.5 py-2.5 text-white"
                  />
                </div>
              )}

              {addresses.length > 0 && (
                <div>
                  <label className="block text-xs text-slate-300 mb-1">Quick-fill Saved Address</label>
                  <select
                    onChange={(e) => {
                      const found = addresses.find((a) => String(a.id) === e.target.value);
                      if (found) setForm({ ...form, address: found.line1, area: found.area });
                    }}
                    className="w-full bg-[#07111e] border border-white/15 rounded-xl px-3.5 py-2.5 text-white"
                  >
                    <option value="">Choose saved...</option>
                    {addresses.map((a) => (
                      <option key={a.id} value={a.id}>{a.label} — {a.area}</option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="block text-xs text-slate-300 mb-1">Street Address</label>
                <input
                  required
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  placeholder="Door no, street name, landmark"
                  className="w-full bg-[#07111e] border border-white/15 rounded-xl px-3.5 py-2.5 text-white"
                />
              </div>

              <div>
                <label className="block text-xs text-slate-300 mb-1">Problem Description</label>
                <textarea
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  placeholder="Describe what needs fixing..."
                  className="w-full bg-[#07111e] border border-white/15 rounded-xl px-3.5 py-2 text-white min-h-20"
                />
              </div>

              <div className="flex gap-2">
                <div className="flex-1 flex items-center gap-2 bg-[#07111e] border border-white/15 rounded-xl px-3">
                  <Tag className="w-3.5 h-3.5 text-teal-400" />
                  <input
                    value={form.coupon_code}
                    onChange={(e) => setForm({ ...form, coupon_code: e.target.value.toUpperCase() })}
                    placeholder="Coupon (e.g. CBE100)"
                    className="w-full bg-transparent py-2 text-xs text-white outline-none"
                  />
                </div>
                <button
                  type="button"
                  onClick={validateCoupon}
                  className="px-3.5 py-2 rounded-xl border border-teal-400/40 text-teal-300 text-xs font-bold hover:bg-teal-400/10"
                >
                  Apply
                </button>
              </div>
              {couponInfo && (
                <p className="text-xs text-emerald-300 font-medium">
                  {couponInfo.title}: New estimate ₹{couponInfo.final_amount}
                </p>
              )}

              <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer hover:text-teal-300">
                <Upload className="w-3.5 h-3.5 text-teal-400" />
                <span>Attach issue photo ({form.image_urls.length})</span>
                <input type="file" accept="image/*" onChange={uploadIssuePhoto} className="hidden" />
              </label>

              <button className="glow-btn w-full py-3 rounded-xl text-sm">
                Submit Booking
              </button>
            </form>
          </section>

          <section className="lg:col-span-7 space-y-3">
            <h2 className="text-lg font-extrabold text-white">Your Bookings ({bookings.length})</h2>
            {bookings.length === 0 ? (
              <div className="glass-card rounded-3xl border-dashed p-12 text-center text-sm text-slate-400">
                No bookings yet. Create your first service request on the left.
              </div>
            ) : (
              bookings.map((b) => (
                <article
                  key={b.id}
                  onClick={() => setSelectedBooking(b)}
                  className="glass-card glass-card-hover cursor-pointer rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-extrabold text-teal-300">{b.public_id}</span>
                      <span className="px-2 py-0.5 rounded-full bg-white/5 text-[10px] text-slate-300">{b.booking_type}</span>
                      <StatusPill status={b.status} />
                    </div>
                    <h3 className="font-bold text-white text-base mt-2">{b.service}</h3>
                    <p className="text-xs text-slate-400 mt-1 flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-teal-400" /> {b.address}
                    </p>
                    {b.scheduled_at && (
                      <p className="text-xs text-slate-400 mt-0.5 flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5" /> {new Date(b.scheduled_at).toLocaleString()}
                      </p>
                    )}
                  </div>
                  <div className="text-left sm:text-right shrink-0">
                    <div className="text-lg font-extrabold text-white tabular-nums">
                      ₹{Number(b.final_amount || b.estimated_amount || 0).toFixed(2)}
                    </div>
                    <div className="text-[11px] font-semibold text-teal-300 mt-1">Manage, Chat &amp; Pay →</div>
                  </div>
                </article>
              ))
            )}
          </section>
        </div>
      )}

      {tab === "addresses" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <form onSubmit={saveAddress} className="glass-card rounded-3xl p-6 space-y-3.5 text-sm">
            <h2 className="text-lg font-extrabold text-white flex items-center gap-2">
              <Plus className="w-4 h-4 text-teal-400" /> Add Coimbatore Address
            </h2>
            <input
              required
              placeholder="Label (Home, Office)"
              value={addrForm.label}
              onChange={(e) => setAddrForm({ ...addrForm, label: e.target.value })}
              className="w-full bg-[#07111e] border border-white/15 rounded-xl px-3.5 py-2.5 text-white"
            />
            <input
              required
              placeholder="Street address"
              value={addrForm.line1}
              onChange={(e) => setAddrForm({ ...addrForm, line1: e.target.value })}
              className="w-full bg-[#07111e] border border-white/15 rounded-xl px-3.5 py-2.5 text-white"
            />
            <div className="grid grid-cols-2 gap-3">
              <select
                value={addrForm.area}
                onChange={(e) => setAddrForm({ ...addrForm, area: e.target.value })}
                className="bg-[#07111e] border border-white/15 rounded-xl px-3 py-2.5 text-white"
              >
                {COIMBATORE_AREAS.map((a) => (
                  <option key={a} value={a}>{a}</option>
                ))}
              </select>
              <input
                required
                placeholder="Pincode"
                value={addrForm.pincode}
                onChange={(e) => setAddrForm({ ...addrForm, pincode: e.target.value })}
                className="bg-[#07111e] border border-white/15 rounded-xl px-3.5 py-2.5 text-white"
              />
            </div>
            <button className="glow-btn px-5 py-2.5 rounded-xl text-sm">Save Address</button>
          </form>

          <div className="space-y-3">
            {addresses.map((a) => (
              <div key={a.id} className="glass-card rounded-2xl p-4 flex justify-between items-center">
                <div>
                  <div className="font-bold text-white">{a.label}</div>
                  <div className="text-xs text-slate-400 mt-0.5">
                    {a.line1}, {a.area}, {a.city} - {a.pincode}
                  </div>
                </div>
                <button type="button" onClick={() => deleteAddress(a.id)} className="p-2 rounded-xl text-rose-400 hover:bg-rose-400/10">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === "favorites" && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {favorites.length === 0 ? (
            <p className="text-sm text-slate-400">No favorite professionals saved yet.</p>
          ) : (
            favorites.map((f) => (
              <div key={f.id} className="glass-card rounded-2xl p-5 flex justify-between items-start">
                <div>
                  <div className="font-bold text-white">{f.name}</div>
                  <div className="text-xs text-slate-400 mt-1">{f.bio}</div>
                  <div className="text-xs text-teal-300 font-bold mt-2">₹{f.hourly_rate}/visit · {f.avg_rating}★</div>
                </div>
                <button type="button" onClick={() => removeFavorite(f.id)} className="text-rose-300">
                  <Heart className="w-4 h-4 fill-rose-400" />
                </button>
              </div>
            ))
          )}
        </div>
      )}

      {tab === "payments" && (
        <div className="space-y-3">
          {payments.length === 0 ? (
            <p className="text-sm text-slate-400">No payment transactions yet.</p>
          ) : (
            payments.map((p) => (
              <div key={p.id} className="glass-card rounded-2xl p-4 flex items-center justify-between text-sm">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-teal-400/15 text-teal-300 grid place-items-center">
                    <CreditCard className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="font-bold text-white">{p.invoice_number}</div>
                    <div className="text-xs text-slate-400">
                      Order {p.razorpay_order_id} · {p.provider}
                    </div>
                  </div>
                </div>
                <div className="text-right">
                  <div className="font-extrabold text-white">₹{p.amount.toFixed(2)}</div>
                  <StatusPill status={p.status} />
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {selectedBooking && (
        <BookingDetailModal
          booking={selectedBooking}
          onClose={() => setSelectedBooking(null)}
          onUpdated={(updated) => setBookings((prev) => prev.map((b) => (b.id === updated.id ? updated : b)))}
        />
      )}
    </main>
  );
}
