'use client';

import Image from 'next/image';
import Link from 'next/link';
import { notFound, useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { useAuth, useSignInModal } from '@/features/auth';
import { BuyBar, plainText, teaserOf, useCourses } from '@/features/courses';
import { CouponField, useCouponFromLink, WhatsAppPrompt, type CouponPreview } from '@/features/marketing';
import SeriesLive from '@/features/tests/components/SeriesLive';
import { liveStateOf, useNow } from '@/features/tests/lib/live';
import { seriesPrice } from '@/features/tests/lib/series';
import { useMyAttempts } from '@/features/tests/queries/attempts';
import { useLiveSeries, useMockTestAccess } from '@/features/tests/queries/mockTests';
import type { LiveSeries } from '@/features/tests/types';
import cx from '@/shared/lib/cx';
import { track } from '@/shared/lib/analytics';
import { formatPrice } from '@/shared/lib/format';
import Badge from '@/shared/ui/Badge';
import { IconCheck, IconClock, IconLock, IconTests } from '@/shared/ui/icons';
import QueryState from '@/shared/ui/QueryState';
import { useToast } from '@/shared/ui/Toast';
import card from '@/shared/ui/ProductPage/card.module.css';
import header from '@/shared/ui/ProductPage/header.module.css';
import page from '@/shared/ui/ProductPage/page.module.css';

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`;
const when = (iso: string) => new Date(iso).toLocaleString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

interface CardProps {
  series: LiveSeries;
  owned: boolean;
  onBuy: () => void;
  onGo: () => void;
  goLabel: string;
  ctaRef: React.Ref<HTMLButtonElement>;
  coupon: CouponPreview | null;
  couponField: React.ReactNode;
  includedWith: { title: string; slug: string }[];
}

// The buying side, like a test series': price, one button, and what the live series honestly
// includes, worked out from its own live tests.
function PurchaseCard({ series, owned, onBuy, onGo, goLabel, ctaRef, coupon, couponField, includedWith }: CardProps) {
  const isFreeSeries = series.price === 0;
  const price = coupon ? coupon.amount : seriesPrice(series);
  const percentOff = series.price ? Math.round((1 - price / series.price) * 100) : 0;
  const free = series.lives.filter((l) => l.isFree).length;
  const includes = [
    series.lives.length > 0 && `${plural(series.lives.length, 'live test')}, ${when(series.lives[0].startsAt)} to ${when(series.lives.at(-1)!.startsAt)}`,
    free > 0 && `${plural(free, 'live test')} free for everyone`,
    'Held like the real exam: everyone starts and finishes together',
    'Your score and every answer explained when you submit; your rank when each live test ends',
    'An overall rank across the whole series',
    'Each paper to retake as practice once its live test has ended',
    isFreeSeries ? 'Live tests added to the series later' : 'Live tests added to the series later, at no extra cost',
  ].filter(Boolean) as string[];

  return (
    <div className={card.card}>
      <div className={cx(card.media, page.media)}>
        {series.thumbnail ? (
          <Image className={page.banner} src={series.thumbnail} alt="" width={1280} height={720} sizes="(min-width: 1024px) 400px, 100vw" loading="eager" fetchPriority="high" />
        ) : (
          <div className={page.cover} aria-hidden="true">
            <strong>{series.lives.length}</strong> live tests
          </div>
        )}
      </div>
      <div className={card.body}>
        {owned ? (
          <p className={card.owned}>
            <IconCheck className={card.ownedIcon} />
            {series.price === 0 ? 'Free for every signed-in student.' : includedWith.length ? `Included with ${includedWith[0].title}.` : 'You have this live series.'}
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
          <button type="button" className={card.cta} onClick={onGo} ref={ctaRef}>
            {goLabel}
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
          <h2 className={card.includesTitle}>This live series includes</h2>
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

function Details({ series }: { series: LiveSeries }) {
  const router = useRouter();
  const toast = useToast();
  const { isSignedIn, role } = useAuth();
  const { open: openSignIn } = useSignInModal();
  const access = useMockTestAccess();
  const attempts = useMyAttempts().data ?? [];
  const now = useNow(30_000);
  // A free live series (price 0) is everyone's: no price or checkout, just its live tests.
  const free = series.price === 0;
  const owned = free || access.ownsLiveSeries(series._id);
  const includedWith = (useCourses().data ?? []).filter((c) => series.courseIds.includes(c._id) && c.isPublished).map((c) => ({ title: c.courseTitle, slug: c.slug }));
  const ctaRef = useRef<HTMLButtonElement>(null);
  const [showBuyBar, setShowBuyBar] = useState(false);
  const couponState = useCouponFromLink(series._id, { enabled: !owned, kind: 'liveSeries' });
  const { coupon } = couponState;
  // The live test happening now or next; when all are over, the last one (its results).
  const current = series.lives.find((l) => liveStateOf(l, now) !== 'ended') ?? series.lives.at(-1);
  const currentState = current && liveStateOf(current, now);
  const goLabel = !current ? 'See the schedule' : currentState === 'ended' ? 'See the last results' : currentState === 'scheduled' ? 'Next live test' : 'Join the live test';

  useEffect(() => {
    track({ name: 'view_item', item: { id: series._id, name: series.title, price: seriesPrice(series) } });
  }, [series]);

  useEffect(() => {
    const cta = ctaRef.current;
    if (!cta) return;
    const observer = new IntersectionObserver(([entry]) => setShowBuyBar(!entry.isIntersecting && entry.boundingClientRect.top < 0));
    observer.observe(cta);
    return () => observer.disconnect();
  }, [owned]);

  const buy = () => {
    const checkout = `/checkout/live-series/${series._id}${coupon ? `?coupon=${encodeURIComponent(coupon.code)}` : ''}`;
    if (!isSignedIn) return openSignIn({ reason: 'join this live series', next: checkout });
    if (role !== 'student') return toast.info('Switch to a student account to buy');
    router.push(checkout);
  };
  const go = () => (current ? router.push(`/mock-tests/live/${current._id}`) : document.getElementById('schedule-heading')?.scrollIntoView({ behavior: 'smooth' }));

  return (
    <div className={page.page}>
      <div className={page.backdrop} />
      <div className={page.layout}>
        <header className={header.header}>
          <nav aria-label="Breadcrumb" className={header.breadcrumb}>
            <Link href="/mock-tests">Mock tests</Link>
            <span aria-hidden="true">›</span>
            <span aria-current="page" className={header.crumbCurrent}>
              {series.title}
            </span>
          </nav>
          <div className={header.badges}>
            <Badge tone="danger">Live test series</Badge>
            {series.exam && <Badge tone="neutral">{series.exam}</Badge>}
            {free ? <Badge tone="success">Free</Badge> : owned && <Badge tone="success">You have this live series</Badge>}
          </div>
          <h1 className={header.title}>{series.title}</h1>
          {series.description && <p className={header.subtitle}>{teaserOf(plainText(series.description))}</p>}
          {series.lives.length > 0 && (
            <p className={header.facts}>
              <span>
                <IconTests className={header.factIcon} />
                {plural(series.lives.length, 'live test')}
              </span>
              {current && currentState !== 'ended' && (
                <span>
                  <IconClock className={header.factIcon} />
                  {currentState === 'scheduled' ? `Next: ${when(current.startsAt)}` : `Live now: ${current.title}`}
                </span>
              )}
            </p>
          )}
        </header>
        <aside className={page.aside} aria-label="Buy">
          <PurchaseCard
            series={series}
            owned={owned}
            onBuy={buy}
            onGo={go}
            goLabel={goLabel}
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
          {series.lives.length ? (
            <SeriesLive seriesId={series._id} lives={series.lives} attempts={attempts} />
          ) : (
            <p className={page.section}>The live tests will be scheduled here soon.</p>
          )}
          {plainText(series.description).length > 0 && (
            <section className={page.section} aria-labelledby="about-heading">
              <h2 id="about-heading" className={page.sectionTitle}>
                About this live series
              </h2>
              <div className={page.about}>
                {/* .rich-text (styles/globals.css) owns this block's type; the server sanitizes it. */}
                <div className="rich-text" dangerouslySetInnerHTML={{ __html: series.description }} />
              </div>
            </section>
          )}
        </div>
      </div>
      <BuyBar
        price={owned ? undefined : (coupon?.amount ?? seriesPrice(series))}
        originalPrice={series.price}
        visible={showBuyBar}
        action={owned ? { label: goLabel, onClick: go } : { label: 'Buy now', onClick: buy }}
      />
    </div>
  );
}

// A live test series' public page, laid out like a test series': the schedule, the overall live
// rank, and the price. Waits for what the student owns, so the card never flips from Buy.
export default function LiveSeriesView({ slug }: { slug: string }) {
  const query = useLiveSeries(slug);
  const access = useMockTestAccess();
  const { user } = useAuth();
  const attemptsQuery = useMyAttempts();
  const waiting = access.isPending || (Boolean(user) && attemptsQuery.isPending);
  return (
    <QueryState queries={[query]} spinnerSize="lg">
      {(series) => (!series ? notFound() : waiting ? <div className={page.page} /> : <Details series={series} />)}
    </QueryState>
  );
}
