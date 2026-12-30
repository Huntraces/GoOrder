import React, { useState, useEffect } from 'react';
import { chefApi } from '../../lib/chefApi';
import { Settings, ShieldAlert, Mail, Wrench, CheckCircle, AlertTriangle, Save, ToggleLeft } from 'lucide-react';
import ChefStepUpModal from './ChefStepUpModal';

export default function ChefPlatformSettings() {
  const [settings, setSettings] = useState(null);
  const [smtpStatus, setSmtpStatus] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [message, setMessage] = useState('');

  // Form fields
  const [platformName, setPlatformName] = useState('');
  const [supportEmail, setSupportEmail] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [trialDays, setTrialDays] = useState('14');
  const [freeTrialDays, setFreeTrialDays] = useState('3');
  const [retentionDays, setRetentionDays] = useState('30');
  const [isFreePlanEnabled, setIsFreePlanEnabled] = useState(true);
  const [isPaidTrialEnabled, setIsPaidTrialEnabled] = useState(true);
  const [maintenanceMode, setMaintenanceMode] = useState(false);
  const [maintenanceMsg, setMaintenanceMsg] = useState('');

  // Step-up verification modal state
  const [stepUp, setStepUp] = useState({
    isOpen: false,
    actionLabel: '',
    confirmWord: null,
    onSuccess: null,
  });

  const loadSettings = async () => {
    setIsLoading(true);
    try {
      const res = await chefApi.getSettings();
      if (res.success) {
        setSettings(res.settings);
        setSmtpStatus(res.smtpStatus);

        setPlatformName(res.settings.platformName || 'GoOrder SaaS Platform');
        setSupportEmail(res.settings.supportEmail || 'support@goorder.in');
        setCompanyName(res.settings.companyName || 'GoOrder Technologies Inc.');
        setTrialDays(String(res.settings.trialDays || 14));
        setFreeTrialDays(String(res.settings.freeTrialDays || 3));
        setRetentionDays(String(res.settings.retentionDays || 30));
        setIsFreePlanEnabled(Boolean(res.settings.isFreePlanEnabled !== false));
        setIsPaidTrialEnabled(Boolean(res.settings.isPaidTrialEnabled !== false));
        setMaintenanceMode(Boolean(res.settings.maintenanceMode));
        setMaintenanceMsg(res.settings.maintenanceMsg || 'Platform undergoing scheduled maintenance.');
      }
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadSettings();
  }, []);

  const handleSave = (e) => {
    e.preventDefault();
    setMessage('');

    setStepUp({
      isOpen: true,
      actionLabel: 'Update root platform configurations',
      confirmWord: null,
      onSuccess: async (stepUpToken) => {
        setIsSaving(true);
        try {
          const res = await chefApi.updateSettings({
            platformName,
            supportEmail,
            companyName,
            trialDays: Number(trialDays),
            freeTrialDays: Number(freeTrialDays),
            retentionDays: Number(retentionDays),
            isFreePlanEnabled,
            isPaidTrialEnabled,
            maintenanceMode,
            maintenanceMsg,
          }, stepUpToken);

          if (res.success) {
            setMessage('Platform settings updated successfully.');
            setTimeout(() => setMessage(''), 4000);
          }
        } catch (err) {
          alert(err.message || 'Failed to update platform settings');
        } finally {
          setIsSaving(false);
        }
      }
    });
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64 text-brand-500 font-mono text-sm">
        <div className="w-5 h-5 border-2 border-brand-500 border-t-transparent rounded-full animate-spin mr-3" />
        Loading Platform System Configurations...
      </div>
    );
  }

  return (
    <div className="space-y-6">

      {/* Header */}
      <div className="flex justify-between items-center bg-dark-surface p-5 rounded-xl border border-dark-border">
        <div>
          <h2 className="text-base font-bold font-mono text-white uppercase tracking-wider flex items-center gap-2">
            <Settings className="w-5 h-5 text-brand-500" />
            <span>Root Platform Configurations</span>
          </h2>
          <p className="text-xs font-mono text-slate-400 mt-1">
            Global SaaS parameters, SMTP mail server diagnostics, and maintenance mode.
          </p>
        </div>
      </div>

      {message && (
        <div className="p-3.5 rounded-xl bg-brand-950/20 border border-brand-500/30 text-brand-350 text-xs font-mono">
          ✓ {message}
        </div>
      )}

      <form onSubmit={handleSave} className="space-y-6">

        {/* Global Parameters Card */}
        <div className="bg-dark-surface rounded-xl border border-dark-border p-6 space-y-4 shadow-xl">
          <h3 className="text-sm font-bold font-mono text-white uppercase tracking-wider border-b border-dark-border pb-3">
            1. Core SaaS Platform Parameters
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 font-mono text-xs">
            <div className="space-y-1.5">
              <label className="text-slate-400">Platform Brand Title</label>
              <input
                type="text"
                value={platformName}
                onChange={e => setPlatformName(e.target.value)}
                className="w-full py-2.5 px-3 rounded-xl bg-black/40 border border-slate-800 text-white focus:outline-none focus:border-brand-500 transition-colors"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-slate-400">Official Support Email</label>
              <input
                type="email"
                value={supportEmail}
                onChange={e => setSupportEmail(e.target.value)}
                className="w-full py-2.5 px-3 rounded-xl bg-black/40 border border-slate-800 text-white focus:outline-none focus:border-brand-500 transition-colors"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-slate-400">Legal Entity Name</label>
              <input
                type="text"
                value={companyName}
                onChange={e => setCompanyName(e.target.value)}
                className="w-full py-2.5 px-3 rounded-xl bg-black/40 border border-slate-800 text-white focus:outline-none focus:border-brand-500 transition-colors"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-slate-400">14-Day Trial Period (Days)</label>
              <input
                type="number"
                value={trialDays}
                onChange={e => setTrialDays(e.target.value)}
                className="w-full py-2.5 px-3 rounded-xl bg-black/40 border border-slate-800 text-white focus:outline-none focus:border-brand-500 transition-colors"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-slate-400">Free Trial Period (Days)</label>
              <input
                type="number"
                value={freeTrialDays}
                onChange={e => setFreeTrialDays(e.target.value)}
                className="w-full py-2.5 px-3 rounded-xl bg-black/40 border border-slate-800 text-white focus:outline-none focus:border-brand-500 transition-colors"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-slate-400">Data Retention Period (Days)</label>
              <input
                type="number"
                value={retentionDays}
                onChange={e => setRetentionDays(e.target.value)}
                className="w-full py-2.5 px-3 rounded-xl bg-black/40 border border-slate-800 text-white focus:outline-none focus:border-brand-500 transition-colors"
              />
            </div>
          </div>
        </div>

        {/* Subscription Controls Card */}
        <div className="bg-dark-surface rounded-xl border border-dark-border p-6 space-y-4 shadow-xl">
          <h3 className="text-sm font-bold font-mono text-white uppercase tracking-wider border-b border-dark-border pb-3 flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-amber-400" />
            <span>2. Subscription & Trial Controls</span>
          </h3>

          <div className="space-y-4 font-mono text-xs">
            <div className="flex items-center gap-3">
              <input
                type="checkbox"
                id="free-plan"
                checked={isFreePlanEnabled}
                onChange={e => setIsFreePlanEnabled(e.target.checked)}
                className="w-4 h-4 accent-brand-500 cursor-pointer"
              />
              <label htmlFor="free-plan" className="text-sm font-bold text-white cursor-pointer">
                Enable Free Plan (3-Day Trial)
              </label>
            </div>

            {!isFreePlanEnabled && (
              <div className="p-3 bg-red-950/40 border border-red-500/30 text-red-400 text-xs rounded-xl flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>Free Plan is disabled. New registrations via "Get Started" will be blocked.</span>
              </div>
            )}

            <div className="flex items-center gap-3">
              <input
                type="checkbox"
                id="paid-trial"
                checked={isPaidTrialEnabled}
                onChange={e => setIsPaidTrialEnabled(e.target.checked)}
                className="w-4 h-4 accent-brand-500 cursor-pointer"
              />
              <label htmlFor="paid-trial" className="text-sm font-bold text-white cursor-pointer">
                Enable 14-Day Free Trial
              </label>
            </div>

            {!isPaidTrialEnabled && (
              <div className="p-3 bg-amber-950/40 border border-amber-500/30 text-amber-400 text-xs rounded-xl flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>14-Day Trial is disabled. "Start Free Trial" signups will be blocked.</span>
              </div>
            )}

            <div className="p-3 bg-brand-950/20 border border-brand-500/20 text-brand-350 text-xs rounded-xl">
              Current configuration: Free Plan = {isFreePlanEnabled ? 'Enabled' : 'Disabled'}, 
              14-Day Trial = {isPaidTrialEnabled ? 'Enabled' : 'Disabled'},
              Retention = {retentionDays} days after expiry
            </div>
          </div>
        </div>

        {/* SMTP Status Diagnostics Card */}
        <div className="bg-dark-surface rounded-xl border border-dark-border p-6 space-y-4 shadow-xl">
          <h3 className="text-sm font-bold font-mono text-white uppercase tracking-wider border-b border-dark-border pb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Mail className="w-4 h-4 text-brand-500" />
              <span>3. SMTP Mail Gateway Diagnostics</span>
            </div>
            {smtpStatus?.ok ? (
              <span className="px-2.5 py-0.5 rounded text-[11px] font-mono bg-emerald-950 border border-emerald-500/40 text-emerald-450 flex items-center gap-1">
                <CheckCircle className="w-3 h-3" /> SMTP Online
              </span>
            ) : (
              <span className="px-2.5 py-0.5 rounded text-[11px] font-mono bg-red-950 border border-red-500/40 text-red-400 flex items-center gap-1">
                <AlertTriangle className="w-3 h-3" /> SMTP Disconnected
              </span>
            )}
          </h3>

          <p className="text-xs font-mono text-slate-400">
            Current SMTP configuration status used for OTP and transactional emails:
          </p>

          <div className="p-4 bg-black/40 rounded-xl border border-slate-800 font-mono text-xs text-slate-350 space-y-1">
            <div>SMTP Host Service: Gmail SMTP Relay</div>
            <div>Verification Status: {smtpStatus?.ok ? 'Connected & Authenticated' : `Error: ${smtpStatus?.error}`}</div>
          </div>
        </div>

        {/* Maintenance Mode Card */}
        <div className="bg-dark-surface rounded-xl border border-dark-border p-6 space-y-4 shadow-xl">
            <h3 className="text-sm font-bold font-mono text-white uppercase tracking-wider border-b border-dark-border pb-3 flex items-center gap-2">
            <Wrench className="w-4 h-4 text-amber-400" />
            <span>4. Platform Maintenance Mode Control</span>
          </h3>

          <div className="space-y-4 font-mono text-xs">
            <div className="flex items-center gap-3">
              <input
                type="checkbox"
                id="m-mode"
                checked={maintenanceMode}
                onChange={e => setMaintenanceMode(e.target.checked)}
                className="w-4 h-4 accent-brand-500 cursor-pointer"
              />
              <label htmlFor="m-mode" className="text-sm font-bold text-white cursor-pointer">
                Enable Maintenance Mode Platform-Wide
              </label>
            </div>

            {maintenanceMode && (
              <div className="p-3 bg-amber-950/40 border border-amber-500/30 text-amber-350 text-xs rounded-xl flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>Enabling Maintenance Mode restricts non-owner access to restaurant dashboards.</span>
              </div>
            )}

            <div className="space-y-1.5">
              <label className="text-slate-400">Maintenance Notice Message</label>
              <input
                type="text"
                value={maintenanceMsg}
                onChange={e => setMaintenanceMsg(e.target.value)}
                className="w-full py-2.5 px-3 rounded-xl bg-black/40 border border-slate-800 text-white focus:outline-none focus:border-brand-500 transition-colors"
              />
            </div>
          </div>
        </div>

        {/* Save button */}
        <div className="flex justify-end">
          <button
            type="submit"
            disabled={isSaving}
            className="py-3 px-6 rounded-xl bg-brand-500 hover:bg-brand-600 font-mono text-xs font-semibold text-white flex items-center gap-2 cursor-pointer shadow-lg shadow-brand-950/20 transition-all"
          >
            <Save className="w-4 h-4" />
            <span>{isSaving ? 'Persisting Changes...' : 'Save Configurations'}</span>
          </button>
        </div>

      </form>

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
