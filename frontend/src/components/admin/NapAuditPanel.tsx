"use client";

import { useEffect, useState } from "react";
import { Loader, Spinner } from "@/components/Loader";
import { API_URL } from "@/lib/api";
import { demoMode } from "@/lib/demo";
import { api, readToken } from "@/lib/session";

type AuditSettings = {
  eik: string;
  vatNumber: string;
  eShopNumber: string;
  domainName: string;
  procId: string;
  vatRate: number | null;
};

type SettingsResponse = { settings: AuditSettings; mailConfigured: boolean };
type SaveResponse = { settings: AuditSettings; problem?: string | null };
type FileKind = "xml" | "xlsx" | "both";

const field = "h-10 w-full rounded-lg border border-slate-200 px-3 text-sm";
const EMAIL_KEY = "rosi-accountant-email";

function pad(value: number) {
  return String(value).padStart(2, "0");
}

function monthRange(month: string) {
  const [year, mon] = month.split("-").map(Number);
  const last = new Date(year, mon, 0).getDate();
  return { from: `${month}-01`, to: `${month}-${pad(last)}` };
}

function previousMonth() {
  const now = new Date();
  const date = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}`;
}

function readEmail() {
  try {
    return localStorage.getItem(EMAIL_KEY) ?? "";
  } catch {
    return "";
  }
}

function rememberEmail(value: string) {
  try {
    localStorage.setItem(EMAIL_KEY, value);
  } catch {
    /* storage blocked */
  }
}

function isEmail(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}

function fileName(header: string | null, fallback: string) {
  if (!header) return fallback;
  const encoded = /filename\*=UTF-8''([^;]+)/i.exec(header);
  if (encoded) return decodeURIComponent(encoded[1]);
  const plain = /filename="?([^";]+)"?/i.exec(header);
  return plain ? plain[1] : fallback;
}

export function NapAuditPanel() {
  const [settings, setSettings] = useState<AuditSettings | null>(null);
  const [mailConfigured, setMailConfigured] = useState(false);
  const [loading, setLoading] = useState(true);
  const [month, setMonth] = useState(previousMonth);
  const [from, setFrom] = useState(() => monthRange(previousMonth()).from);
  const [to, setTo] = useState(() => monthRange(previousMonth()).to);
  const [email, setEmail] = useState(readEmail);
  const [busy, setBusy] = useState<"" | "save" | "send" | FileKind>("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let active = true;
    api<SettingsResponse>("/api/audit/settings")
      .then((next) => {
        if (!active) return;
        setSettings(next.settings);
        setMailConfigured(next.mailConfigured);
      })
      .catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : "Настройките не се заредиха.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  function pickMonth(next: string) {
    setMonth(next);
    if (!next) return;
    const range = monthRange(next);
    setFrom(range.from);
    setTo(range.to);
  }

  function checkPeriod() {
    if (!from || !to) return "Изберете начална и крайна дата.";
    if (from > to) return "Началната дата е след крайната.";
    if (from.slice(0, 7) !== to.slice(0, 7)) return "Периодът трябва да е в един и същ месец и година.";
    return "";
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (!settings) return;
    setBusy("save");
    setError("");
    setNotice("");
    try {
      const next = await api<SaveResponse>("/api/audit/settings", { method: "PUT", body: JSON.stringify(settings) });
      setSettings(next.settings);
      if (next.problem) setError(next.problem);
      else setNotice("Настройките са записани.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Настройките не се записаха.");
    } finally {
      setBusy("");
    }
  }

  async function download(kind: FileKind) {
    const problem = checkPeriod();
    if (problem) {
      setError(problem);
      return;
    }

    if (demoMode) {
      setError("В демо режим файловете не се свалят.");
      return;
    }

    setBusy(kind);
    setError("");
    setNotice("");
    try {
      const token = readToken();
      const query = new URLSearchParams({ from, to, kind });
      const response = await fetch(`${API_URL}/api/audit/file?${query}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!response.ok) {
        let message = "Файлът не се създаде.";
        try {
          const body = (await response.json()) as { message?: string };
          if (body.message) message = body.message;
        } catch {
          /* empty body */
        }
        throw new Error(message);
      }

      const stamp = from.slice(0, 7);
      const fallback = kind === "xml" ? `одиторски-${stamp}.xml` : kind === "xlsx" ? `за-счетоводството-${stamp}.xlsx` : `НАП-${stamp}.zip`;
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = fileName(response.headers.get("Content-Disposition"), fallback);
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Файлът не се създаде.");
    } finally {
      setBusy("");
    }
  }

  async function send(event: React.FormEvent) {
    event.preventDefault();
    const problem = !isEmail(email) ? "Въведете валиден имейл на счетоводителя." : checkPeriod();
    if (problem) {
      setError(problem);
      return;
    }

    setBusy("send");
    setError("");
    setNotice("");
    try {
      const target = email.trim();
      const result = await api<{ to: string; sales: number; returns: number }>("/api/audit/send", {
        method: "POST",
        body: JSON.stringify({ email: target, from, to }),
      });
      rememberEmail(target);
      setNotice(`Изпратено до ${result.to}: ${result.sales} продажби${result.returns ? `, ${result.returns} връщания` : ""}.`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Писмото не тръгна.");
    } finally {
      setBusy("");
    }
  }

  const update = (patch: Partial<AuditSettings>) => setSettings((current) => (current ? { ...current, ...patch } : current));

  return (
    <div className="mx-auto max-w-4xl">
      <h1 className="text-2xl font-semibold tracking-tight">Одиторски файл за НАП</h1>
      <p className="mt-2 text-sm text-slate-500">
        Месечен файл по Приложение № 38 към Наредба Н-18. Влизат поръчките, доставени през месеца, а връщанията са отделно. Подава се в портала на НАП от 1-во до 15-о число на следващия месец.
      </p>
      {error ? <p className="mt-3 text-sm text-rose-700">{error}</p> : null}
      {notice ? <p className="mt-3 text-sm text-teal-800">{notice}</p> : null}
      {loading ? <Loader label="Зареждаме настройките…" className="py-10" /> : null}

      {settings ? (
        <form onSubmit={save} className="mt-5 rounded-2xl bg-white p-4 ring-1 ring-slate-200">
          <h2 className="text-sm font-medium">Данни на магазина</h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <label className="text-sm text-slate-600">
              ЕИК
              <input className={`${field} mt-1`} inputMode="numeric" value={settings.eik} readOnly title="От регистрацията в НАП" />
            </label>
            <label className="text-sm text-slate-600">
              ДДС номер
              <input className={`${field} mt-1`} value={settings.vatNumber} onChange={(event) => update({ vatNumber: event.target.value })} placeholder="BG… — ЕИК се взима от него, ако е празен" />
            </label>
            <label className="text-sm text-slate-600">
              Номер на е-магазина
              <input className={`${field} mt-1`} value={settings.eShopNumber} readOnly title="От регистрацията по Приложение № 33" />
            </label>
            <label className="text-sm text-slate-600">
              Домейн
              <input className={`${field} mt-1`} value={settings.domainName} readOnly title="От регистрацията по Приложение № 33" />
            </label>
            <label className="text-sm text-slate-600">
              Доставчик на платежни услуги (proc_id)
              <input className={`${field} mt-1`} value={settings.procId} onChange={(event) => update({ procId: event.target.value })} placeholder="IE3206488LH (Stripe)" />
            </label>
            <label className="text-sm text-slate-600">
              ДДС ставка, %
              <input
                className={`${field} mt-1`}
                type="number"
                min={0}
                max={100}
                step={1}
                value={settings.vatRate ?? ""}
                onChange={(event) => update({ vatRate: event.target.value === "" ? null : Math.trunc(Number(event.target.value)) })}
                placeholder="Празно: 20 при BG номер, иначе 0"
              />
            </label>
          </div>
          <button type="submit" disabled={busy !== ""} className="mt-3 inline-flex h-10 items-center gap-2 rounded-lg bg-slate-900 px-4 text-sm text-white disabled:opacity-70">
            {busy === "save" ? <Spinner /> : null}
            Запази
          </button>
        </form>
      ) : null}

      <section className="mt-4 rounded-2xl bg-white p-4 ring-1 ring-slate-200">
        <h2 className="text-sm font-medium">Период</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          <label className="text-sm text-slate-600">
            Месец
            <input className={`${field} mt-1`} type="month" value={month} onChange={(event) => pickMonth(event.target.value)} />
          </label>
          <label className="text-sm text-slate-600">
            От
            <input className={`${field} mt-1`} type="date" value={from} onChange={(event) => setFrom(event.target.value)} />
          </label>
          <label className="text-sm text-slate-600">
            До
            <input className={`${field} mt-1`} type="date" value={to} onChange={(event) => setTo(event.target.value)} />
          </label>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          {([
            ["xml", "Само XML"],
            ["xlsx", "Само Excel"],
            ["both", "Двата файла"],
          ] as [FileKind, string][]).map(([kind, label]) => (
            <button
              key={kind}
              type="button"
              disabled={busy !== ""}
              onClick={() => download(kind)}
              className="inline-flex h-10 items-center gap-2 rounded-lg px-4 text-sm ring-1 ring-slate-300 disabled:opacity-70"
            >
              {busy === kind ? <Spinner /> : null}
              {label}
            </button>
          ))}
        </div>
        <p className="mt-2 text-xs text-slate-500">XML-ът се качва в НАП. Excel-ът е за счетоводството и не се подава.</p>

        <form onSubmit={send} className="mt-5 border-t border-slate-100 pt-4">
          <h2 className="text-sm font-medium">Изпрати на счетоводителя</h2>
          {!loading && !mailConfigured ? (
            <p className="mt-1 text-sm text-amber-700">Пощата на магазина не е настроена. Свалете двата файла и ги изпратете ръчно.</p>
          ) : null}
          <div className="mt-3 flex flex-col gap-2 sm:flex-row">
            <input className={field} type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="Имейл на счетоводителя" />
            <button type="submit" disabled={busy !== ""} className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 text-sm text-white disabled:opacity-70">
              {busy === "send" ? <Spinner /> : null}
              Изпрати двата файла
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
