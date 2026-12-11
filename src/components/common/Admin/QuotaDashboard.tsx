import React, { useState, useEffect } from 'react';
import { 
  Activity, 
  Database, 
  AlertTriangle, 
  CheckCircle2, 
  RefreshCw, 
  Trash2, 
  ShieldAlert, 
  Gauge, 
  Server,
  TriangleAlert,
  Circle,
} from 'lucide-react';
import { motion } from 'motion/react';
import { 
  getQuotaMetrics, 
  subscribeQuotaMetrics, 
  resetQuotaMetrics, 
  resetQuotaExhaustedFlag,
  QuotaMetrics
} from '../../../services/quotaTracker';
import { useLanguage, formatStr } from '../../../lib/i18n';

export function QuotaDashboard() {
  const { t } = useLanguage();
  const [metrics, setMetrics] = useState<QuotaMetrics>(getQuotaMetrics());
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  useEffect(() => {
    const unsub = subscribeQuotaMetrics((updated) => {
      setMetrics(updated);
    });
    return () => unsub();
  }, []);

  const handleResetMetrics = () => {
    if (window.confirm(t.quota_confirmReset)) {
      resetQuotaMetrics();
      setActionSuccess(t.quota_resetSuccess);
      setTimeout(() => setActionSuccess(null), 3000);
    }
  };

  const handleClearExhaustedFlag = () => {
    resetQuotaExhaustedFlag();
    setActionSuccess(t.quota_flagCleared);
    setTimeout(() => setActionSuccess(null), 3000);
  };

  // Calculations for the 4 real-time quotas
  const writePercent = Math.min(100, Math.round((metrics.d1WritesToday / metrics.d1WritesLimit) * 100));
  const readPercent = Math.min(100, Math.round((metrics.d1ReadsToday / metrics.d1ReadsLimit) * 100));
  const deletePercent = Math.min(100, Math.round((metrics.d1DeletesToday / metrics.d1DeletesLimit) * 100));

  // Determine Overall Health State
  let healthState: 'optimal' | 'warning' | 'critical' | 'exhausted' = 'optimal';
  if (metrics.isQuotaExhausted) {
    healthState = 'exhausted';
  } else if (writePercent >= 80 || readPercent >= 80 || deletePercent >= 80) {
    healthState = 'critical';
  } else if (writePercent > 60 || readPercent > 60 || deletePercent > 60) {
    healthState = 'warning';
  }

  return (
    <div className="space-y-6 w-full text-slate-100 font-sans">
      
      {/* Top Header & Reset Control */}
      <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4 bg-slate-900/80 p-5 rounded-3xl border border-slate-800 shadow-xl backdrop-blur-xl">
        <div className="flex items-center gap-4">
          <div className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 border shadow-lg ${
            healthState === 'exhausted'
              ? 'bg-red-500/20 border-red-500/40 text-red-400 animate-pulse'
              : healthState === 'critical'
              ? 'bg-amber-500/20 border-amber-500/50 text-amber-400'
              : healthState === 'warning'
              ? 'bg-yellow-500/20 border-yellow-500/40 text-yellow-400'
              : 'bg-emerald-500/20 border-emerald-500/40 text-emerald-400'
          }`}>
            <Gauge className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-xl font-black uppercase tracking-wider text-white">{t.quota_title}</h2>
              <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-widest border inline-flex items-center gap-1 ${
                healthState === 'exhausted'
                  ? 'bg-red-500/20 text-red-300 border-red-500/40 animate-pulse'
                  : healthState === 'critical'
                  ? 'bg-amber-500/20 text-amber-300 border-amber-500/50 animate-pulse'
                  : healthState === 'warning'
                  ? 'bg-yellow-500/20 text-yellow-300 border-yellow-500/40'
                  : 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
              }`}>
                {healthState === 'exhausted' && (<><TriangleAlert className="w-3 h-3" /> {t.quota_healthExhausted}</>)}
                {healthState === 'critical' && (<><TriangleAlert className="w-3 h-3" /> {t.quota_healthCritical}</>)}
                {healthState === 'warning' && (<><Circle className="w-3 h-3 text-yellow-400" fill="currentColor" /> {t.quota_healthWarning}</>)}
                {healthState === 'optimal' && (<><Circle className="w-3 h-3 text-emerald-400" fill="currentColor" /> {t.quota_healthNormal}</>)}
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-1">
              {t.quota_subtitle}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 self-end lg:self-auto">
          <button
            onClick={handleResetMetrics}
            className="px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer"
            title={t.quota_resetCountersTitle}
          >
            <Trash2 className="w-3.5 h-3.5" /> {t.quota_resetCounters}
          </button>
          {metrics.isQuotaExhausted && (
            <button
              onClick={handleClearExhaustedFlag}
              className="px-3.5 py-2 bg-red-600/20 hover:bg-red-600/30 text-red-300 border border-red-500/40 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" /> {t.quota_clearFlag}
            </button>
          )}
        </div>
      </div>

      {actionSuccess && (
        <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="p-3 bg-emerald-950/40 border border-emerald-800/40 text-emerald-300 text-xs font-bold rounded-2xl flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          <span>{actionSuccess}</span>
        </motion.div>
      )}

      {/* 3 Real-Time Quota Progress Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        
        {/* 1. D1 Writes Card */}
        <div className={`bg-slate-900/60 p-5 rounded-3xl flex flex-col justify-between shadow-lg relative overflow-hidden transition-all duration-300 ${
          writePercent >= 80 
            ? 'border-2 border-amber-500/80 shadow-[0_0_20px_rgba(245,158,11,0.25)]' 
            : 'border border-slate-800'
        }`}>
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-black uppercase text-indigo-400 tracking-wider flex items-center gap-1.5">
              <Database className="w-4 h-4 text-indigo-400" /> {t.quota_d1Writes}
            </span>
            <span className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded-full border ${
              writePercent >= 80 ? 'bg-amber-500/20 text-amber-300 border-amber-500/50 animate-pulse' : 'bg-indigo-500/20 text-indigo-300 border-indigo-500/30'
            }`}>
              {writePercent >= 80 ? (<span className="inline-flex items-center gap-1"><TriangleAlert className="w-3 h-3" />{formatStr(t.quota_alertPercent, { percent: writePercent })}</span>) : `${writePercent}%`}
            </span>
          </div>

          <div className="my-2">
            <div className="flex items-baseline justify-between gap-1">
              <div>
                <span className="text-2xl font-black text-white font-mono">{metrics.d1WritesToday.toLocaleString()}</span>
                <span className="text-xs font-bold text-slate-500 font-mono ml-1">/ {metrics.d1WritesLimit.toLocaleString()}</span>
              </div>
              {writePercent >= 80 && (
                <span className="text-[10px] font-bold text-amber-400 flex items-center gap-1 bg-amber-500/10 px-2 py-0.5 rounded-lg border border-amber-500/30">
                  <AlertTriangle className="w-3 h-3" /> {t.quota_warning80}
                </span>
              )}
            </div>
            
            {/* Real Progress Bar */}
            <div className="w-full bg-slate-950 h-3 rounded-full mt-3 overflow-hidden border border-slate-800 relative">
              <div 
                className={`h-full transition-all duration-500 rounded-full ${
                  writePercent >= 80 ? 'bg-gradient-to-r from-amber-500 to-red-500 animate-pulse' : 'bg-gradient-to-r from-indigo-500 to-purple-500'
                }`}
                style={{ width: `${Math.max(0, writePercent)}%` }}
              />
            </div>
          </div>

          <div className="mt-3 pt-3 border-t border-slate-800/80 flex items-center justify-between text-[10px] text-slate-400 font-bold">
            <span className="flex items-center gap-1">
              <Activity className="w-3 h-3 text-emerald-400" /> {formatStr(t.quota_opsPerMin, { count: metrics.writesLastMinute })}
            </span>
            <span>{formatStr(t.quota_limitPerDay, { limit: '20,000' })}</span>
          </div>
        </div>

        {/* 2. D1 Reads Card */}
        <div className={`bg-slate-900/60 p-5 rounded-3xl flex flex-col justify-between shadow-lg relative overflow-hidden transition-all duration-300 ${
          readPercent >= 80 
            ? 'border-2 border-amber-500/80 shadow-[0_0_20px_rgba(245,158,11,0.25)]' 
            : 'border border-slate-800'
        }`}>
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-black uppercase text-cyan-400 tracking-wider flex items-center gap-1.5">
              <Server className="w-4 h-4 text-cyan-400" /> {t.quota_d1Reads}
            </span>
            <span className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded-full border ${
              readPercent >= 80 ? 'bg-amber-500/20 text-amber-300 border-amber-500/50 animate-pulse' : 'bg-cyan-500/20 text-cyan-300 border-cyan-500/30'
            }`}>
              {readPercent >= 80 ? (<span className="inline-flex items-center gap-1"><TriangleAlert className="w-3 h-3" />{formatStr(t.quota_alertPercent, { percent: readPercent })}</span>) : `${readPercent}%`}
            </span>
          </div>

          <div className="my-2">
            <div className="flex items-baseline justify-between gap-1">
              <div>
                <span className="text-2xl font-black text-white font-mono">{metrics.d1ReadsToday.toLocaleString()}</span>
                <span className="text-xs font-bold text-slate-500 font-mono ml-1">/ {metrics.d1ReadsLimit.toLocaleString()}</span>
              </div>
              {readPercent >= 80 && (
                <span className="text-[10px] font-bold text-amber-400 flex items-center gap-1 bg-amber-500/10 px-2 py-0.5 rounded-lg border border-amber-500/30">
                  <AlertTriangle className="w-3 h-3" /> {t.quota_warning80}
                </span>
              )}
            </div>
            
            {/* Real Progress Bar */}
            <div className="w-full bg-slate-950 h-3 rounded-full mt-3 overflow-hidden border border-slate-800 relative">
              <div 
                className={`h-full transition-all duration-500 rounded-full ${
                  readPercent >= 80 ? 'bg-gradient-to-r from-amber-500 to-red-500 animate-pulse' : 'bg-gradient-to-r from-cyan-500 to-blue-500'
                }`}
                style={{ width: `${Math.max(0, readPercent)}%` }}
              />
            </div>
          </div>

          <div className="mt-3 pt-3 border-t border-slate-800/80 flex items-center justify-between text-[10px] text-slate-400 font-bold">
            <span className="flex items-center gap-1">
              <Activity className="w-3 h-3 text-cyan-400" /> {formatStr(t.quota_opsPerMin, { count: metrics.readsLastMinute })}
            </span>
            <span>{formatStr(t.quota_limitPerDay, { limit: '50,000' })}</span>
          </div>
        </div>

        {/* 3. D1 Deletes Card */}
        <div className={`bg-slate-900/60 p-5 rounded-3xl flex flex-col justify-between shadow-lg relative overflow-hidden transition-all duration-300 ${
          deletePercent >= 80 
            ? 'border-2 border-amber-500/80 shadow-[0_0_20px_rgba(245,158,11,0.25)]' 
            : 'border border-slate-800'
        }`}>
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-black uppercase text-rose-400 tracking-wider flex items-center gap-1.5">
              <Trash2 className="w-4 h-4 text-rose-400" /> {t.quota_d1Deletes}
            </span>
            <span className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded-full border ${
              deletePercent >= 80 ? 'bg-amber-500/20 text-amber-300 border-amber-500/50 animate-pulse' : 'bg-rose-500/20 text-rose-300 border-rose-500/30'
            }`}>
              {deletePercent >= 80 ? (<span className="inline-flex items-center gap-1"><TriangleAlert className="w-3 h-3" />{formatStr(t.quota_alertPercent, { percent: deletePercent })}</span>) : `${deletePercent}%`}
            </span>
          </div>

          <div className="my-2">
            <div className="flex items-baseline justify-between gap-1">
              <div>
                <span className="text-2xl font-black text-white font-mono">{metrics.d1DeletesToday.toLocaleString()}</span>
                <span className="text-xs font-bold text-slate-500 font-mono ml-1">/ {metrics.d1DeletesLimit.toLocaleString()}</span>
              </div>
              {deletePercent >= 80 && (
                <span className="text-[10px] font-bold text-amber-400 flex items-center gap-1 bg-amber-500/10 px-2 py-0.5 rounded-lg border border-amber-500/30">
                  <AlertTriangle className="w-3 h-3" /> {t.quota_warning80}
                </span>
              )}
            </div>
            
            {/* Real Progress Bar */}
            <div className="w-full bg-slate-950 h-3 rounded-full mt-3 overflow-hidden border border-slate-800 relative">
              <div 
                className={`h-full transition-all duration-500 rounded-full ${
                  deletePercent >= 80 ? 'bg-gradient-to-r from-amber-500 to-red-500 animate-pulse' : 'bg-gradient-to-r from-rose-500 to-red-600'
                }`}
                style={{ width: `${Math.max(0, deletePercent)}%` }}
              />
            </div>
          </div>

          <div className="mt-3 pt-3 border-t border-slate-800/80 flex items-center justify-between text-[10px] text-slate-400 font-bold">
            <span>{t.quota_roomPurges}</span>
            <span>{formatStr(t.quota_limitPerDay, { limit: '20,000' })}</span>
          </div>
        </div>

      </div>

    </div>
  );
}


