import { Outlet, Link, useLocation } from 'react-router-dom';
import { Home, ShoppingCart, Receipt } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useApp } from '../context/AppContext';

export default function CustomerLayout() {
  const location = useLocation();
  const { restaurant, activeTableId, cart, orders } = useApp();

  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  // Find last order for this table to link status
  const tableOrders = orders.filter(o => o.tableId === activeTableId);
  const lastOrder = tableOrders.length > 0 ? tableOrders[0] : null;
  const statusLink = lastOrder ? `/order-status/${lastOrder.id}` : '/order-status/latest';

  const isMenu     = location.pathname.includes('/menu');
  const isCart     = location.pathname.includes('/cart') || location.pathname.includes('/checkout');
  const isStatus   = location.pathname.includes('/order-status');

  return (
    <div className="min-h-screen w-full bg-[#050505] flex items-center justify-center md:py-6">
      <div 
        className="w-full h-screen md:h-[88vh] md:max-w-[430px] md:rounded-[2.8rem] md:border md:border-white/8 md:shadow-[0_24px_80px_rgba(255,94,0,0.15)] overflow-hidden relative flex flex-col"
        style={{ background: '#030304' }}
      >
        {/* Scrollable Container for Page Content */}
        <div className="flex-1 overflow-y-auto scrollbar-none relative">
          <AnimatePresence mode="wait">
            <motion.div
              key={location.pathname}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
            >
              <Outlet />
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Removed global bottom nav to avoid double nav with page-specific ones */}
      </div>
    </div>
  );
}
