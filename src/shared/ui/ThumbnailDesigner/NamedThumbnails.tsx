'use client';

import { useEffect, useRef, useState } from 'react';
import cx from '@/shared/lib/cx';
import { canvasToBlob } from '@/shared/ui/ImageCropper';
import { THUMBNAIL_HEIGHT as H, THUMBNAIL_WIDTH as W } from './ThumbnailDesigner';
import styles from './NamedThumbnails.module.css';

// The mock tests page's card cover, drawn full size: the first matches it exactly
// (--color-hero-wall-deep to --color-slate-900); the rest are the same in other colours.
const COVERS = [
  { name: 'Navy', from: '#003a66', to: '#0f172a' },
  { name: 'Blue', from: '#2563eb', to: '#003a66' },
  { name: 'Teal', from: '#0f766e', to: '#022c26' },
  { name: 'Violet', from: '#6d28d9', to: '#241047' },
  { name: 'Rose', from: '#9f1239', to: '#3f0d1a' },
  { name: 'Amber', from: '#b45309', to: '#451a03' },
];
const PAD = 72;

/** Shortens `text` with "…" until it fits `width`. */
function fit(ctx: CanvasRenderingContext2D, text: string, width: number) {
  if (ctx.measureText(text).width <= width) return text;
  let cut = text;
  while (cut && ctx.measureText(`${cut}…`).width > width) cut = cut.slice(0, -1);
  return `${cut.trimEnd()}…`;
}

function drawCover(canvas: HTMLCanvasElement, cover: (typeof COVERS)[number], label: string, title: string, subtitle: string, font: string) {
  const ctx = canvas.getContext('2d')!;
  const gradient = ctx.createLinearGradient(0, 0, W, H);
  gradient.addColorStop(0, cover.from);
  gradient.addColorStop(1, cover.to);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, W, H);

  // The question-palette dots: a tilted grid on the right that fades out to the left.
  ctx.save();
  ctx.translate(W * 0.72, H * 0.5);
  ctx.rotate((-8 * Math.PI) / 180);
  for (let x = -W * 0.36; x <= W * 0.4; x += 64) {
    for (let y = -H * 0.75; y <= H * 0.75; y += 64) {
      const fade = Math.min(1, Math.max(0, (x + W * 0.36) / (W * 0.45)));
      if (!fade) continue;
      ctx.fillStyle = `rgba(255, 255, 255, ${(0.22 * fade).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(x, y, 13, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();

  // The white pill, top left.
  ctx.textBaseline = 'alphabetic';
  ctx.font = `700 34px ${font}`;
  const pill = label.trim();
  if (pill) {
    const pillW = ctx.measureText(pill).width + 56;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.roundRect(PAD, PAD, pillW, 60, 30);
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.fillText(pill, PAD + 28, PAD + 42);
  }

  // The title and exam at the bottom left, white on the dark side.
  ctx.fillStyle = '#ffffff';
  let size = 96;
  ctx.font = `800 ${size}px ${font}`;
  while (size > 60 && ctx.measureText(title).width > W - PAD * 2) {
    size -= 4;
    ctx.font = `800 ${size}px ${font}`;
  }
  const bottom = subtitle.trim() ? H - PAD - 64 : H - PAD;
  ctx.fillText(fit(ctx, title, W - PAD * 2), PAD, bottom);
  if (subtitle.trim()) {
    ctx.font = `500 44px ${font}`;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.fillText(fit(ctx, subtitle.trim(), W - PAD * 2), PAD, H - PAD);
  }
}

interface NamedThumbnailsProps {
  label: string;
  title: string;
  subtitle?: string;
  /** Uploads and uses the picked image. */
  onPick: (image: Blob) => Promise<void>;
  disabled?: boolean;
}

// Ready-made thumbnails with the item's own name on them, in the style of the mock tests
// page's series card, redrawn as the title is typed. Clicking one uploads it as the thumbnail.
export default function NamedThumbnails({ label, title, subtitle = '', onPick, disabled = false }: NamedThumbnailsProps) {
  const canvases = useRef<(HTMLCanvasElement | null)[]>([]);
  const [busy, setBusy] = useState<number | null>(null);
  const text = title.trim() || 'Your title';

  useEffect(() => {
    const font = getComputedStyle(document.body).fontFamily;
    let cancelled = false;
    const drawAll = () =>
      COVERS.forEach((cover, i) => {
        const canvas = canvases.current[i];
        if (canvas) drawCover(canvas, cover, label, text, subtitle, font);
      });
    drawAll();
    // Drawn again once the site's font has loaded (the canvas can't wait for it on its own).
    Promise.all([document.fonts.load(`800 96px ${font}`), document.fonts.load(`500 44px ${font}`), document.fonts.load(`700 34px ${font}`)])
      .then(() => !cancelled && drawAll())
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [label, text, subtitle]);

  const pick = async (i: number) => {
    const canvas = canvases.current[i];
    if (!canvas) return;
    setBusy(i);
    try {
      await onPick(await canvasToBlob(canvas));
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className={styles.grid} role="group" aria-label="Ready-made thumbnails">
      {COVERS.map((theme, i) => (
        <button
          key={theme.name}
          type="button"
          className={cx(styles.option, busy === i && styles.busy)}
          onClick={() => pick(i)}
          disabled={disabled || busy !== null}
          aria-label={`Use the ${theme.name.toLowerCase()} thumbnail`}
        >
          <canvas
            ref={(el) => {
              canvases.current[i] = el;
            }}
            width={W}
            height={H}
            className={styles.canvas}
          />
          {busy === i && <span className={styles.saving}>Saving…</span>}
        </button>
      ))}
    </div>
  );
}
