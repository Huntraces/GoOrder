import React, { useState, useEffect } from 'react';
import { Shield, Lock, Eye, EyeOff, X, AlertTriangle, CheckCircle, KeyRound, Loader } from 'lucide-react';
import { chefPost } from '../../lib/chefApi';

/**
 * ChefStepUpModal
 * Reusable security challenge overlay for critical operations.
 *
 * Props:
 *   isOpen            - bool, whether the modal is visible
 *   onClose           - fn, called on cancel / close
 *   onSuccess         - fn(stepUpToken), called with the issued step-up token
 *   actionLabel       - string, human description of the action being protected
 *   confirmWord       - string | null, if provided the user must type this exact word first
 *   danger            - bool, show destructive styling
 */
export default function ChefStepUpModal({
  isOpen,
  onClose,
  onSuccess,
  actionLabel = 'Critical Action',
  confirmWord = null,
  danger = false,
}) {
  const [step, setStep] = useState('confirm'); // 'confirm' → 'auth'
  const [typedWord, setTypedWord] = useState('');
  const [password, setPassword] = useState('');
  const [totpCode, setTotpCode] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen) {
      setStep(confirmWord ? 'confirm' : 'auth');
      setTypedWord('');
      setPassword('');
      setTotpCode('');
      setError('');
    }
  }, [isOpen, confirmWord]);

  if (!isOpen) return null;

  const wordMatches = !confirmWord || typedWord.trim().toUpperCase() === confirmWord.toUpperCase();

  async function handleChallenge(e) {
    e.preventDefault();
    setError('');

    if (!password || !totpCode) {
      setError('Password and MFA code are both required');
      return;
    }
    if (totpCode.length !== 6 || !/^\d{6}$/.test(totpCode)) {
      setError('Enter the 6-digit code from your authenticator app');
      return;
    }

    setIsLoading(true);
    try {
      const data = await chefPost('/auth/challenge', { password, totpCode });
      onSuccess(data.stepUpToken);
      onClose();
    } catch (err) {
      setError(err.message || 'Authentication failed. Check your password and MFA code.');
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/80 backdrop-blur-md"
        onClick={onClose}
      />

      {/* Modal */}
      <div className={`relative w-full max-w-md rounded-2xl border shadow-2xl overflow-hidden ${
        danger
          ? 'bg-[#0f0a0a] border-red-900/60 shadow-red-950/40'
          : 'bg-[#080d18] border-cyan-900/50 shadow-cyan-950/30'
      }`}>

        {/* Header */}
        <div className={`px-6 py-5 border-b flex items-start justify-between gap-4 ${
          danger ? 'border-red-900/50 bg-red-950/20' : 'border-cyan-900/40 bg-cyan-950/10'
        }`}>
          <div className="flex items-center gap-3">
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${
              danger ? 'bg-red-950 border border-red-800' : 'bg-cyan-950 border border-cyan-800'
            }`}>
              <Shield className={`w-5 h-5 ${danger ? 'text-red-400' : 'text-cyan-400'}`} />
            </div>
            <div>
              <p className={`text-xs font-mono font-bold tracking-widest ${danger ? 'text-red-400' : 'text-cyan-400'}`}>
                STEP-UP AUTHENTICATION REQUIRED
              </p>
              <h3 className="text-white font-semibold text-sm mt-0.5">{actionLabel}</h3>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-slate-500 hover:text-slate-200 hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Step: Typed Confirmation */}
        {step === 'confirm' && confirmWord && (
          <div className="p-6">
            <div className="flex items-start gap-3 mb-5 p-4 rounded-xl bg-red-950/20 border border-red-900/40">
              <AlertTriangle className="w-5 h-5 text-red-400 mt-0.5 flex-shrink-0" />
              <div>
                <p className="text-red-300 text-sm font-semibold">Destructive Action</p>
                <p className="text-slate-400 text-xs mt-1">
                  This action is <strong className="text-red-300">permanent and irreversible</strong>.
                  To proceed, type the word below exactly as shown:
                </p>
              </div>
            </div>

            <div className="flex items-center justify-center mb-4">
              <code className="px-4 py-2 rounded-lg bg-red-950/40 border border-red-700/40 text-red-300 font-mono text-lg font-bold tracking-widest">
                {confirmWord}
              </code>
            </div>

            <input
              type="text"
              value={typedWord}
              onChange={e => setTypedWord(e.target.value)}
              placeholder={`Type ${confirmWord} to continue`}
              autoFocus
              className="w-full px-4 py-3 rounded-xl bg-black/50 border border-slate-700 text-white font-mono text-sm placeholder:text-slate-600 focus:outline-none focus:border-red-500 mb-4"
            />

            <button
              onClick={() => { if (wordMatches) setStep('auth'); }}
              disabled={!wordMatches}
              className={`w-full py-3 rounded-xl font-mono text-sm font-bold transition-all cursor-pointer ${
                wordMatches
                  ? 'bg-red-600 hover:bg-red-500 text-white'
                  : 'bg-slate-800 text-slate-600 cursor-not-allowed'
              }`}
            >
              Continue to Authentication →
            </button>
          </div>
        )}

        {/* Step: Password + TOTP */}
        {step === 'auth' && (
          <form onSubmit={handleChallenge} className="p-6 space-y-4">
            <p className="text-slate-400 text-xs mb-2">
              Re-authenticate to authorize this critical operation. This token expires in <strong className="text-cyan-400">3 minutes</strong>.
            </p>

            {error && (
              <div className="flex items-start gap-2 p-3 rounded-xl bg-red-950/30 border border-red-800/40 text-red-300 text-xs">
                <AlertTriangle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            {/* Password */}
            <div>
              <label className="block text-xs font-mono text-slate-400 mb-1.5">Owner Password</label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  placeholder="Enter your owner password"
                  autoFocus
                  required
                  className="w-full px-4 py-3 pr-11 rounded-xl bg-black/60 border border-slate-700 text-white font-mono text-sm placeholder:text-slate-600 focus:outline-none focus:border-cyan-500"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(v => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300 cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* TOTP */}
            <div>
              <label className="block text-xs font-mono text-slate-400 mb-1.5">Google Authenticator Code</label>
              <input
                type="text"
                inputMode="numeric"
                pattern="\d{6}"
                maxLength={6}
                value={totpCode}
                onChange={e => setTotpCode(e.target.value.replace(/\D/g, ''))}
                placeholder="000000"
                required
                className="w-full px-4 py-3 rounded-xl bg-black/60 border border-slate-700 text-white font-mono text-2xl text-center tracking-[0.5em] placeholder:text-slate-700 focus:outline-none focus:border-cyan-500"
              />
              <p className="text-slate-500 text-xs mt-1 text-center font-mono">6-digit code from your authenticator app</p>
            </div>

            {/* Submit */}
            <button
              type="submit"
              disabled={isLoading}
              className={`w-full py-3.5 rounded-xl font-mono text-sm font-bold flex items-center justify-center gap-2 transition-all cursor-pointer ${
                danger
                  ? 'bg-red-600 hover:bg-red-500 text-white'
                  : 'bg-cyan-600 hover:bg-cyan-500 text-white'
              } disabled:opacity-60 disabled:cursor-not-allowed`}
            >
              {isLoading ? (
                <><Loader className="w-4 h-4 animate-spin" /> Verifying...</>
              ) : (
                <><KeyRound className="w-4 h-4" /> Authorize Action</>
              )}
            </button>

            <p className="text-slate-600 text-[10px] text-center font-mono">
              This challenge is recorded in the immutable audit log.
            </p>
          </form>
        )}
      </div>
    </div>
  );
}
