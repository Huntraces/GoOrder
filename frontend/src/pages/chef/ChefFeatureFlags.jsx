import React, { useState, useEffect } from 'react';
import { chefApi } from '../../lib/chefApi';
import { Zap, ToggleLeft, ToggleRight, Plus, Layers, CheckCircle2, AlertCircle } from 'lucide-react';
import ChefStepUpModal from './ChefStepUpModal';

export default function ChefFeatureFlags() {
  const [flags, setFlags] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);

  // New Flag Form
  const [key, setKey] = useState('');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('core');

  // Step-up authentication overlay state
  const [stepUp, setStepUp] = useState({
    isOpen: false,
    actionLabel: '',
    confirmWord: null,
    onSuccess: null,
  });

  const loadFlags = async () => {
    setIsLoading(true);
    try {
      const res = await chefApi.getFeatureFlags();
      if (res.success) {
        setFlags(res.flags);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadFlags();
  }, []);

  const handleToggle = (flagKey, currentState) => {
    const nextState = !currentState;
    setStepUp({
      isOpen: true,
      actionLabel: `Toggle flag '${flagKey}' to ${nextState ? 'ENABLED' : 'DISABLED'}`,
      confirmWord: null,
      onSuccess: async (stepUpToken) => {
        try {
          await chefApi.toggleFeatureFlag(flagKey, nextState, stepUpToken);
          await loadFlags();
        } catch (err) {
          alert(err.message || 'Failed to toggle feature flag');
        }
      }
    });
  };

  const handleCreateFlag = (e) => {
    e.preventDefault();
    if (!key || !name) return;

    setStepUp({
      isOpen: true,
      actionLabel: `Register new feature flag: '${key}'`,
      confirmWord: null,
      onSuccess: async (stepUpToken) => {
        try {
          await chefApi.createFeatureFlag({ key, name, description, category }, stepUpToken);
          setShowModal(false);
          setKey('');
          setName('');
          setDescription('');
          await loadFlags();
        } catch (err) {
          alert(err.message || 'Failed to create feature flag');
        }
      }
    });
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64 text-[#8b3a20] font-mono text-sm">
        <div className="w-5 h-5 border-2 border-[#8b3a20] border-t-transparent rounded-full animate-spin mr-3" />
        Loading Platform Feature Toggles...
      </div>
    );
  }

  return (
    <div className="space-y-6">

      {/* Header */}
      <div className="flex justify-between items-center bg-white p-5 rounded-xl border border-[#a0522d]/10 shadow-sm">
        <div>
          <h2 className="text-base font-bold font-mono text-[#371908] uppercase tracking-wider flex items-center gap-2">
            <Zap className="w-5 h-5 text-[#8b3a20]" />
            <span>Platform Feature Flags Engine</span>
          </h2>
          <p className="text-xs font-mono text-slate-500 mt-1">
            Enable or disable major features platform-wide without code deployment.
          </p>
        </div>

        <button
          onClick={() => setShowModal(true)}
          className="py-2.5 px-4 rounded-xl bg-[#8b3a20] hover:bg-[#8b3a20]/90 font-mono text-xs font-semibold text-white flex items-center gap-2 cursor-pointer shadow-sm transition-all"
        >
          <Plus className="w-4 h-4" />
          <span>New Feature Flag</span>
        </button>
      </div>

      {/* Flags List Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {flags.map(flag => (
          <div
            key={flag.key}
            className={`p-5 rounded-xl border transition-all ${
              flag.isEnabled
                ? 'bg-white border-[#8b3a20]/20 shadow-sm'
                : 'bg-white/60 border-slate-200 opacity-70'
            }`}
          >
            <div className="flex justify-between items-start mb-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-bold font-mono text-[#371908]">{flag.name}</span>
                  <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-slate-50 border border-slate-200 text-slate-500">
                    {flag.category}
                  </span>
                </div>
                <div className="font-mono text-xs text-[#8c3c20] font-semibold mt-0.5">{flag.key}</div>
              </div>

              <button
                onClick={() => handleToggle(flag.key, flag.isEnabled)}
                className="cursor-pointer text-slate-400 hover:text-slate-600 transition-colors"
              >
                {flag.isEnabled ? (
                  <ToggleRight className="w-8 h-8 text-[#8b3a20]" />
                ) : (
                  <ToggleLeft className="w-8 h-8 text-slate-350" />
                )}
              </button>
            </div>

            <p className="text-xs font-mono text-slate-550 leading-relaxed mb-3">
              {flag.description || 'No description provided.'}
            </p>

            <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-[11px] font-mono">
              <span className={flag.isEnabled ? 'text-emerald-600 font-bold' : 'text-slate-400'}>
                {flag.isEnabled ? '● LIVE (ENABLED)' : '○ DISABLED'}
              </span>
              <span className="text-slate-400 font-semibold">Updated: {new Date(flag.updatedAt).toLocaleDateString()}</span>
            </div>
          </div>
        ))}
      </div>

      {/* New Flag Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-md">
          <div className="w-full max-w-md bg-white border border-[#a0522d]/15 rounded-2xl p-6 space-y-4 shadow-xl text-[#371908]">
            <h3 className="text-base font-bold font-mono text-[#371908] uppercase tracking-wider">Register New Feature Flag</h3>

            <form onSubmit={handleCreateFlag} className="space-y-4">
              <div className="space-y-1">
                <label className="text-xs font-mono text-slate-500">Flag Key (Unique Identifier)</label>
                <input
                  type="text"
                  required
                  value={key}
                  onChange={e => setKey(e.target.value)}
                  placeholder="e.g. ai_inventory_forecast"
                  className="w-full py-2.5 px-3 rounded-xl bg-white border border-slate-300 text-xs font-mono text-[#371908] focus:outline-none focus:border-[#8b3a20]"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-mono text-slate-500">Feature Name</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={e => setName(e.target.value)}
                  placeholder="e.g. AI Inventory Forecasting"
                  className="w-full py-2.5 px-3 rounded-xl bg-white border border-slate-300 text-xs font-mono text-[#371908] focus:outline-none focus:border-[#8b3a20]"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-mono text-slate-500">Category</label>
                <select
                  value={category}
                  onChange={e => setCategory(e.target.value)}
                  className="w-full py-2.5 px-3 rounded-xl bg-white border border-slate-300 text-xs font-mono text-[#371908] focus:outline-none focus:border-[#8b3a20] cursor-pointer"
                >
                  <option value="core">Core System</option>
                  <option value="finance">Finance & Payments</option>
                  <option value="ai">Artificial Intelligence</option>
                  <option value="hardware">Hardware & Printers</option>
                  <option value="experimental">Experimental Beta</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-mono text-slate-500">Description</label>
                <textarea
                  value={description}
                  onChange={e => setDescription(e.target.value)}
                  placeholder="Short explanation of what this flag controls..."
                  className="w-full py-2.5 px-3 rounded-xl bg-white border border-slate-300 text-xs font-mono text-[#371908] focus:outline-none focus:border-[#8b3a20]"
                />
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="flex-1 py-2.5 rounded-xl border border-slate-300 font-mono text-xs text-[#643719] hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 rounded-xl bg-[#8b3a20] hover:bg-[#8b3a20]/90 font-mono text-xs font-semibold text-white transition-all cursor-pointer"
                >
                  Create Flag
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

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
