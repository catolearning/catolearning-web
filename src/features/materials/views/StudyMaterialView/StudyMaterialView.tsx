'use client';

import Image from 'next/image';
import Link from 'next/link';
import { notFound, useRouter } from 'next/navigation';
import { useEffect, useId, useRef, useState } from 'react';
import { useAuth, useSignInModal } from '@/features/auth';
import { BuyBar, plainText, teaserOf, useCourses } from '@/features/courses';
import { CouponField, useCouponFromLink, WhatsAppPrompt, type CouponPreview } from '@/features/marketing';
import { materialItems, materialPrice, materialReaderPath } from '@/features/materials/lib/materials';
import { lastDocument } from '@/features/materials/lib/readerMemory';
import { useMyStudyMaterials, useStudyMaterial } from '@/features/materials/queries/materials';
import type { StudyMaterial } from '@/features/materials/types';
import { track } from '@/shared/lib/analytics';
import cx from '@/shared/lib/cx';
import { formatFileSize, formatPrice } from '@/shared/lib/format';
import Badge from '@/shared/ui/Badge';
import { IconCheck, IconChevronDown, IconFile, IconLock } from '@/shared/ui/icons';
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

function MaterialHeader({ material, owned }: { material: StudyMaterial; owned: boolean }) {
  return (
    <header className={header.header}>
      <nav aria-label="Breadcrumb" className={header.breadcrumb}>
        <Link href="/study-materials">Study materials</Link>
        <span aria-hidden="true">›</span>
        <span aria-current="page" className={header.crumbCurrent}>
          {material.title}
        </span>
      </nav>
      <div className={header.badges}>
        <Badge tone="info">Study material</Badge>
        {material.exam && <Badge tone="neutral">{material.exam}</Badge>}
        {owned && <Badge tone="success">You have this</Badge>}
      </div>
      <h1 className={header.title}>{material.title}</h1>
      {material.description && <p className={header.subtitle}>{teaserOf(plainText(material.description))}</p>}
      {material.documentCount > 0 && (
        <p className={header.facts}>
          <span>
            <IconFile className={header.factIcon} />
            {plural(material.documentCount, 'PDF')} in {plural(material.content.length, 'module')}
          </span>
        </p>
      )}
    </header>
  );
}

interface CardProps {
  material: StudyMaterial;
  owned: boolean;
  onBuy: () => void;
  onRead: () => void;
  ctaRef: React.Ref<HTMLButtonElement>;
  coupon: CouponPreview | null;
  couponField: React.ReactNode;
  includedWith: { title: string; slug: string }[];
}

// The buying side, like a test series' card: thumbnail, price, one button, and what's honestly in it.
function MaterialPurchaseCard({ material, owned, onBuy, onRead, ctaRef, coupon, couponField, includedWith }: CardProps) {
  const price = coupon ? coupon.amount : materialPrice(material);
  const percentOff = material.price ? Math.round((1 - price / material.price) * 100) : 0;
  const previews = materialItems(material.content).filter((i) => i.isPreviewFree).length;
  const includes = [
    plural(material.documentCount, 'PDF') + ' of notes and slides',
    ...material.content.map((m) => `${m.title}: ${plural(materialItems([m]).length, 'PDF')}`),
    previews > 0 && `${plural(previews, 'free preview')} to read first`,
    'PDFs added later, at no extra cost',
    'Read on the site on any device (no downloads)',
  ].filter(Boolean) as string[];

  return (
    <div className={card.card}>
      <div className={cx(card.media, page.media)}>
        {material.thumbnail ? (
          <Image
            className={page.banner}
            src={material.thumbnail}
            alt=""
            width={1280}
            height={720}
            sizes="(min-width: 1024px) 400px, 100vw"
            loading="eager"
            fetchPriority="high"
          />
        ) : (
          <div className={page.cover} aria-hidden="true">
            <strong>{material.documentCount}</strong> {material.documentCount === 1 ? 'PDF' : 'PDFs'}
          </div>
        )}
      </div>
      <div className={card.body}>
        {owned ? (
          <p className={card.owned}>
            <IconCheck className={card.ownedIcon} />
            {includedWith.length ? `Included with ${includedWith[0].title}.` : 'You own this study material.'}
          </p>
        ) : (
          <div className={card.pricing}>
            <p className={card.price}>{formatPrice(price)}</p>
            {percentOff > 0 && (
              <>
                <p className={card.originalPrice}>
                  <span className="sr-only">Original price </span>
                  {formatPrice(material.price)}
                </p>
                <p className={card.discount}>{percentOff}% off</p>
              </>
            )}
          </div>
        )}
        {!owned && couponField && <div className={card.coupon}>{couponField}</div>}
        {owned ? (
          <button type="button" className={card.cta} onClick={onRead} ref={ctaRef}>
            Start reading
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
          <h2 className={card.includesTitle}>This includes</h2>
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

// "Contents", like a course's: numbered modules that open, submodule titles, a row per PDF. Owners (and anyone for a
// free preview) open a PDF in the protected reader, in its own tab.
function MaterialContents({ material, owned }: { material: StudyMaterial; owned: boolean }) {
  const ids = useId();
  const { isSignedIn } = useAuth();
  const { open: openSignIn } = useSignInModal();
  const [open, setOpen] = useState<Set<number>>(() => new Set(material.content.length ? [0] : []));
  const previews = materialItems(material.content).filter((i) => i.isPreviewFree).length;
  const allOpen = material.content.length > 0 && open.size === material.content.length;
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
          Contents
        </h2>
        <p className={syl.summary}>
          <span>{plural(material.content.length, 'module')}</span>
          <span>{plural(material.documentCount, 'PDF')}</span>
          {previews > 0 && <span className={syl.summaryPreview}>{plural(previews, 'free preview')}</span>}
        </p>
      </div>
      {material.content.length > 1 && (
        <div className={syl.tools}>
          <button type="button" className={syl.expandAll} onClick={() => setOpen(allOpen ? new Set() : new Set(material.content.map((_, i) => i)))}>
            {allOpen ? 'Collapse all' : 'Expand all'}
          </button>
        </div>
      )}
      <div className={syl.modules}>
        {material.content.map((mod, i) => {
          const isOpen = open.has(i);
          const panelId = `${ids}-module-${i}`;
          return (
            <div key={mod.moduleId} className={cx(syl.module, isOpen && syl.moduleOpen)}>
              <h3 className={syl.moduleHeading}>
                <button type="button" className={syl.moduleHeader} aria-expanded={isOpen} aria-controls={panelId} onClick={() => toggle(i)}>
                  <span className={syl.moduleNumber} aria-hidden="true">
                    {i + 1}
                  </span>
                  <span className={syl.moduleText}>
                    <span className={syl.moduleTitle}>{mod.title}</span>
                    <span className={syl.moduleMeta}>{plural(materialItems([mod]).length, 'PDF')}</span>
                  </span>
                  <IconChevronDown className={cx(syl.chevron, isOpen && syl.chevronOpen)} />
                </button>
              </h3>
              <div id={panelId} hidden={!isOpen} className={syl.panel}>
                {mod.submodules.map((sub) => (
                  <div key={sub.submoduleId} className={syl.submodule}>
                    <p className={syl.submoduleTitle}>{sub.title}</p>
                    <ul className={syl.lessons}>
                      {sub.items.map((item) => {
                        const readable = owned || item.isPreviewFree;
                        const content = (
                          <>
                            <span className={cx(syl.lessonIcon, readable && syl.lessonIconPlay)} aria-hidden="true">
                              {readable ? <IconFile /> : <IconLock />}
                            </span>
                            <span className={syl.lessonMain}>
                              <span className={syl.lessonTitle}>{item.title}</span>
                              {!owned && item.isPreviewFree && <span className={syl.previewPill}>Free preview</span>}
                            </span>
                            <span className={syl.lessonTime}>{formatFileSize(item.sizeBytes)}</span>
                          </>
                        );
                        return (
                          <li key={item.documentId}>
                            {!readable ? (
                              <span className={syl.lesson}>{content}</span>
                            ) : isSignedIn ? (
                              <a
                                href={materialReaderPath(material, item.documentId)}
                                target="_blank"
                                rel="noopener noreferrer"
                                className={cx(syl.lesson, syl.playable)}
                                title={`${item.title} (opens in a new tab)`}
                              >
                                {content}
                                <span className="sr-only">(opens in a new tab)</span>
                              </a>
                            ) : (
                              // A free preview still needs an account: the reader shows the reader's name on the pages.
                              <button type="button" className={cx(syl.lesson, syl.playable)} onClick={() => openSignIn({ reason: 'read this free preview' })}>
                                {content}
                              </button>
                            )}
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

function MaterialDetails({ material }: { material: StudyMaterial }) {
  const router = useRouter();
  const toast = useToast();
  const { isSignedIn, role, permissions } = useAuth();
  const { open: openSignIn } = useSignInModal();
  const mine = useMyStudyMaterials();
  // Material staff (full admins, or a role with Study Materials or the File Library) read every PDF
  // without buying, as the server allows (MATERIAL_PAGES).
  const isStaff = role === 'admin' && (permissions === null || Boolean(permissions?.['study-materials'] || permissions?.files));
  const owned = isStaff || mine.owns(material._id);
  const includedWith = (useCourses().data ?? [])
    .filter((c) => material.courseIds.includes(c._id) && c.isPublished)
    .map((c) => ({ title: c.courseTitle, slug: c.slug }));
  const [aboutOpen, setAboutOpen] = useState(false);
  const ctaRef = useRef<HTMLButtonElement>(null);
  const [showBuyBar, setShowBuyBar] = useState(false);
  const couponState = useCouponFromLink(material._id, { enabled: !owned, kind: 'studyMaterial' });
  const { coupon } = couponState;
  const description = plainText(material.description);
  const first = materialItems(material.content)[0];

  useEffect(() => {
    track({ name: 'view_item', item: { id: material._id, name: material.title, price: materialPrice(material) } });
  }, [material]);

  // The buy bar appears once the card's button has scrolled away, as on course pages.
  useEffect(() => {
    const cta = ctaRef.current;
    if (!cta) return;
    const observer = new IntersectionObserver(([entry]) => setShowBuyBar(!entry.isIntersecting && entry.boundingClientRect.top < 0));
    observer.observe(cta);
    return () => observer.disconnect();
  }, [owned]);

  const buy = () => {
    const checkout = `/checkout/study-material/${material._id}${coupon ? `?coupon=${encodeURIComponent(coupon.code)}` : ''}`;
    if (!isSignedIn) return openSignIn({ reason: 'buy these study materials', next: checkout });
    if (role !== 'student') return toast.info('Switch to a student account to buy');
    router.push(checkout);
  };
  // Picks up at the PDF read last in this browser, if it's still in the material.
  const read = () => {
    const last = lastDocument(material._id);
    const target = (last && materialItems(material.content).some((i) => i.documentId === last) ? last : null) ?? first?.documentId;
    if (target) window.open(materialReaderPath(material, target), '_blank', 'noopener');
  };

  return (
    <div className={page.page}>
      <div className={page.backdrop} />
      <div className={page.layout}>
        <MaterialHeader material={material} owned={owned} />
        <aside className={page.aside} aria-label="Buy">
          <MaterialPurchaseCard
            material={material}
            owned={owned}
            onBuy={buy}
            onRead={read}
            ctaRef={ctaRef}
            coupon={coupon}
            includedWith={includedWith}
            couponField={
              <CouponField
                applied={coupon}
                error={couponState.error}
                isChecking={couponState.isChecking}
                onApply={couponState.apply}
                onRemove={couponState.remove}
              />
            }
          />
        </aside>
        <div className={page.main}>
          {/* Once, after a purchase: WhatsApp updates? (only for those who haven't answered) */}
          {owned && role === 'student' && <WhatsAppPrompt className={page.section} />}
          {material.content.length > 0 && <MaterialContents material={material} owned={owned} />}
          {description.length > SUBTITLE_CHARS && (
            <section className={page.section} aria-labelledby="about-heading">
              <h2 id="about-heading" className={page.sectionTitle}>
                About these notes
              </h2>
              <div className={cx(page.about, description.length > FOLD_CHARS && !aboutOpen && page.folded)}>
                {/* .rich-text (styles/globals.css) owns this block's type; the server sanitizes it. */}
                <div className="rich-text" dangerouslySetInnerHTML={{ __html: material.description }} />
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
        price={owned ? undefined : (coupon?.amount ?? materialPrice(material))}
        originalPrice={material.price}
        visible={showBuyBar}
        action={owned ? { label: 'Start reading', onClick: read } : { label: 'Buy now', onClick: buy }}
      />
    </div>
  );
}

/** What students see: no deleted PDFs, empty submodules or empty modules (admins' copies keep them, for the editor). */
function asStudentsSee(material: StudyMaterial): StudyMaterial {
  const content = material.content
    .map((m) => ({ ...m, submodules: m.submodules.map((s) => ({ ...s, items: s.items.filter((i) => i.title !== undefined) })).filter((s) => s.items.length) }))
    .filter((m) => m.submodules.length);
  return { ...material, content, documentCount: materialItems(content).length };
}

// A study material's public page, laid out like a test series'. The ownership-dependent card waits
// for what the student owns, so it never flips from Buy to Read.
export default function StudyMaterialView({ slug }: { slug: string }) {
  const query = useStudyMaterial(slug);
  const { role } = useAuth();
  const mine = useMyStudyMaterials();
  const waiting = role === 'student' && mine.isPending;
  return (
    <QueryState queries={[query]} spinnerSize="lg">
      {(material) => (!material ? notFound() : waiting ? <div className={page.page} /> : <MaterialDetails material={asStudentsSee(material)} />)}
    </QueryState>
  );
}
