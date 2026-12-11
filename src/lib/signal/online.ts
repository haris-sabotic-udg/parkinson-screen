/**
 * Brojač ponavljanja u realnom vremenu (za prikaz tokom testa).
 * Pragovi sa histerezom se prilagođavaju rasponu signala u posljednjih nekoliko sekundi.
 * Konačan broj ponavljanja se uvijek računa ponovo u offline analizi.
 */
export class OnlineCycleCounter {
  private buf: { t: number; v: number }[] = [];
  private high = false;
  count = 0;

  constructor(
    private readonly minRange: number,
    private readonly windowMs = 3000,
  ) {}

  push(t: number, v: number): number {
    if (!Number.isFinite(v)) return this.count;
    this.buf.push({ t, v });
    while (this.buf.length && this.buf[0].t < t - this.windowMs) this.buf.shift();
    let lo = Infinity;
    let hi = -Infinity;
    for (const p of this.buf) {
      lo = Math.min(lo, p.v);
      hi = Math.max(hi, p.v);
    }
    const range = hi - lo;
    if (range < this.minRange) return this.count;
    if (!this.high && v > lo + 0.65 * range) this.high = true;
    else if (this.high && v < lo + 0.3 * range) {
      this.high = false;
      this.count++;
    }
    return this.count;
  }

  reset() {
    this.buf = [];
    this.high = false;
    this.count = 0;
  }
}
