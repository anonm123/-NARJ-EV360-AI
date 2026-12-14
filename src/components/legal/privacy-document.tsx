import Link from 'next/link';
import { Languages, ShieldCheck, Trash2 } from 'lucide-react';
import { PRIVACY, PRIVACY_UPDATED, PRIVACY_VERSION, UI, controllerInfo, type Block, type Lang } from '@/lib/legal/privacy';

/** Herkese açık gizlilik politikası (TR/EN). Üyelik gerektirmez; Google Play'de bağlantı olarak kullanılır. */
export function PrivacyDocument({ lang }: { lang: Lang }) {
  const ui = UI[lang];
  const sections = PRIVACY[lang];
  const c = controllerInfo();
  const deletionIds = new Set(['silme', 'deletion']);
  return (
    <article lang={lang} className="shell max-w-3xl pb-16 pt-28 sm:pt-36">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs font-semibold uppercase tracking-[0.22em] text-neon">{ui.eyebrow}</p>
        <Link
          href={ui.switchHref}
          hrefLang={lang === 'tr' ? 'en' : 'tr'}
          className="inline-flex min-h-11 items-center gap-2 rounded-full border border-line px-4 text-sm font-semibold hover:border-neon/50"
        >
          <Languages className="size-4" aria-hidden /> {ui.switchLabel}
        </Link>
      </div>
      <h1 className="mt-4 text-[clamp(2rem,1.5rem+2vw,3rem)] font-semibold">{ui.title}</h1>
      <p className="mt-3 text-sm text-subtle">
        {ui.updated}: {PRIVACY_UPDATED[lang]} · {ui.version} {PRIVACY_VERSION}
      </p>
      <p className="mt-4 flex items-start gap-2 rounded-2xl border border-line bg-white/[0.02] p-4 text-sm text-muted">
        <ShieldCheck className="mt-0.5 size-4 shrink-0 text-neon" aria-hidden /> {ui.draft}
      </p>

      <nav aria-label={ui.toc} className="mt-8 rounded-2xl border border-line p-5">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-subtle">{ui.toc}</p>
        <ol className="mt-3 grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
          {sections.map((s) => (
            <li key={s.id}>
              <a href={`#${s.id}`} className="inline-flex min-h-11 items-center text-muted hover:text-neon">{s.title}</a>
            </li>
          ))}
        </ol>
      </nav>

      <div className="mt-6 text-[0.98rem] leading-relaxed text-muted">
        {sections.map((s) => (
          <section key={s.id} id={s.id} aria-labelledby={`${s.id}-h`} className="scroll-mt-28 pt-8">
            <h2 id={`${s.id}-h`} className="font-display text-xl font-semibold text-fg">{s.title}</h2>
            <div className="mt-4 space-y-4">
              {s.blocks.map((b, i) => (
                <BlockView key={i} b={b} lang={lang} controller={c} />
              ))}
              {deletionIds.has(s.id) && (
                <Link href="/hesap-silme" className="inline-flex min-h-11 items-center gap-2 rounded-full border border-line px-4 text-sm font-semibold text-fg hover:border-neon/50">
                  <Trash2 className="size-4" aria-hidden /> {ui.controllerLabels.deletion}
                </Link>
              )}
            </div>
          </section>
        ))}
      </div>
    </article>
  );
}

function BlockView({ b, lang, controller }: { b: Block; lang: Lang; controller: ReturnType<typeof controllerInfo> }) {
  const ui = UI[lang];
  if ('p' in b && b.p === '__CONTROLLER__') {
    return (
      <dl className="grid gap-3 rounded-2xl border border-line p-5 text-sm sm:grid-cols-[auto_1fr] sm:gap-x-6">
        <dt className="text-subtle">{ui.controllerLabels.name}</dt>
        <dd className="font-semibold text-fg">{controller.name}</dd>
        {controller.address && (
          <>
            <dt className="text-subtle">{ui.controllerLabels.address}</dt>
            <dd className="text-fg">{controller.address}</dd>
          </>
        )}
        <dt className="text-subtle">{ui.controllerLabels.contact}</dt>
        <dd className="flex flex-wrap gap-x-4">
          {controller.email && (
            <a href={`mailto:${controller.email}`} className="inline-flex min-h-11 items-center text-neon underline-offset-2 hover:underline">{controller.email}</a>
          )}
          <Link href="/iletisim" className="inline-flex min-h-11 items-center text-neon underline-offset-2 hover:underline">{ui.contactForm}</Link>
        </dd>
      </dl>
    );
  }
  if ('p' in b) return <p>{b.p}</p>;
  if ('note' in b) return <p className="rounded-xl border border-warn/30 bg-warn/5 p-3 text-sm">{b.note}</p>;
  if ('ul' in b)
    return (
      <ul className="space-y-2">
        {b.ul.map((x) => (
          <li key={x} className="ml-5 list-disc">{x}</li>
        ))}
      </ul>
    );
  return (
    <>
      {/* Telefon: her satır bir kart (yatay kaydırma yok) */}
      <ul className="space-y-3 sm:hidden">
        {b.table.rows.map((r) => (
          <li key={r[0]} className="rounded-2xl border border-line p-4 text-sm">
            <p className="font-semibold text-fg">{r[0]}</p>
            <dl className="mt-2 space-y-2">
              {r.slice(1).map((cell, i) => (
                <div key={i}>
                  <dt className="text-xs uppercase tracking-wider text-subtle">{b.table.head[i + 1]}</dt>
                  <dd>{cell}</dd>
                </div>
              ))}
            </dl>
          </li>
        ))}
      </ul>
    <div className="hidden overflow-x-auto rounded-2xl border border-line sm:block">
      <table className="w-full min-w-[560px] text-left text-sm">
        <thead className="bg-surface-2 text-xs uppercase tracking-wider text-subtle">
          <tr>{b.table.head.map((h) => <th key={h} scope="col" className="px-4 py-3 font-semibold">{h}</th>)}</tr>
        </thead>
        <tbody className="divide-y divide-line align-top">
          {b.table.rows.map((r) => (
            <tr key={r[0]}>
              {r.map((cell, i) => (
                <td key={i} className={i === 0 ? 'px-4 py-3 font-semibold text-fg' : 'px-4 py-3'}>{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
    </>
  );
}
