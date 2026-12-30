import React, { useState, useEffect } from 'react';
import { chefApi } from '../../lib/chefApi';
import { Store, Search, Filter, AlertTriangle, ShieldOff, CheckCircle, RefreshCw, Trash2, Zap, Layers } from 'lucide-react';
import ChefStepUpModal from './ChefStepUpModal';

export default function ChefRestaurants() {
  const [restaurants, setRestaurants] = useState([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [isLoading, setIsLoading] = useState(true);
  const [actionMessage, setActionMessage] = useState('');

  // Step-up authentication overlay state
  const [stepUp, setStepUp] = useState({
    isOpen: false,
    actionLabel: '',
    confirmWord: null,
    onSuccess: null,
  });

  const loadRestaurants = async () => {
    setIsLoading(true);
    try {
      const res = await chefApi.getRestaurants(search, statusFilter);
      if (res.success) {
        setRestaurants(res.restaurants);
      }
    } catch (err) {
      console.error(err);
    }
    finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadRestaurants();
  }, [search, statusFilter]);

  // Suspend/Activate wrapper with step-up verification
  const handleStatusToggle = (slug, currentStatus) => {
    const newStatus = currentStatus === 'SUSPENDED' ? 'ACTIVE' : 'SUSPENDED';
    setStepUp({
      isOpen: true,
      actionLabel: `Set Restaurant '${slug}' Status to ${newStatus}`,
      confirmWord: null,
      onSuccess: async (stepUpToken) => {
        try {
          await chefApi.updateRestaurantStatus(slug, newStatus, stepUpToken);
          setActionMessage(`Restaurant ${slug} set to ${newStatus}`);
          await loadRestaurants();
          setTimeout(() => setActionMessage(''), 4000);
        } catch (err) {
          alert(err.message || 'Failed to update status');
        }
      }
    });
  };

  // Extend trial wrapper with step-up verification
  const handleExtendTrial = (slug) => {
    setStepUp({
      isOpen: true,
      actionLabel: `Extend trial period for '${slug}' by 14 days`,
      confirmWord: null,
      onSuccess: async (stepUpToken) => {
        try {
          await chefApi.updateSubscription(slug, { trialDaysToAdd: 14 }, stepUpToken);
          setActionMessage(`Extended trial for ${slug} by 14 days`);
          await loadRestaurants();
          setTimeout(() => setActionMessage(''), 4000);
        } catch (err) {
          alert(err.message || 'Failed to extend trial');
        }
      }
    });
  };

  // Permanent cascade delete wrapper with step-up verification & typed word
  const handleDelete = (slug) => {
    setStepUp({
      isOpen: true,
      actionLabel: `Permanently delete restaurant '${slug}' and purge all data`,
      confirmWord: 'DELETE',
      onSuccess: async (stepUpToken) => {
        try {
          await chefApi.deleteRestaurant(slug, stepUpToken);
          setActionMessage(`Restaurant ${slug} permanently deleted.`);
          await loadRestaurants();
          setTimeout(() => setActionMessage(''), 4000);
        } catch (err) {
          alert(err.message || 'Failed to delete restaurant');
        }
      }
    });
  };

  return (
    <div className="space-y-6">

      {/* Header controls */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 bg-white p-5 rounded-xl border border-[#a0522d]/10 shadow-sm">
        <div>
          <h2 className="text-base font-bold font-mono text-[#371908] uppercase tracking-wider flex items-center gap-2">
            <Store className="w-5 h-5 text-[#8b3a20]" />
            <span>SaaS Restaurant Directory ({restaurants.length})</span>
          </h2>
          <p className="text-xs font-mono text-slate-550 mt-1">
            Complete platform administrative control over all tenant databases and subscriptions.
          </p>
        </div>

        <div className="flex items-center gap-3 w-full md:w-auto">
          {/* Search bar */}
          <div className="relative flex-1 md:w-64">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Filter by slug or email..."
              className="w-full py-2 pl-9 pr-3 rounded-lg bg-[#fff8f0] border border-[#a0522d]/15 text-xs font-mono text-[#371908] placeholder-slate-400 focus:outline-none focus:border-[#8b3a20] focus:ring-1 focus:ring-[#8b3a20]"
            />
          </div>

          {/* Status Filter */}
          <select
            value={statusFilter}
            onChange={e => setStatusFilter(e.target.value)}
            className="py-2 px-3 rounded-lg bg-[#fff8f0] border border-[#a0522d]/15 text-xs font-mono text-[#371908] focus:outline-none focus:border-[#8b3a20] cursor-pointer"
          >
            <option value="all">All Status</option>
            <option value="active">Active</option>
            <option value="suspended">Suspended</option>
            <option value="trial">Trial</option>
          </select>
        </div>
      </div>

      {actionMessage && (
        <div className="p-3.5 rounded-xl bg-[#8b3a20]/5 border border-[#8b3a20]/20 text-[#8b3a20] text-xs font-mono">
          ✓ {actionMessage}
        </div>
      )}

      {/* Restaurant Table */}
      <div className="bg-white rounded-xl border border-[#a0522d]/10 overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left font-mono text-xs">
            <thead>
              <tr className="border-b border-[#a0522d]/10 bg-slate-50 text-slate-500 uppercase">
                <th className="p-4">Tenant Identifier</th>
                <th className="p-4">Restaurant Name</th>
                <th className="p-4">Owner Email</th>
                <th className="p-4">Plan / Price</th>
                <th className="p-4">Usage (T/M/O)</th>
                <th className="p-4">Status</th>
                <th className="p-4 text-right">Root Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#a0522d]/5">
              {isLoading ? (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-slate-550">
                    Loading restaurant tenant entries...
                  </td>
                </tr>
              ) : restaurants.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-slate-555">
                    No restaurants matched your filter criteria.
                  </td>
                </tr>
              ) : (
                restaurants.map(r => (
                  <tr key={r.slug} className="hover:bg-[#faf3ec]/40 transition-colors">
                    <td className="p-4 font-bold text-[#8b3a20]">{r.slug}</td>
                    <td className="p-4 text-[#371908] font-semibold">{r.name}</td>
                    <td className="p-4 text-slate-650">{r.ownerEmail}</td>
                    <td className="p-4">
                      <span className="px-2 py-0.5 rounded bg-slate-50 border border-slate-200 text-amber-900 font-semibold">
                        {r.planName} (₹{r.price}/mo)
                      </span>
                    </td>
                    <td className="p-4 text-slate-500">
                      {r.tableCount || 0}T / {r.menuItemCount || 0}M / {r.orderCount || 0}O
                    </td>
                    <td className="p-4">
                      <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold tracking-wider ${
                        r.subscriptionStatus === 'SUSPENDED'
                          ? 'bg-red-50 border border-red-200 text-red-700'
                          : 'bg-emerald-50 border border-emerald-250 text-emerald-700'
                      }`}>
                        {r.subscriptionStatus}
                      </span>
                    </td>
                    <td className="p-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          onClick={() => handleStatusToggle(r.slug, r.subscriptionStatus)}
                          title={r.subscriptionStatus === 'SUSPENDED' ? 'Activate Restaurant' : 'Suspend Restaurant'}
                          className={`p-1.5 rounded-lg border text-xs cursor-pointer transition-colors ${
                            r.subscriptionStatus === 'SUSPENDED'
                              ? 'bg-emerald-50 border-emerald-200 text-emerald-700 hover:bg-emerald-100'
                              : 'bg-amber-50 border-amber-200 text-amber-800 hover:bg-amber-100'
                          }`}
                        >
                          {r.subscriptionStatus === 'SUSPENDED' ? <CheckCircle className="w-3.5 h-3.5" /> : <ShieldOff className="w-3.5 h-3.5" />}
                        </button>

                        <button
                          onClick={() => handleExtendTrial(r.slug)}
                          title="Extend Trial (+14 Days)"
                          className="p-1.5 rounded-lg bg-white border border-slate-250 text-[#8b3a20] hover:bg-slate-50 cursor-pointer"
                        >
                          <Zap className="w-3.5 h-3.5" />
                        </button>

                        <button
                          onClick={() => handleDelete(r.slug)}
                          title="Delete Restaurant Tenant"
                          className="p-1.5 rounded-lg bg-red-50 border border-red-200 text-red-600 hover:bg-red-100 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Step-Up Challenge overlay */}
      <ChefStepUpModal
        isOpen={stepUp.isOpen}
        onClose={() => setStepUp(s => ({ ...s, isOpen: false }))}
        onSuccess={(token) => stepUp.onSuccess(token)}
        actionLabel={stepUp.actionLabel}
        confirmWord={stepUp.confirmWord}
        danger={stepUp.confirmWord !== null}
      />

    </div>
  );
}
