'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { Lock, Mail, ArrowRight, ArrowLeft, CheckCircle2, AlertCircle } from 'lucide-react';
import { createClient } from '@/utils/supabase/client';
import { useOutbound } from '@/components/OutboundProvider';

export default function LoginForm() {
  const router = useRouter();
  const { refreshAll } = useOutbound();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setMessage(null);

    try {
      const supabase = createClient();
      if (mode === 'signin') {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        await refreshAll();
        router.push('/');
      } else {
        const { error } = await supabase.auth.signUp({ email, password });
        if (error) throw error;
        setMessage({
          type: 'success',
          text: 'Account created. Check your email if confirmation is enabled, or sign in now.',
        });
        setMode('signin');
      }
    } catch (err: any) {
      setMessage({ type: 'error', text: err.message || 'Authentication failed.' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-full max-w-sm bg-white rounded-xl border border-[#e2e8f0] p-6 shadow-xs space-y-4">
      <div className="flex flex-col items-center text-center space-y-2 pb-1">
        <Image
          src="/images/egostix-gtm-logo.png"
          alt="Egostix GTM"
          width={120}
          height={44}
          className="h-10 w-auto object-contain"
          priority
        />
        <div className="inline-flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-wider text-[#2563eb] bg-blue-50 px-2 py-0.5 rounded border border-blue-200 font-semibold">
          <Lock className="w-3 h-3" />
          <span>Shared Team Sync</span>
        </div>
        <h2 className="text-base font-bold text-[#0f172a]">
          {mode === 'signin' ? 'Sign In to Supabase Sync' : 'Create Team Account'}
        </h2>
        <p className="text-xs text-[#64748b]">
          Sign in with your shared Egostix Supabase account so co-founders see live synced leads, templates, and follow-ups.
        </p>
      </div>

      {message && (
        <div
          className={`p-2.5 rounded-lg text-xs flex items-center gap-2 ${
            message.type === 'success'
              ? 'bg-emerald-50 border border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border border-rose-200 text-rose-800'
          }`}
        >
          {message.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span>{message.text}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-3 text-xs">
        <div className="space-y-1">
          <label htmlFor="team-email" className="font-semibold text-[#334155] block">
            Team Email
          </label>
          <div className="relative">
            <Mail className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-[#94a3b8]" />
            <input
              id="team-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="founders@egostix.com"
              className="w-full pl-8 pr-3 py-2 rounded-lg border border-[#cbd5e1] focus:border-[#2563eb] focus:outline-none"
            />
          </div>
        </div>

        <div className="space-y-1">
          <label htmlFor="team-password" className="font-semibold text-[#334155] block">
            Password
          </label>
          <input
            id="team-password"
            type="password"
            required
            minLength={6}
            autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
            className="w-full px-3 py-2 rounded-lg border border-[#cbd5e1] focus:border-[#2563eb] focus:outline-none"
          />
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full py-2 px-4 rounded-lg bg-[#0f172a] hover:bg-[#1e293b] text-white font-semibold flex items-center justify-center gap-1.5 transition-colors"
        >
          <span>{loading ? 'Authenticating...' : mode === 'signin' ? 'Sign In' : 'Create Account'}</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </form>

      <div className="pt-2 border-t border-[#e2e8f0] flex flex-col items-center gap-2 text-[11px] text-[#64748b]">
        {mode === 'signin' ? (
          <button type="button" onClick={() => setMode('signup')} className="text-[#2563eb] hover:underline font-medium">
            Need to register the shared account? Sign up
          </button>
        ) : (
          <button type="button" onClick={() => setMode('signin')} className="text-[#2563eb] hover:underline font-medium">
            Already have the shared account? Sign in
          </button>
        )}
        <Link
          href="/"
          className="inline-flex items-center gap-1 text-[#64748b] hover:text-[#0f172a] font-medium"
        >
          <ArrowLeft className="w-3 h-3" />
          <span>Back to Direct Mailbox</span>
        </Link>
      </div>
    </div>
  );
}
