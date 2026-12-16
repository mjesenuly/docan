#!/usr/bin/env bash
# Docan cluster bootstrap for a fresh Ubuntu 24.04 VPS (PS.kz, Almaty). Idempotent: safe to re-run.
# Usage: curl -fsSL <raw-url>/infra/bootstrap/bootstrap.sh | sudo ACME_EMAIL=you@example.com bash
set -euo pipefail

ACME_EMAIL="${ACME_EMAIL:?set ACME_EMAIL for certificate expiry notices}"
K3S_VERSION="${K3S_VERSION:-v1.33.5+k3s1}"
INGRESS_NGINX_VERSION="${INGRESS_NGINX_VERSION:-4.13.3}"
CERT_MANAGER_VERSION="${CERT_MANAGER_VERSION:-v1.18.2}"
CNPG_VERSION="${CNPG_VERSION:-0.26.0}"

log() { printf '\n\033[1;34m==> %s\033[0m\n' "$*"; }

log "System packages and swap-off (kubelet requirement)"
apt-get update -qq
apt-get install -y -qq curl ca-certificates jq unattended-upgrades >/dev/null
swapoff -a || true

log "k3s ${K3S_VERSION} (Traefik disabled; NGINX Ingress is installed instead)"
if ! command -v k3s >/dev/null; then
  curl -sfL https://get.k3s.io | INSTALL_K3S_VERSION="$K3S_VERSION" INSTALL_K3S_EXEC="server --disable traefik --write-kubeconfig-mode 600 --secrets-encryption" sh -
fi
export KUBECONFIG=/etc/rancher/k3s/k3s.yaml
until kubectl get nodes 2>/dev/null | grep -q ' Ready'; do sleep 3; done

log "Helm"
if ! command -v helm >/dev/null; then
  curl -fsSL https://raw.githubusercontent.com/helm/helm/main/scripts/get-helm-3 | bash
fi
helm repo add ingress-nginx https://kubernetes.github.io/ingress-nginx >/dev/null
helm repo add jetstack https://charts.jetstack.io >/dev/null
helm repo add cnpg https://cloudnative-pg.github.io/charts >/dev/null
helm repo update >/dev/null

log "NGINX Ingress Controller (TLS 1.2/1.3, HSTS, compression, security headers)"
helm upgrade --install ingress-nginx ingress-nginx/ingress-nginx --version "$INGRESS_NGINX_VERSION" \
  --namespace ingress-nginx --create-namespace --wait \
  --set controller.service.type=LoadBalancer \
  --set controller.service.externalTrafficPolicy=Local \
  --set controller.allowSnippetAnnotations=false \
  --set controller.config.ssl-protocols="TLSv1.2 TLSv1.3" \
  --set controller.config.hsts="true" \
  --set controller.config.hsts-max-age="31536000" \
  --set controller.config.hsts-include-subdomains="true" \
  --set controller.config.use-gzip="true" \
  --set controller.config.enable-brotli="true" \
  --set controller.config.server-tokens="false" \
  --set controller.config.proxy-body-size="1m" \
  --set controller.config.global-rate-limit-status-code="429" \
  --set controller.addHeaders.X-Content-Type-Options=nosniff \
  --set controller.addHeaders.X-Frame-Options=DENY \
  --set controller.addHeaders.Referrer-Policy=strict-origin-when-cross-origin \
  --set controller.metrics.enabled=true \
  --set controller.resources.requests.cpu=100m --set controller.resources.requests.memory=128Mi

log "cert-manager ${CERT_MANAGER_VERSION}"
helm upgrade --install cert-manager jetstack/cert-manager --version "$CERT_MANAGER_VERSION" \
  --namespace cert-manager --create-namespace --wait --set crds.enabled=true

kubectl apply -f - <<YAML
apiVersion: cert-manager.io/v1
kind: ClusterIssuer
metadata: { name: letsencrypt-prod }
spec:
  acme:
    server: https://acme-v02.api.letsencrypt.org/directory
    email: ${ACME_EMAIL}
    privateKeySecretRef: { name: letsencrypt-prod-key }
    solvers:
      - http01: { ingress: { ingressClassName: nginx } }
YAML

log "CloudNativePG operator (managed PostgreSQL + PgBouncer)"
helm upgrade --install cnpg cnpg/cloudnative-pg --version "$CNPG_VERSION" --namespace cnpg-system --create-namespace --wait

log "Namespaces"
for ns in docan-prod docan-dev observability; do
  kubectl create namespace "$ns" --dry-run=client -o yaml | kubectl apply -f -
done

log "Restricted deploy user for GitHub Actions (key-only, kubeconfig copy)"
if ! id deploy >/dev/null 2>&1; then
  useradd -m -s /bin/bash deploy
fi
install -d -m 700 -o deploy -g deploy /home/deploy/.ssh /home/deploy/.kube
install -m 600 -o deploy -g deploy /etc/rancher/k3s/k3s.yaml /home/deploy/.kube/config
touch /home/deploy/.ssh/authorized_keys && chown deploy:deploy /home/deploy/.ssh/authorized_keys && chmod 600 /home/deploy/.ssh/authorized_keys
ln -sf /usr/local/bin/helm /usr/bin/helm 2>/dev/null || true

log "SSH hardening: keys only"
sed -i 's/^#\?PasswordAuthentication .*/PasswordAuthentication no/' /etc/ssh/sshd_config
systemctl reload ssh || systemctl reload sshd || true

log "Done"
kubectl get nodes -o wide
kubectl get pods -A
echo
echo "Next: add the GitHub Actions public key to /home/deploy/.ssh/authorized_keys (see infra/README.md)."
