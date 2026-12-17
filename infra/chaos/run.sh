#!/usr/bin/env bash
# Controlled failure on prod. Runs on the node as `deploy`. Args: <scenario: pod-kill|api-down> <hold-seconds>
set -euo pipefail
export KUBECONFIG=/home/deploy/.kube/config
NS=docan-prod; SC=$1; HOLD=${2:-180}
ts() { date -u +%H:%M:%S; }
echo "scenario=$SC start=$(ts)Z"
kubectl -n $NS get deploy docan-api -o jsonpath='{"replicas="}{.spec.replicas}{" ready="}{.status.readyReplicas}{"\n"}'
case "$SC" in
  pod-kill)
    POD=$(kubectl -n $NS get pods -l app=docan-api -o jsonpath='{.items[0].metadata.name}')
    echo "kill $POD at $(ts)Z"
    kubectl -n $NS delete pod "$POD" --wait=false >/dev/null
    T0=$(date +%s)
    kubectl -n $NS rollout status deploy/docan-api --timeout=180s >/dev/null
    echo "replacement_ready_seconds=$(( $(date +%s) - T0 ))"
    ;;
  api-down)
    REPL=$(kubectl -n $NS get deploy docan-api -o jsonpath='{.spec.replicas}')
    echo "scale docan-api 0 at $(ts)Z (was $REPL)"
    kubectl -n $NS scale deploy/docan-api --replicas=0 >/dev/null
    sleep "$HOLD"
    echo "restore docan-api $REPL at $(ts)Z"
    T0=$(date +%s)
    kubectl -n $NS scale deploy/docan-api --replicas="$REPL" >/dev/null
    kubectl -n $NS rollout status deploy/docan-api --timeout=240s >/dev/null
    echo "recovery_seconds=$(( $(date +%s) - T0 )) ready_at=$(ts)Z"
    ;;
  *) echo "unknown scenario"; exit 2 ;;
esac
kubectl -n $NS get deploy docan-api -o jsonpath='{"replicas="}{.spec.replicas}{" ready="}{.status.readyReplicas}{"\n"}'
