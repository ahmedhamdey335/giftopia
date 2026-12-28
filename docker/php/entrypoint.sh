#!/bin/sh
set -e

mkdir -p \
    /var/www/html/storage/app/private \
    /var/www/html/storage/framework/cache/data \
    /var/www/html/storage/framework/sessions \
    /var/www/html/storage/framework/views \
    /var/www/html/storage/logs \
    /var/www/html/bootstrap/cache

chown -R www-data:www-data /var/www/html/storage /var/www/html/bootstrap/cache

if [ "${APP_ENV:-production}" = "production" ] && [ -n "${APP_KEY:-}" ]; then
    runuser -u www-data -- php /var/www/html/artisan config:cache
    runuser -u www-data -- php /var/www/html/artisan route:cache
    runuser -u www-data -- php /var/www/html/artisan view:cache
fi

if [ "$1" = "php-fpm" ]; then
    exec "$@"
fi

exec runuser -u www-data -- "$@"
