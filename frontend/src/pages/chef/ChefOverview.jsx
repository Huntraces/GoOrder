import React, { useState, useEffect } from 'react';
import { chefApi } from '../../lib/chefApi';
import { DollarSign, Store, Users, ShoppingBag, TrendingUp, ShieldAlert, ArrowUpRight, CheckCircle2 } from 'lucide-react';

export default function ChefOverview() {
  const [data, setData] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  const loadAnalytics = async () => {
    setIsLoading(true);
    try {
      const res = await chefApi.getAnalytics();
      if (res.success) {
        setData(res);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadAnalytics();
  }, []);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64 text-[#8b3a20] font-mono text-sm">
        <div className="w-5 h-5 border-2 border-[#8b3a20] border-t-transparent rounded-full animate-spin mr-3" />
        Loading Platform Metrics...
      </div>
    );
  }

  const stats = data?.stats || {};
  const recentRestaurants = data?.recentRestaurants || [];

  return (
    <div className="space-y-6">

      {/* Top Banner Alert */}
      <div className="p-4 rounded-xl bg-white border border-[#a0522d]/10 flex items-center justify-between text-xs font-mono text-[#371908]">
        <div className="flex items-center gap-3">
          <span className="relative flex h-2.5 w-2.5">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-500 opacity-75"></span>
            <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-600"></span>
          </span>
          <span>GoOrder Global Platform Engine: <strong className="text-[#8b3a20]">OPERATIONAL</strong></span>
        </div>
        <div className="text-slate-500">Single Session Lock: Active</div>
      </div>

      {/* KPI Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">

        <div className="p-5 rounded-xl bg-white border border-[#a0522d]/10 shadow-sm">
          <div className="flex justify-between items-start mb-3">
            <span className="text-xs font-mono text-[#643719]/70 uppercase tracking-wider">Monthly Recurring (MRR)</span>
            <div className="p-2 rounded-lg bg-[#c0705a]/10 border border-[#8b3a20]/20 text-[#8b3a20]">
              <DollarSign className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-bold font-mono text-[#371908]">₹{stats.mrr?.toLocaleString()}</div>
          <div className="mt-2 text-[11px] font-mono text-emerald-700 flex items-center gap-1">
            <TrendingUp className="w-3.5 h-3.5" />
            <span>ARR Est. ₹{stats.arr?.toLocaleString()}</span>
          </div>
        </div>

        <div className="p-5 rounded-xl bg-white border border-[#a0522d]/10 shadow-sm">
          <div className="flex justify-between items-start mb-3">
            <span className="text-xs font-mono text-[#643719]/70 uppercase tracking-wider">Active SaaS Merchants</span>
            <div className="p-2 rounded-lg bg-[#8b3a20]/10 border border-[#8b3a20]/20 text-[#8b3a20]">
              <Store className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-bold font-mono text-[#371908]">{stats.totalRestaurants}</div>
          <div className="mt-2 text-[11px] font-mono text-[#8b3a20] flex items-center gap-1">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>{stats.activeSubscriptions} Active Subscriptions</span>
          </div>
        </div>

        <div className="p-5 rounded-xl bg-white border border-[#a0522d]/10 shadow-sm">
          <div className="flex justify-between items-start mb-3">
            <span className="text-xs font-mono text-[#643719]/70 uppercase tracking-wider">Processed Orders</span>
            <div className="p-2 rounded-lg bg-blue-50 border border-blue-200 text-blue-700">
              <ShoppingBag className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-bold font-mono text-[#371908]">{stats.totalOrders}</div>
          <div className="mt-2 text-[11px] font-mono text-slate-500">
            Volume: ₹{stats.totalRevenue?.toLocaleString()}
          </div>
        </div>

        <div className="p-5 rounded-xl bg-white border border-[#a0522d]/10 shadow-sm">
          <div className="flex justify-between items-start mb-3">
            <span className="text-xs font-mono text-[#643719]/70 uppercase tracking-wider">Menu Catalog Items</span>
            <div className="p-2 rounded-lg bg-purple-50 border border-purple-200 text-purple-700">
              <Users className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-bold font-mono text-[#371908]">{stats.totalMenuItems}</div>
          <div className="mt-2 text-[11px] font-mono text-slate-500">
            Registered Users: {stats.totalUsers}
          </div>
        </div>

      </div>

      {/* Main Grid Section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

        {/* Recent Merchants Table */}
        <div className="lg:col-span-2 p-5 rounded-xl bg-white border border-[#a0522d]/10 shadow-sm space-y-4">
          <div className="flex justify-between items-center border-b border-slate-100 pb-3">
            <h3 className="text-sm font-bold font-mono text-[#371908] uppercase tracking-wider">Recently Onboarded Restaurants</h3>
            <span className="text-xs font-mono text-[#8b3a20] cursor-pointer hover:underline">View All →</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left font-mono text-xs">
              <thead>
                <tr className="border-b border-slate-100 text-slate-500 uppercase">
                  <th className="pb-2">Slug</th>
                  <th className="pb-2">Restaurant Name</th>
                  <th className="pb-2">Category</th>
                  <th className="pb-2">Joined</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {recentRestaurants.map(r => (
                  <tr key={r.slug} className="hover:bg-slate-50">
                    <td className="py-3 text-[#8b3a20] font-semibold">{r.slug}</td>
                    <td className="py-3 text-[#371908] font-semibold">{r.name}</td>
                    <td className="py-3 text-slate-650">{r.category}</td>
                    <td className="py-3 text-slate-400">{new Date(r.createdAt).toLocaleDateString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Plan Distribution */}
        <div className="p-5 rounded-xl bg-white border border-[#a0522d]/10 shadow-sm space-y-4">
          <h3 className="text-sm font-bold font-mono text-[#371908] uppercase tracking-wider border-b border-slate-100 pb-3">
            Subscription Tier Breakdown
          </h3>

          <div className="space-y-4">
            {Object.entries(data?.plansDistribution || {}).map(([plan, count]) => (
              <div key={plan} className="space-y-1.5">
                <div className="flex justify-between text-xs font-mono">
                  <span className="text-[#371908]">{plan}</span>
                  <span className="text-[#8b3a20] font-bold">{count} Merchants</span>
                </div>
                <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-[#c0705a] to-[#8b3a20] rounded-full"
                    style={{ width: `${Math.min(100, Math.max(15, count * 20))}%` }}
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="pt-4 border-t border-slate-100 text-xs font-mono text-slate-400 leading-relaxed">
            All restaurants operate under single SaaS platform governance.
          </div>
        </div>

      </div>

    </div>
  );
}
