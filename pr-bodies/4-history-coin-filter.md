<!-- claude-projects-attribution: {"github_login":"pcriadoperez"} -->
## Summary
`depositHistory('USDT')` and `withdrawHistory('BTC')` send the coin as `asset`. The Binance parameter is `coin`, so the filter has no effect. `depositHistory(asset, params)` also dropped everything in `params`, such as `startTime` and `limit`.

Both now send `coin`, and `depositHistory` keeps the other parameters. The README examples for the two methods still used callbacks, which no longer exist, so they are updated too.

Docs: https://developers.binance.com/docs/wallet/capital/deposite-history

## Tests
New static test for both methods. Type-check, lint and static tests pass. Not tested against a live account yet, because these endpoints only exist in production and need a production key.
