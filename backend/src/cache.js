/** Простой in-memory кэш с временем жизни (TTL) для справочников и каталога */
export class TtlCache {
  constructor(ttlSeconds) {
    this.ttl = ttlSeconds * 1000;
    this.store = new Map();
  }
  get(key) {
    const hit = this.store.get(key);
    if (!hit) return undefined;
    if (Date.now() > hit.expires) {
      this.store.delete(key);
      return undefined;
    }
    return hit.value;
  }
  set(key, value) {
    this.store.set(key, { value, expires: Date.now() + this.ttl });
    return value;
  }
  clear() {
    this.store.clear();
  }
  async wrap(key, loader) {
    const cached = this.get(key);
    if (cached !== undefined) return { value: cached, hit: true };
    return { value: this.set(key, await loader()), hit: false };
  }
}
