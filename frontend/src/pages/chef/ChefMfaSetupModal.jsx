import React, { useState } from 'react';
import { chefApi } from '../../lib/chefApi';
import { Shield, Key, QrCode, Copy, CheckCircle, AlertTriangle, X } from 'lucide-react';

export default function ChefMfaSetupModal({ isOpen, onClose, onSuccess }) {
  const [step, setStep] = useState('init'); // 'init', 'scanning', 'complete'
  const [setupData, setSetupData] = useState(null);
  const [token, setToken] = useState('');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [backupCodes, setBackupCodes] = useState([]);
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const handleStartSetup = async () => {
    setIsLoading(true);
    setError('');
    try {
      const data = await chefApi.setupMfa();
      if (data.success) {
        setSetupData(data);
        setStep('scanning');
      }
    } catch (err) {
      setError(err.message || 'Failed to initialize MFA setup');
    } finally {
      setIsLoading(false);
    }
  };

  const handleConfirm = async (e) => {
    e.preventDefault();
    if (!token || token.length !== 6) {
      setError('Please enter a 6-digit code');
      return;
    }
    setIsLoading(true);
    setError('');
    try {
      const data = await chefApi.confirmMfa(setupData.secret, token);
      if (data.success) {
        setBackupCodes(data.backupCodes || []);
        setStep('complete');
        if (onSuccess) onSuccess();
      }
    } catch (err) {
      setError(err.message || 'Verification failed');
    } finally {
      setIsLoading(false);
    }
  };

  const copyCodes = () => {
    navigator.clipboard.writeText(backupCodes.join('\n'));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md">
      <div className="w-full max-w-lg bg-dark-surface border border-dark-border rounded-2xl p-6 shadow-brand-glow relative">
        <button onClick={onClose} className="absolute top-4 right-4 text-slate-400 hover:text-white cursor-pointer">
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-3 mb-6 border-b border-dark-border pb-4">
          <div className="p-2.5 rounded-xl bg-brand-950/20 border border-brand-500/30 text-brand-500">
            <Shield className="w-6 h-6" />
          </div>
          <div>
            <h3 className="text-lg font-bold font-mono tracking-tight text-white">Platform Owner Two-Factor Auth</h3>
            <p className="text-xs text-slate-400">Secure Chef Control Center with TOTP Authenticator</p>
          </div>
        </div>

        {error && (
          <div className="mb-4 p-3 rounded-lg bg-red-950/50 border border-red-500/30 text-red-400 text-xs flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {step === 'init' && (
          <div className="space-y-4 text-center py-4">
            <p className="text-sm text-slate-350 leading-relaxed font-mono">
              MFA is mandatory for root access. Connect Google Authenticator, Microsoft Authenticator, or Authy app.
            </p>
            <button
              onClick={handleStartSetup}
              disabled={isLoading}
              className="w-full py-3 rounded-xl bg-brand-500 hover:bg-brand-600 font-mono font-semibold text-sm text-white transition-all cursor-pointer shadow-lg shadow-brand-950/10"
            >
              {isLoading ? 'Initializing...' : 'Generate Authenticator Key →'}
            </button>
          </div>
        )}

        {step === 'scanning' && setupData && (
          <form onSubmit={handleConfirm} className="space-y-5">
            <div className="space-y-2">
              <label className="text-xs font-mono text-brand-500 uppercase tracking-wider block">1. Secret Key (Manual Entry)</label>
              <div className="p-3 bg-black/40 rounded-xl border border-dark-border font-mono text-sm tracking-widest text-center text-brand-450 select-all">
                {setupData.secret}
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-mono text-brand-500 uppercase tracking-wider block">2. Enter 6-digit Code from Authenticator</label>
              <input
                type="text"
                maxLength={6}
                value={token}
                onChange={e => setToken(e.target.value.replace(/\D/g, ''))}
                placeholder="000000"
                className="w-full py-3 px-4 rounded-xl bg-black/40 border border-slate-700 text-center font-mono text-xl tracking-[0.4em] text-white focus:outline-none focus:border-brand-500"
              />
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full py-3 rounded-xl bg-brand-500 hover:bg-brand-600 font-mono font-semibold text-sm text-white transition-all cursor-pointer"
            >
              {isLoading ? 'Verifying...' : 'Confirm & Activate MFA'}
            </button>
          </form>
        )}

        {step === 'complete' && (
          <div className="space-y-4">
            <div className="flex items-center gap-2 text-emerald-455 text-sm font-semibold">
              <CheckCircle className="w-5 h-5" />
              <span>Two-Factor Authentication is active!</span>
            </div>

            <p className="text-xs text-slate-400">
              Save these single-use recovery codes in a secure location. They allow emergency access if your device is lost.
            </p>

            <div className="p-4 bg-black/60 rounded-xl border border-slate-800 font-mono text-xs text-amber-300 grid grid-cols-2 gap-2">
              {backupCodes.map((c, i) => (
                <div key={i} className="tracking-wider">{c}</div>
              ))}
            </div>

            <div className="flex gap-3">
              <button
                onClick={copyCodes}
                className="flex-1 py-2.5 rounded-xl border border-slate-700 text-xs font-mono font-semibold text-slate-350 hover:bg-slate-800 flex items-center justify-center gap-2 cursor-pointer"
              >
                <Copy className="w-4 h-4" />
                {copied ? 'Copied to Clipboard!' : 'Copy Recovery Codes'}
              </button>
              <button
                onClick={onClose}
                className="flex-1 py-2.5 rounded-xl bg-brand-500 hover:bg-brand-600 font-mono font-semibold text-xs text-white cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
