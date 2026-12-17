#!/usr/bin/env bash
# Runs on the cluster host as the `deploy` user (called by .github/workflows/infra-observability.yml).
set -euo pipefail
export KUBECONFIG=/home/deploy/.kube/config
cd "$(dirname "$0")"
kubectl create namespace observability --dry-run=client -o yaml | kubectl apply -f -
# Grafana admin password: generated once inside the cluster, never in Git or CI logs.
kubectl -n observability get secret obs-grafana >/dev/null 2>&1 || \
  kubectl -n observability create secret generic obs-grafana --from-literal=password="$(head -c 24 /dev/urandom | base64 | tr -dc 'A-Za-z0-9' | head -c 24)"
kubectl apply -f lgtm.yaml -f collector.yaml
kubectl -n observability rollout status deploy/otel-lgtm --timeout=10m
kubectl -n observability rollout status deploy/otel-collector --timeout=5m
# Grafana API through a local port-forward (Grafana is not reachable without login from outside).
kubectl -n observability port-forward svc/otel-lgtm 13000:3000 13090:9090 >/tmp/pf.log 2>&1 &
PF=$!; trap 'kill $PF' EXIT; sleep 5
PASS=$(kubectl -n observability get secret obs-grafana -o jsonpath='{.data.password}' | base64 -d)
G="curl -s -u admin:$PASS -H content-type:application/json http://127.0.0.1:13000"
echo "== datasources"; $G/api/datasources | jq -r '.[] | "\(.type) \(.uid)"'
if [ -d dashboards ] && ls dashboards/*.json >/dev/null 2>&1; then
  PROM_UID=$($G/api/datasources | jq -r '.[] | select(.type=="prometheus") | .uid' | head -1)
  for f in dashboards/*.json; do
    jq --arg uid "$PROM_UID" '{dashboard: (. | walk(if type=="object" and .uid=="${DS_PROM}" then .uid=$uid else . end)), overwrite: true, folderId: 0}' "$f" \
      | $G/api/dashboards/db -X POST -d @- | jq -r '"dashboard \(.slug // .message) \(.status // "")"'
  done
fi
echo "== metric families (non-postgres)"
curl -s 'http://127.0.0.1:13090/api/v1/label/__name__/values' | jq -r '.data[]' | grep -E '^(http_|k8s_|nginx_ingress_controller_req|db_|target_info)' | sed 's/_bucket$//;s/_count$//;s/_sum$//' | sort -u | head -80
echo "== jobs"; curl -s 'http://127.0.0.1:13090/api/v1/label/job/values' | jq -r '.data[]'

# ---- Alerting: three prod SLO rules → webhook to the AI on-call responder (docan-oncall in docan-prod).
kubectl -n docan-prod get secret docan-oncall >/dev/null 2>&1 || kubectl -n docan-prod create secret generic docan-oncall \
  --from-literal=ONCALL_WEBHOOK_TOKEN="$(head -c 32 /dev/urandom | base64 | tr -dc 'A-Za-z0-9' | head -c 32)" \
  --from-literal=ONCALL_JOIN_CODE="$(head -c 16 /dev/urandom | base64 | tr -dc 'a-z0-9' | head -c 10)"
TOKEN=$(kubectl -n docan-prod get secret docan-oncall -o jsonpath='{.data.ONCALL_WEBHOOK_TOKEN}' | base64 -d)
$G/api/folders -X POST -d '{"uid":"docan","title":"Docan"}' >/dev/null || true
jq -n --arg t "$TOKEN" '{uid:"docan-oncall",name:"docan-oncall",type:"webhook",disableResolveMessage:false,
  settings:{url:"http://docan-oncall.docan-prod.svc.cluster.local:8080/alert",httpMethod:"POST",authorization_scheme:"Bearer",authorization_credentials:$t}}' \
  | { $G/api/v1/provisioning/contact-points/docan-oncall -X PUT -H 'X-Disable-Provenance: true' -d @- >/dev/null; \
      jq -n --arg t "$TOKEN" '{uid:"docan-oncall",name:"docan-oncall",type:"webhook",settings:{url:"http://docan-oncall.docan-prod.svc.cluster.local:8080/alert",httpMethod:"POST",authorization_scheme:"Bearer",authorization_credentials:$t}}' \
      | $G/api/v1/provisioning/contact-points -X POST -H 'X-Disable-Provenance: true' -d @- >/dev/null; } || true
$G/api/v1/provisioning/policies -X PUT -H 'X-Disable-Provenance: true' \
  -d '{"receiver":"docan-oncall","group_by":["alertname"],"group_wait":"10s","group_interval":"1m","repeat_interval":"1h"}' | jq -r '"policy: \(.message // .)"'
PROM_UID=$($G/api/datasources | jq -r '.[] | select(.type=="prometheus") | .uid' | head -1)
rule() { # $1 uid, $2 title, $3 expr, $4 evaluator type, $5 threshold, $6 for, $7 summary
  jq -n --arg uid "$1" --arg title "$2" --arg expr "$3" --arg ev "$4" --argjson th "$5" --arg for "$6" --arg sum "$7" --arg ds "$PROM_UID" '{
    uid:$uid, title:$title, folderUID:"docan", ruleGroup:"prod-slo", orgID:1, condition:"B", for:$for, noDataState:"OK", execErrState:"Error",
    labels:{severity:"page", env:"prod"}, annotations:{summary:$sum, dashboard:"https://obs.docan.kz/d/docan-red"},
    data:[{refId:"A", relativeTimeRange:{from:600,to:0}, datasourceUid:$ds, model:{refId:"A", expr:$expr, instant:true}},
          {refId:"B", datasourceUid:"__expr__", model:{refId:"B", type:"threshold", expression:"A", conditions:[{evaluator:{type:$ev, params:[$th]}}]}}]}'
}
HOSTS='host=~"docan.kz|api.docan.kz|app.docan.kz"'
# ProdSlowP95 is evaluated only with >= 0.5 req/s over 5 min: at near-zero traffic one slow request
# (e.g. a Stripe checkout call) moves p95 past 500 ms — false alert on 17 Dec 22:00 during the demo recording.
jq -n --argjson r1 "$(rule prod-api-down 'ProdApiDown' 'sum(k8s_deployment_available{k8s_namespace_name="docan-prod",k8s_deployment_name="docan-api"})' lt 1 1m 'Нет ни одной доступной копии API в проде')" \
      --argjson r2 "$(rule prod-5xx 'ProdHigh5xx' "100 * sum(rate(nginx_ingress_controller_requests_total{$HOSTS,status=~\"5..\"}[2m])) / clamp_min(sum(rate(nginx_ingress_controller_requests_total{$HOSTS}[2m])), 0.001)" gt 5 1m 'Доля ответов 5xx выше 5 %')" \
      --argjson r3 "$(rule prod-p95 'ProdSlowP95' "histogram_quantile(0.95, sum by (le) (rate(nginx_ingress_controller_request_duration_seconds_bucket{$HOSTS}[5m]))) and on() (sum(rate(nginx_ingress_controller_requests_total{$HOSTS}[5m])) > 0.5)" gt 0.5 2m 'p95 задержки выше 500 мс при трафике от 0,5 запроса/с')" \
  '{title:"prod-slo", folderUid:"docan", interval:30, rules:[$r1,$r2,$r3]}' \
  | $G/api/v1/provisioning/folder/docan/rule-groups/prod-slo -X PUT -H 'X-Disable-Provenance: true' -d @- | jq -c '{rules: (.rules | length?), message, error: (.error // null)}'
echo "== contact points"; $G/api/v1/provisioning/contact-points | jq -r '.[] | "\(.name) \(.type)"'
echo "== alert rules"; $G/api/v1/provisioning/alert-rules | jq -r '.[] | "\(.title) for=\(.for)"'
