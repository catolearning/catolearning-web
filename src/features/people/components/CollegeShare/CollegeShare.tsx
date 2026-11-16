'use client';

import QRCode from 'qrcode';
import type { College } from '@/features/people/types';
import Button from '@/shared/ui/Button';
import { useToast } from '@/shared/ui/Toast';
import styles from './CollegeShare.module.css';

export const joinLink = (college: Pick<College, 'code'>) => `${window.location.origin}/join/${college.code}`;

// Copy a college's join link, or download its QR code (big enough to print on a notice board).
export default function CollegeShare({ college }: { college: College }) {
  const toast = useToast();
  const copy = async () => {
    const link = joinLink(college);
    try {
      await navigator.clipboard.writeText(link);
      toast.success(`Link for ${college.name} copied`);
    } catch {
      window.prompt('Copy the link', link);
    }
  };
  const downloadQr = async () => {
    const url = await QRCode.toDataURL(joinLink(college), { width: 1024, margin: 2, errorCorrectionLevel: 'M' });
    Object.assign(document.createElement('a'), { href: url, download: `${college.code.toLowerCase()}-join-qr.png` }).click();
  };
  return (
    <div className={styles.share}>
      <Button size="sm" variant="secondary" onClick={copy}>
        Copy link
      </Button>
      <Button size="sm" variant="secondary" onClick={downloadQr}>
        QR code
      </Button>
    </div>
  );
}
