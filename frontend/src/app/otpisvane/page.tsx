import { Unsubscribe } from "@/components/Unsubscribe";
import { privateMetadata } from "@/lib/seo";

export const metadata = privateMetadata("Отписване от бюлетина");

export default function UnsubscribePage() {
  return <Unsubscribe />;
}
