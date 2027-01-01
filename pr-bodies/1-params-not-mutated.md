<!-- claude-projects-attribution: {"github_login":"pcriadoperez"} -->
## Summary
Most methods write into the `params` object they receive, so an object that is reused between calls carries values over from the previous call. A shared options object is a common pattern in bots, and on master it causes:

- **A real order instead of a test order.** `marketBuy(symbol, qty, params)` with `params = { test: true }` deletes `test` from the object. The second call with the same object goes to `/api/v3/order`.
- **Wrong size.** After `marketBuyWithCost(symbol, 100, params)`, `marketBuy(symbol, 2, params)` still sends `quoteOrderQty=100` and drops the quantity.
- **Wrong order parameters.** The price and `timeInForce` of `futuresBuy` are sent with the next `futuresMarketBuy`.
- **Duplicate client order ids**, because the generated id stays on the object (also in `futuresMultipleOrders` and `deliveryMultipleOrders`).
- **Two signatures.** The futures requests and signed POST requests store `signature` on the object, so the next request signs the old signature and appends a second one.

Every method now works on a copy. `{ conditional: false }` is also treated as false in `futuresOrderStatus`, `futuresCancel`, `futuresCancelAll` and `futuresOpenOrders` (until now the key only had to be present).

Refs #1013

## Behaviour change
Code that read generated values back from its own `params` object after a call (for example `params.newClientOrderId`) has to read them from the response instead.

## Tests
Six new static tests call the methods twice with a frozen object. All six fail on master. Four new live tests call signed futures methods twice with one object; they also fail on master and pass here. Type-check, lint, static tests and stream URL tests pass.

Measured on Binance's futures testnet (USDⓈ-M and COIN-M), before and after:

| Same object used for two calls | master | this PR |
| --- | --- | --- |
| Market order, then another | second rejected, `-1022` invalid signature | both filled |
| Limit order, then a market order | second carries the limit price and `GTX`, rejected | both accepted, no price sent |
| Batch order, twice | second rejected, `-4116` duplicate client id | both placed |
| Stop order, twice | second rejected, `-1022` | both placed |
| 60 futures methods, two calls each | 32 end differently on the second call | same outcome for every method |
| `futuresCancel` with `conditional: false` | sent to the algo endpoint, `-2011` | order cancelled |

The spot `{ test: true }` case was checked on the requests the library builds, not on a live server: on master the second request is a correctly signed `POST /api/v3/order`, here both go to `/api/v3/order/test`.
