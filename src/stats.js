// History stats: streaks and weekly totals. Pure functions, easy to test.

const DAY = 24 * 60 * 60 * 1000;

/** Local-time YYYY-MM-DD key for a timestamp. */
export function dayKey(ts) {
  const d = new Date(ts);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function startOfDay(ts) {
  const d = new Date(ts);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

/**
 * Consecutive days with at least one session, counting back from today.
 * A streak survives until the end of today even if you have not trained yet.
 */
export function currentStreak(history, now = Date.now()) {
  const days = new Set(history.map((h) => dayKey(h.at)));
  let cursor = startOfDay(now);
  if (!days.has(dayKey(cursor))) cursor -= DAY;
  let streak = 0;
  // Step back a day at a time. Use noon to dodge DST edge cases.
  while (days.has(dayKey(cursor + DAY / 2))) {
    streak += 1;
    cursor -= DAY;
  }
  return streak;
}

export function summarize(history, now = Date.now()) {
  const weekAgo = startOfDay(now) - 6 * DAY;
  const week = history.filter((h) => h.at >= weekAgo);
  return {
    streak: currentStreak(history, now),
    weekSessions: week.length,
    weekMinutes: Math.round(week.reduce((s, h) => s + (h.totalSeconds || 0), 0) / 60),
    allSessions: history.length,
    allMinutes: Math.round(history.reduce((s, h) => s + (h.totalSeconds || 0), 0) / 60),
  };
}

/** Seconds trained per day for the last `n` days, oldest first. */
export function dailyTotals(history, n = 28, now = Date.now()) {
  const byDay = new Map();
  for (const h of history) byDay.set(dayKey(h.at), (byDay.get(dayKey(h.at)) || 0) + (h.totalSeconds || 0));
  const out = [];
  const today = startOfDay(now) + DAY / 2;
  for (let i = n - 1; i >= 0; i--) {
    const ts = today - i * DAY;
    out.push({ key: dayKey(ts), ts, seconds: byDay.get(dayKey(ts)) || 0 });
  }
  return out;
}

/**
 * Whether you are still warm from a recent workout.
 * Warm-up routines go first on the home screen when you are not.
 */
export function warmupStatus(history, gapHours = 2, now = Date.now()) {
  const last = history.reduce((m, h) => Math.max(m, h.at || 0), 0);
  if (!last) return { warm: false, last: null, minutesAgo: null };
  const minutesAgo = Math.max(0, Math.round((now - last) / 60000));
  return { warm: now - last < gapHours * 3600 * 1000, last, minutesAgo };
}
