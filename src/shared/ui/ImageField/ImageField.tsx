'use client';

import { useEffect, useRef, useState, type ChangeEvent, type ReactNode } from 'react';
import Button from '@/shared/ui/Button';
import { useFieldId } from '@/shared/ui/FormField/fieldId';
import { IconUpload } from '@/shared/ui/icons';
import ImageCropper from '@/shared/ui/ImageCropper';
import cx from '@/shared/lib/cx';
import styles from './ImageField.module.css';

interface ImageFieldProps {
  value: string;
  onChange: (src: string) => void;
  /** Uploads the file and resolves to its URL (the media feature's useImageUpload). */
  upload: (file: File) => Promise<string>;
  /** Ready-made images to pick from instead of uploading. */
  presets?: string[];
  shape?: 'wide' | 'round';
  required?: boolean;
  /**
   * The shape and pixel width the adjuster crops to. Every image can be adjusted (positioned, zoomed,
   * cropped) after it's picked and later; without this, a round field crops square and a wide one lets
   * the user pick the shape.
   */
  crop?: { aspect: number; width: number };
  /** More buttons beside Upload, e.g. a designer that produces an image. */
  extraActions?: ReactNode;
}

// Image picker: upload a file (stored by the server) or choose a preset.
// There's deliberately no URL box — images from other sites break next/image.
export default function ImageField({ value, onChange, upload, presets = [], shape = 'wide', required = false, crop, extraActions }: ImageFieldProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState('');
  // The image being cropped: a picked file's object URL, or the current value.
  const [cropping, setCropping] = useState<{ src: string; isObjectUrl: boolean; file?: File } | null>(null);
  const id = useFieldId();
  const frame = crop ?? (shape === 'round' ? { aspect: 1, width: 600 } : undefined);

  // Object URLs hold the file in memory until revoked.
  useEffect(() => () => {
    if (cropping?.isObjectUrl) URL.revokeObjectURL(cropping.src);
  }, [cropping]);

  const uploadFile = async (file: File) => {
    setError('');
    setIsUploading(true);
    try {
      onChange(await upload(file));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed');
    } finally {
      setIsUploading(false);
    }
  };

  const handleFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setCropping({ src: URL.createObjectURL(file), isObjectUrl: true, file });
  };

  const handleCropped = async (image: Blob) => {
    const ext = image.type === 'image/webp' ? 'webp' : 'jpg';
    // Closed either way, so an upload error shows on the field instead of behind the dialog.
    await uploadFile(new File([image], `image.${ext}`, { type: image.type }));
    setCropping(null);
  };

  return (
    <div className={styles.field}>
      <div className={styles.row}>
        <div className={cx(styles.preview, styles[shape])}>
          {/* eslint-disable-next-line @next/next/no-img-element -- form preview of any uploaded size */}
          {value ? <img src={value} alt="" className={styles.image} /> : <span className={styles.empty}>No image</span>}
        </div>
        <div className={styles.actions}>
          <Button variant="secondary" size="sm" onClick={() => inputRef.current?.click()} disabled={isUploading}>
            <IconUpload className={styles.icon} /> {isUploading ? 'Uploading…' : value ? 'Replace' : 'Upload image'}
          </Button>
          {value && (
            <Button variant="secondary" size="sm" onClick={() => setCropping({ src: value, isObjectUrl: false })} disabled={isUploading}>
              Adjust
            </Button>
          )}
          {extraActions}
          {value && !required && (
            <Button variant="ghost" size="sm" onClick={() => onChange('')} disabled={isUploading}>
              Remove
            </Button>
          )}
          <p className={styles.hint}>JPEG, PNG, WebP or GIF, up to 5 MB.</p>
        </div>
        <input id={id} ref={inputRef} type="file" accept="image/jpeg,image/png,image/webp,image/gif" onChange={handleFile} hidden />
      </div>

      {presets.length > 0 && (
        <div className={styles.presets}>
          {presets.map((src) => (
            <button
              type="button"
              key={src}
              onClick={() => onChange(src)}
              className={cx(styles.preset, value === src && styles.selected)}
              aria-label="Use this image"
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- quick-pick swatch */}
              <img src={src} alt="" className={styles.image} />
            </button>
          ))}
        </div>
      )}

      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}

      {cropping && (
        <ImageCropper
          src={cropping.src}
          aspect={frame?.aspect}
          outputWidth={frame?.width}
          onCancel={() => setCropping(null)}
          onConfirm={handleCropped}
          // A newly picked file can also go up untouched.
          onUseOriginal={cropping.file ? () => uploadFile(cropping.file!).then(() => setCropping(null)) : undefined}
          isSaving={isUploading}
        />
      )}
    </div>
  );
}
