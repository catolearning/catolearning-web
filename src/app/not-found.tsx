import type { Metadata } from 'next';
import Button from '@/shared/ui/Button';
import StatusPage from '@/shared/ui/StatusPage';

export const metadata: Metadata = { title: 'Page not found', robots: { index: false } };

export default function NotFound() {
  return (
    <StatusPage code="404" title="Page not found" message="The page you're looking for doesn't exist or has moved.">
      <Button href="/">Go home</Button>
      <Button href="/course-list" variant="secondary">
        Browse courses
      </Button>
    </StatusPage>
  );
}
