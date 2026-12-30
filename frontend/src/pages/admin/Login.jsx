import { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { LogIn, Mail, Lock, Eye, EyeOff, ArrowRight } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { validators, validateForm } from '../../lib/validation';
import { motion, AnimatePresence } from 'framer-motion';
import goorderLogo from '../../assets/goorderY.png';

const GoogleIcon = () => (
  <svg className="w-4 h-4 mr-3.5 shrink-0" viewBox="0 0 24 24" width="24" height="24" xmlns="http://www.w3.org/2000/svg">
    <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
    <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
    <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" fill="#FBBC05"/>
    <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" fill="#EA4335"/>
  </svg>
);

// Dynamically load all images in the folder
const imageModules = import.meta.glob('../../assets/landing-backgrounds/*.*', { eager: true, import: 'default' });
const BACKGROUNDS = Object.values(imageModules);

const OUTFIT = { fontFamily: "'Outfit', sans-serif" };
const SANS   = { fontFamily: "'DM Sans', sans-serif" };
const SERIF  = { fontFamily: "'Cormorant Garamond', serif" };

export default function Login() {
  const navigate = useNavigate();
  const { loginOwner, loginWithGoogle } = useApp();

  const [bgIndex] = useState(() => 
    BACKGROUNDS.length > 0 ? Math.floor(Math.random() * BACKGROUNDS.length) : 0
  );
  const currentBg = BACKGROUNDS[bgIndex];

  const [email, setEmail]               = useState('');
  const [password, setPassword]         = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError]               = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [focusedField, setFocusedField] = useState(null);

  const handleGoogleLogin = async (credential) => {
    setError('');
    setIsSubmitting(true);
    try {
      const result = await loginWithGoogle(credential);
      setIsSubmitting(false);
      if (result?.user) {
        navigate(`/admin/${result.user.restaurantSlug}`);
      } else {
        setError('No GoOrder account found with this Google email.');
      }
    } catch (err) {
      setIsSubmitting(false);
      setError(err.message || 'Google authentication failed.');
    }
  };

  useEffect(() => {
    const initializeGoogleGSI = () => {
      if (window.google?.accounts?.id) {
        window.google.accounts.id.initialize({
          client_id: import.meta.env.VITE_GOOGLE_CLIENT_ID || "1028483756281-placeholder.apps.googleusercontent.com",
          callback: (response) => {
            handleGoogleLogin(response.credential);
          }
        });
        window.google.accounts.id.renderButton(
          document.getElementById("google-signin-btn"),
          { 
            theme: "filled_blue", 
            size: "large", 
            width: "380", 
            text: "signin_with",
            shape: "rectangular"
          }
        );
      }
    };

    if (document.getElementById('google-gsi-script')) {
      initializeGoogleGSI();
      return;
    }
    const script = document.createElement('script');
    script.id = 'google-gsi-script';
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = initializeGoogleGSI;
    document.body.appendChild(script);
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    const emailTrim = validators.sanitize(email);
    const passwordTrim = validators.sanitize(password);

    const { errors } = validateForm({
      email: emailTrim,
      password: passwordTrim,
    }, {
      email: validators.email,
      password: validators.required,
    });

    if (Object.keys(errors).length > 0) {
      setError(Object.values(errors)[0]);
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await loginOwner(emailTrim, passwordTrim);
      setIsSubmitting(false);
      if (result?.user) {
        navigate(`/admin/${result.user.restaurantSlug}`);
      } else {
        setError('Invalid email or password. Please try again.');
      }
    } catch (err) {
      setIsSubmitting(false);
      const msg = err?.message || 'An error occurred during authentication.';
      setError(msg === 'Invalid credentials' ? 'Invalid email or password. Please try again.' : msg);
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

  return (
    <div className="min-h-screen w-full relative flex flex-col lg:flex-row overflow-y-auto lg:overflow-hidden bg-[#030304]">

      {/* ═══ FULL-BLEED CINEMATIC BACKGROUND ═══ */}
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
        {/* Dark gradient overlay to keep text readable */}
        <div className="absolute inset-0" style={{
          background: 'linear-gradient(115deg, rgba(3,3,4,0.15) 0%, rgba(3,3,4,0.5) 40%, rgba(3,3,4,0.93) 70%, rgba(3,3,4,1) 100%)'
        }} />
      </div>


      {/* ═══ LEFT PANEL — Editorial hero (desktop) ═══ */}
      <div className="hidden lg:flex w-[54%] xl:w-[60%] flex-col justify-between relative z-10 p-12 xl:p-16 pointer-events-none">

        {/* Logo */}
        <motion.div initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.9 }}
          className="flex items-center pointer-events-auto">
          <img src={goorderLogo} alt="Goorder Logo" className="h-28 w-auto object-contain" />
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 60 }} animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 1.15, delay: 0.2, ease: [0.22, 1, 0.36, 1] }}
          className="space-y-7">
          {/* Removed Merchant Portal eyebrow as requested */}

          {/* Editorial large type */}
          <div style={{ ...SERIF, lineHeight: 0.92 }}>
            <div className="font-semibold text-white" style={{ fontSize: 'clamp(4rem, 6.5vw, 7.5rem)' }}>Run Your</div>
            <div className="font-semibold italic" style={{ fontSize: 'clamp(4rem, 6.5vw, 7.5rem)', color: '#ff5e00' }}>Restaurant</div>
            <div className="font-semibold text-white" style={{ fontSize: 'clamp(4rem, 6.5vw, 7.5rem)' }}>Smarter.</div>
          </div>

          <p style={{ ...SANS, maxWidth: 400 }} className="text-zinc-400 text-base leading-relaxed">
            One powerful dashboard to manage orders, control your menu, generate table QR codes, and grow your restaurant — all in real time.
          </p>

          <div className="flex flex-wrap gap-2.5 pt-1">
            {['Live Orders', 'Table QR Codes', 'Menu Manager', 'POS Billing'].map(f => (
              <span key={f} style={{ ...SANS, background: 'rgba(255,94,0,0.09)', border: '1px solid rgba(255,94,0,0.25)', fontSize: '0.72rem', letterSpacing: '0.06em' }}
                className="text-primary px-4 py-1.5 rounded-full font-semibold">{f}</span>
            ))}
          </div>
        </motion.div>

        {/* Social proof footer */}
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.85 }}
          className="flex items-center gap-4 pt-6"
          style={{ borderTop: '1px solid rgba(255,255,255,0.07)' }}>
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
            <span className="text-white font-semibold">500+ restaurants</span> trust GOORDER
          </p>
        </motion.div>
      </div>

      {/* ═══ RIGHT PANEL — Glass Form ═══ */}
      <div className="flex-1 flex items-center justify-center relative z-10 px-5 py-10 lg:pr-12 xl:pr-16">
        <motion.div
          initial={{ opacity: 0, y: 32, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
          className="w-full p-2"
          style={{ maxWidth: 420 }}
        >
          {/* Mobile-only logo */}
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.2 }}
            className="lg:hidden flex items-center justify-center mb-8">
            <img src={goorderLogo} alt="Goorder Logo" className="h-28 w-auto object-contain" />
          </motion.div>

          {/* ── Eyebrow + Heading ── */}
          <motion.div initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15, duration: 0.8 }}
            className="mb-9">
            <h2 style={{ ...SERIF, fontSize: 'clamp(2.6rem, 5vw, 3.4rem)', fontWeight: 600, lineHeight: 1.0, color: '#fff', letterSpacing: '-0.01em' }}>
              Welcome back
            </h2>
            <p style={{ ...SANS, fontSize: '0.83rem', color: '#71717a', marginTop: '0.5rem', letterSpacing: '0.01em', lineHeight: 1.5 }}>
              Sign in to your merchant dashboard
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

            {/* Email */}
            <div className="space-y-1.5">
              <label style={{ ...SANS, fontSize: '0.59rem', letterSpacing: '0.22em', color: '#52525b' }} className="block uppercase font-bold pl-1">
                Email Address
              </label>
              <div className="relative">
                <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-[15px] h-[15px] transition-colors duration-200"
                  style={{ color: focusedField === 'email' ? 'hsl(22 100% 50%)' : '#3f3f46' }} />
                <input id="login-email" type="email" required value={email}
                  onChange={e => setEmail(e.target.value)}
                  onFocus={() => setFocusedField('email')} onBlur={() => setFocusedField(null)}
                  placeholder="owner@restaurant.com"
                  style={fStyle('email')}
                  className="w-full rounded-xl py-3.5 pl-11 pr-4 text-[0.84rem] placeholder:text-zinc-700 focus:outline-none" />
              </div>
            </div>

            {/* Password */}
            <div className="space-y-1.5">
              <label style={{ ...SANS, fontSize: '0.59rem', letterSpacing: '0.22em', color: '#52525b' }} className="block uppercase font-bold pl-1">
                Password
              </label>
              <div className="relative">
                <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-[15px] h-[15px] transition-colors duration-200"
                  style={{ color: focusedField === 'password' ? 'hsl(22 100% 50%)' : '#3f3f46' }} />
                <input id="login-password" type={showPassword ? 'text' : 'password'} required value={password}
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
              <div className="text-right mt-1">
                <Link to="/admin/forgot-password"
                  className="text-[11px] font-bold uppercase tracking-wider transition-colors"
                  style={{ ...SANS, color: '#71717a' }}>
                  Forgot Password?
                </Link>
              </div>
            </div>

            {/* Submit CTA */}
            <motion.button id="login-submit" type="submit" disabled={isSubmitting} whileTap={{ scale: 0.98 }}
              className="w-full mt-1 py-[14px] rounded-xl font-bold text-[0.84rem] text-white flex items-center justify-between px-5 relative overflow-hidden cursor-pointer"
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
                : <>
                    <div className="flex items-center gap-2.5 relative z-10">
                      <LogIn className="w-[15px] h-[15px]" />
                      <span>Sign In to Dashboard</span>
                    </div>
                    <ArrowRight className="w-[15px] h-[15px] relative z-10" />
                  </>
              }
            </motion.button>
            
            {/* Google Sign In button container */}
            <div className="w-full mt-3 flex justify-center">
              <div id="google-signin-btn" className="w-full flex justify-center"></div>
            </div>
          </form>

          {/* ── Divider ── */}
          <div className="flex items-center gap-3 my-6">
            <div className="flex-1 h-px" style={{ background: 'rgba(255,255,255,0.05)' }} />
            <span style={{ ...SANS, fontSize: '0.65rem', color: '#3f3f46', letterSpacing: '0.1em' }}>or</span>
            <div className="flex-1 h-px" style={{ background: 'rgba(255,255,255,0.05)' }} />
          </div>

          {/* ── Footer Links ── */}
          <div className="space-y-3.5 text-center">
            <p style={{ ...SANS, fontSize: '0.82rem', color: '#71717a' }}>
              New restaurant?{' '}
              <Link id="goto-register" to="/admin/register"
                className="font-bold transition-colors"
                style={{ color: '#ff5e00' }}>
                Register Now →
              </Link>
            </p>

          </div>
        </motion.div>
      </div>
    </div>
  );
}
