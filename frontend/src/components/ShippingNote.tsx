import { IconTruck } from "@/components/Icons";
import { product } from "@/lib/content";

/** Where each courier delivers and how it is paid, one line per courier. */
export function ShippingNote({ className = "" }: { className?: string }) {
  return (
    <div className={`flex items-start gap-3 text-[15px] leading-snug text-ink ${className}`}>
      <IconTruck className="h-5 w-5 shrink-0" />
      <ul className="space-y-1.5">
        {product.shippingOptions.map((option) => (
          <li key={option.courier}>
            <span className="font-semibold">{option.courier}</span> {option.text}
          </li>
        ))}
        <li>{product.shippingTime}</li>
      </ul>
    </div>
  );
}
