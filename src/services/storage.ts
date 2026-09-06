// Safe wrapper for localStorage to prevent SecurityError inside sandboxed iframes with blocked storage
class SafeStorage {
  private memoryStore: Record<string, string> = {};
  private isLocalStorageAvailable: boolean;

  constructor() {
    try {
      // Test if localStorage is available and writable
      const testKey = '__storage_test__';
      window.localStorage.setItem(testKey, testKey);
      window.localStorage.removeItem(testKey);
      this.isLocalStorageAvailable = true;
    } catch (e) {
      this.isLocalStorageAvailable = false;
      console.warn('localStorage is blocked or unavailable in this environment. Falling back to in-memory storage.', e);
    }
  }

  getItem(key: string): string | null {
    if (this.isLocalStorageAvailable) {
      try {
        const val = window.localStorage.getItem(key);
        if (val !== null) return val;
      } catch (e) {
        // Fallback in case it fails dynamically
      }
    }
    return this.memoryStore[key] || null;
  }

  setItem(key: string, value: string): void {
    const valStr = String(value);
    this.memoryStore[key] = valStr;
    if (this.isLocalStorageAvailable) {
      try {
        window.localStorage.setItem(key, valStr);
      } catch (e) {
        // Fallback in case of QuotaExceededError or SecurityError
      }
    }
  }

  removeItem(key: string): void {
    delete this.memoryStore[key];
    if (this.isLocalStorageAvailable) {
      try {
        window.localStorage.removeItem(key);
      } catch (e) {
        // Fallback
      }
    }
  }

  clear(): void {
    this.memoryStore = {};
    if (this.isLocalStorageAvailable) {
      try {
        window.localStorage.clear();
      } catch (e) {
        // Fallback
      }
    }
  }
}

export const safeStorage = new SafeStorage();
