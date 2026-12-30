import { useMemo, useState } from 'react';
import { Users, ShoppingBag, TrendingUp, Search, Phone, User, Mail } from 'lucide-react';
import { motion } from 'framer-motion';
import { useApp } from '../../context/AppContext';

const SERIF = { fontFamily: "'Cormorant Garamond', serif" };
const SANS = { fontFamily: "'DM Sans', sans-serif" };

export default function AdminCustomers() {
  const { orders, restaurant } = useApp();
  const [search, setSearch] = useState('');

  const customers = useMemo(() => {
    const map = {};
    orders.forEach(o => {
      const name = o.customerName || 'Guest';
      const phone = o.customerPhone || '';
      if (!map[name + phone]) {
        map[name + phone] = { name, phone, orders: 0, totalSpent: 0, firstOrder: o.timestamp, lastOrder: o.timestamp };
      }
      if (o.status !== 'cancelled') {
        map[name + phone].orders += 1;
        map[name + phone].totalSpent += o.total;
      }
      if (o.timestamp) {
        if (!map[name + phone].firstOrder || o.timestamp < map[name + phone].firstOrder) map[name + phone].firstOrder = o.timestamp;
        if (!map[name + phone].lastOrder || o.timestamp > map[name + phone].lastOrder) map[name + phone].lastOrder = o.timestamp;
      }
    });
    return Object.values(map).sort((a, b) => b.totalSpent - a.totalSpent);
  }, [orders]);

  const totalCustomers = customers.length;
  const totalOrders = customers.reduce((s, c) => s + c.orders, 0);
  const avgOrders = totalCustomers > 0 ? (totalOrders / totalCustomers).toFixed(1) : '0';

  const filtered = customers.filter(c => c.name.toLowerCase().includes(search.toLowerCase()) || c.phone.includes(search));

  return (
    <div className="space-y-8 pb-12">
      <div>
        <h1 className="text-3xl font-bold tracking-wide" style={{...SERIF, color: 'var(--admin-text-primary)' }}>Customers</h1>
        <p className="text-xs font-semibold uppercase tracking-wider mt-1" style={{...SANS, color: 'var(--admin-text-muted)' }}>{totalCustomers} unique customers</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {[
          { label: 'Total Customers', value: totalCustomers, icon: Users },
          { label: 'Total Orders', value: totalOrders, icon: ShoppingBag },
          { label: 'Avg Orders/Customer', value: avgOrders, icon: TrendingUp },
        ].map(stat => {
          const Icon = stat.icon;
          return (
            <div key={stat.label} className="admin-card p-5">
              <Icon className="w-5 h-5 mb-2" style={{ color: '#ff5e00' }} />
              <p className="text-2xl font-black" style={{...SANS, color: 'var(--admin-text-primary)' }}>{stat.value}</p>
              <p className="text-[10px] uppercase tracking-wider font-bold mt-1" style={{...SANS, color: 'var(--admin-text-muted)' }}>{stat.label}</p>
            </div>
          );
        })}
      </div>

      <div className="admin-input flex items-center gap-2 px-4 py-2.5 max-w-md">
        <Search className="w-4 h-4" style={{ color: 'var(--admin-text-muted)' }} />
        <input type="text" placeholder="Search by name or phone..." value={search} onChange={e => setSearch(e.target.value)}
          className="bg-transparent border-none outline-none text-xs flex-1" style={{ color: 'var(--admin-text-primary)' }} />
      </div>

      <div className="grid gap-3">
        {filtered.length === 0 ? (
          <div className="admin-card p-12 text-center">
            <p className="text-sm" style={{...SANS, color: 'var(--admin-text-muted)' }}>No customers found</p>
          </div>
        ) : (
          filtered.map((c, idx) => (
            <motion.div key={c.name + c.phone} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: idx * 0.03 }}
              className="admin-card p-4 flex items-center justify-between">
              <div className="flex items-center gap-4">
                <div className="w-10 h-10 rounded-2xl flex items-center justify-center font-bold text-sm" style={{ color: '#ff5e00' }}>
                  {c.name.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase()}
                </div>
                <div>
                  <p className="font-bold text-sm" style={{...SANS, color: 'var(--admin-text-primary)' }}>{c.name}</p>
                  <div className="flex items-center gap-3 text-xs mt-0.5" style={{...SANS, color: 'var(--admin-text-secondary)' }}>
                    {c.phone && <span className="flex items-center gap-1"><Phone className="w-3 h-3" />{c.phone}</span>}
                    <span>{c.orders} order{c.orders !== 1 ? 's' : ''}</span>
                  </div>
                </div>
              </div>
              <div className="text-right">
                <p className="font-bold" style={{...SANS, color: 'var(--admin-text-primary)' }}>{restaurant.currency || '₹'}{c.totalSpent}</p>
                <span className="text-[10px] font-bold" style={{ color: 'var(--admin-text-muted)' }}>Total spent</span>
              </div>
            </motion.div>
          ))
        )}
      </div>
    </div>
  );
}
