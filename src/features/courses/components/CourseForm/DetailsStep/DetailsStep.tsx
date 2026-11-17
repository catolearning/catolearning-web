import { useState, type ChangeEvent } from 'react';
import dynamic from 'next/dynamic';
import Badge from '@/shared/ui/Badge';
import Button from '@/shared/ui/Button';
import Card from '@/shared/ui/Card';
import FormField from '@/shared/ui/FormField';
import ImageField from '@/shared/ui/ImageField';
import Input from '@/shared/ui/Input';
import Select from '@/shared/ui/Select';
import { slugify } from '@/shared/lib/slug';
import type { Course } from '@/features/courses/types';
import { courseStatus } from '@/features/courses/lib/courseStats';
import { validityLabel } from '@/features/courses/lib/validity';
import { useImageUpload } from '@/features/media';
import type { Educator } from '@/features/people';
import { THUMBNAIL_PICKS } from '../courseFormUtils';
import ThumbnailDesigner from '@/shared/ui/ThumbnailDesigner';
import { useCourseFormMode } from '../formMode';
import styles from './DetailsStep.module.css';

// The editor (TipTap/ProseMirror, ~125 KB) loads only when this form is
// shown, not with every page that links here. It renders client-side only.
const RichTextEditor = dynamic(() => import('@/shared/ui/RichTextEditor'), {
  ssr: false,
  loading: () => <div className={styles.editorLoading} />,
});

// Raw form values; CourseForm converts price/discount to numbers on save.
export interface CourseDetails {
  title: string;
  /** The course page's URL part; empty means automatic. */
  slug: string;
  description: string;
  thumbnail: string;
  price: string;
  discount: string;
  /** Months of access from purchase; empty means no end date. */
  validity: string;
  educatorId: string;
  /** Co-educators' ids, comma-separated in order (form values are strings). Older drafts lack it. */
  coEducatorIds?: string;
}

interface DetailsStepProps {
  values: CourseDetails;
  onChange: (key: keyof CourseDetails, value: string) => void;
  initialCourse?: Course;
  educators: Educator[];
  onCancel: () => void;
}

// Says what the validity field means for buyers, since an empty field is a choice too.
const validityHint = (value: string) => {
  const months = Number(value);
  if (!value || !months) return 'Leave empty for no end date.';
  return `Buyers can watch for ${validityLabel(months)} from the day they pay. Changing it later doesn’t change past buyers’ access.`;
};

// Educators teaching the course beside the main one: they edit it in their panels too, share their
// uploads in it, and show after the main educator on the course page. Ticked order is shown order.
function CoEducatorsField({ educators, value, onChange }: { educators: Educator[]; value: string[]; onChange: (ids: string[]) => void }) {
  return (
    <fieldset className={styles.coEducators}>
      <legend className={styles.coLegend}>Co-educators (optional)</legend>
      {educators.length ? (
        <div className={styles.coList}>
          {educators.map((ed) => (
            <label key={ed._id} className={styles.coOption}>
              <input
                type="checkbox"
                checked={value.includes(ed._id)}
                onChange={(e) => onChange(e.target.checked ? [...value, ed._id] : value.filter((id) => id !== ed._id))}
              />
              {ed.name}
            </label>
          ))}
        </div>
      ) : (
        <p className={styles.coHint}>Add more educators on the Educators page to share a course.</p>
      )}
      <p className={styles.coHint}>They edit this course from their own panel and can use each other&apos;s uploads in it.</p>
    </fieldset>
  );
}

// Step 1 of the course wizard: title, description, thumbnail, pricing and
// educator. `values` / `onChange(field, value)` are owned by CourseForm.
// "Next" is a submit button so native required-field validation gates it.
export default function DetailsStep({ values, onChange, initialCourse, educators, onCancel }: DetailsStepProps) {
  const imageUpload = useImageUpload();
  const [designing, setDesigning] = useState(false);
  // Educators write the course; its URL, price, validity and educator are set by an admin at review.
  const isAdmin = useCourseFormMode() === 'admin';
  const uploadImage = async (file: File) => (await imageUpload.mutateAsync(file)).url;

  const applyDesign = async (image: Blob) => {
    const ext = image.type === 'image/webp' ? 'webp' : 'jpg';
    onChange('thumbnail', await uploadImage(new File([image], `thumbnail.${ext}`, { type: image.type })));
    setDesigning(false);
  };
  // What an empty URL field gives: the listed course's current slug, or one from the title.
  const isListed = !!initialCourse && (initialCourse.isPublished || initialCourse.isComingSoon);
  const automaticSlug = (isListed ? initialCourse.slug : slugify(values.title)) || 'course';
  const field = (key: keyof CourseDetails) => ({
    value: values[key],
    onChange: (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => onChange(key, e.target.value),
  });

  return (
    <>
      <Card as="section" padding="md" className={styles.card}>
        <div className={styles.heading}>
          <h2 className={styles.title}>Course details</h2>
          {initialCourse && (
            <Badge tone={courseStatus(initialCourse).tone}>Currently {courseStatus(initialCourse).label.toLowerCase()}</Badge>
          )}
        </div>

        <FormField label="Title">
          <Input required {...field('title')} />
        </FormField>

        {isAdmin && (
          <FormField
            label="Course URL"
            hint={
              isListed
                ? 'People may already have this link. Changing it breaks their old links, so leave it as it is unless you mean to.'
                : 'Leave empty to follow the title. It stays fixed once the course is listed.'
            }
          >
            <div className={styles.url}>
              <span className={styles.urlPrefix} aria-hidden="true">
                catolearning.com/course/
              </span>
              <Input
                value={values.slug}
                onChange={(e) => onChange('slug', e.target.value)}
                onBlur={(e) => onChange('slug', slugify(e.target.value))}
                placeholder={automaticSlug}
                className={styles.urlInput}
              />
            </div>
          </FormField>
        )}

        <FormField label="Description">
          <RichTextEditor value={values.description} onChange={(html) => onChange('description', html)} required />
        </FormField>

        <FormField label="Thumbnail">
          {/* Course cards are 16:9; 1280px wide is sharp on large screens and small enough to load fast. */}
          <ImageField
            value={values.thumbnail}
            onChange={(src) => onChange('thumbnail', src)}
            upload={uploadImage}
            presets={THUMBNAIL_PICKS}
            crop={{ aspect: 16 / 9, width: 1280 }}
            extraActions={
              <Button variant="secondary" size="sm" onClick={() => setDesigning(true)}>
                Design with text
              </Button>
            }
            required
          />
        </FormField>
        {designing && (
          <ThumbnailDesigner
            initialTitle={values.title}
            onCancel={() => setDesigning(false)}
            onConfirm={applyDesign}
            isSaving={imageUpload.isPending}
          />
        )}

        {isAdmin ? (
          <div className={styles.pricing}>
            <FormField label="Price">
              <Input type="number" min="0" {...field('price')} />
            </FormField>
            <FormField label="Discount %">
              <Input type="number" min="0" max="100" {...field('discount')} />
            </FormField>
            <FormField label="Validity (months)" hint={validityHint(values.validity)}>
              <Input type="number" min="1" max="120" step="1" placeholder="No end date" {...field('validity')} />
            </FormField>
            <FormField label="Educator">
              <Select {...field('educatorId')}>
                {educators.map((ed) => (
                  <option key={ed._id} value={ed._id}>
                    {ed.name}
                  </option>
                ))}
              </Select>
            </FormField>
            <CoEducatorsField
              educators={educators.filter((ed) => ed._id !== values.educatorId)}
              value={(values.coEducatorIds ?? '').split(',').filter((id) => id && id !== values.educatorId)}
              onChange={(ids) => onChange('coEducatorIds', ids.join(','))}
            />
          </div>
        ) : (
          <p className={styles.adminSets}>The price, validity and course URL are set by an admin when they review and publish the course.</p>
        )}
      </Card>

      <div className={styles.actions}>
        <Button type="submit" size="lg">
          Next: Modules, Submodules &amp; Lessons →
        </Button>
        <Button variant="ghost" size="lg" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </>
  );
}
