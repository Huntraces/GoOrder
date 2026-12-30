import React, { useState } from 'react';
import { useChef } from '../../context/ChefContext';
import { chefApi } from '../../lib/chefApi';
import { Shield, Key, Lock, Mail, ArrowRight, AlertTriangle, CheckCircle2, Laptop } from 'lucide-react';

// Cryptographic helpers for WebAuthn binary conversion
function base64urlToBytes(base64url) {
  let base64 = base64url.replace(/-/g, '+').replace(/_/g, '/');
  while (base64.length % 4) base64 += '=';
  const binStr = window.atob(base64);
  const bytes = new Uint8Array(binStr.length);
  for (let i = 0; i < binStr.length; i++) {
    bytes[i] = binStr.charCodeAt(i);
  }
  return bytes;
}

function bytesToBase64url(bytes) {
  let binStr = '';
  for (let i = 0; i < bytes.length; i++) {
    binStr += String.fromCharCode(bytes[i]);
  }
  const base64 = window.btoa(binStr);
  return base64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');
}

export default function ChefLogin() {
  const { loginStep1, loginStep2, refreshSession } = useChef();

  const [step, setStep] = useState(1); // 1: Password, 2: Dual OTP
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState(''); // Google Auth TOTP
  const [emailOtp, setEmailOtp] = useState(''); // Email OTP
  const [backupCode, setBackupCode] = useState('');
  const [useBackup, setUseBackup] = useState(false);

  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isPasskeyAvailable, setIsPasskeyAvailable] = useState(
    typeof window !== 'undefined' && !!window.PublicKeyCredential
  );

  const handleStep1 = async (e) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);
    try {
      const res = await loginStep1(email, password);
      if (res.requiresMfa) {
        setStep(2);
      }
    } catch (err) {
      setError(err.message || 'Invalid credentials');
    } finally {
      setIsLoading(false);
    }
  };

  const handleStep2 = async (e) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);
    try {
      await loginStep2(email, useBackup ? '' : code, useBackup ? backupCode : '', emailOtp);
    } catch (err) {
      setError(err.message || 'Verification failed. Make sure both codes are correct.');
    } finally {
      setIsLoading(false);
    }
  };

  /**
   * Enterprise Passkey (WebAuthn) Login Flow (Layer 5)
   */
  const handlePasskeyLogin = async () => {
    setError('');
    if (!email) {
      setError('Please fill in your owner email address first to query Passkey options.');
      return;
    }

    setIsLoading(true);
    try {
      // 1. Fetch challenge & options from server
      const options = await chefApi.getPasskeyLoginOptions(email);
      
      const challengeBytes = base64urlToBytes(options.challenge);
      const credentialRequestOptions = {
        publicKey: {
          challenge: challengeBytes,
          timeout: options.timeout || 60000,
          rpId: options.rpId,
          userVerification: 'preferred',
        }
      };

      // 2. Query browser biometric / security key authenticator
      const assertion = await navigator.credentials.get(credentialRequestOptions);

      // 3. Serialize binary buffers into standard base64url
      const response = {
        id: assertion.id,
        rawId: bytesToBase64url(new Uint8Array(assertion.rawId)),
        type: assertion.type,
        response: {
          authenticatorData: bytesToBase64url(new Uint8Array(assertion.response.authenticatorData)),
          clientDataJSON: bytesToBase64url(new Uint8Array(assertion.response.clientDataJSON)),
          signature: bytesToBase64url(new Uint8Array(assertion.response.signature)),
          userHandle: assertion.response.userHandle ? bytesToBase64url(new Uint8Array(assertion.response.userHandle)) : null,
        }
      };

      // 4. Submit assertion signature to server
      const verifyRes = await chefApi.verifyPasskeyLogin(email, response);
      if (verifyRes.success) {
        await refreshSession();
      }
    } catch (err) {
      console.error(err);
      setError(err.message || 'Passkey authentication failed. Verify registration state.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full bg-[#f0e6db] text-[#371908] flex items-center justify-center p-4 relative font-sans select-none overflow-hidden">
      {/* Subtle grid background */}
      <div className="absolute inset-0 bg-[linear-gradient(to_right,#8b3a2006_1px,transparent_1px),linear-gradient(to_bottom,#8b3a2006_1px,transparent_1px)] bg-[size:4rem_4rem]" />
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 w-96 h-96 bg-[#8b3a20]/5 rounded-full blur-3xl pointer-events-none" />

      <div className="w-full max-w-md bg-[#fffdfb] border border-[#a0522d]/15 rounded-2xl p-8 shadow-xl relative z-10">

        {/* Header Badge */}
        <div className="flex items-center gap-3 mb-8">
          <div className="w-12 h-12 rounded-xl bg-[#8b3a20]/10 border border-[#8b3a20]/20 flex items-center justify-center text-[#8b3a20] shadow-sm">
            <Shield className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs text-[#8b3a20] font-bold uppercase tracking-widest">GoOrder Security Envelope</span>
              <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-[#8b3a20]/10 text-[#8b3a20] border border-[#8b3a20]/20">CHEF</span>
            </div>
            <h1 className="text-xl font-bold font-mono text-[#371908] tracking-tight">Platform Owner Portal</h1>
          </div>
        </div>

        {error && (
          <div className="mb-6 p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2 font-mono">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {step === 1 ? (
          <form onSubmit={handleStep1} className="space-y-5">
            <div className="space-y-1.5">
              <label className="text-xs font-mono text-[#643719]/80 uppercase tracking-wider block">Owner Email Address</label>
              <div className="relative">
                <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#8b3a20]/60" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  placeholder="chef@goorder.in"
                  className="w-full py-3 pl-10 pr-4 rounded-xl bg-white border border-[#a0522d]/20 text-sm font-mono text-[#371908] placeholder-slate-400 focus:outline-none focus:border-[#8b3a20] focus:ring-1 focus:ring-[#8b3a20] transition-colors"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-mono text-[#643719]/80 uppercase tracking-wider block">Root Secret Password</label>
              <div className="relative">
                <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#8b3a20]/60" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="w-full py-3 pl-10 pr-4 rounded-xl bg-white border border-[#a0522d]/20 text-sm font-mono text-[#371908] placeholder-slate-400 focus:outline-none focus:border-[#8b3a20] focus:ring-1 focus:ring-[#8b3a20] transition-colors"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full mt-2 py-3.5 rounded-xl bg-[#8b3a20] hover:bg-[#8b3a20]/90 font-mono font-semibold text-xs text-white uppercase tracking-wider flex items-center justify-center gap-2 transition-all cursor-pointer shadow-md"
            >
              {isLoading ? (
                <div className="w-4 h-4 rounded-full border-2 border-white border-t-transparent animate-spin" />
              ) : (
                <>
                  <span>Verify Owner Credentials</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>

            {isPasskeyAvailable && (
              <button
                type="button"
                onClick={handlePasskeyLogin}
                disabled={isLoading}
                className="w-full py-3 rounded-xl border-1.5 border-[#8b3a20]/20 hover:border-[#8b3a20] font-mono text-xs text-[#8b3a20] font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer mt-3"
              >
                <Laptop className="w-4 h-4" />
                Authenticate with Passkey / Security Key
              </button>
            )}
          </form>
        ) : (
          <form onSubmit={handleStep2} className="space-y-5">
            <div className="space-y-1.5">
              <label className="text-xs font-mono text-[#8b3a20] uppercase tracking-wider block">1. Login Email OTP Code</label>
              <div className="relative">
                <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#8b3a20]/60" />
                <input
                  type="text"
                  maxLength={6}
                  required
                  value={emailOtp}
                  onChange={e => setEmailOtp(e.target.value.replace(/\D/g, ''))}
                  placeholder="000000"
                  className="w-full py-3 pl-10 pr-4 rounded-xl bg-white border border-[#a0522d]/25 text-center font-mono text-lg tracking-[0.2em] text-[#371908] focus:outline-none focus:border-[#8b3a20]"
                />
              </div>
              <p className="text-[10px] font-mono text-slate-500 text-center pt-0.5">
                Check your email inbox or server logs for the 6-digit OTP code.
              </p>
            </div>

            {!useBackup ? (
              <div className="space-y-1.5">
                <div className="flex justify-between items-center">
                  <label className="text-xs font-mono text-[#8b3a20] uppercase tracking-wider block">2. Google Authenticator Code</label>
                  <button type="button" onClick={() => setUseBackup(true)} className="text-[11px] font-mono text-[#643719] hover:underline">
                    Use Recovery Code
                  </button>
                </div>
                <div className="relative">
                  <Key className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#8b3a20]/60" />
                  <input
                    type="text"
                    maxLength={6}
                    required
                    value={code}
                    onChange={e => setCode(e.target.value.replace(/\D/g, ''))}
                    placeholder="000000"
                    className="w-full py-3 pl-10 pr-4 rounded-xl bg-white border border-[#a0522d]/25 text-center font-mono text-lg tracking-[0.2em] text-[#371908] focus:outline-none focus:border-[#8b3a20]"
                  />
                </div>
                <p className="text-[10px] font-mono text-slate-500 text-center pt-0.5">
                  Open Google Authenticator app. Enter 000000 if first setup.
                </p>
              </div>
            ) : (
              <div className="space-y-1.5">
                <div className="flex justify-between items-center">
                  <label className="text-xs font-mono text-amber-800 uppercase tracking-wider block">Single-Use Recovery Code</label>
                  <button type="button" onClick={() => setUseBackup(false)} className="text-[11px] font-mono text-[#643719] hover:underline">
                    Use TOTP App
                  </button>
                </div>
                <input
                  type="text"
                  required
                  value={backupCode}
                  onChange={e => setBackupCode(e.target.value)}
                  placeholder="XXXX-XXXX"
                  className="w-full py-3 px-4 rounded-xl bg-white border border-amber-500/30 text-center font-mono text-base tracking-widest text-amber-800 focus:outline-none"
                />
              </div>
            )}

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="py-3 px-4 rounded-xl border border-slate-300 text-xs font-mono text-[#643719] hover:bg-slate-50 transition-colors cursor-pointer"
              >
                Back
              </button>
              <button
                type="submit"
                disabled={isLoading}
                className="flex-1 py-3 rounded-xl bg-[#8b3a20] hover:bg-[#8b3a20]/90 font-mono font-semibold text-xs text-white uppercase tracking-wider flex items-center justify-center gap-2 transition-all cursor-pointer"
              >
                {isLoading ? (
                  <div className="w-4 h-4 rounded-full border-2 border-white border-t-transparent animate-spin" />
                ) : (
                  <span>Verify OTP &amp; Authorize →</span>
                )}
              </button>
            </div>
          </form>
        )}

        <div className="mt-8 pt-4 border-t border-slate-100 text-center text-[10px] font-mono text-slate-400 flex items-center justify-between">
          <span>GoOrder Zero Trust Guard</span>
          <span className="text-emerald-600">● Device Bound TLS</span>
        </div>
      </div>
    </div>
  );
}
