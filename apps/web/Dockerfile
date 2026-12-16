# syntax=docker/dockerfile:1
FROM mirror.gcr.io/library/node:22-alpine AS build
WORKDIR /src
COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
RUN npm ci --workspace apps/web --include-workspace-root=false
COPY apps/web apps/web
RUN npm run build -w apps/web

# Alpine's own nginx package carries current security patches (Trivy flagged CRITICAL CVEs in the nginx.org-based image).
FROM mirror.gcr.io/library/alpine:3.23
RUN apk upgrade --no-cache && apk add --no-cache nginx && rm -f /etc/nginx/http.d/default.conf
COPY apps/web/nginx-main.conf /etc/nginx/nginx.conf
COPY apps/web/nginx.conf /etc/nginx/http.d/docan.conf
COPY --from=build /src/apps/web/dist /usr/share/nginx/html
# Numeric UID so Kubernetes can enforce runAsNonRoot.
USER 100:101
EXPOSE 8080
CMD ["nginx", "-e", "/dev/stderr", "-g", "daemon off;"]
