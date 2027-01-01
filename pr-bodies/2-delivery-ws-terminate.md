<!-- claude-projects-attribution: {"github_login":"pcriadoperez"} -->
## Summary
COIN-M sockets were registered with the client itself instead of the socket (`this.deliverySubscriptions[url] = this`), so:

- `deliveryTerminate()` throws `ws.removeAllListeners is not a function` and the stream can't be closed.
- COIN-M sockets are never pinged, so a dead connection is not detected and not reconnected.

Two related fixes for all three stream families:

- Spot, futures and COIN-M shared one heartbeat timer variable. Closing the last spot socket could stop the futures heartbeat and leave the spot timer running. Each family has its own timer now.
- When two sockets use the same url, closing the older one removed the newer one from the subscription list, so it could no longer be terminated or pinged.

## Tests
New `npm run ws-tests-lifecycle` (added to CI): 10 tests against a local websocket server, no network. Six of them fail on master. One new live test in `binance-ws-futures.test.ts` closes a COIN-M stream; it also fails on master.

Measured on live streams (COIN-M on production and testnet, USDⓈ-M on testnet):

| | master | this PR |
| --- | --- | --- |
| COIN-M pings answered in 95 s | 0 | 3 |
| COIN-M connection that goes silent | not noticed in 95 s | dropped after 60 s, reconnected |
| `deliveryTerminate` | throws, stream stays open | stream closed |
| USDⓈ-M pings in 70 s after a COIN-M stream closes | 0 | 3 |

Type-check, lint, static tests and stream URL tests pass.
