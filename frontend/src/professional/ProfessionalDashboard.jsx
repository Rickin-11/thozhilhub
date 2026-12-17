import React, { useEffect, useState } from "react";
import {
  BadgeCheck,
  BriefcaseBusiness,
  CheckCircle2,
  Clock,
  IndianRupee,
  Power,
  ShieldAlert,
  Star,
  Upload,
} from "lucide-react";
import api from "../api/client";
import BookingDetailModal from "../components/BookingDetailModal";
import { AvatarBadge, StatCard, StatusPill } from "../components/ui";
import { useApp } from "../context/AppContext";

export default function ProfessionalDashboard() {
  const { user, services, notify } = useApp();
  const [tab, setTab] = useState("jobs");
  const [profile, setProfile] = useState(null);
  const [bookings, setBookings] = useState([]);
  const [earnings, setEarnings] = useState(null);
  const [selectedBooking, setSelectedBooking] = useState(null);

  const [onboard, setOnboard] = useState({
    bio: "",
    years_experience: 2,
    skills: "Plumbing, Electrical",
    service_areas: "RS Puram, Gandhipuram",
    service_radius_km: 12,
    hourly_rate: 399,
    bank_account_name: "",
    bank_account_last4: "",
    bank_ifsc: "",
    upi_id: "",
    service_ids: [],
    id_document_url: "",
  });

  const loadAll = async () => {
    try {
      const [meRes, bRes, eRes] = await Promise.all([
        api.get("/api/professionals/me"),
        api.get("/api/bookings"),
        api.get("/api/professionals/me/earnings"),
      ]);
      const p = meRes.data;
      setProfile(p);
      setBookings(bRes.data || []);
      setEarnings(eRes.data);
      setOnboard({
        bio: p.bio || "",
        years_experience: p.years_experience || 0,
        skills: (p.skills || []).join(", "),
        service_areas: (p.service_areas || []).join(", "),
        service_radius_km: p.service_radius_km || 12,
        hourly_rate: p.hourly_rate || 399,
        bank_account_name: p.bank_account_name || "",
        bank_account_last4: p.bank_account_last4 || "",
        bank_ifsc: p.bank_ifsc || "",
        upi_id: p.upi_id || "",
        service_ids: (p.services || []).map((s) => s.id),
        id_document_url: p.id_document_url || "",
      });
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const toggleOnline = async () => {
    if (!profile) return;
    try {
      const res = await api.put("/api/professionals/me", { is_online: !profile.is_online });
      setProfile(res.data);
      notify(`You are now ${res.data.is_online ? "ONLINE" : "OFFLINE"}`);
    } catch (err) {
      notify(err.response?.data?.error || "Could not update availability", "error");
    }
  };

  const saveOnboarding = async (e) => {
    e.preventDefault();
    try {
      const res = await api.post("/api/professionals/register", {
        ...onboard,
        skills: onboard.skills.split(",").map((s) => s.trim()).filter(Boolean),
        service_areas: onboard.service_areas.split(",").map((s) => s.trim()).filter(Boolean),
      });
      setProfile(res.data);
      notify("Professional profile & skills updated!");
    } catch (err) {
      notify(err.response?.data?.error || "Update failed", "error");
    }
  };

  const uploadDoc = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("subfolder", "documents");
      const res = await api.post("/api/uploads", fd);
      setOnboard((prev) => ({ ...prev, id_document_url: res.data.file_url }));
      notify("Identity document uploaded. Click Save Profile to attach.");
    } catch (err) {
      notify(err.response?.data?.error || "Document upload failed", "error");
    }
  };

  const status = profile?.verification_status || "PENDING";
  const summary = earnings?.summary || {};

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="glass-card rounded-3xl p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="flex items-center gap-4">
          <AvatarBadge name={user?.name || "Pro"} size="lg" online={Boolean(profile?.is_online)} />
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-teal-300">Professional Workspace</p>
            <div className="flex items-center gap-2 mt-1">
              <h1 className="text-2xl sm:text-3xl font-extrabold text-white">{user?.name}</h1>
              {status === "VERIFIED" && <BadgeCheck className="w-6 h-6 text-teal-400" />}
            </div>
            <div className="mt-1.5 flex items-center gap-2">
              <StatusPill status={status} />
              <span className="text-xs text-slate-400">{profile?.city || "Coimbatore"}</span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={toggleOnline}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold border transition ${
              profile?.is_online
                ? "bg-emerald-500/20 border-emerald-400/50 text-emerald-200 shadow-lg shadow-emerald-500/15"
                : "bg-white/[0.04] border-white/15 text-slate-300"
            }`}
          >
            <Power className="w-4 h-4" />
            <span>{profile?.is_online ? "Online · Accepting Jobs" : "Go Online"}</span>
          </button>

          {[
            ["jobs", "Jobs & Requests"],
            ["profile", "Onboarding & Availability"],
            ["earnings", "Earnings & Ledger"],
          ].map(([k, label]) => (
            <button
              key={k}
              type="button"
              onClick={() => setTab(k)}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition ${
                tab === k ? "glow-btn" : "bg-white/[0.04] border border-white/10 text-slate-300 hover:border-white/25"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {status !== "VERIFIED" && (
        <div className="rounded-2xl bg-amber-500/10 border border-amber-400/35 p-4 flex items-start gap-3 text-sm text-amber-100">
          <ShieldAlert className="w-5 h-5 shrink-0 text-amber-400 mt-0.5" />
          <div>
            <b>Account Verification {status}:</b> Complete your skills, Coimbatore service areas, and ID document under{" "}
            <button type="button" onClick={() => setTab("profile")} className="underline font-bold text-amber-300">
              Onboarding &amp; Availability
            </button>
            . An administrator must verify your profile before you can claim open bookings.
          </div>
        </div>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Net Earnings" value={`₹${summary.total_net_earnings || 0}`} icon={IndianRupee} accent="teal" />
        <StatCard label="Pending Settlement" value={`₹${summary.pending_settlement || 0}`} icon={Clock} accent="cyan" />
        <StatCard label="Completed Jobs" value={summary.completed_jobs || 0} icon={CheckCircle2} accent="emerald" />
        <StatCard label="Average Rating" value={`${(summary.avg_rating || 0).toFixed(1)}★`} icon={Star} accent="amber" />
      </div>

      {tab === "jobs" && (
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-extrabold text-white flex items-center gap-2">
              <BriefcaseBusiness className="w-5 h-5 text-teal-400" />
              <span>Job Feed &amp; Active Bookings ({bookings.length})</span>
            </h2>
          </div>
          {bookings.length === 0 ? (
            <div className="glass-card rounded-3xl border-dashed p-12 text-center text-sm text-slate-400">
              No job requests available right now.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {bookings.map((b) => (
                <article
                  key={b.id}
                  onClick={() => setSelectedBooking(b)}
                  className="glass-card glass-card-hover cursor-pointer rounded-2xl p-5 flex justify-between items-center gap-4"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-extrabold text-teal-300">{b.public_id}</span>
                      <span className="px-2 py-0.5 rounded-full bg-white/5 text-[10px] text-slate-300">{b.booking_type}</span>
                      <StatusPill status={b.status} />
                    </div>
                    <h3 className="font-bold text-white mt-2">{b.service}</h3>
                    <p className="text-xs text-slate-400 mt-1">{b.address}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-lg font-extrabold text-white tabular-nums">
                      ₹{Number(b.final_amount || b.estimated_amount || 0).toFixed(2)}
                    </div>
                    <div className="text-[11px] font-semibold text-teal-300 mt-1">Manage →</div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      {tab === "profile" && (
        <form onSubmit={saveOnboarding} className="glass-card rounded-3xl p-6 sm:p-8 space-y-4 text-sm max-w-3xl">
          <h2 className="text-xl font-extrabold text-white">Professional Onboarding &amp; Service Settings</h2>
          <div>
            <label className="block text-xs text-slate-300 mb-1">Bio &amp; Experience Summary</label>
            <textarea
              value={onboard.bio}
              onChange={(e) => setOnboard({ ...onboard, bio: e.target.value })}
              className="w-full bg-[#07111e] border border-white/15 rounded-xl px-3.5 py-2.5 text-white min-h-24"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs text-slate-300 mb-1">Years Experience</label>
              <input
                type="number"
                value={onboard.years_experience}
                onChange={(e) => setOnboard({ ...onboard, years_experience: Number(e.target.value) })}
                className="w-full bg-[#07111e] border border-white/15 rounded-xl px-3.5 py-2 text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-300 mb-1">Indicative Rate (₹)</label>
              <input
                type="number"
                value={onboard.hourly_rate}
                onChange={(e) => setOnboard({ ...onboard, hourly_rate: Number(e.target.value) })}
                className="w-full bg-[#07111e] border border-white/15 rounded-xl px-3.5 py-2 text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-300 mb-1">Service Radius (km)</label>
              <input
                type="number"
                value={onboard.service_radius_km}
                onChange={(e) => setOnboard({ ...onboard, service_radius_km: Number(e.target.value) })}
                className="w-full bg-[#07111e] border border-white/15 rounded-xl px-3.5 py-2 text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-slate-300 mb-1">Skills (comma separated)</label>
              <input
                value={onboard.skills}
                onChange={(e) => setOnboard({ ...onboard, skills: e.target.value })}
                className="w-full bg-[#07111e] border border-white/15 rounded-xl px-3.5 py-2 text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-300 mb-1">Coimbatore Service Areas</label>
              <input
                value={onboard.service_areas}
                onChange={(e) => setOnboard({ ...onboard, service_areas: e.target.value })}
                className="w-full bg-[#07111e] border border-white/15 rounded-xl px-3.5 py-2 text-white"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs text-slate-300 mb-2">Services Offered</label>
            <div className="flex flex-wrap gap-2">
              {services.map((s) => {
                const checked = onboard.service_ids.includes(s.id);
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() =>
                      setOnboard((prev) => ({
                        ...prev,
                        service_ids: checked
                          ? prev.service_ids.filter((id) => id !== s.id)
                          : [...prev.service_ids, s.id],
                      }))
                    }
                    className={`px-3 py-1.5 rounded-xl text-xs border transition ${
                      checked
                        ? "bg-teal-400/20 border-teal-400 text-teal-200 font-bold"
                        : "bg-[#07111e] border-white/10 text-slate-400"
                    }`}
                  >
                    {s.name}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              placeholder="Account Holder Name"
              value={onboard.bank_account_name}
              onChange={(e) => setOnboard({ ...onboard, bank_account_name: e.target.value })}
              className="bg-[#07111e] border border-white/15 rounded-xl px-3.5 py-2 text-white"
            />
            <input
              placeholder="Account Last 4 Digits"
              maxLength={4}
              value={onboard.bank_account_last4}
              onChange={(e) => setOnboard({ ...onboard, bank_account_last4: e.target.value })}
              className="bg-[#07111e] border border-white/15 rounded-xl px-3.5 py-2 text-white"
            />
            <input
              placeholder="UPI ID (e.g. name@okaxis)"
              value={onboard.upi_id}
              onChange={(e) => setOnboard({ ...onboard, upi_id: e.target.value })}
              className="bg-[#07111e] border border-white/15 rounded-xl px-3.5 py-2 text-white"
            />
          </div>

          <div className="flex flex-wrap items-center gap-4 pt-2">
            <label className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-white/15 text-xs text-slate-200 cursor-pointer hover:border-teal-400/40">
              <Upload className="w-4 h-4 text-teal-400" />
              <span>{onboard.id_document_url ? "ID Uploaded ✓" : "Upload ID Document"}</span>
              <input type="file" onChange={uploadDoc} className="hidden" />
            </label>
            <button className="glow-btn px-6 py-2.5 rounded-xl text-sm">
              Save Profile
            </button>
          </div>
        </form>
      )}

      {tab === "earnings" && (
        <section className="space-y-3">
          <h2 className="text-lg font-extrabold text-white flex items-center gap-2">
            <IndianRupee className="w-5 h-5 text-teal-400" /> Commission &amp; Settlement Ledger
          </h2>
          {!earnings?.transactions?.length ? (
            <div className="glass-card rounded-2xl border-dashed p-10 text-center text-sm text-slate-400">
              No settled or pending job earnings yet.
            </div>
          ) : (
            earnings.transactions.map((tx) => (
              <div key={tx.id} className="glass-card rounded-2xl p-4 flex justify-between items-center text-sm">
                <div>
                  <div className="font-bold text-white">Booking #{tx.booking_id}</div>
                  <div className="text-xs text-slate-400">
                    Gross ₹{tx.gross_amount.toFixed(2)} · Commission -₹{tx.platform_fee.toFixed(2)}
                  </div>
                </div>
                <div className="text-right">
                  <div className="font-extrabold text-teal-300">Net ₹{tx.net_amount.toFixed(2)}</div>
                  <StatusPill status={tx.payout_status} />
                </div>
              </div>
            ))
          )}
        </section>
      )}

      {selectedBooking && (
        <BookingDetailModal
          booking={selectedBooking}
          onClose={() => setSelectedBooking(null)}
          onUpdated={(updated) => {
            setBookings((prev) => prev.map((b) => (b.id === updated.id ? updated : b)));
            loadAll();
          }}
        />
      )}
    </main>
  );
}
