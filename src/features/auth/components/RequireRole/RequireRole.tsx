'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/features/auth/authStore';
import { useSignInModal } from '@/features/auth/components/SignInModal';
import { useToast } from '@/shared/ui/Toast';
import type { Role } from '@/types/entities';

// Client-side gate for pages scoped to one role (student / instructor /
// admin). Signed-out visitors get the sign-in modal, preselected to this
// role, popped in place; if they dismiss it without signing in, or they're
// signed in as a different role, they're sent home.
const RequireRole = ({ role, children }: { role: Role; children: ReactNode }) => {
  const { isReady, isSignedIn, role: currentRole } = useAuth();
  const { isOpen, open } = useSignInModal();
  const router = useRouter();
  const toast = useToast();
  const hasPromptedRef = useRef(false);
  const hasWarnedRef = useRef(false);
  const wasSignedInRef = useRef(false);

  useEffect(() => {
    if (isSignedIn) wasSignedInRef.current = true;
  }, [isSignedIn]);

  // Nothing is decided until the stored session has been read — during
  // hydration everyone looks signed out. Someone who signs out mid-visit is
  // just sent home; only visitors who arrive signed out get the prompt.
  useEffect(() => {
    if (!isReady || isSignedIn || hasPromptedRef.current) return;
    if (wasSignedInRef.current) {
      router.replace('/');
      return;
    }
    hasPromptedRef.current = true;
    open(role);
  }, [isReady, isSignedIn, open, role, router]);

  useEffect(() => {
    if (isReady && !isSignedIn && hasPromptedRef.current && !isOpen) router.replace('/');
  }, [isReady, isSignedIn, isOpen, router]);

  useEffect(() => {
    if (isReady && isSignedIn && currentRole !== role && !hasWarnedRef.current) {
      hasWarnedRef.current = true;
      toast.error("You don't have access to this area.");
      router.replace('/');
    }
  }, [isReady, isSignedIn, currentRole, role, router, toast]);

  if (!isSignedIn || currentRole !== role) return null;

  return children;
};

export default RequireRole;
