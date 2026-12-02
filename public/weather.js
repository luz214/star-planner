// Today's and tomorrow's weather for Shanghai Pudong. Uses QWeather (和风天气, reachable in China) when a key is set
// in config.js, and Open-Meteo (free, no key) as the fallback.
// If it cannot be reached (for example from a network that blocks it), the strip stays hidden.
{
const URL_ = 'https://api.open-meteo.com/v1/forecast?latitude=31.22&longitude=121.54&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&current=weather_code&timezone=Asia%2FShanghai&forecast_days=3';
const URL_PLAIN = URL_.replace('&current=weather_code', '');
const KEY = 'planner-weather-v2';
const kind = c => c === 0 ? ['sun', 'Sunny'] : c <= 2 ? ['part', 'Partly cloudy'] : c === 3 ? ['cloud', 'Cloudy']
  : c <= 48 ? ['cloud', 'Foggy'] : c <= 67 || (c >= 80 && c <= 82) ? ['rain', c <= 57 ? 'Drizzle' : 'Rain']
  : c <= 77 || c === 85 || c === 86 ? ['snow', 'Snow'] : ['storm', 'Thunderstorm'];
const ICON = {
  sun: '<circle cx="16" cy="16" r="6" fill="#ffc23d"/><g stroke="#ffc23d" stroke-width="2.4" stroke-linecap="round"><path d="M16 3v4M16 25v4M3 16h4M25 16h4M6.8 6.8l2.8 2.8M22.4 22.4l2.8 2.8M6.8 25.2l2.8-2.8M22.4 9.6l2.8-2.8"/></g>',
  part: '<circle cx="12" cy="12" r="5.5" fill="#ffc23d"/><path d="M10 25h13a5 5 0 0 0 0-10 7 7 0 0 0-13 2 4 4 0 0 0 0 8z" fill="#c9d3e0"/>',
  cloud: '<path d="M8 25h16a6 6 0 0 0 0-12 8 8 0 0 0-15 2.5A4.8 4.8 0 0 0 8 25z" fill="#aab6c6"/>',
  rain: '<path d="M8 19h16a5.5 5.5 0 0 0 0-11 7.5 7.5 0 0 0-14 2.2A4.4 4.4 0 0 0 8 19z" fill="#8f9db0"/><g stroke="#2b7bff" stroke-width="2.2" stroke-linecap="round"><path d="M11 23l-1.5 4M17 23l-1.5 4M23 23l-1.5 4"/></g>',
  snow: '<path d="M8 19h16a5.5 5.5 0 0 0 0-11 7.5 7.5 0 0 0-14 2.2A4.4 4.4 0 0 0 8 19z" fill="#aab6c6"/><g fill="#7fb2ff"><circle cx="11" cy="25" r="1.8"/><circle cx="17" cy="27" r="1.8"/><circle cx="23" cy="25" r="1.8"/></g>',
  storm: '<path d="M8 18h16a5.5 5.5 0 0 0 0-11 7.5 7.5 0 0 0-14 2.2A4.4 4.4 0 0 0 8 18z" fill="#7d8798"/><path d="M17 18l-4 7h4l-2 5 6-8h-4l2-4z" fill="#ffc23d"/>'
};
function tip(d) {
  const t = [];
  if (d.rain >= 50) t.push('Bring an umbrella');
  if (d.max <= 8) t.push('Wear a warm coat');
  else if (d.max >= 30) t.push('Bring water and a hat');
  return t.join(' · ');
}
// QWeather icon codes -> the WMO codes used below, so both sources draw the same way.
const qwToWmo = ic => { ic = +ic;
  if (ic === 100 || ic === 150) return 0; if (ic <= 103 || (ic >= 151 && ic <= 153)) return 2; if (ic === 104) return 3;
  if (ic >= 302 && ic <= 304) return 95; if (ic === 309) return 51; if (ic >= 300 && ic < 400) return 61;
  if (ic >= 400 && ic < 500) return 71; return 45; };
async function fromQWeather() {
  const cfg = window.PLANNER_CONFIG || {}; if (!cfg.QWEATHER_KEY || !cfg.QWEATHER_HOST) throw 'no key';
  const base = `https://${cfg.QWEATHER_HOST.replace(/^https?:\/\//, '').replace(/\/$/, '')}/v7/weather/`, q = `?location=101020600&key=${encodeURIComponent(cfg.QWEATHER_KEY)}`; // 101020600 = Pudong
  const [d3, now] = await Promise.all([get(base + '3d' + q, 10000), get(base + 'now' + q, 10000).catch(() => null)]);
  if (d3?.code !== '200' || !d3.daily?.length) throw 'qweather ' + d3?.code;
  const dd = d3.daily, code = dd.map(x => qwToWmo(x.iconDay));
  return { source: 'qweather', current: now?.code === '200' ? { weather_code: qwToWmo(now.now.icon) } : null,
    daily: { time: dd.map(x => x.fxDate), weather_code: code, temperature_2m_max: dd.map(x => +x.tempMax), temperature_2m_min: dd.map(x => +x.tempMin),
      precipitation_probability_max: code.map(c => c >= 51 ? 60 : 0) } };
}
function show(data) {
  const el = document.getElementById('weather');
  if (!el || !data?.daily?.time) return;
  const dd = data.daily;
  el.innerHTML = [0, 1].map(i => {
    // The daily code is the worst hour of the day (a bit of drizzle late at night makes the whole day "rain").
    // So Today shows the weather right now, and rain only shows when it is likely (50% or more).
    let code = i === 0 && data.current?.weather_code != null ? data.current.weather_code : dd.weather_code[i];
    const prob = dd.precipitation_probability_max?.[i] ?? 0;
    if (code >= 51 && !(i === 0 && data.current?.weather_code === code) && prob < 50) code = 3;
    const [k, label] = kind(code);
    const d = { max: Math.round(dd.temperature_2m_max[i]), min: Math.round(dd.temperature_2m_min[i]), rain: dd.precipitation_probability_max?.[i] ?? 0 };
    const tp = tip(d);
    return `<div class="wx"><svg viewBox="0 0 32 32" role="img" aria-label="${label}"><title>${label}</title>${ICON[k]}</svg>
      <div><span class="wx-t">${d.min}°-${d.max}°C</span><b>${i ? 'Tomorrow' : 'Today'}</b>${tp ? `<span class="wx-tip">${tp}</span>` : ''}</div></div>`;
  }).join('');
  el.hidden = false;
}
// Show the last good forecast straight away (shifted to today if it was saved yesterday),
// then refresh. Try twice, with and without "current", and again when the app comes back on screen.
const todayS = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Shanghai' });
function fromCache() {
  for (const k of [KEY, 'planner-weather-v1']) {
    let c = null; try { c = JSON.parse(localStorage.getItem(k)); } catch (e) {}
    const t = c?.data?.daily?.time, i = t ? t.indexOf(todayS()) : -1;
    if (i >= 0 && t.length - i >= 2) {
      const dd = c.data.daily, cut = a => a?.slice(i);
      return { at: c.at, fresh: i === 0, data: { current: i === 0 ? c.data.current : null,
        daily: { time: cut(dd.time), weather_code: cut(dd.weather_code), temperature_2m_max: cut(dd.temperature_2m_max), temperature_2m_min: cut(dd.temperature_2m_min), precipitation_probability_max: cut(dd.precipitation_probability_max) } } };
    }
  }
  return null;
}
const get = (u, ms) => { const ctl = new AbortController(); setTimeout(() => ctl.abort(), ms); return fetch(u, { signal: ctl.signal, cache: 'no-store' }).then(r => r.ok ? r.json() : Promise.reject(r.status)); };
let busy = false;
async function refresh() {
  const c = fromCache(); if (c) show(c.data);
  if (busy || (c?.fresh && Date.now() - c.at < 3600e3)) return;
  busy = true;
  for (const src of [fromQWeather, () => get(URL_, 12000), () => get(URL_PLAIN, 15000)]) {
    try { const data = await src(); if (data?.daily?.time) { show(data); try { localStorage.setItem(KEY, JSON.stringify({ at: Date.now(), data })); } catch (e) {} break; } } catch (e) {}
  }
  busy = false;
}
refresh();
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') refresh(); });
}
