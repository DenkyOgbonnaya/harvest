import { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode } from "react";

export function Card({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`rounded-xl border border-black/8 bg-white shadow-sm ${className}`}
    >
      {children}
    </div>
  );
}

export function CardHeader({
  title,
  subtitle,
  action,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-4 border-b border-black/8 px-5 py-4">
      <div>
        <h2 className="text-base font-semibold">{title}</h2>
        {subtitle ? (
          <p className="mt-0.5 text-sm text-black/55">{subtitle}</p>
        ) : null}
      </div>
      {action}
    </div>
  );
}

export function Button({
  children,
  variant = "primary",
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "ghost" | "outline";
}) {
  const styles = {
    primary:
      "bg-emerald-700 text-white hover:bg-emerald-800 disabled:bg-emerald-700/50",
    ghost: "text-emerald-800 hover:bg-emerald-50",
    outline: "border border-black/15 hover:bg-black/5",
  }[variant];
  return (
    <button
      {...props}
      className={`inline-flex items-center justify-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition disabled:cursor-not-allowed ${styles} ${className}`}
    >
      {children}
    </button>
  );
}

export function Input({
  label,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { label?: string }) {
  return (
    <label className="block text-sm">
      {label ? (
        <span className="mb-1 block font-medium text-black/70">{label}</span>
      ) : null}
      <input
        {...props}
        className="w-full rounded-lg border border-black/15 bg-white px-3 py-2 text-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20"
      />
    </label>
  );
}

const TONE: Record<string, string> = {
  green: "bg-emerald-100 text-emerald-800",
  amber: "bg-amber-100 text-amber-800",
  red: "bg-red-100 text-red-700",
  gray: "bg-black/8 text-black/60",
  blue: "bg-sky-100 text-sky-800",
};

export function Badge({
  children,
  tone = "gray",
}: {
  children: ReactNode;
  tone?: keyof typeof TONE;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ${TONE[tone]}`}
    >
      {children}
    </span>
  );
}

const STATUS_TONE: Record<string, keyof typeof TONE> = {
  SUCCESS: "green",
  COMPLETED: "green",
  SENT: "green",
  OPEN: "blue",
  DISBURSING: "blue",
  REQUESTED: "amber",
  PENDING: "amber",
  SETTLED: "gray",
  FAILED: "red",
  REFUND: "red",
  // Produce
  AVAILABLE: "green",
  ASSIGNED: "blue",
  SOLD: "gray",
  // Batch
  DRAFT: "gray",
  READY_FOR_SALE: "blue",
  INVOICE_GENERATED: "amber",
  AWAITING_PAYMENT: "amber",
  PAID: "green",
  // Invoice
  OVERDUE: "red",
  CANCELLED: "gray",
};

/** Human-friendly label for the underscored enum statuses. */
export function statusLabel(status: string): string {
  return status
    .split("_")
    .map((w) => w.charAt(0) + w.slice(1).toLowerCase())
    .join(" ");
}

export function StatusBadge({ status }: { status: string }) {
  return (
    <Badge tone={STATUS_TONE[status] ?? "gray"}>{statusLabel(status)}</Badge>
  );
}
