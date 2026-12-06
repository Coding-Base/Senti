"""
Campaign Lifecycle Service
==========================
Handles manual campaign completion (`end_campaign`) and automatic completion
(`complete_expired_campaigns`) when a campaign's `end_date` has passed.
Campaigns without an `end_date` remain active until ended manually.
"""

from django.db import transaction
from django.utils import timezone

from apps.campaigns.models import Campaign, TrackedPost

ENDABLE_CAMPAIGN_STATUSES = (
    Campaign.Statuses.ACTIVE,
    Campaign.Statuses.STOPPED,
    Campaign.Statuses.APPROVED,
)


class CampaignLifecycleError(Exception):
    """Raised when a campaign status transition is invalid."""


def complete_expired_campaigns(campaign_qs=None) -> int:
    """
    Transition any running/paused/approved campaign whose `end_date` is strictly
    before today (`end_date < localdate()`) to `COMPLETED` and pause its tracked posts.
    Campaigns with `end_date=None` are never auto-ended.
    Returns the number of campaigns completed.
    """
    today = timezone.localdate()
    base_qs = campaign_qs if campaign_qs is not None else Campaign.objects.all()
    expired_ids = list(
        base_qs.filter(
            status__in=ENDABLE_CAMPAIGN_STATUSES,
            end_date__isnull=False,
            end_date__lt=today,
        ).values_list("id", flat=True)
    )
    if not expired_ids:
        return 0

    with transaction.atomic():
        locked_ids = list(
            Campaign.objects.select_for_update()
            .filter(
                id__in=expired_ids,
                status__in=ENDABLE_CAMPAIGN_STATUSES,
                end_date__isnull=False,
                end_date__lt=today,
            )
            .values_list("id", flat=True)
        )
        if not locked_ids:
            return 0
        Campaign.objects.filter(id__in=locked_ids).update(
            status=Campaign.Statuses.COMPLETED
        )
        TrackedPost.objects.filter(campaign_inf__campaign_id__in=locked_ids).update(
            status=TrackedPost.Statuses.PAUSED,
            next_poll_at=None,
        )
    return len(locked_ids)


def end_campaign(campaign_id: int) -> Campaign:
    """
    Atomically end a campaign (`COMPLETED`) and pause all background polling on
    its tracked posts. Rejects unlaunched (`PROPOSAL`/`DRAFT`) or already-ended campaigns.
    """
    with transaction.atomic():
        campaign = Campaign.objects.select_for_update().get(pk=campaign_id)
        if campaign.status == Campaign.Statuses.COMPLETED:
            raise CampaignLifecycleError("Campaign has already ended.")
        if campaign.status not in ENDABLE_CAMPAIGN_STATUSES:
            raise CampaignLifecycleError(
                f"Campaigns in {campaign.status} status cannot be ended."
            )

        campaign.status = Campaign.Statuses.COMPLETED
        campaign.save(update_fields=["status"])

        TrackedPost.objects.filter(campaign_inf__campaign=campaign).update(
            status=TrackedPost.Statuses.PAUSED,
            next_poll_at=None,
        )
        return campaign
