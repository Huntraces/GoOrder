import { useMemo, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { TrendingUp, DollarSign, Package, Activity, Download, Filter, Calendar } from 'lucide-react';
import { motion } from 'framer-motion';

const SERIF = { fontFamily: "'Cormorant Garamond', serif" };
const SANS = { fontFamily: "'DM Sans', sans-serif" };

export default function AdminReports() {
  const { orders, restaurant } = useApp();
  const [dateRange, setDateRange] = useState('7');

  const filteredOrders = useMemo(() => {
    const days = Number(dateRange);
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - days);
    return orders.filter(o => o.timestamp && new Date(o.timestamp) >= cutoff);
  }, [orders, dateRange]);

  const stats = useMemo(() => {
    let totalRevenue = 0, completedOrders = 0;
    const itemCounts = {};
    const dailyRevenue = {};
    filteredOrders.forEach(order => {
      if (order.status !== 'cancelled') {
        totalRevenue += order.total;
        completedOrders += 1;
        (order.items || []).forEach(item => {
          itemCounts[item.name] = (itemCounts[item.name] || 0) + item.quantity;
        });
        const day = order.timestamp ? new Date(order.timestamp).toLocaleDateString('en', { weekday: 'short' }) : 'Unknown';
        dailyRevenue[day] = (dailyRevenue[day] || 0) + order.total;
      }
    });
    const topItems = Object.entries(itemCounts).map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count).slice(0, 5);
    const maxCount = Math.max(...topItems.map(i => i.count), 1);
    return { totalRevenue, completedOrders, topItems, maxCount, dailyRevenue };
  }, [filteredOrders]);

  const exportCSV = () => {
    const headers = 'Order ID,Customer,Items,Total,Status,Date\n';
    const rows = filteredOrders.map(o => {
      const items = (o.items || []).map(i => `${i.name} x${i.quantity}`).join('; ');
      return `${o.id},"${o.customerName || 'Guest'}","${items}",${o.total},${o.status},${o.timestamp ? new Date(o.timestamp).toLocaleString() : ''}`;
    }).join('\n');
    const blob = new Blob([headers + rows], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = `Sales-Report-${dateRange}d.csv`; a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-8 pb-12">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-wide" style={{...SERIF, color: 'var(--admin-text-primary)' }}>Sales Reports</h1>
          <p className="text-xs font-semibold uppercase tracking-wider mt-1" style={{...SANS, color: 'var(--admin-text-muted)' }}>Your sales performance, simplified</p>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 px-3 py-2 rounded-xl" style={{ border: '1px solid var(--admin-divider)', background: 'var(--admin-bg-alt)' }}>
            <Calendar className="w-3.5 h-3.5" style={{ color: 'var(--admin-text-muted)' }} />
            <select value={dateRange} onChange={e => setDateRange(e.target.value)}
              className="bg-transparent text-xs font-bold outline-none" style={{ color: 'var(--admin-text-primary)' }}>
              <option value="1">Today</option>
              <option value="7">Last 7 days</option>
              <option value="30">Last 30 days</option>
              <option value="90">Last 90 days</option>
              <option value="365">This year</option>
            </select>
          </div>
          <button onClick={exportCSV} className="px-4 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2 cursor-pointer transition-all active:scale-95"
            style={{ border: '1px solid var(--admin-divider)', color: 'var(--admin-text-primary)', background: 'var(--admin-bg-alt)' }}>
            <Download className="w-4 h-4" /> Download Report
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {[
          { label: 'Total Revenue', value: `${restaurant.currency || '₹'}${stats.totalRevenue.toLocaleString()}`, icon: DollarSign, change: `${filteredOrders.length > 0 ? '+Active' : 'No data'}` },
          { label: 'Orders Completed', value: stats.completedOrders, icon: Package, change: `${filteredOrders.length} total` },
          { label: 'Avg Order Value', value: `${restaurant.currency || '₹'}${stats.completedOrders > 0 ? Math.round(stats.totalRevenue / stats.completedOrders) : 0}`, icon: TrendingUp, change: 'Per order' },
          { label: 'Top Items', value: `${stats.topItems.length} items`, icon: Activity, change: 'Selling best' },
        ].map((stat, idx) => {
          const Icon = stat.icon;
          return (
            <motion.div key={stat.label} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: idx * 0.06 }}
              className="admin-card p-6">
              <div className="flex items-center justify-between mb-3">
                <Icon className="w-5 h-5" style={{ color: '#ff5e00' }} />
                <span className="text-[10px] font-bold" style={{ color: '#22c55e' }}>{stat.change}</span>
              </div>
              <p className="text-2xl font-black" style={{...SANS, color: 'var(--admin-text-primary)' }}>{stat.value}</p>
              <p className="text-[10px] uppercase tracking-wider font-bold mt-1" style={{...SANS, color: 'var(--admin-text-muted)' }}>{stat.label}</p>
            </motion.div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="admin-card p-6 lg:p-8">
          <h2 className="text-xl font-bold mb-6" style={{...SERIF, color: 'var(--admin-text-primary)' }}>Top Selling Items</h2>
          {stats.topItems.length > 0 ? (
            <div className="space-y-4">
              {stats.topItems.map((item, idx) => {
                const pct = (item.count / stats.maxCount) * 100;
                return (
                  <div key={item.name}>
                    <div className="flex justify-between text-sm mb-1.5">
                      <span className="font-semibold" style={{...SANS, color: 'var(--admin-text-primary)' }}>{item.name}</span>
                      <span className="font-bold" style={{...SANS, color: '#ff5e00' }}>x{item.count}</span>
                    </div>
                    <div className="w-full rounded-full overflow-hidden" style={{ background: 'var(--admin-divider)', height: '10px' }}>
                      <motion.div initial={{ width: 0 }} animate={{ width: `${pct}%` }} transition={{ duration: 0.8, delay: idx * 0.1 }}
                        className="h-full rounded-full" style={{ background: 'linear-gradient(90deg, #ff5e00, #ff8a65)' }} />
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-sm" style={{...SANS, color: 'var(--admin-text-muted)' }}>No sales data in this period.</p>
          )}
        </div>

        <div className="admin-card p-6 lg:p-8">
          <h2 className="text-xl font-bold mb-6" style={{...SERIF, color: 'var(--admin-text-primary)' }}>Daily Revenue</h2>
          {Object.keys(stats.dailyRevenue).length > 0 ? (
            <div className="space-y-3">
              {Object.entries(stats.dailyRevenue).map(([day, rev], idx) => {
                const maxRev = Math.max(...Object.values(stats.dailyRevenue), 1);
                const pct = (rev / maxRev) * 100;
                return (
                  <div key={day}>
                    <div className="flex justify-between text-sm mb-1">
                      <span className="font-semibold" style={{...SANS, color: 'var(--admin-text-primary)' }}>{day}</span>
                      <span className="font-bold" style={{...SANS, color: '#ff5e00' }}>{restaurant.currency || '₹'}{rev}</span>
                    </div>
                    <div className="w-full rounded-full overflow-hidden" style={{ background: 'var(--admin-divider)', height: '8px' }}>
                      <motion.div initial={{ width: 0 }} animate={{ width: `${pct}%` }} transition={{ duration: 0.6, delay: idx * 0.05 }}
                        className="h-full rounded-full" style={{ background: 'linear-gradient(90deg, #22c55e, #16a34a)' }} />
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-sm" style={{...SANS, color: 'var(--admin-text-muted)' }}>No revenue data in this period.</p>
          )}
        </div>
      </div>
    </div>
  );
}
