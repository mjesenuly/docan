{{- define "docan.labels" -}}
app.kubernetes.io/part-of: docan
app.kubernetes.io/instance: {{ .Release.Name }}
{{- end }}
{{- define "docan.env" -}}
- name: NODE_ENV
  value: production
- name: EXTERNAL_MODE
  value: {{ .Values.externalMode | quote }}
- name: PUBLIC_WEB_URL
  value: {{ .Values.publicWebUrl | quote }}
- name: DB_USER
  valueFrom: { secretKeyRef: { name: {{ .Release.Name }}-pg-app, key: username } }
- name: DB_PASSWORD
  valueFrom: { secretKeyRef: { name: {{ .Release.Name }}-pg-app, key: password } }
- name: DATABASE_URL
  value: postgres://$(DB_USER):$(DB_PASSWORD)@{{ .Release.Name }}-pooler:5432/app
- name: REDIS_URL
  value: redis://{{ .Release.Name }}-redis:6379
- name: DB_POOL_MAX
  value: {{ .Values.api.dbPoolMax | quote }}
- name: OTEL_EXPORTER_OTLP_ENDPOINT
  value: {{ .Values.otel.endpoint | quote }}
- name: OTEL_RESOURCE_ATTRIBUTES
  value: service.namespace={{ .Release.Namespace }},deployment.environment={{ .Release.Namespace }},service.version={{ .Values.image.tag }}
{{- end }}
{{- define "docan.secretEnv" -}}
envFrom:
  - secretRef: { name: {{ .Values.appSecret }}, optional: true }
  - secretRef: { name: docan-oncall, optional: true }
{{- if .Values.loadtest.enabled }}
  - secretRef: { name: docan-loadtest, optional: true }
{{- end }}
{{- end }}
{{- define "docan.podSecurity" -}}
securityContext: { runAsNonRoot: true, seccompProfile: { type: RuntimeDefault } }
{{- end }}
{{- define "docan.containerSecurity" -}}
securityContext: { allowPrivilegeEscalation: false, readOnlyRootFilesystem: true, capabilities: { drop: [ALL] } }
{{- end }}
