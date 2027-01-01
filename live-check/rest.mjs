import { demo, make, attempt, sleep, show, requests, keys, dir } from './common.mjs';
const mode = process.argv[3]; console.log('=== ' + mode + ' (' + dir + ')');
const b = demo(); const clean = demo();
const last = n => requests.slice(-n).map(r => r.m + ' ' + r.url);
const res = r => r.ok ? 'OK' : r.e;
const brief = r => r.ok ? (o => Object.fromEntries(['orderId','algoId','status','executedQty','origQty','cummulativeQuoteQty','clientOrderId','clientAlgoId'].filter(k => o && o[k] !== undefined).map(k => [k, o[k]])))(r.v) : r.e;

// ---- spot demo
const acct = await attempt(() => clean.account()); show('spot demo account', acct.ok ? 'OK canTrade=' + acct.v.canTrade : acct.e);
const px = Number((await clean.prices('BTCUSDT')).BTCUSDT);
if (acct.ok) {
    let bought = 0;
    const buyer = async (label, fn) => { const r = await attempt(fn); if (r.ok && r.v && r.v.executedQty) bought += Number(r.v.executedQty); show(label, last(1)[0], r.ok && Object.keys(r.v).length === 0 ? '{} (test accepted)' : brief(r)); };
    const t = { test: true };
    await buyer('1a marketBuy {test:true}, call 1', () => b.marketBuy('BTCUSDT', 0.001, t));
    await buyer('1b marketBuy {test:true}, call 2 same object', () => b.marketBuy('BTCUSDT', 0.001, t));
    const c = { newOrderRespType: 'FULL' };
    await buyer('2a marketBuyWithCost 20', () => b.marketBuyWithCost('BTCUSDT', 20, c));
    await buyer('2b marketBuy 0.001, same object', () => b.marketBuy('BTCUSDT', 0.001, c));
    bought = Math.floor(bought * 1e5 + 1e-6) / 1e5;
    if (bought > 0) show('   cleanup: sold', bought, brief(await attempt(() => clean.marketSell('BTCUSDT', bought))));
}

// ---- futures, both families
for (const f of [
    { n: 'USD-M', s: 'BTCUSDT', q: 0.002, dual: 'futuresPositionSideDual', order: 'futuresOrder', buy: 'futuresMarketBuy', sell: 'futuresMarketSell', limit: 'futuresBuy', batch: 'futuresMultipleOrders', cancel: id => clean.futuresCancel('BTCUSDT', id), price: async () => Math.round((await clean.futuresPrices('BTCUSDT')).BTCUSDT * 0.9) },
    { n: 'COIN-M', s: 'BTCUSD_PERP', q: 1, dual: 'deliveryPositionSideDual', order: 'deliveryOrder', buy: 'deliveryMarketBuy', sell: 'deliveryMarketSell', limit: 'deliveryBuy', batch: 'deliveryMultipleOrders', cancel: id => clean.deliveryCancel('BTCUSD_PERP', { orderId: id }), price: async () => Math.round(px * 0.9) },
]) {
    const d = await attempt(() => clean[f.dual]()); if (!d.ok) { show(f.n + ' demo', d.e); continue; }
    const side = d.v.dualSidePosition === true || d.v.dualSidePosition === 'true' ? 'LONG' : 'BOTH';
    show(f.n + ' demo account', 'OK positionSide=' + side);
    const price = await f.price(); let open = 0; const resting = [];
    const mk = async (label, fn) => { const r = await attempt(fn); if (r.ok) open += f.q; show(f.n + ' ' + label, brief(r), 'signatures=' + requests.at(-1).sigs); };
    const p = { positionSide: side, newOrderRespType: 'RESULT' };
    await mk('3a market buy', () => b[f.buy](f.s, f.q, p));
    await mk('3b market buy, same object', () => b[f.buy](f.s, f.q, p));
    const l = { positionSide: side, timeInForce: 'GTC' };
    const r1 = await attempt(() => b[f.limit](f.s, f.q, price, l)); if (r1.ok) resting.push(r1.v.orderId); show(f.n + ' 4a limit buy far below', brief(r1));
    const { timeInForce, ...m } = { positionSide: side, timeInForce: 0 }; const l2 = { ...m };
    const r2 = await attempt(() => b[f.limit](f.s, f.q, price, l2)); if (r2.ok) resting.push(r2.v.orderId);
    const before = requests.length; await mk('4b market buy, same object as a limit buy', () => b[f.buy](f.s, f.q, l2)); show('      sent price / timeInForce', requests[before].p.price ?? '-', requests[before].p.timeInForce ?? '-');
    const orders = [{ symbol: f.s, side: 'BUY', positionSide: side, type: 'LIMIT', timeInForce: 'GTC', quantity: String(f.q), price: String(price) }];
    for (const i of ['5a batch', '5b batch, same objects']) { const r = await attempt(() => b[f.batch](orders)); show(f.n + ' ' + i, r.ok ? r.v.map(o => o.orderId ? { orderId: o.orderId, id: o.clientOrderId } : o) : r.e); if (r.ok) r.v.forEach(o => o.orderId && resting.push(o.orderId)); }
    if (f.n === 'USD-M') {
        const a = { positionSide: side, triggerPrice: price };
        const ids = [];
        for (const i of ['6a stop', '6b stop, same object']) { const r = await attempt(() => b.futuresAlgoOrder('STOP_MARKET', 'SELL', f.s, f.q, undefined, a)); show(f.n + ' ' + i, brief(r)); if (r.ok) ids.push(r.v.algoId); }
        const off = { conditional: false }; const r = await attempt(() => b.futuresOpenOrders(f.s, off)); show(f.n + ' 7 open orders {conditional:false}', last(1)[0], res(r));
        const on = { conditional: true };
        for (const id of ids) { const r = await attempt(() => b.futuresCancel(f.s, id, on)); show(f.n + ' 8 cancel stop, shared {conditional:true}', last(1)[0], res(r)); if (!r.ok) show('   cleanup', res(await attempt(() => clean.futuresCancelAlgoOrder(f.s, id)))); }
    }
    for (const id of resting) { const r = await attempt(() => f.cancel(id)); if (!r.ok) show('   cleanup cancel FAILED ' + id, r.e); }
    open = Number(open.toFixed(3)); if (open) show('   cleanup: closed ' + open, brief(await attempt(() => clean[f.sell](f.s, open, { positionSide: side, newOrderRespType: 'RESULT' }))));
}

// ---- every other changed method, called twice with one object
const cfg = (await attempt(() => clean.futuresSymbolConfig('ETHUSDT'))).v; const lev = Array.isArray(cfg) ? Number(cfg[0].leverage) : 20, mt = Array.isArray(cfg) ? cfg[0].marginType : 'CROSSED';
const dpos = (await attempt(() => clean.deliveryPositionRisk({ pair: 'ETHUSD' }))).v; const drow = Array.isArray(dpos) ? dpos.find(x => x.symbol === 'ETHUSD_PERP') : undefined; const dlev = Number(drow?.leverage || 20), dmt = drow?.marginType === 'isolated' ? 'ISOLATED' : 'CROSSED';
if (!Array.isArray(cfg) || !drow) show('leverage/margin settings could not be read', String(Array.isArray(cfg)), String(!!drow));
const S = ['ETHUSDT', 'BNBUSDT'], D = ['ETHUSD_PERP', 'BNBUSD_PERP'];
const two = (name, f) => [name, f];
const plan = [
    ...['avgPrice','prices','bookTickers','prevDay','ticker24h','dailyStats'].map(n => two(n, (i, p) => b[n](S[i], p))),
    two('historicalTrades', (i, p) => b.historicalTrades(S[i], 5, undefined, p)), two('candlesticks', (i, p) => b.candlesticks(S[i], '5m', p)),
    ...['futuresPrices','futuresDaily','futuresOpenInterest','futuresMarkPrice','futuresTrades','futuresHistoricalTrades','futuresAggTrades','futuresUserTrades','futuresFundingRate','futuresLeverageBracket','futuresTradingStatus','futuresCommissionRate','futuresPositionMarginHistory','futuresDepth','futuresQuote','futuresOpenOrders','futuresOpenAlgoOrders','futuresAllOrders','futuresAllAlgoOrders','futuresSymbolAdlRisk','futuresIndexInfo'].map(n => two(n, (i, p) => b[n](S[i], p))),
    two('futuresAssetIndex', (i, p) => b.futuresAssetIndex('BTCUSD', p)), two('futuresInsuranceBalance', (i, p) => b.futuresInsuranceBalance(S[i], p)),
    two('futuresCandles', (i, p) => b.futuresCandles(S[i], '5m', p)),
    two('futuresLeverage (unchanged value)', (i, p) => b.futuresLeverage('ETHUSDT', lev, p)), two('futuresMarginType (unchanged value)', (i, p) => b.futuresMarginType('ETHUSDT', mt, p)),
    two('futuresPositionMargin (no position)', (i, p) => b.futuresPositionMargin('XRPUSDT', 1, 1, p)), two('futuresCountdownCancelAll (off)', (i, p) => b.futuresCountdownCancelAll('XRPUSDT', 0, p)),
    two('futuresOrderStatus (unknown id)', (i, p) => b.futuresOrderStatus('ETHUSDT', p), { orderId: 1 }), two('futuresCancelMultipleOrders (unknown id)', (i, p) => b.futuresCancelMultipleOrders('ETHUSDT', p)),
    ...['deliveryDaily','deliveryOpenInterest','deliveryMarkPrice','deliveryTrades','deliveryHistoricalTrades','deliveryAggTrades','deliveryUserTrades','deliveryCommissionRate','deliveryLiquidationOrders','deliveryLeverageBracketSymbols','deliveryPositionMarginHistory','deliveryDepth','deliveryQuote','deliveryOpenOrders','deliveryOpenAlgoOrders','deliveryAllAlgoOrders'].map(n => two(n, (i, p) => b[n](D[i], p))),
    two('deliveryLeverageBracket', (i, p) => b.deliveryLeverageBracket(undefined, p)),
    two('deliveryCandles', (i, p) => b.deliveryCandles(D[i], '5m', p)), two('deliveryMarkPriceKlines', (i, p) => b.deliveryMarkPriceKlines(D[i], '5m', p)),
    two('deliveryContinuousKlines', (i, p) => b.deliveryContinuousKlines('BTCUSD', 'PERPETUAL', '5m', p)), two('deliveryIndexKlines', (i, p) => b.deliveryIndexKlines('BTCUSD', '5m', p)),
    two('deliveryLeverage (unchanged value)', (i, p) => b.deliveryLeverage('ETHUSD_PERP', dlev, p)), two('deliveryMarginType (unchanged value)', (i, p) => b.deliveryMarginType('ETHUSD_PERP', dmt, p)),
    two('deliveryPositionMargin (no position)', (i, p) => b.deliveryPositionMargin('XRPUSD_PERP', 1, 1, p)), two('deliveryCountdownCancelAll (off)', (i, p) => b.deliveryCountdownCancelAll('XRPUSD_PERP', 0, p)),
    two('deliveryCancelAlgoOrder (unknown id)', (i, p) => b.deliveryCancelAlgoOrder(1, p)),
];
const drop = (bad, pre) => { if (bad) for (let i = plan.length - 1; i >= 0; i--) if (plan[i][0].startsWith(pre) && plan[i][0].includes('unchanged')) plan.splice(i, 1); };
drop(!Array.isArray(cfg), 'futures'); drop(!drow, 'delivery');
// cancel-all only where the shared demo account has nothing open
for (const [n, open, args] of [['futuresCancelAll', 'futuresOpenOrders', 'XRPUSDT'], ['futuresCancelAllAlgo', 'futuresOpenAlgoOrders', 'XRPUSDT'], ['deliveryCancelAll', 'deliveryOpenOrders', 'XRPUSD_PERP'], ['deliveryCancelAllAlgo', 'deliveryOpenAlgoOrders', 'XRPUSD_PERP']]) {
    const o = await attempt(() => clean[open](args)); if (o.ok && Array.isArray(o.v) && !o.v.length) plan.push(two(n + ' (nothing open)', (i, p) => b[n](args, p))); else show('skipped ' + n, o.ok ? 'orders open' : o.e);
}
console.log('--- each method twice with one shared object'); let good = 0;
for (const [name, fn] of plan) {
    const p = name.startsWith('futuresOrderStatus') ? { orderId: 1 } : name.startsWith('futuresCancelMultiple') ? { orderIdList: '[1]' } : {};
    const r1 = await attempt(() => fn(0, p)); const r2 = await attempt(() => fn(1, p)); await sleep(60);
    const code = r => r.ok ? 'OK' : (r.e.match(/"code":\s*(-?\d+)/)?.[1] || r.e);
    const same = code(r1) === code(r2); if (same) good++;
    show((same ? '  same  ' : '  DIFF  ') + name, code(r1), code(r2), same ? '' : r2.ok ? '' : r2.e);
}
console.log('same outcome on both calls: ' + good + ' of ' + plan.length);

// ---- rate limit info and wallet routes
console.log('--- response info');
const pub = make();
for (const n of ['time', 'futuresTime', 'deliveryTime']) { const r = await attempt(() => pub[n]()); show(n, res(r), { usedWeight: pub.usedWeight(), lastURL: pub.lastURL(), latency: pub.futuresLatency(), status: pub.statusCode() }); }
const w0 = pub.usedWeight(); await attempt(() => pub.depth('BTCUSDT', 1000)); show('weight before / after a depth(1000) call', w0, pub.usedWeight());
const oc = demo(); await attempt(() => oc.marketBuy('BTCUSDT', 0.001, { test: true })); show('after a spot test order', { usedWeight: oc.usedWeight(), ...Object.fromEntries(Object.entries(oc.getInfo()).filter(([k]) => k.startsWith('orderCount'))) });
await attempt(() => oc.futuresOpenOrders('BTCUSDT')); show('after futuresOpenOrders on demo', { usedWeight: oc.usedWeight(), ...Object.fromEntries(Object.entries(oc.getInfo()).filter(([k]) => k.startsWith('orderCount'))) });
console.log('--- wallet history (production route, demo key, GET only)');
const wal = make({ ...keys });
for (const [n, f] of [['depositHistory', () => wal.depositHistory('USDT', { limit: 5 })], ['withdrawHistory', () => wal.withdrawHistory('BTC')]]) { const r = await attempt(f); const q = { ...requests.at(-1).p }; delete q.recvWindow; show(n, requests.at(-1).url, q, res(r)); }
console.log('--- domain: us');
const us = make({ domain: 'us' });
for (const [n, f] of [['prices', () => us.prices('BTCUSDT')], ['candlesticks', () => us.candlesticks('BTCUSDT', '1m', { limit: 2 })], ['exchangeInfo', () => us.exchangeInfo()], ['systemStatus (sapi)', () => us.systemStatus()]]) { const r = await attempt(f); show(n, requests.at(-1).url, res(r)); }
