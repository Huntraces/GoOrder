import { motion } from 'framer-motion';
import { cn } from '../../lib/utils';

const SERIF = { fontFamily: "'Cormorant Garamond', serif" };
const SANS  = { fontFamily: "'DM Sans', sans-serif" };

/**
 * Reusable "Coming Soon" page for features not yet built.
 * Accepts: title, subtitle, icon (Lucide component), features (array of strings), accentColor
 */
export default function ComingSoonPage({ 
  title = 'Feature', 
  subtitle = 'This feature is coming soon.', 
  Icon,
  features = [],
  accentColor = 'hsl(22 100% 50%)'
}) {
  return (
    <div className="space-y-10 pb-12">
      {/* Header */}
      <div>
        <h1 style={SERIF} className="text-3xl font-bold text-white tracking-wide">{title}</h1>
        <p style={SANS} className="text-zinc-500 text-xs font-semibold uppercase tracking-wider mt-1">{subtitle}</p>
      </div>

      {/* Hero Card */}
      <div 
        className="relative overflow-hidden rounded-[2.5rem] border border-white/10 p-10 flex flex-col items-center text-center min-h-[320px] justify-center"
        style={{ background: 'linear-gradient(135deg, #0c0b0a 0%, #080708 100%)' }}
      >
        {/* Glow */}
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div className="w-96 h-96 rounded-full blur-3xl opacity-20" style={{ background: accentColor }} />
        </div>

        {/* Icon */}
        {Icon && (
          <motion.div
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: 'spring', stiffness: 200, damping: 20 }}
            className="w-24 h-24 rounded-[2rem] flex items-center justify-center mb-6 relative z-10 border border-white/10"
            style={{ background: `${accentColor}18` }}
          >
            <Icon className="w-12 h-12" style={{ color: accentColor }} />
          </motion.div>
        )}

        <motion.div
          initial={{ y: 20, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ delay: 0.1 }}
          className="relative z-10"
        >
          <div
            className="inline-block px-4 py-1.5 rounded-full text-[10px] font-black uppercase tracking-widest mb-4 border"
            style={{ ...SANS, color: accentColor, borderColor: `${accentColor}40`, background: `${accentColor}10` }}
          >
            🚀 Coming Soon
          </div>
          <h2 style={SERIF} className="text-4xl font-bold text-white mb-3">{title}</h2>
          <p style={SANS} className="text-zinc-400 text-sm max-w-md leading-relaxed">{subtitle}</p>
        </motion.div>
      </div>

      {/* Feature Preview Cards */}
      {features.length > 0 && (
        <div>
          <p style={SANS} className="text-[10px] font-black text-zinc-500 uppercase tracking-widest mb-5">What's coming</p>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {features.map((feat, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.15 + i * 0.05 }}
                className="p-5 rounded-2xl border border-white/5 bg-white/3 flex items-start gap-4"
              >
                <div className="w-2 h-2 rounded-full mt-1.5 shrink-0" style={{ background: accentColor }} />
                <p style={SANS} className="text-sm text-zinc-300 font-semibold leading-snug">{feat}</p>
              </motion.div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
