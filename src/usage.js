// What you use most on this device, fading over about two weeks. Stays in this browser.
const KEY = "global-search-used", DAY = 864e5;
// (only what this card wrote itself: [how often, when]. Anything else in there is left out, not tripped over.)
const load = () => { try { const all = JSON.parse(localStorage.getItem(KEY)); return all && typeof all === "object" && !Array.isArray(all) ? Object.fromEntries(Object.entries(all).filter(([, v]) => Array.isArray(v) && v.length === 2 && v.every(Number.isFinite))) : {}; } catch (_) { return {}; } };
const now = ([n, t]) => n * Math.pow(0.5, (Date.now() - t) / (10 * DAY));
export const scores = () => Object.fromEntries(Object.entries(load()).map(([k, v]) => [k, now(v)]));
export function used(id) {
  const all = load(); all[id] = [Math.min(30, (all[id] ? now(all[id]) : 0) + 1), Date.now()];
  const keep = Object.entries(all).sort((a, b) => now(b[1]) - now(a[1])).slice(0, 80);
  try { localStorage.setItem(KEY, JSON.stringify(Object.fromEntries(keep))); } catch (_) { /* private browsing */ }
}
