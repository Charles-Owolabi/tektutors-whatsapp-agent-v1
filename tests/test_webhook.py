import uuid
import pytest
from unittest.mock import AsyncMock, patch
from fastapi.testclient import TestClient
from app.main import app
from app.config import settings
from app.database import AsyncSessionLocal
from app.models import Conversation, Message
from sqlalchemy import select

client = TestClient(app)

def test_webhook_verification_success():
    response = client.get(
        "/webhook",
        params={
            "hub.mode": "subscribe",
            "hub.verify_token": settings.WHATSAPP_VERIFY_TOKEN,
            "hub.challenge": "123456789"
        }
    )
    assert response.status_code == 200
    assert response.text == "123456789"

def test_webhook_verification_failure():
    response = client.get(
        "/webhook",
        params={
            "hub.mode": "subscribe",
            "hub.verify_token": "wrong_token",
            "hub.challenge": "123456789"
        }
    )
    assert response.status_code == 403

def test_simulator_chat_endpoint():
    payload = {
        "phone": "2348099887766",
        "message": "Hi, what courses are available?"
    }
    response = client.post("/api/simulator/chat", json=payload)
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "success"
    assert data["phone"] == "2348099887766"
    assert "ai_response" in data

def test_webhook_post_incoming_message():
    payload = {
        "entry": [{
            "changes": [{
                "value": {
                    "messages": [{
                        "id": "wamid.test_incoming_123",
                        "from": "2348011223344",
                        "type": "text",
                        "text": {"body": "Hello can i learn about your course"}
                    }],
                    "contacts": [{"profile": {"name": "Test Prospect"}}]
                }
            }]
        }]
    }
    response = client.post("/webhook", json=payload)
    assert response.status_code == 200
    assert response.json() == {"status": "success"}


@pytest.mark.asyncio
async def test_webhook_deduplicates_messages_across_requests():
    from app.main import init_db_and_seed

    await init_db_and_seed()
    message_id = f"wamid.deduplicate_{uuid.uuid4().hex}"
    payload = {
        "entry": [{
            "changes": [{
                "value": {
                    "messages": [{
                        "id": message_id,
                        "from": f"23480{uuid.uuid4().hex[:8]}",
                        "type": "text",
                        "text": {"body": "Please tell me about your courses"}
                    }]
                }
            }]
        }]
    }

    with patch("app.webhook.process_webhook_message_in_background", new_callable=AsyncMock):
        with TestClient(app) as test_client:
            first = test_client.post("/webhook", json=payload)
            second = test_client.post("/webhook", json=payload)

    assert first.status_code == second.status_code == 200
    async with AsyncSessionLocal() as db:
        stored = await db.execute(select(Message.id).where(Message.external_id == message_id))
        assert len(stored.scalars().all()) == 1


@pytest.mark.asyncio
async def test_simulator_excludes_campaign_broadcast_from_ai_history():
    from app.main import init_db_and_seed

    await init_db_and_seed()
    phone = f"23480{uuid.uuid4().hex[:8]}"
    async with AsyncSessionLocal() as db:
        conversation = Conversation(phone=phone, customer_name="History Filter Test")
        db.add(conversation)
        await db.flush()
        db.add(Message(
            conversation_id=conversation.id,
            sender="assistant",
            body="Special flash announcement from an old campaign.",
            media_type="interactive"
        ))
        db.add(Message(
            conversation_id=conversation.id,
            sender="assistant",
            body="An older reply that Meta rejected.",
            media_type="failed"
        ))
        await db.commit()

    with patch(
        "app.dashboard_routes.agent_manager.process_user_message",
        new_callable=AsyncMock,
        return_value={"response": "Power BI lasts 6-8 weeks.", "tool_logs": []}
    ) as process_message:
        with TestClient(app) as test_client:
            response = test_client.post("/api/simulator/chat", json={
                "phone": phone,
                "message": "Do you offer Power BI training?"
            })

    assert response.status_code == 200
    history = process_message.await_args.kwargs["chat_history_messages"]
    assert all("Special flash announcement" not in item["body"] for item in history)
    assert all("Meta rejected" not in item["body"] for item in history)
