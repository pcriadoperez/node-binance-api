#!/bin/bash
# Opens the six pull requests, skipping any branch that already has one.
set -u
cd "$(dirname "$0")"
R=ccxt/node-binance-api
open_pr() { # branch file draft title
  n=$(gh pr list -R $R --state all --head "$1" --json number,headRepositoryOwner,url --jq '.[] | select(.headRepositoryOwner.login=="pcriadoperez") | .url') || return 1
  if [ -n "$n" ]; then echo "EXISTS $1 $n"; return; fi
  gh pr create -R $R --base master --head "pcriadoperez:$1" --title "$4" --body-file "$2" $3
}
open_pr claude/params-not-mutated 1-params-not-mutated.md "" 'fix(client): do not modify the params object passed by the caller'
open_pr claude/delivery-ws-terminate 2-delivery-ws-terminate.md "" 'fix(ws): COIN-M sockets can be terminated and are kept alive'
open_pr claude/response-info 3-response-info.md "" 'fix(client): fill in usedWeight, orderCount, lastURL and futuresLatency again'
open_pr claude/history-coin-filter 4-history-coin-filter.md '--draft' 'fix(client): depositHistory and withdrawHistory filter by coin'
open_pr claude/domain-option 5-domain-option.md "" 'fix(client): the domain option applies to every production url'
open_pr claude/runtime-deps 6-runtime-deps.md "" 'build(deps): raise ws to 7.5.16 and refresh vulnerable runtime dependencies'
