"use client";

import {
  useEffect,
  useState,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type TextareaHTMLAttributes,
} from "react";
import { createPortal } from "react-dom";
import { CheckCircle2, Info, Star, TriangleAlert, X } from "lucide-react";
import { useLamha } from "@/store/lamha-store";

export function cn(...values: Array<string | false | null | undefined>) {
  return values.filter(Boolean).join(" ");
}

type ButtonVariant = "primary" | "secondary" | "ghost" | "danger" | "dark";
type ButtonSize = "sm" | "md" | "lg";

const buttonVariants: Record<ButtonVariant, string> = {
  primary: "bg-navy-900 text-on-accent hover:bg-navy-800",
  secondary: "border border-line bg-white text-ink hover:border-line-input hover:bg-soft",
  ghost: "bg-transparent text-ink-muted hover:bg-soft hover:text-ink",
  danger: "bg-rose-700 text-white hover:bg-rose-600",
  dark: "bg-navy-900 text-on-accent hover:bg-navy-800",
};

const buttonSizes: Record<ButtonSize, string> = {
  sm: "h-9 px-3 text-sm",
  md: "h-12 px-4 text-base",
  lg: "h-12 px-6 text-lg",
};

export function Button({
  variant = "primary",
  size = "md",
  className,
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
}) {
  return (
    <button
      className={cn(
        "inline-flex shrink-0 items-center justify-center gap-2 rounded-lg font-semibold transition-[transform,background-color,border-color,opacity] duration-300 ease-lamha",
        "active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2",
        "disabled:cursor-not-allowed disabled:opacity-50 disabled:active:scale-100",
        buttonVariants[variant],
        buttonSizes[size],
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}

export function Badge({
  children,
  tone = "neutral",
  className,
}: {
  children: ReactNode;
  tone?: "neutral" | "success" | "warning" | "danger" | "info";
  className?: string;
}) {
  const tones = {
    neutral: "bg-soft text-ink-muted",
    success: "bg-emerald-50 text-emerald-800",
    warning: "bg-amber-50 text-amber-800",
    danger: "bg-rose-50 text-rose-700",
    info: "bg-sky-50 text-sky-800",
  };
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium",
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

export function Stars({ value, count, size = 16 }: { value: number; count?: number; size?: number }) {
  return (
    <span className="inline-flex items-center gap-1" aria-label={`التقييم ${value} من 5`}>
      {Array.from({ length: 5 }).map((_, index) => (
        <Star
          key={index}
          width={size}
          height={size}
          className={index < Math.round(value) ? "fill-amber-400 text-amber-400" : "text-slate-300"}
          strokeWidth={1.8}
        />
      ))}
      {count !== undefined && <span className="caption-2 mr-1 text-ink-muted">({count})</span>}
    </span>
  );
}

export function Modal({
  open,
  onClose,
  title,
  children,
  footer,
  wide = false,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  footer?: ReactNode;
  wide?: boolean;
}) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  useEffect(() => {
    if (!open) return;
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", handleKey);
      document.body.style.overflow = "";
    };
  }, [open, onClose]);

  if (!open || !mounted) return null;

  // البوتوم شيت يقيّد أي عنصر fixed بداخله؛ النافذة تُرسم في body ليبقى زر التأكيد ظاهراً.
  return createPortal(
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-navy-950/40 p-4 backdrop-blur-sm"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={cn(
          "flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-3xl bg-white p-5 shadow-pop md:p-6",
          wide ? "max-w-3xl" : "max-w-lg",
        )}
      >
        <header className="mb-4 flex shrink-0 items-start justify-between gap-4">
          <h2 className="heading-6 text-ink">{title}</h2>
          <button
            onClick={onClose}
            aria-label="إغلاق"
            className="rounded-lg p-2 text-ink-muted transition-colors hover:bg-soft hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
          >
            <X size={20} />
          </button>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto pb-3">{children}</div>
        {footer && <div className="shrink-0 border-t border-line pt-3">{footer}</div>}
      </section>
    </div>,
    document.body,
  );
}

export function Field({
  label,
  hint,
  error,
  children,
  className,
}: {
  label: string;
  hint?: string;
  error?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <label className={cn("flex flex-col gap-2", className)}>
      <span className="caption-1 text-ink">{label}</span>
      {children}
      {error ? (
        <span className="caption-2 text-rose-700">{error}</span>
      ) : hint ? (
        <span className="caption-2 text-ink-muted">{hint}</span>
      ) : null}
    </label>
  );
}

export function TextInput({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={cn(
        "h-11 w-full rounded-lg border border-line bg-white px-3 text-sm text-ink outline-none transition-[border-color,box-shadow] duration-300 ease-lamha",
        "placeholder:text-line-input focus:border-navy-900 focus:ring-2 focus:ring-navy-900/10",
        className,
      )}
      {...props}
    />
  );
}

export function TextArea({ className, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      className={cn(
        "w-full rounded-lg border border-line bg-white p-3 text-sm text-ink outline-none transition-[border-color,box-shadow] duration-300 ease-lamha",
        "placeholder:text-line-input focus:border-navy-900 focus:ring-2 focus:ring-navy-900/10",
        className,
      )}
      {...props}
    />
  );
}

export function Toggle({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={cn(
        "relative h-7 w-12 shrink-0 rounded-full transition-colors duration-300 ease-lamha focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600",
        checked ? "bg-navy-900" : "bg-line",
      )}
    >
      <span
        className={cn(
          "absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-[transform] duration-300 ease-lamha",
          checked ? "-translate-x-6" : "-translate-x-1",
        )}
      />
    </button>
  );
}

export function SectionTitle({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <div className="mb-4">
      <h2 className="heading-6 text-ink">{title}</h2>
      {subtitle && <p className="body-6 mt-1 text-ink-muted">{subtitle}</p>}
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  detail,
  action,
}: {
  icon: ReactNode;
  title: string;
  detail: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center rounded-2xl border border-dashed border-line bg-soft px-6 py-10 text-center">
      <div className="mb-4 rounded-2xl bg-white p-4 text-emerald-700 shadow-card">{icon}</div>
      <h3 className="title-2 text-ink">{title}</h3>
      <p className="body-6 mt-2 max-w-sm text-ink-muted">{detail}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function SkeletonList({ rows = 3 }: { rows?: number }) {
  return (
    <div className="space-y-3" aria-label="جارٍ التحميل">
      {Array.from({ length: rows }).map((_, index) => (
        <div key={index} className="flex gap-3 rounded-2xl border border-line bg-white p-3 shadow-card">
          <div className="h-16 w-20 shrink-0 animate-pulse rounded-lg bg-soft" />
          <div className="flex-1 space-y-2 py-1">
            <div className="h-3 w-1/2 animate-pulse rounded bg-soft" />
            <div className="h-3 w-3/4 animate-pulse rounded bg-soft" />
            <div className="h-3 w-1/3 animate-pulse rounded bg-soft" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function ToastStack() {
  const toasts = useLamha((state) => state.toasts);
  const dismissToast = useLamha((state) => state.dismissToast);

  useEffect(() => {
    if (toasts.length === 0) return;
    const timers = toasts.map((toast) =>
      window.setTimeout(() => dismissToast(toast.id), 5000),
    );
    return () => timers.forEach(window.clearTimeout);
  }, [toasts, dismissToast]);

  return (
    <div className="pointer-events-none fixed right-4 top-4 z-[100] flex w-[min(360px,calc(100vw-2rem))] flex-col gap-2">
      {toasts.map((toast) => {
        const Icon = toast.tone === "success" ? CheckCircle2 : toast.tone === "error" ? TriangleAlert : Info;
        return (
          <div
            key={toast.id}
            className="pointer-events-auto flex items-start gap-3 rounded-xl bg-navy-900 p-3 text-on-accent shadow-pop"
          >
            <Icon
              size={20}
              className={cn(
                "mt-0.5 shrink-0",
                toast.tone === "success" ? "text-emerald-400" : toast.tone === "error" ? "text-rose-400" : "text-sky-300",
              )}
            />
            <div className="min-w-0 flex-1">
              <p className="title-4">{toast.title}</p>
              {toast.detail && <p className="caption-2 mt-1 text-slate-300">{toast.detail}</p>}
            </div>
            <button
              onClick={() => dismissToast(toast.id)}
              aria-label="إخفاء الإشعار"
              className="rounded-md p-1 text-slate-400 hover:bg-white/10 hover:text-white"
            >
              <X size={16} />
            </button>
          </div>
        );
      })}
    </div>
  );
}
