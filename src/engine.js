// Drift-free workout timer.
//
// Time is measured from timestamps rather than counted ticks, so a throttled
// background tab or a slow device never makes the workout run long. Call
// `tick()` often (the player does it every 100ms). It catches up across any
// segments that ended while it was not being called.
//
// Events:
//   segment  (seg, index)       a new segment started
//   second   (secondsLeft, seg) the displayed whole-second countdown changed
//   halfway  (seg)              halfway through a one-sided move: switch sides
//   tick     (remaining, seg)   every tick, fractional seconds left
//   state    (status)           running / paused changes
//   end      (summary)          finished or stopped

export class WorkoutEngine {
  constructor(plan, { now } = {}) {
    this.plan = plan;
    this.now = now || (() => performance.now());
    this.status = 'idle'; // idle | running | paused | finished | stopped
    this.index = 0;
    this.segStart = 0;
    this.pausedAt = 0;
    this.lastSecond = null;
    this.halfFired = false;
    this.workSeconds = 0;
    this.activeSeconds = 0;
    this.movesDone = 0;
    this.roundsDone = 0;
    this.listeners = {};
  }

  on(event, fn) {
    (this.listeners[event] ||= []).push(fn);
    return () => {
      this.listeners[event] = this.listeners[event].filter((f) => f !== fn);
    };
  }

  emit(event, ...args) {
    for (const fn of this.listeners[event] || []) fn(...args);
  }

  get segment() {
    return this.plan.segmentAt(this.index);
  }

  get isRunning() {
    return this.status === 'running';
  }

  /** Seconds elapsed in the current segment. */
  elapsed() {
    if (this.status === 'idle') return 0;
    const t = this.status === 'paused' ? this.pausedAt : this.now();
    return Math.max(0, (t - this.segStart) / 1000);
  }

  remaining() {
    const seg = this.segment;
    return seg ? Math.max(0, seg.duration - this.elapsed()) : 0;
  }

  /** Seconds left in the whole workout (Infinity when endless). */
  totalRemaining() {
    if (!Number.isFinite(this.plan.total)) return Infinity;
    let s = this.remaining();
    for (let i = this.index + 1; i < this.plan.length; i++) s += this.plan.segmentAt(i).duration;
    return s;
  }

  /** Seconds elapsed in the whole workout, excluding time paused. */
  totalElapsed() {
    return this.activeSeconds + this.elapsed();
  }

  start() {
    if (this.status !== 'idle') return;
    this.status = 'running';
    this.segStart = this.now();
    this._enter();
    this.emit('state', this.status);
  }

  pause() {
    if (this.status !== 'running') return;
    this.tick();
    if (this.status !== 'running') return;
    this.pausedAt = this.now();
    this.status = 'paused';
    this.emit('state', this.status);
  }

  resume() {
    if (this.status !== 'paused') return;
    this.segStart += this.now() - this.pausedAt;
    this.status = 'running';
    this.emit('state', this.status);
    this.tick();
  }

  toggle() {
    if (this.status === 'running') this.pause();
    else if (this.status === 'paused') this.resume();
    else if (this.status === 'idle') this.start();
  }

  tick() {
    if (this.status !== 'running') return;
    const t = this.now();
    let seg = this.segment;
    while (seg && (t - this.segStart) / 1000 >= seg.duration) {
      this._credit(seg, seg.duration, true);
      this.segStart += seg.duration * 1000;
      this.index += 1;
      seg = this.segment;
      if (!seg) return this._finish();
      this._enter();
    }
    const remaining = seg.duration - (t - this.segStart) / 1000;
    this._emitSecond(remaining, seg);
    if (seg.kind === 'work' && seg.exercise.sides && !this.halfFired && seg.duration >= 10 && remaining <= seg.duration / 2) {
      this.halfFired = true;
      this.emit('halfway', seg);
    }
    this.emit('tick', remaining, seg);
  }

  /** Skip to the next segment. */
  next() {
    if (!['running', 'paused'].includes(this.status)) return;
    this.tick();
    const seg = this.segment;
    if (!seg) return;
    this._credit(seg, this.elapsed(), false);
    this.index += 1;
    if (!this.segment) return this._finish();
    this._restartClock();
    this._enter();
  }

  /** Restart the current segment, or go back one if it has barely started. */
  prev() {
    if (!['running', 'paused'].includes(this.status)) return;
    this.tick();
    const seg = this.segment;
    if (!seg) return;
    const el = this.elapsed();
    // Elapsed time is discarded rather than credited when going back, apart
    // from keeping the clock honest for total elapsed.
    this.activeSeconds += el;
    if (el < 3 && this.index > 0) this.index -= 1;
    this._restartClock();
    this._enter();
  }

  stop() {
    if (!['running', 'paused'].includes(this.status)) return;
    this.tick();
    if (!['running', 'paused'].includes(this.status)) return; // finished during the catch-up tick
    const seg = this.segment;
    if (seg) this._credit(seg, this.elapsed(), false);
    this.status = 'stopped';
    this.emit('state', this.status);
    this.emit('end', this.summary());
  }

  summary() {
    return {
      completed: this.status === 'finished',
      workSeconds: Math.round(this.workSeconds),
      totalSeconds: Math.round(this.activeSeconds),
      moves: this.movesDone,
      rounds: this.roundsDone,
    };
  }

  // internal

  _restartClock() {
    const t = this.status === 'paused' ? this.pausedAt : this.now();
    this.segStart = t;
  }

  _enter() {
    this.lastSecond = null;
    this.halfFired = false;
    const seg = this.segment;
    this.emit('segment', seg, this.index);
    this._emitSecond(seg.duration - this.elapsed(), seg);
  }

  _emitSecond(remaining, seg) {
    const sec = Math.ceil(Math.max(0, remaining) - 1e-9);
    if (sec !== this.lastSecond) {
      this.lastSecond = sec;
      this.emit('second', sec, seg);
    }
  }

  _credit(seg, seconds, full) {
    this.activeSeconds += seconds;
    if (seg.kind !== 'work') return;
    this.workSeconds += seconds;
    if (full || seconds >= seg.duration / 2) this.movesDone += 1;
    if (seg.move === this.plan.count && (full || seconds >= seg.duration / 2)) this.roundsDone = Math.max(this.roundsDone, seg.round);
  }

  _finish() {
    this.status = 'finished';
    this.emit('state', this.status);
    this.emit('end', this.summary());
  }
}
