import React, { useState, useEffect } from 'react';
import { chefApi } from '../../lib/chefApi';
import { CreditCard, DollarSign, FileText, PlusCircle, Clock, History, RefreshCw, Ban, CheckCircle, AlertCircle, Eye, Bell } from 'lucide-react';

export default function ChefSubscriptions() {
  const [data, setData] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [showTimelineModal, setShowTimelineModal] = useState(false);
  const [timelineData, setTimelineData] = useState(null);
  const [timelineSlug, setTimelineSlug] = useState('');

  // New Invoice Form
  const [slug, setSlug] = useState('');
  const [amount, setAmount] = useState('1499');
  const [tax, setTax] = useState('75');
  const [paymentMethod, setPaymentMethod] = useState('RAZORPAY');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [engineRunning, setEngineRunning] = useState(false);
  const [engineResult, setEngineResult] = useState(null);

  const loadData = async () => {
    setIsLoading(true);
    try {
      const res = await chefApi.getSubscriptionOverview();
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
    loadData();
  }, []);

  const handleCreateInvoice = async (e) => {
    e.preventDefault();
    if (!slug || !amount) return;
    setIsSubmitting(true);
    try {
      await chefApi.createInvoice({ restaurantSlug: slug, amount, tax, paymentMethod });
      setShowModal(false);
      setSlug('');
      await loadData();
    } catch (err) {
      alert(err.message || 'Failed to generate invoice');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleViewTimeline = async (s) => {
    setTimelineSlug(s);
    try {
      const res = await chefApi.getSubscriptionTimeline(s);
      if (res.success) {
        setTimelineData(res.timeline);
        setShowTimelineModal(true);
      }
    } catch (err) {
      alert(err.message || 'Failed to fetch timeline');
    }
  };

  const handleRunExpiry = async () => {
    setEngineRunning(true);
    setEngineResult(null);
    try {
      const res = await chefApi.runExpiryEngine();
      setEngineResult(res.results);
    } catch (err) {
      alert(err.message || 'Failed to run expiry engine');
    } finally {
      setEngineRunning(false);
    }
  };

  const handleRunReminders = async () => {
    setEngineRunning(true);
    setEngineResult(null);
    try {
      const res = await chefApi.runReminderEngine();
      setEngineResult(res.results);
    } catch (err) {
      alert(err.message || 'Failed to run reminder engine');
    } finally {
      setEngineRunning(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64 text-brand-500 font-mono text-sm">
        <div className="w-5 h-5 border-2 border-brand-500 border-t-transparent rounded-full animate-spin mr-3" />
        Loading Subscriptions & Financial Records...
      </div>
    );
  }

  const stats = data?.stats || {};
  const invoices = data?.recentInvoices || [];
  const subscriptions = data?.subscriptions || [];

  return (
    <div className="space-y-6">

      {/* Header */}
      <div className="flex justify-between items-center bg-dark-surface p-5 rounded-xl border border-dark-border">
        <div>
          <h2 className="text-base font-bold font-mono text-white uppercase tracking-wider flex items-center gap-2">
            <CreditCard className="w-5 h-5 text-brand-500" />
            <span>Platform Financials & Subscriptions</span>
          </h2>
          <p className="text-xs font-mono text-slate-400 mt-1">
            Subscription revenue breakdown, billing records, and subscription engine controls.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={handleRunExpiry}
            disabled={engineRunning}
            className="py-2.5 px-4 rounded-xl bg-amber-600/20 border border-amber-500/30 hover:bg-amber-600/30 font-mono text-xs text-amber-400 flex items-center gap-2 cursor-pointer transition-all"
          >
            <RefreshCw className={`w-4 h-4 ${engineRunning ? 'animate-spin' : ''}`} />
            <span>Run Expiry</span>
          </button>
          <button
            onClick={handleRunReminders}
            disabled={engineRunning}
            className="py-2.5 px-4 rounded-xl bg-blue-600/20 border border-blue-500/30 hover:bg-blue-600/30 font-mono text-xs text-blue-400 flex items-center gap-2 cursor-pointer transition-all"
          >
            <Bell className="w-4 h-4" />
            <span>Run Reminders</span>
          </button>
          <button
            onClick={() => setShowModal(true)}
            className="py-2.5 px-4 rounded-xl bg-brand-500 hover:bg-brand-600 font-mono text-xs font-semibold text-white flex items-center gap-2 cursor-pointer shadow-lg shadow-brand-950/20 transition-all"
          >
            <PlusCircle className="w-4 h-4" />
            <span>Manual Invoice</span>
          </button>
        </div>
      </div>

      {/* Engine result notification */}
      {engineResult && (
        <div className="p-3.5 rounded-xl bg-brand-950/20 border border-brand-500/30 text-brand-350 text-xs font-mono">
          ✓ Engine completed. Expired: {engineResult.expired}, Restricted: {engineResult.restricted}, Deleted: {engineResult.deleted}
          {engineResult.errors?.length > 0 && `, Errors: ${engineResult.errors.length}`}
        </div>
      )}

      {/* Financial stats */}
      <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
        <div className="p-4 bg-dark-surface rounded-xl border border-dark-border font-mono">
          <div className="text-xs text-slate-400 uppercase">Total Revenue</div>
          <div className="text-2xl font-bold text-emerald-450 mt-1">₹{stats.totalRevenue?.toLocaleString()}</div>
        </div>
        <div className="p-4 bg-dark-surface rounded-xl border border-dark-border font-mono">
          <div className="text-xs text-slate-400 uppercase">Active</div>
          <div className="text-2xl font-bold text-white mt-1">{stats.active || 0}</div>
        </div>
        <div className="p-4 bg-dark-surface rounded-xl border border-dark-border font-mono">
          <div className="text-xs text-slate-400 uppercase">Trial</div>
          <div className="text-2xl font-bold text-amber-400 mt-1">{stats.trial || 0}</div>
        </div>
        <div className="p-4 bg-dark-surface rounded-xl border border-dark-border font-mono">
          <div className="text-xs text-slate-400 uppercase">Restricted</div>
          <div className="text-2xl font-bold text-red-400 mt-1">{stats.restricted || 0}</div>
        </div>
        <div className="p-4 bg-dark-surface rounded-xl border border-dark-border font-mono">
          <div className="text-xs text-slate-400 uppercase">Deleted</div>
          <div className="text-2xl font-bold text-slate-500 mt-1">{stats.deleted || 0}</div>
        </div>
      </div>

      {/* Plan breakdown */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="p-4 bg-dark-surface rounded-xl border border-dark-border font-mono">
          <div className="text-xs text-slate-400 uppercase">Free Plan</div>
          <div className="text-xl font-bold text-white mt-1">{stats.freePlan || 0}</div>
        </div>
        <div className="p-4 bg-dark-surface rounded-xl border border-dark-border font-mono">
          <div className="text-xs text-slate-400 uppercase">SmartServe</div>
          <div className="text-xl font-bold text-blue-400 mt-1">{stats.smartServe || 0}</div>
        </div>
        <div className="p-4 bg-dark-surface rounded-xl border border-dark-border font-mono">
          <div className="text-xs text-slate-400 uppercase">DinePro</div>
          <div className="text-xl font-bold text-purple-400 mt-1">{stats.dinePro || 0}</div>
        </div>
      </div>

      {/* Subscription List */}
      <div className="bg-dark-surface rounded-xl border border-dark-border p-5 space-y-4 shadow-xl">
        <h3 className="text-sm font-bold font-mono text-white uppercase tracking-wider border-b border-dark-border pb-3 flex items-center gap-2">
          <History className="w-4 h-4 text-brand-500" />
          <span>All Subscriptions</span>
        </h3>

        <div className="overflow-x-auto">
          <table className="w-full text-left font-mono text-xs">
            <thead>
              <tr className="border-b border-dark-border text-slate-400 uppercase">
                <th className="pb-3">Restaurant</th>
                <th className="pb-3">Plan</th>
                <th className="pb-3">Status</th>
                <th className="pb-3">Trial</th>
                <th className="pb-3">Period End</th>
                <th className="pb-3">Billing</th>
                <th className="pb-3">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-dark-border/50">
              {subscriptions.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-6 text-center text-slate-500">
                    No subscriptions found.
                  </td>
                </tr>
              ) : (
                subscriptions.map(sub => (
                  <tr key={sub.id} className="hover:bg-slate-900/20">
                    <td className="py-3 font-bold text-brand-500">{sub.restaurantSlug}</td>
                    <td className="py-3 text-white">{sub.planType}</td>
                    <td className="py-3">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                        sub.status === 'ACTIVE' ? 'bg-emerald-950/60 border border-emerald-500/40 text-emerald-450' :
                        sub.status === 'TRIAL' ? 'bg-amber-950/60 border border-amber-500/40 text-amber-400' :
                        sub.status === 'RESTRICTED' ? 'bg-red-950/60 border border-red-500/40 text-red-400' :
                        sub.status === 'EXPIRED' ? 'bg-slate-950/60 border border-slate-500/40 text-slate-400' :
                        sub.status === 'CANCELLED' ? 'bg-orange-950/60 border border-orange-500/40 text-orange-400' :
                        sub.status === 'DELETED' ? 'bg-gray-950/60 border border-gray-500/40 text-gray-500' :
                        sub.status === 'SUSPENDED' ? 'bg-purple-950/60 border border-purple-500/40 text-purple-400' :
                        'bg-slate-950/60 border border-slate-500/40 text-slate-400'
                      }`}>
                        {sub.status}
                      </span>
                    </td>
                    <td className="py-3 text-slate-300">{sub.trialType}</td>
                    <td className="py-3 text-slate-400">
                      {sub.currentPeriodEnd ? new Date(sub.currentPeriodEnd).toLocaleDateString() : '-'}
                    </td>
                    <td className="py-3 text-slate-300">{sub.billingCycle}</td>
                    <td className="py-3">
                      <button
                        onClick={() => handleViewTimeline(sub.restaurantSlug)}
                        className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 text-[10px] font-mono cursor-pointer transition-colors flex items-center gap-1"
                      >
                        <Eye className="w-3 h-3" />
                        Timeline
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Invoices List */}
      <div className="bg-dark-surface rounded-xl border border-dark-border p-5 space-y-4 shadow-xl">
        <h3 className="text-sm font-bold font-mono text-white uppercase tracking-wider border-b border-dark-border pb-3 flex items-center gap-2">
          <FileText className="w-4 h-4 text-brand-500" />
          <span>Recent Invoices</span>
        </h3>

        <div className="overflow-x-auto">
          <table className="w-full text-left font-mono text-xs">
            <thead>
              <tr className="border-b border-dark-border text-slate-400 uppercase">
                <th className="pb-3">Invoice</th>
                <th className="pb-3">Restaurant</th>
                <th className="pb-3">Amount</th>
                <th className="pb-3">Tax</th>
                <th className="pb-3">Total</th>
                <th className="pb-3">Status</th>
                <th className="pb-3">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-dark-border/50">
              {invoices.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-6 text-center text-slate-500">
                    No billing records generated yet.
                  </td>
                </tr>
              ) : (
                invoices.map(inv => (
                  <tr key={inv.id} className="hover:bg-slate-900/20">
                    <td className="py-3 font-bold text-brand-500">{inv.invoiceNumber}</td>
                    <td className="py-3 text-white">{inv.restaurantSlug}</td>
                    <td className="py-3 text-emerald-450 font-bold">₹{inv.amount}</td>
                    <td className="py-3 text-slate-400">₹{inv.tax}</td>
                    <td className="py-3 text-white font-bold">₹{inv.total}</td>
                    <td className="py-3">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                        inv.status === 'PAID' ? 'bg-emerald-950/60 border border-emerald-500/40 text-emerald-450' :
                        inv.status === 'PENDING' ? 'bg-amber-950/60 border border-amber-500/40 text-amber-400' :
                        'bg-red-950/60 border border-red-500/40 text-red-400'
                      }`}>
                        {inv.status}
                      </span>
                    </td>
                    <td className="py-3 text-slate-500">
                      {inv.paidAt ? new Date(inv.paidAt).toLocaleDateString() : new Date(inv.createdAt).toLocaleDateString()}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Manual Invoice Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md">
          <div className="w-full max-w-md bg-dark-surface border border-dark-border rounded-2xl p-6 space-y-4 shadow-2xl text-slate-100">
            <h3 className="text-base font-bold font-mono text-white uppercase tracking-wider">Generate Manual Invoice</h3>

            <form onSubmit={handleCreateInvoice} className="space-y-4">
              <div className="space-y-1">
                <label className="text-xs font-mono text-slate-400">Restaurant Tenant Slug</label>
                <input
                  type="text"
                  required
                  value={slug}
                  onChange={e => setSlug(e.target.value)}
                  placeholder="e.g. bistro-royal"
                  className="w-full py-2.5 px-3 rounded-xl bg-black/40 border border-slate-800 text-xs font-mono text-white focus:outline-none focus:border-brand-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-mono text-slate-400">Amount (₹)</label>
                  <input
                    type="number"
                    required
                    value={amount}
                    onChange={e => setAmount(e.target.value)}
                    className="w-full py-2.5 px-3 rounded-xl bg-black/40 border border-slate-800 text-xs font-mono text-white focus:outline-none focus:border-brand-500"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-mono text-slate-400">Tax Amount (₹)</label>
                  <input
                    type="number"
                    value={tax}
                    onChange={e => setTax(e.target.value)}
                    className="w-full py-2.5 px-3 rounded-xl bg-black/40 border border-slate-800 text-xs font-mono text-white focus:outline-none focus:border-brand-500"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-mono text-slate-400">Payment Gateway / Method</label>
                <select
                  value={paymentMethod}
                  onChange={e => setPaymentMethod(e.target.value)}
                  className="w-full py-2.5 px-3 rounded-xl bg-black/40 border border-slate-800 text-xs font-mono text-white focus:outline-none focus:border-brand-500"
                >
                  <option value="RAZORPAY">Razorpay</option>
                  <option value="BANK_TRANSFER">Bank Wire Transfer</option>
                  <option value="UPI_DIRECT">Direct UPI</option>
                  <option value="COMPLIMENTARY">Complimentary / Sponsor</option>
                </select>
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="flex-1 py-2.5 rounded-xl border border-slate-800 font-mono text-xs text-slate-400 hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="flex-1 py-2.5 rounded-xl bg-brand-500 hover:bg-brand-600 font-mono text-xs font-semibold text-white transition-all cursor-pointer"
                >
                  {isSubmitting ? 'Issuing...' : 'Issue Invoice'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Timeline Modal */}
      {showTimelineModal && timelineData && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md">
          <div className="w-full max-w-2xl bg-dark-surface border border-dark-border rounded-2xl p-6 space-y-4 shadow-2xl text-slate-100 max-h-[80vh] overflow-y-auto">
            <div className="flex justify-between items-center border-b border-dark-border pb-3">
              <h3 className="text-base font-bold font-mono text-white uppercase tracking-wider flex items-center gap-2">
                <Clock className="w-4 h-4 text-brand-500" />
                <span>Subscription Timeline — {timelineSlug}</span>
              </h3>
              <button
                onClick={() => setShowTimelineModal(false)}
                className="text-slate-400 hover:text-white text-xl font-mono cursor-pointer"
              >
                &times;
              </button>
            </div>

            <div className="grid grid-cols-2 gap-4 font-mono text-xs">
              <div className="p-3 bg-black/40 rounded-xl border border-slate-800">
                <div className="text-slate-400">Status</div>
                <div className="text-white font-bold mt-1">{timelineData.status}</div>
              </div>
              <div className="p-3 bg-black/40 rounded-xl border border-slate-800">
                <div className="text-slate-400">Plan Type</div>
                <div className="text-white font-bold mt-1">{timelineData.planType}</div>
              </div>
              <div className="p-3 bg-black/40 rounded-xl border border-slate-800">
                <div className="text-slate-400">Trial Type</div>
                <div className="text-white mt-1">{timelineData.trialType}</div>
              </div>
              <div className="p-3 bg-black/40 rounded-xl border border-slate-800">
                <div className="text-slate-400">Created</div>
                <div className="text-white mt-1">{timelineData.createdAt ? new Date(timelineData.createdAt).toLocaleDateString() : '-'}</div>
              </div>
              {timelineData.trialEndsAt && (
                <div className="p-3 bg-black/40 rounded-xl border border-slate-800">
                  <div className="text-slate-400">Trial Ends</div>
                  <div className="text-amber-400 mt-1">{new Date(timelineData.trialEndsAt).toLocaleDateString()}</div>
                </div>
              )}
              <div className="p-3 bg-black/40 rounded-xl border border-slate-800">
                <div className="text-slate-400">Period End</div>
                <div className="text-white mt-1">{timelineData.currentPeriodEnd ? new Date(timelineData.currentPeriodEnd).toLocaleDateString() : '-'}</div>
              </div>
              {timelineData.restrictedAt && (
                <div className="p-3 bg-red-950/40 rounded-xl border border-red-500/30">
                  <div className="text-red-400">Restricted At</div>
                  <div className="text-red-300 mt-1">{new Date(timelineData.restrictedAt).toLocaleDateString()}</div>
                </div>
              )}
              {timelineData.scheduledDeletionAt && (
                <div className="p-3 bg-orange-950/40 rounded-xl border border-orange-500/30">
                  <div className="text-orange-400">Deletion Scheduled</div>
                  <div className="text-orange-300 mt-1">{new Date(timelineData.scheduledDeletionAt).toLocaleDateString()}</div>
                </div>
              )}
            </div>

            {/* Upgrade History */}
            {timelineData.upgradeHistory?.length > 0 && (
              <div className="space-y-2">
                <h4 className="text-xs font-bold font-mono text-brand-400 uppercase">Plan Change History</h4>
                {timelineData.upgradeHistory.map((entry, i) => (
                  <div key={i} className="p-2.5 bg-slate-900/40 rounded-lg border border-slate-800/50 text-xs font-mono flex justify-between">
                    <span className="text-slate-300">{entry.type === 'upgrade' ? '⬆' : '⬇'} {entry.from} → {entry.to}</span>
                    <span className="text-slate-500">{new Date(entry.date).toLocaleDateString()}</span>
                  </div>
                ))}
              </div>
            )}

            {/* Events */}
            {timelineData.events?.length > 0 && (
              <div className="space-y-2">
                <h4 className="text-xs font-bold font-mono text-brand-400 uppercase">Event Log</h4>
                <div className="max-h-48 overflow-y-auto space-y-1.5">
                  {timelineData.events.map((evt, i) => (
                    <div key={i} className="p-2 bg-black/30 rounded-lg text-xs font-mono flex justify-between">
                      <div>
                        <span className="text-brand-400">{evt.eventType}</span>
                        <span className="text-slate-400 ml-2">{evt.description}</span>
                      </div>
                      <span className="text-slate-600 shrink-0 ml-2">{new Date(evt.createdAt).toLocaleDateString()}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

    </div>
  );
}