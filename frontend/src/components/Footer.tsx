import Link from "next/link";
import { Monogram } from "@/components/BrandMark";
import { NewsletterForm } from "@/components/NewsletterForm";
import { CookieSettingsButton } from "@/components/CookieConsent";
import { SocialIcon } from "@/components/SocialIcon";
import { footerNav, legalLinks, site, socials } from "@/lib/content";

function LineIcon({ children }: { children: React.ReactNode }) {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" fill="none" aria-hidden>
      {children}
    </svg>
  );
}

function MailIcon() {
  return (
    <LineIcon>
      <rect x="3.5" y="5.5" width="17" height="13" stroke="currentColor" strokeWidth="1.4" />
      <path d="m4 7 8 6 8-6" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
    </LineIcon>
  );
}

export function Footer() {
  return (
    <footer className="bg-paper">
      <NewsletterForm />
      <div className="border-t border-line">
        <div className="mx-auto grid max-w-6xl gap-12 px-5 py-12 md:grid-cols-12 md:items-start md:gap-x-10 md:px-8 md:py-16">
          <div className="md:col-span-5">
            <Link href="/" className="inline-flex items-center gap-3" aria-label={`${site.name} — начало`}>
              <Monogram className="h-11 w-11" />
              <span>
                <span className="block font-display text-xl leading-none tracking-tight text-ink">
                  {site.name}
                </span>
                <span className="mt-1.5 block text-[11px] font-light tracking-wide text-mute">
                  {site.tagline}
                </span>
              </span>
            </Link>
            <p className="mt-5 max-w-sm text-sm font-light leading-relaxed text-mute">
              Терапевтични карти „Справяне с тревожността“ за хора, изпитващи тревожност и за психолози/психотерапевти.
            </p>
          </div>

          <div className="grid min-w-0 grid-cols-2 gap-8 sm:gap-12 md:contents">
            <nav aria-label="Навигация" className="min-w-0 md:col-span-3">
              <p className="text-[11px] font-medium uppercase tracking-[0.2em] text-accent">Навигация</p>
              <ul className="mt-4 space-y-2.5">
                {footerNav.map((link) => (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      className="text-[15px] font-light text-ink-soft transition hover:text-ink"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>

            <div className="min-w-0 md:col-span-4">
              <p className="text-[11px] font-medium uppercase tracking-[0.2em] text-accent">Контакт</p>
              <a
                href={site.emailHref}
                className="mt-4 flex min-w-0 items-center gap-2.5 text-[15px] font-light text-ink-soft transition hover:text-ink"
              >
                <span className="text-accent">
                  <MailIcon />
                </span>
                <span className="min-w-0 break-all">{site.email}</span>
              </a>

              <p className="mt-8 text-[11px] font-medium uppercase tracking-[0.2em] text-accent">Социални</p>
              <ul className="mt-4 flex flex-wrap gap-2">
                {socials.map((item) => (
                  <li key={item.id}>
                    <a
                      href={item.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={item.label}
                      className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-paper-2/70 text-clay transition hover:-translate-y-0.5 hover:border-clay hover:bg-clay hover:text-paper"
                    >
                      <SocialIcon id={item.id} className="h-4 w-4" />
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </div>

      <div className="border-t border-line">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-5 py-5 sm:flex-row sm:items-center sm:justify-between md:px-8">
          <p className="text-[11px] text-mute">
            © {new Date().getFullYear()} {site.name}
          </p>
          <nav aria-label="Документи" className="flex flex-wrap gap-x-5 gap-y-2">
            {legalLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="text-[11px] uppercase tracking-[0.14em] text-mute transition hover:text-ink"
              >
                {link.label}
              </Link>
            ))}
            <CookieSettingsButton className="text-[11px] uppercase tracking-[0.14em] text-mute transition hover:text-ink" />
          </nav>
        </div>
      </div>
    </footer>
  );
}
