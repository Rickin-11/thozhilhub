import React, { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { BriefcaseBusiness, CheckCircle2, Lock, Mail, ShieldCheck, User } from "lucide-react";
import api from "../api/client";
import { useApp } from "../context/AppContext";

export default function AuthPage() {
  const [searchParams] = useSearchParams();
  const initialMode = searchParams.get("mode") || "login";
  const initialRole = searchParams.get("role") || "customer";

  const [mode, setMode] = useState(initialMode);
  const [form, setForm] = useState({
    name: "",
    identifier: "",
    email: "",
    phone: "",
    password: "",
    role: initialRole,
    city: "Coimbatore",
    otp: "",
    new_password: "",
    referral_code: "",
  });
  const [loading, setLoading] = useState(false);
  const [otpPreview, setOtpPreview] = useState("");
  const { saveSession, notify } = useApp();
  const navigate = useNavigate();

  const submit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      if (mode === "login") {
        const res = await api.post("/api/auth/login", {
          identifier: form.identifier,
          password: form.password,
        });
        saveSession(res.data);
        notify("Welcome back to THOZHILHUB!");
        const role = res.data.user.role;
        navigate(role === "admin" ? "/admin" : role === "professional" ? "/professional" : "/customer");
      } else if (mode === "register") {
        const res = await api.post("/api/auth/register", {
          name: form.name,
          email: form.email,
          phone: form.phone || undefined,
          password: form.password,
          role: form.role,
          city: form.city,
          referral_code: form.referral_code || undefined,
        });
        saveSession(res.data);
        notify("Account created successfully!");
        navigate(res.data.user.role === "professional" ? "/professional" : "/customer");
      } else if (mode === "forgot") {
        const res = await api.post("/api/auth/forgot-password", { email: form.email });
        if (res.data.dev_otp_preview) setOtpPreview(res.data.dev_otp_preview);
        notify(res.data.message);
        setMode("reset");
      } else if (mode === "reset") {
        const res = await api.post("/api/auth/reset-password", {
          email: form.email,
          otp: form.otp,
          new_password: form.new_password,
        });
        notify(res.data.message);
        setMode("login");
      }
    } catch (err) {
      notify(err.response?.data?.error || "Authentication request failed", "error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="max-w-5xl mx-auto px-4 py-12 lg:py-16">
      <div className="glass-card rounded-3xl overflow-hidden grid grid-cols-1 lg:grid-cols-12">
        {/* Left showcase */}
        <div className="lg:col-span-5 p-8 lg:p-10 bg-gradient-to-br from-[#0b2338] via-[#071525] to-[#05101d] border-b lg:border-b-0 lg:border-r border-white/10 flex flex-col justify-between relative overflow-hidden">
          <div className="dot-grid absolute inset-0 opacity-25 pointer-events-none" />
          <div className="relative z-10 space-y-5">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-teal-400/15 border border-teal-400/30 text-[11px] font-bold uppercase tracking-widest text-teal-300">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Coimbatore Trusted Network</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-white leading-tight">
              One platform for every trusted service in Coimbatore.
            </h2>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              Sign in with your email or phone number to manage instant bookings, live quotations, real-time tracking, and INR invoices.
            </p>
          </div>

          <div className="relative z-10 space-y-3 mt-8 pt-6 border-t border-white/10 text-xs text-slate-300">
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-teal-400 shrink-0" />
              <span>bcrypt password security &amp; JWT role protection</span>
            </div>
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-teal-400 shrink-0" />
              <span>Admin-verified technicians &amp; transparent INR quotes</span>
            </div>
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-teal-400 shrink-0" />
              <span>Live Socket.IO chat &amp; arrival ETA updates</span>
            </div>
          </div>
        </div>

        {/* Right Auth Form */}
        <div className="lg:col-span-7 p-8 lg:p-10">
          <div className="flex items-center justify-between gap-4">
            <h1 className="text-3xl font-extrabold text-white">
              {mode === "login"
                ? "Sign in"
                : mode === "register"
                ? "Create account"
                : mode === "forgot"
                ? "Forgot password"
                : "Reset password"}
            </h1>
            {["login", "register"].includes(mode) && (
              <div className="flex bg-white/[0.04] border border-white/10 rounded-xl p-1 text-xs">
                <button
                  type="button"
                  onClick={() => setMode("login")}
                  className={`px-3 py-1.5 rounded-lg font-semibold transition ${
                    mode === "login" ? "bg-teal-400 text-[#031518]" : "text-slate-300"
                  }`}
                >
                  Sign in
                </button>
                <button
                  type="button"
                  onClick={() => setMode("register")}
                  className={`px-3 py-1.5 rounded-lg font-semibold transition ${
                    mode === "register" ? "bg-teal-400 text-[#031518]" : "text-slate-300"
                  }`}
                >
                  Register
                </button>
              </div>
            )}
          </div>

          {otpPreview && (
            <div className="mt-4 p-3 rounded-xl bg-teal-400/10 border border-teal-400/30 text-xs text-teal-200">
              Local Dev OTP Preview: <b className="text-white">{otpPreview}</b>
            </div>
          )}

          <form onSubmit={submit} className="space-y-4 mt-6">
            {mode === "register" && (
              <>
                <div className="grid grid-cols-2 gap-3">
                  {[
                    ["customer", "Customer", "Book services", User],
                    ["professional", "Professional", "Offer skills", BriefcaseBusiness],
                  ].map(([val, label, sub, Icon]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setForm({ ...form, role: val })}
                      className={`text-left p-3.5 rounded-2xl border transition flex items-start gap-3 ${
                        form.role === val
                          ? "bg-teal-400/15 border-teal-400/60 text-white"
                          : "bg-white/[0.02] border-white/10 text-slate-400 hover:border-white/25"
                      }`}
                    >
                      <Icon className={`w-4 h-4 mt-0.5 ${form.role === val ? "text-teal-300" : "text-slate-500"}`} />
                      <div>
                        <div className="text-xs font-bold">{label}</div>
                        <div className="text-[11px] opacity-75">{sub}</div>
                      </div>
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">Full Name</label>
                    <input
                      required
                      value={form.name}
                      onChange={(e) => setForm({ ...form, name: e.target.value })}
                      className="w-full rounded-xl bg-[#07111e] border border-white/15 px-3.5 py-2.5 text-sm text-white outline-none focus:border-teal-400"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">Phone (optional)</label>
                    <input
                      value={form.phone}
                      placeholder="+91..."
                      onChange={(e) => setForm({ ...form, phone: e.target.value })}
                      className="w-full rounded-xl bg-[#07111e] border border-white/15 px-3.5 py-2.5 text-sm text-white outline-none focus:border-teal-400"
                    />
                  </div>
                </div>
              </>
            )}

            {mode === "login" ? (
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Email or Phone</label>
                <div className="flex items-center gap-2 rounded-xl bg-[#07111e] border border-white/15 px-3.5 focus-within:border-teal-400">
                  <Mail className="w-4 h-4 text-slate-400" />
                  <input
                    required
                    placeholder="you@example.com or +91..."
                    value={form.identifier}
                    onChange={(e) => setForm({ ...form, identifier: e.target.value })}
                    className="w-full bg-transparent py-2.5 text-sm text-white outline-none"
                  />
                </div>
              </div>
            ) : (
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Email</label>
                <input
                  type="email"
                  required
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  className="w-full rounded-xl bg-[#07111e] border border-white/15 px-3.5 py-2.5 text-sm text-white outline-none focus:border-teal-400"
                />
              </div>
            )}

            {(mode === "login" || mode === "register") && (
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Password (min 8 chars)</label>
                <div className="flex items-center gap-2 rounded-xl bg-[#07111e] border border-white/15 px-3.5 focus-within:border-teal-400">
                  <Lock className="w-4 h-4 text-slate-400" />
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={form.password}
                    onChange={(e) => setForm({ ...form, password: e.target.value })}
                    className="w-full bg-transparent py-2.5 text-sm text-white outline-none"
                  />
                </div>
              </div>
            )}

            {mode === "register" && (
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Referral Code (optional)</label>
                <input
                  value={form.referral_code}
                  onChange={(e) => setForm({ ...form, referral_code: e.target.value })}
                  placeholder="e.g. THCBE001"
                  className="w-full rounded-xl bg-[#07111e] border border-white/15 px-3.5 py-2.5 text-sm text-white outline-none focus:border-teal-400"
                />
              </div>
            )}

            {mode === "reset" && (
              <>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">6-digit Reset OTP</label>
                  <input
                    required
                    value={form.otp}
                    onChange={(e) => setForm({ ...form, otp: e.target.value })}
                    className="w-full rounded-xl bg-[#07111e] border border-white/15 px-3.5 py-2.5 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">New Password</label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={form.new_password}
                    onChange={(e) => setForm({ ...form, new_password: e.target.value })}
                    className="w-full rounded-xl bg-[#07111e] border border-white/15 px-3.5 py-2.5 text-sm text-white"
                  />
                </div>
              </>
            )}

            <button
              disabled={loading}
              className="glow-btn w-full py-3 rounded-xl text-sm disabled:opacity-60"
            >
              {loading
                ? "Please wait..."
                : mode === "login"
                ? "Sign in"
                : mode === "register"
                ? "Create account"
                : mode === "forgot"
                ? "Send Reset Code"
                : "Reset Password"}
            </button>
          </form>

          <div className="mt-5 flex flex-wrap justify-between gap-2 text-xs text-slate-400">
            {mode === "login" ? (
              <>
                <button type="button" onClick={() => setMode("register")} className="text-teal-300 hover:underline">
                  New here? Create an account
                </button>
                <button type="button" onClick={() => setMode("forgot")} className="hover:text-white">
                  Forgot password?
                </button>
              </>
            ) : (
              <button type="button" onClick={() => setMode("login")} className="text-teal-300 hover:underline">
                Back to Sign in
              </button>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}
