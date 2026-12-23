// Forgiving search: every word typed must match something about a thing; a slip or a half-typed word still counts.

// Lower case, no accents, words apart by one space. An accent is dropped where it only decorates a letter (Latin,
// Greek, Cyrillic, Hebrew, Arabic); where a mark makes another letter or sound it stays (Indic vowel signs, Thai, the
// voicing marks of Japanese): without it two different names would be one. Korean stays in its single letters: a
// syllable is typed letter by letter, and a half-typed one is the start of the whole one.
const PLAIN = /^[\x00-\x7f]*$/, FOLDS = /[\p{Script=Latin}\p{Script=Greek}\p{Script=Cyrillic}\p{Script=Hebrew}\p{Script=Arabic}]/u, LETTER = /\p{L}/u;
export const norm = (s) => {
  s = String(s ?? "").toLowerCase();
  if (!PLAIN.test(s)) s = s.normalize("NFKD").replace(/^\p{M}+/u, "").replace(/(\P{M})\p{M}+/gu, (m, base) => (LETTER.test(base) && !FOLDS.test(base) ? m : base)).normalize("NFC").replace(/[\uac00-\ud7a3]+/g, (m) => m.normalize("NFD"));
  return s.replace(/['’]/g, "").replace(/[^\p{L}\p{N}\p{M}]+/gu, " ").trim();
};
export const wordsOf = (s) => { const n = norm(s); return n ? n.split(" ") : []; };
// A list of words to look up typed words in: a typed "constructor" must not find what every object has.
export const dict = (o) => Object.assign(Object.create(null), o);
// Names in order, as people read them ("Lamp 2" before "Lamp 10"). One collator: making one for every pair is slow.
export const byName = new Intl.Collator(undefined, { numeric: true }).compare;
const byTitle = new Intl.Collator().compare;

// What people call things -> words Home Assistant uses.
const SAID = dict({ lite: "light", lites: "light", lamp: "light", lamps: "light", bulb: "light", tv: "television", tvs: "tv", telly: "tv", ac: "climate", aircon: "climate", heat: "climate", heating: "climate", thermostat: "climate", heater: "climate",
  blind: "cover", blinds: "cover", shade: "cover", shades: "cover", curtain: "cover", curtains: "cover", shutter: "cover", speaker: "media", speakers: "media", music: "media", sonos: "media", plug: "switch", outlet: "switch", socket: "switch",
  robot: "vacuum", hoover: "vacuum", temp: "temperature", temps: "temperature", humid: "humidity", service: "action", services: "action", room: "area", rooms: "area", addon: "app", addons: "app", plugin: "integration", setup: "settings", preferences: "settings", config: "settings" });
// The one of a word for several: "batteries" -> "battery", "switches" -> "switch", "tomatoes" -> "tomato", "lights"
// -> "light". Else null. (Some can be read two ways: "movies" -> "movie", "buses" -> "bus", "shelves" -> "shelf", see alsoOne.)
export const plural = (w) => (w.length > 4 && w.endsWith("ies") ? `${w.slice(0, -3)}y` : w.length > 4 && /(ch|sh|x|ss|zz)es$/.test(w) ? w.slice(0, -2) : w.length > 5 && w.endsWith("oes") ? w.slice(0, -2) : w.length > 3 && w.endsWith("s") && !w.endsWith("ss") ? w.slice(0, -1) : null);
const alsoOne = (w) => (w.length < 5 ? null : w.endsWith("ies") ? w.slice(0, -1) : w.endsWith("ses") ? w.slice(0, -2) : w.endsWith("ves") ? `${w.slice(0, -3)}f` : null);
// A Korean keyboard puts the next syllable's first letter under the one before it until its vowel comes ("주방" goes
// through "줍"): what was typed, read with that letter where it will end up. Else null.
const FIRSTS = ["\u1100", "\u1101", "\u11a8\u1109", "\u1102", "\u11ab\u110c", "\u11ab\u1112", "\u1103", "\u1105", "\u11af\u1100", "\u11af\u1106", "\u11af\u1107", "\u11af\u1109", "\u11af\u1110", "\u11af\u1111", "\u11af\u1112", "\u1106", "\u1107", "\u11b8\u1109", "\u1109", "\u110a", "\u110b", "\u110c", "\u110e", "\u110f", "\u1110", "\u1111", "\u1112"];
const goesOn = (q) => { const f = FIRSTS[q.charCodeAt(q.length - 1) - 0x11a8]; return f ? q.slice(0, -1) + f : null; };

// Letters to change, add, drop or swap to get from a to b; gives up above `most`.
export function slips(a, b, most) {
  if (Math.abs(a.length - b.length) > most) return most + 1;
  let p2 = null, p = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const c = [i];
    let low = i;
    for (let j = 1; j <= b.length; j++) {
      c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (p2 && i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) c[j] = Math.min(c[j], p2[j - 2] + 1);
      low = Math.min(low, c[j]);
    }
    if (low > most) return most + 1;
    p2 = p; p = c;
  }
  return p[b.length];
}

// How well one typed word fits one known word, 0-1.
export function fit(q, w) {
  if (q === w) return 1;
  if (w.startsWith(q)) return 0.72 + 0.2 * (q.length / w.length);
  if ((q.length > 2 || /[^\p{Script=Latin}\p{N}]/u.test(q)) && w.includes(q)) return 0.5; // Chinese or Japanese: one sign can be a word
  if (q.length < 4 || w.length < 3) return 0;
  const most = q.length > 6 ? 2 : 1, d = Math.min(slips(q, w, most), w.length > q.length ? slips(q, w.slice(0, q.length), most) + 0.2 : 9);
  return d <= most + 0.2 ? 0.62 - 0.14 * d : 0;
}

/**
 * alike: { word: [words that mean about the same; with * at its end, the beginning of such words] }, for descriptions.
 * items: [{ title, fields: [[text, weight], ...], weight }]. Makes a search over them: find(text, { bonus, order, only, limit, marks }).
 * bonus: what makes a thing likelier, part of its score. order: what only puts it earlier in the list (being on now).
 */
export function makeIndex(items, alike = {}) {
  alike = dict(alike);
  const known = new Map(), rows = items.map((it) => { // each word once: a typed word is compared with the vocabulary, not with every item
    const best = new Map();
    for (const [text, weight] of [[it.title, 1], ...(it.fields || [])]) for (const w of wordsOf(text)) {
      if (!known.has(w)) known.set(w, known.size);
      const n = known.get(w); if ((best.get(n) || 0) < weight) best.set(n, weight);
    }
    const own = new Set(wordsOf(it.title).map((w) => known.get(w)));
    return { it, own, name: norm(it.title), words: Uint32Array.from(best.keys()), weights: Float32Array.from(best.values()) };
  });
  const words = [...known.keys()], memo = new Map();
  const fits = (q) => {
    if (memo.has(q)) return memo.get(q);
    const out = new Float32Array(words.length), own = (out.own = new Float32Array(words.length)), longer = (out.longer = new Uint8Array(words.length)), one = plural(q) || (SAID[q] && q === `${SAID[q]}s` ? SAID[q] : null), two = alsoOne(q), on = goesOn(q), also = [SAID[q], plural(q), two, plural(q) && SAID[plural(q)]].filter(Boolean); // own: how well the word itself fits, not another word for it ("heat" is not "climate")
    const like = alike[q] || alike[plural(q)] || []; // a whole word, one or several ("car", "cars": not "carpet")
    for (let i = 0; i < words.length; i++) { const w = words[i]; let v = Math.max(fit(q, w), on ? fit(on, w) : 0); own[i] = Math.max(v, one ? fit(one, w) : 0, two ? fit(two, w) : 0); longer[i] = v > 0 && w.length > 3 && q.length > w.length && q.length - w.length < 3 && q.startsWith(w) ? 1 : 0; // typed with an ending the name has not ("lampen" for "Lampe"): another form of the word, no slip
      for (const a of like) if (a.endsWith("*") ? w.startsWith(a.slice(0, -1)) : w === a || plural(w) === a) v = Math.max(v, 0.78);
      for (const a of also) v = Math.max(v, 0.92 * (w === a ? 1 : w.startsWith(a) ? 0.8 : 0)); out[i] = v; }
    if (memo.size > 200) memo.clear();
    memo.set(q, out);
    return out;
  };
  return (text, { bonus = () => 0, order = null, only = null, limit = 60, marks = null } = {}) => {
    const q = wordsOf(text), whole = q.join(" "), next = goesOn(whole), F = q.map(fits), hits = [];
    if (!q.length) return [];
    // How well each word was found in each thing, whatever the field counts for; and the best of that for each word.
    const W = F.length, found = new Float32Array(rows.length * W), form = new Uint8Array(rows.length * W), tops = new Float32Array(W); let typed = false; // typed: something is called by every word as it was typed; form: found as another form of the word
    for (let n = 0; n < rows.length; n++) {
      const r = rows[n];
      if (only && !only(r.it)) continue;
      let sum = 0, named = 0, own_ = 0, firm = 0, called = true; // bits, a word each: in its own name, and in it as a word or the start of one
      for (let k = 0; k < W; k++) {
        const f = F[k];
        let b = 0, own = 0, c = 0, said = 0;
        let longer = 0;
        for (let i = 0; i < r.words.length; i++) { const raw = f[r.words[i]], v = raw * r.weights[i]; if (v > b) b = v; if (r.own.has(r.words[i])) { if (v > own) own = v; if (f.own[r.words[i]] > said) said = f.own[r.words[i]]; } if (raw > c && v >= 0.2) c = raw; if (f.longer[r.words[i]] && v >= 0.2) longer = 1; }
        if (own > 0.45) named++;
        if (said < 0.7) called = false; // the word itself, or the one of it: not another word for it ("heater" does not call a "climate")
        if (b < 0.2) { sum = -1; break; }
        sum += b; found[n * W + k] = c; form[n * W + k] = longer;
        if (k < 31) { if (said >= 0.7) own_ |= 1 << k; if (c >= 0.7) firm |= 1 << k; }
      }
      if (sum < 0) continue;
      if (called) typed = true;
      let s = sum / W;
      if (r.name === whole) s += 0.35; else if (r.name.startsWith(whole) || (next && r.name.startsWith(next))) s += 0.18; else if (r.name.includes(whole)) s += 0.08;
      s -= Math.min(0.12, Math.max(0, r.name.length - whole.length) * 0.002); // the shorter name of two that fit alike
      const h = { it: r.it, s: s * (r.it.weight ?? 1) + bonus(r.it), n }; h.m = { s: h.s, named: named / W, exact: r.name === whole, own: own_, firm }; hits.push(h); // named: how many of the words are in its own name
      for (let k = 0; k < W; k++) if (found[n * W + k] > tops[k]) tops[k] = found[n * W + k];
    }
    // A slip is forgiven for a word that was mistyped. When something is called by every word as it was typed (each in
    // its own name, whole or from its start), what has one of them only by a slip was not meant: "night" finds Good
    // night, not every light. A word that is only behind a name (an integration's "zwave_js") says less: "zwave" still
    // finds what is called Z-Wave, also beside a "Zwave stick". And a word typed with an ending its name has not is no slip: "tomatoes" still
    // finds the Tomato bed beside "Water tomatoes", "lampen" the Lampe.
    if (typed) for (let i = hits.length - 1; i >= 0; i--) { for (let k = 0; k < W; k++) if (found[hits[i].n * W + k] < 0.5 && !form[hits[i].n * W + k] && !rows[hits[i].n].name.replace(/ /g, "").includes(q[k])) { hits.splice(i, 1); break; } }
    // sure: every word is in it as a word or the start of one (or as well as in anything, when it was mistyped), not
    // only somewhere inside a word ("lock" in "Clock light") or by a slip ("lock" for "Dock light").
    if (marks) for (const h of hits) { let sure = true; for (let k = 0; k < W; k++) if (found[h.n * W + k] < Math.min(0.7, tops[k] - 0.1)) sure = false; h.m.sure = sure; marks.set(h.it, h.m); }
    hits.sort((a, b) => b.s - a.s || byTitle(String(a.it.title), String(b.it.title)));
    if (marks && hits.length) marks.get(hits[0].it).first = true; // what fits best
    if (order) { for (const h of hits) h.o = h.s + order(h.it); hits.sort((a, b) => b.o - a.o); } // (a sort keeps the order of what is alike)
    const out = hits.slice(0, limit).map((h) => h.it);
    for (const h of hits) if (!out.some((t) => t.kind === h.it.kind)) out.push(h.it); // the best of every kind, also when one kind fills the list
    return out;
  };
}

// The parts of a title that were typed, for showing them bold: [[text, bold], ...]. A word as it is written can be
// longer than as it is read ("Don't", an accent that is a sign of its own): as much of it as holds what was typed,
// and never a letter without its marks.
const MARK = /\p{M}/u;
export function marked(title, text) {
  const q = wordsOf(text).flatMap((x) => [x, goesOn(x)].filter(Boolean)), out = [];
  for (const part of String(title).split(/([\p{L}\p{M}\p{N}'’]+)/u)) {
    if (!part) continue;
    const w = norm(part), hit = q.filter((x) => w.startsWith(x)).sort((a, b) => b.length - a.length)[0];
    if (!hit) { out.push([part, false]); continue; }
    const signs = Array.from(part); let n = 1;
    while (n < signs.length && !norm(signs.slice(0, n).join("")).startsWith(hit)) n++;
    while (n < signs.length && MARK.test(signs[n])) n++;
    out.push([signs.slice(0, n).join(""), true]); if (n < signs.length) out.push([signs.slice(n).join(""), false]);
  }
  return out;
}
