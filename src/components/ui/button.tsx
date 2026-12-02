import { cn } from "@/lib/cn";

type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost" | "danger";
  size?: "sm" | "md" | "lg";
};

export function Button({
  className,
  variant = "primary",
  size = "md",
  type = "button",
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-xl font-medium transition disabled:cursor-not-allowed disabled:opacity-60",
        size === "sm" && "px-3 py-1.5 text-sm",
        size === "md" && "px-4 py-2.5 text-sm",
        size === "lg" && "px-5 py-3 text-base",
        variant === "primary" &&
          "bg-brand-gradient text-white shadow-sm hover:opacity-95",
        variant === "secondary" &&
          "border border-border bg-white text-foreground hover:bg-celeste-claro",
        variant === "ghost" && "text-foreground hover:bg-celeste-claro",
        variant === "danger" && "bg-danger text-white hover:opacity-95",
        className,
      )}
      {...props}
    />
  );
}
