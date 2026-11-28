"""
Prometheus metrics collectors for Celery task observability.

Captures task execution duration, success/failure counters, and queue depths
using Celery signals (task_prerun, task_postrun, task_failure, task_retry, task_revoked).
"""
import time
import logging
from prometheus_client import Counter, Histogram, Gauge
from celery.signals import (
    task_prerun, task_postrun, task_failure,
    task_retry, task_revoked,
    worker_ready, worker_shutting_down,
)

logger = logging.getLogger(__name__)

# ─── Counters ────────────────────────────────────────────────
CELERY_TASKS_TOTAL = Counter(
    'celery_tasks_total',
    'Total number of Celery tasks executed',
    ['task_name', 'queue', 'status']
)

CELERY_TASKS_RETRIED = Counter(
    'celery_tasks_retried_total',
    'Total number of Celery task retries',
    ['task_name', 'queue']
)

# ─── Histograms ──────────────────────────────────────────────
CELERY_TASK_DURATION = Histogram(
    'celery_task_duration_seconds',
    'Time spent executing Celery tasks',
    ['task_name', 'queue'],
    buckets=(0.1, 0.5, 1.0, 2.5, 5.0, 10.0, 30.0, 60.0, 120.0, 300.0)
)

# ─── Gauges ──────────────────────────────────────────────────
CELERY_ACTIVE_TASKS = Gauge(
    'celery_active_tasks',
    'Number of currently executing Celery tasks',
    ['task_name', 'queue']
)

CELERY_WORKERS_ONLINE = Gauge(
    'celery_workers_online',
    'Number of online Celery workers'
)

# Internal tracking for task start times (task_id -> start_time)
_task_start_times = {}

# ─── Queue name mapping ─────────────────────────────────────
TASK_QUEUE_MAP = {
    'tasks.fetch_tasks.fetch_influencer_profile_task': 'fetch',
    'tasks.fetch_tasks.fetch_tracked_post_metrics_task': 'fetch',
    'tasks.fetch_tasks.poll_active_posts_scheduled': 'fetch',
    'tasks.sentiment_tasks.analyze_post_comments_task': 'sentiment',
    'tasks.sentiment_tasks.analyze_organic_post_comments_task': 'sentiment',
    'tasks.scoring_tasks.calculate_centi_score_task': 'scoring',
    'tasks.scoring_tasks.recalculate_all_centi_scores_daily': 'scoring',
    'tasks.report_tasks.generate_pdf_report_task': 'reports',
    'tasks.influencer_tasks.fetch_global_influencer_task': 'fetch',
    'tasks.influencer_tasks.refresh_global_influencer_task': 'fetch',
    'tasks.influencer_tasks.check_stale_influencers_scheduled': 'fetch',
    'apps.billing.tasks.expire_lapsed_subscriptions': 'scheduled',
}


def _get_queue(task_name):
    return TASK_QUEUE_MAP.get(task_name, 'default')


def get_redis_client():
    try:
        import redis
        from django.conf import settings
        url = getattr(settings, 'REDIS_URL', None) or getattr(settings, 'CELERY_BROKER_URL', 'redis://redis:6379/0')
        return redis.Redis.from_url(url, decode_responses=True, socket_timeout=1.0)
    except Exception as e:
        logger.debug(f"Redis not accessible for metrics: {e}")
        return None


# ─── Signal Handlers ─────────────────────────────────────────

@task_prerun.connect
def on_task_prerun(sender=None, task_id=None, task=None, **kwargs):
    task_name = sender.name if sender else (getattr(task, 'name', None) or 'unknown')
    queue = _get_queue(task_name)
    if task_id:
        _task_start_times[task_id] = time.monotonic()
    CELERY_ACTIVE_TASKS.labels(task_name=task_name, queue=queue).inc()
    try:
        r = get_redis_client()
        if r and task_id:
            r.hset(f'celery:active_task:{task_id}', mapping={
                'task_name': task_name,
                'queue': queue,
                'started_at': str(time.time()),
            })
            r.expire(f'celery:active_task:{task_id}', 3600)
            r.incr(f'celery:queue_active:{queue}')
    except Exception:
        pass


@task_postrun.connect
def on_task_postrun(sender=None, task_id=None, task=None, state=None, **kwargs):
    task_name = sender.name if sender else (getattr(task, 'name', None) or 'unknown')
    queue = _get_queue(task_name)

    start = _task_start_times.pop(task_id, None) if task_id else None
    duration = 0.0
    if start:
        duration = time.monotonic() - start
        CELERY_TASK_DURATION.labels(task_name=task_name, queue=queue).observe(duration)

    CELERY_ACTIVE_TASKS.labels(task_name=task_name, queue=queue).dec()
    status = 'SUCCESS' if state == 'SUCCESS' else (state or 'UNKNOWN')
    CELERY_TASKS_TOTAL.labels(task_name=task_name, queue=queue, status=status).inc()

    try:
        r = get_redis_client()
        if r:
            key = f'celery:telemetry:{task_name}'
            pipe = r.pipeline()
            pipe.hincrby(key, 'total', 1)
            pipe.hincrby(key, 'executions', 1)
            if status == 'SUCCESS':
                pipe.hincrby(key, 'success', 1)
            else:
                pipe.hincrby(key, 'failure', 1)
            if duration > 0:
                pipe.hincrbyfloat(key, 'total_duration_s', round(duration, 3))
                pipe.hset(key, 'last_duration_s', round(duration, 3))
            pipe.hset(key, 'queue', queue)
            pipe.hset(key, 'last_run_at', time.time())
            if task_id:
                pipe.delete(f'celery:active_task:{task_id}')
                pipe.decr(f'celery:queue_active:{queue}')
            pipe.execute()
    except Exception as e:
        logger.debug(f"Error persisting postrun telemetry to Redis: {e}")


@task_failure.connect
def on_task_failure(sender=None, task_id=None, exception=None, **kwargs):
    task_name = sender.name if sender else 'unknown'
    queue = _get_queue(task_name)
    CELERY_TASKS_TOTAL.labels(task_name=task_name, queue=queue, status='FAILURE').inc()

    start = _task_start_times.pop(task_id, None) if task_id else None
    duration = 0.0
    if start:
        duration = time.monotonic() - start
        CELERY_TASK_DURATION.labels(task_name=task_name, queue=queue).observe(duration)
    CELERY_ACTIVE_TASKS.labels(task_name=task_name, queue=queue).dec()

    try:
        r = get_redis_client()
        if r:
            key = f'celery:telemetry:{task_name}'
            pipe = r.pipeline()
            pipe.hincrby(key, 'total', 1)
            pipe.hincrby(key, 'executions', 1)
            pipe.hincrby(key, 'failure', 1)
            if duration > 0:
                pipe.hincrbyfloat(key, 'total_duration_s', round(duration, 3))
            pipe.hset(key, 'queue', queue)
            if task_id:
                pipe.delete(f'celery:active_task:{task_id}')
                pipe.decr(f'celery:queue_active:{queue}')
            pipe.execute()
    except Exception as e:
        logger.debug(f"Error persisting failure telemetry to Redis: {e}")


@task_retry.connect
def on_task_retry(sender=None, request=None, **kwargs):
    task_name = sender.name if sender else 'unknown'
    queue = _get_queue(task_name)
    CELERY_TASKS_RETRIED.labels(task_name=task_name, queue=queue).inc()
    try:
        r = get_redis_client()
        if r:
            r.hincrby(f'celery:telemetry:{task_name}', 'retried', 1)
    except Exception:
        pass


@task_revoked.connect
def on_task_revoked(sender=None, request=None, **kwargs):
    task_name = sender.name if sender else 'unknown'
    queue = _get_queue(task_name)
    CELERY_TASKS_TOTAL.labels(task_name=task_name, queue=queue, status='REVOKED').inc()
    task_id = getattr(request, 'id', None)
    if task_id:
        _task_start_times.pop(task_id, None)
    CELERY_ACTIVE_TASKS.labels(task_name=task_name, queue=queue).dec()
    try:
        r = get_redis_client()
        if r:
            key = f'celery:telemetry:{task_name}'
            r.hincrby(key, 'revoked', 1)
            if task_id:
                r.delete(f'celery:active_task:{task_id}')
                r.decr(f'celery:queue_active:{queue}')
    except Exception:
        pass


@worker_ready.connect
def on_worker_ready(sender=None, **kwargs):
    CELERY_WORKERS_ONLINE.inc()


@worker_shutting_down.connect
def on_worker_shutdown(sender=None, **kwargs):
    CELERY_WORKERS_ONLINE.dec()

