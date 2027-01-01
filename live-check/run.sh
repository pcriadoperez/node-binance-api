#!/bin/bash
# usage: live-check/run.sh  (from the checkout of this branch). Writes live-check/out/*.log
# Orders can only reach Binance demo hosts (see the guard in common.mjs).
cd "$(dirname "$0")/.." || exit 1
unset NODE_OPTIONS
A=$PWD; B=$PWD-before; O=$A/live-check/out; mkdir -p "$O"
[ -d "$B" ] || git worktree add --detach "$B" b6715a08d5773551d47c7c53a5689b882b8f8abc || exit 1
node -v > "$O/install.log"
(npm ci >> "$O/install.log" 2>&1) || exit 1
(cd "$B" && npm ci >> "$O/install.log" 2>&1) || exit 1
echo installed
npx tsx live-check/rest.mjs "$B" before > "$O/rest-before.log" 2>&1; echo "rest before: $?"
npx tsx live-check/rest.mjs "$A" after > "$O/rest-after.log" 2>&1; echo "rest after: $?"
npx tsx live-check/ws.mjs "$B" before > "$O/ws-before.log" 2>&1; echo "ws before: $?"
npx tsx live-check/ws.mjs "$A" after > "$O/ws-after.log" 2>&1; echo "ws after: $?"
# the repository's own live suites, over this machine's connection instead of the CI proxy
for d in "$B" "$A"; do
  n=$([ "$d" = "$A" ] && echo after || echo before)
  (cd "$d" && sed -i.bak -E "s#^( *)(httpsProxy: 'http://[^']*',?)#\1// \2#" tests/binance-class-live.test.ts tests/binance-ws-*.test.ts && rm -f tests/*.bak
   npx mocha ./tests/binance-class-live.test.ts --exit > "$O/suite-rest-$n.log" 2>&1; echo "suite rest $n: $?"
   npm run ws-live-tests > "$O/suite-ws-$n.log" 2>&1; echo "suite ws $n: $?"
   git checkout -q -- tests)
done
