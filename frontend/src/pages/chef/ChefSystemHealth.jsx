import React, { useState, useEffect } from 'react';
import { chefApi } from '../../lib/chefApi';
import { Cpu, HardDrive, Database, RefreshCw, Zap, Server, Activity } from 'lucide-react';

export default function ChefSystemHealth() {
  const [health, setHealth] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [lastRefreshed, setLastRefreshed] = useState(null);

  const loadHealth = async () => {
    setIsLoading(true);
    try {
      const res = await chefApi.getHealth();
      if (res.success) {
        setHealth(res.health);
        setLastRefreshed(new Date());
      }
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadHealth();
    const interval = setInterval(loadHealth, 10000);
    return () => clearInterval(interval);
  }, []);

  if (isLoading && !health) {
    return (
      <div className="flex items-center justify-center h-64 text-brand-500 font-mono text-sm">
        <div className="w-5 h-5 border-2 border-brand-500 border-t-transparent rounded-full animate-spin mr-3" />
        Performing Real-Time System Health Diagnostics...
      </div>
    );
  }

  const mem = health?.memory || {};
  const cpu = health?.cpu || {};

  return (
    <div className="space-y-6">

      {/* Header */}
      <div className="flex justify-between items-center bg-dark-surface p-5 rounded-xl border border-dark-border">
        <div>
          <h2 className="text-base font-bold font-mono text-white uppercase tracking-wider flex items-center gap-2">
            <Activity className="w-5 h-5 text-brand-500" />
            <span>Platform Infrastructure Diagnostics</span>
          </h2>
          <p className="text-xs font-mono text-slate-400 mt-1">
            Real-time Node.js runtime memory gauges, database query latency, and host CPU load.
          </p>
        </div>

        <button
          onClick={loadHealth}
          className="py-2 px-3 rounded-lg border border-slate-800 bg-black/40 text-xs font-mono text-brand-500 hover:text-white flex items-center gap-1.5 cursor-pointer transition-colors"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Auto-Ping (10s)</span>
        </button>
      </div>

      {/* Health Status Metric Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">

        <div className="p-5 rounded-xl bg-dark-surface border border-dark-border font-mono space-y-2">
          <div className="flex justify-between items-center text-xs text-slate-400 uppercase">
            <span>Database Response Ping</span>
            <Database className="w-4 h-4 text-emerald-450" />
          </div>
          <div className="text-2xl font-bold text-emerald-455">{health?.dbLatencyMs} ms</div>
          <div className="text-[11px] text-slate-400">PostgreSQL (Neon Cloud DB)</div>
        </div>

        <div className="p-5 rounded-xl bg-dark-surface border border-dark-border font-mono space-y-2">
          <div className="flex justify-between items-center text-xs text-slate-400 uppercase">
            <span>Process RSS Memory</span>
            <HardDrive className="w-4 h-4 text-brand-500" />
          </div>
          <div className="text-2xl font-bold text-white">{mem.rssMb} MB</div>
          <div className="text-[11px] text-slate-400">Heap Used: {mem.heapUsedMb} MB / {mem.heapTotalMb} MB</div>
        </div>

        <div className="p-5 rounded-xl bg-dark-surface border border-dark-border font-mono space-y-2">
          <div className="flex justify-between items-center text-xs text-slate-400 uppercase">
            <span>Process Uptime</span>
            <Server className="w-4 h-4 text-purple-400" />
          </div>
          <div className="text-2xl font-bold text-white">{Math.floor((health?.uptimeSeconds || 0) / 60)} min</div>
          <div className="text-[11px] text-slate-400">Node Runtime: {health?.nodeVersion}</div>
        </div>

      </div>

      {/* System gauges */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">

        {/* Memory Details */}
        <div className="p-5 bg-dark-surface rounded-xl border border-dark-border space-y-4 font-mono">
          <h3 className="text-sm font-bold text-white uppercase tracking-wider border-b border-dark-border pb-3 flex items-center gap-2">
            <HardDrive className="w-4 h-4 text-brand-500" />
            <span>Node Memory Breakdown</span>
          </h3>

          <div className="space-y-4 text-xs">
            <div>
              <div className="flex justify-between text-slate-350 mb-1">
                <span>Heap Allocated Usage</span>
                <span className="text-brand-500 font-bold">{Math.round((mem.heapUsedMb / mem.heapTotalMb) * 105) || 0}%</span>
              </div>
              <div className="w-full h-2 rounded-full bg-slate-900 overflow-hidden">
                <div className="h-full bg-brand-500 rounded-full" style={{ width: `${(mem.heapUsedMb / mem.heapTotalMb) * 100}%` }} />
              </div>
            </div>

            <div>
              <div className="flex justify-between text-slate-350 mb-1">
                <span>System Memory Free</span>
                <span className="text-emerald-450 font-bold">{Math.round((mem.systemFreeMb / mem.systemTotalMb) * 100)}%</span>
              </div>
              <div className="w-full h-2 rounded-full bg-slate-900 overflow-hidden">
                <div className="h-full bg-emerald-550 rounded-full" style={{ width: `${(mem.systemFreeMb / mem.systemTotalMb) * 100}%` }} />
              </div>
            </div>
          </div>
        </div>

        {/* CPU Details */}
        <div className="p-5 bg-dark-surface rounded-xl border border-dark-border space-y-4 font-mono">
          <h3 className="text-sm font-bold text-white uppercase tracking-wider border-b border-dark-border pb-3 flex items-center gap-2">
            <Cpu className="w-4 h-4 text-purple-400" />
            <span>Host CPU Topology</span>
          </h3>

          <div className="space-y-2 text-xs text-slate-300">
            <div>Processor Model: <span className="text-white font-semibold">{cpu.model}</span></div>
            <div>Active CPU Cores: <span className="text-brand-500 font-bold">{cpu.cores} Cores</span></div>
            <div>Load Averages: <span className="text-slate-400">{cpu.loadAvg?.join(', ')}</span></div>
          </div>
        </div>

      </div>

    </div>
  );
}
