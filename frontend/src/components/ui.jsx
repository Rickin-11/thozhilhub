import React from "react";
import {
  BriefcaseBusiness,
  Car,
  GraduationCap,
  Home,
  Sparkles,
  Wrench,
} from "lucide-react";

const CATEGORY_STYLES = {
  "home-services": {
    icon: Home,
    bg: "from-teal-400/20 to-cyan-500/10 border-teal-400/30 text-teal-300",
  },
  automotive: {
    icon: Car,
    bg: "from-amber-400/20 to-orange-500/10 border-amber-400/30 text-amber-300",
  },
  "personal-services": {
    icon: Sparkles,
    bg: "from-rose-400/20 to-pink-500/10 border-rose-400/30 text-rose-300",
  },
  education: {
    icon: GraduationCap,
    bg: "from-indigo-400/20 to-violet-500/10 border-indigo-400/30 text-indigo-300",
  },
  "other-services": {
    icon: BriefcaseBusiness,
    bg: "from-emerald-400/20 to-teal-500/10 border-emerald-400/30 text-emerald-300",
  },
};

export function CategoryBadge({ slug, className = "w-11 h-11" }) {
  const entry = CATEGORY_STYLES[slug] || {
    icon: Wrench,
    bg: "from-cyan-400/20 to-teal-500/10 border-cyan-400/30 text-cyan-300",
  };
  const Icon = entry.icon;
  return (
    <div
      className={`${className} rounded-xl bg-gradient-to-br ${entry.bg} border grid place-items-center shrink-0`}
    >
      <Icon className="w-5 h-5" />
    </div>
  );
}

const AVATAR_GRADIENTS = [
  "from-teal-400 to-cyan-500",
  "from-sky-400 to-indigo-500",
  "from-emerald-400 to-teal-500",
  "from-amber-400 to-orange-500",
  "from-rose-400 to-pink-500",
];

export function AvatarBadge({ name = "User", size = "md", online }) {
  const initials = name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join("");
  const idx = name.split("").reduce((acc, ch) => acc + ch.charCodeAt(0), 0) % AVATAR_GRADIENTS.length;
  const dims = size === "lg" ? "w-14 h-14 text-lg" : size === "sm" ? "w-8 h-8 text-xs" : "w-11 h-11 text-sm";

  return (
    <div className="relative shrink-0">
      <div
        className={`${dims} rounded-2xl bg-gradient-to-br ${AVATAR_GRADIENTS[idx]} text-[#041414] font-extrabold grid place-items-center shadow-lg`}
      >
        {initials || "TH"}
      </div>
      {typeof online === "boolean" && (
        <span
          className={`absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full border-2 border-[#091525] ${
            online ? "bg-emerald-400" : "bg-slate-500"
          }`}
          title={online ? "Online" : "Offline"}
        />
      )}
    </div>
  );
}

const STATUS_TONES = {
  REQUESTED: "bg-sky-400/15 text-sky-300 border-sky-400/30",
  SEARCHING: "bg-indigo-400/15 text-indigo-300 border-indigo-400/30",
  ACCEPTED: "bg-cyan-400/15 text-cyan-300 border-cyan-400/30",
  ON_THE_WAY: "bg-amber-400/15 text-amber-300 border-amber-400/30",
  ARRIVED: "bg-amber-400/20 text-amber-200 border-amber-400/40",
  IN_PROGRESS: "bg-teal-400/20 text-teal-200 border-teal-400/40",
  COMPLETED: "bg-emerald-400/15 text-emerald-300 border-emerald-400/30",
  PAID: "bg-emerald-500/20 text-emerald-200 border-emerald-400/40",
  VERIFIED: "bg-emerald-400/15 text-emerald-300 border-emerald-400/30",
  PENDING: "bg-amber-400/15 text-amber-300 border-amber-400/30",
  CANCELLED: "bg-rose-400/15 text-rose-300 border-rose-400/30",
  REJECTED: "bg-rose-400/15 text-rose-300 border-rose-400/30",
  DISPUTED: "bg-orange-400/15 text-orange-300 border-orange-400/30",
  REFUNDED: "bg-purple-400/15 text-purple-300 border-purple-400/30",
  SUSPENDED: "bg-rose-500/20 text-rose-200 border-rose-400/40",
};

export function StatusPill({ status }) {
  const tone = STATUS_TONES[status] || "bg-white/10 text-slate-200 border-white/15";
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${tone}`}>
      {String(status || "").replaceAll("_", " ")}
    </span>
  );
}

export function StatCard({ label, value, icon: Icon, accent = "teal", subtitle }) {
  const accentMap = {
    teal: "from-teal-400/20 to-transparent border-t-teal-400/60 text-teal-300",
    cyan: "from-cyan-400/20 to-transparent border-t-cyan-400/60 text-cyan-300",
    amber: "from-amber-400/20 to-transparent border-t-amber-400/60 text-amber-300",
    emerald: "from-emerald-400/20 to-transparent border-t-emerald-400/60 text-emerald-300",
    indigo: "from-indigo-400/20 to-transparent border-t-indigo-400/60 text-indigo-300",
  };
  const cls = accentMap[accent] || accentMap.teal;
  return (
    <div className={`glass-card rounded-2xl p-5 border-t-2 bg-gradient-to-b ${cls.split(" ").slice(0, 2).join(" ")}`}>
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-slate-400">{label}</span>
        {Icon && <Icon className={`w-4 h-4 ${cls.split(" ").pop()}`} />}
      </div>
      <div className="text-2xl sm:text-3xl font-extrabold text-white mt-2 tabular-nums">{value}</div>
      {subtitle && <div className="text-[11px] text-slate-400 mt-1">{subtitle}</div>}
    </div>
  );
}
