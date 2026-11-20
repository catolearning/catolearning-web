'use client';

// Global "Sign in with Google" modal. Any component can call
// useSignInModal().open() to summon it, with what the sign-in is for (shown as
// the heading) and where to go once signed in (the checkout or test the
// visitor was starting). There's no role choice: the role comes from the account.

import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';
import Logo from '@/shared/ui/Logo';
import Modal from '@/shared/ui/Modal';
import { useAuth } from '@/features/auth/authStore';
import { signInAsDemoStudent } from '@/features/auth/services/auth';
import { whatsappLink } from '@/features/legal';
import styles from './SignInModal.module.css';
import { LAYER } from '@/shared/lib/layers';

export interface SignInOptions {
  /** Finishes "Sign in to …", e.g. "enroll in this course". */
  reason?: string;
  /** A path on this site to land on after signing in; else the current page. */
  next?: string;
}

interface SignInModalContextValue {
  isOpen: boolean;
  open: (options?: SignInOptions) => void;
  close: () => void;
}

const SignInModalContext = createContext<SignInModalContextValue | null>(null);

const GoogleLogo = () => (
  <svg width="18" height="18" viewBox="0 0 18 18" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <path
      fill="#4285F4"
      d="M17.64 9.2c0-.64-.06-1.25-.16-1.84H9v3.48h4.84a4.14 4.14 0 0 1-1.8 2.72v2.26h2.9c1.7-1.57 2.7-3.88 2.7-6.62z"
    />
    <path
      fill="#34A853"
      d="M9 18c2.43 0 4.47-.8 5.96-2.18l-2.9-2.26c-.8.54-1.84.86-3.06.86-2.35 0-4.34-1.59-5.05-3.72H.96v2.33A9 9 0 0 0 9 18z"
    />
    <path fill="#FBBC05" d="M3.95 10.7A5.4 5.4 0 0 1 3.67 9c0-.59.1-1.17.28-1.7V4.97H.96A9 9 0 0 0 0 9c0 1.45.35 2.83.96 4.03l2.99-2.33z" />
    <path
      fill="#EA4335"
      d="M9 3.58c1.32 0 2.5.45 3.44 1.35l2.58-2.58C13.46.89 11.43 0 9 0A9 9 0 0 0 .96 4.97l2.99 2.33C4.66 5.17 6.65 3.58 9 3.58z"
    />
  </svg>
);

const CloseIcon = () => (
  <svg width="18" height="18" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
    <path d="M4.3 4.3a1 1 0 011.4 0L10 8.6l4.3-4.3a1 1 0 111.4 1.4L11.4 10l4.3 4.3a1 1 0 01-1.4 1.4L10 11.4l-4.3 4.3a1 1 0 01-1.4-1.4L8.6 10 4.3 5.7a1 1 0 010-1.4z" />
  </svg>
);

export function SignInModalProvider({ children }: { children: ReactNode }) {
  const { signInWithGoogle } = useAuth();
  const [options, setOptions] = useState<SignInOptions | null>(null);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [failed, setFailed] = useState(false);
  const isOpen = options !== null;

  const close = useCallback(() => setOptions(null), []);
  // Called straight from onClick sometimes, so anything but an options object counts as none.
  const open = useCallback((given?: SignInOptions) => {
    setFailed(false);
    setOptions(given && typeof given === 'object' && !('nativeEvent' in given) ? given : {});
  }, []);

  // Navigates away to Google on success, so the button stays in its
  // "Signing in…" state until the page unloads.
  const handleSignIn = async () => {
    setIsSigningIn(true);
    setFailed(false);
    try {
      await signInWithGoogle(options?.next);
    } catch {
      setIsSigningIn(false);
      setFailed(true);
    }
  };

  const handleDemoSignIn = async () => {
    setIsSigningIn(true);
    try {
      await signInAsDemoStudent();
    } catch {
      setIsSigningIn(false);
    }
  };

  return (
    <SignInModalContext.Provider value={{ isOpen, open, close }}>
      {children}
      {isOpen && (
        <Modal onClose={close} zIndex={LAYER.signIn} backdropClassName={styles.backdrop} className={styles.panel}>
          <button type="button" onClick={close} aria-label="Close" className={styles.close}>
            <CloseIcon />
          </button>
          <Logo className={styles.logo} />
          <h2 className={styles.title}>{`Sign in to ${options?.reason ?? 'continue'}`}</h2>
          <p className={styles.subtitle}>Use your Google account. No password to remember, and a new account is made for you if you don’t have one.</p>

          {/* The one thing to do here, so it takes focus rather than the close button. */}
          <button type="button" onClick={handleSignIn} disabled={isSigningIn} className={styles.google} autoFocus>
            <GoogleLogo />
            {isSigningIn ? 'Signing in…' : 'Continue with Google'}
          </button>
          {failed && (
            <p role="alert" className={styles.error}>
              Couldn’t reach Google just now. Please try again, or{' '}
              <a href={whatsappLink('Hi, I’m having trouble signing in to catolearning.')} target="_blank" rel="noopener noreferrer">
                message us on WhatsApp
              </a>
              .
            </p>
          )}

          {/* Continuing after this notice is the user's agreement. New tabs, so the modal stays put. */}
          <p className={styles.consent}>
            By continuing, you agree to our{' '}
            <a href="/terms" target="_blank" rel="noopener">
              Terms of Service
            </a>{' '}
            and acknowledge our{' '}
            <a href="/privacy" target="_blank" rel="noopener">
              Privacy Policy
            </a>
            .
          </p>

          {/* Inlined at build time, so production bundles drop this button. */}
          {process.env.NODE_ENV === 'development' && (
            <button type="button" onClick={handleDemoSignIn} disabled={isSigningIn} className={styles.demo}>
              Dev: sign in as demo student
            </button>
          )}
        </Modal>
      )}
    </SignInModalContext.Provider>
  );
}

export function useSignInModal() {
  const ctx = useContext(SignInModalContext);
  if (!ctx) throw new Error('useSignInModal must be used within a SignInModalProvider');
  return ctx;
}
