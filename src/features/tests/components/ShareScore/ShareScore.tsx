'use client';

import type { SubmittedAttempt } from '@/features/tests/types';
import Button from '@/shared/ui/Button';

// Shares the score with a link to the test's public page (never the attempt
// itself), tagged so sign-ups from shares show in the marketing report. Uses
// the phone's share sheet, or WhatsApp where there isn't one.
export default function ShareScore({ attempt }: { attempt: SubmittedAttempt }) {
  const share = async () => {
    const { test } = attempt;
    const url = new URL(`/mock-tests/${test.slug}`, window.location.origin);
    url.search = new URLSearchParams({ utm_source: 'share', utm_medium: 'score', utm_campaign: test.slug }).toString();
    const rank = attempt.rank ? ` (rank #${attempt.rank} of ${attempt.rankedCount})` : '';
    const text = `I scored ${attempt.score}/${attempt.totalMarks}${rank} in the free "${test.title}" mock test on CatoLearning. Try it:`;
    if (navigator.share) {
      try {
        await navigator.share({ text, url: url.toString() });
        return;
      } catch (error) {
        // Closing the share sheet isn't a failure.
        if (error instanceof DOMException && error.name === 'AbortError') return;
      }
    }
    window.open(`https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}`, '_blank', 'noopener,noreferrer');
  };

  return (
    <Button variant="secondary" onClick={share}>
      Share your score
    </Button>
  );
}
