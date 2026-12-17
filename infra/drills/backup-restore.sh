#!/usr/bin/env bash
# Backup → restore drill. Runs on the cluster host as `deploy`. Args: <namespace> <mode: restore|verify-only>
set -euo pipefail
export KUBECONFIG=/home/deploy/.kube/config
NS=$1; MODE=$2; TS=$(date +%Y%m%d%H%M%S); cd "$(dirname "$0")"
echo "== on-demand backup in $NS"
B0=$(date +%s)
kubectl -n "$NS" create job "drill-backup-$TS" --from=cronjob/docan-pg-backup >/dev/null
kubectl -n "$NS" wait --for=condition=complete "job/drill-backup-$TS" --timeout=5m
echo "backup_seconds=$(( $(date +%s) - B0 ))"
echo "== restore ($MODE)"
export NS MODE TS
sed -e 's/${NS}/'"$NS"'/g' -e 's/${MODE}/'"$MODE"'/g' -e 's/${TS}/'"$TS"'/g' restore-pod.yaml | kubectl apply -f - >/dev/null
kubectl -n "$NS" wait --for=jsonpath='{.status.phase}'=Succeeded "pod/drill-restore-$TS" --timeout=10m || true
kubectl -n "$NS" logs "pod/drill-restore-$TS"
kubectl -n "$NS" delete pod "drill-restore-$TS" job "drill-backup-$TS" --wait=false >/dev/null
