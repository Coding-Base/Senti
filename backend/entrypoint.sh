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

        if [ "${RUN_CELERY_IN_WEB:-false}" = "true" ]; then
            echo "Starting Celery worker and beat in background..."
            celery -A sentimentri worker --loglevel=info --concurrency="${CELERY_CONCURRENCY:-2}" -Q fetch,sentiment,scoring,reports,scheduled &
            celery -A sentimentri beat --loglevel=info -s /tmp/celerybeat-schedule &
        fi
        ;;
    *)
        echo "=== Sentimentri Worker/Beat Entrypoint ($@) ==="
        # Workers skip migrate and collectstatic
        ;;
esac

echo "Starting: $@"
exec "$@"
