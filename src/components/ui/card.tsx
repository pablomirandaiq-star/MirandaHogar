import { cn } from "@/lib/cn";

export function Card({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "rounded-2xl border border-border bg-card p-4 shadow-sm sm:p-5",
        className,
      )}
      {...props}
    />
  );
}

export function MetricCard({
  label,
  value,
  hint,
  highlight = false,
}: {
  label: string;
  value: string;
  hint?: string;
  highlight?: boolean;
}) {
  return (
    <div
      className={cn(
        "rounded-2xl border p-4 sm:p-5",
        highlight
          ? "border-transparent bg-brand-gradient text-white shadow-sm"
          : "border-border bg-white",
      )}
    >
      <p
        className={cn(
          "text-sm font-medium",
          highlight ? "text-white/90" : "text-muted",
        )}
      >
        {label}
      </p>
      <p className="mt-2 text-2xl font-semibold tracking-tight">{value}</p>
      {hint ? (
        <p
          className={cn(
            "mt-1 text-xs",
            highlight ? "text-white/80" : "text-muted",
          )}
        >
          {hint}
        </p>
      ) : null}
    </div>
  );
}
