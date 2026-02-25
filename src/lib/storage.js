export const storage = (() => {
  if (typeof chrome !== "undefined" && chrome.storage?.local) {
    return chrome.storage.local;
  }

  return {
    async get(key) {
      const raw = localStorage.getItem(key);
      return raw ? { [key]: JSON.parse(raw) } : {};
    },
    async set(values) {
      Object.entries(values).forEach(([k, v]) => {
        localStorage.setItem(k, JSON.stringify(v));
      });
    }
  };
})();
