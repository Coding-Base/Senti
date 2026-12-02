from django.test import SimpleTestCase

from tasks.fetch_tasks import _extract_ig_post_metrics


class InstagramPostMetricsExtractionTests(SimpleTestCase):
    def test_extracts_graphql_reel_metrics(self):
        payload = {
            "data": {
                "xdt_shortcode_media": {
                    "edge_media_preview_like": {"count": 1200},
                    "edge_media_to_parent_comment": {"count": 85},
                    "video_play_count": 45000,
                    "reshare_count": 310,
                    "saved_count": 140,
                    "taken_at_timestamp": 1733000000,
                }
            }
        }
        result = _extract_ig_post_metrics(payload)
        self.assertEqual(result["likes"], 1200)
        self.assertEqual(result["comments_count"], 85)
        self.assertEqual(result["views"], 45000)
        self.assertEqual(result["shares"], 310)
        self.assertEqual(result["saves"], 140)
        self.assertEqual(result["pub_date_str"], 1733000000)

    def test_extracts_items_array_with_ig_play_count(self):
        payload = {
            "data": {
                "items": [
                    {
                        "like_count": 500,
                        "comment_count": 40,
                        "ig_play_count": 18200,
                        "share_count": 22,
                        "save_count": 19,
                    }
                ]
            }
        }
        result = _extract_ig_post_metrics(payload)
        self.assertEqual(result["likes"], 500)
        self.assertEqual(result["comments_count"], 40)
        self.assertEqual(result["views"], 18200)
        self.assertEqual(result["shares"], 22)
        self.assertEqual(result["saves"], 19)

    def test_image_post_falls_back_to_estimated_views_when_play_count_missing(self):
        payload = {
            "data": {
                "xdt_shortcode_media": {
                    "edge_media_preview_like": {"count": 68691},
                    "edge_media_to_comment": {"count": 2127},
                }
            }
        }
        result = _extract_ig_post_metrics(payload)
        self.assertEqual(result["likes"], 68691)
        self.assertEqual(result["comments_count"], 2127)
        self.assertEqual(result["views"], (68691 + 2127) * 5)
        self.assertEqual(result["shares"], 0)
        self.assertEqual(result["saves"], 0)
