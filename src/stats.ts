/** Visit statistics (PostHog), only on the public address and in the same project as its front page. No names, no talk, no addresses: how many come, from which countries, and how many are in town at once. */
const KEY = 'phc_CxHMhoBFBeBGn29yYAiqTFSNq9YNrEkYMvxVaPDUKYwv', HOST = 'https://eu.i.posthog.com', SITES = ['alexgolikov.space', 'www.alexgolikov.space']; // the key is public by design
interface Hog { init(key: string, o: object): void; capture(e: string, p?: object): void } let hog: Hog | null = null, queue: [string, object][] = [], most = 0, here = 1, mode = '';
const send = (e: string, p: object) => { if (hog) hog.capture(e, p); else if (SITES.includes(location.hostname) && queue.length < 20) queue.push([e, p]); };
export const count = {
  start: (m: string, language: string, together: boolean, touch: boolean) => { mode = m; send('town_start', { mode: m, language, together, touch }); },
  /** Told when more people are in town than this visitor has seen so far; the largest number of a day is its peak. */
  online: (n: number) => { here = n; if (n > most) { most = n; send('town_online', { online: n }); } },
  race: (track: string, racers: number, car: string) => send('town_race', { track, racers, car }),
  photo: (id: string) => send('town_photo', { photo: id }),
};
export function startStats() {
  if (!SITES.includes(location.hostname) || hog) return; const s = document.createElement('script'); s.async = true; s.crossOrigin = 'anonymous'; s.src = HOST.replace('.i.posthog.com', '-assets.i.posthog.com') + '/static/array.js';
  s.onload = () => { const h = (window as unknown as { posthog?: Hog }).posthog; if (!h) return; h.init(KEY, { api_host: HOST, defaults: '2026-08-30', persistence: 'localStorage+cookie', cross_subdomain_cookie: false, disable_session_recording: true, autocapture: false, capture_pageview: true, capture_pageleave: true }); hog = h; for (const [e, p] of queue) h.capture(e, p); queue = []; }; document.head.append(s);
  // a sign of life every five minutes, so that visitors can be counted hour by hour
  setInterval(() => { if (mode && !document.hidden) send('town_here', { mode, online: here }); }, 5 * 60e3);
}
