import React, { useEffect, useRef, useState } from 'react';
import { Lock, LogOut, ShieldCheck, X } from 'lucide-react';
import { StudioLogo } from './ResourceIcon';

export interface AuthUser {
  sub: string;
  email: string;
  name: string;
  picture?: string;
}

interface GoogleAuthModalProps {
  open: boolean;
  clientId: string;
  reason?: string;
  onClose: () => void;
  onAuthenticated: (user: AuthUser) => void;
}

export const GoogleAuthModal: React.FC<GoogleAuthModalProps> = ({
  open,
  clientId,
  reason = 'Sign in with Google to download generated Terraform files or ZIP packages.',
  onClose,
  onAuthenticated,
}) => {
  const btnRef = useRef<HTMLDivElement>(null);
  const onAuthRef = useRef(onAuthenticated);
  onAuthRef.current = onAuthenticated;
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open || !clientId || !btnRef.current) return;
    const initGsi = () => {
      const g = (window as unknown as {
        google?: {
          accounts?: {
            id?: {
              initialize: (opts: Record<string, unknown>) => void;
              renderButton: (el: HTMLElement, opts: Record<string, unknown>) => void;
            };
          };
        };
      }).google;
      if (!g?.accounts?.id || !btnRef.current) return false;

      g.accounts.id.initialize({
        client_id: clientId,
        ux_mode: 'popup',
        use_fedcm_for_prompt: false,
        callback: async (resp: { credential?: string }) => {
          setError('');
          try {
            if (!resp?.credential) {
              throw new Error('Google did not return a credential token.');
            }
            const res = await fetch('/api/auth/google', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ credential: resp.credential }),
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error || 'Authentication failed');
            onAuthRef.current(data.user);
          } catch (e) {
            setError(e instanceof Error ? e.message : 'Google Sign-In failed');
          }
        },
      });

      btnRef.current.innerHTML = '';
      g.accounts.id.renderButton(btnRef.current, {
        theme: 'outline',
        size: 'large',
        shape: 'pill',
        text: 'continue_with',
        width: 280,
      });
      return true;
    };

    if (!initGsi()) {
      const timer = setInterval(() => {
        if (initGsi()) clearInterval(timer);
      }, 250);
      return () => clearInterval(timer);
    }
  }, [open, clientId]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4 animate-fade-in">
      <div className="relative max-w-md w-full rounded-3xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-8 shadow-2xl flex flex-col items-center text-center gap-5">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close sign in dialog"
          className="absolute top-4 right-4 p-1.5 rounded-xl text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        <StudioLogo className="w-16 h-16 shadow-lg" />
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 dark:bg-amber-500/15 border border-amber-200 dark:border-amber-500/30 text-amber-700 dark:text-amber-300 text-xs font-bold uppercase tracking-wider mb-3">
            <Lock className="w-3.5 h-3.5" /> Sign In Required for Export
          </div>
          <h2 className="text-2xl font-black tracking-tight text-zinc-900 dark:text-white">
            Continue to Terra<span className="text-emerald-600 dark:text-emerald-400">Farmer</span>
          </h2>
          <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1.5">{reason}</p>
        </div>

        <div ref={btnRef} className="min-h-[44px] flex items-center justify-center" />

        {error && <p className="text-sm text-rose-500 font-medium">{error}</p>}

        <div className="pt-3 border-t border-zinc-100 dark:border-zinc-800 w-full flex items-center justify-center gap-2 text-xs text-zinc-400">
          <ShieldCheck className="w-4 h-4 text-emerald-500" />
          <span>Secured with Google OAuth 2.0 · Free for all builders</span>
        </div>
      </div>
    </div>
  );
};

export const UserSessionBadge: React.FC<{
  user: AuthUser;
  onLogout: () => void;
}> = ({ user, onLogout }) => (
  <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-xs">
    {user.picture ? (
      <img src={user.picture} alt={user.name} className="w-6 h-6 rounded-full" />
    ) : (
      <span className="w-6 h-6 rounded-full btn-accent flex items-center justify-center font-bold text-[11px]">
        {user.name?.[0]?.toUpperCase() || 'U'}
      </span>
    )}
    <span className="hidden xl:inline font-semibold text-zinc-800 dark:text-zinc-100 max-w-[140px] truncate">
      {user.email}
    </span>
    <button
      type="button"
      onClick={onLogout}
      title="Sign out"
      aria-label="Sign out"
      className="p-1 text-zinc-400 hover:text-rose-500 cursor-pointer"
    >
      <LogOut className="w-3.5 h-3.5" />
    </button>
  </div>
);
