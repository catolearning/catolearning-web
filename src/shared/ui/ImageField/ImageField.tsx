'use client';

import { useRef, useState, type ChangeEvent } from 'react';
import Button from '@/shared/ui/Button';
import { useFieldId } from '@/shared/ui/FormField/fieldId';
import { IconUpload } from '@/shared/ui/icons';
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
}

// Image picker: upload a file (stored by the server) or choose a preset.
// There's deliberately no URL box — images from other sites break next/image.
export default function ImageField({ value, onChange, upload, presets = [], shape = 'wide', required = false }: ImageFieldProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState('');
  const id = useFieldId();

  const handleFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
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
    </div>
  );
}
