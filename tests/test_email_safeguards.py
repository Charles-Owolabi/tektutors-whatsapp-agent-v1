import uuid
import datetime
import pytest
from unittest.mock import patch, AsyncMock
from fastapi.testclient import TestClient
from sqlalchemy import select, delete

from app.main import app, init_db_and_seed
from app.database import AsyncSessionLocal
from app.models import EmailLog, ScheduledEmail, EmailSuppression
from app.email_service import (
    send_email_async,
    schedule_email_async,
    process_due_scheduled_emails,
    is_email_suppressed,
    _send_resend_email_async,
)


@pytest.mark.asyncio
async def test_unsubscribe_get_and_post_suppresses_and_cancels_scheduled():
    await init_db_and_seed()
    test_email = f"unsub.{uuid.uuid4().hex[:8]}@gmail.com"

    # Schedule a future email for this user
    sched = await schedule_email_async(
        to_email=test_email,
        subject="Drip Day 1",
        body_markdown="Hi {{name}}, welcome!",
        scheduled_for=datetime.datetime.now() + datetime.timedelta(hours=5),
        to_name="Unsub Tester",
        campaign_type="daily_drip_nurture",
    )
    sched_id = sched["scheduled_id"]

    with TestClient(app) as client:
        # 1. GET /unsubscribe renders branded confirmation HTML and suppresses
        r_get = client.get(f"/unsubscribe?email={test_email}")
        assert r_get.status_code == 200
        assert "You've Been Unsubscribed" in r_get.text
        assert test_email in r_get.text

        # 2. RFC 8058 POST /unsubscribe returns 200 JSON
        test_email_2 = f"rfc8058.{uuid.uuid4().hex[:8]}@gmail.com"
        r_post = client.post(
            f"/unsubscribe?email={test_email_2}",
            data={"List-Unsubscribe": "One-Click"},
        )
        assert r_post.status_code == 200
        assert r_post.json()["status"] == "unsubscribed"

        # 3. Suppressions list endpoint returns both
        r_list = client.get("/api/emails/suppressions")
        assert r_list.status_code == 200
        emails = {row["email"] for row in r_list.json()["suppressions"]}
        assert test_email in emails
        assert test_email_2 in emails

    # Scheduled email should now be cancelled
    async with AsyncSessionLocal() as db:
        rec = (await db.execute(select(ScheduledEmail).where(ScheduledEmail.id == sched_id))).scalar_one_or_none()
        assert rec is not None
        assert rec.status == "cancelled"

    # Subsequent send_email_async must skip dispatch without touching Resend/SMTP
    with patch("app.email_service._send_resend_email_async", new_callable=AsyncMock) as mock_resend, \
         patch("app.email_service._send_smtp_email_sync") as mock_smtp:
        res = await send_email_async(
            recipient_email=test_email,
            recipient_name="Unsub Tester",
            subject="Should Not Send",
            body_markdown="Hello",
        )
        assert res["status"] == "cancelled"
        assert res.get("suppressed") is True
        mock_resend.assert_not_called()
        mock_smtp.assert_not_called()


@pytest.mark.asyncio
async def test_resend_webhook_updates_log_and_suppresses_bounces():
    await init_db_and_seed()
    test_email = f"bounce.{uuid.uuid4().hex[:8]}@gmail.com"
    msg_id = f"re_test_{uuid.uuid4().hex[:10]}"

    async def fake_resend(*args, **kwargs):
        meta_out = kwargs.get("meta_out")
        if meta_out is not None:
            meta_out["provider_message_id"] = msg_id
        return True

    with patch("app.email_service._send_resend_email_async", side_effect=fake_resend), \
         patch.dict("os.environ", {"RESEND_API_KEY": "re_dummy_key"}):
        res = await send_email_async(
            recipient_email=test_email,
            recipient_name="Bounce Lead",
            subject="Welcome",
            body_markdown="Hello {{name}}",
        )
        assert res["status"] == "sent"
        assert res["provider_message_id"] == msg_id
        log_id = res["log_id"]

    with TestClient(app) as client:
        # 1. Delivered event updates log to 'delivered'
        r1 = client.post("/api/webhooks/resend", json={
            "type": "email.delivered",
            "data": {"email_id": msg_id, "to": [test_email]},
        })
        assert r1.status_code == 200
        assert r1.json()["updated_log_id"] == log_id
        assert r1.json()["suppressed"] is False

        # 2. Opened event upgrades status to 'opened'
        r2 = client.post("/api/webhooks/resend", json={
            "type": "email.opened",
            "data": {"email_id": msg_id, "to": [test_email]},
        })
        assert r2.status_code == 200

        # 3. Bounced event updates log to 'bounced' AND auto-suppresses recipient
        r3 = client.post("/api/webhooks/resend", json={
            "type": "email.bounced",
            "data": {
                "email_id": msg_id,
                "to": [test_email],
                "bounce": {"message": "550 5.1.1 User unknown"},
            },
        })
        assert r3.status_code == 200
        assert r3.json()["suppressed"] is True

    async with AsyncSessionLocal() as db:
        log_rec = (await db.execute(select(EmailLog).where(EmailLog.id == log_id))).scalar_one_or_none()
        assert log_rec.status == "bounced"
        assert "550" in (log_rec.error_message or "")

    assert await is_email_suppressed(test_email) == "bounced"


@pytest.mark.asyncio
async def test_overdue_drip_cooldown_prevents_burst_bomb():
    await init_db_and_seed()
    test_email = f"cooldown.{uuid.uuid4().hex[:8]}@gmail.com"
    now = datetime.datetime.now()

    # Clear unrelated due pending rows so our test batch is isolated
    async with AsyncSessionLocal() as db:
        await db.execute(delete(ScheduledEmail).where(
            ScheduledEmail.status == "pending",
            ScheduledEmail.scheduled_for <= now,
        ))
        await db.commit()

    # Insert 3 overdue drip emails for the same recipient (simulating 3 days of downtime)
    ids = []
    for i in range(3):
        s = await schedule_email_async(
            to_email=test_email,
            subject=f"Overdue Day {i + 1}",
            body_markdown="Hi {{name}}, step update.",
            scheduled_for=now - datetime.timedelta(hours=72 - i * 24),
            to_name="Cooldown Tester",
            campaign_type="daily_drip_nurture",
            sequence_day=i + 1,
        )
        ids.append(s["scheduled_id"])

    with patch("app.email_service._send_resend_email_async", new_callable=AsyncMock, return_value=True), \
         patch("app.email_service._send_smtp_email_sync", return_value=True):
        processed = await process_due_scheduled_emails()

    by_id = {p["id"]: p for p in processed if p["id"] in ids}
    assert len(by_id) == 3
    # Only Day 1 should have been sent; Days 2 and 3 must be rescheduled forward (+24h, +48h)
    assert by_id[ids[0]]["status"] in ("sent", "delivered")
    assert by_id[ids[1]]["status"] == "rescheduled"
    assert by_id[ids[2]]["status"] == "rescheduled"

    # Verify rescheduled timestamps are staggered in the future (> 20h from now)
    async with AsyncSessionLocal() as db:
        r2 = (await db.execute(select(ScheduledEmail).where(ScheduledEmail.id == ids[1]))).scalar_one_or_none()
        r3 = (await db.execute(select(ScheduledEmail).where(ScheduledEmail.id == ids[2]))).scalar_one_or_none()
        assert r2.status == "pending"
        assert r3.status == "pending"
        assert (r2.scheduled_for - now).total_seconds() >= 23 * 3600
        assert (r3.scheduled_for - r2.scheduled_for).total_seconds() >= 23 * 3600


@pytest.mark.asyncio
async def test_resend_429_retry_with_backoff():
    """Verify _send_resend_email_async retries HTTP 429 and captures provider_message_id on retry success."""
    class DummyResp:
        def __init__(self, status_code, body, headers=None):
            self.status_code = status_code
            self._body = body
            self.text = str(body)
            self.headers = headers or {}

        def json(self):
            return self._body

    calls = []

    class DummyClient:
        async def post(self, url, headers=None, json=None):
            calls.append(json)
            if len(calls) == 1:
                return DummyResp(429, {"message": "Too many requests"}, headers={"Retry-After": "0.01"})
            return DummyResp(200, {"id": "re_retry_ok_123"})

    meta = {}
    with patch("app.email_service._get_email_http_client", return_value=DummyClient()), \
         patch.dict("os.environ", {"RESEND_API_KEY": "re_test_key", "SMTP_FROM_EMAIL": "info@contact.tektutors.com.ng"}):
        ok = await _send_resend_email_async(
            to_email="learner@gmail.com",
            subject="Retry Test",
            html_content="<p>Hello</p>",
            text_content="Hello",
            meta_out=meta,
        )
    assert ok is True
    assert len(calls) == 2
    assert meta.get("provider_message_id") == "re_retry_ok_123"


def test_gzip_middleware_compresses_dashboard():
    with TestClient(app) as client:
        resp = client.get("/dashboard", headers={"Accept-Encoding": "gzip"})
        assert resp.status_code == 200
        assert resp.headers.get("content-encoding") == "gzip"
