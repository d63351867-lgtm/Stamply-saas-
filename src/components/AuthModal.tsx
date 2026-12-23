import { useState } from 'react';
import { Check, Cloud, Mail, ShieldCheck, X } from 'lucide-react';
import {
  isSupabaseConfigured,
  sendMagicLink,
  signInWithEmail,
  signUpWithEmail,
} from '../lib/supabaseApi';

interface AuthModalProps {
  open: boolean;
  contextLabel?: string;
  accentColor: string;
  onClose: () => void;
  onAuthenticated: () => void;
}

type AuthMode = 'signin' | 'signup' | 'magic';

export function AuthModal({
  open,
  contextLabel = 'Merchant Cloud Sync',
  accentColor,
  onClose,
  onAuthenticated,
}: AuthModalProps) {
  const [mode, setMode] = useState<AuthMode>('signin');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');

    if (!email.trim() || !email.includes('@')) {
      setError('Please enter a valid email address.');
      return;
    }

    if (mode !== 'magic' && password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    setLoading(true);
    try {
      if (mode === 'magic') {
        const res = await sendMagicLink(email);
        if (!res.ok) {
          setError(res.error || 'Could not send magic link.');
          return;
        }
        setSuccessMsg('Magic sign-in link sent. Check your inbox to continue.');
        return;
      }

      if (mode === 'signup') {
        const res = await signUpWithEmail(email, password, fullName);
        if (!res.ok) {
          setError(res.error || 'Unable to create account.');
          return;
        }
        setSuccessMsg('Account created! If email confirmation is enabled, check your inbox.');
        onAuthenticated();
        return;
      }

      const res = await signInWithEmail(email, password);
      if (!res.ok) {
        setError(res.error || 'Invalid email or password.');
        return;
      }
      onAuthenticated();
      onClose();
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white border border-[#E5E7EB] rounded-2xl shadow-xl max-w-md w-full overflow-hidden animate-slide-up">
        <div className="px-6 py-4 border-b border-[#E5E7EB] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div
              className="w-8 h-8 rounded-xl flex items-center justify-center text-white shrink-0"
              style={{ backgroundColor: accentColor }}
            >
              <Cloud className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-display font-bold text-base text-[#111827]">{contextLabel}</h3>
              <p className="text-[11px] text-[#6B7280]">Powered by Supabase Auth &amp; PostgreSQL</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-[#6B7280] hover:text-[#111827] rounded-lg hover:bg-[#F3F4F6] cursor-pointer"
            aria-label="Close authentication modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {!isSupabaseConfigured ? (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-[#FAF9F6] border border-[#E5E7EB] space-y-2">
                <div className="text-sm font-bold text-[#111827]">
                  Supabase environment keys not set yet
                </div>
                <p className="text-xs text-[#4B5563] leading-relaxed">
                  Stamply is running smoothly in local demo mode with all presets saved in your browser. To enable real accounts and cloud storage:
                </p>
                <ol className="list-decimal list-inside text-xs text-[#374151] space-y-1 pt-1">
                  <li>Run <code className="font-mono text-[11px] bg-white px-1 py-0.5 rounded border border-[#E5E7EB]">supabase/schema.sql</code> in your Supabase SQL Editor.</li>
                  <li>Add <code className="font-mono text-[11px] bg-white px-1 py-0.5 rounded border border-[#E5E7EB]">VITE_SUPABASE_URL</code> and <code className="font-mono text-[11px] bg-white px-1 py-0.5 rounded border border-[#E5E7EB]">VITE_SUPABASE_ANON_KEY</code> to your environment secrets.</li>
                  <li>Reload the app to sign in and sync your stores to the cloud.</li>
                </ol>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="w-full py-2.5 rounded-xl bg-[#111827] text-white text-sm font-semibold cursor-pointer"
              >
                Continue in Local Demo Mode
              </button>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-3 gap-1 p-1 bg-[#F3F4F6] rounded-xl">
                {(
                  [
                    { id: 'signin' as const, label: 'Sign In' },
                    { id: 'signup' as const, label: 'Sign Up' },
                    { id: 'magic' as const, label: 'Magic Link' },
                  ]
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      setMode(tab.id);
                      setError('');
                      setSuccessMsg('');
                    }}
                    className={`py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                      mode === tab.id ? 'bg-white text-[#111827] shadow-2xs' : 'text-[#4B5563]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <form onSubmit={handleSubmit} className="space-y-3.5">
                {mode === 'signup' && (
                  <div>
                    <label className="block text-xs font-semibold text-[#374151] mb-1">
                      Full name
                    </label>
                    <input
                      type="text"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Oliver Grant"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#E5E7EB] text-sm focus:outline-none focus:border-[#059669]"
                    />
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-[#374151] mb-1">
                    Email address
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@yourshop.com"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#E5E7EB] text-sm focus:outline-none focus:border-[#059669]"
                  />
                </div>

                {mode !== 'magic' && (
                  <div>
                    <label className="block text-xs font-semibold text-[#374151] mb-1">
                      Password
                    </label>
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="At least 6 characters"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#E5E7EB] text-sm focus:outline-none focus:border-[#059669]"
                    />
                  </div>
                )}

                {error && <p className="text-xs font-medium text-[#DC2626]">{error}</p>}
                {successMsg && (
                  <p className="text-xs font-medium text-[#059669] flex items-center gap-1.5">
                    <Check className="w-3.5 h-3.5 shrink-0" />
                    <span>{successMsg}</span>
                  </p>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3 rounded-xl text-sm font-semibold text-white inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 hover:opacity-95"
                  style={{ backgroundColor: accentColor }}
                >
                  {mode === 'magic' ? (
                    <Mail className="w-4 h-4" />
                  ) : (
                    <ShieldCheck className="w-4 h-4" />
                  )}
                  {loading
                    ? 'Please wait...'
                    : mode === 'signin'
                    ? 'Sign In to Stamply Cloud'
                    : mode === 'signup'
                    ? 'Create Cloud Account'
                    : 'Send Magic Sign-In Link'}
                </button>
              </form>

              <p className="text-[11px] text-[#6B7280] text-center">
                Switching industry demo presets continues to work safely in localStorage without overwriting your cloud store.
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
