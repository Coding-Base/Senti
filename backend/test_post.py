import os
import sys
import django

# Add app directories to path
sys.path.append("/app")

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'sentimentri.settings.development')
django.setup()

from django.test import Client
from apps.accounts.models import Workspace, Brand, User
from rest_framework_simplejwt.tokens import RefreshToken

user = User.objects.first()
workspace = Workspace.objects.first()
brand = Brand.objects.first()

refresh = RefreshToken.for_user(user)
access_token = str(refresh.access_token)

c = Client()

# Let's perform a dry run of validation by posting empty/bad inputs to see the DRF output formats!
# 1. Test empty fields
res1 = c.post('/api/v1/campaigns/', {}, content_type='application/json', HTTP_AUTHORIZATION=f'Bearer {access_token}')
print("TEST 1 - Empty body:")
print("Status Code:", res1.status_code)
print("Content:", res1.content.decode('utf-8'))
print("-" * 50)

# 2. Test valid campaign format
res2 = c.post('/api/v1/campaigns/', {
    'workspace': workspace.id if workspace else 1,
    'name': 'Test Campaign',
    'brand': brand.id if brand else 1,
    'budget': 1000.00,
    'start_date': '2026-07-22',
    'end_date': '2026-07-23',
    'goal': 'Goal test',
    'status': 'DRAFT',
    'influencers': []
}, content_type='application/json', HTTP_AUTHORIZATION=f'Bearer {access_token}')
print("TEST 2 - Valid campaign body:")
print("Status Code:", res2.status_code)
print("Content:", res2.content.decode('utf-8'))
print("-" * 50)
