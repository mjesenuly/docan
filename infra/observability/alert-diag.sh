#!/usr/bin/env bash
# Read-only: why did (or didn't) a prod SLO alert reach the on-call responder? Runs on the node as `deploy`.
set -uo pipefail
export KUBECONFIG=/home/deploy/.kube/config
kubectl -n observability port-forward svc/otel-lgtm 13000:3000 13090:9090 >/tmp/pf-diag.log 2>&1 &
PF=$!; trap 'kill $PF' EXIT; sleep 5
PASS=$(kubectl -n observability get secret obs-grafana -o jsonpath='{.data.password}' | base64 -d)
G="curl -s -u admin:$PASS -H content-type:application/json http://127.0.0.1:13000"
P='http://127.0.0.1:13090/api/v1'
q() { curl -s --get "$P/query" --data-urlencode "query=$1" | jq -c '[.data.result[] | {m: .metric | with_entries(select(.key|test("deployment|status|host|namespace"))), v: .value[1]}] | .[0:6]'; }
echo "== metric presence (instant)"
echo "k8s_deployment_available docan-api: $(q 'k8s_deployment_available{k8s_namespace_name="docan-prod",k8s_deployment_name="docan-api"}')"
echo "any k8s_deployment_* names: $(curl -s "$P/label/__name__/values" | jq -c '[.data[] | select(test("^k8s_deployment"))]')"
echo "nginx requests by status (prod hosts, last 30m, max 5xx rate): $(q 'max_over_time((sum(rate(nginx_ingress_controller_requests_total{host=~"docan.kz|api.docan.kz|app.docan.kz",status=~"5.."}[2m])))[30m:30s])')"
echo "nginx metric present: $(curl -s "$P/label/__name__/values" | jq -c '[.data[] | select(test("^nginx_ingress_controller_requests"))]')"
echo "== alert rules"; $G/api/v1/provisioning/alert-rules | jq -c '.[] | {title, for, noDataState, folderUID}'
echo "== contact points"; $G/api/v1/provisioning/contact-points | jq -c '.[] | {name, type, url: .settings.url}'
echo "== notification policy"; $G/api/v1/provisioning/policies | jq -c '{receiver, routes: [.routes[]? | {receiver, object_matchers}]}'
echo "== alert state history (last 40m)"
$G "/api/v1/rules/history?from=$(( $(date +%s) - 2400 ))&to=$(date +%s)&limit=40" | jq -c '.data.values as $v | [range(0; ($v[0] // [] | length)) | {t: ($v[0][.]/1000 | todate), line: ($v[1][.] | {ruleTitle, previous, current, error})}] | .[]' 2>/dev/null | tail -20
echo "== grafana current alerts"; $G /api/alertmanager/grafana/api/v2/alerts | jq -c '.[] | {name: .labels.alertname, state: .status.state, startsAt, receivers: [.receivers[].name]}'
echo "== grafana log: notify errors (30m)"; kubectl -n observability logs deploy/otel-lgtm --since=40m 2>/dev/null | grep -iE "notif|alertmanager|webhook|docan-oncall" | grep -iE "err|fail|sent|success" | tail -15
echo "== oncall service log (40m)"; kubectl -n docan-prod logs deploy/docan-oncall --since=40m | tail -15
