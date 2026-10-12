# ============================================================
#  DIU CertChain — admin panel (served at /superadmin/)
# ============================================================
FROM node:20-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
ARG VITE_SUPABASE_URL
ARG VITE_SUPABASE_ANON_KEY
RUN touch .env && for v in VITE_SUPABASE_URL VITE_SUPABASE_ANON_KEY; do \
      eval val=\"\$$v\"; if [ -n "$val" ]; then sed -i "/^$v=/d" .env; echo "$v=$val" >> .env; fi; done \
 && npm run build

FROM nginxinc/nginx-unprivileged:1.27-alpine
COPY --from=build /app/dist /usr/share/nginx/html/superadmin
COPY nginx/default.conf /etc/nginx/conf.d/default.conf
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s --retries=3 CMD wget -qO- http://127.0.0.1:8080/superadmin/ >/dev/null || exit 1
