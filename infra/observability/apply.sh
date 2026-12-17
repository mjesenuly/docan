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
