'use client';

import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import Button from '@/shared/ui/Button';
import Modal, { ModalHeader } from '@/shared/ui/Modal';
import styles from './ImageCropper.module.css';
import { LAYER } from '@/shared/lib/layers';

interface ImageCropperProps {
  /** Object URL of a picked file, or a same-origin image URL to re-crop. */
  src: string;
  /** Width / height of the result, e.g. 16 / 9. Left out, the user picks a shape (the image's own first). */
  aspect?: number;
  /** Pixel width of the result; height follows from the aspect. Left out: the cropped part's own width, up to 1600. */
  outputWidth?: number;
  onCancel: () => void;
  onConfirm: (image: Blob) => void;
  /** Uploads the picked file untouched (keeps a GIF moving, or a photo exactly as it was). */
  onUseOriginal?: () => void;
  isSaving?: boolean;
  hint?: string;
}

// The shapes offered when the field doesn't fix one; null is the image's own.
const SHAPES: { label: string; aspect: number | null }[] = [
  { label: 'Original', aspect: null },
  { label: 'Square', aspect: 1 },
  { label: '4:3', aspect: 4 / 3 },
  { label: '16:9', aspect: 16 / 9 },
  { label: '3:4', aspect: 3 / 4 },
];
const MAX_FREE_WIDTH = 1600;

const MAX_ZOOM = 3;
const KEY_STEP = 10;

// Encodes as WebP where the browser can, else JPEG; the upload route accepts both.
export const canvasToBlob = (canvas: HTMLCanvasElement) =>
  new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((blob) => (blob && blob.type === 'image/webp' ? resolve(blob) : canvas.toBlob((jpeg) => (jpeg ? resolve(jpeg) : reject(new Error('Could not create the image'))), 'image/jpeg', 0.9)), 'image/webp', 0.9)
  );

// Drag to position and zoom an image inside a fixed-aspect frame; what's in
// the frame is drawn onto a canvas at `outputWidth` and handed back as a Blob.
export default function ImageCropper({ src, aspect: fixedAspect, outputWidth, onCancel, onConfirm, onUseOriginal, isSaving = false, hint }: ImageCropperProps) {
  const frameRef = useRef<HTMLDivElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);
  const dragRef = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null);
  const [natural, setNatural] = useState<{ w: number; h: number } | null>(null);
  const [frameW, setFrameW] = useState(0);
  const [zoom, setZoom] = useState(1);
  // Null until the user moves or zooms: the image then sits centred.
  const [moved, setOffset] = useState<{ x: number; y: number } | null>(null);
  const [error, setError] = useState('');
  const [shape, setShape] = useState<number | null>(null);

  const aspect = fixedAspect ?? shape ?? (natural ? natural.w / natural.h : 16 / 9);
  const frameH = frameW / aspect;
  // At zoom 1 the image just covers the frame.
  const coverScale = natural && frameW ? Math.max(frameW / natural.w, frameH / natural.h) : 1;
  const scale = coverScale * zoom;
  const offset = moved ?? (natural ? { x: (frameW - natural.w * scale) / 2, y: (frameH - natural.h * scale) / 2 } : { x: 0, y: 0 });

  // Keeps the image covering the whole frame (no empty edges).
  const clamp = useCallback(
    (x: number, y: number, s = scale) => {
      if (!natural) return { x, y };
      const minX = frameW - natural.w * s;
      const minY = frameH - natural.h * s;
      return { x: Math.min(0, Math.max(minX, x)), y: Math.min(0, Math.max(minY, y)) };
    },
    [natural, frameW, frameH, scale]
  );

  useEffect(() => {
    const frame = frameRef.current;
    if (!frame) return;
    const observer = new ResizeObserver(([entry]) => setFrameW(entry.contentRect.width));
    observer.observe(frame);
    return () => observer.disconnect();
  }, []);

  // Zooms around the frame's centre, so the part being looked at stays put.
  const changeZoom = (next: number) => {
    const z = Math.min(MAX_ZOOM, Math.max(1, next));
    const nextScale = coverScale * z;
    const cx = frameW / 2;
    const cy = frameH / 2;
    const x = cx - ((cx - offset.x) / scale) * nextScale;
    const y = cy - ((cy - offset.y) / scale) * nextScale;
    setZoom(z);
    setOffset(clamp(x, y, nextScale));
  };

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = { x: e.clientX, y: e.clientY, ox: offset.x, oy: offset.y };
  };
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (drag) setOffset(clamp(drag.ox + e.clientX - drag.x, drag.oy + e.clientY - drag.y));
  };
  const onPointerUp = () => {
    dragRef.current = null;
  };
  // Arrow keys move the image for keyboard users.
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const moves: Record<string, [number, number]> = { ArrowLeft: [KEY_STEP, 0], ArrowRight: [-KEY_STEP, 0], ArrowUp: [0, KEY_STEP], ArrowDown: [0, -KEY_STEP] };
    const move = moves[e.key];
    if (!move) return;
    e.preventDefault();
    setOffset(clamp(offset.x + move[0], offset.y + move[1]));
  };

  const confirm = async () => {
    const image = imageRef.current;
    if (!image || !natural) return;
    const canvas = document.createElement('canvas');
    canvas.width = outputWidth ?? Math.round(Math.min(MAX_FREE_WIDTH, frameW / scale));
    canvas.height = Math.round(canvas.width / aspect);
    const ctx = canvas.getContext('2d')!;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(image, -offset.x / scale, -offset.y / scale, frameW / scale, frameH / scale, 0, 0, canvas.width, canvas.height);
    try {
      onConfirm(await canvasToBlob(canvas));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create the image');
    }
  };

  return (
    <Modal onClose={onCancel} zIndex={LAYER.picker} className={styles.panel}>
      <ModalHeader title="Adjust image" onClose={onCancel} />
      <div className={styles.body}>
        <div
          ref={frameRef}
          className={styles.frame}
          // Tall shapes are kept to most of the screen's height.
          style={{ aspectRatio: aspect, width: `min(100%, ${(60 * aspect).toFixed(2)}vh)` }}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          onKeyDown={onKeyDown}
          tabIndex={0}
          role="img"
          aria-label="Image position. Drag, or use the arrow keys, to move it."
        >
          {/* eslint-disable-next-line @next/next/no-img-element -- local preview of a picked file */}
          <img
            ref={imageRef}
            src={src}
            alt=""
            draggable={false}
            className={styles.image}
            style={{ transform: `translate(${offset.x}px, ${offset.y}px) scale(${scale})`, visibility: natural ? 'visible' : 'hidden' }}
            onLoad={(e) => setNatural({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })}
            onError={() => setError('This image could not be loaded')}
          />
        </div>

        {fixedAspect == null && (
          <div className={styles.shapes} role="group" aria-label="Shape">
            {SHAPES.map((s) => (
              <Button
                key={s.label}
                size="sm"
                variant={shape === s.aspect ? 'primary' : 'secondary'}
                aria-pressed={shape === s.aspect}
                onClick={() => (setShape(s.aspect), setZoom(1), setOffset(null))}
              >
                {s.label}
              </Button>
            ))}
          </div>
        )}
        <label className={styles.zoom}>
          <span>Zoom</span>
          <input type="range" min={1} max={MAX_ZOOM} step={0.01} value={zoom} onChange={(e) => changeZoom(Number(e.target.value))} disabled={!natural} />
        </label>
        <p className={styles.hint}>{hint ?? 'Drag the image to choose what shows, and zoom in to crop closer.'}</p>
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
        {onUseOriginal && (
          <Button variant="secondary" onClick={onUseOriginal} disabled={isSaving}>
            Use as is
          </Button>
        )}
        <Button onClick={confirm} disabled={!natural || isSaving}>
          {isSaving ? 'Saving…' : 'Use image'}
        </Button>
      </div>
    </Modal>
  );
}
