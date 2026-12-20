import io
import uuid
import pytest
from unittest.mock import patch, AsyncMock
from fastapi.testclient import TestClient

from app.main import app


def test_csv_upload_auto_saves_and_reuses_contact_list():
    tag = uuid.uuid4().hex[:8]
    csv_bytes = (
        "Full Name,Email,Course,Phone\n"
        f"Ada Test,ada.{tag}@example.com,Data Analytics & BI Accelerator,08011112222\n"
        f"Bola Test,bola.{tag}@example.com,SQL for Data Analysis,08033334444\n"
    ).encode("utf-8")

    with TestClient(app) as client:
        # 1. Uploading CSV automatically persists it to saved contact lists
        r_prev = client.post(
            "/api/emails/csv-preview",
            files={"file": (f"cohort_{tag}.csv", io.BytesIO(csv_bytes), "text/csv")},
            data={"list_name": f"Cohort List {tag}"},
        )
        assert r_prev.status_code == 200
        prev_data = r_prev.json()
        assert prev_data["valid_count"] == 2
        assert "saved_list" in prev_data
        list_id = prev_data["saved_list"]["id"]
        assert prev_data["saved_list"]["name"] == f"Cohort List {tag}"

        # 2. Appears in GET /api/emails/contact-lists
        r_lists = client.get("/api/emails/contact-lists")
        assert r_lists.status_code == 200
        found = next((x for x in r_lists.json()["lists"] if x["id"] == list_id), None)
        assert found is not None
        assert found["valid_count"] == 2

        # 3. Fetch full contacts from GET /api/emails/contact-lists/{id}
        r_detail = client.get(f"/api/emails/contact-lists/{list_id}")
        assert r_detail.status_code == 200
        emails = {c["email"] for c in r_detail.json()["valid_recipients"]}
        assert emails == {f"ada.{tag}@example.com", f"bola.{tag}@example.com"}

        # 4. Launch campaign directly by contact_list_id (no re-upload needed!)
        with patch("app.email_service._send_resend_email_async", new_callable=AsyncMock, return_value=True), \
             patch("app.email_service._send_smtp_email_sync", return_value=True):
            r_camp = client.post("/api/emails/csv-campaign", json={
                "action": "broadcast",
                "contact_list_id": list_id,
                "subject": "Welcome {{name}}",
                "body": "Hi {{name}}, excited for {{course}}!",
                "save_to_crm": False,
            })
        assert r_camp.status_code == 200
        camp_data = r_camp.json()
        assert camp_data["total_recipients"] == 2
        assert camp_data["success_count"] == 2

        # 5. Also works via /api/emails/send-broadcast with target_audience="list:<id>"
        with patch("app.email_service._send_resend_email_async", new_callable=AsyncMock, return_value=True), \
             patch("app.email_service._send_smtp_email_sync", return_value=True):
            r_bc = client.post("/api/emails/send-broadcast", json={
                "target_audience": f"list:{list_id}",
                "subject": "Quick Reminder {{name}}",
                "body": "Hello {{name}}!",
            })
        assert r_bc.status_code == 200
        assert r_bc.json()["success_count"] == 2

        # 6. Rename list
        r_ren = client.patch(f"/api/emails/contact-lists/{list_id}", json={"name": f"Renamed {tag}"})
        assert r_ren.status_code == 200
        assert r_ren.json()["name"] == f"Renamed {tag}"

        # 7. Audience counts & CRM recipients endpoints work
        r_cnt = client.get("/api/emails/audience-counts")
        assert r_cnt.status_code == 200
        assert r_cnt.json()["saved_lists_count"] >= 1

        r_crm = client.get("/api/emails/crm-recipients?segment=all")
        assert r_crm.status_code == 200
        assert "valid_recipients" in r_crm.json()

        # 8. Delete list cleanly
        r_del = client.delete(f"/api/emails/contact-lists/{list_id}")
        assert r_del.status_code == 200
        assert r_del.json()["deleted_id"] == list_id


def test_dashboard_renders_guided_email_wizard_and_saved_lists_ui():
    with TestClient(app) as client:
        resp = client.get("/dashboard")
    assert resp.status_code == 200
    html = resp.text
    for marker in [
        'id="email-section-lists"',
        'id="email-hub-saved-lists-grid"',
        'id="campaign-wizard-step-1"',
        'id="campaign-wizard-step-2"',
        'id="campaign-wizard-step-3"',
        'id="wiz-src-tab-saved"',
        'id="csv-broadcast-preview-iframe"',
    ]:
        assert marker in html
