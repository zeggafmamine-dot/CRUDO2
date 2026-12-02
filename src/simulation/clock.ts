export type Speed = 0 | 30 | 90;
export class DailyClock {
  private credit = 0;
  private last: number | null = null;
  speed: Speed = 0;
  setSpeed(speed: Speed, now: number): void {
    this.speed = speed; this.credit = 0; this.last = now;
  }
  suspend(now: number): void { this.credit = 0; this.last = now; }
  step(now: number, canAdvance: () => boolean, advance: () => void): number {
    const elapsed = this.last === null ? 0 : Math.max(0, Math.min(250, now - this.last));
    this.last = now;
    if (!this.speed || !canAdvance()) { this.credit = 0; return 0; }
    this.credit += elapsed * this.speed;
    let days = 0;
    while (this.credit + 1e-7 >= 1000 && this.speed && canAdvance()) {
      this.credit = Math.max(0, this.credit - 1000); advance(); days++;
    }
    if (!canAdvance()) this.credit = 0;
    return days;
  }
}
