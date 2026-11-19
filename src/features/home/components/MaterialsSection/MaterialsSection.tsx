'use client';

import Link from 'next/link';
import { MaterialCards, useStudyMaterials } from '@/features/materials';
import SectionHeader from '../SectionHeader';
import styles from './MaterialsSection.module.css';

/** The home page shows this many; the study materials page has the rest. */
const SHOWN = 3;

// "Study materials": the notes on sale, under the test series, as the study materials page shows them
// (in the admins' order). Hidden when none is on sale.
export default function MaterialsSection() {
  const materials = (useStudyMaterials().data ?? []).filter((m) => m.isPublished);
  if (!materials.length) return null;
  return (
    <section className={styles.section} aria-labelledby="materials-home">
      <SectionHeader title="Study materials" id="materials-home">
        Notes and slides for your exam, arranged by unit, read on the site on any device.
      </SectionHeader>
      <div className={styles.body}>
        <MaterialCards materials={materials.slice(0, SHOWN)} Title="h3" />
      </div>
      <Link href="/study-materials" className={styles.all}>
        See all study materials
      </Link>
    </section>
  );
}
