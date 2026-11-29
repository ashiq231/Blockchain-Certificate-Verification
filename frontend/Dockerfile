# ============================================================
#  DIU CertChain — frontend + gateway
#  Stage 1 builds the React app; stage 2 serves it with an
#  unprivileged nginx that also routes /api and /superadmin.
# ============================================================
FROM node:20-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
# Optional build-time overrides of frontend/.env (public values only)
ARG VITE_SUPABASE_URL
ARG VITE_SUPABASE_ANON_KEY
ARG VITE_SITE_URL
ARG VITE_CONTACT_EMAIL
RUN touch .env && for v in VITE_SUPABASE_URL VITE_SUPABASE_ANON_KEY VITE_SITE_URL VITE_CONTACT_EMAIL; do \
      eval val=\"\$$v\"; if [ -n "$val" ]; then sed -i "/^$v=/d" .env; echo "$v=$val" >> .env; fi; done \
 && npm run build

FROM nginxinc/nginx-unprivileged:1.27-alpine
COPY --from=build /app/dist /usr/share/nginx/html
COPY nginx/default.conf.template /etc/nginx/templates/default.conf.template
COPY nginx/security-headers.conf nginx/admin-access.conf /etc/nginx/extra/
COPY --chmod=755 nginx/30-csp.sh /docker-entrypoint.d/30-csp.sh
ENV SUPABASE_URL=https://example.supabase.co \
    SUPABASE_WS_URL=wss://example.supabase.co
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s --retries=3 CMD wget -qO- http://127.0.0.1:8080/ >/dev/null || exit 1
