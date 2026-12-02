import React from "react";
import { Loader2 } from "lucide-react";

const VARIANT_CLASSES = {
  primary:
    "bg-[#0194B4] text-white border border-transparent hover:bg-[#F4BE38] hover:text-black hover:border-[#F4BE38] hover:-translate-y-0.5 hover:shadow-[0_6px_16px_rgba(244,190,56,0.35)] active:bg-black active:text-[#F4BE38] active:border-black active:scale-[0.97]",
  secondary:
    "bg-white text-[#0194B4] border border-[#0194B4] hover:bg-[#F4BE38] hover:text-black hover:border-[#F4BE38] hover:-translate-y-0.5 hover:shadow-[0_6px_16px_rgba(244,190,56,0.35)] active:bg-black active:text-[#F4BE38] active:border-black active:scale-[0.97]",
  gold:
    "bg-[#F4BE38] text-black border border-[#F4BE38] hover:bg-[#0194B4] hover:text-white hover:border-[#0194B4] hover:-translate-y-0.5 hover:shadow-[0_6px_16px_rgba(1,148,180,0.28)] active:bg-black active:text-[#F4BE38] active:border-black active:scale-[0.97]",
  danger:
    "bg-[#DC2626] text-white border border-transparent hover:bg-[#B91C1C] hover:-translate-y-0.5 hover:shadow-[0_6px_16px_rgba(220,38,38,0.28)] active:bg-[#991B1B] active:scale-[0.97]",
  ghost:
    "bg-transparent text-[#64748B] border border-transparent hover:bg-[#F4BE38] hover:text-black hover:-translate-y-0.5 active:bg-black active:text-[#F4BE38] active:scale-[0.97]",
};

const SIZE_CLASSES = {
  sm: "min-h-[38px] px-3.5 text-xs",
  md: "min-h-[42px] px-4 text-sm",
  lg: "min-h-[44px] px-5 text-sm",
};

export default function Button({
  variant = "primary",
  size = "md",
  loading = false,
  disabled = false,
  icon: Icon = null,
  iconPosition = "left",
  className = "",
  children,
  type = "button",
  ...props
}) {
  const isDisabled = disabled || loading;
  const vClass = VARIANT_CLASSES[variant] || VARIANT_CLASSES.primary;
  const sClass = SIZE_CLASSES[size] || SIZE_CLASSES.md;

  return (
    <button
      type={type}
      disabled={isDisabled}
      className={`inline-flex items-center justify-center gap-2 rounded-[10px] font-semibold transition-all duration-300 ease-in-out focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0194B4]/40 focus-visible:ring-offset-1 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:translate-y-0 disabled:active:scale-100 cursor-pointer select-none ${vClass} ${sClass} ${className}`}
      {...props}
    >
      {loading && <Loader2 size={16} className="animate-spin flex-shrink-0" />}
      {!loading && Icon && iconPosition === "left" && (
        <Icon size={16} className="flex-shrink-0" />
      )}
      {children && <span>{children}</span>}
      {!loading && Icon && iconPosition === "right" && (
        <Icon size={16} className="flex-shrink-0" />
      )}
    </button>
  );
}
