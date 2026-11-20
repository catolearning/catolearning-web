'use client';

import Image from 'next/image';
import Link from 'next/link';
import { notFound, useRouter } from 'next/navigation';
import { useEffect, useId, useRef, useState } from 'react';
import { useAuth, useSignInModal } from '@/features/auth';
import { BuyBar, plainText, teaserOf, useCourses } from '@/features/courses';
import { CouponField, useCouponFromLink, WhatsAppPrompt, type CouponPreview } from '@/features/marketing';
import { useMyAttempts } from '@/features/tests/queries/attempts';
import { useMockTestAccess, useTestSeries } from '@/features/tests/queries/mockTests';
import SeriesProgress from '@/features/tests/components/SeriesProgress';
import { seriesItems, seriesPrice } from '@/features/tests/lib/series';
import type { SeriesItem, TestSeries } from '@/features/tests/types';
import cx from '@/shared/lib/cx';
import { track } from '@/shared/lib/analytics';
import { formatDurationShort, formatPrice } from '@/shared/lib/format';
import Badge from '@/shared/ui/Badge';
import { IconCheck, IconChevronDown, IconClock, IconLock, IconTests } from '@/shared/ui/icons';
import QueryState from '@/shared/ui/QueryState';
import { useToast } from '@/shared/ui/Toast';
import card from '@/shared/ui/ProductPage/card.module.css';
import header from '@/shared/ui/ProductPage/header.module.css';
import page from '@/shared/ui/ProductPage/page.module.css';
import syl from '@/shared/ui/ProductPage/syllabus.module.css';

/** The header's subtitle shows this much of the description; "About" only appears when there's more. */
const SUBTITLE_CHARS = 220;
const FOLD_CHARS = 700;
const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`;
const minutesOf = (items: SeriesItem[]) => items.reduce((sum, i) => sum + (i.test?.durationMinutes ?? 0), 0);

function SeriesHeader({ series, owned }: { series: TestSeries; owned: boolean }) {
  const items = seriesItems(series.content);
  return (
    <header className={header.header}>
      <nav aria-label="Breadcrumb" className={header.breadcrumb}>
        <Link href="/mock-tests">Mock tests</Link>
        <span aria-hidden="true">›</span>
        <span aria-current="page" className={header.crumbCurrent}>
          {series.title}
        </span>
      </nav>
      <div className={header.badges}>
        <Badge tone="info">Test series</Badge>
        {series.exam && <Badge tone="neutral">{series.exam}</Badge>}
        {owned && <Badge tone="success">You have this series</Badge>}
      </div>
      <h1 className={header.title}>{series.title}</h1>
      {series.description && <p className={header.subtitle}>{teaserOf(plainText(series.description))}</p>}
      {items.length > 0 && (
        <p className={header.facts}>
          <span>
            <IconTests className={header.factIcon} />
            {plural(series.tests.length, 'mock test')} in {plural(series.content.length, 'section')}
          </span>
          <span>
            <IconClock className={header.factIcon} />
            {formatDurationShort(minutesOf(series.tests.map((t) => ({ testId: t._id, isPreviewFree: false, test: t }))))} of timed practice
          </span>
        </p>
      )}
    </header>
  );
}

interface CardProps {
  series: TestSeries;
  owned: boolean;
  onBuy: () => void;
  onStart: () => void;
  ctaRef: React.Ref<HTMLButtonElement>;
  coupon: CouponPreview | null;
  couponField: React.ReactNode;
  includedWith: { title: string; slug: string }[];
}

// The buying side, like a course's purchase card: thumbnail, price, one button, and what the
// series honestly includes, all computed from the series itself.
function SeriesPurchaseCard({ series, owned, onBuy, onStart, ctaRef, coupon, couponField, includedWith }: CardProps) {
  const price = coupon ? coupon.amount : seriesPrice(series);
  const percentOff = series.price ? Math.round((1 - price / series.price) * 100) : 0;
  const items = seriesItems(series.content);
  const previews = new Set(items.filter((i) => i.isPreviewFree && i.test).map((i) => i.testId)).size;
  const questions = series.tests.reduce((sum, t) => sum + t.questionCount, 0);
  const includes = [
    `${plural(series.tests.length, 'full mock test')} (${questions.toLocaleString('en-IN')} questions)`,
    ...series.content.map((s) => `${s.title}: ${plural(new Set(seriesItems([s]).map((i) => i.testId)).size, 'test')}`),
    previews > 0 && `${plural(previews, 'free preview')} to try first`,
    'Tests added to the series later, at no extra cost',
    'Score, rank and every answer explained after each test',
    'Real exam screen: timer, sections, question palette',
  ].filter(Boolean) as string[];

  return (
    <div className={card.card}>
      {/* A 16:9 picture like a course's, filled by the series' 16:9 thumbnail. */}
      <div className={cx(card.media, page.media)}>
        {series.thumbnail ? (
          <Image className={page.banner} src={series.thumbnail} alt="" width={1280} height={720} sizes="(min-width: 1024px) 400px, 100vw" loading="eager" fetchPriority="high" />
        ) : (
          <div className={page.cover} aria-hidden="true">
            <strong>{series.tests.length}</strong> mock tests
          </div>
        )}
      </div>
      <div className={card.body}>
        {owned ? (
          <p className={card.owned}>
            <IconCheck className={card.ownedIcon} />
            {includedWith.length ? `Included with ${includedWith[0].title}.` : 'You own this series.'}
          </p>
        ) : (
          <div className={card.pricing}>
            <p className={card.price}>{formatPrice(price)}</p>
            {percentOff > 0 && (
              <>
                <p className={card.originalPrice}>
                  <span className="sr-only">Original price </span>
                  {formatPrice(series.price)}
                </p>
                <p className={card.discount}>{percentOff}% off</p>
              </>
            )}
          </div>
        )}
        {!owned && couponField && <div className={card.coupon}>{couponField}</div>}
        {owned ? (
          <button type="button" className={card.cta} onClick={onStart} ref={ctaRef}>
            Start practising
          </button>
        ) : (
          <>
            <button type="button" className={card.cta} onClick={onBuy} ref={ctaRef}>
              Buy now
            </button>
            <p className={card.note}>
              <IconLock className={card.noteIcon} />
              Secure payment via Razorpay · <Link href="/refund-policy">Refund policy</Link>
            </p>
          </>
        )}
        {!owned && includedWith.length > 0 && (
          <p className={card.note}>
            {'Also included with the course '}
            <Link href={`/course/${includedWith[0].slug}`}>{includedWith[0].title}</Link>
          </p>
        )}
        <div className={card.includes}>
          <h2 className={card.includesTitle}>This series includes</h2>
          <ul className={card.includesList}>
            {includes.map((item) => (
              <li key={item}>
                <IconCheck className={card.check} />
                {item}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}

// "Series content", like a course's: numbered sections that open, sub-section titles, a row per test.
function SeriesSyllabus({ series, owned }: { series: TestSeries; owned: boolean }) {
  const ids = useId();
  const { user } = useAuth();
  const attempts = useMyAttempts().data ?? [];
  const [open, setOpen] = useState<Set<number>>(() => new Set(series.content.length ? [0] : []));
  const items = seriesItems(series.content);
  const previews = items.filter((i) => i.isPreviewFree).length;
  const allOpen = series.content.length > 0 && open.size === series.content.length;
  const toggle = (i: number) =>
    setOpen((prev) => {
      const next = new Set(prev);
      if (next.has(i)) next.delete(i);
      else next.add(i);
      return next;
    });

  return (
    <section className={cx(syl.syllabus, page.section)} aria-labelledby={`${ids}-heading`}>
      <div className={syl.head}>
        <h2 id={`${ids}-heading`} className={syl.heading}>
          Series content
        </h2>
        <p className={syl.summary}>
          <span>{plural(series.content.length, 'section')}</span>
          <span>{plural(series.tests.length, 'test')}</span>
          {previews > 0 && <span className={syl.summaryPreview}>{plural(previews, 'free preview')}</span>}
        </p>
      </div>
      {series.content.length > 1 && (
        <div className={syl.tools}>
          <button type="button" className={syl.expandAll} onClick={() => setOpen(allOpen ? new Set() : new Set(series.content.map((_, i) => i)))}>
            {allOpen ? 'Collapse all' : 'Expand all'}
          </button>
        </div>
      )}
      <div className={syl.modules}>
        {series.content.map((section, i) => {
          const sectionItems = seriesItems([section]);
          const isOpen = open.has(i);
          const panelId = `${ids}-section-${i}`;
          return (
            <div key={section.sectionId} className={cx(syl.module, isOpen && syl.moduleOpen)}>
              <h3 className={syl.moduleHeading}>
                <button type="button" className={syl.moduleHeader} aria-expanded={isOpen} aria-controls={panelId} onClick={() => toggle(i)}>
                  <span className={syl.moduleNumber} aria-hidden="true">
                    {i + 1}
                  </span>
                  <span className={syl.moduleText}>
                    <span className={syl.moduleTitle}>{section.title}</span>
                    <span className={syl.moduleMeta}>{`${plural(sectionItems.length, 'test')} · ${formatDurationShort(minutesOf(sectionItems))}`}</span>
                  </span>
                  <IconChevronDown className={cx(syl.chevron, isOpen && syl.chevronOpen)} />
                </button>
              </h3>
              <div id={panelId} hidden={!isOpen} className={syl.panel}>
                {section.subsections.map((sub) => (
                  <div key={sub.subsectionId} className={syl.submodule}>
                    <p className={syl.submoduleTitle}>{sub.title}</p>
                    <ul className={syl.lessons}>
                      {sub.items.map((item) => {
                        const test = item.test!;
                        const open = owned || item.isPreviewFree;
                        const taken = user && attempts.some((a) => a.testId === test._id && a.submittedAt);
                        const content = (
                          <>
                            <span className={cx(syl.lessonIcon, open && syl.lessonIconPlay)} aria-hidden="true">
                              {open ? <IconTests /> : <IconLock />}
                            </span>
                            <span className={syl.lessonMain}>
                              <span className={syl.lessonTitle}>{test.title}</span>
                              {taken ? <span className={syl.previewPill}>Taken</span> : !owned && item.isPreviewFree && <span className={syl.previewPill}>Free preview</span>}
                            </span>
                            <span className={syl.lessonTime}>{`${test.questionCount} Qs · ${formatDurationShort(test.durationMinutes)}`}</span>
                          </>
                        );
                        return (
                          <li key={item.testId}>
                            {/* Every test has a page with its pattern; locked ones offer the series there. */}
                            <Link href={`/mock-tests/${test.slug}`} className={cx(syl.lesson, open && syl.playable)}>
                              {content}
                            </Link>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

function SeriesDetails({ series }: { series: TestSeries }) {
  const router = useRouter();
  const toast = useToast();
  const { isSignedIn, role } = useAuth();
  const { open: openSignIn } = useSignInModal();
  const access = useMockTestAccess();
  const attempts = useMyAttempts().data ?? [];
  const owned = access.ownsSeries(series._id);
  const includedWith = (useCourses().data ?? []).filter((c) => series.courseIds.includes(c._id) && c.isPublished).map((c) => ({ title: c.courseTitle, slug: c.slug }));
  const [aboutOpen, setAboutOpen] = useState(false);
  const ctaRef = useRef<HTMLButtonElement>(null);
  const [showBuyBar, setShowBuyBar] = useState(false);
  const couponState = useCouponFromLink(series._id, { enabled: !owned, kind: 'testSeries' });
  const { coupon } = couponState;
  const description = plainText(series.description);
  // An owner starts with the first test they haven't finished.
  const next = series.tests.find((t) => !attempts.some((a) => a.testId === t._id && a.submittedAt)) ?? series.tests[0];

  useEffect(() => {
    track({ name: 'view_item', item: { id: series._id, name: series.title, price: seriesPrice(series) } });
  }, [series]);

  // The buy bar appears once the card's button has scrolled away, as on course pages.
  useEffect(() => {
    const cta = ctaRef.current;
    if (!cta) return;
    const observer = new IntersectionObserver(([entry]) => setShowBuyBar(!entry.isIntersecting && entry.boundingClientRect.top < 0));
    observer.observe(cta);
    return () => observer.disconnect();
  }, [owned]);

  const buy = () => {
    const checkout = `/checkout/test-series/${series._id}${coupon ? `?coupon=${encodeURIComponent(coupon.code)}` : ''}`;
    if (!isSignedIn) return openSignIn({ reason: 'buy this test series', next: checkout });
    if (role !== 'student') return toast.info('Switch to a student account to buy');
    router.push(checkout);
  };
  // Owners go straight to the next test's instructions (its own page is one click too many).
  const start = () => next && router.push(`/test/instructions/${next._id}`);

  return (
    <div className={page.page}>
      <div className={page.backdrop} />
      <div className={page.layout}>
        <SeriesHeader series={series} owned={owned} />
        <aside className={page.aside} aria-label="Buy">
          <SeriesPurchaseCard
            series={series}
            owned={owned}
            onBuy={buy}
            onStart={start}
            ctaRef={ctaRef}
            coupon={coupon}
            includedWith={includedWith}
            couponField={
              <CouponField applied={coupon} error={couponState.error} isChecking={couponState.isChecking} onApply={couponState.apply} onRemove={couponState.remove} />
            }
          />
        </aside>
        <div className={page.main}>
          {/* Once, after a purchase: WhatsApp updates? (only for those who haven't answered) */}
          {owned && <WhatsAppPrompt className={page.section} />}
          <SeriesProgress tests={series.tests} attempts={attempts} />
          {series.content.length > 0 && <SeriesSyllabus series={series} owned={owned} />}
          {description.length > SUBTITLE_CHARS && (
            <section className={page.section} aria-labelledby="about-heading">
              <h2 id="about-heading" className={page.sectionTitle}>
                About this series
              </h2>
              <div className={cx(page.about, description.length > FOLD_CHARS && !aboutOpen && page.folded)}>
                {/* .rich-text (styles/globals.css) owns this block's type; the server sanitizes it. */}
                <div className="rich-text" dangerouslySetInnerHTML={{ __html: series.description }} />
              </div>
              {description.length > FOLD_CHARS && (
                <button type="button" className={page.showMore} aria-expanded={aboutOpen} onClick={() => setAboutOpen((o) => !o)}>
                  {aboutOpen ? 'Show less' : 'Show more'}
                </button>
              )}
            </section>
          )}
        </div>
      </div>
      <BuyBar
        price={owned ? undefined : (coupon?.amount ?? seriesPrice(series))}
        originalPrice={series.price}
        visible={showBuyBar}
        action={owned ? { label: 'Start practising', onClick: start } : { label: 'Buy now', onClick: buy }}
      />
    </div>
  );
}

// A test series' public page, laid out like a course page. The ownership-dependent card waits
// for what the student owns, so it never flips from Buy to Start.
export default function TestSeriesView({ slug }: { slug: string }) {
  const query = useTestSeries(slug);
  const access = useMockTestAccess();
  const { user } = useAuth();
  const attemptsQuery = useMyAttempts();
  // The student's attempts are waited for too, so "Your progress" never pushes the page down.
  const waiting = access.isPending || (Boolean(user) && attemptsQuery.isPending);
  return (
    <QueryState queries={[query]} spinnerSize="lg">
      {(series) => (!series ? notFound() : waiting ? <div className={page.page} /> : <SeriesDetails series={series} />)}
    </QueryState>
  );
}
