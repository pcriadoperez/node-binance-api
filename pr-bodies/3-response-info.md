<!-- claude-projects-attribution: {"github_login":"pcriadoperez"} -->
## Summary
`usedWeight()` and `orderCount()` always return 0, and `lastURL()` and `futuresLatency()` always return undefined. Since the move to `fetch`, the response headers have to be read with `headers.get()`, and the url is on `response.url`. Without these values a bot can't see how close it is to Binance's rate limit.

They are filled in again, also when Binance answers with an error such as 429. `usedWeight` and the order counts are numbers. `getInfo().orderCount10s` is new, because Binance reports a 10 second order limit.

Refs #866

## Tests
Two new static tests and one live test, all failing on master. On Binance's futures testnet, `usedWeight()` stayed at 0 on master; here it goes from 4 to 23 after a 1000-level order book, and `orderCount10s` is 1 after an order. Also checked against a live server (api.binance.us through the `urls` option) with both `fetch` and `node-fetch`: used weight and last url are returned. Type-check, lint and static tests pass.
