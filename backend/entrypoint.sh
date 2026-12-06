#!/bin/sh
set -e

# Run migrations, collectstatic, and seeds for web containers (skip only for standalone celery worker/beat containers)
case "$1" in
    celery*)
        echo "=== Sentimentri Worker/Beat Entrypoint ($@) ==="
        # Workers skip migrate and collectstatic
        ;;
    *)
        echo "=== Sentimentri Backend Entrypoint ($@) ==="
        echo "Running database migrations..."
        python manage.py migrate --noinput
        echo "Migrations complete."

        echo "Collecting static files..."
        python manage.py collectstatic --noinput 2>/dev/null || true

        if [ "${SEED_PLANS:-true}" = "true" ]; then
            echo "Seeding billing plans..."
            python manage.py seed_plans
        fi

        if [ "${SEED_DEMO_DATA:-false}" = "true" ]; then
            echo "Seeding demo data..."
            python manage.py seed_demo_data
        fi

        if [ "${RUN_CELERY_IN_WEB:-false}" = "true" ]; then
            echo "Starting Celery worker and beat in background..."
            celery -A sentimentri worker --loglevel=info --pool="${CELERY_POOL:-solo}" --concurrency="${CELERY_CONCURRENCY:-1}" --without-gossip --without-mingle --without-heartbeat -Q fetch,sentiment,scoring,reports,scheduled &
            celery -A sentimentri beat --loglevel=info -s /tmp/celerybeat-schedule &
        fi
        ;;
esac

echo "Starting: $@"
exec "$@"
