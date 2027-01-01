import fs from 'fs'; import path from 'path'; import { pathToFileURL } from 'url';
export const dir = path.resolve(process.argv[2]);
export const Binance = (await import(pathToFileURL(dir + '/src/node-binance-api.ts'))).default;
// demo keys that the repository's own tests use
const t = fs.readFileSync(dir + '/tests/binance-class-live.test.ts', 'utf8');
const m = t.match(/futuresBinance = new Binance\(\)\.options\(\{\s*APIKEY: '(\w+)',\s*APISECRET: '(\w+)',\s*demo: true/);
export const keys = { APIKEY: m[1], APISECRET: m[2] };
export const sleep = ms => new Promise(r => setTimeout(r, ms));
export const requests = [];
// every request is logged; anything that is not a GET may only go to the demo hosts
export function make(opts = {}) {
    const b = new Binance({ log: () => {}, recvWindow: 10000, ...opts });
    const send = b.proxyRequest.bind(b);
    b.proxyRequest = async o => {
        const u = new URL(o.url);
        const form = { ...(o.form || {}) };
        if (o.method !== 'GET' && !/^demo-(api|fapi|dapi)\.binance\.com$/.test(u.hostname)) throw new Error('BLOCKED by test guard: ' + o.method + ' ' + u.hostname + u.pathname);
        const all = { ...Object.fromEntries(u.searchParams), ...form }; const sigs = (o.url.match(/signature=/g) || []).length;
        delete all.signature; delete all.timestamp;
        requests.push({ m: o.method, url: u.hostname + u.pathname, p: all, sigs });
        return await send(o);
    };
    return b;
}
export const demo = () => make({ ...keys, demo: true });
const short = e => String(e && e.message || e).replace(/\s+/g, ' ').slice(0, 130);
export async function attempt(fn) { try { return { ok: true, v: await fn() }; } catch (e) { return { ok: false, e: short(e) }; } }
export const show = (label, ...x) => console.log(label.padEnd(44), ...x.map(v => typeof v === 'string' ? v : JSON.stringify(v)));
