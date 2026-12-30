import { useState } from 'react';
import { CalendarCheck, Clock, User, Phone, MapPin, Check, X } from 'lucide-react';
import { motion } from 'framer-motion';

const SERIF = { fontFamily: "'Cormorant Garamond', serif" };
const SANS = { fontFamily: "'DM Sans', sans-serif" };

const RESERVATIONS = [
  { id: 1, guest: 'Mr. Sharma', pax: 4, time: '7:30 PM', date: 'Today', table: 'Table 5', phone: '+91 98765 43210', status: 'upcoming' },
  { id: 2, guest: 'Mrs. Patel', pax: 6, time: '8:00 PM', date: 'Today', table: 'VIP Table', phone: '+91 87654 32109', status: 'confirmed' },
  { id: 3, guest: 'Mr. Khan', pax: 2, time: '9:00 PM', date: 'Today', table: 'Table 3', phone: '+91 76543 21098', status: 'upcoming' },
  { id: 4, guest: 'Ms. Gupta', pax: 8, time: '7:00 PM', date: 'Yesterday', table: 'VIP Table', phone: '+91 65432 10987', status: 'completed' },
  { id: 5, guest: 'Mr. Verma', pax: 3, time: '7:45 PM', date: 'Today', table: 'Table 8', phone: '+91 54321 09876', status: 'pending' },
];

export default function AdminReservations() {
  const [filter, setFilter] = useState('all');

  const filtered = filter === 'all' ? RESERVATIONS : RESERVATIONS.filter(r => r.status === filter);

  return (
    <div className="space-y-8 pb-12">
      <div>
        <h1 className="text-3xl font-bold tracking-wide" style={{...SERIF,  color: 'var(--admin-text-primary)' }}>Reservations</h1>
        <p className="text-xs font-semibold uppercase tracking-wider mt-1" style={{...SANS,  color: 'var(--admin-text-muted)' }}>
          {RESERVATIONS.filter(r => r.status === 'upcoming' || r.status === 'pending').length} upcoming
        </p>
      </div>

      <div className="flex gap-2 flex-wrap">
        {['all', 'upcoming', 'confirmed', 'pending', 'completed'].map(f => (
          <button key={f} onClick={() => setFilter(f)} className="px-4 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider transition-all cursor-pointer"
            style={{ background: filter === f ? 'var(--admin-stat-bg)' : 'var(--admin-bg-alt)', color: filter === f ? '#ff5e00' : 'var(--admin-text-muted)', border: filter === f ? '1px solid rgba(255,94,0,0.2)' : '1px solid var(--admin-divider)' }}>
            {f}
          </button>
        ))}
      </div>

      <div className="grid gap-4">
        {filtered.map((res, idx) => (
          <motion.div key={res.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: idx * 0.04 }}
            className="admin-card p-5">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl flex items-center justify-center">
                  <CalendarCheck className="w-5 h-5" style={{ color: '#ff5e00' }} />
                </div>
                <div>
                  <p className="font-bold text-sm" style={{...SANS,  color: 'var(--admin-text-primary)' }}>{res.guest}</p>
                  <p className="text-xs" style={{...SANS,  color: 'var(--admin-text-secondary)' }}>{res.table} · {res.pax} guests</p>
                </div>
              </div>
              <span className="text-[10px] font-bold uppercase tracking-wider px-3 py-1.5 rounded-full"
                style={{ background: res.status === 'confirmed' ? 'rgba(34,197,94,0.1)' : res.status === 'upcoming' ? 'rgba(255,94,0,0.1)' : res.status === 'pending' ? 'rgba(245,158,11,0.1)' : 'rgba(59,130,246,0.1)', color: res.status === 'confirmed' ? '#22c55e' : res.status === 'upcoming' ? '#ff5e00' : res.status === 'pending' ? '#f59e0b' : '#3b82f6' }}>
                {res.status}
              </span>
            </div>
            <div className="flex items-center gap-5 text-xs" style={SANS}>
              <span style={{ color: 'var(--admin-text-secondary)' }} className="flex items-center gap-1"><Clock className="w-3 h-3" /> {res.date}, {res.time}</span>
              <span style={{ color: 'var(--admin-text-secondary)' }} className="flex items-center gap-1"><Phone className="w-3 h-3" /> {res.phone}</span>
            </div>
          </motion.div>
        ))}
      </div>
    </div>
  );
}
