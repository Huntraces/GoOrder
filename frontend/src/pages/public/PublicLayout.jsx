import { motion, AnimatePresence } from 'framer-motion';
import { useState, useEffect } from 'react';
import { Outlet, Link, useLocation, useNavigate } from 'react-router-dom';
import logoLight from '../../assets/goorderY.png';
import logoDark from '../../assets/goorderX.png';

const navLinks = [
  { label: 'Home', path: '/' },
  { label: 'Features', path: '/features' },
  { label: 'Pricing', path: '/pricing' },
  { label: 'Contact', path: '/contact' },
];

export default function PublicLayout() {
  const location = useLocation();
  const navigate = useNavigate();
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => { setMenuOpen(false); }, [location]);

  const isHome = location.pathname === '/';
  const showDarkLogo = isHome && !scrolled;
  // On non-home pages the background is white, so use dark colours unless scrolled
  const useDarkNav = !isHome || scrolled;

  return (
    <div className="min-h-screen bg-white text-[#1a1a1a] antialiased">
      <header
        className={`fixed top-6 left-1/2 -translate-x-1/2 z-50 w-[calc(100%-2rem)] md:w-auto transition-all duration-500 ${
          scrolled
            ? 'md:top-4 md:left-1/2 md:-translate-x-1/2'
            : ''
        }`}
      >
        <motion.div
          className={`mx-auto transition-all duration-500 ${
            scrolled
              ? 'bg-white/90 backdrop-blur-xl shadow-[0_8px_32px_rgba(0,0,0,0.06)] border border-[#e8e8e8] md:rounded-full rounded-xl'
              : 'bg-transparent md:px-0 px-0'
          }`}
        >
          <div className={`flex items-center justify-between ${
            scrolled ? 'px-4 md:px-6 h-14 md:h-14' : 'max-w-7xl mx-auto px-5 md:px-8 h-16 md:h-[72px]'
          }`}>
            <Link to="/" className="flex items-center gap-2 shrink-0 group">
              <motion.img
                src={showDarkLogo ? logoLight : logoDark}
                alt="GoOrder"
                className="h-8 md:h-11 w-auto"
                whileHover={{ scale: 1.02 }}
                transition={{ type: 'spring', stiffness: 300 }}
              />
            </Link>

            <nav className="hidden md:flex items-center gap-0.5">
              {navLinks.map((link) => (
                <Link
                  key={link.path}
                  to={link.path}
                  className={`relative px-4 py-2 text-sm font-medium transition-all duration-300 ${
                    location.pathname === link.path
                      ? useDarkNav
                        ? 'text-[#1a1a1a]'
                        : 'text-white'
                      : useDarkNav
                        ? 'text-[#8a8a8a] hover:text-[#1a1a1a]'
                        : 'text-white/70 hover:text-white'
                  }`}
                >
                  {link.label}
                  {location.pathname === link.path && (
                    <motion.span layoutId="nav-active" className={`absolute -bottom-0.5 left-4 right-4 h-[2px] rounded-full ${useDarkNav ? 'bg-[#1a1a1a]' : 'bg-white'}`} />
                  )}
                </Link>
              ))}
              <motion.button
                onClick={() => navigate('/admin')}
                className={`ml-4 px-5 py-2 rounded-full text-xs font-bold tracking-widest uppercase transition-all duration-300 ${
                  useDarkNav
                    ? 'text-white bg-[#1a1a1a] hover:bg-[#333] shadow-[0_2px_8px_rgba(0,0,0,0.1)]'
                    : 'text-white bg-white/10 backdrop-blur-sm border border-white/20 hover:bg-white/20'
                }`}
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.97 }}
              >
                Get Started
              </motion.button>
            </nav>

            <button
              onClick={() => setMenuOpen(!menuOpen)}
              className={`md:hidden relative w-9 h-9 rounded-full flex items-center justify-center transition-all ${
                useDarkNav ? 'bg-[#f5f5f5] border border-[#e5e5e5]' : 'bg-white/10 backdrop-blur-sm border border-white/20'
              }`}
              aria-label="Toggle menu"
            >
              <motion.span animate={menuOpen ? { rotate: 45, y: 4 } : { rotate: 0, y: 0 }} className={`block w-3.5 h-px rounded-full absolute ${showDarkLogo ? 'bg-white' : 'bg-[#1a1a1a]'}`} />
              <motion.span animate={menuOpen ? { opacity: 0 } : { opacity: 1 }} className={`block w-3.5 h-px rounded-full ${showDarkLogo ? 'bg-white' : 'bg-[#1a1a1a]'}`} />
              <motion.span animate={menuOpen ? { rotate: -45, y: -4 } : { rotate: 0, y: 0 }} className={`block w-3.5 h-px rounded-full absolute ${showDarkLogo ? 'bg-white' : 'bg-[#1a1a1a]'}`} />
            </button>
          </div>
        </motion.div>

        <AnimatePresence>
          {menuOpen && (
            <motion.div
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              className="md:hidden mt-2 rounded-xl bg-white/95 backdrop-blur-xl border border-[#e5e5e5] shadow-xl overflow-hidden"
            >
              <div className="px-4 py-4 flex flex-col gap-0.5">
                {navLinks.map((link) => (
                  <Link key={link.path} to={link.path}
                    className={`px-4 py-3 rounded-lg text-sm font-medium transition-all ${location.pathname === link.path ? 'text-[#1a1a1a] bg-[#f5f5f5]' : 'text-[#8a8a8a] hover:text-[#1a1a1a] hover:bg-[#fafafa]'}`}
                  >
                    {link.label}
                  </Link>
                ))}
                <button onClick={() => navigate('/admin')}
                  className="mt-2 w-full py-3 rounded-full text-xs font-bold tracking-widest uppercase text-white bg-[#1a1a1a] hover:bg-[#333] transition-colors shadow-[0_2px_8px_rgba(0,0,0,0.1)]"
                >
                  Get Started
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      <main className="pt-0">
        <Outlet />
      </main>

      <footer className="bg-[#0d0d0d] relative overflow-hidden">
        <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-white/[0.08] to-transparent" />
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none select-none">
          <motion.img
            src={logoLight}
            alt=""
            className="w-[400px] md:w-[600px] lg:w-[800px] opacity-[0.18] md:opacity-[0.2]"
            animate={{ scale: [1, 1.02, 1], opacity: [0.18, 0.24, 0.18] }}
            transition={{ duration: 8, repeat: Infinity, ease: 'easeInOut' }}
          />
        </div>
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[600px] h-[600px] bg-white/[0.02] rounded-full blur-3xl pointer-events-none" />

        <div className="relative max-w-7xl mx-auto px-5 md:px-8 pt-16 md:pt-20 pb-8">
          <div className="grid grid-cols-2 md:grid-cols-12 gap-8 md:gap-6">
            <div className="col-span-2 md:col-span-5">
              <motion.img src={logoLight} alt="GoOrder" className="h-12 md:h-[72px] w-auto mb-5" whileHover={{ scale: 1.02 }} />
              <p className="text-white/30 text-sm leading-relaxed max-w-sm mb-4">
                The smart way to order. Transform your restaurant with QR-based digital ordering, real-time kitchen display, and seamless payment integration.
              </p>
              <div className="flex items-center gap-3">
                <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/[0.04] border border-white/[0.06]">
                  <span className="w-1.5 h-1.5 rounded-full bg-white/30" />
                  <span className="text-white/25 text-[0.5rem] font-bold tracking-[0.2em] uppercase">A Huntrace Company</span>
                </span>
              </div>
            </div>

            <div className="col-span-1 md:col-span-2 md:col-start-7">
              <h4 className="text-[0.5rem] font-bold tracking-[0.2em] uppercase text-white/25 mb-5">Product</h4>
              <ul className="space-y-3">
                <li>
                  <Link to="/about" className="text-sm text-white/40 hover:text-white transition-colors duration-300">About Us</Link>
                </li>
                <li>
                  <Link to="/contact" className="text-sm text-white/40 hover:text-white transition-colors duration-300">Contact Us</Link>
                </li>
                <li>
                  <Link to="/demo" className="text-sm text-white/40 hover:text-white transition-colors duration-300">Book a Demo</Link>
                </li>
                <li>
                  <span className="text-sm text-white/40 cursor-default hover:text-white transition-colors duration-300">Tutorials</span>
                </li>
                <li>
                  <Link to="/pricing" className="text-sm text-white/40 hover:text-white transition-colors duration-300">Pricing</Link>
                </li>
              </ul>
            </div>

            <div className="col-span-1 md:col-span-2">
              <h4 className="text-[0.5rem] font-bold tracking-[0.2em] uppercase text-white/25 mb-5">Legal</h4>
              <ul className="space-y-3">
                <li><a href="/disclaimer.html" className="text-sm text-white/40 hover:text-white transition-colors">Disclaimer</a></li>
                <li><a href="/privacy.html" className="text-sm text-white/40 hover:text-white transition-colors">Privacy Policy</a></li>
                <li><a href="/terms.html" className="text-sm text-white/40 hover:text-white transition-colors">Terms and Conditions</a></li>
                <li><a href="/refund.html" className="text-sm text-white/40 hover:text-white transition-colors">Refund & Cancellation</a></li>
              </ul>
            </div>

            <div className="col-span-2 md:col-span-3">
              <h4 className="text-[0.5rem] font-bold tracking-[0.2em] uppercase text-white/25 mb-5">Contact</h4>
              <ul className="space-y-3">
                <li><a href="tel:7887868580" className="text-sm text-white/40 hover:text-white transition-colors">7887868580</a></li>
                <li><a href="mailto:huntraces@Yahoo.com" className="text-sm text-white/40 hover:text-white transition-colors">huntraces@Yahoo.com</a></li>
                <li><span className="text-sm text-white/40">Pune, India</span></li>
              </ul>
            </div>
          </div>

          <div className="mt-12 md:mt-16 pt-6 border-t border-white/[0.06] flex flex-col md:flex-row items-center justify-between gap-4">
            <p className="text-white/20 text-xs">&copy; {new Date().getFullYear()} Huntrace. All rights reserved.</p>
            <div className="flex items-center gap-4">
              <span className="text-white/15 text-[0.5rem] tracking-widest uppercase">GoOrder by Huntrace</span>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
