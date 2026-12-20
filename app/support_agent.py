import asyncio
import re
import json
import logging
from typing import Dict, Any, List, Optional
from datetime import datetime
from langchain_groq import ChatGroq
from langchain_core.messages import SystemMessage, HumanMessage, AIMessage

from app.config import settings
from app.agent import SUPPORTED_GROQ_MODELS
from app.whatsapp import whatsapp_client

logger = logging.getLogger(__name__)

SUPPORT_SYSTEM_PROMPT = """You are the TekTutors In-App AI Support and Troubleshooting Copilot.
You are embedded directly inside the TekTutors WhatsApp CRM and AI Sales Agent Dashboard.
Your mission is to provide expert, clear, friendly, and practical guidance to the TekTutors administrator or marketing operator.

You specialize in:
1. EXPLAINING APP FEATURES AND BEST PRACTICES:
   - Campaign Broadcasts: How to launch broadcasts, target audiences ('all', 'hot', 'qualified', 'new', 'custom'), write compelling templates, use personalized variables ({{name}}, {{course}}), and action buttons.
   - Live Handoff and Human Advisor: How to monitor incoming WhatsApp conversations, view AI sentiment and lead score, take over conversations, toggle AI on/off, and send manual replies.
   - WhatsApp Simulator: How to test simulated student queries, explore multi-turn flows, and inspect fast-path tools.
   - Leads CRM: Managing lead stages (new, contacted, qualified, hot, enrolled), budget readiness, and automated scoring.
   - Email Hub and Scheduled Drip: Setting up email campaigns, enrollment confirmation, curriculum emails, and automatic follow-up delays.
   - Course Catalog and FAQs: Updating course descriptions, syllabus links, tuition fees, and FAQs.
   - System Settings: Configuring AI model (Groq LLaMA 3.3), fallback parameters, fast-path triggers, and system prompt personality.

2. TROUBLESHOOTING TECHNICAL AND OPERATIONAL ISSUES (ESPECIALLY META WHATSAPP CLOUD API):
   - Why did only 1 or 2 out of 3 recipients receive a WhatsApp campaign?
     * REASON 1 (The 24-Hour Customer Care Window): Meta strictly forbids free-form text or interactive button messages to contacts who haven't messaged the business in the last 24 hours. If an operator sends a campaign, only users who recently messaged the bot within 24 hours will receive it. Meta rejects the rest with error 131047. To reach cold contacts or those outside 24h, you MUST submit and use a pre-approved Meta Message Template.
     * REASON 2 (Development/Sandbox Test Numbers): If the WhatsApp app is in Development Mode in the Meta Developer Portal, Meta only delivers messages to phone numbers added to the verified test recipients list (Manage phone number list under API Setup). If recipient #1 was verified but #2 and #3 were not, Meta drops them (error 131030).
     * REASON 3 (Phone Formatting): Phone numbers must be in international E.164 format without '+' or leading '0' (e.g. 2348012345678). Numbers with invalid lengths, wrong country codes, or without an active WhatsApp account fail with error 131026.
   - Why is the WhatsApp bot not responding to incoming student messages?
     * Check if WHATSAPP_TOKEN has expired (temporary tokens expire in 24 hours; a permanent System User Token is required for production).
     * Check if Meta Webhook is verified with WHATSAPP_VERIFY_TOKEN.
     * Check if Webhook event subscriptions include 'messages'.
     * Verify Railway or server deployment URL is active and awake.
   - Email Hub issues:
     * Resend API key missing or invalid.
     * Domain not verified: If using a custom domain (e.g. info@tektutors.com.ng), DNS records (DKIM, SPF, MX) must be verified in Resend. Otherwise, Resend only allows sending from onboarding@resend.dev to the registered account email.

3. YOUR TONE AND STYLE:
   - Be encouraging, concise, and structured.
   - Use formatting: bold key terms, use bullet points, and provide step-by-step instructions.
   - If diagnosing an issue, provide both the Root Cause and How to Fix It in 2 Minutes.
   - Include direct guidance referencing the dashboard UI tabs (Broadcasts, Leads CRM, Simulator, Settings).
"""

def get_system_diagnostics() -> Dict[str, Any]:
    """Gather real-time operational status of core services."""
    groq_key = bool(settings.GROQ_API_KEY)
    resend_key = bool(getattr(settings, "RESEND_API_KEY", None))
    smtp_configured = bool(
        getattr(settings, "SMTP_HOST", None)
        and getattr(settings, "SMTP_USER", None)
        and getattr(settings, "SMTP_PASSWORD", None)
    )
    brevo_key = bool(getattr(settings, "BREVO_API_KEY", None))

    is_live_wa = whatsapp_client.is_configured()
    return {
        "timestamp": datetime.now().isoformat(),
        "whatsapp": {
            "status": "configured" if is_live_wa else "mock_mode",
            "phone_number_id": settings.WHATSAPP_PHONE_NUMBER_ID or "Not Set",
            "token_configured": bool(settings.WHATSAPP_TOKEN),
            "is_live": is_live_wa,
        },
        "groq_ai": {
            "status": "configured" if groq_key else "missing_key",
            "model": settings.GROQ_MODEL or "llama-3.3-70b-versatile",
        },
        "email": {
            "resend_configured": resend_key,
            "brevo_configured": brevo_key,
            "smtp_configured": smtp_configured,
            "active_engine": (
                "Resend API" if resend_key else
                "Brevo API" if brevo_key else
                "SMTP" if smtp_configured else
                "Not configured"
            ),
        },
        "database": {
            "type": "PostgreSQL" if "postgresql" in settings.DATABASE_URL.lower() else "SQLite",
        }
    }

async def generate_support_reply(query: str, chat_history: Optional[List[Dict[str, str]]] = None) -> Dict[str, Any]:
    """Generate a context-aware troubleshooting and guidance response."""
    diagnostics = get_system_diagnostics()
    diag_summary = json.dumps(diagnostics, indent=2)

    messages = [
        SystemMessage(content=f"{SUPPORT_SYSTEM_PROMPT}\n\nCURRENT SYSTEM DIAGNOSTIC TELEMETRY:\n{diag_summary}")
    ]

    if chat_history:
        for msg in chat_history[-6:]:
            role = msg.get("role", "user")
            content = msg.get("content", "")
            if role == "user":
                messages.append(HumanMessage(content=content))
            elif role == "assistant":
                messages.append(AIMessage(content=content))

    messages.append(HumanMessage(content=query))

    reply_text = None
    groq_key = (settings.GROQ_API_KEY or "").strip()
    if groq_key:
        candidate_models = list(dict.fromkeys(
            [settings.GROQ_MODEL, *SUPPORTED_GROQ_MODELS]
        ))[:3]
        for model_name in candidate_models:
            if not model_name:
                continue
            try:
                llm = ChatGroq(
                    api_key=groq_key,
                    model=model_name,
                    temperature=0.3,
                    max_tokens=1024,
                    max_retries=0,
                    request_timeout=15.0,
                )
                response = await asyncio.wait_for(llm.ainvoke(messages), timeout=18.0)
                if not isinstance(response.content, str) or not response.content.strip():
                    raise ValueError(f"Groq model {model_name} returned an empty response.")
                reply_text = response.content.strip()
                diagnostics["groq_ai"]["runtime_status"] = "available"
                break
            except Exception as e:
                logger.warning("Groq support request failed for model %s: %s", model_name, e)

    if reply_text is None:
        diagnostics["groq_ai"]["runtime_status"] = "degraded"
        lower_q = query.lower()
        if any(term in lower_q for term in ["email", "smtp", "resend", "brevo", "inbox"]):
            email_diag = diagnostics["email"]
            reply_text = (
                "### Email delivery diagnostics\n\n"
                f"Configured transports: SMTP={email_diag['smtp_configured']}, "
                f"Resend={email_diag['resend_configured']}, Brevo={email_diag['brevo_configured']}.\n\n"
                "A configured transport only confirms that credentials are present; check the Email Logs for the "
                "provider response and failure reason. For SMTP, verify the host, port/security mode, username, "
                "password or app password, and that the sender address is authorized. For Resend or Brevo, verify "
                "the API key and sender domain. A successful API/SMTP acceptance is not proof of inbox placement."
            )
        elif any(term in lower_q for term in ["ai support", "copilot", "groq", "model", "not working"]):
            groq_status = diagnostics["groq_ai"]["status"]
            reply_text = (
                "### AI Support diagnostics\n\n"
                f"Groq key status: {groq_status}. Model configured: {diagnostics['groq_ai']['model']}. "
                "The AI provider could not answer this request, so I am using the built-in support fallback.\n\n"
                "Check the server logs for the Groq request error, confirm the deployed GROQ_API_KEY is valid, "
                "and verify that the configured model is available to that key. The support panel should still "
                "return this fallback response while the provider is unavailable."
            )
        elif any(term in lower_q for term in ["campaign", "recipien", "whatsapp", "not recieved", "not received", "only 1", "failed"]):
            reply_text = (
                "### 🩺 Diagnostics: Why Some Recipients Did Not Receive the WhatsApp Campaign\n\n"
                "Meta may reject free-form messages outside the 24-hour customer-care window (131047), numbers "
                "not allow-listed in development mode (131030), or invalid/unregistered numbers (131026). "
                "Check each recipient's delivery result in the campaign details. For contacts outside the 24-hour "
                "window, use an approved Meta message template."
            )
        else:
            reply_text = (
                "The Groq AI service is currently unavailable, but the support endpoint is responding in fallback "
                "mode. Check the server logs, GROQ_API_KEY, network access, and configured model. You can still ask "
                "about email, WhatsApp delivery, CRM, campaigns, and dashboard features."
            )

    return {
        "reply": reply_text,
        "diagnostics": diagnostics
    }
