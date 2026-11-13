'use client';

import { useEffect, useRef, useState } from 'react';
import { usePreviewCoupon } from '@/features/marketing/queries/coupons';
import type { CouponPreview, ProductKind, ProductRef } from '@/features/marketing/types';
import { storedCoupon } from '@/shared/lib/attribution';

// A coupon for one course (or another kind of product: `kind`), as the course, bundle, test and checkout pages hold it: what's
// applied, the last error, and apply/remove. On arrival it tries the code from
// this page's link (?coupon=), else one remembered from the link the visitor
// first came by (a friend's referral link). Only a code typed in or in this
// page's link shows an error; a remembered one fails quietly. The server
// prices it again at checkout.
export function useCouponFromLink(
  id: string,
  { enabled = true, linkCode, kind = 'course' }: { enabled?: boolean; linkCode?: string; kind?: ProductKind } = {}
) {
  const preview = usePreviewCoupon();
  const [coupon, setCoupon] = useState<CouponPreview | null>(null);
  const [error, setError] = useState<string | null>(null);

  const check = (code: string, quiet: boolean) =>
    preview.mutate({ item: { [`${kind}Id`]: id } as ProductRef, code }, { onSuccess: setCoupon, onError: (e) => !quiet && setError(e.message) });

  const tried = useRef(false);
  useEffect(() => {
    if (tried.current || !enabled) return;
    tried.current = true;
    const fromLink = linkCode ?? new URLSearchParams(window.location.search).get('coupon') ?? undefined;
    const code = fromLink ?? storedCoupon();
    if (code) check(code, !fromLink);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, on arrival
  }, [enabled]);

  return {
    coupon,
    error,
    isChecking: preview.isPending,
    apply: (code: string) => {
      setError(null);
      check(code, false);
    },
    remove: () => setCoupon(null),
    /** Shows a checkout failure that was about this code, and drops it. */
    reject: (message: string) => {
      setCoupon(null);
      setError(message);
    },
  };
}
