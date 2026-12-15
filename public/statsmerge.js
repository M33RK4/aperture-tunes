// ===== saving listening statistics without losing anything: more than one copy of Aperture Tunes can use the same
// stats.json, so a save never just writes over the file. it takes what's in the file now (disk) and adds what this
// copy listened to since it last read the file (mine minus base). numbers only ever go up here: if the file holds less
// than it did (an older version wrote over it), nothing of yours is lost.
// a module, so main.js can import it. on the page it also puts statsMerge on window for stats.js
const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
// mine, plus whatever the file got on top of base
const plus = (m, d, b) => num(m) + Math.max(0, num(d) - num(b));
const earliest = (a, b) => (a && b ? Math.min(a, b) : a || b || 0);
// play times: both lists together, each play once, the newest 200
function playLog(a, b) {
  const all = [...new Set([...(a || []), ...(b || [])])].sort((x, y) => x - y);
  return all.length > 200 ? all.slice(-200) : all;
}
// one entry per key (a song, a day): new ones from either side come along. a song one side no longer has got renamed
// by the tagger (its history moved to the new name), so it stays gone. moved: that happened in the other copy, i.e.
// the file (saved by a version that merges, v 2) dropped it and nothing was played here since
function byKey(base, mine, disk, one, moved) {
  base ||= {};
  mine ||= {};
  disk ||= {};
  const out = {};
  for (const k of new Set([...Object.keys(disk), ...Object.keys(mine)])) {
    const m = mine[k], d = disk[k], b = base[k];
    if (m === undefined) {
      if (b === undefined) out[k] = d;
    } else if (d !== undefined) out[k] = one(b, m, d);
    else if (!(moved && b !== undefined && moved(b, m))) out[k] = m;
  }
  return out;
}

export function statsMerge(base, mine, disk) {
  if (!disk) return { ...mine, v: 2 };
  if (!mine) return disk;
  base ||= {};
  // an older version that doesn't merge wrote over the file: what's missing from it wasn't renamed, keep all of it
  const trust = disk.v >= 2;
  const same = (b, m) => num(m) <= num(b);
  const sameSong = (b, m) => same(b.n, m.n) && same(b.sec, m.sec);
  return {
    ...disk,
    ...mine,
    v: 2,
    since: earliest(mine.since, disk.since),
    total: plus(mine.total, disk.total, base.total),
    plays: plus(mine.plays, disk.plays, base.plays),
    longest: num(disk.longest?.sec) > num(mine.longest?.sec) ? disk.longest : mine.longest,
    session: mine.session, // the listening session going on in this copy
    songs: byKey(base.songs, mine.songs, disk.songs, (b = {}, m, d) => ({
      ...d,
      ...m,
      n: plus(m.n, d.n, b.n),
      sec: plus(m.sec, d.sec, b.sec),
      skips: plus(m.skips, d.skips, b.skips),
      first: earliest(m.first, d.first),
      last: Math.max(num(m.last), num(d.last)),
      log: playLog(d.log, m.log),
    }), trust && sameSong),
    days: byKey(base.days, mine.days, disk.days, (b = {}, m, d) => ({
      ...d,
      ...m,
      sec: plus(m.sec, d.sec, b.sec),
      n: plus(m.n, d.n, b.n),
      songs: byKey(b.songs, m.songs, d.songs, (bs, ms, ds) => plus(ms, ds, bs), trust && same),
    })),
  };
}
if (typeof window !== 'undefined') window.statsMerge = statsMerge;
