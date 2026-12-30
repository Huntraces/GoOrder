import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import appImage1 from '../../assets/image copy 2.png';
import appImage3 from '../../assets/image copy 5.png';
import appImage5 from '../../assets/image copy 3.png';
import appImage6 from '../../assets/image copy 7.png';
import appImage8 from '../../assets/image copy 8.png';

const featureGroups = [
  {
    title: 'For Your Guests',
    items: [
      { name: 'QR Scan & Go', desc: 'Guests scan the QR code at their table and instantly access your full menu on their phone. No app download needed.' },
      { name: 'Digital Menu', desc: 'Beautiful menu with categories, photos, prices, dietary tags, and search. Updated in real time.' },
      { name: 'Cart & Checkout', desc: 'Intuitive add-to-cart with modifiers, special instructions, and quantity controls.' },
      { name: 'Payment at Table', desc: 'UPI QR, credit/debit cards, or cash. Guests pay directly from their phone.' },
      { name: 'Call Staff', desc: 'One-tap staff request with the exact table number. No more waving for attention.' },
      { name: 'Order Tracking', desc: 'Real-time order status — placed, preparing, served. Guests know exactly when to expect their food.' },
    ],
    img: appImage1,
  },
  {
    title: 'For Your Staff',
    items: [
      { name: 'Kitchen Display', desc: 'Orders appear instantly on the kitchen screen with timers, modifiers, and table numbers.' },
      { name: 'Order Management', desc: 'View, update, and manage all orders from a single dashboard. Eliminate paper tickets.' },
      { name: 'Table Management', desc: 'Visual floor plan with live table status. Know which tables need attention.' },
      { name: 'Waiter Requests', desc: 'Real-time queue of guest requests with timestamps and table numbers.' },
    ],
    img: appImage8,
  },
  {
    title: 'For Management',
    items: [
      { name: 'Live Dashboard', desc: 'Real-time sales, order volume, peak hours, and popular items at a glance.' },
      { name: 'Reports & Analytics', desc: 'Detailed reports on revenue, item performance, and customer patterns.' },
      { name: 'Staff Management', desc: 'Add, manage, and track staff with role-based access control.' },
      { name: 'Multi-Venue', desc: 'Manage unlimited restaurant locations from a single account. Each venue gets its own settings.' },
    ],
    img: appImage5,
  },
];

export default function PublicFeatures() {
  const navigate = useNavigate();

  return (
    <div>
      <section className="relative min-h-[40vh] md:min-h-[45vh] flex items-center justify-center overflow-hidden bg-[#0d0d0d]">
        <div className="absolute inset-0">
          <img src={appImage3} alt="" className="h-full w-full object-cover" style={{ filter: 'brightness(0.35) saturate(1.05)' }} />
          <div className="absolute inset-0 bg-gradient-to-b from-[#0d0d0d]/80 via-[#0d0d0d]/40 to-[#0d0d0d]" />
        </div>
        <div className="relative z-10 text-center px-5 md:px-8 max-w-3xl">
          <motion.p initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
            className="text-[0.5rem] font-bold tracking-[0.2em] uppercase text-white/40 mb-5"
          >
            Features
          </motion.p>
          <motion.h1 initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}
            className="text-3xl sm:text-5xl md:text-6xl font-semibold text-white tracking-tight mb-4"
          >
            Everything Your <br />
            <span className="text-white/60">Restaurant Needs</span>
          </motion.h1>
          <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.2 }}
            className="text-white/40 text-sm md:text-base max-w-lg mx-auto"
          >
            Built for every role — guests, servers, kitchen, and management. One platform, endless possibilities.
          </motion.p>
        </div>
      </section>

      {featureGroups.map((group, gi) => (
        <section key={group.title} className={`py-16 md:py-24 ${gi % 2 === 0 ? 'bg-white' : 'bg-[#f7f7f7]'}`}>
          <div className="max-w-6xl mx-auto px-5 md:px-8">
            <motion.div initial={{ opacity: 0 }} whileInView={{ opacity: 1 }} viewport={{ once: true }}
              className="mb-10 md:mb-12"
            >
              <h2 className="text-xl md:text-2xl font-semibold text-[#1a1a1a] tracking-tight">{group.title}</h2>
            </motion.div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 mb-8 md:mb-10">
              <div className="rounded-lg overflow-hidden bg-[#f7f7f7]">
                <img src={group.img} alt={group.title} className="h-full w-full object-cover" />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {group.items.map((feat, i) => (
                  <motion.div key={feat.name} initial={{ opacity: 0, y: 10 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: '-20px' }}
                    transition={{ duration: 0.35, delay: i * 0.04 }}
                    className="bg-white rounded-lg border border-[#e8e8e8] p-4 md:p-5 hover:shadow-md hover:border-[#ddd] transition-all duration-300"
                  >
                    <h3 className="text-[#1a1a1a] font-semibold text-sm md:text-base mb-1.5">{feat.name}</h3>
                    <p className="text-[#9a9a9a] text-xs md:text-sm leading-relaxed">{feat.desc}</p>
                  </motion.div>
                ))}
              </div>
            </div>
          </div>
        </section>
      ))}

      <section className="py-20 md:py-24 bg-[#1a1a1a] text-center">
        <div className="px-5 md:px-8 max-w-lg mx-auto">
          <motion.p initial={{ opacity: 0 }} whileInView={{ opacity: 1 }} viewport={{ once: true }}
            className="text-white/35 text-sm mb-6"
          >
            Ready to see it in action?
          </motion.p>
          <motion.button onClick={() => navigate('/admin/register')}
            className="inline-flex px-8 py-3.5 rounded-md text-sm font-bold tracking-widest uppercase text-[#1a1a1a] bg-white hover:bg-[#e8e8e8] transition-colors"
            whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.97 }}
          >
            Start Free Trial
          </motion.button>
        </div>
      </section>
    </div>
  );
}
