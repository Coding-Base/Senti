#!/bin/sh
set -e

# Only run migrations and collectstatic for the web backend (gunicorn or runserver)
case "$1" in
    gunicorn*|*runserver*|*manage.py*)
        echo "=== Sentimentri Backend Entrypoint ==="
        echo "Running database migrations..."
        python manage.py migrate --noinput
        echo "Migrations complete."

        echo "Collecting static files..."
        python manage.py collectstatic --noinput 2>/dev/null || true
        ;;
    *)
        echo "=== Sentimentri Worker/Beat Entrypoint ($@) ==="
        # Workers skip migrate and collectstatic
        ;;
esac

echo "Starting: $@"
exec "$@"
