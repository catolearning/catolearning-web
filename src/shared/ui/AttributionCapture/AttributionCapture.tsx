'use client';

import { useEffect } from 'react';
import { captureAttribution } from '@/shared/lib/attribution';

// Records where the visitor came from (see shared/lib/attribution). Renders nothing.
export default function AttributionCapture() {
  useEffect(captureAttribution, []);
  return null;
}
