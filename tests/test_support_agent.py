from types import SimpleNamespace

import pytest
from fastapi.testclient import TestClient

from app import support_agent
from app.config import settings
from app.main import app


@pytest.mark.asyncio
async def test_support_agent_falls_back_to_an_available_groq_model(monkeypatch):
    models_tried = []

    class FakeChatGroq:
        def __init__(self, *, model, **kwargs):
            self.model = model
            models_tried.append(model)

        async def ainvoke(self, messages):
            if self.model == "primary-unavailable":
                raise ConnectionError("primary unavailable")
            return SimpleNamespace(content="Support AI is responding.")

    monkeypatch.setattr(settings, "GROQ_API_KEY", "test-key")
    monkeypatch.setattr(settings, "GROQ_MODEL", "primary-unavailable")
    monkeypatch.setattr(support_agent, "SUPPORTED_GROQ_MODELS", [
        "primary-unavailable",
        "fallback-available"
    ])
    monkeypatch.setattr(support_agent, "ChatGroq", FakeChatGroq)

    result = await support_agent.generate_support_reply("How do I use the CRM?")

    assert result["reply"] == "Support AI is responding."
    assert models_tried == ["primary-unavailable", "fallback-available"]
    assert result["diagnostics"]["groq_ai"]["runtime_status"] == "available"


def test_support_chat_endpoint_returns_offline_fallback_and_safe_diagnostics(monkeypatch):
    monkeypatch.setattr(settings, "GROQ_API_KEY", "")

    with TestClient(app) as client:
        response = client.post("/api/support/chat", json={
            "message": "AI Support is not working"
        })

    assert response.status_code == 200
    data = response.json()
    assert "AI Support diagnostics" in data["reply"]
    assert data["diagnostics"]["groq_ai"]["runtime_status"] == "degraded"
    assert data["diagnostics"]["whatsapp"]["token_configured"] in (True, False)
    assert "token_preview" not in data["diagnostics"]["whatsapp"]


def test_dashboard_ai_support_script_tag_is_properly_closed():
    import re
    with TestClient(app) as client:
        resp = client.get("/dashboard")
    assert resp.status_code == 200
    html = resp.text
    open_scripts = len(re.findall(r"<script\b", html, flags=re.IGNORECASE))
    close_scripts = len(re.findall(r"</script>", html, flags=re.IGNORECASE))
    assert open_scripts == close_scripts
    assert html.index("function handleCopilotBtnClick") < html.index("</script>\n\n<!-- Quick Single Test SMS Modal -->")
    for marker in [
        'id="btn-ai-support-top"',
        'id="floating-copilot-btn"',
        'id="floating-copilot-health-strip"',
        'class="copilot-input-row"',
        'function openFloatingCopilot()',
    ]:
        assert marker in html


def test_support_diagnose_returns_live_metrics(monkeypatch):
    monkeypatch.setattr(settings, "GROQ_API_KEY", "")
    with TestClient(app) as client:
        r_diag = client.get("/api/support/diagnose")
        assert r_diag.status_code == 200
        diag = r_diag.json()
        assert "live_metrics" in diag
        assert "saved_csv_lists" in diag["live_metrics"]
        assert "leads_total" in diag["live_metrics"]

        r_health = client.post("/api/support/chat", json={"message": "Run a full system health check"})
        assert r_health.status_code == 200
        assert "Live System Health Check" in r_health.json()["reply"]



