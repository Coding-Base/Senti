import json
from unittest.mock import MagicMock, patch
from django.test import SimpleTestCase, override_settings
from apps.sentiment.services.llm_service import LLMService
from tasks.sentiment_tasks import _extract_post_caption


class LLMBatchClassificationTests(SimpleTestCase):
    @override_settings(DEEP_SEEK_SECRET="test-secret")
    @patch("apps.sentiment.services.llm_service.requests.post")
    def test_sends_nuanced_system_prompt_and_post_context(self, mock_post):
        mock_resp = MagicMock()
        mock_resp.status_code = 200
        mock_resp.json.return_value = {
            "choices": [{
                "message": {
                    "content": json.dumps({
                        "classifications": [
                            {
                                "id": 0,
                                "tone": "SARCASM",
                                "reason": "Backhanded praise mocking the claim",
                                "sentiment": "NEG",
                                "emotion": "ANGRY",
                            },
                            {
                                "id": 1,
                                "tone": "HYPE",
                                "reason": "Pidgin praise meaning impressive",
                                "sentiment": "POS",
                                "emotion": "EXCITED",
                            },
                        ]
                    })
                }
            }],
            "usage": {"prompt_tokens": 100, "completion_tokens": 40, "total_tokens": 140},
        }
        mock_post.return_value = mock_resp

        result = LLMService.classify_comments_batch(
            [
                {"id": 0, "text": "Nice one o, keep deceiving yourself 👏"},
                {"id": 1, "text": "Mad o! This one choke 🔥"},
            ],
            brand_name="AcmePay",
            post_caption="Try our new instant transfer feature!",
            platform="IG",
            creator_niche="Comedy",
        )

        self.assertEqual(result[0], {"sentiment": "NEG", "emotion": "ANGRY", "tone": "SARCASM"})
        self.assertEqual(result[1], {"sentiment": "POS", "emotion": "EXCITED", "tone": "HYPE"})

        sent_payload = mock_post.call_args.kwargs["json"]
        self.assertEqual(sent_payload["messages"][0]["content"], LLMService.SENTIMENT_SYSTEM_PROMPT)
        user_msg = sent_payload["messages"][1]["content"]
        self.assertIn("AcmePay", user_msg)
        self.assertIn("IG", user_msg)
        self.assertIn("Comedy", user_msg)
        self.assertIn("Try our new instant transfer feature!", user_msg)

    @override_settings(DEEP_SEEK_SECRET="test-secret")
    @patch("apps.sentiment.services.llm_service.requests.post")
    def test_chunks_more_than_50_comments_and_normalizes_invalid_emotion(self, mock_post):
        def side_effect(*args, **kwargs):
            user_msg = kwargs["json"]["messages"][1]["content"]
            lines = [line for line in user_msg.splitlines() if ": " in line and line.split(": ")[0].isdigit()]
            items = []
            for line in lines:
                cid = int(line.split(": ")[0])
                items.append({
                    "id": cid,
                    "tone": "BANTER",
                    "reason": "Playful fan teasing",
                    "sentiment": "POS",
                    "emotion": "UNKNOWN_EMO" if cid == 0 else "HAPPY",
                })
            resp = MagicMock()
            resp.status_code = 200
            resp.json.return_value = {
                "choices": [{"message": {"content": json.dumps({"classifications": items})}}],
                "usage": {},
            }
            return resp

        mock_post.side_effect = side_effect
        comments = [{"id": i, "text": f"Comment {i}"} for i in range(75)]
        result = LLMService.classify_comments_batch(comments)

        self.assertEqual(mock_post.call_count, 2)
        self.assertEqual(len(result), 75)
        self.assertEqual(result[0]["emotion"], "NEUTRAL")
        self.assertEqual(result[74]["sentiment"], "POS")

    def test_extract_post_caption(self):
        self.assertEqual(_extract_post_caption({"caption": "  Buy now!  "}), "Buy now!")
        self.assertEqual(_extract_post_caption({"caption": {"text": "Nested caption"}}), "Nested caption")
        self.assertIsNone(_extract_post_caption(None))
