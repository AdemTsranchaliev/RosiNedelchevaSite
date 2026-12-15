import { product } from "@/lib/content";
import { publicPath } from "@/lib/public-path";

export function FreeBoxNowNote({ compact = false }: { compact?: boolean }) {
  return (
    <p className={`flex items-center gap-2 text-ink ${compact ? "text-[11px]" : "text-[13px]"}`}>
      <img
        src={publicPath("/images/boxnow-logo.svg")}
        alt=""
        className={compact ? "h-5 w-auto" : "h-6 w-auto"}
      />
      <span className="font-medium leading-tight">{product.priceNote}</span>
    </p>
  );
}
