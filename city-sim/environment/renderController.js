export class RenderScheduler {
  constructor() {
    this.dirty = true;
    this.hidden = typeof document !== 'undefined' ? document.hidden : false;
  }

  invalidate() {
    this.dirty = true;
  }

  consume() {
    if (this.hidden) return false;
    const wasDirty = this.dirty;
    this.dirty = false;
    return wasDirty;
  }
}
