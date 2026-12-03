import React from "react";

const MMSTLogo = ({ className = "h-12 w-auto", variant = "dark" }) => {
  const isLight = variant === "light";
  const primaryText = isLight ? "text-white" : "text-slate-900 dark:text-white";
  const accentText = isLight ? "text-orange-400" : "text-[#0F4CFF] dark:text-blue-400";
  const subtitleText = isLight ? "text-blue-200/80" : "text-slate-400 dark:text-slate-400";

  return (
    <div className={`inline-flex items-center gap-3 select-none ${className}`}>
      <svg
        viewBox="0 0 52 52"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="h-full w-auto shrink-0 drop-shadow-sm"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="tbBadgeGrad" x1="0" y1="0" x2="52" y2="52" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#0F4CFF" />
            <stop offset="100%" stopColor="#4F46E5" />
          </linearGradient>
          <linearGradient id="tbArcGrad" x1="12" y1="34" x2="40" y2="20" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FF6B00" />
            <stop offset="100%" stopColor="#FBBF24" />
          </linearGradient>
        </defs>
        <rect x="2" y="2" width="48" height="48" rx="14" fill="url(#tbBadgeGrad)" />
        <path d="M13 34C17.5 21.5 34.5 21.5 39 34" stroke="url(#tbArcGrad)" strokeWidth="3.5" strokeLinecap="round" />
        <path d="M17 17H35M26 17V36" stroke="#FFFFFF" strokeWidth="3.5" strokeLinecap="round" />
        <circle cx="39" cy="14" r="3" fill="#FF6B00" />
      </svg>
      <div className="leading-none text-left">
        <span className={`block text-lg sm:text-xl font-black tracking-tight ${primaryText}`}>
          Talent<span className={accentText}>Bridge</span>
        </span>
        <span className={`mt-1 block text-[9px] font-extrabold uppercase tracking-[0.2em] ${subtitleText}`}>
          Internship Portal
        </span>
      </div>
    </div>
  );
};

export default MMSTLogo;
