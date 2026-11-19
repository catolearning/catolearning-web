'use client';

import { useEffect, useRef, useState } from 'react';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import Spinner from '@/shared/ui/Spinner';
import { IconClose } from '@/shared/ui/icons';
import Watermark from '../Watermark';
import styles from './DocumentViewer.module.css';

interface DocumentViewerProps {
  /** Fetches the PDF's bytes from an access-checked route (a lesson's, or the admin preview). */
  load: () => Promise<ArrayBuffer>;
  title: string;
  onClose: () => void;
  /** `page`: the reader fills its own tab (/read/...), so Escape doesn't close it and it isn't a dialog. */
  variant?: 'overlay' | 'page';
}

const ZOOMS = [0.75, 1, 1.25, 1.5, 2];

// pdf.js runs its parser in a worker. Loaded on first use only, so the
// player doesn't carry it until someone opens a document.
// pdf.js waits forever for a worker that fails to start (a blocked script),
// so its failure is caught here and shown instead of an endless spinner.
let workerFailed: Promise<never> | null = null;
async function loadPdfJs() {
  const pdfjs = await import('pdfjs-dist');
  if (!pdfjs.GlobalWorkerOptions.workerPort) {
    // A plain file in public/ named by version (scripts/copy-pdf-worker.mjs), not a bundled one, so a
    // browser's saved copy can never outlive a fix.
    const worker = new Worker(`/pdfjs/pdf.worker-${pdfjs.version}.min.mjs`, { type: 'module' });
    workerFailed = new Promise((_, reject) =>
      worker.addEventListener('error', () => reject(new Error("The document viewer couldn't start. Reload the page to try again.")), { once: true })
    );
    workerFailed.catch(() => {});
    pdfjs.GlobalWorkerOptions.workerPort = worker;
  }
  return pdfjs;
}

/** One page, drawn when it scrolls near the screen (long PDFs stay light). */
function Page({ pdf, number, zoom, width }: { pdf: PDFDocumentProxy; number: number; zoom: number; width: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [visible, setVisible] = useState(number <= 2);
  const [ratio, setRatio] = useState(1.414);

  useEffect(() => {
    const el = canvas.current;
    if (!el || visible) return;
    const io = new IntersectionObserver(([entry]) => entry.isIntersecting && setVisible(true), { rootMargin: '600px 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, [visible]);

  useEffect(() => {
    if (!visible || !canvas.current || !width) return;
    let cancelled = false;
    let task: { cancel: () => void } | null = null;
    pdf.getPage(number).then((page) => {
      if (cancelled || !canvas.current) return;
      const base = page.getViewport({ scale: 1 });
      setRatio(base.height / base.width);
      const cssWidth = width * zoom;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const viewport = page.getViewport({ scale: (cssWidth / base.width) * dpr });
      const el = canvas.current;
      el.width = Math.floor(viewport.width);
      el.height = Math.floor(viewport.height);
      const render = page.render({ canvas: el, viewport });
      task = render;
      render.promise.catch(() => {});
    });
    return () => {
      cancelled = true;
      task?.cancel();
    };
  }, [pdf, number, zoom, width, visible]);

  return (
    <canvas
      ref={canvas}
      className={styles.page}
      style={{ width: width * zoom, height: width * zoom * ratio }}
      aria-label={`Page ${number}`}
      role="img"
    />
  );
}

// A lesson's PDF, viewed inside the platform only: no download or print
// buttons, no right-click menu, nothing printed, and the student's name and
// email drifting across the pages so a screenshot still says who took it.
// The file comes from an access-checked route via `load`, never a link.
// Remount it (a new `key`) to show a different document.
export default function DocumentViewer({ load, title, onClose, variant = 'overlay' }: DocumentViewerProps) {
  const [pdf, setPdf] = useState<PDFDocumentProxy | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);
  const [width, setWidth] = useState(0);
  const pagesRef = useRef<HTMLDivElement>(null);
  const loadRef = useRef(load);

  useEffect(() => {
    let task: { destroy: () => Promise<void> } | null = null;
    let cancelled = false;
    (async () => {
      try {
        const [pdfjs, bytes] = await Promise.all([loadPdfJs(), loadRef.current()]);
        if (cancelled) return;
        const loading = pdfjs.getDocument({ data: new Uint8Array(bytes), useSystemFonts: true });
        task = loading;
        const doc = await (workerFailed ? Promise.race([loading.promise, workerFailed]) : loading.promise);
        if (!cancelled) setPdf(doc);
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : "Couldn't open this document");
      }
    })();
    return () => {
      cancelled = true;
      task?.destroy();
    };
    // Loads once per mount; the parent remounts it for another document.
  }, []);

  // Page width follows the viewer; zoom scales from there.
  useEffect(() => {
    const el = pagesRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setWidth(Math.min(entry.contentRect.width - 32, 900)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // No printing or saving while it's open, and Escape closes the overlay.
  useEffect(() => {
    document.body.dataset.noPrint = '';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && variant === 'overlay') onClose();
      if ((e.ctrlKey || e.metaKey) && ['p', 's'].includes(e.key.toLowerCase())) e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      delete document.body.dataset.noPrint;
      window.removeEventListener('keydown', onKey);
    };
  }, [onClose, variant]);

  const zoomIndex = ZOOMS.indexOf(zoom);

  return (
    <div
      className={styles.viewer}
      {...(variant === 'overlay' ? { role: 'dialog', 'aria-modal': true } : { role: 'main' })}
      aria-label={title}
      onContextMenu={(e) => e.preventDefault()}
    >
      <div className={styles.bar}>
        {variant === 'page' ? <h1 className={styles.title}>{title}</h1> : <h2 className={styles.title}>{title}</h2>}
        {pdf && <span className={styles.meta}>{pdf.numPages} pages</span>}
        <div className={styles.zoom}>
          <button type="button" onClick={() => setZoom(ZOOMS[zoomIndex - 1])} disabled={zoomIndex <= 0} aria-label="Zoom out">
            −
          </button>
          <span>{Math.round(zoom * 100)}%</span>
          <button type="button" onClick={() => setZoom(ZOOMS[zoomIndex + 1])} disabled={zoomIndex >= ZOOMS.length - 1} aria-label="Zoom in">
            +
          </button>
        </div>
        <button type="button" className={styles.close} onClick={onClose} aria-label={variant === 'page' ? 'Close this tab' : 'Close document'}>
          <IconClose />
        </button>
      </div>
      <div ref={pagesRef} className={styles.pages}>
        {error ? (
          <p className={styles.message}>{error}</p>
        ) : pdf && width ? (
          Array.from({ length: pdf.numPages }, (_, i) => <Page key={i} pdf={pdf} number={i + 1} zoom={zoom} width={width} />)
        ) : (
          <div className={styles.message}>
            <Spinner />
          </div>
        )}
      </div>
      <div className={styles.markLayer} aria-hidden>
        <Watermark tone="dark" />
      </div>
    </div>
  );
}
