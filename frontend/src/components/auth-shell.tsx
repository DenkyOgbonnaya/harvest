import Link from "next/link";
import { ReactNode } from "react";

export function AuthShell({
  title,
  subtitle,
  children,
  footer,
  wide = false,
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
  footer?: ReactNode;
  wide?: boolean;
}) {
  return (
    <div
      className="flex min-h-screen items-center justify-center px-4 py-10"
      style={{
        background:
          "radial-gradient(1000px 500px at 50% -10%, #dcefdc 0%, transparent 60%), linear-gradient(180deg, #f2f7f2 0%, #ffffff 70%)",
      }}
    >
      <div className={`w-full ${wide ? "max-w-lg" : "max-w-md"}`}>
        <Link href="/" className="mb-6 flex items-center justify-center gap-2">
          <span className="text-2xl">🌾</span>
          <span className="text-xl font-bold tracking-tight text-[#14241a]">
            Harvest
          </span>
        </Link>
        <div className="rounded-2xl border border-black/8 bg-white p-7 shadow-xl sm:p-8">
          <h1 className="text-xl font-semibold tracking-tight text-[#14241a]">
            {title}
          </h1>
          {subtitle ? (
            <p className="mt-1 text-sm text-black/55">{subtitle}</p>
          ) : null}
          <div className="mt-6">{children}</div>
        </div>
        {footer ? (
          <p className="mt-5 text-center text-sm text-black/55">{footer}</p>
        ) : null}
      </div>
    </div>
  );
}
