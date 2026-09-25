import logging
from django.utils import timezone
from apps.influencers.models import Influencer, PlatformMetrics, OrganicBenchmark, FetchJob
from apps.integrations.apify.client import ApifyClient
from apps.integrations.socialdata.client import SocialDataClient
from apps.integrations.router import IntegrationRouter

logger = logging.getLogger(__name__)


class ProfileFetcher:
    def __init__(self):
        self.apify_client = ApifyClient()
        self.socialdata_client = SocialDataClient()

    def fetch_and_benchmark_influencer(self, influencer_id):
        """
        Main orchestration service. Ingests handles for IG, TT, and X,
        saves platform metrics, fetches organic benchmarks (top 10 posts),
        and updates the influencer model with basic aggregates.
        """
        try:
            influencer = Influencer.objects.get(pk=influencer_id)
        except Influencer.DoesNotExist:
            logger.error(f"Influencer with ID {influencer_id} not found.")
            return False

        logger.info(f"Starting profile fetch & benchmark for influencer: {influencer.display_name}")

        influencer.last_fetch_attempt_at = timezone.now()
        influencer.save()

        try:
            # 1. Fetch Instagram Metrics if handle exists
            if influencer.ig_handle:
                self._fetch_instagram_profile(influencer)

            # 2. Fetch TikTok Metrics if handle exists
            if influencer.tiktok_handle:
                self._fetch_tiktok_profile(influencer)

            # 3. Fetch Twitter/X Metrics if handle exists
            if influencer.x_handle:
                self._fetch_twitter_profile(influencer)

            # Recalculate Senti Score and per-platform RE/AAR/CR metrics
            from apps.scoring.services.calculator import SentiScoreCalculator
            SentiScoreCalculator.calculate_senti_score(influencer.id)

            influencer.consecutive_fetch_failures = 0
            influencer.last_fetch_error = None
            influencer.save()
            return True
        except Exception as e:
            err_msg = str(e)
            logger.error(f"Failed fetching influencer metrics: {err_msg}")
            influencer.last_fetch_error = err_msg
            influencer.consecutive_fetch_failures = (influencer.consecutive_fetch_failures or 0) + 1
            influencer.save()
            return False

    def _fetch_instagram_profile(self, influencer):
        if FetchJob.is_daily_cap_exceeded(0.0500):
            FetchJob.objects.create(
                entity_type='INFLUENCER',
                entity_id=influencer.id,
                provider='APIFY',
                status='FAIL',
                error_message="Daily API credit budget cap exceeded."
            )
            logger.warning(f"Aborting Instagram profile fetch for {influencer.display_name} due to credit cap.")
            return

        job = FetchJob.objects.create(
            entity_type='INFLUENCER',
            entity_id=influencer.id,
            provider='APIFY',
            status='RUNNING'
        )

        try:
            input_data = {
                "usernames": [influencer.ig_handle],
                "resultsLimit": 15
            }
            # instagram scraper actor ID
            actor_id = "apify/instagram-profile-scraper"
            
            results = self.apify_client.run_actor_and_get_dataset(actor_id, input_data)


            
            if not results:
                raise Exception("No data returned from Instagram scraper")

            # Extract real followers dynamically from Apify Instagram Scraper output keys
            followers = 0
            for p in results:
                f_count = (
                    p.get('ownerProfile', {}).get('followersCount') or
                    p.get('owner', {}).get('followersCount') or
                    p.get('followersCount') or
                    p.get('followers_count')
                )
                if f_count:
                    try:
                        followers = int(f_count)
                        break
                    except (ValueError, TypeError):
                        pass

            # Dynamically update creator avatar if it is currently a default placeholder image
            avatar = None
            for p in results:
                avatar = (
                    p.get('profilePicUrl') or
                    p.get('profilePicUrlHD') or
                    p.get('authorMeta', {}).get('avatar') or
                    p.get('authorMeta', {}).get('profilePicUrl') or
                    p.get('ownerProfile', {}).get('profilePicUrl')
                )
                if avatar:
                    break
            if avatar and (not influencer.avatar_url or 'default_profile' in influencer.avatar_url):
                influencer.avatar_url = avatar
                influencer.save()

            # Extract posts: loop over nested latestPosts if present, otherwise treat results as posts list
            posts = []
            if results and isinstance(results[0], dict) and 'latestPosts' in results[0]:
                posts = results[0].get('latestPosts', [])
            else:
                posts = results

            likes_total = sum((p.get('likesCount') or p.get('like_count') or p.get('likes') or 0) for p in posts)
            comments_total = sum((p.get('commentsCount') or p.get('comment_count') or p.get('comments') or 0) for p in posts)
            shares_total = sum((p.get('sharesCount') or p.get('share_count') or p.get('shares') or 0) for p in posts)
            saves_total = sum((p.get('savesCount') or p.get('save_count') or p.get('saves') or p.get('saved_count') or 0) for p in posts)
            views_total = sum((p.get('videoViewCount') or p.get('view_count') or p.get('views') or p.get('playCount') or 0) for p in posts)
            posts_count = len(posts)
            
            avg_likes = likes_total / posts_count if posts_count > 0 else 0
            avg_comments = comments_total / posts_count if posts_count > 0 else 0
            avg_shares = shares_total / posts_count if posts_count > 0 else 0
            avg_saves = saves_total / posts_count if posts_count > 0 else 0
            avg_views = views_total / posts_count if posts_count > 0 else 0
            
            # If IG organic photo posts lack view count, approximate views as at least interactions * 5
            total_avg_interactions = avg_likes + avg_comments + avg_shares + avg_saves
            if avg_views == 0 and total_avg_interactions > 0:
                avg_views = int(total_avg_interactions * 5)

            engagement_rate = (total_avg_interactions / followers) * 100 if followers > 0 else 0.0

            # Update or create platform metrics
            PlatformMetrics.objects.update_or_create(
                influencer=influencer,
                platform='IG',
                defaults={
                    'followers': followers,
                    'engagement_rate': round(engagement_rate, 4),
                    'avg_views': int(avg_views),
                    'avg_likes': int(avg_likes),
                    'avg_comments': int(avg_comments),
                    'avg_shares': int(avg_shares),
                    'avg_saves': int(avg_saves),
                    'avg_reposts': 0,
                    'raw_api_response': results,
                    'fetched_at': timezone.now()
                }
            )

            # Store organic benchmarks (top 10 posts)
            OrganicBenchmark.objects.filter(influencer=influencer, platform='IG').delete()
            for post in posts[:10]:
                likes = post.get('likesCount') or post.get('like_count') or post.get('likes') or 0
                comments = post.get('commentsCount') or post.get('comment_count') or post.get('comments') or 0
                shares = post.get('sharesCount') or post.get('share_count') or post.get('shares') or 0
                saves = post.get('savesCount') or post.get('save_count') or post.get('saves') or 0
                views = post.get('videoViewCount') or post.get('view_count') or post.get('views') or 0
                if views == 0 and (likes + comments) > 0:
                    views = int((likes + comments) * 5)
                post_url = (
                    post.get('url') or 
                    post.get('post_url') or 
                    post.get('link') or 
                    (f"https://www.instagram.com/p/{post.get('shortCode')}/" if post.get('shortCode') else '') or
                    (f"https://www.instagram.com/p/{post.get('id')}/" if post.get('id') else '') or
                    (f"https://www.instagram.com/{(influencer.ig_handle or '').lstrip('@').strip()}/" if influencer.ig_handle else '')
                )
                OrganicBenchmark.objects.create(
                    influencer=influencer,
                    platform='IG',
                    post_url=post_url,
                    views=views,
                    likes=likes,
                    comments_count=comments,
                    shares=shares,
                    saves=saves,
                    reposts=0,
                    engagement_total=likes + comments + shares + saves,
                    post_text=post.get('caption') or post.get('text') or '',
                    post_created_at=post.get('timestamp') or post.get('datetime') or None
                )

            # Mark job successful
            job.status = 'DONE'
            job.cost_credits = 0.0500  # standard charge mock
            job.raw_response = results
            job.completed_at = timezone.now()
            job.save()

        except Exception as e:
            logger.error(f"Error fetching Instagram profile: {str(e)}")
            job.status = 'FAIL'
            job.error_message = str(e)
            job.completed_at = timezone.now()
            job.save()

    def _fetch_tiktok_profile(self, influencer):
        if FetchJob.is_daily_cap_exceeded(0.0800):
            FetchJob.objects.create(
                entity_type='INFLUENCER',
                entity_id=influencer.id,
                provider='APIFY',
                status='FAIL',
                error_message="Daily API credit budget cap exceeded."
            )
            logger.warning(f"Aborting TikTok profile fetch for {influencer.display_name} due to credit cap.")
            return

        job = FetchJob.objects.create(
            entity_type='INFLUENCER',
            entity_id=influencer.id,
            provider='APIFY',
            status='RUNNING'
        )

        try:
            input_data = {
                "profiles": [influencer.tiktok_handle],
                "resultsPerPage": 15
            }
            actor_id = "clockworks/tiktok-scraper"
            
            results = self.apify_client.run_actor_and_get_dataset(actor_id, input_data)



            
            if not results:
                raise Exception("No data returned from TikTok scraper")

            posts_count = len(results)
            
            # Extract real followers dynamically from Apify TikTok Scraper output keys
            followers = 0
            for p in results:
                f_count = (
                    p.get('authorMeta', {}).get('followerCount') or
                    p.get('authorMeta', {}).get('fans') or
                    p.get('author', {}).get('followerCount') or
                    p.get('authorStats', {}).get('followerCount') or
                    p.get('followerCount')
                )
                if f_count:
                    try:
                        followers = int(f_count)
                        break
                    except (ValueError, TypeError):
                        pass

            # Dynamically update creator avatar if it is currently a default placeholder image
            avatar = None
            for p in results:
                avatar = (
                    p.get('authorMeta', {}).get('avatar') or
                    p.get('author', {}).get('avatar')
                )
                if avatar:
                    break
            if avatar and (not influencer.avatar_url or 'default_profile' in influencer.avatar_url):
                influencer.avatar_url = avatar
                influencer.save()

            likes_total = sum(p.get('diggCount', 0) for p in results)
            comments_total = sum(p.get('commentCount', 0) for p in results)
            views_total = sum(p.get('playCount', 0) for p in results)
            shares_total = sum(p.get('shareCount', 0) for p in results)
            saves_total = sum((p.get('collectCount') or p.get('saveCount') or 0) for p in results)
            
            avg_likes = likes_total / posts_count if posts_count > 0 else 0
            avg_comments = comments_total / posts_count if posts_count > 0 else 0
            avg_views = views_total / posts_count if posts_count > 0 else 0
            avg_shares = shares_total / posts_count if posts_count > 0 else 0
            avg_saves = saves_total / posts_count if posts_count > 0 else 0
            total_avg_eng = avg_likes + avg_comments + avg_shares + avg_saves
            engagement_rate = (total_avg_eng / followers) * 100 if followers > 0 else 0.0

            PlatformMetrics.objects.update_or_create(
                influencer=influencer,
                platform='TT',
                defaults={
                    'followers': followers,
                    'engagement_rate': round(engagement_rate, 4),
                    'avg_views': int(avg_views),
                    'avg_likes': int(avg_likes),
                    'avg_comments': int(avg_comments),
                    'avg_shares': int(avg_shares),
                    'avg_saves': int(avg_saves),
                    'avg_reposts': 0,
                    'raw_api_response': results,
                    'fetched_at': timezone.now()
                }
            )

            OrganicBenchmark.objects.filter(influencer=influencer, platform='TT').delete()
            for post in results[:10]:
                likes = post.get('diggCount', 0)
                comments = post.get('commentCount', 0)
                shares = post.get('shareCount', 0)
                saves = post.get('collectCount') or post.get('saveCount') or 0
                # Robust TikTok post URL resolution
                post_url = (
                    post.get('webVideoUrl') or
                    post.get('url') or
                    post.get('videoUrl') or
                    post.get('post_url') or
                    post.get('shareUrl') or
                    (f"https://www.tiktok.com/@{(influencer.tiktok_handle or '').lstrip('@').strip()}/video/{post.get('id')}" if post.get('id') else '') or
                    (f"https://www.tiktok.com/@{(influencer.tiktok_handle or '').lstrip('@').strip()}" if influencer.tiktok_handle else '')
                )
                OrganicBenchmark.objects.create(
                    influencer=influencer,
                    platform='TT',
                    post_url=post_url,
                    views=post.get('playCount', 0),
                    likes=likes,
                    comments_count=comments,
                    shares=shares,
                    saves=saves,
                    reposts=0,
                    engagement_total=likes + comments + shares + saves,
                    post_text=post.get('text') or post.get('desc') or '',
                    post_created_at=post.get('createTimeISO') or post.get('createTime') or None
                )

            job.status = 'DONE'
            job.cost_credits = 0.0800
            job.raw_response = results
            job.completed_at = timezone.now()
            job.save()

        except Exception as e:
            logger.error(f"Error fetching TikTok profile: {str(e)}")
            job.status = 'FAIL'
            job.error_message = str(e)
            job.completed_at = timezone.now()
            job.save()

    def _fetch_twitter_profile(self, influencer):
        if FetchJob.is_daily_cap_exceeded(0.0200):
            FetchJob.objects.create(
                entity_type='INFLUENCER',
                entity_id=influencer.id,
                provider='SOCIALDATA',
                status='FAIL',
                error_message="Daily API credit budget cap exceeded."
            )
            logger.warning(f"Aborting Twitter profile fetch for {influencer.display_name} due to credit cap.")
            return

        job = FetchJob.objects.create(
            entity_type='INFLUENCER',
            entity_id=influencer.id,
            provider='SOCIALDATA',
            status='RUNNING'
        )

        try:
            profile = self.socialdata_client.get_user_profile(influencer.x_handle)
            tweets = self.socialdata_client.get_tweets_by_username(influencer.x_handle)

            if not profile or not tweets:
                raise Exception("No data returned from SocialData API")

            followers = profile.get('followers_count', 0)
            tweets_count = len(tweets)
            likes_total = sum(t.get('favorite_count', 0) for t in tweets)
            comments_total = sum(t.get('reply_count', 0) for t in tweets)
            retweets_total = sum(t.get('retweet_count', 0) for t in tweets)
            saves_total = sum(t.get('bookmark_count', 0) for t in tweets)
            views_total = sum(t.get('views_count', 0) or 0 for t in tweets)
            
            avg_likes = likes_total / tweets_count if tweets_count > 0 else 0
            avg_comments = comments_total / tweets_count if tweets_count > 0 else 0
            avg_retweets = retweets_total / tweets_count if tweets_count > 0 else 0
            avg_saves = saves_total / tweets_count if tweets_count > 0 else 0
            avg_views = views_total / tweets_count if tweets_count > 0 else 0
            
            # For X, retweets act as reposts/shares and bookmarks act as saves
            avg_engagement = avg_likes + avg_retweets + avg_comments + avg_saves
            engagement_rate = (avg_engagement / followers) * 100 if followers > 0 else 0.0

            # X (Twitter) avatars are highly reliable and do not expire or have CORS issues like IG/TikTok.
            # We prioritize them and always overwrite to ensure the UI has a working image.
            avatar = profile.get('profile_image_url_https')
            if avatar:
                # Fetch a higher resolution image instead of the small thumbnail
                avatar = avatar.replace('_normal', '_400x400')
                influencer.avatar_url = avatar
                influencer.save()

            PlatformMetrics.objects.update_or_create(
                influencer=influencer,
                platform='X',
                defaults={
                    'followers': followers,
                    'engagement_rate': round(engagement_rate, 4),
                    'avg_views': int(avg_views),
                    'avg_likes': int(avg_likes),
                    'avg_comments': int(avg_comments),
                    'avg_shares': 0,
                    'avg_saves': int(avg_saves),
                    'avg_reposts': int(avg_retweets),
                    'raw_api_response': {'profile': profile, 'tweets': tweets},
                    'fetched_at': timezone.now()
                }
            )

            OrganicBenchmark.objects.filter(influencer=influencer, platform='X').delete()
            from dateutil import parser as date_parser
            for tweet in tweets[:10]:
                likes = tweet.get('favorite_count', 0)
                replies = tweet.get('reply_count', 0)
                retweets = tweet.get('retweet_count', 0)
                bookmarks = tweet.get('bookmark_count', 0)
                
                t_date = None
                created_at_val = tweet.get('tweet_created_at') or tweet.get('created_at')
                if created_at_val:
                    try:
                        t_date = date_parser.parse(created_at_val)
                    except Exception:
                        pass

                OrganicBenchmark.objects.create(
                    influencer=influencer,
                    platform='X',
                    post_url=f"https://x.com/{influencer.x_handle}/status/{tweet.get('id_str', '')}",
                    views=tweet.get('views_count', 0) or 0,
                    likes=likes,
                    comments_count=replies,
                    shares=0,
                    saves=bookmarks,
                    reposts=retweets,
                    engagement_total=likes + replies + retweets + bookmarks,
                    post_text=tweet.get('full_text') or tweet.get('text') or '',
                    post_created_at=t_date
                )

            job.status = 'DONE'
            job.cost_credits = 0.0200
            job.raw_response = {'profile': profile, 'tweets': tweets}
            job.completed_at = timezone.now()
            job.save()

        except Exception as e:
            logger.error(f"Error fetching Twitter profile: {str(e)}")
            job.status = 'FAIL'
            job.error_message = str(e)
            job.completed_at = timezone.now()
            job.save()
