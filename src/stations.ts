/** Stations on the air from Minsk, whose transmitters serve this part of the region. The sound comes straight from each station's own server and only when
 *  somebody switches the radio on. A frequency is given where the station itself or a register names it. The server reads this file too, for the names of the songs. */
export interface Station { id: string; n: string; f?: string; u: string; /** a playlist: take the station's `master`, for it retires single variants (`96k.m3u8` answered 410 in December 2026) */ hls?: boolean; /** the station lets other pages work on its sound, so it can be muffled */ open?: boolean }
export const STATIONS: Station[] = [
  { id: 'relax', n: 'Радыё Relax', f: '87,5', u: 'https://live.humorfm.by:8443/radiorelax' },
  { id: 'minsk', n: 'Радио Минск', f: '92,4', u: 'https://radio.mk.by:8443/radiominsk', open: true },
  { id: 'wave', n: 'Минская волна', f: '97,4', u: 'https://stream2.datacenter.by/mvradio' },
  { id: 'auto', n: 'Авторадио', f: '98,0', u: 'https://live.humorfm.by:8443/avtoradio' },
  { id: 'russkoe', n: 'Русское радио', f: '98,9', u: 'https://stream.rusradio.by:8443/live128', open: true },
  { id: 'unistar', n: 'Unistar', f: '99,5', u: 'https://edge2.usp.unistar.by/hls/unistar_main/master.m3u8', hls: true },
  { id: 'pilot', n: 'Pilot FM', f: '101,2', u: 'https://edge2.usp.unistar.by/hls/unistar_pilotfm/master.m3u8', hls: true },
  { id: 'stalica', n: 'Радыё Сталіца', f: '105,1', u: 'https://media2.datacenter.by/stream/stalica/stream', open: true },
  { id: 'kultura', n: 'Культура', u: 'https://media2.datacenter.by/stream/kultura/stream', open: true },
  { id: 'novoe', n: 'Новое радио', u: 'https://live.novoeradio.by:444/live/novoeradio_aac128/icecast.audio', open: true },
  { id: 'narodnoe', n: 'Народное радио', u: 'https://live.novoeradio.by:444/live/narodnoeradio_aac128/icecast.audio', open: true },
  { id: 'dushevnoe', n: 'Душевное радио', u: 'https://stream2.datacenter.by/dushevnoe' },
  { id: 'humor', n: 'Юмор FM', u: 'https://live.humorfm.by:8443/veseloeradio' },
];
