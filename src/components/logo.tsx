import Link from "next/link";
import { cn } from "@/lib/utils";

export function Logo({ className, inverted = false, href = "/" }: { className?: string; inverted?: boolean; href?: string }) {
  return (
    <Link href={href} className={cn("flex items-center gap-2 font-semibold tracking-tight", className)}>
      <span
        aria-hidden
        className="grid size-7 place-items-center rounded-lg bg-gradient-to-br from-brand-400 to-brand-600 text-[13px] font-bold text-white shadow-sm ring-1 ring-white/20"
      >
        IQ
      </span>
      <span className={cn("text-[15px]", inverted ? "text-white" : "text-foreground")}>
        Collect<span className={inverted ? "text-brand-400" : "text-brand-600"}>IQ</span>
      </span>
    </Link>
  );
}
