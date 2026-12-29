import { product } from "@/lib/content";
import { publicPath } from "@/lib/public-path";

export function FreeBoxNowNote({ compact = false }: { compact?: boolean }) {
  return (
    <p className={`flex items-center gap-2 text-ink ${compact ? "text-[13px]" : "text-[13px]"}`}>
      <img
        src={publicPath("/images/boxnow-logo.svg")}
        alt={compact ? "BOX NOW" : ""}
        className={`shrink-0 ${compact ? "h-5 w-auto" : "h-6 w-auto"}`}
      />
      <span className="font-medium leading-tight">{compact ? "Безплатна доставка" : product.priceNote.replace("BOX NOW", "BOX\u00a0NOW")}</span>
    </p>
  );
}
