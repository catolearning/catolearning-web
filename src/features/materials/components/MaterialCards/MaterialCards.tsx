'use client';

import { materialItems, materialPath, materialPrice } from '@/features/materials/lib/materials';
import { useMyStudyMaterials } from '@/features/materials/queries/materials';
import type { StudyMaterial } from '@/features/materials/types';
import { IconCourses, IconFile } from '@/shared/ui/icons';
import ProductCard, { ProductCover, type ProductFact } from '@/shared/ui/ProductCard';
// The grid is the study materials page's own, so the home page's lines up the same.
import styles from '@/features/materials/views/StudyMaterialsListView/StudyMaterialsListView.module.css';
import type { CarouselTrack } from '@/shared/ui/Carousel';

// A study material in the shared ProductCard, like a test series: the exam, what's inside (PDFs,
// modules by name), whether a PDF can be read free, and the price or "You have this".
function MaterialCard({ material, Title }: { material: StudyMaterial; Title: 'h2' | 'h3' }) {
  const mine = useMyStudyMaterials();
  const owned = mine.owns(material._id);
  const price = materialPrice(material);
  const pdfs = material.documentCount;
  const free = materialItems(material.content).filter((i) => i.isPreviewFree).length;
  const facts: ProductFact[] = [{ icon: <IconFile />, label: `${pdfs} PDF${pdfs === 1 ? '' : 's'}` }];
  if (material.content.length > 1) facts.push({ icon: <IconCourses />, label: `${material.content.length} modules` });

  return (
    <li>
      <ProductCard
        href={materialPath(material)}
        title={material.title}
        headingLevel={Title === 'h2' ? 2 : 3}
        kind="Study material"
        eyebrow={material.exam || undefined}
        image={material.thumbnail ? { src: material.thumbnail } : undefined}
        cover={<ProductCover stat={pdfs} unit={pdfs === 1 ? 'PDF' : 'PDFs'} line={`${material.content.length} module${material.content.length === 1 ? '' : 's'}`} />}
        tag={owned ? { label: 'Yours', tone: 'owned' } : free ? { label: `${free} free to read`, tone: 'free' } : undefined}
        byline={material.content.length ? { text: material.content.map((s) => s.title).join(' · ') } : undefined}
        facts={facts}
        price={owned ? undefined : { now: price, was: price < material.price ? material.price : undefined }}
        status={owned ? { text: 'You have this', tone: 'success' } : undefined}
        cta={owned ? 'Read now' : 'View notes'}
      />
    </li>
  );
}

/** Study materials as a grid of cards (the study materials page), or a carousel's row (`track`, the home page). */
export default function MaterialCards({ materials, Title, track }: { materials: StudyMaterial[]; Title: 'h2' | 'h3'; track?: CarouselTrack }) {
  return (
    <ul ref={track?.ref} className={track?.className ?? styles.grid} data-card-rows={track ? undefined : ''}>
      {materials.map((m) => (
        <MaterialCard key={m._id} material={m} Title={Title} />
      ))}
    </ul>
  );
}
