// Quota Tracker Service for Firestore and Gemini API usage

export interface QuotaOperationLog {
  id: string;
  timestamp: number;
  type: 'read' | 'write' | 'delete' | 'gemini' | 'error';
  category: 'Firestore Read' | 'Firestore Write' | 'Firestore Delete' | 'Gemini API' | 'Quota Error';
  description: string;
  count: number;
  tokens?: number;
}

export interface QuotaMetrics {
  // Daily Firestore
  firestoreReadsToday: number;
  firestoreReadsLimit: number; // 50,000
  firestoreWritesToday: number;
  firestoreWritesLimit: number; // 20,000
  firestoreDeletesToday: number;
  firestoreDeletesLimit: number; // 20,000

  // Gemini API
  geminiRequestsToday: number;
  geminiRequestsLimit: number; // 1,500
  geminiRpmCurrent: number;
  geminiRpmLimit: number; // 15
  geminiTotalTokensToday: number;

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

const STORAGE_KEY = 'ludo_quota_metrics_v1';

const DEFAULT_METRICS: QuotaMetrics = {
  firestoreReadsToday: 0,
  firestoreReadsLimit: 50000,
  firestoreWritesToday: 0,
  firestoreWritesLimit: 20000,
  firestoreDeletesToday: 0,
  firestoreDeletesLimit: 20000,

  geminiRequestsToday: 0,
  geminiRequestsLimit: 1500,
  geminiRpmCurrent: 0,
  geminiRpmLimit: 15,
  geminiTotalTokensToday: 0,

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
let timestampsMinuteWindow: Array<{ type: 'read' | 'write' | 'gemini'; time: number }> = [];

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
        firestoreReadsToday: currentMetrics.firestoreReadsToday,
        firestoreWritesToday: currentMetrics.firestoreWritesToday,
        firestoreDeletesToday: currentMetrics.firestoreDeletesToday,
        geminiRequestsToday: currentMetrics.geminiRequestsToday,
        geminiTotalTokensToday: currentMetrics.geminiTotalTokensToday,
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
  currentMetrics.geminiRpmCurrent = timestampsMinuteWindow.filter(t => t.type === 'gemini').length;
}

function addLog(
  type: QuotaOperationLog['type'],
  category: QuotaOperationLog['category'],
  description: string,
  count: number,
  tokens?: number
) {
  const log: QuotaOperationLog = {
    id: Math.random().toString(36).substring(2, 9),
    timestamp: Date.now(),
    type,
    category,
    description,
    count,
    tokens
  };
  currentMetrics.recentLogs = [log, ...currentMetrics.recentLogs].slice(0, 50);
}

// Exported Tracking Methods
export function trackFirestoreRead(count: number = 1, description: string = 'Firestore Document Read') {
  cleanMinuteWindow();
  const now = Date.now();
  for (let i = 0; i < count; i++) {
    timestampsMinuteWindow.push({ type: 'read', time: now });
  }
  currentMetrics.firestoreReadsToday += count;
  addLog('read', 'Firestore Read', description, count);
  cleanMinuteWindow();
  notifyListeners();
}

export function trackFirestoreWrite(count: number = 1, description: string = 'Firestore Document Write') {
  cleanMinuteWindow();
  const now = Date.now();
  for (let i = 0; i < count; i++) {
    timestampsMinuteWindow.push({ type: 'write', time: now });
  }
  currentMetrics.firestoreWritesToday += count;
  addLog('write', 'Firestore Write', description, count);
  cleanMinuteWindow();
  notifyListeners();
}

export function trackFirestoreDelete(count: number = 1, description: string = 'Firestore Document Delete') {
  cleanMinuteWindow();
  currentMetrics.firestoreDeletesToday += count;
  addLog('delete', 'Firestore Delete', description, count);
  notifyListeners();
}

export function trackGeminiCall(tokensUsed: number = 0, modelName: string = 'gemini-2.5-flash', description: string = 'Gemini AI Prompt Generation') {
  cleanMinuteWindow();
  const now = Date.now();
  timestampsMinuteWindow.push({ type: 'gemini', time: now });
  currentMetrics.geminiRequestsToday += 1;
  currentMetrics.geminiTotalTokensToday += tokensUsed;
  addLog('gemini', 'Gemini API', `${description} (${modelName})`, 1, tokensUsed);
  cleanMinuteWindow();
  notifyListeners();
}

export function trackQuotaError(category: string = 'Firestore', errorMessage: string = 'Quota limit exceeded') {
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
