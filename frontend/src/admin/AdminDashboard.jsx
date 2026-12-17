import React, { useEffect, useState } from "react";
import {
  Activity,
  BriefcaseBusiness,
  Check,
  ClipboardList,
  IndianRupee,
  ShieldCheck,
  Users,
  XCircle,
} from "lucide-react";
import api from "../api/client";
import { AvatarBadge, StatCard, StatusPill } from "../components/ui";
import { useApp } from "../context/AppContext";

export default function AdminDashboard() {
  const { categories, services, refreshCatalog, notify } = useApp();
  const [tab, setTab] = useState("overview");
  const [overview, setOverview] = useState(null);
  const [users, setUsers] = useState([]);
  const [pros, setPros] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [disputes, setDisputes] = useState([]);
  const [reports, setReports] = useState(null);
  const [auditLogs, setAuditLogs] = useState([]);
  const [commissionPct, setCommissionPct] = useState("10.0");
  const [promoBanner, setPromoBanner] = useState("");
  const [newCat, setNewCat] = useState({ name: "", name_ta: "", description: "" });
  const [newSvc, setNewSvc] = useState({ name: "", category_id: "", base_price: 399 });

  const loadAll = async () => {
    try {
      const [ov, us, pr, bk, dp, rp, st, al] = await Promise.all([
        api.get("/api/admin/dashboard"),
        api.get("/api/admin/users"),
        api.get("/api/admin/professionals"),
        api.get("/api/admin/bookings"),
        api.get("/api/admin/disputes"),
        api.get("/api/admin/reports"),
        api.get("/api/admin/settings"),
        api.get("/api/admin/audit-logs"),
      ]);
      setOverview(ov.data);
      setUsers(us.data || []);
      setPros(pr.data || []);
      setBookings(bk.data || []);
      setDisputes(dp.data || []);
      setReports(rp.data);
      setAuditLogs(al.data || []);
      const commSetting = (st.data || []).find((s) => s.key === "commission_percent");
      const bannerSetting = (st.data || []).find((s) => s.key === "promo_banner");
      if (commSetting) setCommissionPct(commSetting.value);
      if (bannerSetting) setPromoBanner(bannerSetting.value);
    } catch {
      notify("Unable to load admin console", "error");
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const verifyPro = async (proId, status) => {
    try {
      await api.put(`/api/admin/professionals/${proId}/verify`, { status });
      notify(`Professional marked ${status}`);
      loadAll();
    } catch (err) {
      notify(err.response?.data?.error || "Verification update failed", "error");
    }
  };

  const toggleUserActive = async (u) => {
    await api.patch(`/api/admin/users/${u.id}`, { active: !u.active });
    notify(`User ${!u.active ? "reactivated" : "suspended"}`);
    loadAll();
  };

  const saveSettings = async (e) => {
    e.preventDefault();
    await api.put("/api/admin/settings", {
      commission_percent: commissionPct,
      promo_banner: promoBanner,
    });
    refreshCatalog();
    notify("Platform settings saved");
  };

  const createCategory = async (e) => {
    e.preventDefault();
    await api.post("/api/categories", newCat);
    setNewCat({ name: "", name_ta: "", description: "" });
    refreshCatalog();
    notify("Service category created");
  };

  const createService = async (e) => {
    e.preventDefault();
    await api.post("/api/services", newSvc);
    setNewSvc({ name: "", category_id: "", base_price: 399 });
    refreshCatalog();
    notify("Service added");
  };

  const settleEarning = async (earningId) => {
    await api.post(`/api/admin/earnings/${earningId}/settle`, {});
    notify("Professional payout marked SETTLED");
    loadAll();
  };

  const resolveDispute = async (disputeId) => {
    await api.patch(`/api/admin/disputes/${disputeId}`, {
      status: "RESOLVED",
      resolution_notes: "Resolved by THOZHILHUB Admin",
    });
    notify("Dispute resolved");
    loadAll();
  };

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="glass-card rounded-3xl p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-teal-300 flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4" /> Admin Control Plane
          </p>
          <h1 className="text-3xl font-extrabold text-white mt-1">THOZHILHUB Operations</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          {[
            ["overview", "Overview & Settings"],
            ["professionals", "Verify Pros"],
            ["users", "Users"],
            ["catalog", "Categories & Services"],
            ["finance", "Finance & Disputes"],
            ["audit", "Audit Logs"],
          ].map(([k, label]) => (
            <button
              key={k}
              type="button"
              onClick={() => setTab(k)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition ${
                tab === k ? "glow-btn" : "bg-white/[0.04] border border-white/10 text-slate-300 hover:border-white/25"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {overview && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
          <StatCard label="Customers" value={overview.customers} icon={Users} accent="cyan" />
          <StatCard label="Professionals" value={overview.professionals} icon={BriefcaseBusiness} accent="teal" />
          <StatCard label="Pending Verify" value={overview.pending_verifications} icon={Activity} accent="amber" />
          <StatCard label="Bookings" value={overview.bookings} icon={ClipboardList} accent="indigo" />
          <StatCard label="Gross Value" value={`₹${overview.gross_booking_value}`} icon={IndianRupee} accent="emerald" />
          <StatCard label="Commission Rev" value={`₹${overview.platform_revenue}`} icon={IndianRupee} accent="teal" />
        </div>
      )}

      {tab === "overview" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <form onSubmit={saveSettings} className="glass-card rounded-3xl p-6 space-y-4 text-sm">
            <h2 className="text-lg font-extrabold text-white">Platform Commission &amp; Banner</h2>
            <div>
              <label className="block text-xs text-slate-300 mb-1">Commission Percentage (%)</label>
              <input
                type="number"
                step="0.5"
                value={commissionPct}
                onChange={(e) => setCommissionPct(e.target.value)}
                className="w-full bg-[#07111e] border border-white/15 rounded-xl px-3.5 py-2 text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-300 mb-1">Promotional Banner</label>
              <input
                value={promoBanner}
                onChange={(e) => setPromoBanner(e.target.value)}
                className="w-full bg-[#07111e] border border-white/15 rounded-xl px-3.5 py-2 text-white"
              />
            </div>
            <button className="glow-btn px-5 py-2.5 rounded-xl text-sm">
              Save Settings
            </button>
          </form>

          <div className="glass-card rounded-3xl p-6 space-y-3">
            <h2 className="text-lg font-extrabold text-white">Recent Platform Bookings ({bookings.length})</h2>
            <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
              {bookings.slice(0, 10).map((b) => (
                <div key={b.id} className="p-3 rounded-xl bg-[#07111e] border border-white/5 flex justify-between items-center text-xs">
                  <div>
                    <b className="text-white">{b.public_id}</b> · <span className="text-slate-300">{b.service}</span>
                  </div>
                  <StatusPill status={b.status} />
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === "professionals" && (
        <div className="space-y-3">
          {pros.map((p) => (
            <div key={p.id} className="glass-card rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <AvatarBadge name={p.name} online={p.is_online} />
                <div>
                  <div className="flex items-center gap-2 font-bold text-white">
                    <span>{p.name}</span>
                    <StatusPill status={p.verification_status} />
                  </div>
                  <div className="text-xs text-slate-400 mt-1">
                    {p.email} · {(p.skills || []).join(", ")} · Areas: {(p.service_areas || []).join(", ")}
                  </div>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => verifyPro(p.id, "VERIFIED")}
                  className="flex items-center gap-1 px-3.5 py-1.5 rounded-xl bg-emerald-400 text-[#031518] text-xs font-bold"
                >
                  <Check className="w-3.5 h-3.5" /> Approve
                </button>
                <button
                  type="button"
                  onClick={() => verifyPro(p.id, "REJECTED")}
                  className="flex items-center gap-1 px-3.5 py-1.5 rounded-xl border border-rose-400/40 text-rose-300 text-xs font-bold"
                >
                  <XCircle className="w-3.5 h-3.5" /> Reject
                </button>
                <button
                  type="button"
                  onClick={() => verifyPro(p.id, "SUSPENDED")}
                  className="px-3.5 py-1.5 rounded-xl border border-amber-400/40 text-amber-300 text-xs font-bold"
                >
                  Suspend
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === "users" && (
        <div className="space-y-2.5">
          {users.map((u) => (
            <div key={u.id} className="glass-card rounded-2xl p-4 flex items-center justify-between text-sm">
              <div className="flex items-center gap-3">
                <AvatarBadge name={u.name} size="sm" />
                <div>
                  <div className="font-bold text-white">
                    {u.name} <span className="text-xs text-teal-300 uppercase ml-1.5">{u.role}</span>
                  </div>
                  <div className="text-xs text-slate-400">{u.email} · {u.phone || "No phone"}</div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => toggleUserActive(u)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold ${
                  u.active ? "border border-rose-400/40 text-rose-300" : "bg-emerald-400 text-[#031518]"
                }`}
              >
                {u.active ? "Suspend" : "Reactivate"}
              </button>
            </div>
          ))}
        </div>
      )}

      {tab === "catalog" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <form onSubmit={createCategory} className="glass-card rounded-3xl p-6 space-y-3.5 text-sm">
            <h2 className="text-lg font-extrabold text-white">Add Dynamic Category</h2>
            <input
              required
              placeholder="Category Name (English)"
              value={newCat.name}
              onChange={(e) => setNewCat({ ...newCat, name: e.target.value })}
              className="w-full bg-[#07111e] border border-white/15 rounded-xl px-3.5 py-2.5 text-white"
            />
            <input
              placeholder="Category Name (Tamil)"
              value={newCat.name_ta}
              onChange={(e) => setNewCat({ ...newCat, name_ta: e.target.value })}
              className="w-full bg-[#07111e] border border-white/15 rounded-xl px-3.5 py-2.5 text-white"
            />
            <button className="glow-btn px-5 py-2.5 rounded-xl text-sm">Add Category</button>
          </form>

          <form onSubmit={createService} className="glass-card rounded-3xl p-6 space-y-3.5 text-sm">
            <h2 className="text-lg font-extrabold text-white">Add Service</h2>
            <select
              required
              value={newSvc.category_id}
              onChange={(e) => setNewSvc({ ...newSvc, category_id: e.target.value })}
              className="w-full bg-[#07111e] border border-white/15 rounded-xl px-3.5 py-2.5 text-white"
            >
              <option value="">Select Category...</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
            <input
              required
              placeholder="Service Name"
              value={newSvc.name}
              onChange={(e) => setNewSvc({ ...newSvc, name: e.target.value })}
              className="w-full bg-[#07111e] border border-white/15 rounded-xl px-3.5 py-2.5 text-white"
            />
            <input
              type="number"
              required
              placeholder="Base Price (₹)"
              value={newSvc.base_price}
              onChange={(e) => setNewSvc({ ...newSvc, base_price: Number(e.target.value) })}
              className="w-full bg-[#07111e] border border-white/15 rounded-xl px-3.5 py-2.5 text-white"
            />
            <button className="glow-btn px-5 py-2.5 rounded-xl text-sm">Add Service</button>
            <p className="text-xs text-slate-400">Active services in catalog: {services.length}</p>
          </form>
        </div>
      )}

      {tab === "finance" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="glass-card rounded-3xl p-6 space-y-3">
            <h2 className="text-lg font-extrabold text-white">Professional Payout Ledger</h2>
            {(reports?.earnings || []).map((e) => (
              <div key={e.id} className="p-3.5 rounded-xl bg-[#07111e] border border-white/5 flex justify-between items-center text-xs">
                <div>
                  <b className="text-white">Pro #{e.professional_id} · Booking #{e.booking_id}</b>
                  <div className="text-slate-400 mt-0.5">
                    Net ₹{e.net_amount} (Fee ₹{e.platform_fee})
                  </div>
                </div>
                {e.payout_status === "PENDING" ? (
                  <button
                    type="button"
                    onClick={() => settleEarning(e.id)}
                    className="glow-btn px-3 py-1.5 rounded-lg"
                  >
                    Mark Settled
                  </button>
                ) : (
                  <StatusPill status={e.payout_status} />
                )}
              </div>
            ))}
          </div>

          <div className="glass-card rounded-3xl p-6 space-y-3">
            <h2 className="text-lg font-extrabold text-white">Disputes ({disputes.length})</h2>
            {disputes.map((d) => (
              <div key={d.id} className="p-3.5 rounded-xl bg-[#07111e] border border-white/5 flex justify-between items-center text-xs">
                <div>
                  <b className="text-white">Booking #{d.booking_id}: {d.reason}</b>
                  <div className="text-slate-400 mt-0.5">{d.description}</div>
                </div>
                {d.status !== "RESOLVED" ? (
                  <button
                    type="button"
                    onClick={() => resolveDispute(d.id)}
                    className="px-3 py-1.5 rounded-lg bg-amber-400 text-[#031518] font-bold"
                  >
                    Resolve
                  </button>
                ) : (
                  <StatusPill status="RESOLVED" />
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === "audit" && (
        <div className="glass-card rounded-3xl p-6 space-y-2 max-h-[500px] overflow-y-auto">
          {auditLogs.map((a) => (
            <div key={a.id} className="p-3 rounded-xl bg-[#07111e] text-xs flex justify-between text-slate-300">
              <span>
                <b className="text-teal-300">{a.action}</b> · {a.entity_type} #{a.entity_id || "—"}
              </span>
              <span className="text-slate-500">{new Date(a.created_at).toLocaleString()}</span>
            </div>
          ))}
        </div>
      )}
    </main>
  );
}
