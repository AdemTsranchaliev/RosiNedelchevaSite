import { publicPath } from "@/lib/public-path";

export const demoMode = process.env.NEXT_PUBLIC_DEMO === "true";

type Order = {
  id: number;
  number: string;
  customerName: string;
  phone: string;
  email: string;
  city: string;
  address: string;
  note: string;
  paymentMethod: string;
  courier?: string;
  deliveryType: string;
  officeCode: string | null;
  officeName: string | null;
  total: number;
  promoCode: string | null;
  discountPercent: number;
  status: string;
  isTest?: boolean;
  trackingCode: string | null;
  labelUrl: string | null;
  createdAt: string;
  items: { productId: number; title: string; price: number; quantity: number }[];
  history: { status: string; note: string; at: string }[];
};

type Review = {
  id: number;
  productId: number;
  orderId: number;
  orderNumber: string;
  email: string;
  authorName: string;
  city: string;
  rating: number;
  body: string;
  images: string[];
  status: string;
  createdAt: string;
};

const now = Date.now();
const day = 24 * 60 * 60 * 1000;

function iso(daysAgo: number, hours = 0) {
  return new Date(now - daysAgo * day - hours * 60 * 60 * 1000).toISOString();
}

const orders: Order[] = [];

const products = [
  {
    id: 1,
    name: "Справяне с тревожността",
    subtitle: "Инструмент за самопомощ, самоосъзнаване и вътрешна устойчивост",
    description: "Терапевтични карти за самопомощ, самоосъзнаване и вътрешна устойчивост.",
    details: "Създадени са от практиката на Росица Неделчева. Помагат тревожността да се разбира постепенно.",
    price: 39.99,
    imageUrl: publicPath("/images/site/rosi-hero.webp"),
    images: [publicPath("/images/site/rosi-hero.webp"), publicPath("/images/site/rosi-cards-desk.webp"), publicPath("/images/site/rosi-cards-detail.webp"), publicPath("/images/cards-fan.webp")],
    videoUrl: null,
    highlights: ["100 карти", "6 раздела с въпроси, насоки и техники", "За хора с тревожност и за психолози/терапевти", "Създадени от практикуващ психолог и психотерапевт"],
    specs: [
      { lead: "100", detail: "карти" },
      { lead: "6", detail: "раздела" },
      { lead: "Кутия", detail: "целият комплект" },
      { lead: "Език", detail: "български" },
    ],
    stock: 40,
    isActive: true,
  },
];

const reviews: Review[] = [];

const store = {
  orders,
  products,
  reviews,
  users: [
    { id: 1, name: "Росица Неделчева", email: "admin@ertherapybg.com", role: "Admin", createdAt: iso(40) },
  ],
  blog: [
    {
      id: 1,
      slug: "kakvo-e-trevozhnost",
      title: "Какво е тревожността и как да я разпознаем",
      excerpt: "Тревожността не е само „мислене твърде много“.",
      date: "2026-03-12",
      readMinutes: 5,
      image: publicPath("/images/site/rosi-cards-shelf.webp"),
      imageAlt: "Росица Неделчева с терапевтичните карти",
      body: "Тревожността е естествена човешка реакция.",
      isPublished: true,
    },
    {
      id: 2,
      slug: "resursi-pri-trevozhnost",
      title: "Ресурси, свързаност и самоподкрепа",
      excerpt: "Когато тревожността ни насочва към това, което не е наред, ресурсите ни връщат към опората.",
      date: "2026-02-20",
      readMinutes: 4,
      image: publicPath("/images/site/rosi-smile.webp"),
      imageAlt: "Портрет на Росица Неделчева",
      body: "Ресурсите не означават, че трудността изчезва.",
      isPublished: true,
    },
  ],
  promotions: [
    {
      id: 1,
      name: "Ноември",
      description: "20% до края на декември",
      percent: 20,
      productIds: [] as number[],
      startsAt: "2026-11-01T00:00:00.000Z",
      endsAt: "2026-12-31T21:59:59.000Z",
      isActive: true,
    },
  ],
  codes: [] as { id: number; code: string; percent: number; used: number; maxUses: number; expiresAt: string; isActive: boolean }[],
  banner: { text: "", href: "/karti", isActive: false },
  subscribers: [] as { id: number; email: string; createdAt: string }[],
  campaigns: [] as { id: number; subject: string; body: string; recipients: number; status: string; createdAt: string }[],
  courier: {
    useDemo: true,
    username: "",
    password: "",
    senderName: "Росица Неделчева",
    senderPhone: "",
    city: "София",
    postCode: "1000",
    street: "Примерна",
    streetNumber: "1",
    weight: 0.6,
    description: "Терапевтични карти",
  },
  checks: [] as { id: number; orderId: number | null; name: string; email: string; phone: string; count: number; checkedAt: string; reports: [] }[],
};

const admin = {
  id: 1,
  name: "Росица Неделчева",
  email: "admin@ertherapybg.com",
  role: "Admin",
  createdAt: iso(40),
};

const emailCatalog = [
  ["order-received", "Поръчки", "Нова поръчка", "Потвърждение към клиента веднага след поръчка."],
  ["order-admin", "Поръчки", "Нова поръчка към теб", "Известие с данните за доставка."],
  ["order-confirmed", "Поръчки", "Потвърдена", "Поръчката се подготвя."],
  ["order-shipped", "Поръчки", "Изпратена", "Товарителница и очакване на пратката."],
  ["order-at-office", "Поръчки", "В офис на куриер", "Напомняне, че пратката чака в офис на Еконт."],
  ["order-completed", "Поръчки", "Завършена", "След като пратката е взета."],
  ["welcome", "Хора", "Добре дошъл", "Писмо след регистрация."],
  ["newsletter", "Хора", "Бюлетин", "Потвърждение за абонамент."],
  ["november-20", "Кампании", "20% до края на декември", "Отстъпката важи сама за цялата сума до 31 декември. Няма код."],
  ["custom", "Кампании", "Свой текст", "Тема и текст, които напишеш, в стила на сайта."],
  ["cart-recovery", "Магазин", "Изоставена количка", "Ръчно писмо към човек, който е въвел имейл, но не е завършил поръчката."],
  ["cart-sale-20", "Магазин", "Изоставена количка · −20%", "Количката е запазена и в момента има 20% намаление. Отстъпката се прилага сама, без код."],
  ["review-invite", "Магазин", "Покана за отзив", "След завършена поръчка, с линк за оценка и снимка."],
  ["review-reminder", "Магазин", "Напомняне за отзив", "Ръчно писмо от завършена поръчка, с молба за отзив."],
].map(([id, group, name, description]) => ({ id, group, name, description }));

function nextId(items: { id: number }[]) {
  return items.reduce((max, item) => Math.max(max, item.id), 0) + 1;
}

function jsonBody(init: RequestInit) {
  if (typeof init.body !== "string") return {};
  try {
    return JSON.parse(init.body) as Record<string, unknown>;
  } catch {
    return {};
  }
}

function publishedReviews(productId: number) {
  const list = store.reviews.filter((item) => item.productId === productId && item.status === "published");
  const average = list.length ? list.reduce((sum, item) => sum + item.rating, 0) / list.length : 0;
  return {
    productId,
    average,
    count: list.length,
    reviews: list.map((item) => ({
      id: item.id,
      authorName: item.authorName,
      city: item.city,
      rating: item.rating,
      body: item.body,
      images: item.images,
      createdAt: item.createdAt,
    })),
  };
}

function readFile(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Снимката не се прочете."));
    reader.readAsDataURL(file);
  });
}

function activePromotion() {
  const now = Date.now();
  return (
    store.promotions
      .filter((item) => item.isActive && new Date(item.startsAt).getTime() <= now && new Date(item.endsAt).getTime() >= now)
      .sort((a, b) => b.percent - a.percent || new Date(a.endsAt).getTime() - new Date(b.endsAt).getTime())[0] ?? null
  );
}

export async function demoCall(path: string, init: RequestInit = {}): Promise<unknown> {
  const method = (init.method ?? "GET").toUpperCase();
  const url = new URL(path, "http://demo.local");
  const route = url.pathname.replace(/\/$/, "");
  const body = jsonBody(init);

  if (route === "/api/auth/login") {
    const email = String(body.email ?? "").trim().toLowerCase();
    const password = String(body.password ?? "");
    if (email === admin.email && password === "RosiAdmin2026!") {
      return { token: "demo-admin", user: admin };
    }
    const customer = store.users.find((user) => user.email === email && user.role !== "Admin");
    if (customer && password.length >= 6) return { token: `demo-${customer.id}`, user: customer };
    throw new Error("Имейлът или паролата не съвпадат.");
  }

  if (route === "/api/auth/register") {
    const user = {
      id: nextId(store.users),
      name: String(body.name ?? "Клиент"),
      email: String(body.email ?? "").trim().toLowerCase(),
      role: "Customer",
      createdAt: new Date().toISOString(),
    };
    store.users.push(user);
    return { token: `demo-${user.id}`, user };
  }

  if (route === "/api/auth/me") return admin;

  if (route === "/api/offers") {
    return { promotion: activePromotion(), banner: store.banner.isActive ? store.banner : { text: "", href: "", isActive: false } };
  }

  if (route === "/api/orders" && method === "GET") return store.orders;
  if (route === "/api/orders" && method === "POST") {
    if (!body.acceptedTerms) throw new Error("Потвърдете, че приемате условията.");
    const courier = String(body.courier ?? "econt") === "boxnow" ? "boxnow" : "econt";
    if (courier === "boxnow" && String(body.paymentMethod ?? "card") !== "card") {
      throw new Error("BOX NOW се плаща само с карта.");
    }
    if (courier === "boxnow" && !body.officeCode) throw new Error("Изберете автомат на BOX NOW.");
    const order: Order = {
      id: nextId(store.orders),
      number: String(body.number ?? `RN-DEMO-${1100 + store.orders.length}`),
      customerName: String(body.customerName ?? ""),
      phone: String(body.phone ?? ""),
      email: String(body.email ?? ""),
      city: String(body.city ?? ""),
      address: String(body.address ?? ""),
      note: String(body.note ?? ""),
      paymentMethod: courier === "boxnow" ? "card" : String(body.paymentMethod ?? "card"),
      courier,
      deliveryType: courier === "boxnow" ? "locker" : String(body.deliveryType ?? "address"),
      officeCode: (body.officeCode as string | null) ?? null,
      officeName: (body.officeName as string | null) ?? null,
      total: Number(body.total ?? 0),
      promoCode: (body.promoCode as string | null) ?? null,
      discountPercent: 0,
      status: "new",
      isTest: String(body.email ?? "").trim().toLowerCase() === "admin@rosinedelcheva.com",
      trackingCode: null,
      labelUrl: null,
      createdAt: new Date().toISOString(),
      items: Array.isArray(body.items) ? (body.items as Order["items"]) : [],
      history: [{ status: "new", note: "", at: new Date().toISOString() }],
    };
    store.orders.unshift(order);
    return order;
  }
  if (route === "/api/orders/mine") return store.orders.slice(0, 2);

  const deleteMatch = route.match(/^\/api\/orders\/(\d+)$/);
  if (deleteMatch && method === "DELETE") {
    const id = Number(deleteMatch[1]);
    const order = store.orders.find((item) => item.id === id);
    if (!order) throw new Error("Поръчката не е намерена.");
    if (!order.isTest && order.email.trim().toLowerCase() !== "admin@rosinedelcheva.com") {
      throw new Error("Само тестова поръчка може да се изтрие.");
    }
    store.orders = store.orders.filter((item) => item.id !== id);
    return {};
  }

  const statusMatch = route.match(/^\/api\/orders\/(\d+)\/status$/);
  if (statusMatch && method === "PATCH") {
    const order = store.orders.find((item) => item.id === Number(statusMatch[1]));
    if (!order) throw new Error("Поръчката не е намерена.");
    order.status = String(body.status ?? order.status);
    order.history.push({ status: order.status, note: String(body.note ?? ""), at: new Date().toISOString() });
    return order;
  }

  const officeReminderMatch = route.match(/^\/api\/orders\/(\d+)\/office-reminder$/);
  if (officeReminderMatch && method === "POST") {
    const order = store.orders.find((item) => item.id === Number(officeReminderMatch[1]));
    if (!order) throw new Error("Поръчката не е намерена.");
    if (!order.email.includes("@")) throw new Error("Поръчката няма имейл.");
    order.history.push({
      status: order.status,
      note: "Изпратено напомняне: пратката е в офис на куриер.",
      at: new Date().toISOString(),
    });
    return order;
  }

  const reviewReminderMatch = route.match(/^\/api\/orders\/(\d+)\/review-reminder$/);
  if (reviewReminderMatch && method === "POST") {
    const order = store.orders.find((item) => item.id === Number(reviewReminderMatch[1]));
    if (!order) throw new Error("Поръчката не е намерена.");
    if (order.status !== "completed") throw new Error("Напомняне за отзив се праща само за завършена поръчка.");
    if (!order.email.includes("@")) throw new Error("Поръчката няма имейл.");
    if (store.reviews.some((item) => item.orderId === order.id)) throw new Error("За тази поръчка вече има отзив.");
    order.history.push({
      status: order.status,
      note: "Изпратено напомняне за отзив.",
      at: new Date().toISOString(),
    });
    return order;
  }

  const nekoMatch = route.match(/^\/api\/orders\/(\d+)\/nekorekten$/);
  if (nekoMatch) {
    const order = store.orders.find((item) => item.id === Number(nekoMatch[1]));
    return { count: 0, phone: order?.phone ?? "", checkedAt: new Date().toISOString(), reports: [] };
  }

  if (route === "/api/products/manage" || (route === "/api/products" && method === "GET")) return store.products;
  if (route === "/api/products" && method === "POST") {
    const product = { ...products[0], ...(body as object), id: nextId(store.products), isActive: true };
    store.products.push(product);
    return product;
  }
  const productMatch = route.match(/^\/api\/products\/(\d+)$/);
  if (productMatch && method === "PUT") {
    const product = store.products.find((item) => item.id === Number(productMatch[1]));
    if (!product) throw new Error("Продуктът не е намерен.");
    Object.assign(product, body);
    return product;
  }
  if (productMatch && method === "DELETE") {
    const product = store.products.find((item) => item.id === Number(productMatch[1]));
    if (product) product.isActive = false;
    return undefined;
  }

  if (route === "/api/blog/manage") return store.blog;
  if (route === "/api/blog" && method === "GET") {
    return store.blog.filter((post) => post.isPublished).sort((a, b) => b.date.localeCompare(a.date));
  }
  const blogSlug = route.match(/^\/api\/blog\/([^/]+)$/);
  if (blogSlug && method === "GET" && !/^\d+$/.test(blogSlug[1])) {
    const published = store.blog.find((item) => item.slug === decodeURIComponent(blogSlug[1]) && item.isPublished);
    if (!published) throw new Error("Статията не е намерена.");
    return published;
  }
  if (route === "/api/blog" && method === "POST") {
    const post = { id: nextId(store.blog), isPublished: true, ...(body as object) };
    store.blog.unshift(post as (typeof store.blog)[number]);
    return post;
  }
  const blogMatch = route.match(/^\/api\/blog\/(\d+)$/);
  if (blogMatch && method === "PUT") {
    const post = store.blog.find((item) => item.id === Number(blogMatch[1]));
    if (post) Object.assign(post, body);
    return post;
  }
  if (blogMatch && method === "DELETE") {
    const index = store.blog.findIndex((item) => item.id === Number(blogMatch[1]));
    if (index >= 0) store.blog.splice(index, 1);
    return undefined;
  }

  if (route === "/api/users") return store.users;
  if (route === "/api/users/reputation") return store.checks;
  if (route === "/api/promotions" && method === "GET") return store.promotions;
  if (route === "/api/promotions" && method === "POST") {
    const item = { id: nextId(store.promotions), name: "", description: "", percent: 0, productIds: [] as number[], startsAt: "", endsAt: "", isActive: true, ...(body as object) };
    store.promotions.unshift(item);
    return item;
  }
  const promoMatch = route.match(/^\/api\/promotions\/(\d+)$/);
  if (promoMatch) {
    const item = store.promotions.find((entry) => entry.id === Number(promoMatch[1]));
    if (item) Object.assign(item, body);
    return item;
  }
  if (route === "/api/promo-codes" && method === "GET") return store.codes;
  if (route === "/api/promo-codes" && method === "POST") {
    const item = { id: nextId(store.codes), used: 0, isActive: true, ...(body as object) };
    store.codes.unshift(item as (typeof store.codes)[number]);
    return item;
  }
  const codeMatch = route.match(/^\/api\/promo-codes\/(\d+)$/);
  if (codeMatch) {
    const item = store.codes.find((entry) => entry.id === Number(codeMatch[1]));
    if (item) Object.assign(item, body);
    return item;
  }
  if (route === "/api/promo/quote") {
    const code = String(body.code ?? "").trim().toUpperCase();
    const subtotal = Number(body.subtotal ?? 0);
    const match = store.codes.find((item) => item.code === code && item.isActive);
    const promotion = activePromotion();
    if (code && promotion && promotion.percent > 0) {
      const total = Math.round((subtotal - (subtotal * promotion.percent) / 100) * 100) / 100;
      return { ok: true, message: `Промокодът не се комбинира с отстъпката −${promotion.percent}%.`, percent: promotion.percent, code: null, subtotal, total };
    }
    const percent = match?.percent ?? promotion?.percent ?? 0;
    const total = Math.round((subtotal - (subtotal * percent) / 100) * 100) / 100;
    if (code && !match) return { ok: false, message: "Този код не е валиден.", percent: 0, subtotal, total: subtotal };
    return { ok: true, message: percent > 0 ? `${match?.code ?? promotion?.name} · −${percent}%` : "Няма активна отстъпка.", percent, code: match?.code ?? null, subtotal, total };
  }
  if (route === "/api/banner" && method === "GET") return store.banner;
  if (route === "/api/banner" && method === "PUT") {
    Object.assign(store.banner, body);
    return store.banner;
  }
  if (route === "/api/newsletter" && method === "GET") return store.subscribers;
  if (route === "/api/newsletter" && method === "POST") {
    const email = String(body.email ?? "").trim();
    if (!email.includes("@") || !email.includes(".")) throw new Error("Въведете валиден имейл.");
    const subscriber = { id: nextId(store.subscribers), email, createdAt: new Date().toISOString() };
    store.subscribers.unshift(subscriber);
    return { sent: true };
  }
  if (route === "/api/newsletter/unsubscribe") return { unsubscribed: true };
  const subscriberMatch = route.match(/^\/api\/newsletter\/(\d+)$/);
  if (subscriberMatch && method === "DELETE") {
    store.subscribers = store.subscribers.filter((item) => item.id !== Number(subscriberMatch[1]));
    return { removed: true };
  }
  if (route === "/api/campaigns" && method === "GET") return store.campaigns;
  if (route === "/api/campaigns" && method === "POST") {
    const template = String(body.template ?? "custom");
    if (template !== "november-20" && template !== "custom") throw new Error("Избери шаблон за писмото.");
    const subject = template === "november-20" ? "20% отстъпка до края на декември" : String(body.subject ?? "").trim();
    const text = template === "november-20" ? "20% до 31 декември, без код" : String(body.body ?? "").trim();
    if (template === "custom" && (!subject || !text)) throw new Error("Тема и текст са задължителни.");
    const campaign = {
      id: nextId(store.campaigns),
      subject,
      body: text,
      recipients: store.subscribers.length,
      status: store.subscribers.length ? "sent" : "empty",
      createdAt: new Date().toISOString(),
    };
    store.campaigns.unshift(campaign);
    return campaign;
  }
  if (route === "/api/reviews/manage") return store.reviews;
  if (route === "/api/reviews/mine") return [];
  if (route === "/api/reviews" && method === "GET") return publishedReviews(Number(url.searchParams.get("productId") ?? 1));
  const inviteMatch = route.match(/^\/api\/reviews\/invite\/(.+)$/);
  if (inviteMatch) {
    return { productName: "Справяне с тревожността", authorName: "", city: "", used: false };
  }
  if (route === "/api/reviews" && method === "POST") {
    const form = init.body instanceof FormData ? init.body : null;
    const images: string[] = [];
    if (form) {
      for (const photo of form.getAll("photos")) {
        if (photo instanceof File && photo.size > 0) images.push(await readFile(photo));
      }
    }
    const review: Review = {
      id: nextId(store.reviews),
      productId: 1,
      orderId: 0,
      orderNumber: "",
      email: "",
      authorName: String(form?.get("authorName") ?? body.authorName ?? "Клиент"),
      city: "София",
      rating: Number(form?.get("rating") ?? body.rating ?? 5),
      body: String(form?.get("body") ?? body.body ?? ""),
      images,
      status: "pending",
      createdAt: new Date().toISOString(),
    };
    store.reviews.unshift(review);
    return { id: review.id, status: review.status };
  }
  const reviewMatch = route.match(/^\/api\/reviews\/(\d+)$/);
  if (reviewMatch) {
    const review = store.reviews.find((item) => item.id === Number(reviewMatch[1]));
    if (review) review.status = String(body.status ?? review.status);
    return review;
  }
  if (route === "/api/messages" && method === "POST") return { id: 1 };
  if (route === "/api/courier/boxnow/offices" || route === "/api/courier/boxnow/locator") {
    const points = [
      { code: "1842", name: "BOX NOW - Сграда SIVEN", kind: "locker", address: "бул. Черни връх 47А, 1407", city: "София", hours: "24/7", latitude: 42.66246, longitude: 23.31789 },
      { code: "2104", name: "BOX NOW - Пловдив Център", kind: "locker", address: "ул. Главна 10, 4000", city: "Пловдив", hours: "24/7", latitude: 42.15, longitude: 24.75 },
      { code: "3301", name: "BOX NOW - Варна Морска", kind: "locker", address: "ул. Морска 3, 9000", city: "Варна", hours: "24/7", latitude: 43.2141, longitude: 27.9147 },
    ];
    if (route === "/api/courier/boxnow/locator") return points;
    const q = (url.searchParams.get("q") || "").toLocaleLowerCase("bg");
    if (q.length >= 2) {
      return points.filter((office) => `${office.name} ${office.address} ${office.city}`.toLocaleLowerCase("bg").includes(q));
    }
    const city = url.searchParams.get("city") || "";
    return city ? points.filter((office) => office.city === city) : [];
  }
  if (route === "/api/courier/offices" || route === "/api/courier/locator") {
    const points = [
      { code: "1001", name: "София Център", kind: "office", address: "ул. Примерна 1", city: "София", hours: "09:00–18:00", latitude: 42.6977, longitude: 23.3219 },
      { code: "1702", name: "Еконтомат София", kind: "aps", address: "бул. Пример 8", city: "София", hours: "00:00–24:00", latitude: 42.671, longitude: 23.318 },
      { code: "1801", name: "София Econt Drive", kind: "drive", address: "Околовръстен път", city: "София", hours: "08:00–20:00", latitude: 42.65, longitude: 23.38 },
      { code: "4001", name: "Пловдив Център", kind: "office", address: "ул. Главна 2", city: "Пловдив", hours: "09:00–18:00", latitude: 42.1354, longitude: 24.7453 },
      { code: "4702", name: "Еконтомат Пловдив", kind: "aps", address: "бул. Марица 4", city: "Пловдив", hours: "00:00–24:00", latitude: 42.15, longitude: 24.75 },
      { code: "9001", name: "Варна Център", kind: "office", address: "ул. Морска 3", city: "Варна", hours: "09:00–18:00", latitude: 43.2141, longitude: 27.9147 },
    ];
    if (route === "/api/courier/locator") return points;
    const q = (url.searchParams.get("q") || "").toLocaleLowerCase("bg");
    if (q.length >= 2) {
      return points.filter((office) => `${office.name} ${office.address} ${office.city}`.toLocaleLowerCase("bg").includes(q));
    }
    const city = url.searchParams.get("city") || "";
    return city ? points.filter((office) => office.city === city) : [];
  }
  if (route === "/api/courier/cities") {
    const query = (url.searchParams.get("q") || "").toLocaleLowerCase("bg");
    return [
      { name: "София", postCode: "1000", region: "София" },
      { name: "Пловдив", postCode: "4000", region: "Пловдив" },
      { name: "Варна", postCode: "9000", region: "Варна" },
      { name: "Бургас", postCode: "8000", region: "Бургас" },
      { name: "Русе", postCode: "7000", region: "Русе" },
    ].filter((city) => city.name.toLocaleLowerCase("bg").includes(query));
  }
  if (route === "/api/courier/streets") {
    const query = (url.searchParams.get("q") || "").toLocaleLowerCase("bg");
    return ["ул. Витоша", "бул. България", "ул. Граф Игнатиев"].filter((street) => street.toLocaleLowerCase("bg").includes(query));
  }
  if (route === "/api/courier/quote" || route === "/api/courier/compare") {
    const cod = String(body.paymentMethod ?? "") === "cod";
    const side = (office: boolean) => {
      const courier = office ? 4.55 : 5.62;
      const codFee = cod ? 0.61 : 0;
      return {
        amount: Math.round((courier + codFee) * 100) / 100,
        currency: "EUR",
        description: office ? "До офис или еконтомат" : "До адрес",
        courier,
        codFee,
      };
    };
    if (route === "/api/courier/compare") {
      return { office: side(true), address: side(false), officeMessage: null, addressMessage: null };
    }
    return side(String(body.deliveryType ?? "") === "office");
  }
  if (route === "/api/courier/account" && method === "GET") {
    return { demo: true, name: "", template: "", officeCode: "", officeName: "", officeAddress: "" };
  }
  if (route === "/api/courier" && method === "GET") return store.courier;
  if (route === "/api/courier" && method === "PUT") {
    Object.assign(store.courier, body, { password: "" });
    return store.courier;
  }
  const trackMatch = route.match(/^\/api\/courier\/orders\/(\d+)\/track$/);
  if (trackMatch) {
    const order = store.orders.find((item) => item.id === Number(trackMatch[1]));
    return { status: order?.status ?? "new", delivery: "address", officeCode: "", officeName: "", cashOnDelivery: order?.paymentMethod === "cod" };
  }
  const labelMatch = route.match(/^\/api\/courier\/orders\/(\d+)\/label$/);
  if (labelMatch) {
    const order = store.orders.find((item) => item.id === Number(labelMatch[1]));
    if (method === "DELETE") {
      if (!order?.trackingCode) throw new Error("Няма товарителница за изтриване.");
      if (["shipped", "completed", "unclaimed", "returned"].includes(order.status)) {
        throw new Error("Пратката вече е изпратена. Товарителницата не може да се изтрие.");
      }
      order.trackingCode = null;
      order.labelUrl = null;
      return order;
    }
    if (order) {
      order.trackingCode = order.trackingCode || `EC${order.id}000BG`;
      order.labelUrl = "#";
      order.status = "shipped";
    }
    return order;
  }
  if (route === "/api/emails") {
    return { configured: false, from: "rosiinedelcheva@gmail.com", templates: emailCatalog };
  }
  const emailMatch = route.match(/^\/api\/emails\/([^/]+)$/);
  if (emailMatch) {
    const info = emailCatalog.find((item) => item.id === emailMatch[1]) ?? emailCatalog[0];
    return { ...info, subject: info.name, html: `<p style="font-family:Georgia,serif">${info.description}</p>` };
  }
  if (route.endsWith("/test")) throw new Error("SMTP не е настроен. Прегледът е готов, но писмото не може да излезе.");
  if (route === "/api/uploads") return { url: "/images/product-box.webp", kind: "image" };
  if (route === "/api/carts" && method === "GET") return [];
  if (route === "/api/visitors/stats") {
    return { visitors: 0, newVisitors: 0, returning: 0, sessions: 0, pageViews: 0, sources: [], pages: [], days: [] };
  }
  if (route === "/api/visitors" && method === "GET") return [];

  throw new Error("Тази заявка не е част от демото.");
}
