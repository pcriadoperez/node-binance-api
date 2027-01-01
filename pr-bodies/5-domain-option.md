<!-- claude-projects-attribution: {"github_login":"pcriadoperez"} -->
## Summary
`new Binance({ domain: 'us' })` is documented, but the REST, spot stream and WebSocket API urls are built before the option is read, so they stay on binance.com. Only the USDⓈ-M stream urls changed.

The option now applies to every production url. Urls set with `urls` still win, and the testnet and demo hosts stay on their own domains.

Refs #797

## Behaviour change
Anyone who already passes `domain` was still talking to binance.com and will now reach the domain they asked for.

## Tests
New static test. Checked live: `prices` and `candlesticks` with `domain: 'us'` return data from api.binance.us. The `btcusdt@bookTicker` stream connects to stream.binance.us and delivered 82 messages in 6 seconds (on master it goes to stream.binance.com and delivered none), and `wsTime` is answered by ws-api.binance.us. Type-check, lint, static tests and stream URL tests pass.
