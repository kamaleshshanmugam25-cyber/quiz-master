import React from "react";

/**
 * Compact inline page intro header for admin screens (non-sticky, sits inside <main>).
 * Renders an icon, title, and subtitle on the left, paired with page-level actions on the right.
 */
export default function AdminPageHeader({
  icon = null,
  title,
  subtitle = "",
  badge = "",
  className = "",
  children = null,
}) {
  return (
    <div
      className={`flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pl-12 md:pl-0 ${className}`}
    >
      <div className="flex items-center gap-3 min-w-0">
        {icon && (
          <div className="w-9 h-9 rounded-xl bg-[#E6F7FA] border border-[#0194B4]/25 flex items-center justify-center text-[#0194B4] shrink-0 shadow-xs">
            {icon}
          </div>
        )}
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base md:text-lg font-black text-[#172B3A] tracking-tight truncate leading-tight">
              {title}
            </h2>
            {badge && (
              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase tracking-wider bg-[#E6F7FA] text-[#01738D] border border-[#98E8DE]">
                {badge}
              </span>
            )}
          </div>
          {subtitle && (
            <p className="text-xs font-medium text-[#64748B] truncate mt-0.5">
              {subtitle}
            </p>
          )}
        </div>
      </div>

      {children && (
        <div className="flex flex-wrap items-center gap-2 sm:justify-end flex-shrink-0">
          {children}
        </div>
      )}
    </div>
  );
}
