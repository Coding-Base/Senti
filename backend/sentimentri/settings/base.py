import os
from pathlib import Path
import environ

# Build paths inside the project like this: BASE_DIR / 'subdir'.
BASE_DIR = Path(__file__).resolve().parent.parent.parent

# Initialize environment variables
env = environ.Env(
    DEBUG=(bool, False),
    SECRET_KEY=(str),
    ALLOWED_HOSTS=(list, ['localhost', '127.0.0.1']),
    DATABASE_URL=(str, 'postgres://sentimentri:sentimentri_pass@db:5432/sentimentri_db'),
    REDIS_URL=(str, 'redis://redis:6379/0'),
    APIFY_API_TOKEN=(str, ''),
    SOCIALDATA_API_KEY=(str, ''),
    DAILY_CREDIT_BUDGET_CAP=(float, 50.00),
)

# Read .env file if it exists (at BASE_DIR / '../.env' or BASE_DIR / '.env')
env_file_path = BASE_DIR.parent / '.env'
if env_file_path.exists():
    environ.Env.read_env(str(env_file_path))
else:
    local_env = BASE_DIR / '.env'
    if local_env.exists():
        environ.Env.read_env(str(local_env))

SECRET_KEY = env('SECRET_KEY')
DEBUG = env('DEBUG')
ALLOWED_HOSTS = env('ALLOWED_HOSTS')

# Application definition
INSTALLED_APPS = [
    'django_prometheus',
    'django.contrib.admin',
    'django.contrib.auth',
    'django.contrib.contenttypes',
    'django.contrib.sessions',
    'django.contrib.messages',
    'django.contrib.staticfiles',
    'django.contrib.humanize',
    
    # Third party apps
    'rest_framework',
    'rest_framework_simplejwt',
    'rest_framework_simplejwt.token_blacklist',
    'corsheaders',
    
    # Project apps
    'apps.accounts.apps.AccountsConfig',
    'apps.influencers.apps.InfluencersConfig',
    'apps.campaigns.apps.CampaignsConfig',
    'apps.sentiment.apps.SentimentConfig',
    'apps.scoring.apps.ScoringConfig',
    'apps.reports.apps.ReportsConfig',
    'apps.admin_panel.apps.AdminPanelConfig',
    'apps.billing.apps.BillingConfig',
]

MIDDLEWARE = [
    'django_prometheus.middleware.PrometheusBeforeMiddleware',
    'corsheaders.middleware.CorsMiddleware',
    'django.middleware.security.SecurityMiddleware',
    'apps.billing.middleware.ip_blacklist.IPBlacklistMiddleware',
    'django.contrib.sessions.middleware.SessionMiddleware',
    'django.middleware.common.CommonMiddleware',
    'django.middleware.csrf.CsrfViewMiddleware',
    'django.contrib.auth.middleware.AuthenticationMiddleware',
    'django.contrib.messages.middleware.MessageMiddleware',
    'django.middleware.clickjacking.XFrameOptionsMiddleware',
    'django_prometheus.middleware.PrometheusAfterMiddleware',
]

ROOT_URLCONF = 'sentimentri.urls'

TEMPLATES = [
    {
        'BACKEND': 'django.template.backends.django.DjangoTemplates',
        'DIRS': [BASE_DIR / 'templates'],
        'APP_DIRS': True,
        'OPTIONS': {
            'context_processors': [
                'django.template.context_processors.debug',
                'django.template.context_processors.request',
                'django.contrib.auth.context_processors.auth',
                'django.contrib.messages.context_processors.messages',
            ],
        },
    },
]

WSGI_APPLICATION = 'sentimentri.wsgi.application'
ASGI_APPLICATION = 'sentimentri.asgi.application'

# Database
# https://docs.djangoproject.com/en/5.0/ref/settings/#databases
_db_config = env.db('DATABASE_URL')
_db_config['ENGINE'] = 'django_prometheus.db.backends.postgresql'
DATABASES = {
    'default': _db_config
}

# Password validation
# https://docs.djangoproject.com/en/5.0/ref/settings/#auth-password-validators
AUTH_PASSWORD_VALIDATORS = [
    {
        'NAME': 'django.contrib.auth.password_validation.UserAttributeSimilarityValidator',
    },
    {
        'NAME': 'django.contrib.auth.password_validation.MinimumLengthValidator',
    },
    {
        'NAME': 'django.contrib.auth.password_validation.CommonPasswordValidator',
    },
    {
        'NAME': 'django.contrib.auth.password_validation.NumericPasswordValidator',
    },
]

# Custom User Model
AUTH_USER_MODEL = 'accounts.User'

# Internationalization
# https://docs.djangoproject.com/en/5.0/topics/i18n/
LANGUAGE_CODE = 'en-us'
TIME_ZONE = 'UTC'
USE_I18N = True
USE_TZ = True

# Static files (CSS, JavaScript, Images)
# https://docs.djangoproject.com/en/5.0/howto/static-files/
STATIC_URL = '/static/'
STATIC_ROOT = BASE_DIR / 'staticfiles'

MEDIA_URL = '/media/'
MEDIA_ROOT = BASE_DIR / 'media'

# ─── Supabase Storage (Media / PDF Reports) ───────────────────────────────────
SUPABASE_URL = env('SUPABASE_URL', default='').rstrip('/')
SUPABASE_SERVICE_ROLE_KEY = env('SUPABASE_SERVICE_ROLE_KEY', default='')
SUPABASE_STORAGE_BUCKET = env('SUPABASE_STORAGE_BUCKET', default='publications')

# Default primary key field type
# https://docs.djangoproject.com/en/5.0/ref/settings/#default-auto-field
DEFAULT_AUTO_FIELD = 'django.db.models.BigAutoField'

# REST Framework Configuration
REST_FRAMEWORK = {
    'DEFAULT_AUTHENTICATION_CLASSES': (
        'rest_framework_simplejwt.authentication.JWTAuthentication',
    ),
    'DEFAULT_PERMISSION_CLASSES': (
        'rest_framework.permissions.IsAuthenticated',
    ),
}

# CORS settings
from corsheaders.defaults import default_headers

CORS_ALLOW_ALL_ORIGINS = False
CORS_ALLOWED_ORIGINS = env.list('CORS_ALLOWED_ORIGINS', default=[
    'http://localhost:3000',
    'http://127.0.0.1:3000',
])
CORS_ALLOW_CREDENTIALS = True
CORS_ALLOW_HEADERS = [
    *default_headers,
    'x-workspace-id',
    'x-use-personal-credits',
]
CSRF_TRUSTED_ORIGINS = env.list('CSRF_TRUSTED_ORIGINS', default=[
    'http://localhost:3000',
    'http://127.0.0.1:3000',
])

# Google OAuth2
GOOGLE_OAUTH_CLIENT_ID = env('GOOGLE_OAUTH_CLIENT_ID', default='')

# JWT Configuration
from datetime import timedelta
SIMPLE_JWT = {
    'ACCESS_TOKEN_LIFETIME': timedelta(minutes=60),
    'REFRESH_TOKEN_LIFETIME': timedelta(days=7),
    'ROTATE_REFRESH_TOKENS': True,
    'BLACKLIST_AFTER_ROTATION': True,
    'ALGORITHM': 'HS256',
    'SIGNING_KEY': SECRET_KEY,
    'AUTH_HEADER_TYPES': ('Bearer',),
}

# Celery Configuration
from celery.schedules import crontab

REDIS_URL = env('REDIS_URL')
CELERY_BROKER_URL = REDIS_URL
CELERY_RESULT_BACKEND = REDIS_URL
CELERY_ACCEPT_CONTENT = ['json']
CELERY_TASK_SERIALIZER = 'json'
CELERY_RESULT_SERIALIZER = 'json'
CELERY_TIMEZONE = TIME_ZONE
CELERY_IMPORTS = (
    'tasks.fetch_tasks',
    'tasks.scoring_tasks',
    'tasks.sentiment_tasks',
    'tasks.report_tasks',
    'tasks.influencer_tasks',
    'apps.billing.tasks',
)

CELERY_TASK_ROUTES = {
    'tasks.fetch_tasks.*': {'queue': 'fetch'},
    'tasks.influencer_tasks.*': {'queue': 'fetch'},
    'tasks.sentiment_tasks.*': {'queue': 'sentiment'},
    'tasks.scoring_tasks.*': {'queue': 'scoring'},
    'tasks.report_tasks.*': {'queue': 'reports'},
    'apps.billing.tasks.*': {'queue': 'scheduled'},
}

CELERY_BEAT_SCHEDULE = {
    # Post monitoring: Runs every 15 minutes and ONLY polls posts whose platform-configured
    # interval (managed by Super Admins in Admin -> Polling Settings / PlatformPollingDefaults)
    # has elapsed (next_poll_at <= now).
    'poll-active-posts-by-user-schedule': {
        'task': 'tasks.fetch_tasks.poll_active_posts_scheduled',
        'schedule': timedelta(minutes=15),
        'options': {'queue': 'fetch'},
    },
    'expire-lapsed-subscriptions-hourly': {
        'task': 'apps.billing.tasks.expire_lapsed_subscriptions',
        'schedule': timedelta(hours=1),
        'options': {'queue': 'scheduled'},
    },
    # Note: Influencer freshness checks and Centi score recalculations are strictly
    # manual to conserve API credits, triggered ONLY when the user clicks 'Recalculate'.
}

# Third Party API Integration Keys
APIFY_API_TOKEN = env('APIFY_API_TOKEN', default='')
SOCIALDATA_API_KEY = env('SOCIALDATA_API_KEY', default='')
DEEP_SEEK_SECRET = env('DEEP_SEEK_SECRET', default='')

# SociaVault — unified social media data API (replaces Apify + SocialData)
SOCIAL_VAULT_API_KEY = env('SOCIAL_VAULT_API_KEY', default='')

# Budget Caps
DAILY_CREDIT_BUDGET_CAP = env('DAILY_CREDIT_BUDGET_CAP')

# Role-Specific Admin Registration Keys (Legacy — will be deprecated after invite system ships)
SUPER_ADMIN_ACCESS_KEY = env('SUPER_ADMIN_ACCESS_KEY', default='')
DEVELOPER_ACCESS_KEY = env('DEVELOPER_ACCESS_KEY', default='')
SUPPORT_ACCESS_KEY = env('SUPPORT_ACCESS_KEY', default='')

# Frontend URL — used in invitation email links
FRONTEND_URL = env('FRONTEND_URL', default='http://localhost:3000')

# ─── Billing & Credit Engine Configuration ────────────────────────────────────
PAYSTACK_SECRET_KEY = env('PAYSTACK_SECRET_KEY', default='')
PAYSTACK_PUBLIC_KEY = env('PAYSTACK_PUBLIC_KEY', default='')
PAYSTACK_WEBHOOK_SECRET = env('PAYSTACK_WEBHOOK_SECRET', default='')
PAYSTACK_WEBHOOK_IPS = env.list('PAYSTACK_WEBHOOK_IPS', default=['52.31.139.75', '52.49.173.169', '52.214.14.220'])
PAYSTACK_WEBHOOK_ALLOWLIST_ENABLED = env.bool('PAYSTACK_WEBHOOK_ALLOWLIST_ENABLED', default=False)
FIELD_ENCRYPTION_KEY = env('FIELD_ENCRYPTION_KEY', default='')

# Trusted reverse proxy headers for client IP extraction
TRUSTED_PROXY_IPS = env.list('TRUSTED_PROXY_IPS', default=[])
TRUSTED_PROXY_DEPTH = env.int('TRUSTED_PROXY_DEPTH', default=1)
TRUST_CLOUDFLARE_HEADERS = env.bool('TRUST_CLOUDFLARE_HEADERS', default=False)
EMAIL_MX_CHECK_ENABLED = env.bool('EMAIL_MX_CHECK_ENABLED', default=True)
WEBHOOK_SECRET = env('WEBHOOK_SECRET', default='')

# Credit pricing defaults (overridden via Admin CreditTopUpConfig)
CREDIT_RATE_PER_CREDIT_KOBO = 1400  # ₦14 per credit
FREE_TRIAL_CREDITS = 50

# ─── Email Configuration (Mailjet SMTP / Mailgun / Console Fallback) ──────────
MAILJET_API_KEY = env('MAILJET_API_KEY', default='')
MAILJET_SECRET_KEY = env('MAILJET_SECRET_KEY', default='')
MAILJET_SENDER_EMAIL = env('MAILJET_SENDER_EMAIL', default='')
MAILJET_SENDER_NAME = env('MAILJET_SENDER_NAME', default='Senti')

_default_email_backend = (
    'django.core.mail.backends.smtp.EmailBackend'
    if (MAILJET_API_KEY and MAILJET_SECRET_KEY)
    else 'django.core.mail.backends.console.EmailBackend'
)
EMAIL_BACKEND = env('EMAIL_BACKEND', default='') or _default_email_backend
_default_from_email = (
    f"{MAILJET_SENDER_NAME} <{MAILJET_SENDER_EMAIL}>"
    if MAILJET_SENDER_EMAIL
    else 'Sentimentri <noreply@sentimentri.com>'
)
DEFAULT_FROM_EMAIL = env('DEFAULT_FROM_EMAIL', default='') or _default_from_email

EMAIL_HOST = env('EMAIL_HOST', default='in-v3.mailjet.com')
EMAIL_PORT = env.int('EMAIL_PORT', default=587)
EMAIL_USE_TLS = env.bool('EMAIL_USE_TLS', default=True)
EMAIL_HOST_USER = env('EMAIL_HOST_USER', default=MAILJET_API_KEY)
EMAIL_HOST_PASSWORD = env('EMAIL_HOST_PASSWORD', default=MAILJET_SECRET_KEY)

MAILGUN_API_KEY = env('MAILGUN_API_KEY', default='')
MAILGUN_DOMAIN = env('MAILGUN_DOMAIN', default='')
MAILGUN_BASE_URL = env('MAILGUN_BASE_URL', default='https://api.mailgun.net')
