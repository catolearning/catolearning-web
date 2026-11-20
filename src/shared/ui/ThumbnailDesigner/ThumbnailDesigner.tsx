'use client';

import { useEffect, useRef, useState } from 'react';
import Button from '@/shared/ui/Button';
import FormField from '@/shared/ui/FormField';
import { canvasToBlob } from '@/shared/ui/ImageCropper';
import Input from '@/shared/ui/Input';
import Modal, { ModalHeader } from '@/shared/ui/Modal';
import cx from '@/shared/lib/cx';
import styles from './ThumbnailDesigner.module.css';
import { LAYER } from '@/shared/lib/layers';

// Same look as the ready-made thumbnails (public/assets/course_*.svg): a
// diagonal gradient, two faint circles, a pill label, a title and a subtitle.
export const THUMBNAIL_THEMES = [
  { name: 'Teal', from: '#0f766e', to: '#022c26', accent: '#ccfbf1' },
  { name: 'Blue', from: '#1d4ed8', to: '#0f1f4d', accent: '#dbeafe' },
  { name: 'Rose', from: '#9f1239', to: '#3f0d1a', accent: '#fecdd3' },
  { name: 'Violet', from: '#6d28d9', to: '#241047', accent: '#ede9fe' },
  { name: 'Amber', from: '#b45309', to: '#451a03', accent: '#fef3c7' },
  { name: 'Slate', from: '#334155', to: '#0f172a', accent: '#e2e8f0' },
];

export type Theme = { name: string; from: string; to: string; accent: string };

const hslToRgb = (h: number, s: number, l: number) => {
  const k = (n: number) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  return [0, 8, 4].map((n) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1))));
};

// WCAG contrast of white text on this colour.
const contrastWithWhite = (rgb: number[]) => {
  const [r, g, b] = rgb.map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 1.05 / (0.2126 * r + 0.7152 * g + 0.0722 * b + 0.05);
};

// A theme from any picked colour: same hue and saturation, darkened until
// white text on it reaches 4.5:1 contrast (yellows need far more than blues),
// a much darker end for the gradient, and a pale tint for the subtitle.
function themeFrom(hex: string): Theme {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  let l = (max + min) / 2;
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  const h = d === 0 ? 0 : max === r ? 60 * (((g - b) / d) % 6) : max === g ? 60 * ((b - r) / d + 2) : 60 * ((r - g) / d + 4);
  const hue = Math.round((h + 360) % 360);
  while (l > 0.12 && contrastWithWhite(hslToRgb(hue, s, l)) < 4.5) l -= 0.01;
  const sat = Math.round(s * 100);
  return {
    name: 'Custom',
    from: `hsl(${hue}, ${sat}%, ${Math.round(l * 100)}%)`,
    to: `hsl(${hue}, ${sat}%, ${Math.round(Math.min(l * 0.4, 0.11) * 100)}%)`,
    accent: `hsl(${hue}, ${Math.min(sat, 80)}%, 90%)`,
  };
}

export const THUMBNAIL_WIDTH = 1280;
export const THUMBNAIL_HEIGHT = 720;
const PAD = 80;

export interface ThumbnailDesign {
  theme: Theme;
  label: string;
  title: string;
  subtitle: string;
}

// Breaks text into at most `maxLines` lines that fit `width`; the last line is cut with "…".
function wrap(ctx: CanvasRenderingContext2D, text: string, width: number, maxLines: number) {
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width <= width || !line) line = next;
    else {
      lines.push(line);
      line = word;
    }
  }
  if (line) lines.push(line);
  if (lines.length <= maxLines) return lines;
  const kept = lines.slice(0, maxLines);
  let last = kept[maxLines - 1];
  while (last && ctx.measureText(`${last}…`).width > width) last = last.slice(0, -1);
  kept[maxLines - 1] = `${last.trimEnd()}…`;
  return kept;
}

/**
 * Draws a design onto the canvas at its own size (1280×720 for courses; other shapes, such as a
 * test series' 1400×500 banner, keep the same layout), in `font` (load it first for crisp text).
 */
// `band`: the height of the middle strip that holds the text (all of it by default), for images
// that are also shown cropped to a shorter shape, like a test series card's cover.
export function drawThumbnail(canvas: HTMLCanvasElement, { theme, label, title, subtitle }: ThumbnailDesign, font: string, band = canvas.height) {
  const ctx = canvas.getContext('2d')!;
  const W = canvas.width;
  const H = canvas.height;
  const top = (H - band) / 2;
  const short = band < 600;
  const padY = short ? Math.min(PAD, Math.round(band * 0.14)) : PAD;
  // The circles and the title's height scale with the canvas, from the 1280×720 original.
  const sx = W / THUMBNAIL_WIDTH;
  const sy = H / THUMBNAIL_HEIGHT;
  const gradient = ctx.createLinearGradient(0, 0, W, H);
  gradient.addColorStop(0, theme.from);
  gradient.addColorStop(1, theme.to);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
  ctx.beginPath();
  ctx.arc(1130 * sx, 608 * sy, 280 * Math.min(sx, sy), 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
  ctx.beginPath();
  ctx.arc(134 * sx, 85 * sy, 182 * Math.min(sx, sy), 0, Math.PI * 2);
  ctx.fill();

  ctx.textBaseline = 'alphabetic';
  if (label.trim()) {
    ctx.font = `700 26px ${font}`;
    const text = label.trim().toUpperCase();
    const pillW = Math.min(ctx.measureText(text).width + 64, W - PAD * 2);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.beginPath();
    ctx.roundRect(PAD, top + padY, pillW, 58, 29);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.fillText(text, PAD + pillW / 2, top + padY + 38, pillW - 40);
    ctx.textAlign = 'left';
  }

  // The title shrinks a little before it wraps, so short titles stay big.
  let size = 92;
  ctx.font = `800 ${size}px ${font}`;
  while (size > 64 && ctx.measureText(title).width > W - PAD * 2) {
    size -= 4;
    ctx.font = `800 ${size}px ${font}`;
  }
  // A shorter text area has room for fewer lines; the title starts below the label either way.
  const titleLines = wrap(ctx, title.trim(), W - PAD * 2, short && subtitle.trim() ? 1 : 2);
  let y = top + Math.max(Math.round((300 * band) / THUMBNAIL_HEIGHT), padY + 58 + 30 + Math.round(size * 0.75));
  ctx.fillStyle = '#ffffff';
  for (const line of titleLines) {
    ctx.fillText(line, PAD, y);
    y += size * 1.12;
  }

  if (subtitle.trim()) {
    ctx.font = `600 44px ${font}`;
    ctx.fillStyle = theme.accent;
    for (const line of wrap(ctx, subtitle.trim(), W - PAD * 2, short ? 1 : 2)) {
      y += 6;
      ctx.fillText(line, PAD, y);
      y += 54;
    }
  }
}

interface ThumbnailDesignerProps {
  /** Pre-fills the title, e.g. with the course title. */
  initialTitle: string;
  /** Pre-fills the label and subtitle (default: "Economics" and none). */
  initialLabel?: string;
  initialSubtitle?: string;
  /** The image's size in pixels (default 1280×720, a course thumbnail). */
  width?: number;
  height?: number;
  /** The height of the middle strip that holds the text (default: all of it). */
  band?: number;
  onCancel: () => void;
  /** Uploads and uses the image; a rejection is shown in the dialog. */
  onConfirm: (image: Blob) => Promise<void>;
  isSaving: boolean;
}

// Builds a thumbnail (1280×720 unless told otherwise) from a colour theme and three lines of text.
export default function ThumbnailDesigner({
  initialTitle,
  initialLabel = 'Economics',
  initialSubtitle = '',
  width = THUMBNAIL_WIDTH,
  height = THUMBNAIL_HEIGHT,
  band,
  onCancel,
  onConfirm,
  isSaving,
}: ThumbnailDesignerProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [design, setDesign] = useState<ThumbnailDesign>({ theme: THUMBNAIL_THEMES[0], label: initialLabel, title: initialTitle || 'Course title', subtitle: initialSubtitle });
  const [error, setError] = useState('');
  const [customColor, setCustomColor] = useState('#0e7490');
  const isCustom = design.theme.name === 'Custom';

  // Drawn with the site's font, once it has loaded (the canvas can't wait for it on its own).
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const font = getComputedStyle(document.body).fontFamily;
    let cancelled = false;
    drawThumbnail(canvas, design, font, band);
    Promise.all([document.fonts.load(`800 92px ${font}`), document.fonts.load(`600 44px ${font}`), document.fonts.load(`700 26px ${font}`)])
      .then(() => !cancelled && drawThumbnail(canvas, design, font, band))
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [design, band]);

  const set = (key: 'label' | 'title' | 'subtitle') => (e: { target: { value: string } }) => setDesign((d) => ({ ...d, [key]: e.target.value }));

  const confirm = async () => {
    try {
      setError('');
      await onConfirm(await canvasToBlob(canvasRef.current!));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create the image');
    }
  };

  return (
    <Modal onClose={onCancel} zIndex={LAYER.picker} className={styles.panel}>
      <ModalHeader title="Design a thumbnail" onClose={onCancel} />
      <div className={styles.body}>
        <canvas ref={canvasRef} width={width} height={height} style={{ aspectRatio: `${width} / ${height}` }} className={styles.preview} role="img" aria-label={`Thumbnail preview: ${design.title}`} />

        <div className={styles.themes} role="group" aria-label="Colour">
          {THUMBNAIL_THEMES.map((theme) => (
            <button
              key={theme.name}
              type="button"
              aria-label={theme.name}
              aria-pressed={design.theme === theme}
              title={theme.name}
              onClick={() => setDesign((d) => ({ ...d, theme }))}
              className={cx(styles.swatch, design.theme === theme && styles.selected)}
              style={{ background: `linear-gradient(135deg, ${theme.from}, ${theme.to})` }}
            />
          ))}
          {/* Any colour: the native picker (a colour wheel on most systems) behind a rainbow swatch. */}
          <label className={cx(styles.swatch, styles.custom, isCustom && styles.selected)} title="Pick any colour">
            <input
              type="color"
              value={customColor}
              aria-label="Pick any colour"
              onChange={(e) => {
                setCustomColor(e.target.value);
                setDesign((d) => ({ ...d, theme: themeFrom(e.target.value) }));
              }}
              onClick={() => setDesign((d) => ({ ...d, theme: themeFrom(customColor) }))}
              className={styles.colorInput}
            />
          </label>
        </div>

        <div className={styles.fields}>
          <FormField label="Label" hint="Small tag at the top, e.g. ECONOMICS">
            <Input value={design.label} onChange={set('label')} maxLength={24} />
          </FormField>
          <FormField label="Title" hint="e.g. UGC NET/SET">
            <Input value={design.title} onChange={set('title')} maxLength={60} required />
          </FormField>
          <FormField label="Subtitle" hint="Optional, e.g. Economics Paper 2">
            <Input value={design.subtitle} onChange={set('subtitle')} maxLength={60} />
          </FormField>
        </div>
        {error && (
          <p className={styles.error} role="alert">
            {error}
          </p>
        )}
      </div>
      <div className={styles.footer}>
        <Button variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
        <Button onClick={confirm} disabled={isSaving || !design.title.trim()}>
          {isSaving ? 'Saving…' : 'Use this design'}
        </Button>
      </div>
    </Modal>
  );
}
