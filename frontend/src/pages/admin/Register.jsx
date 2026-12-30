import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { UserPlus, Mail, Lock, Store, Eye, EyeOff, ArrowRight, Check } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { api } from '../../lib/api';
import { validators, validateForm } from '../../lib/validation';
import { motion, AnimatePresence } from 'framer-motion';
import goorderLogo from '../../assets/goorderY.png';

// Dynamically load all images in the folder
const imageModules = import.meta.glob('../../assets/landing-backgrounds/*.*', { eager: true, import: 'default' });
const BACKGROUNDS = Object.values(imageModules);

const OUTFIT = { fontFamily: "'Outfit', sans-serif" };
const SANS   = { fontFamily: "'DM Sans', sans-serif" };
const SERIF  = { fontFamily: "'Cormorant Garamond', serif" };

const FEATURES = [
  'Professional setup & dashboard',
  'Real-time orders & live notifications',
  'Custom QR codes for every table',
  'Full menu management & item photos',
];

export default function Register() {
  const navigate = useNavigate();
  const { registerOwner } = useApp();

  const [bgIndex] = useState(() => 
    BACKGROUNDS.length > 0 ? Math.floor(Math.random() * BACKGROUNDS.length) : 0
  );
  const currentBg = BACKGROUNDS[bgIndex];

  const [restaurantName, setRestaurantName] = useState('');
  const [email, setEmail]                   = useState('');
  const [password, setPassword]             = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword]     = useState(false);
  const [showConfirm, setShowConfirm]       = useState(false);
  const [error, setError]                   = useState('');
  const [isSubmitting, setIsSubmitting]     = useState(false);
  const [focusedField, setFocusedField]     = useState(null);

  const [otp, setOtp]                       = useState('');
  const [showOtpInput, setShowOtpInput]     = useState(false);
  const [isSendingOtp, setIsSendingOtp]     = useState(false);
  const [otpMessage, setOtpMessage]         = useState('');

  const handleSendOtp = async () => {
    setError('');
    setOtpMessage('');
    const emailTrim = email.trim();
    const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
    if (!emailRegex.test(emailTrim)) {
      setError('Please enter a valid email address first.');
      return;
    }
    
    setIsSendingOtp(true);
    try {
      await api.sendOTP(emailTrim);
      setShowOtpInput(true);
      setOtpMessage('OTP sent successfully. Please check your email.');
    } catch (err) {
      setError(err.message || 'Failed to send OTP.');
    } finally {
      setIsSendingOtp(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setOtpMessage('');

    const rNameTrim = validators.sanitize(restaurantName);
    const emailTrim = validators.sanitize(email);
    const passwordTrim = validators.sanitize(password);
    const otpTrim = validators.sanitize(otp);

    const { errors } = validateForm({
      restaurantName: rNameTrim,
      email: emailTrim,
      password: passwordTrim,
      otp: otpTrim,
    }, {
      restaurantName: validators.restaurantName,
      email: validators.email,
      password: validators.password,
      otp: showOtpInput ? validators.otp : () => null,
    });

    if (Object.keys(errors).length > 0) {
      setError(Object.values(errors)[0]);
      return;
    }

    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    if (!showOtpInput) {
      setError('Please verify your email first.');
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await registerOwner(rNameTrim, emailTrim, passwordTrim, otpTrim);
      setIsSubmitting(false);
      if (result?.user) {
        navigate(`/admin/${result.user.restaurantSlug}`);
      } else {
        navigate('/admin/login');
      }
    } catch (err) {
      setIsSubmitting(false);
      setError(err.message || 'Something went wrong. Please try again.');
    }
  };

  const fStyle = (f) => ({
    ...SANS,
    background: focusedField === f ? 'rgba(255,94,0,0.06)' : 'rgba(255,255,255,0.04)',
    border: focusedField === f ? '1.5px solid rgba(255,94,0,0.55)' : '1.5px solid rgba(255,255,255,0.09)',
    boxShadow: focusedField === f ? '0 0 0 4px rgba(255,94,0,0.1)' : 'none',
    color: '#fff',
    transition: 'all 0.22s ease',
  });

  const confirmBorder = confirmPassword
    ? confirmPassword === password
      ? '1.5px solid rgba(34,197,94,0.5)'
      : '1.5px solid rgba(239,68,68,0.45)'
    : fStyle('confirm').border;

  // Live password strength score (0-4)
  const pwChecks = {
    length:    password.length >= 8,
    upper:     /[A-Z]/.test(password),
    lower:     /[a-z]/.test(password),
    number:    /\d/.test(password),
    special:   /[@$!%*?&]/.test(password),
  };
  const pwScore = Object.values(pwChecks).filter(Boolean).length;
  const strengthColors = ['#3f3f46', '#ef4444', '#f87171', '#f97316', '#eab308', '#22c55e'];
  const strengthLabels = ['', 'Very Weak', 'Weak', 'Fair', 'Good', 'Strong'];
  const strengthColor  = password ? strengthColors[pwScore] : '#3f3f46';
  const strengthLabel  = password ? strengthLabels[pwScore] : '';

  return (
    <div className="min-h-screen w-full relative flex flex-col lg:flex-row overflow-y-auto lg:overflow-hidden bg-[#030304]">

      {/* ═══ FULL-BLEED BACKGROUND ═══ */}
      <div className="fixed inset-0 z-0 bg-black">
        {currentBg && (
          <motion.img
            key={currentBg}
            src={currentBg}
            alt=""
            className="absolute inset-0 w-full h-full object-cover"
            style={{ filter: 'brightness(0.3) saturate(1.2)' }}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 1.5 }}
          />
        )}
        <div className="absolute inset-0" style={{
          background: 'linear-gradient(115deg, rgba(3,3,4,0.1) 0%, rgba(3,3,4,0.45) 38%, rgba(3,3,4,0.93) 68%, rgba(3,3,4,1) 100%)'
        }} />
      </div>


      {/* ═══ LEFT PANEL — Editorial (desktop) ═══ */}
      <div className="hidden lg:flex w-[54%] xl:w-[58%] flex-col justify-between relative z-10 p-12 xl:p-16 pointer-events-none">

        {/* Logo */}
        <motion.div initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.9 }}
          className="flex items-center pointer-events-auto">
          <img src={goorderLogo} alt="Goorder Logo" className="h-28 w-auto object-contain" />
        </motion.div>

        {/* Giant editorial headline */}
        <motion.div initial={{ opacity: 0, y: 60 }} animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 1.15, delay: 0.2, ease: [0.22, 1, 0.36, 1] }}
          className="space-y-8">
          {/* Removed Join the Platform eyebrow as requested */}

          <div style={{ ...SERIF, lineHeight: 0.92 }}>
            <div className="font-semibold text-white" style={{ fontSize: 'clamp(3.8rem, 6vw, 7rem)' }}>Your Menu,</div>
            <div className="font-semibold italic" style={{ fontSize: 'clamp(3.8rem, 6vw, 7rem)', color: '#ff5e00' }}>Your Rules.</div>
            <div className="font-semibold text-white" style={{ fontSize: 'clamp(3.8rem, 6vw, 7rem)' }}>Your Brand.</div>
          </div>

          <p style={{ ...SANS, maxWidth: 380 }} className="text-zinc-400 text-base leading-relaxed">
            Set up your restaurant in minutes. Go live, accept orders from every table, and grow — all from one beautiful dashboard.
          </p>

          {/* Feature checklist */}
          <div className="space-y-3.5 pt-1">
            {FEATURES.map((feat, i) => (
              <motion.div key={feat} initial={{ opacity: 0, x: -16 }} animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.5 + i * 0.1 }}
                className="flex items-center gap-3">
                <div className="w-7 h-7 rounded-lg flex-shrink-0 flex items-center justify-center"
                  style={{ background: 'rgba(255,94,0,0.14)', border: '1px solid rgba(255,94,0,0.3)' }}>
                  <Check className="w-3.5 h-3.5 text-primary" />
                </div>
                <span style={SANS} className="text-zinc-300 text-sm">{feat}</span>
              </motion.div>
            ))}
          </div>
        </motion.div>

        {/* Bottom social proof */}
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.9 }}
          className="flex items-center justify-between pt-6"
          style={{ borderTop: '1px solid rgba(255,255,255,0.07)' }}>
          <div className="flex items-center gap-3.5">
            <div className="flex -space-x-2">
              {[
                'rgba(255,94,0,0.8)',
                'rgba(255,94,0,0.6)',
                'rgba(255,94,0,0.4)',
                'rgba(255,94,0,0.2)'
              ].map((color, i) => (
                <div
                  key={i}
                  className="w-5 h-5 rounded-full relative"
                  style={{ background: color, zIndex: 4 - i, filter: 'blur(1px)' }}
                />
              ))}
            </div>
            <p style={SANS} className="text-zinc-400 text-sm">
              <span className="text-white font-semibold">500+</span> restaurants joined
            </p>
          </div>
          <span style={{ ...SANS, fontSize: '0.7rem' }} className="text-primary font-bold">✦ Premium Restaurant Plan</span>
        </motion.div>
      </div>

      {/* ═══ RIGHT PANEL — Borderless Form ═══ */}
      <div className="flex-1 flex items-center justify-center relative z-10 px-5 py-8 lg:pr-12 xl:pr-16 overflow-y-auto">
        <motion.div
          initial={{ opacity: 0, y: 32, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
          className="w-full p-2 my-4"
          style={{ maxWidth: 420 }}
        >
          {/* Mobile-only logo */}
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.2 }}
            className="lg:hidden flex items-center justify-center mb-8">
            <img src={goorderLogo} alt="Goorder Logo" className="h-28 w-auto object-contain" />
          </motion.div>

          {/* ── Eyebrow + Heading ── */}
          <motion.div initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15, duration: 0.8 }}
            className="mb-8">
            <h2 style={{ ...SERIF, fontSize: 'clamp(2.6rem, 5vw, 3.4rem)', fontWeight: 600, lineHeight: 1.0, color: '#fff', letterSpacing: '-0.01em' }}>
              Create your account
            </h2>
            <p style={{ ...SANS, fontSize: '0.83rem', color: '#71717a', marginTop: '0.5rem', letterSpacing: '0.01em', lineHeight: 1.5 }}>
              Get your restaurant online in 2 minutes
            </p>
          </motion.div>

          {/* Error */}
          <AnimatePresence>
            {error && (
              <motion.div key="err" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }} className="mb-5 overflow-hidden">
                <div className="p-3.5 rounded-xl text-xs font-semibold"
                  style={{ ...SANS, background: 'rgba(239,68,68,0.09)', border: '1px solid rgba(239,68,68,0.22)', color: '#f87171' }}>
                  {error}
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* ── Form ── */}
          <form onSubmit={handleSubmit} className="space-y-4">

            {/* Restaurant Name */}
            <div className="space-y-1.5">
              <label style={{ ...SANS, fontSize: '0.59rem', letterSpacing: '0.22em', color: '#52525b' }} className="block uppercase font-bold pl-1">
                Restaurant Name
              </label>
              <div className="relative">
                <Store className="absolute left-4 top-1/2 -translate-y-1/2 w-[15px] h-[15px] transition-colors duration-200"
                  style={{ color: focusedField === 'name' ? 'hsl(22 100% 50%)' : '#3f3f46' }} />
                <input id="register-name" type="text" required value={restaurantName}
                  onChange={e => setRestaurantName(e.target.value)}
                  onFocus={() => setFocusedField('name')} onBlur={() => setFocusedField(null)}
                  placeholder="e.g. Bistro Royal"
                  style={fStyle('name')}
                  className="w-full rounded-xl py-3.5 pl-11 pr-4 text-[0.84rem] placeholder:text-zinc-700 focus:outline-none" />
              </div>
            </div>

            {/* Email */}
            <div className="space-y-1.5">
              <label style={{ ...SANS, fontSize: '0.59rem', letterSpacing: '0.22em', color: '#52525b' }} className="block uppercase font-bold pl-1">
                Email Address
              </label>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-[15px] h-[15px] transition-colors duration-200"
                    style={{ color: focusedField === 'email' ? 'hsl(22 100% 50%)' : '#3f3f46' }} />
                  <input id="register-email" type="email" required value={email}
                    onChange={e => setEmail(e.target.value)}
                    onFocus={() => setFocusedField('email')} onBlur={() => setFocusedField(null)}
                    placeholder="owner@restaurant.com"
                    style={fStyle('email')}
                    className="w-full rounded-xl py-3.5 pl-11 pr-4 text-[0.84rem] placeholder:text-zinc-700 focus:outline-none" />
                </div>
                {!showOtpInput && (
                  <button type="button" onClick={handleSendOtp} disabled={isSendingOtp}
                    className="shrink-0 px-4 rounded-xl font-bold text-xs text-white transition-all cursor-pointer"
                    style={{
                      ...SANS,
                      background: isSendingOtp ? 'rgba(255,94,0,0.45)' : 'rgba(255,94,0,0.9)',
                      border: '1px solid rgba(255,94,0,0.5)',
                    }}>
                    {isSendingOtp ? 'Sending...' : 'Verify Email'}
                  </button>
                )}
              </div>
              {otpMessage && (
                <p style={{ ...SANS, fontSize: '0.72rem', color: '#22c55e' }} className="pl-1 mt-1">
                  {otpMessage}
                </p>
              )}
            </div>

            {/* OTP */}
            <AnimatePresence>
              {showOtpInput && (
                <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="space-y-1.5 overflow-hidden">
                  <div className="flex justify-between items-center pl-1 pr-1">
                    <label style={{ ...SANS, fontSize: '0.59rem', letterSpacing: '0.22em', color: '#52525b' }} className="block uppercase font-bold">
                      Verification Code
                    </label>
                    <button type="button" onClick={handleSendOtp} disabled={isSendingOtp}
                      style={{ ...SANS, fontSize: '0.68rem', color: '#ff5e00' }}
                      className="font-bold hover:underline cursor-pointer disabled:opacity-50">
                      {isSendingOtp ? 'Resending...' : 'Resend OTP'}
                    </button>
                  </div>
                  <div className="relative">
                    <Check className="absolute left-4 top-1/2 -translate-y-1/2 w-[15px] h-[15px] transition-colors duration-200"
                      style={{ color: focusedField === 'otp' ? 'hsl(22 100% 50%)' : '#3f3f46' }} />
                    <input id="register-otp" type="text" required value={otp}
                      onChange={e => setOtp(e.target.value)}
                      onFocus={() => setFocusedField('otp')} onBlur={() => setFocusedField(null)}
                      placeholder="Enter 6-digit OTP"
                      style={fStyle('otp')}
                      className="w-full rounded-xl py-3.5 pl-11 pr-4 text-[0.84rem] placeholder:text-zinc-700 focus:outline-none tracking-widest" />
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Password row — side by side */}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label style={{ ...SANS, fontSize: '0.59rem', letterSpacing: '0.22em', color: '#52525b' }} className="block uppercase font-bold pl-1">
                  Password
                </label>
                <div className="relative">
                  <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 transition-colors duration-200"
                    style={{ color: focusedField === 'pw' ? 'hsl(22 100% 50%)' : '#3f3f46' }} />
                  <input id="register-password" type={showPassword ? 'text' : 'password'} required minLength={8} value={password}
                    onChange={e => setPassword(e.target.value)}
                    onFocus={() => setFocusedField('pw')} onBlur={() => setFocusedField(null)}
                    placeholder="Min 8 chars"
                    style={fStyle('pw')}
                    className="w-full rounded-xl py-3.5 pl-10 pr-8 text-[0.8rem] placeholder:text-zinc-700 focus:outline-none" />
                  <button type="button" onClick={() => setShowPassword(v => !v)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-600 hover:text-zinc-400 transition-colors">
                    {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                </div>
                {/* Strength bar */}
                {password && (
                  <div className="mt-1.5 space-y-1">
                    <div className="flex gap-1">
                      {[1,2,3,4,5].map(i => (
                        <div key={i} className="flex-1 h-[3px] rounded-full transition-all duration-300"
                          style={{ background: pwScore >= i ? strengthColor : 'rgba(255,255,255,0.07)' }} />
                      ))}
                    </div>
                    <span style={{ ...SANS, fontSize: '0.6rem', color: strengthColor, letterSpacing: '0.06em' }}
                      className="font-bold block">{strengthLabel}</span>
                  </div>
                )}
              </div>
              <div className="space-y-1.5">
                <label style={{ ...SANS, fontSize: '0.59rem', letterSpacing: '0.22em', color: '#52525b' }} className="block uppercase font-bold pl-1">
                  Confirm
                </label>
                <div className="relative">
                  <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 transition-colors duration-200"
                    style={{ color: focusedField === 'confirm' ? 'hsl(22 100% 50%)' : '#3f3f46' }} />
                  <input id="register-confirm" type={showConfirm ? 'text' : 'password'} required value={confirmPassword}
                    onChange={e => setConfirmPassword(e.target.value)}
                    onFocus={() => setFocusedField('confirm')} onBlur={() => setFocusedField(null)}
                    placeholder="Repeat"
                    style={{ ...fStyle('confirm'), border: confirmBorder }}
                    className="w-full rounded-xl py-3.5 pl-10 pr-8 text-[0.8rem] placeholder:text-zinc-700 focus:outline-none" />
                  <button type="button" onClick={() => setShowConfirm(v => !v)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-600 hover:text-zinc-400 transition-colors">
                    {showConfirm ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>
            </div>

            {/* Password requirements mini-checklist */}
            <AnimatePresence>
              {(focusedField === 'pw' || (password && pwScore < 5)) && (
                <motion.div key="pwreqs" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
                  <div className="grid grid-cols-2 gap-x-3 gap-y-1 px-1 py-2"
                    style={{ ...SANS, fontSize: '0.65rem' }}>
                    {[
                      { key: 'length',  label: '8+ chars' },
                      { key: 'upper',   label: 'Uppercase' },
                      { key: 'lower',   label: 'Lowercase' },
                      { key: 'number',  label: 'Number' },
                      { key: 'special', label: 'Special (@$!%*?&)' },
                    ].map(({ key, label }) => (
                      <span key={key} className="flex items-center gap-1.5"
                        style={{ color: pwChecks[key] ? '#22c55e' : '#52525b' }}>
                        <span className="text-[10px]">{pwChecks[key] ? '✓' : '○'}</span>
                        {label}
                      </span>
                    ))}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Live match indicator */}
            <AnimatePresence>
              {confirmPassword && (
                <motion.p key="match" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }} style={{ ...SANS, fontSize: '0.72rem' }}
                  className={`pl-0.5 -mt-1 overflow-hidden ${confirmPassword === password ? 'text-green-500' : 'text-red-400'}`}>
                  {confirmPassword === password ? '✓ Passwords match' : '✗ Passwords do not match'}
                </motion.p>
              )}
            </AnimatePresence>

            {/* Submit CTA */}
            <motion.button id="register-submit" type="submit" disabled={isSubmitting} whileTap={{ scale: 0.98 }}
              className="w-full mt-1 py-[14px] rounded-xl font-bold text-[0.84rem] text-white flex items-center justify-between px-5 relative overflow-hidden cursor-pointer"
              style={{
                ...SANS,
                background: isSubmitting ? 'rgba(255,94,0,0.45)' : 'linear-gradient(135deg, hsl(22 100% 50%) 0%, hsl(18 100% 45%) 60%, hsl(19 62% 50%) 100%)',
                boxShadow: isSubmitting ? 'none' : '0 0 48px rgba(255,94,0,0.38), 0 6px 24px rgba(0,0,0,0.55)',
                transition: 'all 0.3s ease',
                letterSpacing: '0.03em',
              }}>
              <div className="absolute inset-0 opacity-0 hover:opacity-100 transition-opacity duration-500"
                style={{ background: 'linear-gradient(105deg, transparent 35%, rgba(255,255,255,0.12) 50%, transparent 65%)' }} />
              {isSubmitting
                ? <div className="w-5 h-5 rounded-full border-2 border-white border-t-transparent animate-spin mx-auto" />
                : <>
                    <div className="flex items-center gap-2.5 relative z-10">
                      <UserPlus className="w-[15px] h-[15px]" />
                      <span>Create Merchant Account</span>
                    </div>
                    <ArrowRight className="w-[15px] h-[15px] relative z-10" />
                  </>
              }
            </motion.button>

            <p style={{ ...SANS, fontSize: '0.6rem', letterSpacing: '0.04em', color: '#3f3f46' }} className="text-center leading-relaxed pt-0.5">
              By registering, you agree to our Terms of Service and Privacy Policy.
            </p>
          </form>

          {/* ── Divider ── */}
          <div className="flex items-center gap-3 my-5">
            <div className="flex-1 h-px" style={{ background: 'rgba(255,255,255,0.05)' }} />
            <span style={{ ...SANS, fontSize: '0.65rem', color: '#3f3f46', letterSpacing: '0.1em' }}>have an account?</span>
            <div className="flex-1 h-px" style={{ background: 'rgba(255,255,255,0.05)' }} />
          </div>

          {/* ── Footer Links ── */}
          <div className="space-y-3.5 text-center">
            <Link id="goto-login" to="/admin/login"
              className="font-bold transition-colors block"
              style={{ ...SANS, fontSize: '0.82rem', color: '#ff5e00' }}>
              Sign in instead →
            </Link>

          </div>
        </motion.div>
      </div>
    </div>
  );
}
