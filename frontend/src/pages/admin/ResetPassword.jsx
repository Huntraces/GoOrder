import { useState, useEffect } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import { Lock, Eye, EyeOff, ArrowLeft, KeyRound, AlertTriangle } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { api } from '../../lib/api';
import { API_BASE } from '../../lib/config';
import { validators, validateForm } from '../../lib/validation';
import goorderLogo from '../../assets/goorderY.png';

const imageModules = import.meta.glob('../../assets/landing-backgrounds/*.*', { eager: true, import: 'default' });
const BACKGROUNDS = Object.values(imageModules);

const OUTFIT = { fontFamily: "'Outfit', sans-serif" };
const SANS   = { fontFamily: "'DM Sans', sans-serif" };
const SERIF  = { fontFamily: "'Cormorant Garamond', serif" };

export default function ResetPassword() {
  const navigate = useNavigate();
  const { token } = useParams();
  const [bgIndex] = useState(() =>
    BACKGROUNDS.length > 0 ? Math.floor(Math.random() * BACKGROUNDS.length) : 0
  );
  const currentBg = BACKGROUNDS[bgIndex];

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [focusedField, setFocusedField] = useState(null);
  const [tokenValid, setTokenValid] = useState(null);

  useEffect(() => {
    const validateToken = async () => {
      try {
        const res = await fetch(`${API_BASE}/api/auth/validate-reset-token/${token}`);
        const data = await res.json();
        setTokenValid(data.valid);
      } catch {
        setTokenValid(false);
      }
    };
    if (token) validateToken();
    else setTokenValid(false);
  }, [token]);

  const fStyle = (f) => ({
    ...SANS,
    background: focusedField === f ? 'rgba(255,94,0,0.06)' : 'rgba(255,255,255,0.04)',
    border: focusedField === f ? '1.5px solid rgba(255,94,0,0.55)' : '1.5px solid rgba(255,255,255,0.09)',
    boxShadow: focusedField === f ? '0 0 0 4px rgba(255,94,0,0.1)' : 'none',
    color: '#fff',
    transition: 'all 0.22s ease',
  });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    const passwordTrim = validators.sanitize(password);
    const { errors } = validateForm({ password: passwordTrim }, { password: validators.password });
    if (Object.keys(errors).length > 0) {
      setError(Object.values(errors)[0]);
      return;
    }

    setIsSubmitting(true);
    try {
      await api.resetPassword(token, passwordTrim);
      setSuccess(true);
    } catch (err) {
      setError(err.message || 'Failed to reset password.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const renderContent = () => {
    if (tokenValid === null) {
      return (
        <div className="flex justify-center py-12">
          <div className="w-6 h-6 rounded-full border-2 border-primary border-t-transparent animate-spin" />
        </div>
      );
    }

    if (!tokenValid) {
      return (
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
          <div className="p-5 rounded-xl text-sm font-semibold text-center"
            style={{ ...SANS, background: 'rgba(239,68,68,0.09)', border: '1px solid rgba(239,68,68,0.22)', color: '#f87171' }}>
            <AlertTriangle className="w-5 h-5 mx-auto mb-2" />
            This reset link is invalid or has already been used.
          </div>
          <button onClick={() => navigate('/admin/forgot-password')}
            className="w-full py-[14px] rounded-xl font-bold text-[0.84rem] text-white flex items-center justify-center gap-2.5 cursor-pointer"
            style={{
              ...SANS,
              background: 'linear-gradient(135deg, hsl(22 100% 50%) 0%, hsl(18 100% 45%) 60%, hsl(19 62% 50%) 100%)',
              boxShadow: '0 0 48px rgba(255,94,0,0.38), 0 6px 24px rgba(0,0,0,0.55)',
            }}>
            Request New Link
          </button>
        </motion.div>
      );
    }

    if (success) {
      return (
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
          <div className="p-5 rounded-xl text-sm font-semibold text-center"
            style={{ ...SANS, background: 'rgba(34,197,94,0.09)', border: '1px solid rgba(34,197,94,0.22)', color: '#4ade80' }}>
            Password reset successful! Sign in with your new password.
          </div>
          <button onClick={() => navigate('/admin/login')}
            className="w-full py-[14px] rounded-xl font-bold text-[0.84rem] text-white flex items-center justify-center gap-2.5 cursor-pointer"
            style={{
              ...SANS,
              background: 'linear-gradient(135deg, hsl(22 100% 50%) 0%, hsl(18 100% 45%) 60%, hsl(19 62% 50%) 100%)',
              boxShadow: '0 0 48px rgba(255,94,0,0.38), 0 6px 24px rgba(0,0,0,0.55)',
            }}>
            <ArrowLeft className="w-[15px] h-[15px]" />
            Sign In Now
          </button>
        </motion.div>
      );
    }

    return (
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <label style={{ ...SANS, fontSize: '0.59rem', letterSpacing: '0.22em', color: '#52525b' }} className="block uppercase font-bold pl-1">
            New Password
          </label>
          <div className="relative">
            <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-[15px] h-[15px] transition-colors duration-200"
              style={{ color: focusedField === 'password' ? 'hsl(22 100% 50%)' : '#3f3f46' }} />
            <input type={showPassword ? 'text' : 'password'} required value={password}
              onChange={e => setPassword(e.target.value)}
              onFocus={() => setFocusedField('password')} onBlur={() => setFocusedField(null)}
              placeholder="••••••••"
              style={fStyle('password')}
              className="w-full rounded-xl py-3.5 pl-11 pr-12 text-[0.84rem] placeholder:text-zinc-700 focus:outline-none" />
            <button type="button" onClick={() => setShowPassword(v => !v)}
              className="absolute right-4 top-1/2 -translate-y-1/2 text-zinc-600 hover:text-zinc-300 transition-colors">
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </div>

        <div className="space-y-1.5">
          <label style={{ ...SANS, fontSize: '0.59rem', letterSpacing: '0.22em', color: '#52525b' }} className="block uppercase font-bold pl-1">
            Confirm Password
          </label>
          <div className="relative">
            <KeyRound className="absolute left-4 top-1/2 -translate-y-1/2 w-[15px] h-[15px] transition-colors duration-200"
              style={{ color: focusedField === 'confirm' ? 'hsl(22 100% 50%)' : '#3f3f46' }} />
            <input type="password" required value={confirmPassword}
              onChange={e => setConfirmPassword(e.target.value)}
              onFocus={() => setFocusedField('confirm')} onBlur={() => setFocusedField(null)}
              placeholder="••••••••"
              style={fStyle('confirm')}
              className="w-full rounded-xl py-3.5 pl-11 pr-4 text-[0.84rem] placeholder:text-zinc-700 focus:outline-none" />
          </div>
        </div>

        <motion.button type="submit" disabled={isSubmitting} whileTap={{ scale: 0.98 }}
          className="w-full mt-1 py-[14px] rounded-xl font-bold text-[0.84rem] text-white flex items-center justify-center gap-2.5 relative overflow-hidden cursor-pointer"
          style={{
            ...SANS,
            background: isSubmitting
              ? 'rgba(255,94,0,0.45)'
              : 'linear-gradient(135deg, hsl(22 100% 50%) 0%, hsl(18 100% 45%) 60%, hsl(19 62% 50%) 100%)',
            boxShadow: isSubmitting ? 'none' : '0 0 48px rgba(255,94,0,0.38), 0 6px 24px rgba(0,0,0,0.55)',
            transition: 'all 0.3s ease',
            letterSpacing: '0.03em',
          }}>
          <div className="absolute inset-0 opacity-0 hover:opacity-100 transition-opacity duration-500"
            style={{ background: 'linear-gradient(105deg, transparent 35%, rgba(255,255,255,0.12) 50%, transparent 65%)' }} />
          {isSubmitting
            ? <div className="w-5 h-5 rounded-full border-2 border-white border-t-transparent animate-spin mx-auto" />
            : <><KeyRound className="w-[15px] h-[15px]" /><span>Reset Password</span></>
          }
        </motion.button>
      </form>
    );
  };

  return (
    <div className="min-h-screen w-full relative flex flex-col lg:flex-row overflow-y-auto lg:overflow-hidden bg-[#030304]">
      <div className="fixed inset-0 z-0 bg-black">
        {currentBg && (
          <motion.img
            key={currentBg}
            src={currentBg}
            alt=""
            className="absolute inset-0 w-full h-full object-cover"
            style={{ filter: 'brightness(0.28) saturate(1.3)' }}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 1.5 }}
          />
        )}
        <div className="absolute inset-0" style={{
          background: 'linear-gradient(115deg, rgba(3,3,4,0.15) 0%, rgba(3,3,4,0.5) 40%, rgba(3,3,4,0.93) 70%, rgba(3,3,4,1) 100%)'
        }} />
      </div>

      <div className="hidden lg:flex w-[54%] xl:w-[60%] flex-col justify-between relative z-10 p-12 xl:p-16 pointer-events-none">
        <motion.div initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.9 }}
          className="flex items-center pointer-events-auto">
          <img src={goorderLogo} alt="Goorder Logo" className="h-28 w-auto object-contain" />
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 60 }} animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 1.15, delay: 0.2, ease: [0.22, 1, 0.36, 1] }}
          className="space-y-7">
          <div style={{ ...SERIF, lineHeight: 0.92 }}>
            <div className="font-semibold text-white" style={{ fontSize: 'clamp(4rem, 6.5vw, 7.5rem)' }}>Choose a</div>
            <div className="font-semibold italic" style={{ fontSize: 'clamp(4rem, 6.5vw, 7.5rem)', color: '#ff5e00' }}>New</div>
            <div className="font-semibold text-white" style={{ fontSize: 'clamp(4rem, 6.5vw, 7.5rem)' }}>Password.</div>
          </div>
          <p style={{ ...SANS, maxWidth: 400 }} className="text-zinc-400 text-base leading-relaxed">
            Make sure your new password is strong and unique.
          </p>
        </motion.div>

        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.85 }}
          className="flex items-center gap-4 pt-6"
          style={{ borderTop: '1px solid rgba(255,255,255,0.07)' }}>
          <div className="flex -space-x-2">
            {['rgba(255,94,0,0.8)','rgba(255,94,0,0.6)','rgba(255,94,0,0.4)','rgba(255,94,0,0.2)'].map((color, i) => (
              <div key={i} className="w-5 h-5 rounded-full relative" style={{ background: color, zIndex: 4 - i, filter: 'blur(1px)' }} />
            ))}
          </div>
          <p style={SANS} className="text-zinc-400 text-sm">
            <span className="text-white font-semibold">500+ restaurants</span> trust GOORDER
          </p>
        </motion.div>
      </div>

      <div className="flex-1 flex items-center justify-center relative z-10 px-5 py-10 lg:pr-12 xl:pr-16">
        <motion.div
          initial={{ opacity: 0, y: 32, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
          className="w-full p-2"
          style={{ maxWidth: 420 }}
        >
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.2 }}
            className="lg:hidden flex items-center justify-center mb-8">
            <img src={goorderLogo} alt="Goorder Logo" className="h-28 w-auto object-contain" />
          </motion.div>

          <motion.div initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15, duration: 0.8 }}
            className="mb-9">
            <h2 style={{ ...SERIF, fontSize: 'clamp(2.6rem, 5vw, 3.4rem)', fontWeight: 600, lineHeight: 1.0, color: '#fff', letterSpacing: '-0.01em' }}>
              New password
            </h2>
            <p style={{ ...SANS, fontSize: '0.83rem', color: '#71717a', marginTop: '0.5rem', letterSpacing: '0.01em', lineHeight: 1.5 }}>
              Enter your new password below
            </p>
          </motion.div>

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

          {renderContent()}

          <div className="flex items-center gap-3 my-6">
            <div className="flex-1 h-px" style={{ background: 'rgba(255,255,255,0.05)' }} />
            <span style={{ ...SANS, fontSize: '0.65rem', color: '#3f3f46', letterSpacing: '0.1em' }}>or</span>
            <div className="flex-1 h-px" style={{ background: 'rgba(255,255,255,0.05)' }} />
          </div>

          <div className="text-center">
            <Link to="/admin/login"
              className="inline-flex items-center gap-1.5 text-sm font-bold transition-colors"
              style={{ ...SANS, color: '#ff5e00' }}>
              <ArrowLeft className="w-3.5 h-3.5" /> Back to Sign In
            </Link>
          </div>
        </motion.div>
      </div>
    </div>
  );
}