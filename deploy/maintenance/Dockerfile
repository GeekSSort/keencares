# The page visitors get while the shop restarts after a deploy (the backend takes about two minutes to pass its health check, and until it does
# Traefik has no route for the shop and answers a bare "404 page not found"). Traefik sends a host here only when its real router is missing
# (priority 1 in docker-compose.dokploy.yml), so a healthy shop never shows it.
FROM nginx:alpine
COPY default.conf /etc/nginx/conf.d/default.conf
COPY maintenance.html /usr/share/nginx/html/maintenance.html
