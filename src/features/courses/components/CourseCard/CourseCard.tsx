import { calculateRating, discountedPrice } from '@/features/courses/lib/courseStats';
import { formatDurationShort } from '@/shared/lib/format';
import type { Course } from '@/features/courses/types';
import { IconClock, IconFile, IconVideo } from '@/shared/ui/icons';
import ProductCard, { type ProductFact } from '@/shared/ui/ProductCard';
import { educatorsOf, namesOf } from '@/features/courses/lib/educators';

interface CourseCardProps {
  course: Course;
  /** h3 under a section's h2 (home), h2 straight under the page's h1 (course list). */
  headingLevel?: 2 | 3;
  /** For cards in the first screen: their thumbnail is the page's largest image, so don't lazy-load it. */
  priority?: boolean;
}

// A course in the shared ProductCard: who teaches it, how much there is (lessons, hours, PDFs), its
// rating ("New" rather than zero stars) and the price. Everything shown is computed from the course.
const CourseCard = ({ course, headingLevel = 3, priority = false }: CourseCardProps) => {
  const lessons = course.courseContent.flatMap((m) => m.moduleContent.flatMap((s) => s.submoduleContent));
  const minutes = lessons.reduce((total, lesson) => total + lesson.lessonDuration, 0);
  const pdfs = lessons.reduce((total, lesson) => total + (lesson.attachments?.length ?? 0), 0);
  // Coming-soon courses keep their previews closed until launch.
  const hasPreview = !course.isComingSoon && lessons.some((lesson) => lesson.isPreviewFree);

  const facts: ProductFact[] = [];
  if (lessons.length) facts.push({ icon: <IconVideo />, label: `${lessons.length} lesson${lessons.length === 1 ? '' : 's'}` });
  if (minutes) facts.push({ icon: <IconClock />, label: formatDurationShort(minutes) });
  if (pdfs) facts.push({ icon: <IconFile />, label: `${pdfs} PDF${pdfs === 1 ? '' : 's'}` });

  return (
    <ProductCard
      href={`/course/${course.slug}`}
      title={course.courseTitle}
      headingLevel={headingLevel}
      kind="Video course"
      image={{ src: course.courseThumbnail, priority }}
      tag={course.isComingSoon ? { label: 'Coming soon', tone: 'soon', side: 'left' } : hasPreview ? { label: 'Free preview', tone: 'free' } : undefined}
      byline={course.educator ? { text: namesOf(educatorsOf(course)), imageUrl: course.educator.imageUrl || undefined } : undefined}
      facts={facts}
      rating={course.isComingSoon ? undefined : course.courseRatings.length ? { value: calculateRating(course), count: course.courseRatings.length } : null}
      price={{ now: discountedPrice(course), was: course.discount > 0 ? course.coursePrice : undefined }}
      cta={course.isComingSoon ? 'See what’s coming' : 'View course'}
    />
  );
};

export default CourseCard;
