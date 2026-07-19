import logging
import requests
import time
from django.conf import settings

logger = logging.getLogger(__name__)


class ApifyClient:
    def __init__(self, token=None):
        self.token = token or getattr(settings, 'APIFY_API_TOKEN', '')
        self.base_url = 'https://api.apify.com/v2'

    def is_configured(self):
        return bool(self.token and not self.token.startswith('your_'))

    def _headers(self):
        return {
            'Authorization': f'Bearer {self.token}',
            'Content-Type': 'application/json'
        }

    def run_actor_and_get_dataset(self, actor_id, input_data, timeout_secs=180):
        """
        Triggers an actor run, polls until it's finished, and returns the dataset results.
        If API key is not configured, returns mock data based on input.
        """
        if not self.is_configured():
            logger.info(f"Apify is not configured. Returning mock data for actor {actor_id}")
            return self._generate_mock_data(actor_id, input_data)

        try:
            # Trigger run
            url = f"{self.base_url}/acts/{actor_id}/runs"
            response = requests.post(url, json=input_data, headers=self._headers())
            response.raise_for_status()
            run_data = response.json().get('data', {})
            run_id = run_data.get('id')
            dataset_id = run_data.get('defaultDatasetId')

            # Poll run status
            start_time = time.time()
            while time.time() - start_time < timeout_secs:
                status_url = f"{self.base_url}/acts/{actor_id}/runs/{run_id}"
                status_resp = requests.get(status_url, headers=self._headers())
                status_resp.raise_for_status()
                status = status_resp.json().get('data', {}).get('status')
                
                if status == 'SUCCEEDED':
                    break
                elif status in ['FAILED', 'ABORTED', 'TIMED-OUT']:
                    raise Exception(f"Apify actor run {run_id} failed with status: {status}")
                
                time.sleep(5)
            else:
                raise Exception(f"Apify actor run timed out after {timeout_secs} seconds")

            # Get dataset items
            dataset_url = f"{self.base_url}/datasets/{dataset_id}/items"
            items_resp = requests.get(dataset_url, headers=self._headers())
            items_resp.raise_for_status()
            return items_resp.json()

        except Exception as e:
            logger.error(f"Apify API error: {str(e)}. Falling back to mock data.")
            return self._generate_mock_data(actor_id, input_data)

    def _generate_mock_data(self, actor_id, input_data):
        """Generates realistic mock data for testing."""
        if 'instagram' in actor_id:
            # Mock Instagram Post / Profile Data
            username = input_data.get('username', 'creator_ig')
            return [
                {
                    'id': f'post_{i}',
                    'shortCode': f'C123{i}xyz',
                    'url': f'https://www.instagram.com/p/C123{i}xyz/',
                    'caption': f'Exploring the brand! #{username} #ad',
                    'commentsCount': 120 + i * 45,
                    'likesCount': 2300 + i * 500,
                    'videoViewCount': 15000 + i * 2000 if i % 2 == 0 else None,
                    'timestamp': '2026-07-18T12:00:00.000Z',
                    'ownerUsername': username,
                    'latestComments': [
                        {'id': f'c_{i}_1', 'text': 'This looks amazing! Love it.', 'ownerUsername': 'fan_1', 'timestamp': '2026-07-18T12:10:00Z'},
                        {'id': f'c_{i}_2', 'text': f'Is this sponsored by {username}? Great brand.', 'ownerUsername': 'fan_2', 'timestamp': '2026-07-18T12:15:00Z'},
                        {'id': f'c_{i}_3', 'text': 'Not a big fan of this to be honest.', 'ownerUsername': 'fan_3', 'timestamp': '2026-07-18T12:20:00Z'},
                        {'id': f'c_{i}_4', 'text': 'Wow, where can I get one? excited!', 'ownerUsername': 'fan_4', 'timestamp': '2026-07-18T12:25:00Z'},
                        {'id': f'c_{i}_5', 'text': 'Meh, average.', 'ownerUsername': 'fan_5', 'timestamp': '2026-07-18T12:30:00Z'},
                    ]
                } for i in range(1, 4)
            ]
        elif 'tiktok' in actor_id:
            # Mock TikTok Data
            username = input_data.get('username', 'creator_tt')
            return [
                {
                    'id': f'tiktok_{i}',
                    'url': f'https://www.tiktok.com/@{username}/video/7382910283{i}',
                    'desc': f'Check this out! #foryou #brand',
                    'commentCount': 350 + i * 80,
                    'diggCount': 4200 + i * 1100,  # TikTok likes
                    'playCount': 45000 + i * 8000,  # TikTok views
                    'shareCount': 80 + i * 20,
                    'createTime': 1781870400 + i * 3600,
                    'author': {'uniqueId': username},
                    'latestComments': [
                        {'id': f'tc_{i}_1', 'text': 'This is fire!', 'author': 'user_1', 'createTime': 1781871000},
                        {'id': f'tc_{i}_2', 'text': 'I need this brand in my life, excited!', 'author': 'user_2', 'createTime': 1781871200},
                        {'id': f'tc_{i}_3', 'text': 'Terrible video format.', 'author': 'user_3', 'createTime': 1781871400},
                        {'id': f'tc_{i}_4', 'text': 'Is it true?', 'author': 'user_4', 'createTime': 1781871600},
                        {'id': f'tc_{i}_5', 'text': 'Absolutely stunning.', 'author': 'user_5', 'createTime': 1781871800},
                    ]
                } for i in range(1, 4)
            ]
        return []
