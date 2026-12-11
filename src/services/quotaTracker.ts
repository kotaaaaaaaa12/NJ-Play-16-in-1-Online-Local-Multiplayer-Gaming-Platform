// Quota Tracker Service for D1 usage (local counters only — D1 v1).
//
// The old quota tracking was removed with the previous backend.
// These counters now only track local D1 API calls; nothing calls the track
// functions in v1, so the dashboard shows zeros until wired to d1Client.

export interface QuotaOperationLog {
  id: string;
  timestamp: number;
  type: 'read' | 'write' | 'delete' | 'error';
  category: 'D1 Read' | 'D1 Write' | 'D1 Delete' | 'Quota Error';
  description: string;
  count: number;
}

export interface QuotaMetrics {
  // Daily D1
  d1ReadsToday: number;
  d1ReadsLimit: number; // 50,000
  d1WritesToday: number;
  d1WritesLimit: number; // 20,000
  d1DeletesToday: number;
  d1DeletesLimit: number; // 20,000

  // Rate metrics (operations in last 60 seconds)
  writesLastMinute: number;
  readsLastMinute: number;

  // Status
  isQuotaExhausted: boolean;
  exhaustedReason?: string;
  lastUpdated: number;

  // Log
  recentLogs: QuotaOperationLog[];
}

const STORAGE_KEY = 'nj_quota_metrics_v1';

const DEFAULT_METRICS: QuotaMetrics = {
  d1ReadsToday: 0,
  d1ReadsLimit: 50000,
  d1WritesToday: 0,
  d1WritesLimit: 20000,
  d1DeletesToday: 0,
  d1DeletesLimit: 20000,

  writesLastMinute: 0,
  readsLastMinute: 0,

  isQuotaExhausted: false,
  exhaustedReason: undefined,
  lastUpdated: Date.now(),

  recentLogs: []
};

// Internal state
let currentMetrics: QuotaMetrics = loadMetricsFromStorage();
let listeners: Array<(metrics: QuotaMetrics) => void> = [];
let timestampsMinuteWindow: Array<{ type: 'read' | 'write'; time: number }> = [];

function getTodayString(): string {
  const d = new Date();
  return `${d.getUTCFullYear()}-${d.getUTCMonth() + 1}-${d.getUTCDate()}`;
}

function loadMetricsFromStorage(): QuotaMetrics {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      const today = getTodayString();
      if (parsed.savedDate === today) {
        return {
          ...DEFAULT_METRICS,
          ...parsed.metrics,
          recentLogs: parsed.metrics?.recentLogs || []
        };
      }
    }
  } catch (e) {
    console.warn('Failed to load quota metrics from storage:', e);
  }
  return { ...DEFAULT_METRICS };
}

function saveMetricsToStorage() {
  try {
    const payload = {
      savedDate: getTodayString(),
      metrics: {
        d1ReadsToday: currentMetrics.d1ReadsToday,
        d1WritesToday: currentMetrics.d1WritesToday,
        d1DeletesToday: currentMetrics.d1DeletesToday,
        isQuotaExhausted: currentMetrics.isQuotaExhausted,
        exhaustedReason: currentMetrics.exhaustedReason,
        recentLogs: currentMetrics.recentLogs.slice(0, 30)
      }
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  } catch (e) {
    // Ignore quota/storage errors
  }
}

function notifyListeners() {
  currentMetrics.lastUpdated = Date.now();
  listeners.forEach(cb => {
    try {
      cb({ ...currentMetrics });
    } catch (e) {
      console.error('Error in quota metrics listener:', e);
    }
  });
  saveMetricsToStorage();
}

function cleanMinuteWindow() {
  const cutoff = Date.now() - 60000;
  timestampsMinuteWindow = timestampsMinuteWindow.filter(t => t.time >= cutoff);
  currentMetrics.writesLastMinute = timestampsMinuteWindow.filter(t => t.type === 'write').length;
  currentMetrics.readsLastMinute = timestampsMinuteWindow.filter(t => t.type === 'read').length;
}

function addLog(
  type: QuotaOperationLog['type'],
  category: QuotaOperationLog['category'],
  description: string,
  count: number
) {
  const log: QuotaOperationLog = {
    id: Math.random().toString(36).substring(2, 9),
    timestamp: Date.now(),
    type,
    category,
    description,
    count
  };
  currentMetrics.recentLogs = [log, ...currentMetrics.recentLogs].slice(0, 50);
}

// Exported Tracking Methods
export function trackD1Read(count: number = 1, description: string = 'D1 Read') {
  cleanMinuteWindow();
  const now = Date.now();
  for (let i = 0; i < count; i++) {
    timestampsMinuteWindow.push({ type: 'read', time: now });
  }
  currentMetrics.d1ReadsToday += count;
  addLog('read', 'D1 Read', description, count);
  cleanMinuteWindow();
  notifyListeners();
}

export function trackD1Write(count: number = 1, description: string = 'D1 Write') {
  cleanMinuteWindow();
  const now = Date.now();
  for (let i = 0; i < count; i++) {
    timestampsMinuteWindow.push({ type: 'write', time: now });
  }
  currentMetrics.d1WritesToday += count;
  addLog('write', 'D1 Write', description, count);
  cleanMinuteWindow();
  notifyListeners();
}

export function trackD1Delete(count: number = 1, description: string = 'D1 Delete') {
  cleanMinuteWindow();
  currentMetrics.d1DeletesToday += count;
  addLog('delete', 'D1 Delete', description, count);
  notifyListeners();
}

export function trackQuotaError(category: string = 'D1', errorMessage: string = 'Quota limit exceeded') {
  currentMetrics.isQuotaExhausted = true;
  currentMetrics.exhaustedReason = `${category}: ${errorMessage}`;
  addLog('error', 'Quota Error', `${category} Failure - ${errorMessage}`, 0);
  notifyListeners();
}

export function resetQuotaExhaustedFlag() {
  currentMetrics.isQuotaExhausted = false;
  currentMetrics.exhaustedReason = undefined;
  notifyListeners();
}

export function resetQuotaMetrics() {
  currentMetrics = {
    ...DEFAULT_METRICS,
    lastUpdated: Date.now(),
    recentLogs: []
  };
  timestampsMinuteWindow = [];
  saveMetricsToStorage();
  notifyListeners();
}

export function getQuotaMetrics(): QuotaMetrics {
  cleanMinuteWindow();
  return { ...currentMetrics };
}

export function subscribeQuotaMetrics(callback: (metrics: QuotaMetrics) => void): () => void {
  listeners.push(callback);
  callback({ ...currentMetrics });
  return () => {
    listeners = listeners.filter(cb => cb !== callback);
  };
}
