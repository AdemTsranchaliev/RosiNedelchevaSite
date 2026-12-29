"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Loader } from "@/components/Loader";
import { matches, Pager, SearchBox, usePaged } from "@/components/admin/ListControls";
import { CourierNote, isBoxNow, isTestOrder, LabelButton, shipmentTrack, StatusBadge, TestBadge, waybillLocked, type ShopOrder } from "@/components/admin/order-tools";
import { btn, card, ConfirmDialog, Empty, fieldLabel, input, listCard, Notice, PageHeader, Switch, Tabs, Toast } from "@/components/admin/ui";
import { api } from "@/lib/session";

export function CouriersPanel({ orders, onChange }: { orders: ShopOrder[]; onChange: () => Promise<void> }) {
  const [settings, setSettings] = useState<CourierSettings | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [target, setTarget] = useState<{ order: ShopOrder; remove: boolean } | null>(null);
  const [view, setView] = useState<"shipments" | "settings">("shipments");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState("");
  const [settingsLoading, setSettingsLoading] = useState(true);
  const [account, setAccount] = useState<CourierAccount | null>(null);

  useEffect(() => {
    api<CourierSettings>("/api/courier")
      .then(setSettings)
      .catch((cause: unknown) => setError(cause instanceof Error ? cause.message : "Настройките не се заредиха."))
      .finally(() => setSettingsLoading(false));
    api<CourierAccount>("/api/courier/account")
      .then(setAccount)
      .catch(() => setAccount(null));
  }, []);

  const [courierQuery, setCourierQuery] = useState("");
  const [labelFilter, setLabelFilter] = useState<"none" | "has" | "all">("none");
  const waitingAll = orders.filter((order) => order.status !== "cancelled" && order.status !== "completed" && order.status !== "returned");
  const waiting = waitingAll.filter((order) => {
    if (labelFilter === "none" && order.trackingCode) return false;
    if (labelFilter === "has" && !order.trackingCode) return false;
    return matches(courierQuery, order.number, order.customerName, order.city, order.address, order.trackingCode);
  });
  const waitingPaged = usePaged(waiting, [courierQuery, labelFilter]);

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (!settings) return;
    setError("");
    setSaved("");
    setSaving(true);
    try {
      const next = await api<CourierSettings>("/api/courier", { method: "PUT", body: JSON.stringify(settings) });
      setSettings(next);
      setAccount(await api<CourierAccount>("/api/courier/account"));
      setSaved("Подателят е записан.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Настройките не се записаха.");
    } finally {
      setSaving(false);
    }
  }

  async function run() {
    if (!target) return;
    const { order, remove } = target;
    setBusyId(order.id);
    setError("");
    setSaved("");
    try {
      await api(`/api/courier/orders/${order.id}/label`, { method: remove ? "DELETE" : "POST" });
      setTarget(null);
      setSaved(remove ? `Товарителницата за ${order.number} е изтрита.` : `Товарителницата за ${order.number} е създадена.`);
      await onChange();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : remove ? "Товарителницата не се изтри." : "Товарителницата не се създаде.");
    } finally {
      setBusyId(null);
    }
  }

  const missingPhone = settings !== null && !settings.senderPhone.trim();
  const set = (patch: Partial<CourierSettings>) => setSettings((current) => (current ? { ...current, ...patch } : current));

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader title="Пратки" hint="Създай товарителница с едно натискане. Номерът се записва към поръчката." />
      <Tabs
        label="Изглед"
        value={view}
        onChange={(next) => {
          setView(next);
          setError("");
        }}
        options={[
          { id: "shipments", label: "Пратки" },
          { id: "settings", label: "Настройки на куриерите" },
        ]}
        className="mt-5 w-fit"
      />
      {error && !target ? <Notice tone="error">{error}</Notice> : null}

      {view === "settings" ? (
        settingsLoading ? (
          <Loader label="Зареждаме настройките…" className="py-10" />
        ) : settings ? (
          <form onSubmit={save} className="mt-4 grid gap-4">
            <section className={card}>
              <h2 className="text-base font-semibold">Подател</h2>
              <p className="mt-1 text-sm text-slate-500">Тези данни се печатат на всяка товарителница.</p>
              {missingPhone ? <Notice tone="warning">За BOX NOW е нужен телефон на подателя във формат +359. Без него товарителницата не се създава.</Notice> : null}
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <Field label="Име" value={settings.senderName} onChange={(senderName) => set({ senderName })} />
                <Field label="Телефон" type="tel" placeholder="+359…" value={settings.senderPhone} onChange={(senderPhone) => set({ senderPhone })} />
                <Field label="Град" value={settings.city} onChange={(city) => set({ city })} />
                <Field label="Пощенски код" value={settings.postCode} onChange={(postCode) => set({ postCode })} />
                <Field label="Улица" value={settings.street} onChange={(street) => set({ street })} />
                <Field label="Номер" value={settings.streetNumber} onChange={(streetNumber) => set({ streetNumber })} />
              </div>
            </section>
            <section className={card}>
              <h2 className="text-base font-semibold">Еконт</h2>
              {account && !account.demo && account.template ? (
                <p className="mt-1 text-sm text-slate-500">
                  Договор за наложен платеж {account.template}
                  {account.name ? ` · ${account.name}` : ""}
                </p>
              ) : null}
              {account && !account.demo && account.officeName ? (
                <p className="mt-1 text-sm text-slate-500">
                  Тръгва от офис {account.officeName}
                  {account.officeAddress ? ` · ${account.officeAddress.trim()}` : ""}
                </p>
              ) : null}
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <Field label="Потребител" value={settings.username} onChange={(username) => set({ username })} />
                <Field label="Парола" type="password" placeholder="Попълни само ако я сменяш" value={settings.password} onChange={(password) => set({ password })} />
              </div>
              <div className="mt-4">
                <Switch checked={settings.useDemo} onChange={(useDemo) => set({ useDemo })} label="Демо режим на Еконт" hint="За проба. Товарителниците не са истински." />
              </div>
            </section>
            <section className={card}>
              <h2 className="text-base font-semibold">BOX NOW</h2>
              <p className="mt-1 text-sm text-slate-500">Партньорски акаунт за автомати. Доставката за клиента е безплатна и се плаща само с карта.</p>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <Field label="Client ID" value={settings.boxNowClientId ?? ""} onChange={(boxNowClientId) => set({ boxNowClientId })} />
                <Field label="Client secret" type="password" placeholder="Попълни само ако го сменяш" value={settings.boxNowClientSecret ?? ""} onChange={(boxNowClientSecret) => set({ boxNowClientSecret })} />
                <Field label="API адрес" value={settings.boxNowApiUrl ?? ""} onChange={(boxNowApiUrl) => set({ boxNowApiUrl })} />
                <Field label="Partner ID" value={settings.boxNowPartnerId ?? ""} onChange={(boxNowPartnerId) => set({ boxNowPartnerId })} />
                <Field label="Warehouse ID" value={settings.boxNowWarehouseId ?? ""} onChange={(boxNowWarehouseId) => set({ boxNowWarehouseId })} />
                <label className={fieldLabel}>
                  Размер на клетката
                  <select className={input} value={settings.boxNowCompartmentSize ?? 1} onChange={(event) => set({ boxNowCompartmentSize: Number(event.target.value) })}>
                    <option value={1}>1 · малка</option>
                    <option value={2}>2 · средна</option>
                    <option value={3}>3 · голяма</option>
                  </select>
                </label>
              </div>
            </section>
            <button type="submit" disabled={saving} className={`${btn.primary} sm:justify-self-start`}>
              {saving ? "Записва се…" : "Запази настройките"}
            </button>
          </form>
        ) : null
      ) : (
        <>
          {missingPhone ? (
            <Notice tone="warning">
              Липсва телефон на подателя и BOX NOW няма да приеме пратка.{" "}
              <button type="button" onClick={() => setView("settings")} className="font-medium underline underline-offset-4">
                Попълни го в настройките
              </button>
            </Notice>
          ) : null}
          <div className="mt-4 flex flex-col gap-2 sm:flex-row">
            <Tabs
              label="Товарителница"
              value={labelFilter}
              onChange={setLabelFilter}
              options={[
                { id: "none", label: "Без товарителница", count: waitingAll.filter((order) => !order.trackingCode).length },
                { id: "has", label: "Създадени", count: waitingAll.filter((order) => order.trackingCode).length },
                { id: "all", label: "Всички", count: waitingAll.length },
              ]}
            />
            <SearchBox value={courierQuery} onChange={setCourierQuery} placeholder="Номер, име, град" className="flex-1" />
          </div>
          {waiting.length === 0 ? (
            <Empty>{courierQuery ? "Няма пратки за това търсене." : labelFilter === "none" ? "Всички поръчки имат товарителница." : "Няма пратки."}</Empty>
          ) : (
            <ul className={`mt-3 ${listCard}`}>
              {waitingPaged.items.map((order) => (
                <li key={order.id} className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
                  <div className="min-w-0">
                    <Link href={`/admin/porachki?order=${order.id}`} className="font-medium text-slate-950 underline decoration-slate-300 underline-offset-4">
                      {order.customerName}
                    </Link>
                    {isTestOrder(order) ? <span className="ml-2"><TestBadge /></span> : null}
                    <p className="mt-0.5 text-sm text-slate-600">
                      {order.number} · {isBoxNow(order) ? "BOX NOW" : "Еконт"} · {order.city}, {order.address}
                    </p>
                    <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1">
                      <StatusBadge status={order.status} />
                      <CourierNote status={order.courierStatus} since={order.courierStaySince} until={order.courierStayUntil} />
                      {order.trackingCode ? (
                        <a href={shipmentTrack(order)} target="_blank" rel="noreferrer" className="text-xs text-slate-600 underline decoration-slate-300 underline-offset-4">
                          {order.trackingCode}
                        </a>
                      ) : null}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-wrap gap-2 [&>*]:flex-1 sm:[&>*]:flex-none">
                    {order.trackingCode ? (
                      <>
                        <LabelButton order={order} className={btn.secondary} onError={setError} />
                        {waybillLocked(order) ? null : (
                          <button type="button" onClick={() => { setError(""); setTarget({ order, remove: true }); }} className={btn.dangerQuiet}>
                            Изтрий
                          </button>
                        )}
                      </>
                    ) : (
                      <button type="button" onClick={() => { setError(""); setTarget({ order, remove: false }); }} className={btn.primary}>
                        {isBoxNow(order) ? "Създай в BOX NOW" : "Създай в Еконт"}
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
          <Pager paged={waitingPaged} unit="пратки" />
        </>
      )}
      {target ? (
        <ConfirmDialog
          title={target.remove ? "Изтриване на товарителница" : "Създаване на товарителница"}
          confirmLabel={target.remove ? "Изтрий" : "Създай"}
          busyLabel={target.remove ? "Изтрива се…" : "Създава се…"}
          danger={target.remove}
          busy={busyId === target.order.id}
          error={error}
          onCancel={() => { setTarget(null); setError(""); }}
          onConfirm={run}
        >
          <p>
            {target.order.number} · {target.order.customerName}, {target.order.city}, {target.order.address}
          </p>
          <p className="mt-2">
            {target.remove
              ? `Товарителница ${target.order.trackingCode} ще бъде изтрита в ${isBoxNow(target.order) ? "BOX NOW" : "Еконт"} и махната от поръчката.`
              : isBoxNow(target.order)
                ? "Доставката за клиента е безплатна и е платена с карта."
                : "Клиентът получава SMS. Ако не потърси пратката 7 дни, Еконт я връща и двете доставки са за твоя сметка."}
          </p>
        </ConfirmDialog>
      ) : null}
      <Toast text={saved} onDone={() => setSaved("")} />
    </div>
  );
}

function Field({ label, value, onChange, type = "text", placeholder }: { label: string; value: string; onChange: (value: string) => void; type?: string; placeholder?: string }) {
  return (
    <label className={fieldLabel}>
      {label}
      <input className={input} type={type} value={value} placeholder={placeholder} autoComplete={type === "password" ? "new-password" : "off"} onChange={(event) => onChange(event.target.value)} />
    </label>
  );
}

type CourierAccount = {
  demo: boolean;
  name: string;
  template: string;
  officeCode: string;
  officeName: string;
  officeAddress: string;
};

type CourierSettings = {
  useDemo: boolean;
  username: string;
  password: string;
  senderName: string;
  senderPhone: string;
  city: string;
  postCode: string;
  street: string;
  streetNumber: string;
  weight: number;
  description: string;
  boxNowClientId?: string;
  boxNowClientSecret?: string;
  boxNowApiUrl?: string;
  boxNowPartnerId?: string;
  boxNowWarehouseId?: string;
  boxNowCompartmentSize?: number;
};
