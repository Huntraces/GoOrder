import React, { useState, useEffect } from 'react';
import {
  Shield, AlertTriangle, Lock, Power, CreditCard, RefreshCcw,
  Database, Zap, Users, CheckCircle, XCircle, Loader
} from 'lucide-react';
import { chefGet, chefPost } from '../../lib/chefApi';
import ChefStepUpModal from './ChefStepUpModal';

const LOCK_ACTIONS = [
  {
    id: 'logout_all',
    icon: Users,
    label: 'Revoke All Sessions',
    description: 'Immediately invalidate every active owner session across all devices and browsers.',
    color: 'amber',
    confirmWord: 'REVOKE',
  },
  {
    id: 'maintenance',
    icon: Power,
    label: 'Enable Maintenance Mode',
    description: 'Take the entire GoOrder platform offline for all customers and merchants instantly.',
    color: 'orange',
    confirmWord: 'MAINTENANCE',
  },
  {
    id: 'freeze_payments',
    icon: CreditCard,
    label: 'Freeze All Payments',
    description: 'Immediately halt all payment processing across every merchant account.',
    color: 'red',
    confirmWord: 'FREEZE',
  },
  {
    id: 'freeze_subscriptions',
    icon: Zap,
    label: 'Freeze All Subscriptions',
    description: 'Suspend all subscription operations — renewals, activations, and new signups.',
    color: 'red',
    confirmWord: 'FREEZE',
  },
  {
    id: 'full_lockdown',
    icon: Shield,
    label: '🔴 ACTIVATE FULL EMERGENCY LOCKDOWN',
    description: 'Maximum security response. Revokes all sessions, enables maintenance mode, freezes payments and subscriptions simultaneously. Cannot be undone without re-authentication.',
    color: 'red',
    confirmWord: 'LOCKDOWN',
    danger: true,
    isPrimary: true,
  },
];

const COLOR_MAP = {
  amber: { bg: 'bg-amber-950/20', border: 'border-amber-900/40', icon: 'text-amber-400', badge: 'text-amber-300 bg-amber-950 border-amber-800' },
  orange: { bg: 'bg-orange-950/20', border: 'border-orange-900/40', icon: 'text-orange-400', badge: 'text-orange-300 bg-orange-950 border-orange-800' },
  red:    { bg: 'bg-red-950/20',    border: 'border-red-900/40',    icon: 'text-red-400',    badge: 'text-red-300 bg-red-950 border-red-800' },
};

export default function ChefEmergencyLock() {
  const [platformStatus, setPlatformStatus] = useState(null);
  const [loading, setLoading] = useState(true);
  const [stepUpModal, setStepUpModal] = useState({ isOpen: false, action: null });
  const [actionLoading, setActionLoading] = useState('');
  const [results, setResults] = useState({});

  async function fetchStatus() {
    try {
      const data = await chefGet('/settings');
      setPlatformStatus(data.settings);
    } catch (_) {}
    setLoading(false);
  }

  useEffect(() => { fetchStatus(); }, []);

  function triggerAction(action) {
    setStepUpModal({ isOpen: true, action });
  }

  async function executeAction(action, stepUpToken) {
    setActionLoading(action.id);
    setResults(r => ({ ...r, [action.id]: null }));

    try {
      if (action.id === 'full_lockdown') {
        await chefPost('/security/emergency-lock', {}, stepUpToken);
        setResults(r => ({ ...r, [action.id]: { ok: true, message: 'Emergency lockdown activated. All sessions revoked.' } }));
        fetchStatus();
        return;
      }

      if (action.id === 'logout_all') {
        await chefPost('/auth/revoke-all-sessions', {});
        setResults(r => ({ ...r, [action.id]: { ok: true, message: 'All sessions revoked.' } }));
        return;
      }

      if (action.id === 'maintenance') {
        await chefPost('/security/emergency-lockdown', { enable: true }, stepUpToken);
        setResults(r => ({ ...r, [action.id]: { ok: true, message: 'Maintenance mode enabled.' } }));
        fetchStatus();
        return;
      }

      if (action.id === 'freeze_payments' || action.id === 'freeze_subscriptions') {
        const field = action.id === 'freeze_payments' ? 'isPaymentsFrozen' : 'isSubscriptionsFrozen';
        await chefPost('/settings', { [field === 'isPaymentsFrozen' ? 'isPaymentsFrozen' : 'isSubscriptionsFrozen']: true }, stepUpToken);
        setResults(r => ({ ...r, [action.id]: { ok: true, message: `${action.id === 'freeze_payments' ? 'Payments' : 'Subscriptions'} frozen.` } }));
        fetchStatus();
        return;
      }
    } catch (err) {
      setResults(r => ({ ...r, [action.id]: { ok: false, message: err.message || 'Action failed' } }));
    } finally {
      setActionLoading('');
    }
  }

  const currentAction = stepUpModal.action;

  return (
    <div className="space-y-6">
      {/* Title */}
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-red-950/80 border border-red-700/50 flex items-center justify-center">
          <Shield className="w-5 h-5 text-red-400" />
        </div>
        <div>
          <h2 className="text-white font-bold text-lg">Emergency Security Lock</h2>
          <p className="text-slate-500 text-xs font-mono">All actions require step-up authentication and are permanently logged.</p>
        </div>
      </div>

      {/* Platform Status Bar */}
      {!loading && platformStatus && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { label: 'Maintenance Mode', value: platformStatus.maintenanceMode, onColor: 'text-red-400', offColor: 'text-emerald-400' },
            { label: 'Payments',         value: platformStatus.isPaymentsFrozen,       onLabel: 'Frozen', offLabel: 'Active', onColor: 'text-red-400', offColor: 'text-emerald-400' },
            { label: 'Subscriptions',    value: platformStatus.isSubscriptionsFrozen,  onLabel: 'Frozen', offLabel: 'Active', onColor: 'text-red-400', offColor: 'text-emerald-400' },
            { label: 'Platform Status',  value: platformStatus.maintenanceMode, onLabel: 'OFFLINE', offLabel: 'ONLINE', onColor: 'text-red-400', offColor: 'text-emerald-400' },
          ].map((item, i) => (
            <div key={i} className="bg-[#0b1120] rounded-xl border border-slate-800 p-3">
              <p className="text-slate-500 font-mono text-[10px] uppercase tracking-widest mb-1">{item.label}</p>
              <span className={`font-mono text-sm font-bold ${item.value ? item.onColor : item.offColor}`}>
                {item.value ? (item.onLabel || 'ENABLED') : (item.offLabel || 'DISABLED')}
              </span>
            </div>
          ))}
        </div>
      )}

      {/* Action Cards */}
      <div className="space-y-3">
        {LOCK_ACTIONS.map(action => {
          const Icon = action.icon;
          const colors = COLOR_MAP[action.color] || COLOR_MAP.red;
          const result = results[action.id];
          const isRunning = actionLoading === action.id;

          return (
            <div
              key={action.id}
              className={`rounded-xl border p-5 ${
                action.isPrimary
                  ? 'bg-red-950/30 border-red-700/60 shadow-lg shadow-red-950/30'
                  : `${colors.bg} ${colors.border}`
              }`}
            >
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-start gap-3 flex-1">
                  <div className={`w-9 h-9 rounded-xl flex items-center justify-center mt-0.5 ${
                    action.isPrimary ? 'bg-red-900/60 border border-red-700' : `bg-[#0b1120] border ${colors.border}`
                  }`}>
                    <Icon className={`w-4 h-4 ${action.isPrimary ? 'text-red-300' : colors.icon}`} />
                  </div>
                  <div className="flex-1">
                    <p className={`font-semibold text-sm ${action.isPrimary ? 'text-red-200' : 'text-white'}`}>
                      {action.label}
                    </p>
                    <p className="text-slate-400 text-xs mt-1 leading-relaxed">{action.description}</p>

                    {result && (
                      <div className={`mt-2 flex items-center gap-2 text-xs font-mono ${result.ok ? 'text-emerald-400' : 'text-red-400'}`}>
                        {result.ok
                          ? <><CheckCircle className="w-3.5 h-3.5" /> {result.message}</>
                          : <><XCircle className="w-3.5 h-3.5" /> {result.message}</>
                        }
                      </div>
                    )}
                  </div>
                </div>

                <button
                  onClick={() => triggerAction(action)}
                  disabled={isRunning}
                  className={`px-4 py-2 rounded-xl font-mono text-xs font-bold flex items-center gap-2 transition-all cursor-pointer whitespace-nowrap ${
                    action.isPrimary
                      ? 'bg-red-600 hover:bg-red-500 text-white border border-red-500'
                      : 'bg-red-950/60 hover:bg-red-900 text-red-300 border border-red-800/60'
                  } disabled:opacity-60 disabled:cursor-not-allowed`}
                >
                  {isRunning
                    ? <><Loader className="w-3.5 h-3.5 animate-spin" /> Running...</>
                    : <><Lock className="w-3.5 h-3.5" /> Execute</>
                  }
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Warning Notice */}
      <div className="flex items-start gap-3 p-4 rounded-xl bg-slate-900/50 border border-slate-800">
        <AlertTriangle className="w-4 h-4 text-amber-400 mt-0.5 flex-shrink-0" />
        <p className="text-slate-500 text-xs leading-relaxed font-mono">
          All actions on this page are <strong className="text-slate-300">cryptographically logged</strong> and are
          permanently stored in the immutable audit trail. Step-up tokens expire in 3 minutes and cannot be replayed.
          Email alerts are dispatched to <strong className="text-slate-300">{process?.env?.OWNER_EMAIL || 'chef@goorder.in'}</strong> for every operation.
        </p>
      </div>

      {/* Step-Up Modal */}
      {currentAction && (
        <ChefStepUpModal
          isOpen={stepUpModal.isOpen}
          onClose={() => setStepUpModal({ isOpen: false, action: null })}
          onSuccess={token => {
            setStepUpModal({ isOpen: false, action: null });
            executeAction(currentAction, token);
          }}
          actionLabel={currentAction.label}
          confirmWord={currentAction.confirmWord}
          danger={currentAction.danger ?? true}
        />
      )}
    </div>
  );
}
