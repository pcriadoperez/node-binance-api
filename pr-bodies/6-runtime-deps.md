<!-- claude-projects-attribution: {"github_login":"pcriadoperez"} -->
## Summary
`npm audit --omit=dev` reports three vulnerable runtime packages on master, one of them high severity:

- `ws` 7.5.13: several denial of service advisories (such as GHSA-37g9-w4hg-h9qr), fixed in 7.5.16. The minimum in `package.json` goes from `^7.2.0` to `^7.5.16`, so an existing lockfile can't keep a vulnerable version after upgrading this package.
- `ip-address` (through `socks-proxy-agent`): 10.4.0 to 10.7.8.
- `qs` (through `url`): 6.14.0 to 6.17.2.

After this change `npm audit --omit=dev` reports 0 vulnerabilities. It replaces #1016, which moves `ws` to 7.5.14 (still affected), and #1008.

## Tests
Type-check, lint, build, CommonJS smoke test, crypto, static and stream URL tests pass. With the other open fixes merged in, orders, signed calls and live USDⓈ-M and COIN-M streams (connect, ping, reconnect, close) also work on Binance's futures testnet with these versions.
