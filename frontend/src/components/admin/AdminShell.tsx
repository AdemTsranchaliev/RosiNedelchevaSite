"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import { Monogram } from "@/components/BrandMark";
import { PageLoader } from "@/components/Loader";
import { CartsPanel } from "@/components/admin/CartsPanel";
import { VisitorsPanel } from "@/components/admin/VisitorsPanel";
import { EmailStudio } from "@/components/admin/EmailStudio";
import { NapAuditPanel } from "@/components/admin/NapAuditPanel";
import { BannerForm, Codes, Newsletter, Promotions, Reports, type EmailCampaign, type PromoCode, type Promotion, type SiteBanner, type Subscriber } from "@/components/admin/MarketingPanels";
import { BlogComposer } from "@/components/admin/BlogComposer";
import { formatBlogDate } from "@/components/BlogCard";
import { emptyProduct, mediaSrc, normalizeProduct, ProductEditor, uploadMedia, type ShopProduct } from "@/components/admin/ProductEditor";
import { ReviewsPanel, type ProductReview } from "@/components/admin/ReviewsPanel";
import { matches, Pager, SearchBox, usePaged } from "@/components/admin/ListControls";
import { CouriersPanel } from "@/components/admin/CouriersPanel";
import { OrdersPanel } from "@/components/admin/OrdersPanel";
import { OverviewPanel } from "@/components/admin/OverviewPanel";
import { isTestOrder, latestCheck, money, phoneKey, stamp, type ReputationCheck, type ShopOrder } from "@/components/admin/order-tools";
import { BackLink, btn, card, Empty, fieldLabel, input, Notice, PageHeader, Switch, Tabs } from "@/components/admin/ui";
import { blogBodyHasContent } from "@/lib/blog-body";
import { publicPath } from "@/lib/public-path";
import { api } from "@/lib/session";

type Section =
  | "overview"
  | "orders"
  | "carts"
  | "visitors"
  | "courier"
  | "products"
  | "reviews"
  | "reports"
  | "audit"
  | "promotions"
  | "codes"
  | "newsletter"
  | "banner"
  | "emails"
  | "blog"
  | "users";

type Product = ShopProduct;
type BlogEntry = {
  id: number;
  slug: string;
  title: string;
  excerpt: string;
  date: string;
  readMinutes: number;
  image: string;
  imageAlt: string;
  body: string;
  isPublished: boolean;
};
type UserRow = { id: number; name: string; email: string; role: string; createdAt: string };


const sectionPath: Record<Section, string> = {
  overview: "/admin",
  orders: "/admin/porachki",
  carts: "/admin/kolichki",
  visitors: "/admin/posetiteli",
  courier: "/admin/kurieri",
  products: "/admin/produkti",
  reviews: "/admin/revyuta",
  reports: "/admin/otcheti",
  audit: "/admin/nap",
  promotions: "/admin/promocii",
  codes: "/admin/promokodove",
  newsletter: "/admin/byuletin",
  emails: "/admin/imeyli",
  banner: "/admin/baner",
  blog: "/admin/blog",
  users: "/admin/potrebiteli",
};

const groups: { title: string; items: { id: Section; label: string }[] }[] = [
  {
    title: "Всеки ден",
    items: [
      { id: "overview", label: "Табло" },
      { id: "orders", label: "Поръчки" },
      { id: "courier", label: "Пратки" },
      { id: "reviews", label: "Ревюта" },
      { id: "carts", label: "Колички" },
    ],
  },
  {
    title: "Магазин и сайт",
    items: [
      { id: "products", label: "Продукти" },
      { id: "promotions", label: "Промоции" },
      { id: "codes", label: "Промокодове" },
      { id: "banner", label: "Банер" },
      { id: "blog", label: "Блог" },
    ],
  },
  {
    title: "Клиенти и писма",
    items: [
      { id: "users", label: "Клиенти" },
      { id: "newsletter", label: "Бюлетин" },
      { id: "emails", label: "Имейли" },
    ],
  },
  {
    title: "Справки",
    items: [
      { id: "reports", label: "Отчети" },
      { id: "visitors", label: "Посетители" },
      { id: "audit", label: "НАП файл" },
    ],
  },
];

/** Четирите раздела, които на телефон са винаги под палеца. */
const quick: Section[] = ["overview", "orders", "courier", "reviews"];

function sectionFromPath(pathname: string): Section | null {
  const normalized = pathname.length > 1 && pathname.endsWith("/") ? pathname.slice(0, -1) : pathname;
  const match = (Object.entries(sectionPath) as [Section, string][]).find(([, path]) => path === normalized);
  return match?.[0] ?? null;
}

const navIcon: Record<Section, string> = {
  overview: "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z",
  orders: "M6 7h12l-1 12H7L6 7zM9 7V5a3 3 0 016 0v2",
  carts: "M3 4h2l2.4 11h10.2L20 8H6.2M9 20a1 1 0 100-2 1 1 0 000 2zM17 20a1 1 0 100-2 1 1 0 000 2z",
  visitors: "M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12zM12 15a3 3 0 100-6 3 3 0 000 6z",
  courier: "M3 15h11V8H3zM14 11h4l3 4v3h-7zM7 18a2 2 0 100-4 2 2 0 000 4zM18 18a2 2 0 100-4 2 2 0 000 4z",
  products: "M4 8l8-4 8 4-8 4-8-4zM4 8v8l8 4 8-4V8",
  reviews: "M12 3l2.2 4.6L19 8.2l-3.5 3.4.8 4.9L12 14.2 7.7 16.5l.8-4.9L5 8.2l4.8-.6z",
  reports: "M5 19V9M12 19V5M19 19v-7",
  audit: "M6 3h9l4 4v14H6zM15 3v4h4M9 12h7M9 16h7M9 8h3",
  promotions: "M4 12l8-8h6v6l-8 8-6-6zM16 8h.01",
  codes: "M7 7h.01M17 17h.01M7 17L17 7",
  newsletter: "M4 7h16v10H4zM4 7l8 6 8-6",
  emails: "M4 6h16v12H4zM4 6l8 7 8-7",
  banner: "M6 4v16M6 5h11l-2 3 2 3H6",
  blog: "M6 4h9l3 3v13H6zM15 4v4h4M8 12h8M8 16h5",
  users: "M9 11a3 3 0 100-6 3 3 0 000 6zM4 19a5 5 0 0110 0M17 11a2.5 2.5 0 10-2-4M19 19a4 4 0 00-3-3.8",
};

function labelOf(id: Section) {
  return groups.flatMap((group) => group.items).find((item) => item.id === id)?.label ?? "";
}

function NavGlyph({ id, className = "h-[18px] w-[18px]" }: { id: Section; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={`${className} shrink-0`} fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
      <path d={navIcon[id]} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}


export function AdminShell() {
  const { user, ready, logout } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const section = sectionFromPath(pathname);
  const [orders, setOrders] = useState<ShopOrder[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [posts, setPosts] = useState<BlogEntry[]>([]);
  const [users, setUsers] = useState<UserRow[]>([]);
  const [checks, setChecks] = useState<ReputationCheck[]>([]);
  const [promotions, setPromotions] = useState<Promotion[]>([]);
  const [codes, setCodes] = useState<PromoCode[]>([]);
  const [subscribers, setSubscribers] = useState<Subscriber[]>([]);
  const [campaigns, setCampaigns] = useState<EmailCampaign[]>([]);
  const [banner, setBanner] = useState<SiteBanner>({ text: "", href: "/karti", isActive: false });
  const [reviews, setReviews] = useState<ProductReview[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);

  const load = useCallback(async () => {
    const [nextOrders, nextProducts, nextPosts, nextUsers, nextChecks, nextPromotions, nextCodes, nextSubscribers, nextCampaigns, nextBanner, nextReviews] =
      await Promise.all([
        api<ShopOrder[]>("/api/orders"),
        api<Product[]>("/api/products/manage"),
        api<BlogEntry[]>("/api/blog/manage"),
        api<UserRow[]>("/api/users"),
        api<ReputationCheck[]>("/api/users/reputation"),
        api<Promotion[]>("/api/promotions"),
        api<PromoCode[]>("/api/promo-codes"),
        api<Subscriber[]>("/api/newsletter"),
        api<EmailCampaign[]>("/api/campaigns"),
        api<SiteBanner>("/api/banner"),
        api<ProductReview[]>("/api/reviews/manage"),
      ]);
    setOrders(nextOrders);
    setProducts(nextProducts);
    setPosts(nextPosts);
    setUsers(nextUsers);
    setChecks(nextChecks);
    setPromotions(nextPromotions);
    setCodes(nextCodes);
    setSubscribers(nextSubscribers);
    setCampaigns(nextCampaigns);
    setBanner(nextBanner);
    setReviews(nextReviews);
  }, []);

  useEffect(() => {
    const previous = document.body.style.background;
    document.body.style.background = "#f7f4ef";
    return () => {
      document.body.style.background = previous;
    };
  }, []);

  const testOpen = process.env.NODE_ENV === "development" || process.env.NEXT_PUBLIC_DEMO === "true";

  useEffect(() => {
    if (!ready) return;
    if (!testOpen) {
      if (!user) {
        window.location.replace(publicPath("/vhod/"));
        return;
      }
      if (user.role !== "Admin") {
        window.location.replace(publicPath("/profil/"));
        return;
      }
    }
    let active = true;
    load()
      .catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : "Данните не се заредиха.");
      })
      .finally(() => {
        if (active) setLoaded(true);
      });
    return () => {
      active = false;
    };
  }, [ready, user, load, testOpen]);

  useEffect(() => {
    if (!ready || section) return;
    if (!testOpen && (!user || user.role !== "Admin")) return;
    window.location.replace(publicPath("/admin/"));
  }, [ready, user, section, testOpen]);

  if (!ready || !loaded || !section || (!testOpen && (!user || user.role !== "Admin"))) {
    return <PageLoader admin label="Зареждаме данните…" />;
  }

  const real = orders.filter((order) => !isTestOrder(order));
  const waiting: Partial<Record<Section, number>> = {
    orders: real.filter((order) => order.status === "new" && order.paymentStatus !== "unpaid").length,
    courier: real.filter((order) => order.status === "confirmed" && !order.trackingCode).length,
    reviews: reviews.filter((item) => item.status === "pending").length,
  };
  const signOut = () => {
    logout();
    window.location.assign(publicPath("/vhod/"));
  };

  function badge(id: Section, className = "") {
    const count = waiting[id];
    if (!count) return null;
    return (
      <span className={`grid h-5 min-w-5 place-items-center rounded-full bg-[#a8442f] px-1.5 text-[11px] font-semibold tabular-nums text-white ${className}`}>
        {count}
        <span className="sr-only"> чакат</span>
      </span>
    );
  }

  return (
    <div className="rn-admin min-h-screen md:grid md:grid-cols-[236px_minmax(0,1fr)]">
      <aside className="sticky top-0 hidden h-screen flex-col border-r border-slate-200 bg-white md:flex">
        <Link href="/admin" aria-label="Табло" className="px-5 pb-2 pt-5">
          <Monogram className="h-10 w-10" />
        </Link>
        <nav className="flex flex-1 flex-col gap-4 overflow-y-auto px-3 py-2" aria-label="Админ раздели">
          {groups.map((group) => (
            <div key={group.title}>
              <p className="px-2.5 text-xs text-slate-500">{group.title}</p>
              <ul className="mt-1">
                {group.items.map((item) => (
                  <li key={item.id}>
                    <Link
                      href={sectionPath[item.id]}
                      aria-current={section === item.id ? "page" : undefined}
                      className={`flex h-9 items-center gap-2.5 rounded-lg px-2.5 text-sm ${section === item.id ? "bg-slate-100 font-semibold text-slate-950" : "text-slate-700 hover:bg-slate-50"}`}
                    >
                      <NavGlyph id={item.id} />
                      <span className="flex-1">{item.label}</span>
                      {badge(item.id)}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
        <div className="flex border-t border-slate-200 p-3 text-sm text-slate-600">
          <a href={publicPath("/")} target="_blank" rel="noreferrer" className="flex h-10 flex-1 items-center rounded-lg px-2.5 hover:bg-slate-50">
            Виж сайта
          </a>
          <button type="button" onClick={signOut} className="h-10 rounded-lg px-2.5 hover:bg-slate-50">
            Изход
          </button>
        </div>
      </aside>

      <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-slate-200 bg-white pb-[env(safe-area-inset-bottom)] md:hidden" aria-label="Бързо меню">
        {quick.map((id) => {
          const active = section === id && !menuOpen;
          return (
            <Link
              key={id}
              href={sectionPath[id]}
              onClick={() => setMenuOpen(false)}
              aria-current={active ? "page" : undefined}
              className={`relative flex h-16 flex-col items-center justify-center gap-1 text-xs ${active ? "font-semibold text-slate-950" : "text-slate-500"}`}
            >
              <NavGlyph id={id} className="h-5 w-5" />
              {labelOf(id)}
              {badge(id, "absolute left-1/2 top-1.5 ml-1.5")}
            </Link>
          );
        })}
        <button
          type="button"
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((open) => !open)}
          className={`flex h-16 flex-col items-center justify-center gap-1 text-xs ${menuOpen || !quick.includes(section) ? "font-semibold text-slate-950" : "text-slate-500"}`}
        >
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden>
            <path d={menuOpen ? "M6 6l12 12M18 6L6 18" : "M4 7h16M4 12h16M4 17h16"} />
          </svg>
          {menuOpen ? "Затвори" : "Още"}
        </button>
      </nav>

      {menuOpen ? (
        <div className="fixed inset-x-0 bottom-16 top-0 z-30 overflow-y-auto bg-[#f7f4ef] px-4 pb-8 pt-6 md:hidden">
          <p className="font-display text-3xl text-slate-950">Всички раздели</p>
          {groups.map((group) => (
            <div key={group.title} className="mt-5">
              <p className="text-sm text-slate-500">{group.title}</p>
              <ul className="mt-2 grid grid-cols-2 gap-2">
                {group.items.map((item) => (
                  <li key={item.id}>
                    <Link
                      href={sectionPath[item.id]}
                      onClick={() => setMenuOpen(false)}
                      aria-current={section === item.id ? "page" : undefined}
                      className={`flex min-h-12 items-center gap-2.5 rounded-xl bg-white px-3 text-sm text-slate-950 ring-1 ${section === item.id ? "font-semibold ring-slate-900" : "ring-slate-200"}`}
                    >
                      <NavGlyph id={item.id} />
                      <span className="flex-1">{item.label}</span>
                      {badge(item.id)}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
          <div className="mt-6 grid grid-cols-2 gap-2">
            <a href={publicPath("/")} target="_blank" rel="noreferrer" className={btn.secondary}>
              Виж сайта
            </a>
            <button type="button" onClick={signOut} className={btn.secondary}>
              Изход
            </button>
          </div>
        </div>
      ) : null}

      <div className="min-w-0 px-4 pb-28 pt-5 md:px-8 md:pb-16 md:pt-8">
        {error ? <Notice tone="error" className="mx-auto mb-5 max-w-6xl">{error}</Notice> : null}
        {section === "overview" && (
          <OverviewPanel
            orders={orders}
            products={products}
            reviews={reviews}
            subscribers={subscribers}
            codes={codes}
            campaigns={campaigns}
            banner={banner}
            promotion={promotions.find((item) => item.isActive && new Date(item.startsAt) <= new Date() && new Date(item.endsAt) > new Date()) ?? null}
          />
        )}
        {section === "orders" && <OrdersPanel orders={orders} checks={checks} reviews={reviews} onChange={load} />}
        {section === "carts" && <CartsPanel />}
        {section === "visitors" && <VisitorsPanel />}
        {section === "courier" && <CouriersPanel orders={orders} onChange={load} />}
        {section === "products" && <Products products={products} onChange={load} />}
        {section === "reviews" && (
          <ReviewsPanel
            reviews={reviews}
            products={products.map((product) => ({ id: product.id, name: product.name }))}
            onChange={load}
            onOpenOrder={(id) => router.push(`${sectionPath.orders}?order=${id}`)}
          />
        )}
        {section === "reports" && <Reports orders={orders} />}
        {section === "audit" && <NapAuditPanel />}
        {section === "promotions" && (
          <Promotions
            items={promotions}
            products={products.map((product) => ({ id: product.id, name: product.name, price: product.price }))}
            onChange={load}
          />
        )}
        {section === "codes" && <Codes items={codes} onChange={load} />}
        {section === "newsletter" && <Newsletter subscribers={subscribers} campaigns={campaigns} onChange={load} />}
        {section === "emails" && <EmailStudio defaultTo={user?.email ?? ""} />}
        {section === "banner" && <BannerForm banner={banner} onChange={load} />}
        {section === "blog" && <Blog posts={posts} onChange={load} />}
        {section === "users" && <Users users={users} orders={orders} checks={checks} />}
      </div>
    </div>
  );
}

function Products({ products, onChange }: { products: Product[]; onChange: () => Promise<void> }) {
  const [draft, setDraft] = useState<Product | null>(null);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"all" | "active" | "hidden" | "low">("all");
  const [confirmId, setConfirmId] = useState<number | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [error, setError] = useState("");

  const catalog = products.map((item) => normalizeProduct(item));
  const activeCount = catalog.filter((item) => item.isActive).length;
  const lowCount = catalog.filter((item) => item.stock < 15).length;
  const needle = query.trim().toLowerCase();
  const visible = catalog.filter((item) => {
    if (filter === "active" && !item.isActive) return false;
    if (filter === "hidden" && item.isActive) return false;
    if (filter === "low" && item.stock >= 15) return false;
    if (!needle) return true;
    return `${item.name} ${item.subtitle} ${item.description}`.toLowerCase().includes(needle);
  });
  const paged = usePaged(visible, [filter, needle]);

  async function archive(id: number) {
    setBusyId(id);
    setError("");
    try {
      await api(`/api/products/${id}`, { method: "DELETE" });
      setConfirmId(null);
      await onChange();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Продуктът не се скри.");
    } finally {
      setBusyId(null);
    }
  }

  async function show(product: Product) {
    setBusyId(product.id);
    setError("");
    try {
      await api(`/api/products/${product.id}`, { method: "PUT", body: JSON.stringify({ ...product, isActive: true }) });
      await onChange();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Продуктът не се показа.");
    } finally {
      setBusyId(null);
    }
  }

  async function copy(product: Product) {
    setBusyId(product.id);
    setError("");
    try {
      await api("/api/products", {
        method: "POST",
        body: JSON.stringify({ ...product, id: 0, name: `${product.name} (копие)`, isActive: false }),
      });
      await onChange();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Копието не се създаде.");
    } finally {
      setBusyId(null);
    }
  }

  if (draft) {
    return <ProductEditor initial={draft} onClose={() => setDraft(null)} onSaved={onChange} />;
  }

  const filters: { id: typeof filter; label: string; count: number }[] = [
    { id: "all", label: "Всички", count: catalog.length },
    { id: "active", label: "Активни", count: activeCount },
    { id: "hidden", label: "Скрити", count: catalog.length - activeCount },
    { id: "low", label: "Малка наличност", count: lowCount },
  ];

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader title="Продукти" hint="Цена, наличност, снимки и текст за всеки продукт в магазина.">
        <button type="button" onClick={() => setDraft(emptyProduct())} className={btn.primary}>
          Нов продукт
        </button>
      </PageHeader>

      <div className="mt-5 flex flex-col gap-2 lg:flex-row">
        <Tabs label="Показвай" value={filter} onChange={setFilter} options={filters} />
        <SearchBox value={query} onChange={setQuery} placeholder="Име или описание" className="flex-1" />
      </div>
      {error ? <Notice tone="error">{error}</Notice> : null}

      {catalog.length === 0 ? (
        <Empty>Няма продукти.</Empty>
      ) : visible.length === 0 ? (
        <Empty>Няма продукти за този филтър.</Empty>
      ) : (
        <ul className="mt-4 divide-y divide-slate-100 overflow-hidden rounded-2xl bg-white ring-1 ring-slate-200">
          {paged.items.map((product) => {
            const cover = product.images[0];
            const stockTone = product.stock === 0 ? "text-rose-700" : product.stock < 15 ? "text-amber-700" : "text-slate-700";
            const busy = busyId === product.id;
            return (
              <li key={product.id} className="flex flex-wrap items-center gap-x-4 gap-y-3 px-4 py-3">
                <span className="h-16 w-16 shrink-0 overflow-hidden rounded-lg bg-slate-100">
                  {cover ? (
                    <img src={mediaSrc(cover)} alt="" className="h-full w-full object-cover" />
                  ) : (
                    <span className="flex h-full items-center justify-center text-[10px] text-slate-400">Няма</span>
                  )}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="font-medium text-slate-950">{product.name || "Без име"}</p>
                  <p className="mt-0.5 text-sm text-slate-500">{product.subtitle || "Без подзаглавие"}</p>
                  <p className="mt-1 text-sm text-slate-500">
                    <span className="font-medium text-slate-950">{money(product.price)}</span>
                    <span className={stockTone}> · {product.stock} бр.</span>
                    <span> · {product.isActive ? "Активен" : "Скрит"}</span>
                  </p>
                </div>
                <div className="flex w-full flex-wrap gap-2 [&>*]:flex-1 md:w-auto md:[&>*]:flex-none">
                  <button type="button" onClick={() => setDraft(product)} className={btn.primary}>
                    Редактирай
                  </button>
                  <button type="button" disabled={busy} onClick={() => copy(product)} className={btn.secondary}>
                    Копирай
                  </button>
                  {product.isActive ? (
                    confirmId === product.id ? (
                      <>
                        <button type="button" disabled={busy} onClick={() => archive(product.id)} className={btn.danger}>
                          Да, скрий
                        </button>
                        <button type="button" onClick={() => setConfirmId(null)} className={btn.secondary}>
                          Отказ
                        </button>
                      </>
                    ) : (
                      <button type="button" onClick={() => setConfirmId(product.id)} className={btn.dangerQuiet}>
                        Скрий
                      </button>
                    )
                  ) : (
                    <button type="button" disabled={busy} onClick={() => show(product)} className={btn.primary}>
                      Покажи
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <Pager paged={paged} unit="продукта" />
    </div>
  );
}

function Blog({ posts, onChange }: { posts: BlogEntry[]; onChange: () => Promise<void> }) {
  const empty: BlogEntry = {
    id: 0,
    slug: "",
    title: "",
    excerpt: "",
    date: new Date().toISOString().slice(0, 10),
    readMinutes: 4,
    image: "",
    imageAlt: "",
    body: "",
    isPublished: true,
  };
  const [draft, setDraft] = useState<BlogEntry | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [confirmId, setConfirmId] = useState<number | null>(null);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"all" | "published" | "hidden">("all");

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!draft || busy) return;
    if (!draft.image) {
      setError("Качи снимка за статията.");
      return;
    }
    if (!blogBodyHasContent(draft.body)) {
      setError("Напиши текста или добави снимка в статията.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const path = draft.id ? `/api/blog/${draft.id}` : "/api/blog";
      await api(path, {
        method: draft.id ? "PUT" : "POST",
        body: JSON.stringify({ ...draft, imageAlt: draft.imageAlt || draft.title }),
      });
      setDraft(null);
      await onChange();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Статията не се записа.");
    } finally {
      setBusy(false);
    }
  }

  async function upload(file: File) {
    if (!draft) return;
    setBusy(true);
    setError("");
    try {
      const uploaded = await uploadMedia(file);
      if (uploaded.kind !== "image") {
        setError("За корицата качи снимка.");
        return;
      }
      setDraft({ ...draft, image: uploaded.url });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Снимката не се качи.");
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: number) {
    setBusy(true);
    setError("");
    try {
      await api(`/api/blog/${id}`, { method: "DELETE" });
      setConfirmId(null);
      await onChange();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Статията не се изтри.");
    } finally {
      setBusy(false);
    }
  }

  const publishedCount = posts.filter((post) => post.isPublished).length;
  const needle = query.trim().toLowerCase();
  const visible = posts.filter((post) => {
    if (filter === "published" && !post.isPublished) return false;
    if (filter === "hidden" && post.isPublished) return false;
    if (!needle) return true;
    return `${post.title} ${post.excerpt}`.toLowerCase().includes(needle);
  });
  const paged = usePaged(visible, [filter, needle]);
  const filters: { id: typeof filter; label: string; count: number }[] = [
    { id: "all", label: "Всички", count: posts.length },
    { id: "published", label: "Публикувани", count: publishedCount },
    { id: "hidden", label: "Скрити", count: posts.length - publishedCount },
  ];

  if (draft) {
    return (
      <div className="mx-auto max-w-3xl">
        <BackLink onClick={() => setDraft(null)}>Всички статии</BackLink>
        <h1 className="mt-2 text-3xl">{draft.id ? "Редакция" : "Нова статия"}</h1>
        <form onSubmit={save} className={`mt-5 space-y-5 ${card}`}>
          <label className="block">
            <span className={fieldLabel}>Корица</span>
            <span className="mt-1 flex min-h-44 cursor-pointer flex-col items-center justify-center overflow-hidden rounded-xl bg-slate-50 ring-1 ring-dashed ring-slate-300">
              {draft.image ? (
                <img src={mediaSrc(draft.image)} alt="" className="h-52 w-full object-cover" />
              ) : (
                <span className="px-4 py-10 text-center text-sm text-slate-500">Пусни или избери снимка</span>
              )}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                className="sr-only"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) upload(file);
                  event.target.value = "";
                }}
              />
            </span>
          </label>
          <label className={fieldLabel}>
            Заглавие
            <input className={input} required value={draft.title} onChange={(event) => setDraft({ ...draft, title: event.target.value })} />
          </label>
          <label className={fieldLabel}>
            Кратко описание
            <textarea className={input} rows={2} value={draft.excerpt} onChange={(event) => setDraft({ ...draft, excerpt: event.target.value })} />
          </label>
          <BlogComposer key={draft.id || "new"} value={draft.body} onChange={(body) => setDraft({ ...draft, body })} />
          <div className="grid gap-3 sm:grid-cols-2">
            <label className={fieldLabel}>
              Дата
              <input className={input} type="date" required value={draft.date.slice(0, 10)} onChange={(event) => setDraft({ ...draft, date: event.target.value })} />
            </label>
            <label className={fieldLabel}>
              Минути за четене
              <input className={input} type="number" min={1} max={60} value={draft.readMinutes} onChange={(event) => setDraft({ ...draft, readMinutes: Number(event.target.value) })} />
            </label>
          </div>
          <label className={fieldLabel}>
            Описание на снимката
            <input className={input} value={draft.imageAlt} onChange={(event) => setDraft({ ...draft, imageAlt: event.target.value })} placeholder="Ако е празно, ползва се заглавието" />
          </label>
          <Switch
            checked={draft.isPublished}
            onChange={(isPublished) => setDraft({ ...draft, isPublished })}
            label="Публикувана"
            hint={draft.isPublished ? "Всички я виждат на сайта." : "Скрита. Виждаш я само ти."}
          />
          {error ? <Notice tone="error">{error}</Notice> : null}
          <div className="flex gap-3">
            <button type="submit" disabled={busy} className={btn.primary}>
              {busy ? "Момент…" : draft.isPublished ? "Запази и публикувай" : "Запази"}
            </button>
            <button type="button" onClick={() => setDraft(null)} className={btn.quiet}>
              Отказ
            </button>
          </div>
        </form>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader title="Блог" hint="Статиите на сайта. Скритите ги виждаш само ти.">
        <button type="button" onClick={() => { setError(""); setDraft(empty); }} className={btn.primary}>
          Нова статия
        </button>
      </PageHeader>

      <div className="mt-5 flex flex-col gap-2 lg:flex-row">
        <Tabs label="Показвай" value={filter} onChange={setFilter} options={filters} />
        <SearchBox value={query} onChange={setQuery} placeholder="Заглавие или описание" className="flex-1" />
      </div>
      {error ? <Notice tone="error">{error}</Notice> : null}

      {posts.length === 0 ? (
        <Empty>Няма статии.</Empty>
      ) : visible.length === 0 ? (
        <Empty>{needle ? "Няма статии за това търсене." : "Няма статии в този филтър."}</Empty>
      ) : (
        <ul className="mt-4 divide-y divide-slate-100 overflow-hidden rounded-2xl bg-white ring-1 ring-slate-200">
          {paged.items.map((post) => (
            <li key={post.id} className="flex flex-wrap items-center gap-x-4 gap-y-3 px-4 py-3">
              <button type="button" onClick={() => setDraft(post)} className="h-16 w-24 shrink-0 overflow-hidden rounded-lg bg-slate-100 sm:h-20 sm:w-32">
                {post.image ? <img src={mediaSrc(post.image)} alt="" className="h-full w-full object-cover" /> : null}
              </button>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-medium text-slate-950">{post.title}</p>
                  <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${post.isPublished ? "bg-teal-50 text-teal-800" : "bg-slate-100 text-slate-500"}`}>
                    {post.isPublished ? "Публикувана" : "Скрита"}
                  </span>
                </div>
                {post.excerpt ? <p className="mt-1 line-clamp-1 text-sm text-slate-500">{post.excerpt}</p> : null}
                <p className="mt-1 text-xs text-slate-500">
                  {formatBlogDate(post.date)} · {post.readMinutes} мин четене
                </p>
              </div>
              <div className="flex w-full flex-wrap gap-2 [&>*]:flex-1 md:w-auto md:[&>*]:flex-none">
                <button type="button" onClick={() => setDraft(post)} className={btn.primary}>
                  Редактирай
                </button>
                {post.isPublished ? (
                  <a href={publicPath(`/blog/${post.slug}/`)} target="_blank" rel="noreferrer" className={btn.secondary}>
                    Виж
                  </a>
                ) : null}
                {confirmId === post.id ? (
                  <>
                    <button type="button" disabled={busy} onClick={() => remove(post.id)} className={btn.danger}>
                      Да, изтрий
                    </button>
                    <button type="button" onClick={() => setConfirmId(null)} className={btn.secondary}>
                      Отказ
                    </button>
                  </>
                ) : (
                  <button type="button" onClick={() => setConfirmId(post.id)} className={btn.dangerQuiet}>
                    Изтрий
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
      <Pager paged={paged} unit="статии" />
    </div>
  );
}

function Users({ users, orders, checks }: { users: UserRow[]; orders: ShopOrder[]; checks: ReputationCheck[] }) {
  const unclaimedEmails = new Set(
    orders.filter((order) => order.status === "unclaimed" && !isTestOrder(order)).map((order) => order.email.toLowerCase()),
  );
  const people = [
    ...users.map((person) => ({
      key: `user-${person.id}`,
      name: person.name,
      email: person.email,
      phone: orders.find((order) => order.email.toLowerCase() === person.email.toLowerCase())?.phone ?? "",
      role: person.role === "Admin" ? "Админ" : "Клиент",
    })),
    ...orders
      .filter((order) => !users.some((person) => person.email.toLowerCase() === order.email.toLowerCase()))
      .filter((order, index, list) => list.findIndex((item) => item.email.toLowerCase() === order.email.toLowerCase() && phoneKey(item.phone) === phoneKey(order.phone)) === index)
      .map((order) => ({
        key: `order-${order.email}-${phoneKey(order.phone)}`,
        name: order.customerName,
        email: order.email,
        phone: order.phone,
        role: "От поръчка",
      })),
  ];
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState<"all" | "account" | "guest" | "flagged" | "admin">("all");
  const flaggedOf = (person: (typeof people)[number]) =>
    unclaimedEmails.has(person.email.toLowerCase()) || (latestCheck(checks, person.phone)?.count ?? 0) > 0;
  const shown = people.filter((person) => {
    if (kind === "account" && person.role !== "Клиент") return false;
    if (kind === "guest" && person.role !== "От поръчка") return false;
    if (kind === "admin" && person.role !== "Админ") return false;
    if (kind === "flagged" && !flaggedOf(person)) return false;
    return matches(query, person.name, person.email, person.phone);
  });
  const paged = usePaged(shown, [query, kind]);

  const kinds: { id: typeof kind; label: string; count: number }[] = [
    { id: "all", label: "Всички", count: people.length },
    { id: "account", label: "С профил", count: people.filter((person) => person.role === "Клиент").length },
    { id: "guest", label: "Само от поръчка", count: people.filter((person) => person.role === "От поръчка").length },
    { id: "flagged", label: "Със сигнал", count: people.filter(flaggedOf).length },
    { id: "admin", label: "Админи", count: people.filter((person) => person.role === "Админ").length },
  ];

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader title="Клиенти" hint="Хората с профил и тези, които са поръчали без регистрация." />
      <div className="mt-5 flex flex-col gap-2">
        <Tabs label="Вид" value={kind} onChange={setKind} options={kinds} className="w-fit" />
        <SearchBox value={query} onChange={setQuery} placeholder="Име, имейл или телефон" />
      </div>
      {kind === "flagged" ? <Notice>Тук са хората с непотърсена пратка или сигнал за телефона в Некоректен.</Notice> : null}
      {shown.length === 0 ? <Empty>Няма хора за този избор.</Empty> : null}
      <ul className="mt-4 divide-y divide-slate-100 overflow-hidden rounded-2xl bg-white ring-1 ring-slate-200 empty:hidden">
        {paged.items.map((person) => {
          const check = latestCheck(checks, person.phone);
          const missed = unclaimedEmails.has(person.email.toLowerCase());
          const flagged = missed || (check?.count ?? 0) > 0;
          return (
            <li key={person.key} className={`flex flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-5`}>
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-2 text-sm font-medium">
                  {flagged ? <span className="inline-block h-2 w-2 shrink-0 rounded-full bg-red-600" /> : null}
                  <span className="min-w-0 break-words">{person.name}</span>
                </p>
                <p className={`mt-1 break-all text-sm text-slate-500`}>
                  {person.email}{person.phone ? ` · ${person.phone}` : ""}
                </p>
                {missed || check ? (
                  <p className={`mt-1 text-xs ${flagged ? "text-rose-800" : "text-slate-500"}`}>
                    {missed ? "Непотърсена пратка" : ""}
                    {missed && check ? " · " : ""}
                    {check ? (check.count > 0 ? `Некоректен · ${check.count === 1 ? "1 сигнал" : `${check.count} сигнала`}` : "Некоректен · няма сигнали") : ""}
                    {check ? ` · ${stamp(check.checkedAt)}` : ""}
                  </p>
                ) : null}
              </div>
              <p className={`text-sm text-slate-500`}>{person.role}</p>
            </li>
          );
        })}
      </ul>
      <Pager paged={paged} unit="души" />
    </div>
  );
}
