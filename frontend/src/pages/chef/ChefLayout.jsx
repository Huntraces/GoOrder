import React from 'react';
import { useChef } from '../../context/ChefContext';
import ChefLogin from './ChefLogin';
import ChefOverview from './ChefOverview';
import ChefRestaurants from './ChefRestaurants';
import ChefSubscriptions from './ChefSubscriptions';
import ChefFeatureFlags from './ChefFeatureFlags';
import ChefPlatformSettings from './ChefPlatformSettings';
import ChefSystemHealth from './ChefSystemHealth';
import ChefSecurityCenter from './ChefSecurityCenter';
import ChefMfaSetupModal from './ChefMfaSetupModal';
import ChefEmergencyLock from './ChefEmergencyLock';

import {
  Shield, LayoutDashboard, Store, CreditCard, Zap, Settings,
  Activity, ShieldAlert, LogOut, Key, UserCheck, AlertOctagon
} from 'lucide-react';

export default function ChefLayout() {
  const { owner, isLoading, activeTab, setActiveTab, logout, showMfaSetupModal, setShowMfaSetupModal } = useChef();

  if (isLoading) {
    return (
      <div className="min-h-screen w-full bg-[#f0e6db] text-[#8b3a20] font-mono flex items-center justify-center text-sm">
        <div className="w-5 h-5 border-2 border-[#8b3a20] border-t-transparent rounded-full animate-spin mr-3" />
        Authenticating Root Control Session...
      </div>
    );
  }

  if (!owner) {
    return <ChefLogin />;
  }

  const NAV_ITEMS = [
    { id: 'overview', label: 'Platform Overview', icon: LayoutDashboard },
    { id: 'restaurants', label: 'Merchants Directory', icon: Store },
    { id: 'subscriptions', label: 'Subscriptions & Revenue', icon: CreditCard },
    { id: 'flags', label: 'Feature Flag Control', icon: Zap },
    { id: 'settings', label: 'Platform Settings', icon: Settings },
    { id: 'health', label: 'Infrastructure Health', icon: Activity },
    { id: 'security', label: 'Security & Audit Logs', icon: ShieldAlert },
    { id: 'emergency', label: '🔴 Emergency Lock', icon: AlertOctagon, danger: true },
  ];

  return (
    <div className="min-h-screen w-full bg-[#f0e6db] text-[#371908] font-sans flex flex-col select-none">

      {/* Top Root Control Header */}
      <header className="bg-[#f8ebdc]/80 border-b border-[#a0522d]/12 px-6 py-3.5 flex items-center justify-between sticky top-0 z-40 backdrop-blur-md">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-[#c0705a]/10 border border-[#8b3a20]/20 flex items-center justify-center text-[#8b3a20] shadow-sm">
            <Shield className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-mono text-sm font-bold text-[#371908] tracking-tight">chef.goorder.in</span>
              <span className="px-1.5 py-0.5 rounded text-[9px] font-mono font-bold bg-[#8b3a20]/10 text-[#8b3a20] border border-[#8b3a20]/20">
                ROOT OWNER
              </span>
            </div>
            <p className="text-[11px] font-mono text-[#643719]/70">Chef of the Code Platform Control Center</p>
          </div>
        </div>

        {/* User profile & actions */}
        <div className="flex items-center gap-4">
          <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white/60 border border-[#a0522d]/12 text-xs font-mono text-[#371908]">
            <UserCheck className="w-3.5 h-3.5 text-emerald-600" />
            <span>{owner.email}</span>
          </div>

          {!owner.isMfaEnabled && (
            <button
              onClick={() => setShowMfaSetupModal(true)}
              className="py-1.5 px-3 rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-850 font-mono text-xs font-semibold flex items-center gap-1.5 hover:bg-amber-500/20 cursor-pointer transition-colors"
            >
              <Key className="w-3.5 h-3.5" />
              <span>Enable MFA</span>
            </button>
          )}

          <button
            onClick={logout}
            title="Revoke Session & Exit"
            className="p-2 rounded-xl bg-red-500/10 border border-red-500/20 text-red-700 hover:bg-red-500/20 cursor-pointer transition-colors"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Navigation Sub-header */}
      <div className="bg-[#faf3ec]/90 border-b border-[#a0522d]/12 px-6 overflow-x-auto">
        <div className="flex gap-1 py-2">
          {NAV_ITEMS.map(item => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`py-2 px-3.5 rounded-xl font-mono text-xs font-semibold flex items-center gap-2 transition-all cursor-pointer whitespace-nowrap ${
                  isActive && item.danger
                    ? 'bg-red-500 text-white shadow-sm'
                    : isActive
                    ? 'bg-[#8b3a20] text-white shadow-sm'
                    : item.danger
                    ? 'text-red-655 hover:text-red-700 hover:bg-red-500/10'
                    : 'text-[#643719]/80 hover:text-[#371908] hover:bg-[#8b3a20]/5'
                }`}
              >
                <Icon className={`w-3.5 h-3.5 ${isActive ? 'text-white' : item.danger ? 'text-red-500' : 'text-[#8b3a20]/70'}`} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Content Area */}
      <main className="flex-1 p-6 max-w-7xl w-full mx-auto">
        {activeTab === 'overview' && <ChefOverview />}
        {activeTab === 'restaurants' && <ChefRestaurants />}
        {activeTab === 'subscriptions' && <ChefSubscriptions />}
        {activeTab === 'flags' && <ChefFeatureFlags />}
        {activeTab === 'settings' && <ChefPlatformSettings />}
        {activeTab === 'health' && <ChefSystemHealth />}
        {activeTab === 'security' && <ChefSecurityCenter />}
        {activeTab === 'emergency' && <ChefEmergencyLock />}
      </main>

      {/* Footer */}
      <footer className="border-t border-[#a0522d]/12 bg-[#faf3ec] py-4 px-6 text-center text-xs font-mono text-[#643719]/60 flex flex-col sm:flex-row justify-between items-center gap-2">
        <div>GoOrder Root SaaS Governance System &copy; {new Date().getFullYear()}</div>
        <div className="flex items-center gap-4">
          <span className="text-[#8b3a20] font-semibold">Subdomain: chef.goorder.in</span>
          <span>Security Protocol: TLS 1.3 / OWASP Level 2</span>
        </div>
      </footer>

      {/* MFA Modal */}
      <ChefMfaSetupModal
        isOpen={showMfaSetupModal}
        onClose={() => setShowMfaSetupModal(false)}
        onSuccess={() => setShowMfaSetupModal(false)}
      />

    </div>
  );
}
