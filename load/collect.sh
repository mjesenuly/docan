#!/usr/bin/env bash
# Runs on the cluster host as `deploy`: max/avg of server-side metrics over the tier window → JSON on stdout.
set -euo pipefail
export KUBECONFIG=/home/deploy/.kube/config
START=$1; END=$2
kubectl -n observability port-forward svc/otel-lgtm 13091:9090 >/dev/null 2>&1 & PF=$!; trap 'kill $PF' EXIT; sleep 3
q() { curl -s --get 'http://127.0.0.1:13091/api/v1/query' --data-urlencode "query=$1" --data-urlencode "time=$END" | jq -r '.data.result[0].value[1] // "null"'; }
W="$((END-START))s"
jq -n \
  --arg node_cpu_max "$(q "max_over_time(sum(k8s_node_cpu_usage)[$W:15s])")" \
  --arg pg_cpu_max "$(q "max_over_time(sum(k8s_pod_cpu_usage{k8s_namespace_name=\"docan-dev\",k8s_pod_name=~\"docan-pg-.*\"})[$W:15s])")" \
  --arg api_cpu_max "$(q "max_over_time(sum(k8s_pod_cpu_usage{k8s_namespace_name=\"docan-dev\",k8s_pod_name=~\"docan-api-.*\"})[$W:15s])")" \
  --arg pg_backends_max "$(q "max_over_time(sum(cnpg_backends_total{namespace=\"docan-dev\"})[$W:15s])")" \
  --arg pgbouncer_waiting_max "$(q "max_over_time(sum(cnpg_pgbouncer_pools_cl_waiting{namespace=\"docan-dev\"})[$W:15s])")" \
  --arg api_replicas_max "$(q "max_over_time(sum(k8s_hpa_current_replicas{k8s_namespace_name=\"docan-dev\",k8s_hpa_name=\"docan-api\"})[$W:15s])")" \
  --arg ingress_rps_avg "$(q "sum(rate(nginx_ingress_controller_requests_total{host=\"dev.docan.kz\"}[$W]))")" \
  --arg server_p95_ms "$(q "1000 * histogram_quantile(0.95, sum by (le) (rate(nginx_ingress_controller_request_duration_seconds_bucket{host=\"dev.docan.kz\"}[$W])))")" \
  --arg server_p99_ms "$(q "1000 * histogram_quantile(0.99, sum by (le) (rate(nginx_ingress_controller_request_duration_seconds_bucket{host=\"dev.docan.kz\"}[$W])))")" \
  --arg ingress_5xx_rate "$(q "sum(rate(nginx_ingress_controller_requests_total{host=\"dev.docan.kz\",status=~\"5..\"}[$W]))")" \
  '$ARGS.named'
