"""
Idempotent seed command for default subscription plans, top-up config, and preset packs.
Run with: python manage.py seed_plans

Safe to run multiple times — uses update_or_create on slug/name.
"""

from django.core.management.base import BaseCommand
from apps.billing.models import SubscriptionPlan, CreditTopUpConfig, CreditTopUpPack


class Command(BaseCommand):
    help = 'Seed default subscription plans, top-up config, and preset micro-packs.'

    def add_arguments(self, parser):
        parser.add_argument(
            '--force',
            action='store_true',
            help='Overwrite existing plan prices, top-up rates, and pack states with factory defaults.',
        )

    def handle(self, *args, **options):
        force = bool(options.get('force'))
        self.stdout.write(self.style.MIGRATE_HEADING('Seeding Subscription Plans...'))
        self._seed_plans(force=force)
        self.stdout.write(self.style.MIGRATE_HEADING('Seeding Credit Top-Up Config & Packs...'))
        self._seed_topup_config(force=force)
        self.stdout.write(self.style.SUCCESS('✓ Billing seed data complete.'))

    def _seed_plans(self, force: bool = False):
        plans = [
            {
                'slug': 'free-trial',
                'defaults': {
                    'name': 'Free Trial',
                    'description': 'One-time 50-credit trial. Granted automatically after email verification.',
                    'price_ngn': 0,
                    'price_usd': 0,
                    'credits_per_cycle': 50,
                    'cycle_days': 0,  # Non-renewing
                    'is_free_trial': True,
                    'is_active': True,
                    'sort_order': 0,
                    'currency': 'NGN',
                },
            },
            {
                'slug': 'pro',
                'defaults': {
                    'name': 'Pro',
                    'description': 'For growing agencies and brands. 5,000 credits per month.',
                    'price_ngn': 70000,
                    'price_usd': 50,
                    'credits_per_cycle': 5000,
                    'cycle_days': 30,
                    'is_free_trial': False,
                    'is_active': True,
                    'sort_order': 1,
                    'currency': 'NGN',
                },
            },
            {
                'slug': 'premium',
                'defaults': {
                    'name': 'Premium',
                    'description': 'For established agencies managing multiple campaigns. 10,000 credits per month.',
                    'price_ngn': 140000,
                    'price_usd': 100,
                    'credits_per_cycle': 10000,
                    'cycle_days': 30,
                    'is_free_trial': False,
                    'is_active': True,
                    'sort_order': 2,
                    'currency': 'NGN',
                },
            },
            {
                'slug': 'enterprise',
                'defaults': {
                    'name': 'Enterprise',
                    'description': 'For large-scale operations with high-volume analysis needs. 100,000 credits per month.',
                    'price_ngn': 1400000,
                    'price_usd': 1000,
                    'credits_per_cycle': 100000,
                    'cycle_days': 30,
                    'is_free_trial': False,
                    'is_active': True,
                    'sort_order': 3,
                    'currency': 'NGN',
                },
            },
        ]

        for plan_data in plans:
            if force:
                obj, created = SubscriptionPlan.objects.update_or_create(
                    slug=plan_data['slug'],
                    defaults=plan_data['defaults'],
                )
            else:
                obj, created = SubscriptionPlan.objects.get_or_create(
                    slug=plan_data['slug'],
                    defaults=plan_data['defaults'],
                )
            action = 'Created' if created else ('Updated' if force else 'Preserved')
            self.stdout.write(f"  {action}: {obj.name} — ₦{obj.price_ngn:,.0f} ({obj.credits_per_cycle} credits)")

    def _seed_topup_config(self, force: bool = False):
        existing = CreditTopUpConfig.get_active()
        defaults = {
            'rate_per_credit_kobo': 1400,       # ₦14 per credit
            'rate_per_credit_usd_cents': 1,      # $0.01 per credit
            'currency': 'NGN',
            'min_credits': 10,
            'max_credits': 100000,
            'is_active': True,
        }
        if existing:
            if force:
                for key, val in defaults.items():
                    setattr(existing, key, val)
                existing.save()
                action = 'Updated'
            else:
                action = 'Preserved'
            config = existing
        else:
            config = CreditTopUpConfig.objects.create(**defaults)
            action = 'Created'
        self.stdout.write(f"  {action}: Top-Up Config — ₦{config.rate_per_credit_kobo / 100:.2f}/credit")

        # Preset micro-packs
        packs = [
            {'name': '10 Credits', 'credits': 10, 'sort_order': 0},
            {'name': '25 Credits', 'credits': 25, 'sort_order': 1},
            {'name': '50 Credits', 'credits': 50, 'sort_order': 2},
            {'name': '100 Credits', 'credits': 100, 'sort_order': 3},
            {'name': '500 Credits', 'credits': 500, 'sort_order': 4},
        ]

        for pack_data in packs:
            pack_defaults = {
                'credits': pack_data['credits'],
                'sort_order': pack_data['sort_order'],
                'is_active': True,
            }
            if force:
                obj, created = CreditTopUpPack.objects.update_or_create(
                    name=pack_data['name'],
                    config=config,
                    defaults=pack_defaults,
                )
            else:
                obj, created = CreditTopUpPack.objects.get_or_create(
                    name=pack_data['name'],
                    config=config,
                    defaults=pack_defaults,
                )
            price_ngn = obj.price_ngn
            pack_action = 'Created' if created else ('Updated' if force else 'Preserved')
            self.stdout.write(f"  {pack_action}: {obj.name} — ₦{price_ngn:,.0f}")
