const sections = [
  "porachki",
  "kolichki",
  "posetiteli",
  "kurieri",
  "produkti",
  "revyuta",
  "otcheti",
  "nap",
  "promocii",
  "promokodove",
  "byuletin",
  "imeyli",
  "baner",
  "blog",
  "potrebiteli",
];

export function generateStaticParams() {
  return sections.map((section) => ({ section }));
}

export default function AdminSectionPage() {
  return null;
}
