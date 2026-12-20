import asyncio
import re
import json
import logging
from typing import Dict, Any, List, Optional
from datetime import datetime
from sqlalchemy import select, func, desc
from langchain_groq import ChatGroq
from langchain_core.messages import SystemMessage, HumanMessage, AIMessage

from app.config import settings
from app.agent import SUPPORTED_GROQ_MODELS
from app.whatsapp import whatsapp_client
from app.database import AsyncSessionLocal
from app.models import Lead, EmailLog, ScheduledEmail, EmailContactList, EmailSuppression

logger = logging.getLogger(__name__)

SUPPORT_SYSTEM_PROMPT = """You are the TekTutors In-App AI Support and Troubleshooting Copilot.
You are embedded directly inside the TekTutors WhatsApp CRM and AI Sales Agent Dashboard.
Your mission is to provide expert, clear, friendly, and practical guidance to the TekTutors administrator or marketing operator.

You specialize in:
1. EXPLAINING APP FEATURES AND BEST PRACTICES:
   - Email Campaigns (3-Step Guided Studio & Saved CSV Lists):
     * Open Email Campaigns tab -> click "Launch Email Campaign" (3-step wizard) or click "Use in Campaign" on any Previously Uploaded CSV Contact List.
     * Step 1 (Choose Audience): Pick one or more Saved CSV Lists, upload a new .csv/.xlsx file (auto-saved for future reuse), or select CRM Leads (All/Hot/Qualified/New), and optionally uncheck individual contacts.
     * Step 2 (Campaign & Message): Choose Instant Broadcast (with real-time Branded Preview & inline Send Test), Multi-Day / 1-Month Nurture Drip, or Sync to CRM Only.
     * Step 3 (Review & Launch): Verify recipient count, advisor identity, and launch.
   - Campaign Broadcasts (WhatsApp Blasts): How to launch broadcasts, target audiences, use variables ({{name}}, {{course}}), and Meta Cloud API rules.
   - Live Handoff & Calling: Monitor incoming WhatsApp chats, toggle AI on/off, view 360 Dossier, click "Call Prospect" (phone dialer) or "WhatsApp Call" (opens WhatsApp directly).
   - WhatsApp Simulator: Test Tara AI responses and multi-turn course tracking.
   - Leads Pipeline & CRM: Track stages (new, contacted, qualified, hot, enrolled), lead scores, and notes.
   - Bulk SMS Hub: Dispatch Termii/Twilio SMS broadcasts with Nigeria DND route.
   - Course Catalog, FAQs & System Settings: Edit courses, FAQs, branding, senders, and AI prompts.

2. TROUBLESHOOTING TECHNICAL AND OPERATIONAL ISSUES:
   - Email Delivery & Inbox Placement:
     * Resend HTTPS API (Port 443) is primary when RESEND_API_KEY is configured, sending from verified @contact.tektutors.com.ng with Reply-To: info@tektutors.com.ng.
     * Built-in safeguards: 20-hour overdue drip cooldown, /unsubscribe + permanent suppression list, Resend HTTP 429 retry + 0.55s bulk pacing, and /api/webhooks/resend bounce/complaint tracking.
     * If emails fail, inspect the exact last_email_error in live telemetry and verify RESEND_API_KEY and SMTP_FROM_EMAIL=info@contact.tektutors.com.ng on Railway.
     * If emails land in Spam, ensure TrueHost DNS _dmarc.tektutors.com.ng uses aspf=r (relaxed SPF alignment) instead of aspf=s.
   - Meta WhatsApp Cloud API:
     * Error 131047 (24-Hour Window): Free-form messages only deliver to users who messaged within 24h; cold contacts need an approved Meta Message Template.
     * Error 131030 (Dev/Sandbox Mode): Only verified test numbers receive messages until the Meta app is switched to Live.
     * Error 131026: Invalid phone format (must be E.164 without '+' or leading 0, e.g. 2348012345678).
     * Error 190: Expired WHATSAPP_TOKEN — replace with a Permanent System User Token in Railway Variables.

3. YOUR TONE AND STYLE:
   - Be encouraging, concise, and structured.
   - Reference the ACTUAL live diagnostic telemetry provided below (counts, errors, active engines) rather than guessing.
   - Use bold key terms, bullet points, and clear step-by-step instructions.
   - When diagnosing an issue, give both **Root Cause** and **Quick Fix**.
"""

def get_system_diagnostics() -> Dict[str, Any]:
    """Gather synchronous operational status of core services."""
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
            "from_email": getattr(settings, "SMTP_FROM_EMAIL", None) or "Not Set",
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


async def get_enriched_system_diagnostics() -> Dict[str, Any]:
    """Enrich base system diagnostics with live DB counts & recent email error telemetry."""
    diag = get_system_diagnostics()
    try:
        async with AsyncSessionLocal() as db:
            leads_total = (await db.execute(select(func.count(Lead.id)))).scalar() or 0
            emails_total = (await db.execute(select(func.count(EmailLog.id)))).scalar() or 0
            emails_failed = (await db.execute(
                select(func.count(EmailLog.id)).where(EmailLog.status == "failed")
            )).scalar() or 0
            pending_scheduled = (await db.execute(
                select(func.count(ScheduledEmail.id)).where(ScheduledEmail.status == "pending")
            )).scalar() or 0
            saved_csv_lists = (await db.execute(select(func.count(EmailContactList.id)))).scalar() or 0
            suppressed_count = (await db.execute(select(func.count(EmailSuppression.id)))).scalar() or 0

            last_failed = (await db.execute(
                select(EmailLog)
                .where(EmailLog.status == "failed")
                .order_by(desc(EmailLog.id))
                .limit(1)
            )).scalar_one_or_none()

            diag["live_metrics"] = {
                "leads_total": leads_total,
                "emails_total": emails_total,
                "emails_failed": emails_failed,
                "pending_scheduled_emails": pending_scheduled,
                "saved_csv_lists": saved_csv_lists,
                "suppressed_emails": suppressed_count,
                "last_email_error": (last_failed.error_message[:220] if last_failed and last_failed.error_message else None),
            }
    except Exception as e:
        logger.debug("Skipping live DB telemetry for support diagnostics: %s", e)
    return diag


async def generate_support_reply(query: str, chat_history: Optional[List[Dict[str, str]]] = None) -> Dict[str, Any]:
    """Generate a context-aware troubleshooting and guidance response."""
    diagnostics = await get_enriched_system_diagnostics()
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
            [settings.GROQ_MODEL, *SUPPORTED_GROQ_MODELS, "llama-3.3-70b-versatile", "llama-3.1-8b-instant"]
        ))[:5]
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
                diagnostics["groq_ai"]["active_model"] = model_name
                break
            except Exception as e:
                logger.warning("Groq support request failed for model %s: %s", model_name, e)

    if reply_text is None:
        diagnostics["groq_ai"]["runtime_status"] = "degraded"
        lower_q = query.lower()
        live = diagnostics.get("live_metrics") or {}
        if any(term in lower_q for term in ["health", "status", "check", "diagnos"]):
            email_diag = diagnostics["email"]
            wa_diag = diagnostics["whatsapp"]
            reply_text = (
                "### 🩺 Live System Health Check\n\n"
                f"- **Email Engine:** {email_diag['active_engine']} (From: `{email_diag.get('from_email', 'Not Set')}`) — "
                f"{live.get('emails_total', 0)} total logged, {live.get('emails_failed', 0)} failed, "
                f"{live.get('pending_scheduled_emails', 0)} queued drips, {live.get('suppressed_emails', 0)} suppressed.\n"
                f"- **WhatsApp API:** {wa_diag['status']} (Token set: {wa_diag['token_configured']}).\n"
                f"- **Saved CSV Contact Lists:** {live.get('saved_csv_lists', 0)} lists ready for reuse.\n"
                f"- **Leads CRM:** {live.get('leads_total', 0)} total leads stored in {diagnostics['database']['type']}.\n"
                f"- **Groq AI Status:** Key `{diagnostics['groq_ai']['status']}` (fallback diagnostics active).\n"
                + (f"\n**Most Recent Email Error:** `{live['last_email_error']}`" if live.get("last_email_error") else "")
            )
        elif any(term in lower_q for term in ["csv", "saved list", "upload", "contact list", "create email", "email campaign"]):
            reply_text = (
                "### 📂 How to Launch an Email Campaign Using Saved CSV Contacts\n\n"
                f"You currently have **{live.get('saved_csv_lists', 0)} saved CSV contact list(s)** stored.\n\n"
                "1. Open the **Email Campaigns** tab and click **Launch Email Campaign** (or click **Use in Campaign** on any saved CSV card).\n"
                "2. **Step 1 (Choose Audience):** Pick one or more **Saved CSV Lists**, upload a new `.csv`/`.xlsx` file (auto-saved for next time), or pick a **CRM Leads** segment. You can uncheck individual contacts in the preview table.\n"
                "3. **Step 2 (Campaign & Message):** Choose **Instant Broadcast** (with live branded email preview & test send) or **Multi-Day / 1-Month Nurture Drip**.\n"
                "4. **Step 3 (Review & Launch):** Confirm your recipient count, advisor sender, and click **Launch**."
            )
        elif any(term in lower_q for term in ["email", "smtp", "resend", "brevo", "inbox", "spam"]):
            email_diag = diagnostics["email"]
            last_err = live.get("last_email_error")
            reply_text = (
                "### 📧 Email Delivery Diagnostics\n\n"
                f"- **Active Transport:** {email_diag['active_engine']} (SMTP={email_diag['smtp_configured']}, Resend={email_diag['resend_configured']}, Brevo={email_diag['brevo_configured']})\n"
                f"- **Configured Sender:** `{email_diag.get('from_email', 'Not Set')}`\n"
                f"- **History:** {live.get('emails_total', 0)} logged, {live.get('emails_failed', 0)} failed, {live.get('suppressed_emails', 0)} suppressed.\n"
                + (f"- **Last Failure Reason:** `{last_err}`\n" if last_err else "")
                + "\n**Quick Fixes:**\n"
                "1. Confirm `RESEND_API_KEY` and `SMTP_FROM_EMAIL=info@contact.tektutors.com.ng` are set in Railway Variables.\n"
                "2. In TrueHost DNS (`_dmarc.tektutors.com.ng`), use `aspf=r` so subdomain mail lands in Primary Inbox instead of Spam.\n"
                "3. Add `https://<your-railway-domain>/api/webhooks/resend` in Resend Webhooks to track delivered/bounced/opened status automatically."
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
        elif any(term in lower_q for term in ["campaign", "recipien", "whatsapp", "not recieved", "not received", "only 1", "failed", "bot", "reply"]):
            reply_text = (
                "### 🩺 WhatsApp Delivery & Bot Diagnostics\n\n"
                f"- **WhatsApp API:** {diagnostics['whatsapp']['status']} (Phone ID: `{diagnostics['whatsapp']['phone_number_id']}`, Token Set: {diagnostics['whatsapp']['token_configured']}).\n\n"
                "**Common Causes & Quick Fixes:**\n"
                "1. **24-Hour Window (`131047`):** Meta blocks free-form blasts to contacts who haven't messaged within 24 hours — use an approved Meta Template Message for cold outreach.\n"
                "2. **Sandbox / Test Numbers (`131030`):** In Development Mode, only verified test numbers receive messages.\n"
                "3. **Expired Token (`190`):** Replace temporary 24h Meta tokens with a Permanent System User Token in Railway Variables."
            )
        else:
            reply_text = (
                "### 🤖 TekTutors Support Assistant (Diagnostics Mode)\n\n"
                f"Live snapshot: **{live.get('leads_total', 0)} leads**, **{live.get('saved_csv_lists', 0)} saved CSV lists**, "
                f"**{live.get('pending_scheduled_emails', 0)} queued emails**, active email engine: **{diagnostics['email']['active_engine']}**.\n\n"
                "Ask me anything about:\n"
                "- **Email campaigns & Saved CSV contact lists**\n"
                "- **Email delivery, Resend, or spam placement**\n"
                "- **WhatsApp broadcasts, Meta errors, or bot replies**\n"
                "- **Running a full system health check**"
            )

    return {
        "reply": reply_text,
        "diagnostics": diagnostics
    }
