'use client';

import Link from 'next/link';
import { useState } from 'react';
import MaterialCards from '@/features/materials/components/MaterialCards';
import { materialItems } from '@/features/materials/lib/materials';
import { useStudyMaterials } from '@/features/materials/queries/materials';
import type { StudyMaterial } from '@/features/materials/types';
import cx from '@/shared/lib/cx';
import EmptyState from '@/shared/ui/EmptyState';
import QueryState from '@/shared/ui/QueryState';
import styles from './StudyMaterialsListView.module.css';

const OTHER = 'More study materials';
type Group = { exam: string; materials: StudyMaterial[] };

// One group per exam, in the order of each exam's first material in the admins' order (Change order);
// unlabelled ones come last.
function groupByExam(materials: StudyMaterial[]): Group[] {
  const groups = new Map<string, Group>();
  for (const m of materials) {
    const key = m.exam.trim() || OTHER;
    if (!groups.has(key)) groups.set(key, { exam: key, materials: [] });
    groups.get(key)!.materials.push(m);
  }
  return [...groups.values()].sort((a, b) => Number(a.exam === OTHER) - Number(b.exam === OTHER));
}

// The study materials page: PDF notes sold like courses, grouped by exam with a tab per exam.
export default function StudyMaterialsListView() {
  const materialsQuery = useStudyMaterials();
  const [exam, setExam] = useState<string | null>(null);

  return (
    <div className={styles.page}>
      <div className={styles.backdrop} />
      <header className={styles.header}>
        <nav aria-label="Breadcrumb" className={styles.breadcrumb}>
          <Link href="/">Home</Link>
          <span aria-hidden="true">›</span>
          <span aria-current="page">Study materials</span>
        </nav>
        <h1 className={styles.title}>Study materials</h1>
        <p className={styles.lead}>Notes and slides for your exam, arranged by unit. Read them on the site on any device.</p>
      </header>

      <QueryState queries={[materialsQuery]}>
        {(materials) => {
          const published = materials.filter((m) => m.isPublished);
          if (!published.length) return <EmptyState className={styles.empty}>New study materials are on their way. Check back soon.</EmptyState>;
          const groups = groupByExam(published);
          const grouped = groups.length > 1;
          const shown = groups.filter((g) => !exam || g.exam === exam);
          // Said only when it's true: at least one PDF is a free preview.
          const hasFree = published.some((m) => materialItems(m.content).some((i) => i.isPreviewFree));
          return (
            <>
              {hasFree && <p className={styles.lead}>Some PDFs are free to read: look for the “free to read” tag.</p>}
              {grouped && (
                <div className={styles.tabs} role="group" aria-label="Exams">
                  {[null, ...groups.map((g) => g.exam)].map((name) => (
                    <button key={name ?? 'all'} type="button" className={cx(styles.tab, exam === name && styles.tabOn)} aria-pressed={exam === name} onClick={() => setExam(name)}>
                      {name ?? 'All exams'}
                    </button>
                  ))}
                </div>
              )}
              {shown.map((g) => (
                <section key={g.exam} className={styles.group} aria-labelledby={grouped ? `exam-${g.exam}` : undefined}>
                  {grouped && (
                    <h2 id={`exam-${g.exam}`} className={styles.groupTitle}>
                      {g.exam}
                    </h2>
                  )}
                  <MaterialCards materials={g.materials} Title={grouped ? 'h3' : 'h2'} />
                </section>
              ))}
            </>
          );
        }}
      </QueryState>
    </div>
  );
}
