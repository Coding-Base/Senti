import tempfile
from types import SimpleNamespace
from unittest.mock import MagicMock, patch

from django.test import RequestFactory, SimpleTestCase, override_settings

from apps.core.services.storage import _guess_content_type, download_bytes, upload_bytes
from apps.influencers.serializers import InfluencerSerializer
from apps.influencers.services.avatar_storage import (
    MAX_AVATAR_BYTES,
    _is_safe_avatar_url,
    fetch_remote_avatar_bytes,
    is_stored_avatar_ref,
    persist_global_avatar,
    resolve_public_avatar_url,
)
from apps.influencers.services.profile_fetcher import ProfileFetcher
from apps.influencers.views import _serve_avatar_proxy


class AvatarStorageTests(SimpleTestCase):
    def test_guess_content_type_supports_images_and_octet_stream_default(self):
        self.assertEqual(_guess_content_type("avatars/global/1.jpg"), "image/jpeg")
        self.assertEqual(_guess_content_type("avatars/global/1.jpeg"), "image/jpeg")
        self.assertEqual(_guess_content_type("avatars/global/1.png"), "image/png")
        self.assertEqual(_guess_content_type("avatars/global/1.webp"), "image/webp")
        self.assertEqual(_guess_content_type("avatars/global/1.gif"), "image/gif")
        self.assertEqual(_guess_content_type("reports/1.pdf"), "application/pdf")
        self.assertEqual(_guess_content_type("blobs/1.bin"), "application/octet-stream")

    def test_is_stored_avatar_ref_restricts_to_avatar_keys(self):
        self.assertTrue(is_stored_avatar_ref("storage://avatars/global/12.jpg"))
        self.assertTrue(is_stored_avatar_ref("storage://avatars/global/99.webp"))
        self.assertFalse(is_stored_avatar_ref("storage://publications/report.html"))
        self.assertFalse(is_stored_avatar_ref("storage://avatars/global/../secret.jpg"))
        self.assertFalse(is_stored_avatar_ref("https://pbs.twimg.com/profile_images/1/a.jpg"))

    def test_local_storage_roundtrip_and_max_bytes(self):
        with tempfile.TemporaryDirectory() as tmpdir:
            with override_settings(
                MEDIA_ROOT=tmpdir,
                SUPABASE_URL="",
                SUPABASE_SERVICE_ROLE_KEY="",
                SUPABASE_STORAGE_BUCKET="",
            ):
                upload_bytes("avatars/global/55.png", b"png-bytes", content_type="image/png")
                self.assertEqual(download_bytes("avatars/global/55.png"), (b"png-bytes", "image/png"))
                self.assertIsNone(download_bytes("avatars/global/55.png", max_bytes=4))
                self.assertIsNone(download_bytes("../etc/passwd"))

    def test_ssrf_url_validation(self):
        self.assertFalse(_is_safe_avatar_url("file:///etc/passwd"))
        self.assertFalse(_is_safe_avatar_url("https://scontent.cdninstagram.com:8080/a.jpg"))
        self.assertFalse(_is_safe_avatar_url("https://evil.example.org/a.jpg"))

        with patch("apps.influencers.services.avatar_storage.socket.getaddrinfo") as mock_dns:
            mock_dns.return_value = [(2, 1, 6, "", ("127.0.0.1", 0))]
            self.assertFalse(_is_safe_avatar_url("https://scontent.cdninstagram.com/a.jpg"))

            mock_dns.return_value = [(10, 1, 6, "", ("::ffff:169.254.169.254", 0, 0, 0))]
            self.assertFalse(_is_safe_avatar_url("https://scontent.cdninstagram.com/a.jpg"))

            mock_dns.return_value = [(2, 1, 6, "", ("0.0.0.0", 0))]
            self.assertFalse(_is_safe_avatar_url("https://scontent.cdninstagram.com/a.jpg"))

    @patch("apps.influencers.services.avatar_storage.socket.getaddrinfo")
    @patch("apps.influencers.services.avatar_storage.requests.get")
    def test_fetch_remote_avatar_rejects_redirect_and_oversize(self, mock_get, mock_dns):
        mock_dns.return_value = [(2, 1, 6, "", ("157.240.22.174", 0))]

        redirect_resp = MagicMock()
        redirect_resp.__enter__.return_value = redirect_resp
        redirect_resp.status_code = 302
        mock_get.return_value = redirect_resp
        self.assertIsNone(fetch_remote_avatar_bytes("https://scontent.cdninstagram.com/a.jpg"))

        oversize_resp = MagicMock()
        oversize_resp.__enter__.return_value = oversize_resp
        oversize_resp.status_code = 200
        oversize_resp.headers = {"Content-Type": "image/jpeg"}
        oversize_resp.iter_content.return_value = [b"x" * (MAX_AVATAR_BYTES + 1)]
        mock_get.return_value = oversize_resp
        self.assertIsNone(fetch_remote_avatar_bytes("https://scontent.cdninstagram.com/a.jpg"))

    def test_resolve_public_avatar_url(self):
        rf = RequestFactory()
        req = rf.get("/api/v1/influencers/global-catalog/")

        self.assertEqual(
            resolve_public_avatar_url("storage://avatars/global/42.jpg", global_id=42),
            "/api/v1/influencers/global/42/avatar/",
        )
        self.assertEqual(
            resolve_public_avatar_url("storage://avatars/global/42.jpg", global_id=42, request=req),
            "http://testserver/api/v1/influencers/global/42/avatar/",
        )
        self.assertEqual(
            resolve_public_avatar_url("https://pbs.twimg.com/profile_images/1/a.jpg", global_id=42),
            "https://pbs.twimg.com/profile_images/1/a.jpg",
        )

    def test_influencer_serializer_avatar_url_is_read_only(self):
        self.assertIn("avatar_url", InfluencerSerializer.Meta.read_only_fields)

    @patch("apps.influencers.services.avatar_storage.upload_bytes", return_value="avatars/global/7.jpg")
    @patch("apps.influencers.services.avatar_storage.socket.getaddrinfo")
    @patch("apps.influencers.services.avatar_storage.requests.get")
    def test_persist_global_avatar_uploads_to_storage(self, mock_get, mock_dns, mock_upload):
        mock_dns.return_value = [(2, 1, 6, "", ("157.240.22.174", 0))]
        mock_resp = MagicMock()
        mock_resp.__enter__.return_value = mock_resp
        mock_resp.status_code = 200
        mock_resp.headers = {"Content-Type": "image/jpeg; charset=binary"}
        mock_resp.iter_content.return_value = [b"\xff\xd8\xff\xe0test-jpeg"]
        mock_get.return_value = mock_resp

        global_inf = SimpleNamespace(id=7, avatar_url=None, save=MagicMock())
        ok = persist_global_avatar(
            global_inf,
            "https://scontent.cdninstagram.com/v/t51.2885-19/avatar.jpg?oe=1234",
        )

        self.assertTrue(ok)
        mock_upload.assert_called_once_with(
            "avatars/global/7.jpg",
            b"\xff\xd8\xff\xe0test-jpeg",
            content_type="image/jpeg",
        )
        self.assertEqual(global_inf.avatar_url, "storage://avatars/global/7.jpg")
        global_inf.save.assert_called_once_with(update_fields=["avatar_url"])

    @patch("apps.influencers.services.avatar_storage.fetch_remote_avatar_bytes", return_value=None)
    def test_persist_global_avatar_preserves_existing_storage_ref_and_blocks_unsafe_fallback(self, _mock_fetch):
        global_inf = SimpleNamespace(
            id=8,
            avatar_url="storage://avatars/global/8.png",
            save=MagicMock(),
        )
        self.assertFalse(persist_global_avatar(global_inf, "https://scontent.cdninstagram.com/expired.jpg"))
        self.assertEqual(global_inf.avatar_url, "storage://avatars/global/8.png")
        global_inf.save.assert_not_called()

        empty_inf = SimpleNamespace(id=9, avatar_url=None, save=MagicMock())
        self.assertFalse(persist_global_avatar(empty_inf, "https://evil.example.org/avatar.jpg"))
        self.assertIsNone(empty_inf.avatar_url)
        empty_inf.save.assert_not_called()

    @patch("apps.influencers.services.profile_fetcher.persist_global_avatar", return_value=True)
    def test_profile_fetcher_persists_avatar_once_per_run(self, mock_persist):
        fetcher = ProfileFetcher()
        gi = SimpleNamespace(id=15)
        fetcher._persist_avatar_for_run(gi, "https://scontent.cdninstagram.com/a.jpg")
        fetcher._persist_avatar_for_run(gi, "https://pbs.twimg.com/profile_images/1/b.jpg")
        mock_persist.assert_called_once_with(gi, "https://scontent.cdninstagram.com/a.jpg")

    @patch("apps.influencers.views.load_stored_avatar_bytes")
    @patch("apps.influencers.views.fetch_remote_avatar_bytes")
    def test_serve_avatar_proxy_reads_from_storage_with_csp_headers(self, mock_remote, mock_load):
        mock_load.return_value = (b"\x89PNG\r\n\x1a\npayload", "image/png")

        resp = _serve_avatar_proxy("Asherkine", "storage://avatars/global/9.png")

        self.assertEqual(resp.status_code, 200)
        self.assertEqual(resp["Content-Type"], "image/png")
        self.assertEqual(resp["Content-Security-Policy"], "default-src 'none'; sandbox")
        self.assertEqual(resp["X-Content-Type-Options"], "nosniff")
        self.assertEqual(resp.content, b"\x89PNG\r\n\x1a\npayload")
        mock_load.assert_called_once_with("storage://avatars/global/9.png")
        mock_remote.assert_not_called()

    def test_serve_avatar_proxy_rejects_arbitrary_storage_keys(self):
        resp = _serve_avatar_proxy("Asherkine", "storage://publications/secret.html")
        self.assertEqual(resp.status_code, 200)
        self.assertIn("image/svg+xml", resp["Content-Type"])
        self.assertEqual(resp["Content-Security-Policy"], "default-src 'none'; sandbox")
