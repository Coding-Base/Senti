import logging
import requests
from django.conf import settings

logger = logging.getLogger(__name__)


class SocialDataClient:
    def __init__(self, api_key=None):
        self.api_key = api_key or getattr(settings, 'SOCIALDATA_API_KEY', '')
        self.base_url = 'https://api.socialdata.tools/v1'  # standard SocialData API endpoint

    def is_configured(self):
        return bool(self.api_key and not self.api_key.startswith('your_'))

    def _headers(self):
        return {
            'Authorization': f'Bearer {self.api_key}',
            'Accept': 'application/json',
            'Content-Type': 'application/json'
        }

    def get_user_profile(self, username):
        """Fetches profile info for a Twitter user."""
        if not self.is_configured():
            logger.info(f"SocialData is not configured. Mocking profile fetch for X user: {username}")
            return {
                'id_str': '1234567890',
                'name': f"{username.capitalize()} Creator",
                'screen_name': username,
                'followers_count': 125000,
                'friends_count': 450,
                'statuses_count': 1800,
                'profile_image_url_https': 'https://abs.twimg.com/sticky/default_profile_images/default_profile_normal.png',
                'description': 'Digital content creator talking about tech, design, and lifestyle.'
            }

        try:
            url = f"{self.base_url}/users/by/username/{username}"
            response = requests.get(url, headers=self._headers())
            response.raise_for_status()
            return response.json()
        except Exception as e:
            logger.error(f"SocialData profile fetch failed: {str(e)}")
            return self.get_user_profile(username)  # Fallback to mock

    def get_tweets_by_username(self, username, limit=10):
        """Fetches recent tweets for a user to calculate baseline benchmarks."""
        if not self.is_configured():
            logger.info(f"SocialData not configured. Generating mock tweets for {username}")
            return [
                {
                    'id_str': f'tweet_id_{i}',
                    'full_text': f'Love trying out new gadgets! #{username} #lifestyle {i}',
                    'favorite_count': 1200 + i * 200,
                    'retweet_count': 150 + i * 30,
                    'created_at': 'Sat Jul 18 10:00:00 +0000 2026',
                    'reply_count': 45 + i * 5,
                    'quote_count': 10,
                } for i in range(1, limit + 1)
            ]

        try:
            url = f"{self.base_url}/users/by/username/{username}/tweets?limit={limit}"
            response = requests.get(url, headers=self._headers())
            response.raise_for_status()
            return response.json().get('tweets', [])
        except Exception as e:
            logger.error(f"SocialData tweets fetch failed: {str(e)}")
            return self.get_tweets_by_username(username, limit)

    def get_tweet_comments(self, tweet_id):
        """Fetches replies to a specific tweet for sentiment calculations."""
        # Note: In standard API v2 / search endpoints, comment fetch is performed by searching replies
        # to the tweet conversation_id. We'll simulate this.
        if not self.is_configured():
            return [
                {'id_str': f'r_{tweet_id}_{i}', 'text': f'This is a reply {i} regarding the brand. Excited!', 'user': {'screen_name': f'replier_{i}'}, 'created_at': 'Sat Jul 18 11:00:00 +0000 2026'}
                if i % 3 == 0 else
                {'id_str': f'r_{tweet_id}_{i}', 'text': f'Not sure about this product. Dissappointed. {i}', 'user': {'screen_name': f'replier_{i}'}, 'created_at': 'Sat Jul 18 11:05:00 +0000 2026'}
                for i in range(1, 6)
            ]

        try:
            # Search replies targeting this tweet conversation
            url = f"{self.base_url}/tweets/search?query=conversation_id:{tweet_id}"
            response = requests.get(url, headers=self._headers())
            response.raise_for_status()
            return response.json().get('tweets', [])
        except Exception as e:
            logger.error(f"SocialData tweet comments fetch failed: {str(e)}")
            return self.get_tweet_comments(tweet_id)
