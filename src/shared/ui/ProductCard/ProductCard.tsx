import Image from 'next/image';
import Link from 'next/link';
import type { ReactNode } from 'react';
import cx from '@/shared/lib/cx';
import { formatPrice } from '@/shared/lib/format';
import { IconArrowRight } from '@/shared/ui/icons';
import StarRating from '@/shared/ui/StarRating';
import styles from './ProductCard.module.css';

export type ProductTagTone = 'new' | 'free' | 'owned' | 'soon' | 'live' | 'neutral';

export interface ProductFact {
  icon?: ReactNode;
  label: string;
}

export interface ProductCardProps {
  href: string;
  title: string;
  /** h3 under a section's h2, h2 straight under the page's h1. */
  headingLevel?: 2 | 3;
  /** What it is ("Video course", "Test series"), shown first in the line above the title. */
  kind: string;
  /** The exam or group it belongs to, after the kind. */
  eyebrow?: string;
  /** An uploaded 16:9 image... */
  image?: { src: string; sizes?: string; priority?: boolean };
  /** ...or a cover drawn in CSS (a test's length, a live countdown). Given both, phones show the cover
      (a small thumbnail's own text is unreadable there) and wider screens the image. */
  cover?: ReactNode;
  /** A pill on the picture's top corner (right unless `side` says left): New, Free, Yours, Coming soon. */
  tag?: { label: string; tone: ProductTagTone; side?: 'left' | 'right' };
  /** Who teaches it, or where it comes from. */
  byline?: { text: string; imageUrl?: string };
  /** The numbers that matter, each with an icon: lessons and hours, tests, questions and time. */
  facts?: ProductFact[];
  /** A rating, or null for "New" (no zero stars); left out when it doesn't apply. */
  rating?: { value: number; count: number } | null;
  /** Anything else worth a line (a live series' progress dots). */
  extra?: ReactNode;
  /** The price after any discount, and the price before it. */
  price?: { now: number; was?: number };
  /** In place of the price: "Free", "You have this", "Opens on launch". */
  status?: { text: string; tone?: 'success' | 'muted' };
  /** What opening the card does: "View course", "Start free test". */
  cta: string;
  /** A real control (Remind me, Join now), shown in place of the CTA and above the card's link. */
  action?: ReactNode;
}

// Matches the grids: a 128px picture in the phone row, then 2–4 columns.
const SIZES = '(min-width: 1024px) 25vw, (min-width: 768px) 33vw, (min-width: 640px) 50vw, 128px';
// When phones show the cover instead, the image is only ever a column wide.
const WIDE_SIZES = '(min-width: 1024px) 25vw, (min-width: 768px) 33vw, 50vw';

/**
 * The one card for everything sold or taken on the site (courses, test series, free tests, live tests),
 * so they read as one set. Phones get a compact row (picture left, details right) so several fit on a
 * screen; from 640px it's a stacked card. The whole card opens `href` through the title link; an
 * `action` sits above that link so it can do its own thing.
 */
export default function ProductCard({
  href,
  title,
  headingLevel = 3,
  kind,
  eyebrow,
  image,
  cover,
  tag,
  byline,
  facts = [],
  rating,
  extra,
  price,
  status,
  cta,
  action,
}: ProductCardProps) {
  const Title = headingLevel === 2 ? 'h2' : 'h3';
  // An image and a cover: the cover on phones, the image from 640px.
  const both = Boolean(image && cover);
  const off = price?.was && price.was > price.now ? Math.round((1 - price.now / price.was) * 100) : 0;

  return (
    <article className={styles.card}>
      <div className={cx(styles.media, Boolean(cover) && styles.mediaCover, both && styles.mediaBoth, image && !cover && styles.mediaImage)}>
        {/* Phones: the row is taller than a 16:9 thumbnail, so a blurred, enlarged copy of it fills the
            space around the whole picture (same URL, so no second download). Hidden from 640px. */}
        {image && !cover && (
          <Image
            className={styles.imageBlur}
            src={image.src}
            alt=""
            aria-hidden="true"
            width={1056}
            height={594}
            sizes={image.sizes ?? SIZES}
            loading={image.priority ? 'eager' : 'lazy'}
          />
        )}
        {image && (
          <Image
            className={cx(styles.image, both && styles.imageWide)}
            src={image.src}
            alt=""
            width={1056}
            height={594}
            sizes={image.sizes ?? (both ? WIDE_SIZES : SIZES)}
            loading={image.priority ? 'eager' : 'lazy'}
            fetchPriority={image.priority ? 'high' : 'auto'}
          />
        )}
        {cover && (both ? <div className={styles.coverPhone}>{cover}</div> : cover)}
        {/* On the picture from 640px; on phones the picture is too small, so it sits in the line above the title. */}
        {tag && <span className={cx(styles.tag, styles[`tag_${tag.tone}`], tag.side === 'left' && styles.tagLeft)}>{tag.label}</span>}
      </div>

      <div className={styles.body}>
        <p className={styles.eyebrow}>
          {tag && <span className={cx(styles.tag, styles.tagInline, styles[`tag_${tag.tone}`])}>{tag.label}</span>}
          <span className={styles.kind}>{kind}</span>
          {eyebrow && <span className={styles.exam}>{eyebrow}</span>}
        </p>
        <Title className={styles.title}>
          <Link href={href} className={styles.link}>
            {title}
          </Link>
        </Title>
        {byline?.text && (
          <p className={styles.byline}>
            {byline.imageUrl && <Image src={byline.imageUrl} alt="" width={20} height={20} className={styles.avatar} />}
            <span className={styles.bylineText}>{byline.text}</span>
          </p>
        )}
        {facts.length > 0 && (
          <ul className={styles.facts}>
            {facts.map((f) => (
              <li key={f.label} className={styles.fact}>
                {f.icon && (
                  <span className={styles.factIcon} aria-hidden="true">
                    {f.icon}
                  </span>
                )}
                {f.label}
              </li>
            ))}
          </ul>
        )}
        {rating !== undefined && (
          <div className={styles.rating}>
            {rating && rating.count > 0 ? (
              <>
                <span className={styles.ratingValue}>{rating.value.toFixed(1)}</span>
                <StarRating rating={rating.value} />
                <span className={styles.ratingCount}>
                  ({rating.count}
                  <span className="sr-only"> ratings</span>)
                </span>
              </>
            ) : (
              <span className={styles.newNote}>New · no ratings yet</span>
            )}
          </div>
        )}
        {extra}

        <div className={styles.footer}>
          {status ? (
            <p className={cx(styles.status, status.tone === 'success' && styles.statusSuccess)}>{status.text}</p>
          ) : price ? (
            <p className={styles.price}>
              <strong className={styles.priceNow}>{price.now === 0 ? 'Free' : formatPrice(price.now)}</strong>
              {off > 0 && (
                <>
                  <s className={styles.priceWas}>
                    <span className="sr-only">Was </span>
                    {formatPrice(price.was!)}
                  </s>
                  <span className={styles.priceOff}>{off}% off</span>
                </>
              )}
            </p>
          ) : (
            <span />
          )}
          {action ? (
            <div className={styles.action}>{action}</div>
          ) : (
            <span className={styles.cta} aria-hidden="true">
              <span className={styles.ctaText}>{cta}</span>
              <IconArrowRight className={styles.ctaArrow} />
            </span>
          )}
        </div>
      </div>
    </article>
  );
}

/** A cover drawn in CSS for things without a picture: a big number, a line under it, a faint palette. */
export function ProductCover({ stat, unit, line, tone = 'blue', children }: { stat?: string | number; unit?: string; line?: ReactNode; tone?: 'blue' | 'navy' | 'live'; children?: ReactNode }) {
  return (
    <div className={cx(styles.cover, styles[`cover_${tone}`])} aria-hidden={children ? undefined : true}>
      <span className={styles.palette} aria-hidden="true" />
      {children ?? (
        <>
          {stat !== undefined && (
            <span className={styles.coverStat}>
              <strong>{stat}</strong> {unit}
            </span>
          )}
          {line && <span className={styles.coverLine}>{line}</span>}
        </>
      )}
    </div>
  );
}
