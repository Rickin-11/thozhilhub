import React, { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  Bell,
  CheckCheck,
  Globe,
  LogOut,
  MapPin,
  Menu,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";
import api from "../api/client";
import { useApp } from "../context/AppContext";
import { COIMBATORE_AREAS } from "../i18n";
import { AvatarBadge } from "./ui";

export function Navbar() {
  const {
    user,
    logout,
    lang,
    toggleLanguage,
    area,
    changeArea,
    t,
    banner,
    notifications,
    unreadCount,
    refreshNotifications,
  } = useApp();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  const markAllRead = async () => {
    try {
      await api.post("/api/notifications/read-all");
      refreshNotifications();
    } catch {
      // ignore
    }
  };

  const navItems = [
    { to: "/", label: t.navHome },
    { to: "/discover", label: t.navServices },
  ];
  if (user?.role === "customer") navItems.push({ to: "/customer", label: t.navCustomer });
  if (user?.role === "professional") navItems.push({ to: "/professional", label: t.navPro });
  if (user?.role === "admin") navItems.push({ to: "/admin", label: t.navAdmin });

  const isActive = (path) => location.pathname === path;

  return (
    <div className="sticky top-0 z-40">
      {banner && (
        <div className="bg-gradient-to-r from-teal-500/20 via-cyan-500/15 to-emerald-500/20 border-b border-teal-400/25 text-center text-xs sm:text-sm py-1.5 px-4 text-teal-200 flex items-center justify-center gap-2">
          <Sparkles className="w-3.5 h-3.5 text-teal-300 shrink-0" />
          <span>{banner}</span>
        </div>
      )}
      <header className="backdrop-blur-xl bg-[#040b14]/80 border-b border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-18 flex items-center justify-between gap-3">
          <div className="flex items-center gap-4">
            <Link to="/" className="flex items-center gap-3 group">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-teal-400/20 to-cyan-500/10 border border-teal-400/30 p-1.5 grid place-items-center shadow-lg shadow-teal-500/10 group-hover:border-teal-300/60 transition">
                <img src="/logo.png" alt="THOZHILHUB" className="w-full h-full object-contain" />
              </div>
              <div>
                <span className="font-extrabold tracking-tight text-white text-lg">THOZHILHUB</span>
                <div className="flex items-center gap-1.5 text-[10px] font-semibold text-teal-300 leading-none">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  <span className="hidden sm:inline">Coimbatore · INR</span>
                </div>
              </div>
            </Link>

            <div className="hidden md:flex items-center gap-2 bg-white/[0.04] hover:bg-white/[0.07] border border-white/10 rounded-xl px-3 py-1.5 text-xs text-slate-200 transition">
              <MapPin className="w-3.5 h-3.5 text-teal-400" />
              <select
                aria-label="Coimbatore area"
                value={area}
                onChange={(e) => changeArea(e.target.value)}
                className="bg-transparent outline-none text-slate-100 cursor-pointer font-medium"
              >
                {COIMBATORE_AREAS.map((a) => (
                  <option key={a} value={a} className="bg-[#091525] text-white">
                    {a}, Coimbatore
                  </option>
                ))}
              </select>
            </div>
          </div>

          <nav className="hidden lg:flex items-center gap-1 bg-white/[0.03] border border-white/10 rounded-full p-1">
            {navItems.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className={`px-4 py-1.5 rounded-full text-xs font-semibold transition ${
                  isActive(item.to)
                    ? "bg-gradient-to-r from-teal-400 to-cyan-400 text-[#031518] shadow-md shadow-teal-500/25"
                    : "text-slate-300 hover:text-white hover:bg-white/5"
                }`}
              >
                {item.label}
              </Link>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleLanguage}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/[0.04] border border-white/10 text-xs font-semibold text-slate-200 hover:border-teal-400/40 transition"
              title="Switch English / Tamil"
            >
              <Globe className="w-3.5 h-3.5 text-teal-400" />
              <span>{lang === "en" ? "EN | தமிழ்" : "தமிழ் | EN"}</span>
            </button>

            {user ? (
              <>
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => {
                      setNotifOpen(!notifOpen);
                      refreshNotifications();
                    }}
                    className="relative p-2 rounded-xl bg-white/[0.04] border border-white/10 text-slate-200 hover:border-teal-400/40 transition"
                    aria-label="Notifications"
                  >
                    <Bell className="w-4 h-4" />
                    {unreadCount > 0 && (
                      <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-teal-400 text-[#031518] text-[10px] font-extrabold grid place-items-center shadow-lg shadow-teal-400/50">
                        {unreadCount > 9 ? "9+" : unreadCount}
                      </span>
                    )}
                  </button>
                  {notifOpen && (
                    <div className="glass-card absolute right-0 mt-2 w-80 max-h-96 overflow-y-auto rounded-2xl p-3.5 z-50">
                      <div className="flex items-center justify-between pb-2.5 mb-2.5 border-b border-white/10">
                        <span className="text-sm font-bold text-white">Notifications</span>
                        <button
                          type="button"
                          onClick={markAllRead}
                          className="text-xs text-teal-300 hover:underline flex items-center gap-1"
                        >
                          <CheckCheck className="w-3.5 h-3.5" /> Mark all read
                        </button>
                      </div>
                      {notifications.length === 0 ? (
                        <p className="text-xs text-slate-400 py-5 text-center">You&apos;re all caught up.</p>
                      ) : (
                        <div className="space-y-2">
                          {notifications.slice(0, 10).map((n) => (
                            <div
                              key={n.id}
                              className={`p-2.5 rounded-xl text-xs border transition ${
                                n.is_read
                                  ? "bg-white/[0.02] border-white/5 text-slate-400"
                                  : "bg-teal-400/10 border-teal-400/30 text-slate-100"
                              }`}
                            >
                              <div className="font-bold text-white">{n.title}</div>
                              <div className="mt-0.5 leading-relaxed">{n.message}</div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                <div className="hidden sm:flex items-center gap-2 pl-1 pr-2 py-1 rounded-full bg-white/[0.04] border border-white/10">
                  <AvatarBadge name={user.name} size="sm" />
                  <span className="text-xs font-semibold text-white max-w-24 truncate">{user.name}</span>
                  <button
                    type="button"
                    onClick={() => {
                      logout();
                      navigate("/");
                    }}
                    className="p-1.5 rounded-full text-slate-400 hover:text-rose-300 hover:bg-white/5 transition"
                    title={t.signOut}
                    aria-label={t.signOut}
                  >
                    <LogOut className="w-3.5 h-3.5" />
                  </button>
                </div>
              </>
            ) : (
              <div className="hidden sm:flex items-center gap-2">
                <Link
                  to="/auth?mode=login"
                  className="px-3.5 py-2 rounded-xl text-xs font-semibold text-slate-200 hover:text-white hover:bg-white/5 transition"
                >
                  {t.signIn}
                </Link>
                <Link
                  to="/auth?mode=register"
                  className="glow-btn px-4 py-2 rounded-xl text-xs"
                >
                  {t.register}
                </Link>
              </div>
            )}

            <button
              type="button"
              onClick={() => setMobileOpen(!mobileOpen)}
              className="lg:hidden p-2 rounded-xl bg-white/[0.04] border border-white/10 text-white"
              aria-label="Toggle Menu"
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {mobileOpen && (
          <div className="lg:hidden border-t border-white/10 bg-[#060f1c]/95 backdrop-blur-xl px-4 py-4 space-y-2">
            {navItems.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setMobileOpen(false)}
                className={`block px-3.5 py-2.5 rounded-xl text-sm font-semibold ${
                  isActive(item.to) ? "bg-teal-400/15 text-teal-300" : "text-slate-200 hover:bg-white/5"
                }`}
              >
                {item.label}
              </Link>
            ))}
            {user ? (
              <button
                type="button"
                onClick={() => {
                  logout();
                  setMobileOpen(false);
                  navigate("/");
                }}
                className="w-full text-left px-3.5 py-2.5 rounded-xl text-sm font-semibold text-rose-300 hover:bg-white/5"
              >
                {t.signOut}
              </button>
            ) : (
              <div className="flex gap-2 pt-2">
                <Link
                  to="/auth?mode=login"
                  onClick={() => setMobileOpen(false)}
                  className="flex-1 text-center py-2.5 rounded-xl border border-white/15 text-sm font-semibold text-white"
                >
                  {t.signIn}
                </Link>
                <Link
                  to="/auth?mode=register"
                  onClick={() => setMobileOpen(false)}
                  className="glow-btn flex-1 text-center py-2.5 rounded-xl text-sm"
                >
                  {t.register}
                </Link>
              </div>
            )}
          </div>
        )}
      </header>
    </div>
  );
}

export function ToastStack() {
  const { toasts, dismissToast } = useApp();
  if (!toasts.length) return null;
  return (
    <div className="fixed right-4 bottom-4 z-50 space-y-2.5 max-w-sm">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          onClick={() => dismissToast(toast.id)}
          className={`cursor-pointer rounded-2xl px-4 py-3 text-sm font-medium shadow-2xl border backdrop-blur-xl transition ${
            toast.type === "error"
              ? "bg-rose-950/90 border-rose-400/40 text-rose-100"
              : "bg-[#092429]/95 border-teal-400/40 text-teal-100"
          }`}
        >
          {toast.message}
        </div>
      ))}
    </div>
  );
}

export function Footer() {
  return (
    <footer className="border-t border-white/10 bg-[#030811] mt-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-10 text-sm">
        <div className="space-y-3">
          <div className="flex items-center gap-2.5 font-extrabold text-white text-lg">
            <img src="/logo.png" alt="" className="w-8 h-8 object-contain rounded-lg" />
            <span>THOZHILHUB</span>
          </div>
          <p className="text-slate-400 leading-relaxed text-xs">
            Local Services. One Platform. Connecting Coimbatore households with background-verified technicians, tutors, and everyday experts.
          </p>
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-teal-400/10 border border-teal-400/20 text-teal-300 text-xs font-semibold">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>INR Pricing · Verified Escrow</span>
          </div>
        </div>

        <div>
          <h4 className="font-bold text-white mb-3 text-xs uppercase tracking-wider text-slate-300">Platform</h4>
          <ul className="space-y-2.5 text-slate-400 text-xs">
            <li><Link to="/discover" className="hover:text-teal-300 transition">Browse Services</Link></li>
            <li><Link to="/auth?mode=register" className="hover:text-teal-300 transition">Customer Registration</Link></li>
            <li><Link to="/auth?mode=register&role=professional" className="hover:text-teal-300 transition">Become a Professional</Link></li>
          </ul>
        </div>

        <div>
          <h4 className="font-bold text-white mb-3 text-xs uppercase tracking-wider text-slate-300">Coimbatore Zones</h4>
          <ul className="space-y-2.5 text-slate-400 text-xs">
            <li>RS Puram &amp; Race Course</li>
            <li>Gandhipuram &amp; Saibaba Colony</li>
            <li>Peelamedu &amp; Saravanampatti</li>
            <li>Vadavalli &amp; Singanallur</li>
          </ul>
        </div>

        <div>
          <h4 className="font-bold text-white mb-3 text-xs uppercase tracking-wider text-slate-300">Support</h4>
          <p className="text-slate-300 text-xs">support@tholizhub.local</p>
          <p className="text-slate-400 text-xs mt-1">+91-422-4001234</p>
          <p className="text-[11px] text-slate-500 mt-5">
            © {new Date().getFullYear()} THOZHILHUB Marketplace · Coimbatore, Tamil Nadu
          </p>
        </div>
      </div>
    </footer>
  );
}
