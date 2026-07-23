import os
import sys
import django

# Add app directories to path
sys.path.append("/app")

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'sentimentri.settings.development')
django.setup()

from apps.campaigns.serializers import CampaignCreateSerializer
from apps.accounts.models import Workspace, Brand

workspace = Workspace.objects.first()
brand = Brand.objects.first()

print("Workspace:", workspace)
print("Brand:", brand)

s = CampaignCreateSerializer(data={
    'workspace': workspace.id if workspace else 1,
    'name': 'Test Campaign',
    'brand': brand.id if brand else 1,
    'budget': 1000.00,
    'start_date': '2026-07-22',
    'end_date': '2026-07-23',
    'goal': 'Goal test',
    'status': 'DRAFT',
    'influencers': []
})

print("Is valid:", s.is_valid())
print("Errors:", s.errors)
