#!/bin/sh
# Writes the security headers with the configured Supabase URL into a writable location.
set -e
mkdir -p /tmp/nginx-extra
envsubst '${SUPABASE_URL} ${SUPABASE_WS_URL}' < /etc/nginx/extra/security-headers.conf > /tmp/nginx-extra/security-headers.conf
cp /etc/nginx/extra/admin-access.conf /tmp/nginx-extra/admin-access.conf
sed -i 's|/etc/nginx/extra/|/tmp/nginx-extra/|g' /etc/nginx/conf.d/default.conf
