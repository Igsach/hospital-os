import React from "react";
import { cn } from "@/lib/utils";

export function Card({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        "rounded-xl border border-[#E2E8F0] bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)]",
        className
      )}
    >
      {children}
    </div>
  );
}

export function CardHeader({
  title,
  subtitle,
  action,
  className,
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex items-start justify-between gap-4 border-b border-[#E2E8F0] px-5 py-4", className)}>
      <div>
        <h3 className="text-sm font-semibold text-[#0F172A]">{title}</h3>
        {subtitle && <p className="mt-0.5 text-xs text-[#64748B]">{subtitle}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

type BadgeVariant = "neutral" | "primary" | "success" | "warning" | "danger" | "info";

const badgeStyles: Record<BadgeVariant, string> = {
  neutral: "bg-slate-100 text-slate-700 border-slate-200",
  primary: "bg-blue-50 text-[#2563EB] border-blue-200",
  success: "bg-emerald-50 text-[#16A34A] border-emerald-200",
  warning: "bg-amber-50 text-amber-700 border-amber-200",
  danger: "bg-red-50 text-[#DC2626] border-red-200",
  info: "bg-sky-50 text-[#0EA5E9] border-sky-200",
};

export function Badge({
  children,
  variant = "neutral",
  className,
}: {
  children: React.ReactNode;
  variant?: BadgeVariant;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium leading-4 whitespace-nowrap",
        badgeStyles[variant],
        className
      )}
    >
      {children}
    </span>
  );
}

export function statusVariant(status: string): BadgeVariant {
  const s = (status || "").toUpperCase();
  if (["ACTIVE", "COMPLETED", "PAID", "AVAILABLE", "VERIFIED", "RELEASED", "RESOLVED", "PRE_AUTH_APPROVED", "SUCCESS", "DISCHARGED"].includes(s))
    return "success";
  if (["CONFIRMED", "CHECKED_IN", "IN_CONSULTATION", "PROCESSING", "ADMITTED", "BOOKED", "SCHEDULED", "INFO"].includes(s))
    return "primary";
  if (["WAITING", "PARTIAL", "PENDING", "CLEANING", "RESERVED", "URGENT", "PRE_AUTH_REQUESTED", "WARNING"].includes(s))
    return "warning";
  if (["CANCELLED", "NO_SHOW", "UNPAID", "OCCUPIED", "CRITICAL", "HIGH", "STAT", "DISPATCHED", "MAINTENANCE", "INACTIVE"].includes(s))
    return "danger";
  return "neutral";
}

export function Button({
  children,
  variant = "primary",
  size = "md",
  className,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "outline" | "ghost" | "danger";
  size?: "sm" | "md" | "lg";
}) {
  const vClass = {
    primary: "bg-[#2563EB] text-white hover:bg-blue-700 border border-[#2563EB] shadow-xs",
    secondary: "bg-[#0F172A] text-white hover:bg-slate-800 border border-[#0F172A]",
    outline: "bg-white text-[#0F172A] hover:bg-slate-50 border border-[#E2E8F0]",
    ghost: "bg-transparent text-[#64748B] hover:bg-slate-100 hover:text-[#0F172A] border border-transparent",
    danger: "bg-[#DC2626] text-white hover:bg-red-700 border border-[#DC2626]",
  }[variant];

  const sClass = {
    sm: "h-8 px-3 text-xs",
    md: "h-9 px-4 text-sm",
    lg: "h-10 px-5 text-sm",
  }[size];

  return (
    <button
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-lg font-medium transition-colors disabled:opacity-50 disabled:pointer-events-none cursor-pointer",
        vClass,
        sClass,
        className
      )}
      {...props}
    >
      {children}
    </button>
  );
}

export function Input({
  className,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={cn(
        "h-9 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 text-sm text-[#0F172A] placeholder:text-slate-400 focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-blue-500/15 disabled:bg-slate-50",
        className
      )}
      {...props}
    />
  );
}

export function Select({
  className,
  children,
  ...props
}: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      className={cn(
        "h-9 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 text-sm text-[#0F172A] focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-blue-500/15 disabled:bg-slate-50",
        className
      )}
      {...props}
    >
      {children}
    </select>
  );
}

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  children,
  maxWidth = "max-w-2xl",
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  maxWidth?: string;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[1px]">
      <div className={cn("w-full rounded-xl border border-[#E2E8F0] bg-white shadow-xl max-h-[90vh] flex flex-col", maxWidth)}>
        <div className="flex items-start justify-between border-b border-[#E2E8F0] px-5 py-4">
          <div>
            <h2 className="text-base font-semibold text-[#0F172A]">{title}</h2>
            {subtitle && <p className="mt-0.5 text-xs text-[#64748B]">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-[#64748B] hover:bg-slate-100 hover:text-[#0F172A] cursor-pointer"
            aria-label="Close modal"
          >
            ✕
          </button>
        </div>
        <div className="overflow-y-auto p-5">{children}</div>
      </div>
    </div>
  );
}
