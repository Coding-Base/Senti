import logging
import requests
from django.conf import settings

logger = logging.getLogger(__name__)


class SocialDataClient:
    def __init__(self, api_key=None):
        self.api_key = api_key or getattr(settings, 'SOCIALDATA_API_KEY', '')
        self.base_url = 'https://api.socialdata.tools/twitter'  # Standard SocialData API base URL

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
            return self._mock_profile(username)

        try:
            url = f"{self.base_url}/user/{username}"
            response = requests.get(url, headers=self._headers())
            response.raise_for_status()
            return response.json()
        except Exception as e:
            logger.error(f"SocialData profile fetch failed for {username}: {str(e)}")
            return self._mock_profile(username)

    def get_tweets_by_username(self, username, limit=10):
        """Fetches recent tweets for a user to calculate baseline benchmarks."""
        if not self.is_configured():
            logger.info(f"SocialData not configured. Generating mock tweets for {username}")
            return self._mock_tweets(username, limit)

        try:
            url = f"{self.base_url}/search?query=from:{username}"
            response = requests.get(url, headers=self._headers())
            response.raise_for_status()
            return response.json().get('tweets', [])[:limit]
        except Exception as e:
            logger.error(f"SocialData tweets fetch failed for {username}: {str(e)}")
            return self._mock_tweets(username, limit)

    def get_tweet(self, tweet_id):
        """Fetches details for a specific tweet by its ID."""
        if not self.is_configured():
            logger.info(f"SocialData not configured. Generating mock tweet for ID: {tweet_id}")
            return self._mock_tweet(tweet_id)

        try:
            url = f"{self.base_url}/tweets/{tweet_id}"
            response = requests.get(url, headers=self._headers())
            response.raise_for_status()
            return response.json()
        except Exception as e:
            logger.error(f"SocialData tweet fetch failed for {tweet_id}: {str(e)}")
            return self._mock_tweet(tweet_id)

    def get_tweet_comments(self, tweet_id):
        """Fetches replies to a specific tweet for sentiment calculations."""
        if not self.is_configured():
            return self._mock_comments(tweet_id)

        try:
            url = f"{self.base_url}/tweets/{tweet_id}/comments"
            response = requests.get(url, headers=self._headers())
            response.raise_for_status()
            return response.json().get('tweets', [])
        except Exception as e:
            logger.error(f"SocialData tweet comments fetch failed for {tweet_id}: {str(e)}")
            return self._mock_comments(tweet_id)

    # Fallback Helper Mock Methods (To prevent infinite recursion loops)
    def _mock_profile(self, username):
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

    def _mock_tweets(self, username, limit):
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

    def _mock_tweet(self, tweet_id):
        return {
            'id_str': str(tweet_id),
            'full_text': 'This is a mock tweet about the brand! #ad #sponsored',
            'favorite_count': 1520,
            'retweet_count': 240,
            'reply_count': 94,
            'quote_count': 12,
            'views_count': 32400,
            'created_at': 'Sat Jul 18 10:00:00 +0000 2026',
        }

    def _mock_comments(self, tweet_id):
        return [
            {'id_str': f'r_{tweet_id}_{i}', 'text': f'This is a reply {i} regarding the brand. Excited!', 'user': {'screen_name': f'replier_{i}'}, 'created_at': 'Sat Jul 18 11:00:00 +0000 2026'}
            if i % 3 == 0 else
            {'id_str': f'r_{tweet_id}_{i}', 'text': f'Not sure about this product. Dissappointed. {i}', 'user': {'screen_name': f'replier_{i}'}, 'created_at': 'Sat Jul 18 11:05:00 +0000 2026'}
            for i in range(1, 6)
        ]
