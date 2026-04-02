export interface StorageAdapter {
  getItem(name: string): Promise<string | null>;
  setItem(name: string, value: string): Promise<void>;
  removeItem(name: string): Promise<void>;
}

export function createMemoryStorage(seed?: Record<string, string>): StorageAdapter {
  const store = new Map<string, string>(Object.entries(seed ?? {}));
  return {
    async getItem(name) {
      return store.has(name) ? store.get(name)! : null;
    },
    async setItem(name, value) {
      store.set(name, value);
    },
    async removeItem(name) {
      store.delete(name);
    },
  };
}
