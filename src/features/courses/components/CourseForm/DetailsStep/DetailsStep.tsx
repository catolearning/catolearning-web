import type { ChangeEvent } from 'react';
import Badge from '@/shared/ui/Badge';
import Button from '@/shared/ui/Button';
import Card from '@/shared/ui/Card';
import FormField from '@/shared/ui/FormField';
import Input from '@/shared/ui/Input';
import Select from '@/shared/ui/Select';
import Textarea from '@/shared/ui/Textarea';
import type { Course } from '@/features/courses/types';
import type { Educator } from '@/features/people/types';
import { THUMBNAIL_PICKS } from '../courseFormUtils';
import ThumbnailPicker from '../ThumbnailPicker';
import styles from './DetailsStep.module.css';

// Raw form values; CourseForm converts price/discount to numbers on save.
export interface CourseDetails {
  title: string;
  description: string;
  thumbnail: string;
  price: string;
  discount: string;
  educatorId: string;
}

interface DetailsStepProps {
  values: CourseDetails;
  onChange: (key: keyof CourseDetails, value: string) => void;
  initialCourse?: Course;
  educators: Educator[];
  /** Instructor panel: the course's educator, shown read-only. */
  lockedEducator?: Educator;
  onCancel: () => void;
}

// Step 1 of the course wizard: title, description, thumbnail, pricing and
// educator. `values` / `onChange(field, value)` are owned by CourseForm.
// "Next" is a submit button so native required-field validation gates it.
export default function DetailsStep({ values, onChange, initialCourse, educators, lockedEducator, onCancel }: DetailsStepProps) {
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
            <Badge tone={initialCourse.isPublished ? 'success' : 'neutral'}>
              Currently {initialCourse.isPublished ? 'published' : 'draft'}
            </Badge>
          )}
        </div>

        <FormField label="Title">
          <Input required {...field('title')} />
        </FormField>

        <FormField label="Description (HTML)">
          <Textarea required rows={6} {...field('description')} />
        </FormField>

        <FormField label="Thumbnail">
          <ThumbnailPicker options={THUMBNAIL_PICKS} value={values.thumbnail} onChange={(src) => onChange('thumbnail', src)} />
          <Input placeholder="Or paste an image URL" {...field('thumbnail')} />
        </FormField>

        <div className={styles.pricing}>
          <FormField label="Price">
            <Input type="number" min="0" {...field('price')} />
          </FormField>
          <FormField label="Discount %">
            <Input type="number" min="0" max="100" {...field('discount')} />
          </FormField>
          <FormField label="Educator">
            {lockedEducator ? (
              <div className={styles.locked}>{lockedEducator.name}</div>
            ) : (
              <Select {...field('educatorId')}>
                {educators.map((ed) => (
                  <option key={ed._id} value={ed._id}>
                    {ed.name}
                  </option>
                ))}
              </Select>
            )}
          </FormField>
        </div>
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
