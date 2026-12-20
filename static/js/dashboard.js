let currentPhone = null;
let pollTimer = null;
let conversationAiStates = {};
window.soundEnabled = true;
window.friendlyLogMode = true;
window.currentLeadView = 'kanban';
window.campaignsData = [];
window.selectedCampaignId = null;
window.leadsData = [];
window.appointmentsData = [];
window.emailTemplates = [];
window.currentEmailCategory = 'all';

const TAB_METADATA = {
    handoff: {
        title: '<i class="fa-solid fa-headset" style="color: #ff8c3a;"></i> Live Handoff Console',
        desc: 'Monitor active student WhatsApp conversations, take over manually, or inspect AI drafts in real-time.'
    },
    simulator: {
        title: '<i class="fa-brands fa-whatsapp" style="color: #25D366;"></i> WhatsApp AI Simulator',
        desc: 'Test real-time conversational flows, 1-click consultative chips, syllabus delivery & instant qualification.'
    },
    leads: {
        title: '<i class="fa-solid fa-users" style="color: #3b82f6;"></i> Student CRM & Pipeline',
        desc: 'Track prospect engagement, automated lead scoring, qualification stages, and 1-click WhatsApp follow-ups.'
    },
    appointments: {
        title: '<i class="fa-solid fa-calendar-check" style="color: #8b5cf6;"></i> 1-on-1 Consultation Bookings',
        desc: 'Manage scheduled academic consultations, phone calls, and advisor meeting links.'
    },
    analytics: {
        title: '<i class="fa-solid fa-chart-pie" style="color: #10b981;"></i> Sales Funnel & Cost ROI',
        desc: 'Track lead conversion rates, revenue pipeline, tuition projections, and 99.4% Groq token savings.'
    },
    campaigns: {
        title: '<i class="fa-brands fa-whatsapp" style="color: #25D366;"></i> WhatsApp Broadcast Blasts',
        desc: 'Launch personalized cohort announcements, weekend workshop alerts, and deadline reminders.'
    },
    emails: {
        title: '<i class="fa-solid fa-envelope" style="color: #38bdf8;"></i> Email Marketing & Syllabi Hub',
        desc: 'Preview, compose, and auto-dispatch branded syllabus PDFs, follow-up sequences, and promotional offers.'
    },
    sms: {
        title: '<i class="fa-solid fa-comment-sms" style="color: #10b981;"></i> Bulk SMS Marketing & Telephony Hub',
        desc: 'Broadcast targeted SMS to students via Termii (Tier-1 Nigeria DND route) & Twilio with instant character telemetry and personalization.'
    },
    courses: {
        title: '<i class="fa-solid fa-graduation-cap" style="color: #6366f1;"></i> Academy Course Catalog',
        desc: 'Manage tuition pricing, curriculum modules, prerequisites, career outcomes, and simulator test pitches.'
    },
    faqs: {
        title: '<i class="fa-solid fa-circle-question" style="color: #ec4899;"></i> Dynamic FAQ Knowledge Base',
        desc: 'Maintain instant answers for laptops, weekend schedules, USD tuition, certificates, and job mentorship.'
    },
    settings: {
        title: '<i class="fa-solid fa-sliders" style="color: #e2e8f0;"></i> System Settings & AI Guardrails',
        desc: 'Tune AI personality, model temperature, WhatsApp phone number, and academy operating parameters.'
    }
};

document.addEventListener('DOMContentLoaded', () => {
    initAppTheme();
    setupTabNavigation();
    fetchConversations();
    fetchLeads();
    fetchCourses();
    fetchFAQs();
    fetchSettings();
    fetchCRMStats();
    fetchEmailStats();
    fetchEmailTemplates();
    fetchSmsBalance();
    fetchSmsLogs();


    // Start auto polling for conversations every 4 seconds
    pollTimer = setInterval(fetchConversations, 4000);

    // Check saved state of quick start strip
    if (localStorage.getItem('hideQuickStart') === 'true') {
        const strip = document.getElementById('quick-start-strip');
        if (strip) strip.style.display = 'none';
    }

    // Interactive event listeners
    const refreshBtn = document.getElementById('refresh-chats-btn');
    if (refreshBtn) refreshBtn.addEventListener('click', fetchConversations);

    const aiToggle = document.getElementById('ai-active-toggle');
    if (aiToggle) aiToggle.addEventListener('change', handleHandoffToggle);

    const sendHumanBtn = document.getElementById('send-human-btn');
    if (sendHumanBtn) sendHumanBtn.addEventListener('click', sendHumanMessage);

    const humanInput = document.getElementById('human-message-input');
    if (humanInput) {
        humanInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') sendHumanMessage();
        });
    }

    // Global keyboard shortcuts for fast UX
    document.addEventListener('keydown', (e) => {
        // Search shortcut: '/' or 'Ctrl+K' / 'Cmd+K'
        if ((e.key === '/' && !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName)) ||
            ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k')) {
            e.preventDefault();
            const searchInput = document.getElementById('global-search-input');
            if (searchInput) {
                searchInput.focus();
                searchInput.select();
            }
        }

        // Close on Escape - Universal clean modal dismissal without conflict
        if (e.key === 'Escape') {
            const themeMenu = document.getElementById('theme-dropdown-menu');
            if (themeMenu) themeMenu.style.display = 'none';

            const searchInput = document.getElementById('global-search-input');
            if (document.activeElement === searchInput) {
                searchInput.blur();
                searchInput.value = '';
                handleGlobalSearch('');
            }
            document.querySelectorAll('.modal-overlay').forEach(overlay => {
                overlay.style.display = 'none';
            });
            document.querySelector('.sidebar')?.classList.remove('mobile-open');
            document.getElementById('sidebar-backdrop')?.classList.remove('active');
        }
    });

    // Close any open modal on outside backdrop click
    document.querySelectorAll('.modal-overlay').forEach(overlay => {
        overlay.addEventListener('click', (e) => {
            if (e.target === overlay) {
                overlay.style.display = 'none';
            }
        });
    });

    // Close theme dropdown on outside click
    document.addEventListener('click', (e) => {
        const wrapper = document.querySelector('.theme-dropdown-wrapper');
        const menu = document.getElementById('theme-dropdown-menu');
        if (menu && wrapper && !wrapper.contains(e.target)) {
            menu.style.display = 'none';
        }
    });

});

/* ==========================================================================
   DYNAMIC THEME ACCENT CONTROLLER
   ========================================================================== */
const THEME_CONFIG = {
    'sunset': {
        name: 'TekTutors Sunset',
        color: '#eb6711',
        glow: 'rgba(235, 103, 17, 0.35)'
    },
    'emerald': {
        name: 'Emerald Green',
        color: '#10b981',
        glow: 'rgba(16, 185, 129, 0.35)'
    },
    'cyber-sky': {
        name: 'Cyber Sky',
        color: '#0ea5e9',
        glow: 'rgba(14, 165, 233, 0.35)'
    },
    'royal-purple': {
        name: 'Royal Violet',
        color: '#8b5cf6',
        glow: 'rgba(139, 92, 246, 0.35)'
    },
    'crimson-rose': {
        name: 'Crimson Rose',
        color: '#f43f5e',
        glow: 'rgba(244, 63, 94, 0.35)'
    },
    'amber-gold': {
        name: 'Amber Gold',
        color: '#f59e0b',
        glow: 'rgba(245, 158, 11, 0.35)'
    }
};

function initAppTheme() {
    let saved = 'sunset';
    try {
        saved = localStorage.getItem('appTheme') || 'sunset';
    } catch(e) {}
    setAppTheme(saved, false);
}

function toggleThemeDropdown(e) {
    if (e) {
        e.stopPropagation();
        e.preventDefault();
    }
    const menu = document.getElementById('theme-dropdown-menu');
    if (!menu) return;
    const isVisible = menu.style.display === 'block';
    menu.style.display = isVisible ? 'none' : 'block';
}

function setAppTheme(themeName, notify = true) {
    if (!THEME_CONFIG[themeName]) themeName = 'sunset';
    const cfg = THEME_CONFIG[themeName];

    // 1. Update HTML data-theme attribute
    document.documentElement.setAttribute('data-theme', themeName);
    try {
        localStorage.setItem('appTheme', themeName);
    } catch(e) {}

    // 2. Update Top Action Bar theme badge & dot
    const headerDot = document.getElementById('header-theme-dot');
    const headerName = document.getElementById('header-theme-name');
    if (headerDot) {
        headerDot.style.background = cfg.color;
        headerDot.style.boxShadow = `0 0 10px ${cfg.color}`;
    }
    if (headerName) {
        headerName.textContent = cfg.name;
    }

    // 3. Update Dropdown Checkmarks & Active classes
    const themeBtns = document.querySelectorAll('.theme-opt-btn');
    themeBtns.forEach(btn => {
        const isSelected = btn.getAttribute('data-theme') === themeName;
        btn.classList.toggle('active', isSelected);
        const check = btn.querySelector('.theme-check');
        if (check) check.style.display = isSelected ? 'inline-block' : 'none';
    });

    // 4. Update Settings Tab Palette Tiles
    const themeTiles = document.querySelectorAll('.theme-tile');
    themeTiles.forEach(tile => {
        const isSelected = tile.getAttribute('data-theme') === themeName;
        tile.classList.toggle('active', isSelected);
        if (isSelected) {
            tile.style.border = `2px solid ${cfg.color}`;
            tile.style.boxShadow = `0 0 16px ${cfg.glow}`;
        } else {
            tile.style.border = '1px solid rgba(255, 255, 255, 0.08)';
            tile.style.boxShadow = 'none';
        }
    });

    // 5. Hide the dropdown menu
    const menu = document.getElementById('theme-dropdown-menu');
    if (menu) menu.style.display = 'none';

    // 6. User feedback
    if (notify && typeof showToast === 'function') {
        showToast(`Theme changed to ${cfg.name}`, 'info');
    }
}

// Make accessible to window
window.toggleThemeDropdown = toggleThemeDropdown;
window.setAppTheme = setAppTheme;


function setupTabNavigation() {
    const navButtons = document.querySelectorAll('.nav-btn');
    navButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            switchToTab(btn.dataset.tab);
        });
    });
}

function switchToTab(tabName) {
    const navButtons = document.querySelectorAll('.nav-btn');
    const tabPanes = document.querySelectorAll('.tab-pane');

    // Track active and previous tabs so closing/minimizing returns accurately
    if (window.currentActiveTab && window.currentActiveTab !== tabName) {
        window.previousTab = window.currentActiveTab;
    }
    window.currentActiveTab = tabName;

    navButtons.forEach(b => b.classList.toggle('active', b.dataset.tab === tabName));
    tabPanes.forEach(p => p.classList.toggle('active', p.id === `tab-${tabName}`));

    // Auto-close mobile sidebar when user selects any menu item
    const sidebar = document.querySelector('.sidebar');
    if (sidebar && sidebar.classList.contains('mobile-open')) {
        toggleMobileSidebar();
    }

    // Update dynamic executive header title & subtitle
    const meta = TAB_METADATA[tabName];
    const headerTitle = document.getElementById('header-view-title');
    const headerDesc = document.getElementById('header-view-desc');
    if (meta) {
        if (headerTitle) headerTitle.innerHTML = meta.title;
        if (headerDesc) headerDesc.innerText = meta.desc;
    }

    // Auto-close mobile navigation drawer if open
    document.querySelector('.sidebar')?.classList.remove('mobile-open');
    document.getElementById('sidebar-backdrop')?.classList.remove('active');

    // Smooth scroll main container to top
    const mainContent = document.querySelector('.main-content');
    if (mainContent) mainContent.scrollTop = 0;

    // Trigger tab specific data loaders
    if (tabName === 'analytics') fetchFunnelAnalytics();
    if (tabName === 'campaigns') fetchCampaigns();
    if (tabName === 'emails') loadEmailHub();
    if (tabName === 'appointments') fetchAppointments();
    if (tabName === 'leads') fetchLeads();
    if (tabName === 'courses') fetchCourses();
    if (tabName === 'faqs') fetchFAQs();
    if (tabName === 'settings') fetchSettings();
    if (tabName === 'sms') {
        fetchSmsBalance();
        fetchSmsLogs();
    }
}


function dismissQuickStart() {
    const strip = document.getElementById('quick-start-strip');
    if (strip) {
        strip.style.opacity = '0';
        strip.style.transform = 'translateY(-10px)';
        strip.style.transition = 'all 0.25s ease';
        setTimeout(() => {
            strip.style.display = 'none';
        }, 250);
    }
    localStorage.setItem('hideQuickStart', 'true');
    showToast('Quick Action Hub hidden. Click Guide anytime to restore.', 'info');
}

function restoreQuickStart() {
    const strip = document.getElementById('quick-start-strip');
    if (strip) {
        strip.style.display = 'block';
        strip.style.opacity = '1';
        strip.style.transform = 'translateY(0)';
    }
    localStorage.removeItem('hideQuickStart');
}

function toggleMobileSidebar() {
    const sidebar = document.querySelector('.sidebar');
    const backdrop = document.getElementById('sidebar-backdrop');
    if (!sidebar) return;
    const isOpen = sidebar.classList.toggle('mobile-open');
    if (backdrop) {
        backdrop.classList.toggle('active', isOpen);
    }
}

function handleGlobalSearch(query) {
    const q = (query || '').toLowerCase().trim();
    const activePane = document.querySelector('.tab-pane.active');
    const activeTabId = activePane ? activePane.id.replace('tab-', '') : 'handoff';

    // 1. Direct tab shortcuts
    const navShortcuts = {
        'leads': 'leads',
        'lead': 'leads',
        'crm': 'leads',
        'sim': 'simulator',
        'simulator': 'simulator',
        'chat': 'simulator',
        'whatsapp': 'simulator',
        'email': 'emails',
        'emails': 'emails',
        'campaign': 'campaigns',
        'campaigns': 'campaigns',
        'broadcast': 'campaigns',
        'course': 'courses',
        'courses': 'courses',
        'faq': 'faqs',
        'faqs': 'faqs',
        'analytics': 'analytics',
        'roi': 'analytics',
        'cost': 'analytics',
        'appointments': 'appointments',
        'appointment': 'appointments',
        'call': 'appointments',
        'settings': 'settings',
        'setting': 'settings'
    };

    if (navShortcuts[q]) {
        switchToTab(navShortcuts[q]);
        return;
    }

    // 2. Real-time active tab filtering
    if (activeTabId === 'leads') {
        const leadInput = document.getElementById('lead-search-input');
        if (leadInput) {
            leadInput.value = query;
            filterLeadsLocally();
        }
    } else if (activeTabId === 'courses') {
        const cards = document.querySelectorAll('#courses-container .course-card');
        cards.forEach(card => {
            const txt = card.innerText.toLowerCase();
            card.style.display = txt.includes(q) ? 'block' : 'none';
        });
    } else if (activeTabId === 'faqs') {
        const rows = document.querySelectorAll('#faqs-table-body tr');
        rows.forEach(row => {
            const txt = row.innerText.toLowerCase();
            row.style.display = txt.includes(q) ? '' : 'none';
        });
    } else if (activeTabId === 'handoff') {
        const items = document.querySelectorAll('#conversations-container .conv-item');
        items.forEach(item => {
            const txt = item.innerText.toLowerCase();
            item.style.display = txt.includes(q) ? 'block' : 'none';
        });
    } else if (activeTabId === 'appointments') {
        const rows = document.querySelectorAll('#appointments-table-body tr');
        rows.forEach(row => {
            const txt = row.innerText.toLowerCase();
            row.style.display = txt.includes(q) ? '' : 'none';
        });
    } else if (activeTabId === 'emails') {
        const rows = document.querySelectorAll('#email-history-table-body tr');
        rows.forEach(row => {
            const txt = row.innerText.toLowerCase();
            row.style.display = txt.includes(q) ? '' : 'none';
        });
    }
}

async function seedSampleData() {
    try {
        const res = await fetch('/api/demo/seed', { method: 'POST' });
        const data = await res.json();
        showToast(data.message || 'Sample data loaded successfully!');
        await fetchConversations();
        await fetchLeads();
        await fetchCRMStats();
        await fetchFunnelAnalytics();
    } catch (err) {
        console.error('Error seeding demo data:', err);
    }
}

// --- FLOATING TOAST NOTIFICATIONS ---
function showToast(message, type = 'success') {
    const container = document.getElementById('toast-container');
    if (!container) return;
    const toast = document.createElement('div');
    toast.className = `toast-notification ${type}`;
    const icon = type === 'success' ? 'fa-circle-check' : 'fa-circle-info';
    toast.innerHTML = `<i class="fa-solid ${icon}" style="color: ${type === 'success' ? '#10b981' : '#3b82f6'};"></i> <span>${escapeHtml(message)}</span>`;
    container.appendChild(toast);
    setTimeout(() => {
        toast.style.opacity = '0';
        toast.style.transition = 'opacity 0.3s ease';
        setTimeout(() => toast.remove(), 300);
    }, 3200);
}

// --- INTERACTIVE HELP MODAL ---
function openHelpModal() {
    document.getElementById('help-modal').style.display = 'flex';
}
function closeHelpModal() {
    document.getElementById('help-modal').style.display = 'none';
}

// --- TAB 1: LIVE HANDOFF ---
async function fetchConversations() {
    try {
        const res = await fetch('/api/conversations');
        const data = await res.json();
        const container = document.getElementById('conversations-container');
        const activeCount = document.getElementById('active-chats-count');

        if (!data.conversations || data.conversations.length === 0) {
            container.innerHTML = `
                <div class="empty-state" style="padding: 1.5rem 1rem; text-align: center;">
                    <i class="fa-brands fa-whatsapp fa-2x" style="color: #25D366; margin-bottom: 0.5rem;"></i>
                    <p style="font-size: 0.8rem; margin-bottom: 0.75rem;">No active WhatsApp conversations yet.</p>
                    <button class="btn btn-primary" style="font-size: 0.75rem; padding: 0.4rem 0.8rem; width: 100%; margin-bottom: 0.4rem;" onclick="switchToTab('simulator')">
                        <i class="fa-solid fa-play"></i> Start Test Chat
                    </button>
                    <button class="btn btn-secondary" style="font-size: 0.75rem; padding: 0.4rem 0.8rem; width: 100%;" onclick="seedSampleData()">
                        <i class="fa-solid fa-wand-magic-sparkles"></i> Load Sample Data
                    </button>
                </div>
            `;
            activeCount.innerText = '0';
            return;
        }

        activeCount.innerText = data.conversations.length;
        container.innerHTML = '';

        // Auto-select first chat if none selected to make app immediately active and effortless
        if (!currentPhone && data.conversations.length > 0) {
            selectConversation(data.conversations[0].phone, data.conversations[0].customer_name);
        }

        data.conversations.forEach(c => {
            // Check takeover transition
            if (c.phone in conversationAiStates && conversationAiStates[c.phone] === true && c.ai_active === false) {
                playTakeoverChime();
                showToast(`🚨 Attention: Human takeover requested for ${c.customer_name || c.phone}`, 'info');
            }
            conversationAiStates[c.phone] = c.ai_active;

            const item = document.createElement('div');
            const isPulsing = !c.ai_active ? 'pulse-alert' : '';
            item.className = `conv-item ${c.phone === currentPhone ? 'active' : ''} ${isPulsing}`;
            item.onclick = () => selectConversation(c.phone, c.customer_name);

            const aiStatusPill = c.ai_active 
                ? '<span class="pill pill-ai">🤖 AI Active</span>' 
                : '<span class="pill pill-human">👤 Human Takeover</span>';

            const leadPill = `<span class="pill pill-${c.lead_status}">${c.lead_status}</span>`;

            item.innerHTML = `
                <div class="conv-header">
                    <span class="conv-title">${escapeHtml(c.customer_name)} (${c.phone})</span>
                    <span class="conv-time">${c.last_message_at.split(' ')[1] || ''}</span>
                </div>
                <div class="conv-preview">${escapeHtml(c.last_message)}</div>
                <div class="conv-tags">
                    ${aiStatusPill}
                    ${leadPill}
                </div>
            `;
            container.appendChild(item);
        });
    } catch (err) {
        console.error('Error fetching conversations:', err);
    }
}

async function selectConversation(phone, name) {
    currentPhone = phone;
    const cleanDigits = String(phone || '').replace(/[^0-9]/g, '');
    document.getElementById('current-chat-name').innerText = name || 'Customer';
    document.getElementById('current-chat-phone').innerHTML = `Phone: <a href="tel:+${cleanDigits}" style="color: #38bdf8; text-decoration: none; font-weight: 600;" title="Click to call +${cleanDigits}">+${cleanDigits}</a>`;
    const callBtn = document.getElementById('btn-call-current-prospect');
    if (callBtn) {
        callBtn.href = `tel:+${cleanDigits}`;
        callBtn.title = `Call ${name || 'Prospect'} (+${cleanDigits})`;
    }
    const waCallBtn = document.getElementById('btn-whatsapp-call-current-prospect');
    if (waCallBtn) {
        waCallBtn.href = `https://wa.me/${cleanDigits}`;
        waCallBtn.title = `Open ${name || 'Prospect'} (+${cleanDigits}) in WhatsApp App to place a WhatsApp Voice/Video Call`;
    }
    document.getElementById('handoff-controls-bar').style.display = 'flex';
    document.getElementById('human-input-area').style.display = 'flex';

    await loadMessages(phone);
    await loadCopilotSuggestions(phone);
    loadCustomer360Profile(phone);
    fetchConversations();
}

async function loadMessages(phone) {
    try {
        const res = await fetch(`/api/conversations/${phone}/messages`);
        const data = await res.json();
        const container = document.getElementById('messages-container');
        const aiToggle = document.getElementById('ai-active-toggle');
        const banner = document.getElementById('override-banner');
        const aiBanner = document.getElementById('ai-active-banner');

        aiToggle.checked = data.ai_active;
        if (banner) banner.style.display = data.ai_active ? 'none' : 'flex';
        if (aiBanner) aiBanner.style.display = data.ai_active ? 'flex' : 'none';

        // Co-Pilot Draft box show/hide
        const copilotContainer = document.getElementById('copilot-draft-container');
        const copilotText = document.getElementById('copilot-draft-text');
        
        if (!data.ai_active && data.ai_draft_reply) {
            copilotText.innerText = data.ai_draft_reply;
            copilotContainer.style.display = 'block';
        } else {
            copilotContainer.style.display = 'none';
        }

        if (!data.messages || data.messages.length === 0) {
            container.innerHTML = '<div class="empty-state">No messages in thread yet.</div>';
            return;
        }

        container.innerHTML = '';
        data.messages.forEach(m => {
            const row = document.createElement('div');
            row.className = `msg-row ${m.sender}`;

            let senderLabel = m.sender === 'user' ? 'Customer' : (m.sender === 'assistant' ? '🤖 Tara (AI Agent)' : '👤 Human Advisor');
            let toolBadge = m.tool_calls_log ? `<span style="font-size:0.65rem; color:#a7f3d0; margin-left:6px;">[Tools: ${m.tool_calls_log}]</span>` : '';

            row.innerHTML = `
                <div class="msg-content bubble">
                    <div class="msg-sender">${senderLabel} ${toolBadge}</div>
                    <div class="msg-text">${formatWhatsAppText(m.body)}</div>
                    <div class="msg-timestamp">${m.timestamp}</div>
                </div>
            `;
            container.appendChild(row);
        });

        container.scrollTop = container.scrollHeight;
    } catch (err) {
        console.error('Error loading messages:', err);
    }
}

async function takeOverConversation() {
    const aiToggle = document.getElementById('ai-active-toggle');
    if (aiToggle) {
        aiToggle.checked = false;
        await handleHandoffToggle({ target: { checked: false } });
    }
}

async function resumeAiConversation() {
    const aiToggle = document.getElementById('ai-active-toggle');
    if (aiToggle) {
        aiToggle.checked = true;
        await handleHandoffToggle({ target: { checked: true } });
    }
}

async function handleHandoffToggle(e) {
    if (!currentPhone) return;
    const aiActive = e.target.checked;
    try {
        const res = await fetch('/api/handoff/toggle', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                phone: currentPhone,
                ai_active: aiActive,
                reason: aiActive ? 'Admin resumed AI agent.' : 'Admin intervened via dashboard.'
            })
        });
        if (res.ok) {
            showToast(aiActive ? '🤖 AI Auto-Reply Resumed' : '👤 Human Control Active - AI Paused');
            loadMessages(currentPhone);
            fetchConversations();
        }
    } catch (err) {
        console.error('Error toggling handoff:', err);
    }
}

async function sendHumanMessage() {
    const input = document.getElementById('human-message-input');
    const message = input.value.trim();
    if (!message || !currentPhone) return;

    try {
        const res = await fetch('/api/handoff/send-message', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ phone: currentPhone, message: message })
        });

        if (res.ok) {
            input.value = '';
            showToast('Message sent to WhatsApp user');
            await loadMessages(currentPhone);
            fetchConversations();
        } else {
            alert('Failed to send message.');
        }
    } catch (err) {
        console.error('Error sending human message:', err);
    }
}

// --- LIVE HANDOFF FULL VIEW / EXPAND CONTROLS ---
function toggleHandoffExpand(event) {
    if (event) {
        event.stopPropagation();
        event.preventDefault();
    }
    const grid = document.querySelector('.handoff-grid');
    const icon = document.getElementById('chat-expand-icon');
    const label = document.getElementById('chat-expand-label');
    if (!grid) return;

    const isExpanded = grid.classList.toggle('handoff-expanded');
    if (icon) {
        icon.className = isExpanded ? 'fa-solid fa-down-left-and-up-right-to-center' : 'fa-solid fa-up-right-and-down-left-from-center';
    }
    if (label) {
        label.innerText = isExpanded ? 'Collapse' : 'Expand';
    }
    const container = document.getElementById('messages-container');
    if (container) {
        setTimeout(() => { container.scrollTop = container.scrollHeight; }, 150);
    }
}

// --- CUSTOMER 360° PROFILE DRAWER CONTROLS ---
function toggleCustomer360Drawer() {
    const grid = document.querySelector('.handoff-grid');
    const panel = document.getElementById('chat-profile-panel');
    if (!panel) return;
    if (panel.style.display === 'none' || panel.style.display === '') {
        panel.style.display = 'flex';
        grid.classList.add('with-profile');
        if (currentPhone) loadCustomer360Profile(currentPhone);
    } else {
        panel.style.display = 'none';
        grid.classList.remove('with-profile');
    }
}

function loadCustomer360Profile(phone) {
    const panel = document.getElementById('chat-profile-panel');
    if (!panel || panel.style.display === 'none') return;

    const clean = phone.replace('+', '');
    const lead = (window.leadsData || []).find(l => l.phone.replace('+', '') === clean);

    if (lead) {
        window.activeProfileLeadId = lead.id;
        let score = 40;
        if (lead.status === 'hot') score = 95;
        else if (lead.status === 'qualified') score = 75;
        else if (lead.status === 'enrolled') score = 100;
        if (lead.budget_ready) score = Math.min(100, score + 15);

        document.getElementById('profile-stage-badge').innerText = lead.status.toUpperCase();
        document.getElementById('profile-stage-badge').className = `badge badge-${lead.status}`;
        document.getElementById('profile-lead-score').innerHTML = `🔥 ${score}<span style="font-size: 0.8rem; color: var(--text-muted);">/100</span>`;
        document.getElementById('profile-course-interest').innerText = lead.course_interest || 'General Tech';
        document.getElementById('profile-skill-level').innerText = lead.skill_level || 'Beginner';
        document.getElementById('profile-phone-text').innerText = `+${lead.phone}`;
        document.getElementById('profile-email-text').innerText = lead.email || 'Not provided yet';
        document.getElementById('profile-stage-select').value = lead.status;
        document.getElementById('profile-notes-input').value = lead.notes || '';

        refreshLeadSummary(lead.id);
    } else {
        document.getElementById('profile-course-interest').innerText = 'Exploring';
        document.getElementById('profile-phone-text').innerText = `+${phone}`;
        document.getElementById('profile-email-text').innerText = 'Not provided';
        document.getElementById('profile-ai-dossier-text').innerText = 'New prospect. Ongoing qualification.';
    }
}

async function refreshLeadSummary(leadId) {
    const id = leadId || window.activeProfileLeadId;
    if (!id) return;
    try {
        const res = await fetch(`/api/crm/lead/${id}/summary`);
        if (res.ok) {
            const data = await res.json();
            document.getElementById('profile-ai-dossier-text').innerText = data.summary;
        }
    } catch (err) {
        console.error('Error fetching lead summary:', err);
    }
}

async function updateProfileStage() {
    const leadId = window.activeProfileLeadId;
    const newStage = document.getElementById('profile-stage-select').value;
    if (!leadId) return;
    await updateLeadStage(leadId, newStage);
}

async function saveProfileNotes() {
    const leadId = window.activeProfileLeadId;
    const notes = document.getElementById('profile-notes-input').value.trim();
    if (!leadId) return;
    try {
        const res = await fetch(`/api/crm/lead/${leadId}/notes`, {
            method: 'PUT',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({ notes: notes })
        });
        if (res.ok) {
            showToast('Advisor notes saved successfully!');
            fetchLeads();
        }
    } catch (err) {
        console.error('Error saving notes:', err);
    }
}

// --- TAB 2: SIMULATOR CONTROLS ---
async function sendSimMessage() {
    const phoneInput = document.getElementById('sim-phone-input');
    const userInput = document.getElementById('sim-user-input');
    const phone = phoneInput.value.trim();
    const text = userInput.value.trim();

    if (!text) return;
    userInput.value = '';

    appendSimBubble('user', text);
    logToolExecution(`Customer asked: "${text}"`, 'user');

    const messagesBody = document.getElementById('sim-messages-body');
    const typingIndicator = document.createElement('div');
    typingIndicator.id = 'sim-typing-indicator';
    typingIndicator.className = 'msg-bubble assistant-bubble typing-bubble';
    typingIndicator.innerHTML = '<div class="typing-dot"></div><div class="typing-dot"></div><div class="typing-dot"></div>';
    messagesBody.appendChild(typingIndicator);
    messagesBody.scrollTop = messagesBody.scrollHeight;

    const startTime = performance.now();

    try {
        const res = await fetch('/api/simulator/chat', {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({ phone: phone, message: text })
        });
        const data = await res.json();
        const latencyMs = Math.round(performance.now() - startTime);

        const indicator = document.getElementById('sim-typing-indicator');
        if (indicator) indicator.remove();

        if (data.ai_response) {
            appendSimBubble('assistant', data.ai_response.body, latencyMs);
            playMessageChime();

            if (data.ai_response.tool_logs && data.ai_response.tool_logs.length > 0) {
                data.ai_response.tool_logs.forEach(t => {
                    const desc = window.friendlyLogMode ? toolExplanations(t) : `[EXECUTED_TOOL: ${t}]`;
                    logToolExecution(desc, 'success');
                });
            }
        }
        fetchConversations();
        fetchLeads();
        fetchCRMStats();
    } catch (err) {
        const indicator = document.getElementById('sim-typing-indicator');
        if (indicator) indicator.remove();
        console.error('Simulator error:', err);
    }
}

function toolExplanations(toolName) {
    const map = {
        'search_tektutors_courses': '🔍 Looked up Course Catalog & Fees in Database',
        'get_course_faq_answer': '💡 Checked FAQ Answers on Installments & Schedule',
        'qualify_and_capture_lead': '🎯 Captured Lead Contact into CRM',
        'schedule_advisor_call': '📅 Scheduled Admissions Discovery Call',
        'escalate_to_human_advisor': '🚨 Connected Student with Real Advisor'
    };
    return map[toolName] || toolName;
}

function sendSimPrompt(promptText) {
    document.getElementById('sim-user-input').value = promptText;
    sendSimMessage();
}

function logToolExecution(msg, level = 'info') {
    const container = document.getElementById('tools-log-container');
    const item = document.createElement('div');
    item.className = `log-item ${level}`;
    const time = new Date().toLocaleTimeString();
    item.innerText = `[${time}] ${msg}`;
    container.appendChild(item);
    container.scrollTop = container.scrollHeight;
}

function toggleLogMode() {
    window.friendlyLogMode = !window.friendlyLogMode;
    const btn = document.getElementById('btn-log-mode');
    if (window.friendlyLogMode) {
        btn.innerHTML = '<i class="fa-solid fa-code"></i> Toggle Tech Logs';
        showToast('Switched to Plain English Activity View', 'info');
    } else {
        btn.innerHTML = '<i class="fa-solid fa-wand-magic-sparkles"></i> Toggle Plain English';
        showToast('Switched to Raw Developer Logs View', 'info');
    }
}

function formatWhatsAppText(rawText) {
    if (!rawText) return '';
    // Normalize literal escaped newlines
    let text = rawText.replace(/\\n/g, '\n');
    let formatted = escapeHtml(text);

    // Convert markdown tables into mobile cards for WhatsApp presentation
    if (text.includes('|') && text.includes('\n')) {
        const lines = text.split('\n');
        const tableLines = lines.filter(l => l.trim().startsWith('|') && l.trim().endsWith('|'));
        if (tableLines.length >= 2) {
            const numBadges = {'1': '1️⃣', '2': '2️⃣', '3': '3️⃣', '4': '4️⃣', '5': '5️⃣', '6': '6️⃣'};
            const parsed = [];
            tableLines.forEach(l => {
                if (l.trim().match(/^\|?[\s\-:|]+\|?$/)) return;
                const cols = l.split('|').map(c => c.trim()).filter((c, i, a) => i !== 0 && i !== a.length - 1);
                if (cols.length > 0) parsed.push(cols);
            });
            if (parsed.length > 1) {
                const headers = parsed[0].map(h => h.replace(/[*_`]/g, '').trim());
                const data = parsed.slice(1);
                const cards = data.map(row => {
                    const firstNum = (row[0] || '').replace(/[^\d]/g, '');
                    if (firstNum && row.length >= 3) {
                        const badge = numBadges[firstNum] || `${firstNum}.`;
                        const title = (row[1] || '').replace(/[*_`]/g, '').trim();
                        const dur = (row[2] || '').replace(/[*_`]/g, '').trim();
                        const details = (row[3] || '').replace(/[*_`]/g, '').trim();
                        let c = `${badge} *${title}*`;
                        if (dur) c += `\n   ⏱️ *${headers[2] || 'Duration'}:* ${dur}`;
                        if (details) c += `\n   💡 *${headers[3] || 'Master'}:* ${details}`;
                        return c;
                    } else {
                        let c = `🔹 *${(row[0] || '').replace(/[*_`]/g, '').trim()}*`;
                        headers.slice(1).forEach((h, idx) => {
                            if (row[idx + 1]) c += `\n   • *${h}:* ${(row[idx + 1] || '').replace(/[*_`]/g, '').trim()}`;
                        });
                        return c;
                    }
                });
                text = text.replace(tableLines.join('\n'), cards.join('\n\n'));
                formatted = escapeHtml(text);
            }
        }
    }

    // Convert markdown bold to HTML strong tags
    formatted = formatted.replace(/\*{3}([^\*]+?)\*{3}/g, '<strong>$1</strong>');
    formatted = formatted.replace(/\*{2}([^\*]+?)\*{2}/g, '<strong>$1</strong>');
    formatted = formatted.replace(/\*([^\*\n]+?)\*/g, '<strong>$1</strong>');
    // Clean up any stray single asterisks
    formatted = formatted.replace(/\*/g, '');
    formatted = formatted.replace(/_([^_]+)_/g, '<em>$1</em>');
    formatted = formatted.replace(/~([^~]+)~/g, '<del>$1</del>');
    formatted = formatted.replace(/```([^`]+)```/g, '<code>$1</code>');

    // Convert markdown links [Label](URL) to styled interactive button cards
    formatted = formatted.replace(/\[([^\]]+)\]\((https?:\/\/[^\)]+)\)/g, function(match, label, url) {
        let cleanLabel = label.trim();
        const lower = cleanLabel.toLowerCase();
        if (lower.includes('register') || lower.includes('build practical skills') || lower.includes('training')) {
            cleanLabel = 'Register for Training';
        } else if (cleanLabel.length > 35) {
            cleanLabel = 'Open Link';
        }
        return `<div class="wa-msg-cta-container"><a href="${url}" target="_blank" rel="noopener noreferrer" class="wa-chat-cta-btn"><i class="fa-solid fa-arrow-up-right-from-square"></i> ${cleanLabel}</a></div>`;
    });

    // Convert registration URL calls to action into clean interactive buttons
    formatted = formatted.replace(/(?:👉|🔗)?\s*(?:&gt;\s*)?<strong>(Register Online|Official Portal|Enroll Online|Official Registration &amp; Payment Portal):?<\/strong>\s*(?:<br>)?\s*(https?:\/\/[^\s<]+)/gi, function(match, label, url) {
        let cleanLabel = label.replace(/&amp;/g, '&').trim();
        if (cleanLabel.length > 25) cleanLabel = 'Register Online';
        return `<div class="wa-msg-cta-container"><a href="${url}" target="_blank" rel="noopener noreferrer" class="wa-chat-cta-btn"><i class="fa-solid fa-arrow-up-right-from-square"></i> ${cleanLabel}</a></div>`;
    });

    // Convert standalone tektutors registration URL into interactive button
    formatted = formatted.replace(/(?:👉|🔗)?\s*(https?:\/\/tektutors\.com\.ng\/registration)/gi, function(match, url) {
        return `<div class="wa-msg-cta-container"><a href="${url}" target="_blank" rel="noopener noreferrer" class="wa-chat-cta-btn"><i class="fa-solid fa-arrow-up-right-from-square"></i> Register for Training</a></div>`;
    });

    formatted = formatted.replace(/\n/g, '<br>');
    return formatted;
}

function extractInteractiveActions(text) {
    const actions = [];
    const lower = text.toLowerCase();

    // If numbered course tracks or outline selection is presented
    if (lower.includes('reply with a number') || lower.includes('reply with the number') || lower.includes('which skill track') || lower.includes('training tracks') || lower.includes('featured training tracks')) {
        actions.push({ label: '1️⃣ Track 1: Data Analytics', prompt: '1' });
        actions.push({ label: '2️⃣ Track 2: Excel Analysis', prompt: '2' });
        actions.push({ label: '3️⃣ Track 3: SQL Database', prompt: '3' });
        actions.push({ label: '4️⃣ Track 4: Power BI', prompt: '4' });
        actions.push({ label: '5️⃣ Track 5: Python & AI', prompt: '5' });
        actions.push({ label: '6️⃣ Explore Other Courses', prompt: '6' });
        return actions;
    }

    // If other specialized courses/tracks are presented
    if (lower.includes('other available courses') || lower.includes('specialized tracks') || lower.includes('which of these courses interests you')) {
        actions.push({ label: '📅 Book 1-on-1 Call', prompt: 'Yes, please book me a 1-on-1 call with an Admissions Advisor.' });
        actions.push({ label: '💳 View Payment Plans', prompt: 'Tell me more about the month-to-month payment plan.' });
        actions.push({ label: '📚 Send Full Syllabus', prompt: 'Please share the complete course syllabus breakdown.' });
        return actions;
    }

    const isPaymentResponse = lower.includes('flexible tuition & payment plans') || lower.includes('flexible month-to-month plan') || lower.includes('upfront full-payment plan');
    const isCallResponse = lower.includes('book your 1-on-1 admissions discovery call') || lower.includes('to lock in your call slot');
    const isSyllabusResponse = lower.includes('syllabus breakdown') || lower.includes('module 1: foundations') || lower.includes('core syllabus architecture');

    if (!isCallResponse && (lower.includes('discovery call') || lower.includes('schedule') || lower.includes('book a call') || lower.includes('advisor') || isPaymentResponse || isSyllabusResponse)) {
        actions.push({ label: '📅 Book 1-on-1 Call', prompt: 'Yes, please book me a 1-on-1 call with an Admissions Advisor.' });
    }
    if (!isPaymentResponse && (lower.includes('installment') || lower.includes('payment') || lower.includes('month-to-month') || lower.includes('fee') || isCallResponse || isSyllabusResponse)) {
        actions.push({ label: '💳 View Payment Plans', prompt: 'Tell me more about the month-to-month payment plan.' });
    }
    if (!isSyllabusResponse && (lower.includes('syllabus') || lower.includes('curriculum') || lower.includes('learn') || lower.includes('prerequisites') || isPaymentResponse || isCallResponse)) {
        actions.push({ label: '📚 Send Full Syllabus', prompt: 'Please share the complete course syllabus breakdown.' });
    }

    if (actions.length < 3) {
        actions.push({ label: '1️⃣ Track 1: Data Analytics', prompt: '1' });
    }
    return actions.slice(0, 3);
}

function appendSimBubble(sender, text, latencyMs = null) {
    const body = document.getElementById('sim-messages-body');
    const bubble = document.createElement('div');
    bubble.className = `msg-bubble ${sender === 'user' ? 'user-bubble' : 'assistant-bubble'}`;
    const timeStr = new Date().toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'});

    if (sender === 'user') {
        bubble.innerHTML = `
            <div class="msg-text">${formatWhatsAppText(text)}</div>
            <span class="msg-time">${timeStr} <span class="wa-checkmarks blue">✓✓</span></span>
        `;
    } else {
        let buttonsHtml = '';
        const actions = extractInteractiveActions(text);
        if (actions.length > 0) {
            buttonsHtml = `<div class="wa-interactive-buttons">` + 
                actions.map((act) => `<button class="wa-btn-action" onclick="sendSimPrompt('${escapeHtml(act.prompt)}')">${act.label}</button>`).join('') +
                `</div>`;
        }
        const speedBadge = latencyMs ? `<span class="sim-speed-pill" title="Sub-second response time"><i class="fa-solid fa-bolt"></i> ${latencyMs}ms</span>` : '';
        bubble.innerHTML = `
            <div class="msg-text">${formatWhatsAppText(text)}</div>
            ${buttonsHtml}
            <span class="msg-time">${timeStr} ${speedBadge}</span>
        `;
    }

    body.appendChild(bubble);
    body.scrollTop = body.scrollHeight;
}

async function runInteractiveDemo() {
    switchToTab('simulator');
    showToast('✨ Starting 10-Second Interactive Tour...', 'info');
    
    // Check if we need demo data
    if (!window.leadsData || window.leadsData.length === 0) {
        await seedSampleData();
    }
    
    const phoneInput = document.getElementById('sim-phone-input');
    const userInput = document.getElementById('sim-user-input');
    if (phoneInput) phoneInput.value = '2348012345678';
    
    const demoPrompt = "Hi Tara! I have zero coding experience. Can I join Data Analytics and how much is tuition?";
    if (userInput) {
        userInput.value = "";
        let i = 0;
        const typingTimer = setInterval(() => {
            if (i < demoPrompt.length) {
                userInput.value += demoPrompt.charAt(i);
                i++;
            } else {
                clearInterval(typingTimer);
                setTimeout(() => {
                    sendSimMessage();
                    showToast('Tara AI is analyzing the inquiry & calculating fees...', 'info');
                }, 300);
            }
        }, 15);
    }
}

function loadSimPersona(personaKey) {
    const phoneInput = document.getElementById('sim-phone-input');
    const userInput = document.getElementById('sim-user-input');
    
    if (personaKey === 'blessing') {
        if (phoneInput) phoneInput.value = '2348012345678';
        if (userInput) userInput.value = "Hi Tara! I have no coding background. Can I join Data Analytics and how much is it?";
        showToast("Loaded Blessing (Beginner) persona");
        sendSimMessage();
    } else if (personaKey === 'emeka') {
        if (phoneInput) phoneInput.value = '2348098765432';
        if (userInput) userInput.value = "Good day! What are the installment payment options for Full-Stack Python?";
        showToast("Loaded Emeka (Installments) persona");
        sendSimMessage();
    } else if (personaKey === 'alex') {
        if (phoneInput) phoneInput.value = '2348033322114';
        if (userInput) userInput.value = "My name is Alex, email alex@example.com. I want to book a 15-minute admissions call for tomorrow.";
        showToast("Loaded Alex (Admissions Booking) persona");
        sendSimMessage();
    }
}

function simulateVoiceNote() {
    const body = document.getElementById('sim-messages-body');
    const bubble = document.createElement('div');
    bubble.className = 'msg-bubble assistant-bubble wa-audio-bubble';
    const timeStr = new Date().toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'});
    
    // Generate 24 animated wave bars
    const waveBarsHtml = Array.from({length: 24}).map((_, idx) => {
        const heights = [6, 12, 18, 10, 16, 22, 14, 8, 16, 20, 12, 6, 14, 18, 10, 22, 16, 8, 12, 18, 14, 8, 6, 10];
        const h = heights[idx % heights.length];
        return `<span class="audio-wave-bar" style="height: ${h}px;"></span>`;
    }).join('');

    bubble.innerHTML = `
        <div class="audio-player-mock">
            <button class="audio-play-btn" onclick="toggleAudioMock(this)"><i class="fa-solid fa-play"></i></button>
            <div class="audio-waveform">
                <div class="audio-wave-bars">
                    ${waveBarsHtml}
                </div>
                <div class="audio-meta">
                    <span class="audio-time">0:18</span>
                    <span class="audio-label"><i class="fa-solid fa-microphone" style="color: #25D366;"></i> Voice Note from Tara</span>
                </div>
            </div>
            <div class="audio-avatar"><i class="fa-solid fa-graduation-cap"></i></div>
        </div>
        <span class="msg-time">${timeStr} <span class="wa-checkmarks blue">✓✓</span></span>
    `;
    body.appendChild(bubble);
    body.scrollTop = body.scrollHeight;
    logToolExecution("Simulated inbound WhatsApp Voice Note audio message.", "info");
    
    const playBtn = bubble.querySelector('.audio-play-btn');
    if (playBtn) toggleAudioMock(playBtn);
}

function toggleAudioMock(btn) {
    const icon = btn.querySelector('i');
    const player = btn.closest('.audio-player-mock');
    const speechText = "Hello there! Welcome to TekTutors. Our practical Data Analytics and AI bootcamps feature live weekend classes with 1-on-1 industry mentors. You can also pay month-to-month at one hundred thousand Naira per month. Let me know which course you'd like to explore!";
    
    if (icon.classList.contains('fa-play')) {
        icon.classList.remove('fa-play');
        icon.classList.add('fa-pause');
        if (player) player.classList.add('is-playing');
        speakVoiceNote(speechText, () => {
            icon.classList.remove('fa-pause');
            icon.classList.add('fa-play');
            if (player) player.classList.remove('is-playing');
        });
    } else {
        if (window.speechSynthesis) window.speechSynthesis.cancel();
        icon.classList.remove('fa-pause');
        icon.classList.add('fa-play');
        if (player) player.classList.remove('is-playing');
    }
}

function speakVoiceNote(text, onEnd) {
    if (!window.speechSynthesis) {
        if (onEnd) onEnd();
        return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 1.0;
    utterance.pitch = 1.05;
    const voices = window.speechSynthesis.getVoices();
    const naturalVoice = voices.find(v => v.lang.startsWith('en') && (v.name.includes('Female') || v.name.includes('Natural') || v.name.includes('Samantha')));
    if (naturalVoice) utterance.voice = naturalVoice;

    utterance.onend = () => { if (onEnd) onEnd(); };
    utterance.onerror = () => { if (onEnd) onEnd(); };
    window.speechSynthesis.speak(utterance);
}

function toggleAudioChimes() {
    window.soundEnabled = !window.soundEnabled;
    const btn = document.getElementById('sound-toggle-btn');
    if (btn) {
        btn.innerHTML = window.soundEnabled ? '<i class="fa-solid fa-volume-high"></i>' : '<i class="fa-solid fa-volume-xmark"></i>';
        showToast(window.soundEnabled ? 'Audio Chimes Enabled' : 'Audio Chimes Muted', 'info');
    }
}

function playMessageChime() {
    if (!window.soundEnabled) return;
    try {
        const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.frequency.setValueAtTime(523.25, audioCtx.currentTime); // C5
        osc.frequency.exponentialRampToValueAtTime(783.99, audioCtx.currentTime + 0.08); // G5
        gain.gain.setValueAtTime(0.12, audioCtx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.22);
        osc.start();
        osc.stop(audioCtx.currentTime + 0.22);
    } catch (e) {}
}

function playTakeoverChime() {
    if (!window.soundEnabled) return;
    try {
        const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        const playTone = (freq, start, dur) => {
            const osc = audioCtx.createOscillator();
            const gain = audioCtx.createGain();
            osc.connect(gain);
            gain.connect(audioCtx.destination);
            osc.type = 'sine';
            osc.frequency.value = freq;
            gain.gain.setValueAtTime(0, start);
            gain.gain.linearRampToValueAtTime(0.2, start + 0.05);
            gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
            osc.start(start);
            osc.stop(start + dur);
        };
        playTone(587.33, audioCtx.currentTime, 0.3);
        playTone(880.00, audioCtx.currentTime + 0.12, 0.35);
    } catch (e) {}
}

// --- TAB 3: LEADS CRM & VISUAL KANBAN ---
function setLeadView(view) {
    window.currentLeadView = view;
    document.getElementById('btn-view-kanban').classList.toggle('active', view === 'kanban');
    document.getElementById('btn-view-table').classList.toggle('active', view === 'table');
    document.getElementById('leads-kanban-container').style.display = view === 'kanban' ? 'flex' : 'none';
    document.getElementById('leads-table-container').style.display = view === 'table' ? 'block' : 'none';
    renderLeads();
}

async function fetchLeads() {
    try {
        const filter = document.getElementById('lead-status-filter').value;
        const res = await fetch(`/api/leads?status=${filter}`);
        const data = await res.json();
        window.leadsData = data.leads || [];

        const hotBadge = document.getElementById('hot-leads-count');
        const hotCount = (window.leadsData).filter(l => l.status === 'hot').length;
        if (hotBadge) hotBadge.innerText = hotCount;

        renderLeads();
        fetchCRMStats();
    } catch (err) {
        console.error('Error fetching leads:', err);
    }
}

function renderLeads() {
    filterLeadsLocally();
}

function filterLeadsLocally() {
    const query = (document.getElementById('lead-search-input')?.value || '').toLowerCase().trim();
    let leads = window.leadsData || [];
    if (query) {
        leads = leads.filter(l => {
            return (l.name && l.name.toLowerCase().includes(query)) ||
                   (l.phone && l.phone.includes(query)) ||
                   (l.course_interest && l.course_interest.toLowerCase().includes(query)) ||
                   (l.email && l.email.toLowerCase().includes(query)) ||
                   (l.status && l.status.toLowerCase().includes(query));
        });
    }
    renderKanbanBoard(leads);
    renderTableLeads(leads);
}

function openChatForLead(phone, name) {
    switchToTab('handoff');
    selectConversation(phone, name);
    showToast(`Opened WhatsApp chat for ${name || phone}`, 'info');
}

function renderKanbanBoard(leads) {
    const container = document.getElementById('leads-kanban-container');
    if (!container) return;

    const stages = [
        { id: 'new', name: '🆕 New Leads', color: '#3b82f6' },
        { id: 'qualified', name: '✅ Qualified', color: '#10b981' },
        { id: 'hot', name: '🔥 Hot Prospects', color: '#ef4444' },
        { id: 'call_booked', name: '📅 Call Booked', color: '#8b5cf6' },
        { id: 'enrolled', name: '🎉 Enrolled / Won', color: '#f59e0b' }
    ];

    container.innerHTML = '';

    stages.forEach(st => {
        const matchingLeads = leads.filter(l => {
            if (st.id === 'call_booked') return l.status === 'call_booked' || (l.notes && l.notes.includes('Call Scheduled'));
            return l.status === st.id;
        });

        const col = document.createElement('div');
        col.className = 'kanban-column';
        col.innerHTML = `
            <div class="kanban-header" style="border-top: 3px solid ${st.color}; cursor: pointer;" onclick="openStageCandidatesModal('${st.id}')" title="Click to view all ${st.name} candidates details">
                <span style="display: flex; align-items: center; gap: 0.45rem;">
                    ${st.name}
                    <i class="fa-solid fa-arrow-up-right-from-square" style="font-size: 0.65rem; opacity: 0.6;"></i>
                </span>
                <span class="badge" style="background: rgba(255,255,255,0.08);">${matchingLeads.length}</span>
            </div>
            <div class="kanban-cards-list">
                ${matchingLeads.map(l => createKanbanCardHtml(l)).join('')}
                ${matchingLeads.length === 0 ? '<div style="font-size: 0.72rem; color: var(--text-muted); text-align: center; padding: 1.5rem 0;">No leads in stage<br><span style="font-size: 0.68rem; opacity: 0.7;">Click header to inspect</span></div>' : ''}
            </div>
        `;
        container.appendChild(col);
    });
}

function createKanbanCardHtml(lead) {
    let scoreBadge = '';
    if (lead.status === 'hot' || lead.budget_ready) {
        scoreBadge = '<span class="lead-score hot">🔥 95</span>';
    } else if (lead.status === 'qualified' || (lead.email && lead.email.includes('@'))) {
        scoreBadge = '<span class="lead-score warm">⚡ 75</span>';
    } else {
        scoreBadge = '<span class="lead-score cold">❄️ 40</span>';
    }

    return `
        <div class="kanban-card" onclick="openCandidateDetailsModal(${lead.id})" title="Click to view full candidate details dossier">
            <div style="display: flex; justify-content: space-between; align-items: flex-start;">
                <div class="kanban-card-title">${escapeHtml(lead.name || 'Student')}</div>
                ${scoreBadge}
            </div>
            <div class="kanban-card-course"><i class="fa-solid fa-graduation-cap"></i> ${escapeHtml(lead.course_interest || 'General Tech')}</div>
            <div class="kanban-card-meta" style="display: flex; justify-content: space-between; align-items: center; margin-top: 0.5rem;" onclick="event.stopPropagation()">
                <div style="display: flex; gap: 0.25rem;">
                    <button class="btn btn-secondary" style="font-size: 0.7rem; padding: 0.2rem 0.45rem; background: rgba(37,211,102,0.15); color: #25D366; border: 1px solid rgba(37,211,102,0.3);" onclick="event.stopPropagation(); openChatForLead('${lead.phone}', '${escapeHtml(lead.name || '')}')" title="Open WhatsApp Chat"><i class="fa-solid fa-comments"></i> Chat</button>
                    <button class="btn btn-secondary" style="font-size: 0.7rem; padding: 0.2rem 0.45rem; background: rgba(56,189,248,0.15); color: #38bdf8; border: 1px solid rgba(56,189,248,0.3);" onclick="event.stopPropagation(); openEmailComposerForLead(${lead.id}, '${escapeHtml(lead.name || '')}', '${escapeHtml(lead.email || '')}', '${escapeHtml(lead.course_interest || '')}')" title="Compose Custom Email"><i class="fa-solid fa-envelope"></i></button>
                    <button class="btn btn-secondary" style="font-size: 0.7rem; padding: 0.2rem 0.45rem; background: rgba(168,85,247,0.15); color: #c084fc; border: 1px solid rgba(168,85,247,0.3);" onclick="event.stopPropagation(); openCandidateDetailsModal(${lead.id})" title="View Complete Candidate Details Dossier"><i class="fa-solid fa-id-card"></i></button>
                </div>
                <select class="kanban-stage-select" onclick="event.stopPropagation()" onchange="updateLeadStage(${lead.id}, this.value)">
                    <option value="new" ${lead.status === 'new' ? 'selected' : ''}>New</option>
                    <option value="qualified" ${lead.status === 'qualified' ? 'selected' : ''}>Qualified</option>
                    <option value="hot" ${lead.status === 'hot' ? 'selected' : ''}>Hot</option>
                    <option value="call_booked" ${lead.status === 'call_booked' ? 'selected' : ''}>Call Booked</option>
                    <option value="enrolled" ${lead.status === 'enrolled' ? 'selected' : ''}>Enrolled</option>
                    <option value="cold" ${lead.status === 'cold' ? 'selected' : ''}>Cold</option>
                </select>
            </div>
        </div>
    `;
}

function renderTableLeads(leads) {
    const tbody = document.getElementById('leads-table-body');
    if (!tbody) return;
    if (leads.length === 0) {
        tbody.innerHTML = '<tr><td colspan="9" class="text-center">No leads found matching search.</td></tr>';
        return;
    }
    tbody.innerHTML = '';
    leads.forEach(l => {
        let scoreBadge = l.status === 'hot' ? '<span class="lead-score hot">🔥 95</span>' : (l.status === 'qualified' ? '<span class="lead-score warm">⚡ 75</span>' : '<span class="lead-score cold">❄️ 40</span>');
        const tr = document.createElement('tr');
        tr.style.cursor = 'pointer';
        tr.title = 'Click to view full candidate details dossier';
        tr.onclick = (e) => {
            if (e.target.closest('button') || e.target.closest('select') || e.target.closest('a')) return;
            openCandidateDetailsModal(l.id);
        };
        tr.innerHTML = `
            <td>#${l.id}</td>
            <td><strong style="color: #38bdf8; text-decoration: underline;" onclick="openCandidateDetailsModal(${l.id})">${escapeHtml(l.name || 'Prospect')}</strong></td>
            <td>+${l.phone}</td>
            <td>${escapeHtml(l.email || '—')}</td>
            <td>${escapeHtml(l.course_interest || 'Tech')}</td>
            <td><span class="pill pill-${l.status}">${l.status}</span></td>
            <td>${scoreBadge}</td>
            <td style="max-width: 220px; font-size: 0.75rem; color: var(--text-muted);">${escapeHtml(l.notes || '—')}</td>
            <td>
                <div style="display: flex; gap: 0.35rem; align-items: center;" onclick="event.stopPropagation()">
                    <button class="btn btn-sm btn-secondary" style="font-size: 0.7rem; padding: 0.2rem 0.45rem; background: rgba(168,85,247,0.15); color: #c084fc; border: 1px solid rgba(168,85,247,0.3);" onclick="event.stopPropagation(); openCandidateDetailsModal(${l.id})" title="View Complete Candidate Details Dossier"><i class="fa-solid fa-id-card"></i></button>
                    <button class="btn btn-sm btn-secondary" style="font-size: 0.7rem; padding: 0.2rem 0.45rem; background: rgba(37,211,102,0.15); color: #25D366; border: 1px solid rgba(37,211,102,0.3);" onclick="event.stopPropagation(); openChatForLead('${l.phone}', '${escapeHtml(l.name || '')}')" title="Open WhatsApp Chat"><i class="fa-solid fa-comments"></i></button>
                    <button class="btn btn-sm btn-secondary" style="font-size: 0.7rem; padding: 0.2rem 0.45rem; background: rgba(56,189,248,0.15); color: #38bdf8; border: 1px solid rgba(56,189,248,0.3);" onclick="event.stopPropagation(); openEmailComposerForLead(${l.id}, '${escapeHtml(l.name || '')}', '${escapeHtml(l.email || '')}', '${escapeHtml(l.course_interest || '')}')" title="Compose Custom Email"><i class="fa-solid fa-envelope"></i></button>
                    <button class="btn btn-sm btn-secondary" style="font-size: 0.7rem; padding: 0.2rem 0.45rem; background: rgba(235,103,17,0.15); color: #ff8c3a; border: 1px solid rgba(235,103,17,0.3);" onclick="event.stopPropagation(); promptQuickConversionEmail(${l.id}, '${escapeHtml(l.name || '')}', '${escapeHtml(l.email || '')}')" title="1-Click Conversion Follow-Up"><i class="fa-solid fa-bolt"></i></button>
                    <select class="kanban-stage-select" onclick="event.stopPropagation()" onchange="updateLeadStage(${l.id}, this.value)">
                        <option value="new" ${l.status === 'new' ? 'selected' : ''}>New</option>
                        <option value="qualified" ${l.status === 'qualified' ? 'selected' : ''}>Qualified</option>
                        <option value="hot" ${l.status === 'hot' ? 'selected' : ''}>Hot</option>
                        <option value="call_booked" ${l.status === 'call_booked' ? 'selected' : ''}>Call Booked</option>
                        <option value="enrolled" ${l.status === 'enrolled' ? 'selected' : ''}>Enrolled</option>
                        <option value="cold" ${l.status === 'cold' ? 'selected' : ''}>Cold</option>
                    </select>
                </div>
            </td>
        `;
        tbody.appendChild(tr);
    });
}

// =========================================================================
// CRM STAGE CANDIDATES INSPECTOR & CANDIDATE DETAILS DOSSIER MODALS
// =========================================================================
window.activeStageFilter = 'all';
window.activeDetailsLeadId = null;

const CRM_STAGES_META = {
    new: { name: '🆕 New Leads', color: '#3b82f6', badgeClass: 'pill-new' },
    qualified: { name: '✅ Qualified', color: '#10b981', badgeClass: 'pill-qualified' },
    hot: { name: '🔥 Hot Prospects', color: '#ef4444', badgeClass: 'pill-hot' },
    call_booked: { name: '📅 Call Booked', color: '#8b5cf6', badgeClass: 'pill-human' },
    enrolled: { name: '🎉 Enrolled / Won', color: '#f59e0b', badgeClass: 'pill-ai' },
    cold: { name: '❄️ Cold Prospects', color: '#64748b', badgeClass: 'pill-human' }
};

function openStageCandidatesModal(stageId) {
    window.activeStageFilter = stageId;
    const modal = document.getElementById('stage-candidates-modal');
    const titleEl = document.getElementById('stage-modal-title');
    const countBadge = document.getElementById('stage-modal-count-badge');
    const bodyEl = document.getElementById('stage-modal-body');
    if (!modal || !bodyEl) return;

    const stageMeta = CRM_STAGES_META[stageId] || { name: stageId.toUpperCase(), color: '#38bdf8' };
    const leads = window.leadsData || [];
    const matchingLeads = leads.filter(l => {
        if (stageId === 'call_booked') return l.status === 'call_booked' || (l.notes && l.notes.includes('Call Scheduled'));
        return l.status === stageId;
    });

    if (titleEl) {
        titleEl.innerHTML = `<span style="display:inline-block; width:12px; height:12px; border-radius:50%; background:${stageMeta.color}; margin-right:8px;"></span> ${stageMeta.name} Candidates`;
    }
    if (countBadge) {
        countBadge.innerText = `${matchingLeads.length} ${matchingLeads.length === 1 ? 'Candidate' : 'Candidates'}`;
    }

    if (matchingLeads.length === 0) {
        bodyEl.innerHTML = `
            <div style="text-align: center; padding: 2.5rem 1rem; color: var(--text-muted);">
                <i class="fa-solid fa-users-slash fa-2x" style="margin-bottom: 0.5rem; opacity: 0.5;"></i>
                <p style="font-size: 0.9rem; margin-bottom: 0.5rem;">No candidates currently in the <strong>${stageMeta.name}</strong> stage.</p>
                <button class="btn btn-sm btn-primary" onclick="closeStageCandidatesModal(); setLeadView('kanban');">View All Stages</button>
            </div>
        `;
    } else {
        bodyEl.innerHTML = matchingLeads.map(l => {
            let scoreBadge = l.status === 'hot' || l.budget_ready 
                ? '<span class="lead-score hot">🔥 95/100</span>' 
                : (l.status === 'qualified' || (l.email && l.email.includes('@')) 
                    ? '<span class="lead-score warm">⚡ 75/100</span>' 
                    : '<span class="lead-score cold">❄️ 40/100</span>');
            
            const initials = (l.name || 'ST').split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase();

            return `
                <div class="stage-candidate-card" onclick="openCandidateDetailsModal(${l.id})">
                    <div style="display: flex; align-items: center; gap: 0.85rem; flex: 1; min-width: 220px;">
                        <div style="width: 40px; height: 40px; border-radius: 10px; background: linear-gradient(135deg, ${stageMeta.color}, #4f46e5); color: #fff; display: flex; align-items: center; justify-content: center; font-weight: 700; font-size: 0.9rem; flex-shrink: 0;">
                            ${initials}
                        </div>
                        <div>
                            <div style="display: flex; align-items: center; gap: 0.5rem;">
                                <strong style="font-size: 0.95rem; color: #fff;">${escapeHtml(l.name || 'Prospect')}</strong>
                                ${scoreBadge}
                            </div>
                            <div style="font-size: 0.76rem; color: var(--text-muted); display: flex; gap: 0.75rem; flex-wrap: wrap; margin-top: 2px;">
                                <span><i class="fa-brands fa-whatsapp" style="color: #25D366;"></i> +${l.phone}</span>
                                <span><i class="fa-solid fa-envelope" style="color: #38bdf8;"></i> ${escapeHtml(l.email || 'No email')}</span>
                            </div>
                        </div>
                    </div>

                    <div style="display: flex; flex-direction: column; gap: 0.2rem; min-width: 170px;">
                        <span style="font-size: 0.78rem; color: #ff8c3a; font-weight: 600;"><i class="fa-solid fa-graduation-cap"></i> ${escapeHtml(l.course_interest || 'Tech')}</span>
                        <span style="font-size: 0.72rem; color: #10b981;">${l.budget_ready ? '✅ Verified ₦100k/mo' : '💳 Flexible Installments'}</span>
                    </div>

                    <div style="display: flex; gap: 0.35rem; align-items: center;" onclick="event.stopPropagation()">
                        <button class="btn btn-sm btn-secondary" style="font-size: 0.72rem; padding: 0.25rem 0.6rem; background: rgba(168,85,247,0.15); color: #c084fc; border: 1px solid rgba(168,85,247,0.3);" onclick="event.stopPropagation(); openCandidateDetailsModal(${l.id})" title="View Full Dossier">
                            <i class="fa-solid fa-id-card"></i> Dossier
                        </button>
                        <button class="btn btn-sm btn-secondary" style="font-size: 0.72rem; padding: 0.25rem 0.6rem; background: rgba(37,211,102,0.15); color: #25D366; border: 1px solid rgba(37,211,102,0.3);" onclick="event.stopPropagation(); closeStageCandidatesModal(); openChatForLead('${l.phone}', '${escapeHtml(l.name || '')}')" title="Chat on Live Handoff">
                            <i class="fa-solid fa-comments"></i>
                        </button>
                        <button class="btn btn-sm btn-secondary" style="font-size: 0.72rem; padding: 0.25rem 0.6rem; background: rgba(56,189,248,0.15); color: #38bdf8; border: 1px solid rgba(56,189,248,0.3);" onclick="event.stopPropagation(); openEmailComposerForLead(${l.id}, '${escapeHtml(l.name || '')}', '${escapeHtml(l.email || '')}', '${escapeHtml(l.course_interest || '')}')" title="Send Email">
                            <i class="fa-solid fa-envelope"></i>
                        </button>
                        <select class="kanban-stage-select" onclick="event.stopPropagation()" onchange="updateLeadStage(${l.id}, this.value)">
                            <option value="new" ${l.status === 'new' ? 'selected' : ''}>New</option>
                            <option value="qualified" ${l.status === 'qualified' ? 'selected' : ''}>Qualified</option>
                            <option value="hot" ${l.status === 'hot' ? 'selected' : ''}>Hot</option>
                            <option value="call_booked" ${l.status === 'call_booked' ? 'selected' : ''}>Call Booked</option>
                            <option value="enrolled" ${l.status === 'enrolled' ? 'selected' : ''}>Enrolled</option>
                            <option value="cold" ${l.status === 'cold' ? 'selected' : ''}>Cold</option>
                        </select>
                    </div>
                </div>
            `;
        }).join('');
    }

    modal.style.display = 'flex';
}

function closeStageCandidatesModal() {
    const modal = document.getElementById('stage-candidates-modal');
    if (modal) modal.style.display = 'none';
}

function switchFilterToCurrentStage() {
    closeStageCandidatesModal();
    const filterSelect = document.getElementById('lead-status-filter');
    if (filterSelect && window.activeStageFilter) {
        filterSelect.value = window.activeStageFilter;
    }
    setLeadView('table');
    fetchLeads();
}

function openCandidateDetailsModal(leadId) {
    window.activeDetailsLeadId = leadId;
    const leads = window.leadsData || [];
    const lead = leads.find(l => l.id === leadId);
    if (!lead) {
        showToast('Candidate record not found.', 'warning');
        return;
    }

    const modal = document.getElementById('candidate-details-modal');
    if (!modal) return;

    // Populate data
    document.getElementById('cd-id').innerText = `#${lead.id}`;
    document.getElementById('cd-name').innerText = lead.name || 'Candidate';
    document.getElementById('cd-phone').innerText = `+${lead.phone}`;
    document.getElementById('cd-email').innerText = lead.email || 'No email provided';
    document.getElementById('cd-course').innerText = lead.course_interest || 'TekTutors Tech Program';
    document.getElementById('cd-skill').innerText = lead.skill_level || 'Beginner';
    document.getElementById('cd-created-at').innerText = lead.created_at || 'Recently captured';

    // Budget
    document.getElementById('cd-budget').innerText = lead.budget_ready ? '✅ Verified ₦100,000/mo' : 'Exploring Tuition & Pricing';

    // Avatar initials
    const initials = (lead.name || 'ST').split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase();
    const avatarEl = document.getElementById('cd-avatar');
    if (avatarEl) avatarEl.innerText = initials;

    // WhatsApp & Direct Call links
    const cleanPhone = String(lead.phone).replace(/[^0-9]/g, '');
    const waLink = document.getElementById('cd-wa-link');
    if (waLink) waLink.href = `https://wa.me/${cleanPhone}`;
    const callLink = document.getElementById('cd-call-link');
    if (callLink) callLink.href = `tel:+${cleanPhone}`;

    // Stage badge
    const stageBadge = document.getElementById('cd-stage-badge');
    if (stageBadge) {
        stageBadge.className = `pill pill-${lead.status}`;
        stageBadge.innerText = (lead.status || 'NEW').toUpperCase();
    }

    // Score badge
    const scoreBadge = document.getElementById('cd-score-badge');
    if (scoreBadge) {
        if (lead.status === 'hot' || lead.budget_ready) {
            scoreBadge.className = 'lead-score hot';
            scoreBadge.innerText = '🔥 95/100 (High Intent)';
        } else if (lead.status === 'qualified' || (lead.email && lead.email.includes('@'))) {
            scoreBadge = 'lead-score warm';
            scoreBadge.innerText = '⚡ 75/100 (Qualified)';
        } else {
            scoreBadge = 'lead-score cold';
            scoreBadge.innerText = '❄️ 40/100 (Inquiry)';
        }
    }

    // Stage dropdown
    const stageSelect = document.getElementById('cd-stage-select');
    if (stageSelect) stageSelect.value = lead.status || 'new';

    // Notes
    const notesEl = document.getElementById('cd-notes');
    if (notesEl) {
        notesEl.innerText = lead.notes || 'Student engaged with Tara regarding curriculum modules, flexible month-to-month billing (₦100k/mo), and class schedules. No disqualifying factors observed.';
    }

    // Recommendation
    const recEl = document.getElementById('cd-recommendation');
    if (recEl) {
        if (lead.status === 'hot' || lead.budget_ready) {
            recEl.innerText = '🔥 High commercial propensity. Prioritize immediate 1-on-1 human takeover or trigger the 3-step WhatsApp sequence to secure enrollment.';
        } else if (lead.status === 'qualified') {
            recEl.innerText = '⚡ Qualified prospect with confirmed email. Send tailored course curriculum or schedule admissions discovery call.';
        } else {
            recEl.innerText = '🆕 Early stage inquiry. Send course catalog and offer flexible ₦100k/month installment breakdown.';
        }
    }

    // Button actions
    const chatBtn = document.getElementById('cd-action-chat');
    if (chatBtn) {
        chatBtn.onclick = () => {
            closeCandidateDetailsModal();
            closeStageCandidatesModal();
            openChatForLead(lead.phone, lead.name);
        };
    }

    const emailBtn = document.getElementById('cd-email-btn');
    if (emailBtn) {
        emailBtn.onclick = () => {
            openEmailComposerForLead(lead.id, lead.name, lead.email, lead.course_interest);
        };
    }

    const waSeqBtn = document.getElementById('cd-action-whatsapp-sequence');
    if (waSeqBtn) {
        waSeqBtn.onclick = () => {
            closeCandidateDetailsModal();
            trigger3StepWhatsAppForLead(lead.phone, lead.name);
        };
    }

    const handoffChatBtn = document.getElementById('cd-chat-btn');
    if (handoffChatBtn) {
        handoffChatBtn.onclick = () => {
            closeCandidateDetailsModal();
            closeStageCandidatesModal();
            openChatForLead(lead.phone, lead.name);
        };
    }

    modal.style.display = 'flex';
}

function closeCandidateDetailsModal() {
    const modal = document.getElementById('candidate-details-modal');
    if (modal) modal.style.display = 'none';
}

async function updateLeadStageFromModal(newStage) {
    if (!window.activeDetailsLeadId) return;
    await updateLeadStage(window.activeDetailsLeadId, newStage);
    const stageBadge = document.getElementById('cd-stage-badge');
    if (stageBadge) {
        stageBadge.className = `pill pill-${newStage}`;
        stageBadge.innerText = newStage.toUpperCase();
    }
}

function trigger3StepWhatsAppForLead(phone, name) {
    openWhatsAppSequenceModal();
    const sel = document.getElementById('wa-seq-lead-select');
    if (sel) {
        sel.value = phone;
        if (typeof previewSequenceForLead === 'function') previewSequenceForLead(phone);
    }
}

async function updateLeadStage(leadId, newStage) {
    try {
        const res = await fetch(`/api/crm/lead/${leadId}/status`, {
            method: 'PUT',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({ status: newStage })
        });
        if (res.ok) {
            showToast(`Lead moved to ${newStage.toUpperCase()} stage!`);
            fetchLeads();
            fetchCRMStats();
        }
    } catch (err) {
        console.error('Error updating stage:', err);
    }
}

// --- LEADS CRM BULK IMPORT ---
function openLeadImportModal() {
    const modal = document.getElementById('lead-import-modal');
    if (modal) {
        modal.style.display = 'flex';
        updateImportLeadCount();
    }
}

function closeLeadImportModal() {
    const modal = document.getElementById('lead-import-modal');
    if (modal) modal.style.display = 'none';
}

function updateImportLeadCount() {
    const val = document.getElementById('import-leads-textarea')?.value || '';
    const badge = document.getElementById('import-preview-count-badge');
    const lines = val.split(/[\n\r]+/).map(s => s.trim()).filter(s => s.length > 0 && !s.startsWith('#'));
    if (badge) {
        badge.innerText = `${lines.length} contact${lines.length === 1 ? '' : 's'} detected`;
    }
}

function handleLeadCsvFileUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = function(evt) {
        const text = evt.target.result;
        const textarea = document.getElementById('import-leads-textarea');
        if (textarea) {
            textarea.value = text;
            updateImportLeadCount();
            showToast(`Loaded ${file.name}! Review and click Import.`, 'info');
        }
    };
    reader.readAsText(file);
}

async function submitLeadImport() {
    const textarea = document.getElementById('import-leads-textarea');
    const val = (textarea?.value || '').trim();
    if (!val) {
        showToast('Please paste contacts or upload a CSV file first.', 'warning');
        return;
    }

    const btn = document.getElementById('btn-submit-lead-import');
    if (btn) {
        btn.disabled = true;
        btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Importing...';
    }

    try {
        const res = await fetch('/api/crm/leads/import', {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({ raw_text: val })
        });
        const data = await res.json();
        if (res.ok && data.status === 'success') {
            showToast(`✅ ${data.message}`);
            closeLeadImportModal();
            if (textarea) textarea.value = '';
            fetchLeads();
            if (typeof fetchCRMStats === 'function') fetchCRMStats();
        } else {
            showToast(data.detail || data.message || 'Failed to import leads.', 'error');
        }
    } catch (err) {
        console.error('Error importing leads:', err);
        showToast('Network error while importing leads.', 'error');
    } finally {
        if (btn) {
            btn.disabled = false;
            btn.innerHTML = '<i class="fa-solid fa-cloud-arrow-up"></i> Import into CRM';
        }
    }
}

// --- TAB 4: BROADCASTS & CAMPAIGNS ---
async function fetchCampaigns() {
    try {
        const res = await fetch('/api/campaigns');
        const data = await res.json();
        window.campaignsData = data.campaigns || [];
        renderCampaignTemplates();
        if (window.campaignsData.length > 0 && !window.selectedCampaignId) {
            selectCampaign(window.campaignsData[0].id);
        }
    } catch (err) {
        console.error('Error fetching campaigns:', err);
    }
}

window.currentCampaignCategory = 'all';

function filterCampaignCategory(category) {
    window.currentCampaignCategory = category;
    document.querySelectorAll('.campaign-cat-btn').forEach(btn => {
        if (btn.getAttribute('data-cat') === category) {
            btn.classList.add('active');
        } else {
            btn.classList.remove('active');
        }
    });

    const filtered = (window.campaignsData || []).filter(c => 
        category === 'all' || c.category === category
    );

    if (filtered.length > 0 && !filtered.some(c => c.id === window.selectedCampaignId)) {
        window.selectedCampaignId = filtered[0].id;
        selectCampaign(filtered[0].id);
    } else {
        renderCampaignTemplates();
    }
}

function renderCampaignTemplates() {
    const grid = document.getElementById('campaign-templates-grid');
    if (!grid) return;
    grid.innerHTML = '';

    const currentCat = window.currentCampaignCategory || 'all';
    const templates = (window.campaignsData || []).filter(c => 
        currentCat === 'all' || c.category === currentCat
    );

    if (templates.length === 0) {
        grid.innerHTML = `<div style="grid-column: 1 / -1; text-align: center; padding: 2rem; color: var(--text-muted);">No templates found for this category.</div>`;
        return;
    }

    templates.forEach(c => {
        const isSelected = c.id === window.selectedCampaignId ? 'selected' : '';
        const card = document.createElement('div');
        card.className = `campaign-card ${isSelected}`;
        card.onclick = () => selectCampaign(c.id);

        card.innerHTML = `
            <div>
                <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 0.5rem;">
                    <span class="badge" style="background: rgba(235,103,17,0.15); color: #ff8c3a; font-size: 0.68rem;">${escapeHtml(c.category)}</span>
                    <span style="font-size: 0.72rem; color: #10b981; font-weight: 600;">CTR: ${c.stats.click_rate}</span>
                </div>
                <h4 style="font-size: 0.95rem; margin-bottom: 0.35rem; color: #fff;">${escapeHtml(c.title)}</h4>
                <p style="font-size: 0.78rem; color: var(--text-muted); line-height: 1.35;">${escapeHtml(c.description)}</p>
            </div>
            <div style="margin-top: 0.75rem; padding-top: 0.5rem; border-top: 1px solid var(--border-color); font-size: 0.72rem; color: var(--text-muted); display: flex; justify-content: space-between;">
                <span>Audience: <strong>${c.target_audience.toUpperCase()}</strong></span>
                <span style="color: #ff8c3a;">Select & Preview →</span>
            </div>
        `;
        grid.appendChild(card);
    });
}

function selectCampaign(id) {
    window.selectedCampaignId = id;
    renderCampaignTemplates();
    const campaign = window.campaignsData.find(c => c.id === id);
    if (!campaign) return;

    document.getElementById('campaign-selected-badge').innerText = campaign.category;
    const audienceSelect = document.getElementById('broadcast-audience-select');
    if (audienceSelect && audienceSelect.value !== 'custom') {
        audienceSelect.value = campaign.target_audience || 'all';
    }

    const editor = document.getElementById('broadcast-message-editor');
    if (editor) {
        editor.value = campaign.template_body || '';
    }
    const indicator = document.getElementById('campaign-edit-indicator');
    if (indicator) {
        indicator.innerHTML = '<i class="fa-solid fa-check"></i> Ready';
        indicator.style.color = '#10b981';
    }

    handleBroadcastAudienceChange();
}

function handleCampaignMessageInput() {
    const indicator = document.getElementById('campaign-edit-indicator');
    if (indicator) {
        indicator.innerHTML = '<i class="fa-solid fa-pen"></i> Custom';
        indicator.style.color = '#ff8c3a';
    }
    updateBroadcastPreview();
}

function insertCampaignPlaceholder(placeholder) {
    const editor = document.getElementById('broadcast-message-editor');
    if (!editor) return;
    const start = editor.selectionStart || 0;
    const end = editor.selectionEnd || 0;
    const val = editor.value;
    editor.value = val.substring(0, start) + placeholder + val.substring(end);
    editor.selectionStart = editor.selectionEnd = start + placeholder.length;
    editor.focus();
    handleCampaignMessageInput();
}

function resetCampaignMessage() {
    const campaign = window.campaignsData.find(c => c.id === window.selectedCampaignId);
    if (!campaign) return;
    const editor = document.getElementById('broadcast-message-editor');
    if (editor) {
        editor.value = campaign.template_body_original || campaign.template_body || '';
    }
    const indicator = document.getElementById('campaign-edit-indicator');
    if (indicator) {
        indicator.innerHTML = '<i class="fa-solid fa-rotate-left"></i> Reset';
        indicator.style.color = '#38bdf8';
    }
    updateBroadcastPreview();
    showToast('Message reset to original template text', 'info');
}

async function saveCampaignTemplateEdits() {
    if (!window.selectedCampaignId) return;
    const campaign = window.campaignsData.find(c => c.id === window.selectedCampaignId);
    if (!campaign) return;
    const editor = document.getElementById('broadcast-message-editor');
    const updatedBody = editor ? editor.value.trim() : '';
    if (!updatedBody) {
        showToast('Cannot save an empty campaign message', 'warning');
        return;
    }

    try {
        const res = await fetch(`/api/campaigns/${window.selectedCampaignId}`, {
            method: 'PUT',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({
                template_body: updatedBody
            })
        });
        const data = await res.json();
        if (res.ok && data.status === 'success') {
            campaign.template_body = data.template_body || updatedBody;
            const indicator = document.getElementById('campaign-edit-indicator');
            if (indicator) {
                indicator.innerHTML = '<i class="fa-solid fa-check-double"></i> Saved';
                indicator.style.color = '#10b981';
            }
            renderCampaignTemplates();
            showToast('✅ Campaign template saved as default!');
        } else {
            showToast(data.detail || 'Could not save campaign template', 'warning');
        }
    } catch (err) {
        console.error('Error saving campaign template:', err);
        showToast('Network error while saving campaign template', 'error');
    }
}

function handleBroadcastAudienceChange() {
    const audience = document.getElementById('broadcast-audience-select')?.value;
    const customContainer = document.getElementById('broadcast-custom-numbers-container');
    if (customContainer) {
        if (audience === 'custom') {
            customContainer.style.display = 'flex';
            updateCustomNumbersCount();
        } else {
            customContainer.style.display = 'none';
        }
    }
    updateBroadcastPreview();
}

function updateCustomNumbersCount() {
    const val = document.getElementById('broadcast-custom-numbers')?.value || '';
    const badge = document.getElementById('broadcast-custom-count-badge');
    const lines = val.split(/[\n\r]+/).map(s => s.trim()).filter(s => s.length > 0 && !s.startsWith('#'));
    if (badge) {
        badge.innerText = `${lines.length} number${lines.length === 1 ? '' : 's'}`;
    }
}

function updateBroadcastPreview() {
    const campaign = window.campaignsData.find(c => c.id === window.selectedCampaignId);
    if (!campaign) return;

    const sampleName = 'Alex';
    const sampleCourse = 'Data Analytics';
    const editor = document.getElementById('broadcast-message-editor');
    const rawTemplate = (editor && editor.value !== '') ? editor.value : (campaign.template_body || '');
    let text = rawTemplate.replace(/\{\{name\}\}/g, sampleName).replace(/\{\{course\}\}/g, sampleCourse);

    const previewEl = document.getElementById('broadcast-preview-message');
    if (previewEl) {
        previewEl.innerHTML = formatWhatsAppText(text);
    }

    const actionsContainer = document.getElementById('broadcast-preview-actions');
    if (actionsContainer) {
        actionsContainer.innerHTML = (campaign.suggested_actions || []).map(act => `
            <div style="background: #111b21; border: 1px solid #202c33; color: #00a884; font-size: 0.75rem; padding: 0.4rem; border-radius: 6px; text-align: center; font-weight: 600;">
                🔘 [ ${escapeHtml(act)} ]
            </div>
        `).join('');
    }
}

async function dispatchBroadcastCampaign() {
    if (!window.selectedCampaignId) return;
    const btn = document.getElementById('btn-dispatch-campaign');
    const audience = document.getElementById('broadcast-audience-select').value;
    const customMsg = (document.getElementById('broadcast-message-editor')?.value || '').trim();
    const payload = {
        campaign_id: window.selectedCampaignId,
        target_audience: audience,
        custom_message: customMsg || undefined
    };

    if (audience === 'custom') {
        const customRaw = (document.getElementById('broadcast-custom-numbers')?.value || '').trim();
        if (!customRaw) {
            showToast('Please paste at least one phone number into the box.', 'warning');
            return;
        }
        payload.custom_numbers_raw = customRaw;
    }

    btn.disabled = true;
    btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Dispatching Broadcast...';

    try {
        const res = await fetch('/api/campaigns/send', {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify(payload)
        });
        const data = await res.json();
        if (res.ok) {
            if (data.failed_count > 0) {
                showCampaignDeliveryReport(data);
                showToast(data.message, 'warning');
            } else {
                showToast(`🚀 ${data.message}`);
            }
            fetchConversations();
            if (typeof fetchLeads === 'function') fetchLeads();
            if (typeof fetchCRMStats === 'function') fetchCRMStats();
        } else {
            showToast(data.message || 'Failed to dispatch campaign.', 'warning');
        }
    } catch (err) {
        console.error('Error sending broadcast:', err);
        showToast('Network error while dispatching broadcast.', 'error');
    } finally {
        btn.disabled = false;
        btn.innerHTML = '<i class="fa-solid fa-rocket"></i> Launch WhatsApp Broadcast';
    }
}

async function sendTestBroadcast() {
    if (!window.selectedCampaignId) {
        showToast('Please select a campaign template first', 'info');
        return;
    }
    const testPhone = (document.getElementById('broadcast-test-phone')?.value || '2348012345678').trim();
    const customMsg = (document.getElementById('broadcast-message-editor')?.value || '').trim();
    showToast(`Sending test template preview to +${testPhone}...`, 'info');
    try {
        const res = await fetch('/api/campaigns/send', {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({
                campaign_id: window.selectedCampaignId,
                target_phone: testPhone,
                custom_message: customMsg || undefined
            })
        });
        const data = await res.json();
        if (res.ok) {
            showToast(`✅ Test broadcast dispatched to +${testPhone}! Check Simulator or WhatsApp.`);
            fetchConversations();
        } else {
            showToast('Failed to send test broadcast', 'info');
        }
    } catch (err) {
        console.error('Error sending test broadcast:', err);
    }
}

// --- TAB 5: APPOINTMENTS & CONSULTATIONS ---
async function fetchAppointments() {
    try {
        const res = await fetch('/api/appointments');
        const data = await res.json();
        window.appointmentsData = data.appointments || [];

        const countBadge = document.getElementById('appointments-count');
        if (countBadge) countBadge.innerText = window.appointmentsData.length;

        const tbody = document.getElementById('appointments-table-body');
        if (!tbody) return;

        if (window.appointmentsData.length === 0) {
            tbody.innerHTML = '<tr><td colspan="8" class="text-center">No admissions consultations scheduled yet. Students can schedule calls automatically in chat!</td></tr>';
            return;
        }

        tbody.innerHTML = '';
        window.appointmentsData.forEach(a => {
            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td>#${a.id}</td>
                <td><strong>${escapeHtml(a.name)}</strong></td>
                <td>+${a.phone}</td>
                <td><span class="pill pill-ai">${escapeHtml(a.service_or_course)}</span></td>
                <td><strong style="color: #38bdf8;"><i class="fa-regular fa-clock"></i> ${escapeHtml(a.preferred_time)}</strong></td>
                <td><span class="pill ${a.status === 'scheduled' ? 'pill-ai' : (a.status === 'completed' ? 'pill-qualified' : 'pill-human')}">${a.status}</span></td>
                <td>${a.created_at}</td>
                <td>
                    <select class="kanban-stage-select" onchange="updateAppointmentStatus(${a.id}, this.value)">
                        <option value="scheduled" ${a.status === 'scheduled' ? 'selected' : ''}>Scheduled</option>
                        <option value="completed" ${a.status === 'completed' ? 'selected' : ''}>Completed</option>
                        <option value="cancelled" ${a.status === 'cancelled' ? 'selected' : ''}>Cancelled</option>
                    </select>
                </td>
            `;
            tbody.appendChild(tr);
        });
    } catch (err) {
        console.error('Error fetching appointments:', err);
    }
}

async function updateAppointmentStatus(id, status) {
    try {
        const res = await fetch(`/api/appointments/${id}`, {
            method: 'PUT',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({ status: status })
        });
        if (res.ok) {
            showToast(`Appointment status updated to ${status}`);
            fetchAppointments();
        }
    } catch (err) {
        console.error('Error updating appointment:', err);
    }
}

// --- TAB 6 & 7: COURSES & FAQS ---
async function fetchCourses() {
    try {
        const res = await fetch('/api/courses');
        const data = await res.json();
        const container = document.getElementById('courses-container');
        if (!data.courses || data.courses.length === 0) {
            container.innerHTML = '<div class="empty-state">No courses in database.</div>';
            return;
        }
        window.coursesData = {};
        container.innerHTML = '';
        data.courses.forEach(c => {
            window.coursesData[c.id] = c;
            const card = document.createElement('div');
            card.className = 'course-card';
            card.innerHTML = `
                <div class="card-header" style="display: flex; justify-content: space-between; align-items: flex-start;">
                    <h3 style="font-size: 1.05rem; margin: 0;">${escapeHtml(c.title)}</h3>
                    <div class="card-actions" style="display: flex; gap: 0.35rem;">
                        <button class="btn-icon" onclick="openEditCourseModal(${c.id})"><i class="fa-solid fa-pen-to-square"></i></button>
                        <button class="btn-icon" style="color: var(--status-hot);" onclick="deleteCourse(${c.id})"><i class="fa-solid fa-trash"></i></button>
                    </div>
                </div>
                <div class="course-price">₦${c.price.toLocaleString()} per month <span style="font-size:0.8rem; color:var(--text-muted);">(${c.duration_weeks} Weeks)</span></div>
                <p style="font-size:0.85rem; color:var(--text-muted);">${escapeHtml(c.description)}</p>
                <div style="font-size:0.8rem; background:rgba(255,255,255,0.05); padding:0.6rem; border-radius:8px; display: flex; flex-direction: column; gap: 0.25rem;">
                    <div><strong>Syllabus:</strong> ${escapeHtml(c.syllabus)}</div>
                    <div><strong>Prerequisites:</strong> ${escapeHtml(c.prerequisites)}</div>
                    <div><strong>Outcomes:</strong> ${escapeHtml(c.career_outcomes)}</div>
                </div>
                <button class="btn btn-secondary btn-sm" style="margin-top: 0.65rem; width: 100%; font-size: 0.76rem; padding: 0.35rem 0.6rem; border-color: rgba(37,211,102,0.3); color: #25D366; background: rgba(37,211,102,0.08);" onclick="pitchCourseInSimulator('${escapeHtml(c.title)}')">
                    <i class="fa-brands fa-whatsapp"></i> Test Pitch in Simulator
                </button>
            `;
            container.appendChild(card);
        });
    } catch (err) {
        console.error('Error fetching courses:', err);
    }
}

async function fetchFAQs() {
    try {
        const res = await fetch('/api/faqs');
        const data = await res.json();
        const tbody = document.getElementById('faqs-table-body');
        if (!data.faqs || data.faqs.length === 0) {
            tbody.innerHTML = '<tr><td colspan="4" class="text-center">No FAQs recorded yet.</td></tr>';
            return;
        }
        window.faqsData = {};
        tbody.innerHTML = '';
        data.faqs.forEach(f => {
            window.faqsData[f.id] = f;
            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td><span class="pill" style="background: rgba(235, 103, 17, 0.15); color: #ff8c3a;">${escapeHtml(f.category)}</span></td>
                <td><strong>${escapeHtml(f.question)}</strong></td>
                <td><p style="font-size:0.85rem; max-width: 400px; white-space: pre-wrap; margin: 0; color: var(--text-muted);">${escapeHtml(f.answer)}</p></td>
                <td>
                    <div style="display: flex; gap: 0.5rem;">
                        <button class="btn btn-secondary" style="padding: 0.35rem 0.6rem; font-size: 0.75rem;" onclick="openEditFaqModal(${f.id})"><i class="fa-solid fa-pen-to-square"></i> Edit</button>
                        <button class="btn btn-secondary" style="padding: 0.35rem 0.6rem; font-size: 0.75rem; color: var(--status-hot);" onclick="deleteFaq(${f.id})"><i class="fa-solid fa-trash"></i> Delete</button>
                    </div>
                </td>
            `;
            tbody.appendChild(tr);
        });
    } catch (err) {
        console.error('Error fetching FAQs:', err);
    }
}

// Course and FAQ Modals
function openAddCourseModal() {
    document.getElementById('course-modal-title').innerText = 'Add New Course';
    document.getElementById('course-id').value = '';
    document.getElementById('course-form').reset();
    document.getElementById('course-modal').style.display = 'flex';
}
function openEditCourseModal(id) {
    const c = window.coursesData[id];
    if (!c) return;
    document.getElementById('course-modal-title').innerText = 'Edit Course';
    document.getElementById('course-id').value = c.id;
    document.getElementById('course-title').value = c.title;
    document.getElementById('course-slug').value = c.slug;
    document.getElementById('course-price').value = c.price;
    document.getElementById('course-duration').value = c.duration_weeks;
    document.getElementById('course-description').value = c.description;
    document.getElementById('course-syllabus').value = c.syllabus;
    document.getElementById('course-prerequisites').value = c.prerequisites;
    document.getElementById('course-outcomes').value = c.career_outcomes;
    document.getElementById('course-active').checked = c.is_active;
    document.getElementById('course-modal').style.display = 'flex';
}
function closeCourseModal() { document.getElementById('course-modal').style.display = 'none'; }
async function saveCourse(e) {
    e.preventDefault();
    const id = document.getElementById('course-id').value;
    const courseData = {
        title: document.getElementById('course-title').value,
        slug: document.getElementById('course-slug').value,
        price: parseFloat(document.getElementById('course-price').value),
        duration_weeks: parseInt(document.getElementById('course-duration').value),
        description: document.getElementById('course-description').value,
        syllabus: document.getElementById('course-syllabus').value,
        prerequisites: document.getElementById('course-prerequisites').value,
        career_outcomes: document.getElementById('course-outcomes').value,
        is_active: document.getElementById('course-active').checked
    };
    try {
        const method = id ? 'PUT' : 'POST';
        const url = id ? `/api/courses/${id}` : '/api/courses';
        const res = await fetch(url, {
            method: method,
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify(courseData)
        });
        if (res.ok) {
            closeCourseModal();
            fetchCourses();
            showToast('Course catalog updated successfully!');
        }
    } catch (err) { console.error(err); }
}
async function deleteCourse(id) {
    if (!confirm('Are you sure you want to delete this course?')) return;
    try {
        const res = await fetch(`/api/courses/${id}`, { method: 'DELETE' });
        if (res.ok) { fetchCourses(); showToast('Course deleted'); }
    } catch (err) { console.error(err); }
}

function openAddFaqModal() {
    document.getElementById('faq-modal-title').innerText = 'Add New FAQ';
    document.getElementById('faq-id').value = '';
    document.getElementById('faq-form').reset();
    document.getElementById('faq-modal').style.display = 'flex';
}
function openEditFaqModal(id) {
    const f = window.faqsData[id];
    if (!f) return;
    document.getElementById('faq-modal-title').innerText = 'Edit FAQ';
    document.getElementById('faq-id').value = f.id;
    document.getElementById('faq-category').value = f.category;
    document.getElementById('faq-question').value = f.question;
    document.getElementById('faq-answer').value = f.answer;
    document.getElementById('faq-modal').style.display = 'flex';
}
function closeFaqModal() { document.getElementById('faq-modal').style.display = 'none'; }
async function saveFaq(e) {
    e.preventDefault();
    const id = document.getElementById('faq-id').value;
    const faqData = {
        category: document.getElementById('faq-category').value,
        question: document.getElementById('faq-question').value,
        answer: document.getElementById('faq-answer').value
    };
    try {
        const method = id ? 'PUT' : 'POST';
        const url = id ? `/api/faqs/${id}` : '/api/faqs';
        const res = await fetch(url, {
            method: method,
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify(faqData)
        });
        if (res.ok) {
            closeFaqModal();
            fetchFAQs();
            showToast('FAQ knowledge base updated!');
        }
    } catch (err) { console.error(err); }
}
async function deleteFaq(id) {
    if (!confirm('Are you sure you want to delete this FAQ?')) return;
    try {
        const res = await fetch(`/api/faqs/${id}`, { method: 'DELETE' });
        if (res.ok) { fetchFAQs(); showToast('FAQ deleted'); }
    } catch (err) { console.error(err); }
}

// --- TAB 8: SYSTEM SETTINGS ---
function selectPersonaTone(tone) {
    document.querySelectorAll('.persona-card').forEach(c => {
        c.classList.toggle('active', c.dataset.tone === tone);
    });
    document.getElementById('settings-persona-tone').value = tone;
    showToast(`AI Tone set to ${tone.toUpperCase()}`);
}

async function fetchSettings() {
    try {
        const res = await fetch('/api/settings');
        const data = await res.json();
        document.getElementById('settings-agent-name').value = data.agent_name || 'Tara';
        document.getElementById('settings-system-prompt').value = data.system_prompt || '';
        document.getElementById('settings-ai-enabled').checked = data.global_ai_enabled;

        const tone = data.persona_tone || 'consultative';
        selectPersonaTone(tone);

        if (document.getElementById('settings-business-hours')) {
            document.getElementById('settings-business-hours').value = data.business_hours || '9:00 AM - 6:00 PM (Mon-Sat)';
        }
        if (document.getElementById('settings-away-message')) {
            document.getElementById('settings-away-message').value = data.away_message || 'Thanks for contacting TekTutors! We are outside business hours, but our AI advisor is here 24/7.';
        }
        if (document.getElementById('settings-currency')) {
            document.getElementById('settings-currency').value = data.currency || 'NGN';
        }
        if (document.getElementById('settings-currency-symbol')) {
            document.getElementById('settings-currency-symbol').value = data.currency_symbol || '₦';
        }
        if (document.getElementById('settings-webhook-url')) {
            document.getElementById('settings-webhook-url').value = data.outbound_webhook_url || '';
        }
        if (document.getElementById('settings-webhook-secret')) {
            document.getElementById('settings-webhook-secret').value = data.outbound_webhook_secret || '';
        }
    } catch (err) {
        console.error('Error fetching settings:', err);
    }
}

function onCurrencyChange() {
    const sel = document.getElementById('settings-currency');
    const symbolInput = document.getElementById('settings-currency-symbol');
    if (!sel || !symbolInput) return;
    const map = { 'NGN': '₦', 'USD': '$', 'GBP': '£', 'EUR': '€' };
    symbolInput.value = map[sel.value] || '₦';
}

async function testWebhookPing() {
    const urlInput = document.getElementById('settings-webhook-url');
    const url = urlInput ? urlInput.value.trim() : '';
    if (!url) {
        showToast('Please enter a webhook endpoint URL first', 'warning');
        return;
    }
    showToast('Sending HMAC signed test ping to CRM webhook...', 'info');
    try {
        const res = await fetch('/api/settings/webhook-test', {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({ url: url })
        });
        const data = await res.json();
        if (data.status === 'success') {
            showToast('✅ ' + data.message, 'success');
        } else {
            showToast('⚠️ ' + data.message, 'warning');
        }
    } catch (err) {
        showToast('Webhook endpoint unreachable', 'warning');
    }
}

function pitchCourseInSimulator(title) {
    switchToTab('simulator');
    sendSimPrompt(`Tell me about the ${title} training track and how to register`);
    showToast(`Pitching "${title}" in WhatsApp Simulator...`, 'info');
}

async function saveSettings(e) {
    e.preventDefault();
    const configData = {
        agent_name: document.getElementById('settings-agent-name').value,
        system_prompt: document.getElementById('settings-system-prompt').value,
        global_ai_enabled: document.getElementById('settings-ai-enabled').checked,
        persona_tone: document.getElementById('settings-persona-tone').value,
        business_hours: document.getElementById('settings-business-hours').value,
        away_message: document.getElementById('settings-away-message').value,
        currency: document.getElementById('settings-currency') ? document.getElementById('settings-currency').value : 'NGN',
        currency_symbol: document.getElementById('settings-currency-symbol') ? document.getElementById('settings-currency-symbol').value : '₦',
        outbound_webhook_url: document.getElementById('settings-webhook-url') ? document.getElementById('settings-webhook-url').value.trim() : null,
        outbound_webhook_secret: document.getElementById('settings-webhook-secret') ? document.getElementById('settings-webhook-secret').value.trim() : null
    };
    try {
        const res = await fetch('/api/settings', {
            method: 'PUT',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify(configData)
        });
        if (res.ok) {
            showToast('AI Settings & Integrations updated successfully!');
            fetchSettings();
            fetchCRMStats();
            fetchFunnelAnalytics();
        } else {
            alert('Failed to update system settings.');
        }
    } catch (err) {
        console.error('Failed to save settings:', err);
    }
}

async function fetchFunnelAnalytics() {
    try {
        const res = await fetch('/api/analytics/funnel');
        const data = await res.json();
        if (!data) return;

        if (document.getElementById('funnel-mrr')) document.getElementById('funnel-mrr').innerText = data.roi_metrics.projected_mrr;
        if (document.getElementById('funnel-cac')) document.getElementById('funnel-cac').innerText = data.roi_metrics.cac_cost_saved;
        if (document.getElementById('funnel-time')) document.getElementById('funnel-time').innerText = data.roi_metrics.human_advisor_time_freed;
        if (document.getElementById('funnel-speed')) document.getElementById('funnel-speed').innerText = data.roi_metrics.first_response_latency;
        if (document.getElementById('funnel-resolution')) document.getElementById('funnel-resolution').innerText = data.roi_metrics.self_service_resolution_rate;

        if (data.cost_optimization) {
            if (document.getElementById('funnel-tokens-saved')) document.getElementById('funnel-tokens-saved').innerText = data.cost_optimization.tokens_saved;
            if (document.getElementById('funnel-fast-path-rate')) document.getElementById('funnel-fast-path-rate').innerText = data.cost_optimization.fast_path_rate;
        }

        const enrolledStage = data.funnel.find(f => f.stage.includes('Enrolled'));
        if (document.getElementById('funnel-enrolled-count') && enrolledStage) {
            document.getElementById('funnel-enrolled-count').innerText = enrolledStage.count;
        }

        const stagesContainer = document.getElementById('funnel-stages-container');
        if (stagesContainer && data.funnel) {
            stagesContainer.innerHTML = '';
            const colors = ['#38bdf8', '#ff8c3a', '#f59e0b', '#25D366', '#10b981'];
            data.funnel.forEach((f, idx) => {
                const stageDiv = document.createElement('div');
                stageDiv.className = 'funnel-stage-item';
                const col = colors[idx % colors.length];
                stageDiv.innerHTML = `
                    <div class="funnel-stage-meta">
                        <span><strong>${escapeHtml(f.stage)}</strong> <small style="color:var(--text-muted);">(${escapeHtml(f.description)})</small></span>
                        <span><strong style="color:${col}; font-size:0.95rem;">${f.count}</strong> <span style="font-size:0.75rem; color:var(--text-muted);">(${f.percentage}%)</span></span>
                    </div>
                    <div class="funnel-progress-track">
                        <div class="funnel-progress-fill" style="width: ${Math.max(f.percentage, 4)}%; background: ${col};"></div>
                    </div>
                `;
                stagesContainer.appendChild(stageDiv);
            });
        }

        const channelsContainer = document.getElementById('funnel-channels-container');
        if (channelsContainer && data.channels) {
            channelsContainer.innerHTML = '';
            const channelColors = ['#25D366', '#ec4899', '#38bdf8', '#c084fc'];
            data.channels.forEach((ch, idx) => {
                const chDiv = document.createElement('div');
                chDiv.className = 'channel-item';
                const col = channelColors[idx % channelColors.length];
                chDiv.innerHTML = `
                    <div class="channel-meta">
                        <span><strong>${escapeHtml(ch.channel)}</strong></span>
                        <span><strong style="color:${col};">${ch.share}%</strong> <small style="color:var(--text-muted);">(${ch.leads} leads)</small></span>
                    </div>
                    <div class="channel-track">
                        <div class="channel-fill" style="width: ${ch.share}%; background: ${col};"></div>
                    </div>
                `;
                channelsContainer.appendChild(chDiv);
            });
        }
    } catch (err) {
        console.error('Error fetching funnel analytics:', err);
    }
}

// --- STATS & EXPORT ---
async function fetchCRMStats() {
    try {
        const res = await fetch('/api/crm/stats');
        const data = await res.json();
        if (document.getElementById('kpi-pipeline')) document.getElementById('kpi-pipeline').innerText = data.pipeline_value;
        if (document.getElementById('kpi-conversion')) document.getElementById('kpi-conversion').innerText = data.conversion_rate;
        if (document.getElementById('kpi-leads')) document.getElementById('kpi-leads').innerText = data.total_leads;
        if (document.getElementById('kpi-hot')) document.getElementById('kpi-hot').innerText = data.hot_leads;
        if (document.getElementById('kpi-automation')) document.getElementById('kpi-automation').innerText = data.automation_rate || '94.2%';
        if (document.getElementById('kpi-hours')) document.getElementById('kpi-hours').innerText = data.hours_saved || '18.5 hrs';
    } catch (err) {
        console.error('Error fetching CRM stats:', err);
    }
}

function exportLeads() {
    window.location.href = '/api/crm/export';
}

// Co-pilot suggestions
async function loadCopilotSuggestions(phone) {
    const container = document.getElementById('copilot-dynamic-suggestions');
    if (!container) return;
    try {
        const res = await fetch('/api/copilot/suggest', {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({ phone: phone })
        });
        const data = await res.json();
        container.innerHTML = '';
        if (data.suggestions && data.suggestions.length > 0) {
            data.suggestions.forEach(s => {
                const btn = document.createElement('button');
                btn.className = 'chip copilot-chip';
                btn.title = 'Click to insert into advisor reply box';
                btn.innerHTML = `${escapeHtml(s.title)}`;
                btn.onclick = () => { document.getElementById('human-message-input').value = s.text; };
                container.appendChild(btn);
            });
        }
    } catch (err) {
        console.error('Error loading copilot suggestions:', err);
    }
}

function useCopilotSuggestion() {
    const draftText = document.getElementById('copilot-draft-text').innerText;
    if (draftText && draftText !== 'Generating suggested response...') {
        document.getElementById('human-message-input').value = draftText;
    }
}

function applyTemplate(text) {
    document.getElementById('human-message-input').value = text;
}

function escapeHtml(str) {
    if (!str) return '';
    return str.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#039;");
}

// =========================================================================
// EMAIL HUB & MARKETING CAMPAIGN CLIENT LOGIC
// =========================================================================
window.emailTemplates = [];
window.emailSenders = [];
window.currentEmailCategory = 'all';
window.emailPreviewDebounceTimer = null;
window.currentEditingSenderId = null;

async function loadEmailHub() {
    await Promise.all([
        fetchEmailStats(),
        loadSavedEmailContactLists(),
        fetchEmailTemplates(),
        fetchEmailLogs(),
        loadScheduledEmails(),
        loadEmailSenders()
    ]);
}

function scrollEmailHubSection(sectionId, btnEl) {
    document.querySelectorAll('.email-jump-pill').forEach(el => el.classList.remove('active'));
    if (btnEl) btnEl.classList.add('active');
    const target = document.getElementById(sectionId);
    if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
}

window.savedEmailContactLists = [];

async function loadSavedEmailContactLists() {
    try {
        const res = await fetch('/api/emails/contact-lists');
        if (!res.ok) return [];
        const data = await res.json();
        const lists = data.lists || [];
        window.savedEmailContactLists = lists;

        const hubBadge = document.getElementById('email-saved-lists-count-badge');
        if (hubBadge) hubBadge.innerText = `${lists.length} ${lists.length === 1 ? 'List' : 'Lists'}`;
        const wizBadge = document.getElementById('wiz-saved-lists-badge');
        if (wizBadge) wizBadge.innerText = lists.length;

        renderEmailHubSavedLists(lists);
        renderWizardSavedLists();
        populateComposerSavedListOptions(lists);
        return lists;
    } catch (err) {
        console.error('Error loading saved CSV contact lists:', err);
        return [];
    }
}

function populateComposerSavedListOptions(lists) {
    const sel = document.getElementById('composer-target-audience');
    if (!sel) return;
    const prevVal = sel.value;
    const existingGroup = sel.querySelector('optgroup[data-saved-lists="true"]');
    if (existingGroup) existingGroup.remove();

    if (lists && lists.length > 0) {
        const grp = document.createElement('optgroup');
        grp.label = '📂 Previously Uploaded CSV Lists';
        grp.setAttribute('data-saved-lists', 'true');
        lists.forEach(item => {
            const opt = document.createElement('option');
            opt.value = `list:${item.id}`;
            opt.textContent = `📁 ${item.name} (${item.valid_count} contacts)`;
            grp.appendChild(opt);
        });
        sel.appendChild(grp);
    }
    if (prevVal) sel.value = prevVal;
}

function renderEmailHubSavedLists(lists) {
    const grid = document.getElementById('email-hub-saved-lists-grid');
    if (!grid) return;

    if (!lists || lists.length === 0) {
        grid.innerHTML = `
            <div style="grid-column: 1 / -1; text-align: center; padding: 1.4rem 1rem; border: 1px dashed rgba(255,255,255,0.14); border-radius: 12px; background: rgba(0,0,0,0.2);">
                <div style="font-size: 1.6rem; color: #38bdf8; margin-bottom: 0.4rem;"><i class="fa-solid fa-file-csv"></i></div>
                <div style="font-weight: 700; color: #fff; font-size: 0.88rem;">No CSV Contact Lists Saved Yet</div>
                <p style="font-size: 0.76rem; color: var(--text-muted); margin: 0.25rem 0 0.75rem 0;">Upload any CSV or Excel file once and it will stay saved here for 1-click reuse in future campaigns.</p>
                <button type="button" class="btn btn-sm btn-primary" style="background: linear-gradient(135deg, #10b981, #059669); border: none;" onclick="openEmailCsvCampaignModal({ sourceTab: 'upload' })">
                    <i class="fa-solid fa-cloud-arrow-up"></i> Upload Your First CSV List
                </button>
            </div>
        `;
        return;
    }

    grid.innerHTML = lists.map(item => {
        const samples = (item.sample_emails || []).slice(0, 2).map(e => escapeHtml(e)).join(', ');
        const safeName = escapeHtml(item.name || 'Saved List');
        const safeFile = escapeHtml(item.filename || (item.source_type === 'pasted' ? 'Pasted list' : 'CSV upload'));
        const lastUsedText = item.last_used_at ? `Last used ${escapeHtml(item.last_used_at)}` : `Uploaded ${escapeHtml(item.created_at || '')}`;
        return `
            <div class="saved-csv-card">
                <div style="display: flex; justify-content: space-between; align-items: flex-start; gap: 0.5rem;">
                    <div style="min-width: 0;">
                        <div style="font-weight: 700; color: #fff; font-size: 0.88rem; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;" title="${safeName}">
                            <i class="fa-solid fa-file-csv" style="color: #10b981; margin-right: 5px;"></i>${safeName}
                        </div>
                        <div style="font-size: 0.7rem; color: var(--text-muted); margin-top: 2px;">${safeFile} • ${lastUsedText}</div>
                    </div>
                    <span class="badge" style="background: rgba(16,185,129,0.2); color: #4ade80; font-weight: 700; white-space: nowrap;">
                        ${item.valid_count || 0} contacts
                    </span>
                </div>
                ${samples ? `<div style="font-size: 0.71rem; color: #94a3b8; font-family: monospace; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${samples}${item.valid_count > 2 ? ` +${item.valid_count - 2} more` : ''}</div>` : ''}
                <div style="display: flex; justify-content: space-between; align-items: center; gap: 0.4rem; margin-top: 0.15rem;">
                    <button type="button" class="btn btn-sm btn-primary" style="flex: 1; background: linear-gradient(135deg, #10b981, #059669); border: none; font-size: 0.74rem; font-weight: 700; padding: 0.36rem 0.65rem;" onclick="useSavedContactListInCampaign(${item.id})">
                        <i class="fa-solid fa-rocket"></i> Use in Campaign
                    </button>
                    <button type="button" class="btn btn-sm btn-secondary" style="font-size: 0.72rem; padding: 0.36rem 0.55rem;" title="Rename list" data-list-name="${safeName}" onclick="renameSavedContactList(${item.id}, this.dataset.listName)">
                        <i class="fa-solid fa-pen"></i>
                    </button>
                    <button type="button" class="btn btn-sm btn-secondary" style="font-size: 0.72rem; padding: 0.36rem 0.55rem; color: #f87171; border-color: rgba(239,68,68,0.3);" title="Delete list" data-list-name="${safeName}" onclick="deleteSavedContactList(${item.id}, this.dataset.listName)">
                        <i class="fa-solid fa-trash-can"></i>
                    </button>
                </div>
            </div>
        `;
    }).join('');
}

function useSavedContactListInCampaign(listId) {
    openEmailCsvCampaignModal({ sourceTab: 'saved', preselectListId: listId });
}

async function renameSavedContactList(listId, currentName) {
    const newName = prompt('Enter a new name for this CSV contact list:', currentName || '');
    if (!newName || !newName.trim() || newName.trim() === currentName) return;
    try {
        const res = await fetch(`/api/emails/contact-lists/${listId}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name: newName.trim() })
        });
        if (!res.ok) throw new Error('Could not rename contact list');
        showToast('Contact list renamed!', 'success');
        await loadSavedEmailContactLists();
    } catch (err) {
        showToast(err.message || 'Rename failed', 'error');
    }
}

async function deleteSavedContactList(listId, listName) {
    if (!confirm(`Delete saved contact list "${listName}"? Previously sent email logs will not be affected.`)) return;
    try {
        const res = await fetch(`/api/emails/contact-lists/${listId}`, { method: 'DELETE' });
        if (!res.ok) throw new Error('Could not delete contact list');
        window.selectedSavedListIds = (window.selectedSavedListIds || []).filter(id => id !== listId);
        showToast('Saved CSV list deleted.', 'info');
        await loadSavedEmailContactLists();
    } catch (err) {
        showToast(err.message || 'Delete failed', 'error');
    }
}

async function fetchEmailStats() {
    try {
        const res = await fetch('/api/emails/stats');
        if (!res.ok) return;
        const stats = await res.json();
        const totalEl = document.getElementById('email-kpi-total');
        const followEl = document.getElementById('email-kpi-followup');
        const mktEl = document.getElementById('email-kpi-marketing');
        const rateEl = document.getElementById('email-kpi-rate');

        if (totalEl) totalEl.innerText = stats.total_dispatched || 0;
        if (followEl) followEl.innerText = stats.follow_up_count || 0;
        if (mktEl) mktEl.innerText = (stats.marketing_count || 0) + (stats.promotional_count || 0);
        if (rateEl) rateEl.innerText = `${stats.delivery_rate || 100}%`;
    } catch (err) {
        console.error('Error loading email stats:', err);
    }
}

async function fetchEmailTemplates() {
    try {
        const res = await fetch('/api/emails/templates');
        if (!res.ok) return;
        window.emailTemplates = await res.json();
        renderEmailTemplates();
    } catch (err) {
        console.error('Error fetching email templates:', err);
    }
}

function renderEmailTemplates() {
    const grid = document.getElementById('email-templates-grid');
    if (!grid) return;

    const activeCat = window.currentEmailCategory || 'all';
    const templates = window.emailTemplates || [];
    const filtered = (activeCat === 'all')
        ? templates
        : templates.filter(t => t.category === activeCat);

    // Sync composer dropdown
    const select = document.getElementById('composer-template-select');
    if (select && templates.length > 0) {
        const curVal = select.value;
        select.innerHTML = '<option value="">-- Choose High-Converting Campaign Template --</option>' +
            templates.map(t => `<option value="${t.id}">${escapeHtml(t.badge || t.category)}: ${escapeHtml(t.title)}</option>`).join('');
        if (curVal) select.value = curVal;
    }

    if (!filtered || filtered.length === 0) {
        grid.innerHTML = '<div class="empty-state" style="grid-column: 1/-1;">No templates found for this category.</div>';
        return;
    }

    grid.innerHTML = filtered.map(t => {
        const badgeClass = `email-badge-${t.category}`;
        const previewExcerpt = t.body ? t.body.substring(0, 115).replace(/[*#•]/g, '') + '...' : '';
        return `
            <div class="email-template-card">
                <div>
                    <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 0.6rem;">
                        <span class="email-badge ${badgeClass}">${escapeHtml(t.badge || t.category)}</span>
                        <span style="font-size: 0.7rem; color: var(--text-muted);"><i class="fa-solid fa-code-branch"></i> Automated</span>
                    </div>
                    <h4 style="font-size: 0.95rem; color: #fff; margin-bottom: 0.4rem; font-weight: 600;">${escapeHtml(t.title)}</h4>
                    <div style="font-size: 0.76rem; color: #38bdf8; font-weight: 500; margin-bottom: 0.5rem;">
                        <i class="fa-solid fa-envelope"></i> ${escapeHtml(t.subject)}
                    </div>
                    <p style="font-size: 0.74rem; color: var(--text-muted); line-height: 1.4; margin-bottom: 1rem;">
                        ${escapeHtml(previewExcerpt)}
                    </p>
                </div>
                <div style="display: flex; gap: 0.4rem; border-top: 1px solid rgba(255,255,255,0.06); padding-top: 0.75rem;">
                    <button class="btn btn-sm btn-secondary" style="flex: 1; font-size: 0.72rem; padding: 0.35rem;" onclick="previewTemplateInModal('${t.id}')">
                        <i class="fa-solid fa-eye"></i> Preview
                    </button>
                    <button class="btn btn-sm btn-secondary" style="flex: 1.1; font-size: 0.72rem; padding: 0.35rem; background: rgba(56,189,248,0.15); color: #38bdf8; border: 1px solid rgba(56,189,248,0.3);" onclick="openEmailComposer(null, '${t.id}', 'single')">
                        <i class="fa-solid fa-user"></i> 1-on-1 Send
                    </button>
                    <button class="btn btn-sm btn-primary" style="flex: 1.2; font-size: 0.72rem; padding: 0.35rem;" onclick="openEmailComposer(null, '${t.id}', 'broadcast')">
                        <i class="fa-solid fa-bullhorn"></i> Broadcast
                    </button>
                </div>
            </div>
        `;
    }).join('');
}

function filterEmailTemplates(category) {
    window.currentEmailCategory = category;
    document.querySelectorAll('.email-cat-btn').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.cat === category);
    });
    renderEmailTemplates();
}

async function fetchEmailLogs() {
    try {
        const res = await fetch('/api/emails/logs?limit=40');
        if (!res.ok) return;
        const logs = await res.json();
        const tbody = document.getElementById('email-logs-table-body');
        if (!tbody) return;

        if (!logs || logs.length === 0) {
            tbody.innerHTML = '<tr><td colspan="8" class="text-center">No emails dispatched yet.</td></tr>';
            return;
        }

        tbody.innerHTML = logs.map(l => {
            const statusPill = l.status === 'delivered' || l.status === 'sent'
                ? `<span class="pill-delivered"><i class="fa-solid fa-check"></i> ${l.status.toUpperCase()}</span>`
                : `<span class="pill-failed"><i class="fa-solid fa-triangle-exclamation"></i> FAILED</span>`;
            const badgeClass = `email-badge-${l.campaign_type}`;

            return `
                <tr>
                    <td>#${l.id}</td>
                    <td><strong>${escapeHtml(l.recipient_email)}</strong></td>
                    <td>${escapeHtml(l.recipient_name || 'Student')}</td>
                    <td><span class="email-badge ${badgeClass}">${l.campaign_type}</span></td>
                    <td style="max-width: 250px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${escapeHtml(l.subject)}</td>
                    <td>${statusPill}</td>
                    <td style="font-size: 0.75rem; color: var(--text-muted);">${l.sent_at || ''}</td>
                    <td>
                        <button class="btn btn-sm btn-secondary" style="font-size: 0.68rem; padding: 0.18rem 0.45rem; background: rgba(56,189,248,0.15); color: #38bdf8; border: 1px solid rgba(56,189,248,0.3);" onclick="viewEmailLogDetail(${l.id})" title="Inspect Dispatched Email">
                            <i class="fa-solid fa-eye"></i> View
                        </button>
                    </td>
                </tr>
            `;
        }).join('');
    } catch (err) {
        console.error('Error loading email logs:', err);
    }
}

// =========================================================================
// STRATEGIC SENDER MANAGEMENT & DELIVERABILITY FUNCTIONS
// =========================================================================

async function loadEmailSenders() {
    try {
        const res = await fetch('/api/emails/senders');
        if (!res.ok) return;
        const senders = await res.json();
        window.emailSenders = senders;

        // Render Senders Grid
        const grid = document.getElementById('email-senders-cards-grid');
        if (grid) {
            if (!senders || senders.length === 0) {
                grid.innerHTML = '<div class="empty-state" style="grid-column: 1/-1;">No sender identities found.</div>';
            } else {
                grid.innerHTML = senders.map(s => {
                    const initials = (s.name || 'TT').split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase();
                    const isDefaultBadge = s.is_default
                        ? `<span class="badge" style="background: rgba(34,197,94,0.25); color: #4ade80; border: 1px solid rgba(34,197,94,0.4);"><i class="fa-solid fa-star"></i> Default</span>`
                        : '';
                    const providerBadge = s.provider_type === 'smtp'
                        ? `<span class="badge" style="background: rgba(168,85,247,0.2); color: #c084fc; font-size: 0.68rem;">Dedicated SMTP</span>`
                        : `<span class="badge" style="background: rgba(56,189,248,0.18); color: #38bdf8; font-size: 0.68rem;">SPF/DKIM Aligned</span>`;

                    return `
                        <div class="glass-card" style="padding: 1rem; border-radius: 10px; border: 1px solid ${s.is_default ? 'rgba(56,189,248,0.4)' : 'rgba(255,255,255,0.08)'}; background: ${s.is_default ? 'rgba(56,189,248,0.05)' : 'rgba(15,23,42,0.45)'}; display: flex; flex-direction: column; justify-content: space-between; gap: 0.85rem;">
                            <div>
                                <div style="display: flex; justify-content: space-between; align-items: flex-start; gap: 0.5rem; margin-bottom: 0.6rem;">
                                    <div style="display: flex; align-items: center; gap: 0.65rem;">
                                        <div style="width: 38px; height: 38px; border-radius: 10px; background: linear-gradient(135deg, #0284c7, #38bdf8); color: #fff; font-weight: 700; font-size: 0.95rem; display: flex; align-items: center; justify-content: center; box-shadow: 0 4px 10px rgba(56,189,248,0.25); flex-shrink: 0;">
                                            ${escapeHtml(initials)}
                                        </div>
                                        <div>
                                            <div style="font-weight: 700; font-size: 0.92rem; color: #fff; display: flex; align-items: center; gap: 0.4rem;">
                                                ${escapeHtml(s.name)}
                                            </div>
                                            <div style="font-size: 0.72rem; color: var(--text-muted);">${escapeHtml(s.role_title || 'Advisor')}</div>
                                        </div>
                                    </div>
                                    <div style="display: flex; gap: 0.3rem; align-items: center;">
                                        ${isDefaultBadge}
                                    </div>
                                </div>

                                <div style="font-size: 0.75rem; color: #cbd5e1; display: flex; flex-direction: column; gap: 0.25rem; margin-bottom: 0.6rem; background: rgba(0,0,0,0.25); padding: 0.5rem 0.65rem; border-radius: 6px;">
                                    <div style="display: flex; align-items: center; gap: 0.4rem; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">
                                        <i class="fa-solid fa-envelope" style="color: #38bdf8; font-size: 0.7rem;"></i> ${escapeHtml(s.email)}
                                    </div>
                                    ${s.phone_or_whatsapp ? `
                                    <div style="display: flex; align-items: center; gap: 0.4rem;">
                                        <i class="fa-brands fa-whatsapp" style="color: #25D366; font-size: 0.75rem;"></i> ${escapeHtml(s.phone_or_whatsapp)}
                                    </div>` : ''}
                                </div>

                                <div style="display: flex; justify-content: space-between; align-items: center; font-size: 0.72rem; color: var(--text-muted);">
                                    <span title="Primary Inbox Deliverability Heuristic" style="color: #4ade80; font-weight: 600;"><i class="fa-solid fa-shield-halved"></i> 100% Primary Inbox</span>
                                    <span>${providerBadge}</span>
                                </div>
                                <div style="font-size: 0.68rem; color: var(--text-muted); margin-top: 0.3rem;">
                                    Today: <strong style="color: #fff;">${s.sent_today_count || 0}</strong> / ${s.daily_send_limit || 500} sent (Total: ${s.total_sent_count || 0})
                                </div>
                            </div>

                            <div style="display: flex; justify-content: space-between; align-items: center; border-top: 1px solid rgba(255,255,255,0.06); padding-top: 0.6rem; gap: 0.35rem;">
                                <div>
                                    ${!s.is_default ? `
                                    <button class="btn btn-sm btn-secondary" style="font-size: 0.68rem; padding: 0.2rem 0.5rem;" onclick="setDefaultSender(${s.id})" title="Set as default sender">
                                        <i class="fa-solid fa-star"></i> Set Default
                                    </button>` : '<span style="font-size: 0.68rem; color: #4ade80;"><i class="fa-solid fa-check"></i> Primary Default</span>'}
                                </div>
                                <div style="display: flex; gap: 0.35rem;">
                                    <button class="btn btn-sm btn-secondary" style="font-size: 0.68rem; padding: 0.2rem 0.5rem;" onclick="testSenderProfile(${s.id})" title="Send test verification email">
                                        <i class="fa-solid fa-vial"></i> Test
                                    </button>
                                    <button class="btn btn-sm btn-secondary" style="font-size: 0.68rem; padding: 0.2rem 0.5rem;" onclick="openSenderModal(${s.id})" title="Edit sender profile">
                                        <i class="fa-solid fa-pencil"></i>
                                    </button>
                                    ${!s.is_default ? `
                                    <button class="btn btn-sm btn-secondary" style="font-size: 0.68rem; padding: 0.2rem 0.5rem; color: #f87171;" onclick="deleteSenderProfile(${s.id})" title="Delete persona">
                                        <i class="fa-solid fa-trash"></i>
                                    </button>` : ''}
                                </div>
                            </div>
                        </div>
                    `;
                }).join('');
            }
        }

        // Populate Select Dropdowns
        populateSenderDropdown('composer-sender-select', senders);
        populateSenderDropdown('csv-broadcast-sender-select', senders);
        populateSenderDropdown('csv-drip-sender-select', senders);

    } catch (err) {
        console.error('Error loading email senders:', err);
    }
}

function populateSenderDropdown(elementId, senders) {
    const el = document.getElementById(elementId);
    if (!el) return;
    const currentVal = el.value;

    let html = `
        <option value="-1">🔀 Auto-Rotate Senders (Charles, Ben, Agnes, Tara) - Maximum Inbox Placement</option>
    `;

    if (senders && senders.length > 0) {
        html += senders.map(s => `
            <option value="${s.id}" ${s.is_default ? 'selected' : ''}>
                👤 ${escapeHtml(s.name)} (${escapeHtml(s.email)}) ${s.is_default ? '— Primary Default' : ''}
            </option>
        `).join('');
    }

    el.innerHTML = html;
    if (currentVal && el.querySelector(`option[value="${currentVal}"]`)) {
        el.value = currentVal;
    }
}

function openSenderModal(senderId = null) {
    const modal = document.getElementById('email-sender-modal');
    if (!modal) return;

    window.currentEditingSenderId = senderId;
    const titleEl = document.getElementById('sender-modal-action-text');
    const testBtn = document.getElementById('btn-sender-test');

    if (senderId) {
        if (titleEl) titleEl.innerText = 'Edit Sender Persona';
        if (testBtn) testBtn.style.display = 'inline-flex';
        const sender = (window.emailSenders || []).find(s => s.id === senderId);
        if (sender) {
            document.getElementById('sender-profile-id').value = sender.id;
            document.getElementById('sender-name-input').value = sender.name || '';
            document.getElementById('sender-role-input').value = sender.role_title || '';
            document.getElementById('sender-email-input').value = sender.email || '';
            document.getElementById('sender-reply-to-input').value = sender.reply_to || sender.email || '';
            document.getElementById('sender-phone-input').value = sender.phone_or_whatsapp || '';
            document.getElementById('sender-daily-limit-input').value = sender.daily_send_limit || 500;
            document.getElementById('sender-provider-select').value = sender.provider_type || 'system_default';
            toggleSenderSmtpFields(sender.provider_type || 'system_default');
            document.getElementById('sender-smtp-host').value = sender.smtp_host || '';
            document.getElementById('sender-smtp-port').value = sender.smtp_port || '';
            document.getElementById('sender-smtp-user').value = sender.smtp_user || '';
            document.getElementById('sender-smtp-pass').value = sender.smtp_password || '';
            document.getElementById('sender-smtp-tls').checked = !!sender.smtp_use_tls;
            document.getElementById('sender-signature-input').value = sender.signature_markdown || '';
            document.getElementById('sender-is-default-checkbox').checked = !!sender.is_default;
            document.getElementById('sender-is-active-checkbox').checked = sender.is_active !== false;
        }
    } else {
        if (titleEl) titleEl.innerText = 'Add New Sender Persona';
        if (testBtn) testBtn.style.display = 'none';
        document.getElementById('sender-profile-id').value = '';
        document.getElementById('sender-name-input').value = '';
        document.getElementById('sender-role-input').value = 'Admissions & Mentorship Advisor';
        document.getElementById('sender-email-input').value = '';
        document.getElementById('sender-reply-to-input').value = '';
        document.getElementById('sender-phone-input').value = '+234 911 212 0531';
        document.getElementById('sender-daily-limit-input').value = '500';
        document.getElementById('sender-provider-select').value = 'system_default';
        toggleSenderSmtpFields('system_default');
        document.getElementById('sender-smtp-host').value = '';
        document.getElementById('sender-smtp-port').value = '';
        document.getElementById('sender-smtp-user').value = '';
        document.getElementById('sender-smtp-pass').value = '';
        document.getElementById('sender-smtp-tls').checked = true;
        document.getElementById('sender-signature-input').value = '';
        document.getElementById('sender-is-default-checkbox').checked = false;
        document.getElementById('sender-is-active-checkbox').checked = true;
    }

    modal.style.display = 'flex';
}

function closeSenderModal() {
    const modal = document.getElementById('email-sender-modal');
    if (modal) modal.style.display = 'none';
    window.currentEditingSenderId = null;
}

function toggleSenderSmtpFields(providerType) {
    const box = document.getElementById('sender-smtp-custom-fields');
    if (box) {
        box.style.display = (providerType === 'smtp') ? 'flex' : 'none';
    }
}

async function saveSenderProfile() {
    const name = document.getElementById('sender-name-input')?.value?.trim();
    const email = document.getElementById('sender-email-input')?.value?.trim();
    if (!name || !email || !email.includes('@')) {
        showToast('Please provide a valid sender name and email address.', 'warning');
        return;
    }

    const senderId = document.getElementById('sender-profile-id')?.value;
    const providerType = document.getElementById('sender-provider-select')?.value || 'system_default';
    const payload = {
        name: name,
        email: email,
        role_title: document.getElementById('sender-role-input')?.value?.trim() || null,
        reply_to: document.getElementById('sender-reply-to-input')?.value?.trim() || email,
        phone_or_whatsapp: document.getElementById('sender-phone-input')?.value?.trim() || null,
        daily_send_limit: parseInt(document.getElementById('sender-daily-limit-input')?.value || 500),
        provider_type: providerType,
        signature_markdown: document.getElementById('sender-signature-input')?.value?.trim() || null,
        is_default: document.getElementById('sender-is-default-checkbox')?.checked || false,
        is_active: document.getElementById('sender-is-active-checkbox')?.checked ?? true
    };

    if (providerType === 'smtp') {
        payload.smtp_host = document.getElementById('sender-smtp-host')?.value?.trim() || null;
        payload.smtp_port = parseInt(document.getElementById('sender-smtp-port')?.value || 587);
        payload.smtp_user = document.getElementById('sender-smtp-user')?.value?.trim() || null;
        payload.smtp_password = document.getElementById('sender-smtp-pass')?.value?.trim() || null;
        payload.smtp_use_tls = document.getElementById('sender-smtp-tls')?.checked ?? true;
    }

    try {
        const url = senderId ? `/api/emails/senders/${senderId}` : '/api/emails/senders';
        const method = senderId ? 'PUT' : 'POST';
        const res = await fetch(url, {
            method: method,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });

        if (!res.ok) {
            const err = await res.json().catch(() => ({}));
            throw new Error(err.detail || 'Failed to save sender profile');
        }

        showToast(senderId ? '✅ Sender persona updated!' : '✅ Sender persona created!');
        closeSenderModal();
        await loadEmailSenders();
    } catch (err) {
        console.error('Error saving sender profile:', err);
        showToast(err.message || 'Error saving sender profile', 'error');
    }
}

async function setDefaultSender(senderId) {
    try {
        const res = await fetch(`/api/emails/senders/${senderId}/set-default`, { method: 'POST' });
        if (!res.ok) throw new Error('Failed to set default sender');
        showToast('⭐ Primary default sender updated!');
        await loadEmailSenders();
    } catch (err) {
        console.error('Error setting default sender:', err);
        showToast('Error setting default sender', 'error');
    }
}

async function deleteSenderProfile(senderId) {
    if (!confirm('Are you sure you want to delete this sender persona?')) return;
    try {
        const res = await fetch(`/api/emails/senders/${senderId}`, { method: 'DELETE' });
        if (!res.ok) throw new Error('Failed to delete sender');
        showToast('Sender persona deleted');
        await loadEmailSenders();
    } catch (err) {
        console.error('Error deleting sender:', err);
        showToast('Error deleting sender profile', 'error');
    }
}

async function testSenderProfile(senderId) {
    const toEmail = prompt('Enter recipient email address for the deliverability test:', 'tektutorsng@gmail.com');
    if (!toEmail || !toEmail.includes('@')) return;

    showToast(`Dispatching test verification from sender #${senderId}...`, 'info');
    try {
        const res = await fetch(`/api/emails/senders/${senderId}/test`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ test_to: toEmail })
        });
        const data = await res.json();
        if (res.ok && data.success) {
            showToast(`✅ Inbox placement test email sent to ${toEmail}!`);
            loadEmailSenders();
            fetchEmailLogs();
        } else {
            showToast(data.detail || 'Test dispatch failed', 'error');
        }
    } catch (err) {
        console.error('Error testing sender profile:', err);
        showToast('Network error testing sender profile', 'error');
    }
}

async function testCurrentSenderProfile() {
    if (window.currentEditingSenderId) {
        testSenderProfile(window.currentEditingSenderId);
    }
}

async function onComposerSenderChanged(senderId) {
    // Run deliverability check
    const subject = document.getElementById('composer-subject')?.value || "TekTutors Academy";
    const body = document.getElementById('composer-body')?.value || "";
    const badge = document.getElementById('composer-deliverability-badge');

    let senderEmail = null;
    if (senderId && senderId !== '-1') {
        const s = (window.emailSenders || []).find(send => String(send.id) === String(senderId));
        if (s) senderEmail = s.email;
    }

    try {
        const res = await fetch('/api/emails/deliverability-check', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                subject: subject,
                body: body,
                layout_style: 'clean_letter',
                is_bulk: false,
                sender_email: senderEmail
            })
        });
        if (res.ok) {
            const data = await res.json();
            if (badge) {
                badge.innerHTML = `<i class="fa-solid fa-shield-halved"></i> ${data.score}% ${data.grade} (${data.predicted_placement})`;
                if (data.score >= 90) {
                    badge.style.background = 'rgba(34, 197, 94, 0.2)';
                    badge.style.color = '#4ade80';
                    badge.style.border = '1px solid rgba(34, 197, 94, 0.3)';
                } else if (data.score >= 70) {
                    badge.style.background = 'rgba(234, 179, 8, 0.2)';
                    badge.style.color = '#facc15';
                    badge.style.border = '1px solid rgba(234, 179, 8, 0.3)';
                } else {
                    badge.style.background = 'rgba(239, 68, 68, 0.2)';
                    badge.style.color = '#f87171';
                    badge.style.border = '1px solid rgba(239, 68, 68, 0.3)';
                }
            }
        }
    } catch (err) {
        console.error('Error running deliverability check:', err);
    }

    updateEmailLivePreview();
}

function setComposerMode(mode) {
    const singleFields = document.getElementById('composer-single-fields');
    const broadcastFields = document.getElementById('composer-broadcast-fields');
    const modalTitle = document.getElementById('email-modal-title');
    const submitBtn = document.getElementById('btn-submit-email');
    const btnSingle = document.getElementById('btn-mode-single');
    const btnBroadcast = document.getElementById('btn-mode-broadcast');

    document.getElementById('composer-mode').value = mode;

    if (btnSingle) btnSingle.classList.toggle('active', mode === 'single');
    if (btnBroadcast) btnBroadcast.classList.toggle('active', mode === 'broadcast');

    if (mode === 'broadcast') {
        if (singleFields) singleFields.style.display = 'none';
        if (broadcastFields) broadcastFields.style.display = 'block';
        if (modalTitle) modalTitle.innerHTML = '<i class="fa-solid fa-bullhorn" style="color: #c084fc;"></i> Broadcast Campaign Dispatcher';
        if (submitBtn) submitBtn.innerHTML = '<i class="fa-solid fa-rocket"></i> Launch Broadcast Campaign';
    } else {
        if (singleFields) singleFields.style.display = 'block';
        if (broadcastFields) broadcastFields.style.display = 'none';
        if (modalTitle) modalTitle.innerHTML = '<i class="fa-solid fa-paper-plane" style="color: #38bdf8;"></i> Compose &amp; Dispatch Email';
        if (submitBtn) submitBtn.innerHTML = '<i class="fa-solid fa-paper-plane"></i> Send Email Now';
    }
    updateEmailLivePreview();
}

function onComposerTemplateSelected(templateId) {
    if (!templateId) return;
    const t = (window.emailTemplates || []).find(tpl => tpl.id === templateId);
    if (!t) return;

    document.getElementById('composer-subject').value = t.subject || '';
    document.getElementById('composer-body').value = t.body || '';
    document.getElementById('composer-campaign-type').value = t.category || 'follow_up';
    if (t.cta_text) document.getElementById('composer-cta-text').value = t.cta_text;
    if (t.cta_url) document.getElementById('composer-cta-url').value = t.cta_url;
    updateEmailLivePreview();
}

function openEmailComposer(leadId = null, templateId = null, mode = 'single') {
    const modal = document.getElementById('email-composer-modal');
    if (!modal) return;

    document.getElementById('composer-lead-id').value = leadId || '';

    // Ensure templates dropdown is populated
    const select = document.getElementById('composer-template-select');
    if (select && select.options.length <= 1 && (window.emailTemplates || []).length > 0) {
        select.innerHTML = '<option value="">-- Choose High-Converting Campaign Template --</option>' +
            window.emailTemplates.map(t => `<option value="${t.id}">${escapeHtml(t.badge || t.category)}: ${escapeHtml(t.title)}</option>`).join('');
    }

    setComposerMode(mode);

    if (templateId) {
        if (select) select.value = templateId;
        onComposerTemplateSelected(templateId);
    } else if (!document.getElementById('composer-subject').value) {
        document.getElementById('composer-subject').value = "Great connecting with you! Next steps for TekTutors Academy";
        document.getElementById('composer-body').value = "Hi {{name}},\n\nThank you for exploring our 1-on-1 mentorship programs in **{{course}}**.\n\nWe would love to help you build an employer-ready technical portfolio with flexible month-to-month tuition (₦100,000/month).\n\nFeel free to complete your enrollment or reply to this email anytime!";
        document.getElementById('composer-campaign-type').value = 'follow_up';
    }

    modal.style.display = 'flex';
    updateEmailLivePreview();
}

function openEmailComposerForLead(leadId, leadName, leadEmail, leadCourse) {
    openEmailComposer(leadId, 'consultation_booking_confirmation', 'single');
    const emailInput = document.getElementById('composer-recipient-email');
    const nameInput = document.getElementById('composer-recipient-name');
    const courseSelect = document.getElementById('composer-course-name');

    if (emailInput && leadEmail && leadEmail !== '—') emailInput.value = leadEmail;
    if (nameInput && leadName) nameInput.value = leadName;
    if (courseSelect && leadCourse) {
        for (let opt of courseSelect.options) {
            if (opt.value.toLowerCase().includes(leadCourse.toLowerCase()) || leadCourse.toLowerCase().includes(opt.value.toLowerCase())) {
                courseSelect.value = opt.value;
                break;
            }
        }
    }
    updateEmailLivePreview();
}

function useEmailTemplate(templateId) {
    openEmailComposer(null, templateId, 'single');
}

function previewTemplateInModal(templateId) {
    openEmailComposer(null, templateId, 'single');
}

function closeEmailComposer() {
    const modal = document.getElementById('email-composer-modal');
    if (modal) modal.style.display = 'none';
}

function updateEmailLivePreviewDebounced() {
    clearTimeout(window.emailPreviewDebounceTimer);
    window.emailPreviewDebounceTimer = setTimeout(updateEmailLivePreview, 250);
}

async function updateEmailLivePreview() {
    const iframe = document.getElementById('composer-preview-iframe');
    if (!iframe) return;

    const subject = document.getElementById('composer-subject')?.value || "TekTutors Academy";
    let body = document.getElementById('composer-body')?.value || "";
    const ctaText = document.getElementById('composer-cta-text')?.value || "Enroll Now";
    const ctaUrl = document.getElementById('composer-cta-url')?.value || "https://tektutors.com.ng/registration";
    const recipientName = document.getElementById('composer-recipient-name')?.value || "Alex";
    const courseName = document.getElementById('composer-course-name')?.value || "Data Analytics & BI Accelerator";
    const taraChatUrl = `https://wa.me/2349112120531?text=${encodeURIComponent(`Hi Tara, I have questions about learning ${courseName} with TekTutors.`)}`;

    body = body.replace(/\{\{name\}\}/g, recipientName)
               .replace(/\{\{course\}\}/g, courseName)
               .replace(/\{\{registration_url\}\}/g, ctaUrl)
               .replace(/\{\{tara_chat_url\}\}/g, taraChatUrl);

    try {
        const res = await fetch('/api/emails/preview', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                subject: subject.replace(/\{\{name\}\}/g, recipientName).replace(/\{\{course\}\}/g, courseName),
                body: body,
                cta_text: ctaText,
                cta_url: ctaUrl,
                recipient_name: recipientName,
                course_name: courseName,
                tara_chat_url: taraChatUrl
            })
        });
        if (res.ok) {
            const data = await res.json();
            const doc = iframe.contentWindow.document;
            doc.open();
            doc.write(data.html);
            doc.close();
        }
    } catch (err) {
        console.error('Error rendering email preview:', err);
    }
}

async function sendTestEmailFromComposer() {
    const testEmailInput = document.getElementById('composer-test-email');
    const toEmail = testEmailInput?.value?.trim();
    if (!toEmail || !toEmail.includes('@')) {
        showToast('Please enter a valid test recipient email address.', 'error');
        return;
    }

    const subject = document.getElementById('composer-subject')?.value || "TekTutors Test";
    const body = document.getElementById('composer-body')?.value || "";
    const ctaText = document.getElementById('composer-cta-text')?.value || "Explore Courses";
    const ctaUrl = document.getElementById('composer-cta-url')?.value || "https://tektutors.com.ng/registration";
    const courseName = document.getElementById('composer-course-name')?.value || "Data Analytics & BI Accelerator";
    const campaignType = document.getElementById('composer-campaign-type')?.value || "test";
    const senderId = document.getElementById('composer-sender-select')?.value || null;

    showToast(`Dispatching test preview to ${toEmail}...`, 'info');

    try {
        const res = await fetch('/api/emails/send-test', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                recipient_email: toEmail,
                recipient_name: "Admissions Tester",
                subject: subject,
                body: body,
                cta_text: ctaText,
                cta_url: ctaUrl,
                course_name: courseName,
                campaign_type: campaignType,
                sender_id: senderId
            })
        });
        const data = await res.json();
        if (res.ok && data.success) {
            showToast(`✅ Test email successfully sent to ${toEmail}!`);
            fetchEmailStats();
            fetchEmailLogs();
        } else {
            showToast(data.detail || 'Failed to dispatch test email', 'error');
        }
    } catch (err) {
        console.error('Error dispatching test email:', err);
        showToast('Network error while dispatching test email', 'error');
    }
}

async function submitEmailDispatch() {
    const mode = document.getElementById('composer-mode')?.value || 'single';
    const campaignType = document.getElementById('composer-campaign-type')?.value || 'follow_up';
    const subject = document.getElementById('composer-subject')?.value;
    const body = document.getElementById('composer-body')?.value;
    const ctaText = document.getElementById('composer-cta-text')?.value;
    const ctaUrl = document.getElementById('composer-cta-url')?.value;
    const senderId = document.getElementById('composer-sender-select')?.value || null;
    const submitBtn = document.getElementById('btn-submit-email');

    if (!subject || !body) {
        showToast('Please enter both subject and email body.', 'error');
        return;
    }

    if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Dispatching...';
    }

    try {
        if (mode === 'broadcast') {
            const targetAudience = document.getElementById('composer-target-audience')?.value || 'all';
            const res = await fetch('/api/emails/send-broadcast', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    target_audience: targetAudience,
                    campaign_type: campaignType,
                    subject: subject,
                    body: body,
                    cta_text: ctaText,
                    cta_url: ctaUrl,
                    sender_id: senderId
                })
            });
            const data = await res.json();
            if (res.ok && data.success) {
                showToast(`🚀 ${data.message}`);
                closeEmailComposer();
                loadEmailHub();
            } else {
                showToast(data.detail || data.message || 'Failed to dispatch broadcast', 'error');
            }
        } else {
            const recipientEmail = document.getElementById('composer-recipient-email')?.value;
            const recipientName = document.getElementById('composer-recipient-name')?.value || 'Student';
            const leadIdVal = document.getElementById('composer-lead-id')?.value;
            const leadId = leadIdVal ? parseInt(leadIdVal) : null;

            if (!recipientEmail) {
                showToast('Please provide a recipient email address.', 'error');
                if (submitBtn) {
                    submitBtn.disabled = false;
                    submitBtn.innerHTML = '<i class="fa-solid fa-paper-plane"></i> Send Email Now';
                }
                return;
            }

            const isScheduled = document.getElementById('composer-schedule-checkbox')?.checked;
            const scheduledForVal = document.getElementById('composer-scheduled-for')?.value;

            if (isScheduled && !scheduledForVal) {
                showToast('Please select a scheduled delivery date and time.', 'error');
                if (submitBtn) {
                    submitBtn.disabled = false;
                    submitBtn.innerHTML = '<i class="fa-solid fa-clock"></i> Schedule Email';
                }
                return;
            }

            const endpoint = isScheduled ? '/api/emails/schedule' : '/api/emails/send-single';
            const payload = {
                recipient_email: recipientEmail,
                recipient_name: recipientName,
                subject: subject,
                body: body,
                campaign_type: campaignType,
                lead_id: leadId,
                course_name: document.getElementById('composer-course-name')?.value,
                cta_text: ctaText,
                cta_url: ctaUrl,
                sender_id: senderId
            };
            if (isScheduled) {
                payload.scheduled_for = scheduledForVal;
            }

            const res = await fetch(endpoint, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            const data = await res.json();
            if (res.ok && data.success) {
                showToast(isScheduled ? `📅 ${data.message}` : `📧 Email dispatched to ${recipientEmail}`);
                closeEmailComposer();
                loadEmailHub();
            } else {
                showToast(data.detail || 'Failed to process email', 'error');
            }
        }
    } catch (err) {
        console.error('Error submitting email dispatch:', err);
        showToast('Network error while dispatching email', 'error');
    } finally {
        if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.innerHTML = mode === 'broadcast' ? '<i class="fa-solid fa-rocket"></i> Launch Broadcast Campaign' : '<i class="fa-solid fa-paper-plane"></i> Send Email Now';
        }
    }
}

async function viewEmailLogDetail(logId) {
    try {
        const res = await fetch(`/api/emails/logs/${logId}`);
        if (!res.ok) {
            showToast('Could not load email details', 'error');
            return;
        }
        const log = await res.json();
        const modal = document.getElementById('email-log-detail-modal');
        if (!modal) return;

        document.getElementById('log-detail-recipient').innerText = `${log.recipient_name || 'Student'} <${log.recipient_email}>`;
        document.getElementById('log-detail-subject').innerText = log.subject;
        document.getElementById('log-detail-sent-at').innerText = log.sent_at || 'Just now';

        const statusEl = document.getElementById('log-detail-status');
        if (statusEl) {
            statusEl.innerHTML = log.status === 'delivered' || log.status === 'sent'
                ? `<span class="pill-delivered"><i class="fa-solid fa-check"></i> ${log.status.toUpperCase()}</span>`
                : `<span class="pill-failed"><i class="fa-solid fa-triangle-exclamation"></i> FAILED</span>`;
        }

        const errBox = document.getElementById('log-detail-error');
        if (errBox) {
            if (log.error_message) {
                errBox.innerText = `Error: ${log.error_message}`;
                errBox.style.display = 'block';
            } else {
                errBox.style.display = 'none';
            }
        }

        const iframe = document.getElementById('log-detail-iframe');
        if (iframe) {
            const doc = iframe.contentWindow.document;
            doc.open();
            doc.write(log.body_html || '<p>No content preview available.</p>');
            doc.close();
        }

        modal.style.display = 'flex';
    } catch (err) {
        console.error('Error loading email log detail:', err);
        showToast('Failed to load email log', 'error');
    }
}

function closeEmailLogDetail() {
    const modal = document.getElementById('email-log-detail-modal');
    if (modal) modal.style.display = 'none';
}

function promptQuickConversionEmail(leadId, name, email) {
    if (!email || email === '—' || !email.includes('@')) {
        showToast(`Lead "${name || 'Student'}" has no email on file. Please capture their email address first.`, 'error');
        return;
    }

    const modal = document.getElementById('conversion-followup-modal');
    if (!modal) return;

    document.getElementById('conversion-target-lead-id').value = leadId;
    document.getElementById('conversion-target-name').innerText = name || 'Student';
    document.getElementById('conversion-target-email').innerText = email;

    modal.style.display = 'flex';
}

function closeConversionFollowup() {
    const modal = document.getElementById('conversion-followup-modal');
    if (modal) modal.style.display = 'none';
}

async function executeConversionFollowup(triggerEvent) {
    const leadId = document.getElementById('conversion-target-lead-id')?.value;
    if (!leadId) return;

    showToast(`🚀 Dispatching '${triggerEvent}' conversion follow-up email...`, 'info');
    closeConversionFollowup();

    try {
        const res = await fetch('/api/emails/trigger-engagement', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                lead_id: parseInt(leadId),
                trigger_event: triggerEvent
            })
        });
        const data = await res.json();
        if (res.ok && data.success) {
            showToast(`✅ ${data.message}`);
            fetchEmailStats();
            fetchEmailLogs();
        } else {
            showToast(data.detail || data.message || 'Failed to dispatch conversion follow-up', 'error');
        }
    } catch (err) {
        console.error('Error executing conversion follow-up:', err);
        showToast('Network error while dispatching follow-up', 'error');
    }
}

function toggleComposerScheduleControls(checked) {
    const container = document.getElementById('composer-schedule-datetime-container');
    const submitBtn = document.getElementById('btn-submit-email');
    if (container) container.style.display = checked ? 'block' : 'none';
    if (submitBtn) {
        if (checked) {
            submitBtn.innerHTML = '<i class="fa-solid fa-clock"></i> Schedule Email';
            const dateInput = document.getElementById('composer-scheduled-for');
            if (dateInput && !dateInput.value) {
                const tomorrow = new Date();
                tomorrow.setDate(tomorrow.getDate() + 1);
                tomorrow.setHours(10, 0, 0, 0);
                const pad = n => String(n).padStart(2, '0');
                dateInput.value = `${tomorrow.getFullYear()}-${pad(tomorrow.getMonth()+1)}-${pad(tomorrow.getDate())}T10:00`;
            }
        } else {
            submitBtn.innerHTML = '<i class="fa-solid fa-paper-plane"></i> Send Email Now';
        }
    }
}

async function loadScheduledEmails() {
    const tbody = document.getElementById('scheduled-emails-table-body');
    if (!tbody) return;

    try {
        const res = await fetch('/api/emails/scheduled');
        if (!res.ok) return;
        const data = await res.json();
        const items = data.scheduled_emails || [];

        // Update Pause / Resume Campaign toggle button state
        const pauseBtn = document.getElementById('btn-toggle-pause-campaign');
        if (pauseBtn) {
            const pendingCount = data.pending_count ?? 0;
            const pausedCount = data.paused_count ?? 0;
            const isPaused = data.is_paused || (pausedCount > 0 && pendingCount === 0);

            if (isPaused) {
                pauseBtn.innerHTML = '<i class="fa-solid fa-play"></i> Resume Campaign';
                pauseBtn.style.background = 'rgba(34,197,94,0.15)';
                pauseBtn.style.color = '#4ade80';
                pauseBtn.style.border = '1px solid rgba(34,197,94,0.3)';
                pauseBtn.setAttribute('data-action', 'resume');
                pauseBtn.title = `Campaign is paused (${pausedCount} emails frozen). Click to resume.`;
            } else {
                pauseBtn.innerHTML = '<i class="fa-solid fa-pause"></i> Pause Campaign';
                pauseBtn.style.background = 'rgba(245,158,11,0.15)';
                pauseBtn.style.color = '#fbbf24';
                pauseBtn.style.border = '1px solid rgba(245,158,11,0.3)';
                pauseBtn.setAttribute('data-action', 'pause');
                pauseBtn.title = 'Pause campaign dispatch without cancelling queued emails.';
            }
        }

        if (items.length === 0) {
            tbody.innerHTML = '<tr><td colspan="7" class="text-center" style="color: var(--text-muted); padding: 1.5rem;">No upcoming scheduled emails in queue. Emails scheduled from chat or composer will appear here.</td></tr>';
            return;
        }

        tbody.innerHTML = items.map(item => {
            let statusBadge = '<span class="badge" style="background: rgba(234,179,8,0.15); color: #eab308;"><i class="fa-solid fa-clock"></i> Pending</span>';
            if (item.status === 'paused') {
                statusBadge = '<span class="badge" style="background: rgba(245,158,11,0.2); color: #fbbf24; border: 1px solid rgba(245,158,11,0.4);"><i class="fa-solid fa-pause"></i> Paused</span>';
            } else if (item.status === 'sent') {
                statusBadge = '<span class="badge" style="background: rgba(34,197,94,0.15); color: #22c55e;"><i class="fa-solid fa-check"></i> Sent</span>';
            } else if (item.status === 'cancelled') {
                statusBadge = '<span class="badge" style="background: rgba(148,163,184,0.15); color: #94a3b8;"><i class="fa-solid fa-ban"></i> Cancelled</span>';
            } else if (item.status === 'failed') {
                statusBadge = `<span class="badge" style="background: rgba(239,68,68,0.15); color: #ef4444;" title="${escapeHtml(item.error_message || '')}"><i class="fa-solid fa-triangle-exclamation"></i> Failed</span>`;
            }

            const dayBadge = item.sequence_day > 0 
                ? `<span class="badge" style="background: rgba(168,85,247,0.15); color: #c084fc; font-size: 0.68rem;">Day ${item.sequence_day} Drip</span>`
                : `<span class="badge" style="background: rgba(56,189,248,0.15); color: #38bdf8; font-size: 0.68rem;">Custom</span>`;

            let actions = '';
            if (item.status === 'pending') {
                actions = `
                    <div style="display: flex; gap: 0.35rem; align-items: center;">
                        <button class="btn btn-sm btn-secondary" style="font-size: 0.7rem; padding: 0.2rem 0.45rem; background: rgba(245,158,11,0.15); color: #fbbf24; border: 1px solid rgba(245,158,11,0.3);" title="Pause this email" onclick="pauseScheduledEmail(${item.id})">
                            <i class="fa-solid fa-pause"></i> Pause
                        </button>
                        <button class="btn btn-sm btn-secondary" style="font-size: 0.7rem; padding: 0.2rem 0.45rem; background: rgba(239,68,68,0.15); color: #f87171; border: 1px solid rgba(239,68,68,0.3);" title="Cancel this email" onclick="cancelScheduledEmail(${item.id})">
                            <i class="fa-solid fa-xmark"></i> Cancel
                        </button>
                    </div>
                `;
            } else if (item.status === 'paused') {
                actions = `
                    <div style="display: flex; gap: 0.35rem; align-items: center;">
                        <button class="btn btn-sm btn-secondary" style="font-size: 0.7rem; padding: 0.2rem 0.45rem; background: rgba(34,197,94,0.15); color: #4ade80; border: 1px solid rgba(34,197,94,0.3);" title="Resume this email" onclick="resumeScheduledEmail(${item.id})">
                            <i class="fa-solid fa-play"></i> Resume
                        </button>
                        <button class="btn btn-sm btn-secondary" style="font-size: 0.7rem; padding: 0.2rem 0.45rem; background: rgba(239,68,68,0.15); color: #f87171; border: 1px solid rgba(239,68,68,0.3);" title="Cancel this email" onclick="cancelScheduledEmail(${item.id})">
                            <i class="fa-solid fa-xmark"></i> Cancel
                        </button>
                    </div>
                `;
            } else {
                actions = `<span style="font-size: 0.72rem; color: var(--text-muted);">—</span>`;
            }

            return `
                <tr>
                    <td style="font-weight: 600; color: #38bdf8;">#${item.id}</td>
                    <td>
                        <div style="font-weight: 600; color: #fff;">${escapeHtml(item.recipient_email)}</div>
                        <div style="font-size: 0.72rem; color: var(--text-muted);">${escapeHtml(item.recipient_name || 'Student')}</div>
                    </td>
                    <td>${dayBadge}</td>
                    <td style="max-width: 260px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;" title="${escapeHtml(item.subject)}">
                        ${escapeHtml(item.subject)}
                    </td>
                    <td style="font-size: 0.78rem;">
                        <div style="color: ${item.status === 'paused' ? '#fbbf24' : '#4ade80'}; font-weight: 600;"><i class="fa-regular fa-clock"></i> ${escapeHtml(item.scheduled_for_formatted || item.scheduled_for)}</div>
                    </td>
                    <td>${statusBadge}</td>
                    <td>${actions}</td>
                </tr>
            `;
        }).join('');
    } catch (err) {
        console.error('Error loading scheduled emails:', err);
        tbody.innerHTML = '<tr><td colspan="7" class="text-center" style="color: #ef4444;">Failed to load scheduled queue.</td></tr>';
    }
}

async function togglePauseCampaign() {
    const pauseBtn = document.getElementById('btn-toggle-pause-campaign');
    const isCurrentlyPaused = pauseBtn && pauseBtn.getAttribute('data-action') === 'resume';

    if (isCurrentlyPaused) {
        if (!confirm('Resume the campaign? This will reactivate paused emails so they can continue dispatching on schedule.')) return;
        try {
            const res = await fetch('/api/emails/scheduled/resume-all', { method: 'POST' });
            const data = await res.json();
            if (res.ok && data.success) {
                showToast(`▶️ Campaign resumed: ${data.resumed_count} email(s) reactivated!`, 'success');
                loadScheduledEmails();
                fetchEmailStats();
            } else {
                showToast(data.detail || 'Could not resume campaign', 'error');
            }
        } catch (err) {
            console.error('Error resuming campaign:', err);
            showToast('Network error while resuming campaign', 'error');
        }
    } else {
        if (!confirm('Pause the campaign? This will freeze all pending scheduled emails without deleting them until you click Resume.')) return;
        try {
            const res = await fetch('/api/emails/scheduled/pause-all', { method: 'POST' });
            const data = await res.json();
            if (res.ok && data.success) {
                showToast(`⏸️ Campaign paused: ${data.paused_count} email(s) safely frozen.`, 'info');
                loadScheduledEmails();
                fetchEmailStats();
            } else {
                showToast(data.detail || 'Could not pause campaign', 'error');
            }
        } catch (err) {
            console.error('Error pausing campaign:', err);
            showToast('Network error while pausing campaign', 'error');
        }
    }
}

async function pauseScheduledEmail(scheduledId) {
    try {
        const res = await fetch(`/api/emails/scheduled/${scheduledId}/pause`, { method: 'POST' });
        const data = await res.json();
        if (res.ok && data.success) {
            showToast(`Scheduled email #${scheduledId} paused.`);
            loadScheduledEmails();
        } else {
            showToast(data.detail || 'Could not pause scheduled email', 'error');
        }
    } catch (err) {
        console.error('Error pausing scheduled email:', err);
        showToast('Network error while pausing email', 'error');
    }
}

async function resumeScheduledEmail(scheduledId) {
    try {
        const res = await fetch(`/api/emails/scheduled/${scheduledId}/resume`, { method: 'POST' });
        const data = await res.json();
        if (res.ok && data.success) {
            showToast(`Scheduled email #${scheduledId} resumed.`);
            loadScheduledEmails();
        } else {
            showToast(data.detail || 'Could not resume scheduled email', 'error');
        }
    } catch (err) {
        console.error('Error resuming scheduled email:', err);
        showToast('Network error while resuming email', 'error');
    }
}

async function cancelScheduledEmail(scheduledId) {
    if (!confirm(`Are you sure you want to cancel scheduled email #${scheduledId}?`)) return;

    try {
        const res = await fetch(`/api/emails/scheduled/${scheduledId}/cancel`, { method: 'POST' });
        const data = await res.json();
        if (res.ok && data.success) {
            showToast('Scheduled email cancelled.');
            loadScheduledEmails();
        } else {
            showToast(data.detail || 'Could not cancel scheduled email', 'error');
        }
    } catch (err) {
        console.error('Error cancelling scheduled email:', err);
        showToast('Network error while cancelling email', 'error');
    }
}

async function cancelAllScheduledEmails() {
    if (!confirm('Are you sure you want to STOP and cancel all scheduled emails in the campaign queue? This will permanently cancel future queued emails.')) return;

    try {
        const res = await fetch('/api/emails/scheduled/cancel-all', { method: 'POST' });
        const data = await res.json();
        if (res.ok && data.success) {
            showToast(`🛑 Campaign stopped: ${data.cancelled_count} email(s) cancelled.`, 'success');
            loadScheduledEmails();
            fetchEmailStats();
        } else {
            showToast(data.detail || 'Could not cancel scheduled campaign queue', 'error');
        }
    } catch (err) {
        console.error('Error stopping campaign queue:', err);
        showToast('Network error while stopping campaign queue', 'error');
    }
}

async function processScheduledEmailsNow() {
    showToast('Checking and dispatching due scheduled emails...');
    try {
        const res = await fetch('/api/emails/scheduled/process-now', { method: 'POST' });
        const data = await res.json();
        if (res.ok && data.success) {
            showToast(`Processed ${data.processed_count} due email(s)!`);
            loadScheduledEmails();
            fetchEmailStats();
            fetchEmailLogs();
        } else {
            showToast('Failed to process scheduled emails', 'error');
        }
    } catch (err) {
        console.error('Error triggering scheduled emails:', err);
        showToast('Network error', 'error');
    }
}

async function triggerCleanSlate() {
    const confirmed = confirm(
        "⚠️ RESET DATABASE TO CLEAN SLATE?\n\n" +
        "This will permanently delete all demo leads, test conversations, messages, appointments, and email queues.\n\n" +
        "Your Course Catalog (28 courses) and FAQ Knowledge Base (44 FAQs) will NOT be deleted.\n\n" +
        "Are you sure you want to proceed?"
    );
    if (!confirmed) return;

    showToast('Resetting database to clean slate...', 'info');
    try {
        const res = await fetch('/api/system/clean-slate', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ confirm: true })
        });
        const data = await res.json();
        if (res.ok && data.success) {
            showToast('✅ Database successfully reset to clean slate!', 'success');
            setTimeout(() => {
                window.location.reload();
            }, 1200);
        } else {
            showToast(data.detail || 'Failed to reset database', 'error');
        }
    } catch (err) {
        console.error('Error resetting database:', err);
        showToast('Network error while resetting database', 'error');
    }
}

// =====================================================================
// EMAIL HEADER & FOOTER BRANDING CUSTOMIZATION
// =====================================================================

let _emailBrandingState = null;
let _brandingPreviewDebounceTimer = null;

async function openEmailBrandingModal() {
    const modal = document.getElementById('email-branding-modal');
    if (!modal) return;
    modal.style.display = 'flex';
    await loadEmailBranding();
}

function closeEmailBrandingModal() {
    const modal = document.getElementById('email-branding-modal');
    if (modal) modal.style.display = 'none';
}

async function loadEmailBranding() {
    try {
        const res = await fetch('/api/emails/branding');
        if (!res.ok) throw new Error('Failed to fetch email branding');
        const data = await res.json();
        _emailBrandingState = data;

        // Populate fields
        const headerTitleInput = document.getElementById('branding-header-title');
        const headerSubtitleInput = document.getElementById('branding-header-subtitle');
        const headerBadgeInput = document.getElementById('branding-header-badge');
        const primaryColorPicker = document.getElementById('branding-primary-color-picker');
        const primaryColorText = document.getElementById('branding-primary-color');
        const colorPreviewCode = document.getElementById('branding-color-preview-code');
        const footerContactInput = document.getElementById('branding-footer-contact');
        const footerCopyrightInput = document.getElementById('branding-footer-copyright');
        const footerExtraInput = document.getElementById('branding-footer-extra');
        const customHeaderHtml = document.getElementById('branding-custom-header-html');
        const customFooterHtml = document.getElementById('branding-custom-footer-html');

        if (headerTitleInput) headerTitleInput.value = data.header_title || 'TekTutors';
        if (headerSubtitleInput) headerSubtitleInput.value = data.header_subtitle || '';
        if (headerBadgeInput) headerBadgeInput.value = data.header_badge || '';
        
        const color = data.primary_color || '#eb6711';
        if (primaryColorPicker) primaryColorPicker.value = color;
        if (primaryColorText) primaryColorText.value = color;
        if (colorPreviewCode) {
            colorPreviewCode.innerText = color;
            colorPreviewCode.style.color = color;
        }

        if (footerContactInput) footerContactInput.value = data.footer_contact || '';
        if (footerCopyrightInput) footerCopyrightInput.value = data.footer_copyright || '';
        if (footerExtraInput) footerExtraInput.value = data.footer_extra || '';
        if (customHeaderHtml) customHeaderHtml.value = data.custom_header_html || '';
        if (customFooterHtml) customFooterHtml.value = data.custom_footer_html || '';

        // If custom HTML exists, expand advanced accordion
        if (data.custom_header_html || data.custom_footer_html) {
            const container = document.getElementById('branding-advanced-html-container');
            const chevron = document.getElementById('branding-advanced-chevron');
            if (container) container.style.display = 'flex';
            if (chevron) chevron.className = 'fa-solid fa-chevron-up';
        }

        // Render initial preview
        updateEmailBrandingLivePreview(true);
    } catch (err) {
        console.error('Error loading email branding:', err);
        showToast('Could not load current email branding', 'error');
    }
}

function updateEmailBrandingLivePreview(immediate = false) {
    if (_brandingPreviewDebounceTimer) clearTimeout(_brandingPreviewDebounceTimer);

    const execute = async () => {
        const payload = {
            header_title: document.getElementById('branding-header-title')?.value || 'TekTutors',
            header_subtitle: document.getElementById('branding-header-subtitle')?.value || '',
            header_badge: document.getElementById('branding-header-badge')?.value || '',
            primary_color: document.getElementById('branding-primary-color')?.value || '#eb6711',
            footer_contact: document.getElementById('branding-footer-contact')?.value || '',
            footer_copyright: document.getElementById('branding-footer-copyright')?.value || '',
            footer_extra: document.getElementById('branding-footer-extra')?.value || '',
            custom_header_html: document.getElementById('branding-custom-header-html')?.value || null,
            custom_footer_html: document.getElementById('branding-custom-footer-html')?.value || null
        };

        try {
            const res = await fetch('/api/emails/branding/preview', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            if (res.ok) {
                const data = await res.json();
                const iframe = document.getElementById('branding-preview-iframe');
                if (iframe) {
                    iframe.srcdoc = data.html;
                }
            }
        } catch (err) {
            console.error('Error rendering live branding preview:', err);
        }
    };

    if (immediate) {
        execute();
    } else {
        _brandingPreviewDebounceTimer = setTimeout(execute, 200);
    }
}

async function saveEmailBranding() {
    const saveBtn = document.getElementById('btn-save-email-branding');
    if (saveBtn) {
        saveBtn.disabled = true;
        saveBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Saving...';
    }

    const payload = {
        header_title: document.getElementById('branding-header-title')?.value.trim() || 'TekTutors',
        header_subtitle: document.getElementById('branding-header-subtitle')?.value.trim() || '',
        header_badge: document.getElementById('branding-header-badge')?.value.trim() || '',
        primary_color: document.getElementById('branding-primary-color')?.value.trim() || '#eb6711',
        footer_contact: document.getElementById('branding-footer-contact')?.value.trim() || '',
        footer_copyright: document.getElementById('branding-footer-copyright')?.value.trim() || '',
        footer_extra: document.getElementById('branding-footer-extra')?.value.trim() || '',
        custom_header_html: document.getElementById('branding-custom-header-html')?.value.trim() || null,
        custom_footer_html: document.getElementById('branding-custom-footer-html')?.value.trim() || null
    };

    try {
        const res = await fetch('/api/emails/branding', {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });

        const data = await res.json();
        if (res.ok) {
            _emailBrandingState = data;
            showToast('✅ Email Header & Footer saved successfully!', 'success');
            // If email composer is open, refresh preview
            if (typeof updateEmailLivePreviewDebounced === 'function') {
                updateEmailLivePreviewDebounced();
            }
            setTimeout(closeEmailBrandingModal, 600);
        } else {
            showToast(data.detail || 'Failed to save email branding', 'error');
        }
    } catch (err) {
        console.error('Error saving email branding:', err);
        showToast('Network error while saving email branding', 'error');
    } finally {
        if (saveBtn) {
            saveBtn.disabled = false;
            saveBtn.innerHTML = '<i class="fa-solid fa-floppy-disk"></i> Save Header &amp; Footer';
        }
    }
}

function resetEmailBrandingDefaults() {
    const defaultData = {
        header_title: "TekTutors",
        header_subtitle: "Practical Data Analytics & AI Mentorship Academy",
        header_badge: "Live 1-on-1 Mentorship",
        primary_color: "#eb6711",
        footer_contact: "Have questions or need help? Reply to this email or message Tara on WhatsApp: +234 911 212 0531",
        footer_copyright: "TekTutors Academy. All rights reserved.",
        footer_extra: "",
        custom_header_html: "",
        custom_footer_html: ""
    };

    const headerTitleInput = document.getElementById('branding-header-title');
    const headerSubtitleInput = document.getElementById('branding-header-subtitle');
    const headerBadgeInput = document.getElementById('branding-header-badge');
    const primaryColorPicker = document.getElementById('branding-primary-color-picker');
    const primaryColorText = document.getElementById('branding-primary-color');
    const colorPreviewCode = document.getElementById('branding-color-preview-code');
    const footerContactInput = document.getElementById('branding-footer-contact');
    const footerCopyrightInput = document.getElementById('branding-footer-copyright');
    const footerExtraInput = document.getElementById('branding-footer-extra');
    const customHeaderHtml = document.getElementById('branding-custom-header-html');
    const customFooterHtml = document.getElementById('branding-custom-footer-html');

    if (headerTitleInput) headerTitleInput.value = defaultData.header_title;
    if (headerSubtitleInput) headerSubtitleInput.value = defaultData.header_subtitle;
    if (headerBadgeInput) headerBadgeInput.value = defaultData.header_badge;
    if (primaryColorPicker) primaryColorPicker.value = defaultData.primary_color;
    if (primaryColorText) primaryColorText.value = defaultData.primary_color;
    if (colorPreviewCode) {
        colorPreviewCode.innerText = defaultData.primary_color;
        colorPreviewCode.style.color = defaultData.primary_color;
    }
    if (footerContactInput) footerContactInput.value = defaultData.footer_contact;
    if (footerCopyrightInput) footerCopyrightInput.value = defaultData.footer_copyright;
    if (footerExtraInput) footerExtraInput.value = defaultData.footer_extra;
    if (customHeaderHtml) customHeaderHtml.value = "";
    if (customFooterHtml) customFooterHtml.value = "";

    updateEmailBrandingLivePreview(true);
    showToast('Reset to default TekTutors branding layout.');
}

function onBrandingColorPickerChange(val) {
    const textInput = document.getElementById('branding-primary-color');
    const previewCode = document.getElementById('branding-color-preview-code');
    if (textInput) textInput.value = val;
    if (previewCode) {
        previewCode.innerText = val;
        previewCode.style.color = val;
    }
    updateEmailBrandingLivePreview();
}

function onBrandingColorTextChange(val) {
    if (!val.startsWith('#') && val.length === 6) val = '#' + val;
    const picker = document.getElementById('branding-primary-color-picker');
    const previewCode = document.getElementById('branding-color-preview-code');
    if (previewCode) {
        previewCode.innerText = val;
        previewCode.style.color = val;
    }
    if (picker && /^#[0-9A-Fa-f]{6}$/.test(val)) {
        picker.value = val;
    }
    updateEmailBrandingLivePreview();
}

function setBrandingColorPreset(colorHex) {
    const picker = document.getElementById('branding-primary-color-picker');
    const textInput = document.getElementById('branding-primary-color');
    const previewCode = document.getElementById('branding-color-preview-code');
    if (picker) picker.value = colorHex;
    if (textInput) textInput.value = colorHex;
    if (previewCode) {
        previewCode.innerText = colorHex;
        previewCode.style.color = colorHex;
    }
    updateEmailBrandingLivePreview();
}

function toggleAdvancedHtmlOverrides() {
    const container = document.getElementById('branding-advanced-html-container');
    const chevron = document.getElementById('branding-advanced-chevron');
    if (!container) return;
    const isHidden = container.style.display === 'none';
    container.style.display = isHidden ? 'flex' : 'none';
    if (chevron) {
        chevron.className = isHidden ? 'fa-solid fa-chevron-up' : 'fa-solid fa-chevron-down';
    }
}


function showCampaignDeliveryReport(data) {
    // Remove existing modal if any
    const existing = document.getElementById('campaign-delivery-modal');
    if (existing) existing.remove();

    const failures = (data.delivery_details || []).filter(d => d.status === 'failed');
    let failuresHtml = '';
    if (failures.length > 0) {
        failuresHtml = `
            <div style="margin-top: 1rem; max-height: 200px; overflow-y: auto; background: rgba(0,0,0,0.3); border-radius: 8px; padding: 0.75rem;">
                <div style="font-size: 0.78rem; font-weight: 700; color: #f87171; margin-bottom: 0.5rem;">
                    <i class="fa-solid fa-triangle-exclamation me-1"></i> FAILED RECIPIENTS (${failures.length}):
                </div>
                <div style="display: flex; flex-direction: column; gap: 0.5rem;">
                    ${failures.map(f => `
                        <div style="font-size: 0.76rem; border-left: 3px solid #ef4444; padding-left: 0.5rem; background: rgba(239, 68, 68, 0.08); padding: 0.4rem 0.6rem; border-radius: 4px;">
                            <div style="font-weight: 600; color: #fca5a5;">${f.name} (<code>${f.phone}</code>)</div>
                            <div style="color: #cbd5e1; margin-top: 0.2rem;">Reason: ${f.error || 'Rejected by Meta WhatsApp API'}</div>
                        </div>
                    `).join('')}
                </div>
            </div>
        `;
    }

    const modalHtml = `
        <div id="campaign-delivery-modal" class="modal-overlay active" style="z-index: 11000;">
            <div class="modal-card" style="max-width: 520px; border: 1px solid rgba(255,255,255,0.15); box-shadow: 0 20px 50px rgba(0,0,0,0.6);">
                <div class="modal-header d-flex justify-content-between align-items-center">
                    <h3 class="modal-title" style="font-size: 1.15rem;">
                        <i class="fa-solid fa-bullhorn text-warning me-2"></i> WhatsApp Delivery Report
                    </h3>
                    <button class="btn-icon-sm" onclick="document.getElementById('campaign-delivery-modal').remove()">
                        <i class="fa-solid fa-xmark"></i>
                    </button>
                </div>
                <div class="modal-body p-3">
                    <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 0.75rem; margin-bottom: 1rem;">
                        <div style="background: rgba(16, 185, 129, 0.12); border: 1px solid rgba(16, 185, 129, 0.3); border-radius: 8px; padding: 0.75rem; text-align: center;">
                            <div style="font-size: 0.75rem; color: #6ee7b7; font-weight: 600; text-transform: uppercase;">Delivered</div>
                            <div style="font-size: 1.6rem; font-weight: 800; color: #10b981;">${data.delivered_count || 0}</div>
                        </div>
                        <div style="background: rgba(239, 68, 68, 0.12); border: 1px solid rgba(239, 68, 68, 0.3); border-radius: 8px; padding: 0.75rem; text-align: center;">
                            <div style="font-size: 0.75rem; color: #fca5a5; font-weight: 600; text-transform: uppercase;">Failed on WhatsApp</div>
                            <div style="font-size: 1.6rem; font-weight: 800; color: #ef4444;">${data.failed_count || 0}</div>
                        </div>
                    </div>
                    <p style="font-size: 0.85rem; color: #cbd5e1; margin-bottom: 0.5rem;">${data.message}</p>
                    ${failuresHtml}
                </div>
                <div class="modal-footer p-3 d-flex justify-content-between">
                    <button class="btn btn-secondary btn-sm" onclick="document.getElementById('campaign-delivery-modal').remove()">
                        Dismiss
                    </button>
                    <button class="btn btn-primary btn-sm" onclick="document.getElementById('campaign-delivery-modal').remove(); askCopilot('Explain why my WhatsApp campaign had failed deliveries and how to fix it.');">
                        <i class="fa-solid fa-wand-magic-sparkles me-1"></i> Troubleshoot with AI Copilot
                    </button>
                </div>
            </div>
        </div>
    `;
    document.body.insertAdjacentHTML('beforeend', modalHtml);
}


// =========================================================================
// UNIFIED DELIVERY STATUS & TELEMETRY INSPECTOR (WHATSAPP + EMAIL)
// =========================================================================

let currentDeliveryChannel = 'all';
let currentDeliveryStatus = 'all';
let currentDeliverySearch = '';
let deliverySearchDebounceTimer = null;
let currentInspectedDeliveryRecord = null;

function openDeliveryAuditModal(channel = 'all', status = 'all') {
    currentDeliveryChannel = channel;
    currentDeliveryStatus = status;

    // Update active toolbar pills
    document.querySelectorAll('.delivery-filter-btn[data-channel]').forEach(btn => {
        btn.classList.toggle('active', btn.getAttribute('data-channel') === channel);
    });
    document.querySelectorAll('.delivery-filter-btn[data-status]').forEach(btn => {
        btn.classList.toggle('active', btn.getAttribute('data-status') === status);
    });

    const modal = document.getElementById('delivery-audit-modal');
    if (modal) {
        modal.style.display = 'flex';
    }

    fetchDeliveryLogs();
}

function closeDeliveryAuditModal() {
    const modal = document.getElementById('delivery-audit-modal');
    if (modal) {
        modal.style.display = 'none';
    }
}

function setDeliveryChannelFilter(channel) {
    currentDeliveryChannel = channel;
    document.querySelectorAll('.delivery-filter-btn[data-channel]').forEach(btn => {
        btn.classList.toggle('active', btn.getAttribute('data-channel') === channel);
    });
    fetchDeliveryLogs();
}

function setDeliveryStatusFilter(status) {
    currentDeliveryStatus = status;
    document.querySelectorAll('.delivery-filter-btn[data-status]').forEach(btn => {
        btn.classList.toggle('active', btn.getAttribute('data-status') === status);
    });
    fetchDeliveryLogs();
}

function handleDeliverySearch(query) {
    currentDeliverySearch = query.trim();
    const clearBtn = document.getElementById('delivery-search-clear');
    if (clearBtn) {
        clearBtn.style.display = currentDeliverySearch ? 'inline-block' : 'none';
    }

    clearTimeout(deliverySearchDebounceTimer);
    deliverySearchDebounceTimer = setTimeout(() => {
        fetchDeliveryLogs();
    }, 280);
}

function clearDeliverySearch() {
    const input = document.getElementById('delivery-search-input');
    if (input) input.value = '';
    currentDeliverySearch = '';
    const clearBtn = document.getElementById('delivery-search-clear');
    if (clearBtn) clearBtn.style.display = 'none';
    fetchDeliveryLogs();
}

async function fetchDeliveryLogs() {
    const refreshIcon = document.getElementById('delivery-refresh-icon');
    if (refreshIcon) refreshIcon.classList.add('fa-spin');

    const tbody = document.getElementById('delivery-table-body');
    if (tbody) {
        tbody.innerHTML = `<tr><td colspan="7" class="text-center" style="padding: 2.5rem; color: var(--text-muted);"><i class="fa-solid fa-spinner fa-spin"></i> Fetching latest delivery telemetry...</td></tr>`;
    }

    try {
        const queryParams = new URLSearchParams({
            channel: currentDeliveryChannel,
            status: currentDeliveryStatus,
            limit: '150'
        });
        if (currentDeliverySearch) {
            queryParams.append('search', currentDeliverySearch);
        }

        const res = await fetch(`/api/delivery/logs?${queryParams.toString()}`);
        if (!res.ok) throw new Error('Failed to load delivery logs');
        const data = await res.json();

        // 1. Update KPI counters
        if (data.summary) {
            const elTotal = document.getElementById('delivery-kpi-total');
            const elDelivered = document.getElementById('delivery-kpi-delivered');
            const elSent = document.getElementById('delivery-kpi-sent');
            const elFailed = document.getElementById('delivery-kpi-failed');

            if (elTotal) elTotal.innerText = data.summary.total || 0;
            if (elDelivered) elDelivered.innerText = data.summary.delivered || 0;
            if (elSent) elSent.innerText = data.summary.sent || 0;
            if (elFailed) elFailed.innerText = data.summary.failed || 0;

            const resCount = document.getElementById('delivery-results-count');
            if (resCount) {
                resCount.innerHTML = `Showing <strong>${data.logs.length}</strong> of <strong>${data.summary.total}</strong> total communications (${data.summary.whatsapp_count} WhatsApp, ${data.summary.email_count} Email)`;
            }
        }

        // 2. Render Table Rows
        if (!data.logs || data.logs.length === 0) {
            if (tbody) {
                tbody.innerHTML = `
                    <tr>
                        <td colspan="7" class="text-center" style="padding: 3rem 1.5rem; color: var(--text-muted);">
                            <i class="fa-solid fa-inbox" style="font-size: 2rem; margin-bottom: 0.5rem; display: block; opacity: 0.4;"></i>
                            <strong>No matching delivery records found.</strong>
                            <p style="font-size: 0.75rem; margin-top: 0.35rem;">Try changing your filters or click below to seed realistic test events.</p>
                            <button class="btn btn-secondary btn-sm" onclick="seedSampleDeliveryData()" style="margin-top: 0.5rem;">
                                <i class="fa-solid fa-flask"></i> Seed Sample Events
                            </button>
                        </td>
                    </tr>
                `;
            }
            return;
        }

        if (tbody) {
            tbody.innerHTML = data.logs.map(log => {
                // Channel badge
                const chanBadge = log.channel === 'whatsapp'
                    ? `<span class="badge-chan-wa"><i class="fa-brands fa-whatsapp"></i> WA</span>`
                    : `<span class="badge-chan-email"><i class="fa-solid fa-envelope"></i> Email</span>`;

                // Status pill
                let statusPill = '';
                if (log.status === 'delivered') {
                    statusPill = `<span class="pill-delivered"><i class="fa-solid fa-check-double"></i> DELIVERED</span>`;
                } else if (log.status === 'sent') {
                    statusPill = `<span class="pill-sent"><i class="fa-solid fa-paper-plane"></i> SENT</span>`;
                } else {
                    statusPill = `<span class="pill-failed"><i class="fa-solid fa-triangle-exclamation"></i> FAILED</span>`;
                }

                // Diagnostic cell
                let diagHtml = '';
                if (log.status === 'delivered') {
                    diagHtml = `<span class="diag-ok"><i class="fa-solid fa-circle-check"></i> Device Confirmed</span>`;
                } else if (log.status === 'sent') {
                    diagHtml = `<span style="color:#38bdf8; font-size:0.72rem;"><i class="fa-solid fa-clock"></i> In Queue / In-Transit</span>`;
                } else {
                    const cleanErr = log.error_message || 'Undeliverable by API';
                    diagHtml = `<span class="diag-error" title="${escapeHtml(cleanErr)}"><i class="fa-solid fa-triangle-exclamation"></i> ${escapeHtml(cleanErr.slice(0, 32))}...</span>`;
                }

                return `
                    <tr>
                        <td>${chanBadge}</td>
                        <td>
                            <strong style="color: #ffffff; display: block; font-size: 0.8rem;">${escapeHtml(log.recipient_name || 'Prospect')}</strong>
                            <span style="color: var(--text-muted); font-size: 0.7rem; font-family: monospace;">${escapeHtml(log.recipient)}</span>
                        </td>
                        <td>
                            <div style="font-weight: 600; color: #f1f5f9; margin-bottom: 0.15rem; max-width: 320px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">
                                ${escapeHtml(log.title || 'Message')}
                            </div>
                            <div style="color: var(--text-muted); font-size: 0.72rem; max-width: 340px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">
                                ${escapeHtml(log.snippet || '')}
                            </div>
                        </td>
                        <td>${statusPill}</td>
                        <td>
                            <div style="color: #cbd5e1; font-size: 0.72rem;">${log.sent_at || ''}</div>
                            <div style="color: var(--text-muted); font-size: 0.68rem;">${log.time_ago || ''}</div>
                        </td>
                        <td>${diagHtml}</td>
                        <td style="text-align: center;">
                            <button class="btn btn-sm btn-secondary" onclick="inspectDeliveryRecord('${log.channel}', ${log.raw_id})" style="font-size: 0.72rem; padding: 0.25rem 0.6rem; border-color: rgba(56,189,248,0.3); color: #38bdf8;" title="View Message & Delivery Details">
                                <i class="fa-solid fa-eye"></i> Details
                            </button>
                        </td>
                    </tr>
                `;
            }).join('');
        }

    } catch (err) {
        console.error('Error fetching delivery logs:', err);
        if (tbody) {
            tbody.innerHTML = `<tr><td colspan="7" class="text-center" style="padding: 2rem; color: #f87171;"><i class="fa-solid fa-triangle-exclamation"></i> Failed to load delivery logs. Please verify connection.</td></tr>`;
        }
    } finally {
        if (refreshIcon) {
            setTimeout(() => refreshIcon.classList.remove('fa-spin'), 300);
        }
    }
}

async function inspectDeliveryRecord(channel, rawId) {
    try {
        const res = await fetch(`/api/delivery/logs/${channel}/${rawId}`);
        if (!res.ok) throw new Error('Could not load record details');
        const item = await res.json();
        currentInspectedDeliveryRecord = item;

        const modal = document.getElementById('delivery-item-detail-modal');
        if (!modal) return;

        // Title
        const titleEl = document.getElementById('delivery-item-detail-title');
        if (titleEl) {
            titleEl.innerHTML = item.channel === 'whatsapp'
                ? `<i class="fa-brands fa-whatsapp" style="color: #25D366;"></i> WhatsApp Delivery Inspection`
                : `<i class="fa-solid fa-envelope" style="color: #38bdf8;"></i> Email Dispatch Inspection`;
        }

        // Meta strip
        const metaStrip = document.getElementById('delivery-item-meta-strip');
        if (metaStrip) {
            let statusBadge = item.status === 'delivered'
                ? `<span class="pill-delivered"><i class="fa-solid fa-check-double"></i> DELIVERED</span>`
                : (item.status === 'sent' ? `<span class="pill-sent"><i class="fa-solid fa-paper-plane"></i> SENT</span>` : `<span class="pill-failed"><i class="fa-solid fa-triangle-exclamation"></i> FAILED</span>`);

            metaStrip.innerHTML = `
                <div>
                    <div class="meta-field-label">Recipient</div>
                    <div class="meta-field-val">${escapeHtml(item.recipient_name)} (${escapeHtml(item.recipient)})</div>
                </div>
                <div>
                    <div class="meta-field-label">Message Category</div>
                    <div class="meta-field-val">${escapeHtml(item.type)}</div>
                </div>
                <div>
                    <div class="meta-field-label">Delivery Status</div>
                    <div>${statusBadge}</div>
                </div>
                <div>
                    <div class="meta-field-label">Timestamp</div>
                    <div class="meta-field-val">${item.sent_at} (${item.time_ago})</div>
                </div>
            `;
        }

        // Failure Diagnostic Card
        const failCard = document.getElementById('delivery-item-failure-card');
        const failMsg = document.getElementById('delivery-item-error-msg');
        const failAdvice = document.getElementById('delivery-item-error-advice');

        if (item.status === 'failed' && item.error_message) {
            if (failCard) failCard.style.display = 'block';
            if (failMsg) failMsg.innerText = item.error_message;
            if (failAdvice) {
                failAdvice.innerHTML = `<strong>Recommended Fix:</strong> ${escapeHtml(item.error_advice || 'Check WhatsApp Meta Cloud API or SMTP configuration.')}`;
            }
        } else {
            if (failCard) failCard.style.display = 'none';
        }

        // Preview rendering
        const waBox = document.getElementById('delivery-wa-preview-box');
        const emailBox = document.getElementById('delivery-email-preview-box');
        const previewLabel = document.getElementById('delivery-preview-label');

        if (item.channel === 'whatsapp') {
            if (waBox) waBox.style.display = 'block';
            if (emailBox) emailBox.style.display = 'none';
            if (previewLabel) previewLabel.innerText = `WhatsApp Message Bubble Preview (${item.title || 'Broadcast'})`;

            const waText = document.getElementById('delivery-wa-bubble-text');
            const waTime = document.getElementById('delivery-wa-bubble-time');
            const waTicks = document.getElementById('delivery-wa-bubble-ticks');

            if (waText) waText.innerText = item.body || '';
            if (waTime) waTime.innerText = item.sent_at ? item.sent_at.split(' ')[1] || 'Now' : 'Now';
            if (waTicks) {
                if (item.status === 'delivered') {
                    waTicks.innerHTML = `<i class="fa-solid fa-check-double ticks-delivered" title="Delivered to WhatsApp user"></i>`;
                } else if (item.status === 'sent') {
                    waTicks.innerHTML = `<i class="fa-solid fa-check ticks-sent" title="Sent by server"></i>`;
                } else {
                    waTicks.innerHTML = `<i class="fa-solid fa-triangle-exclamation ticks-failed" title="Failed delivery"></i>`;
                }
            }
        } else {
            if (waBox) waBox.style.display = 'none';
            if (emailBox) emailBox.style.display = 'block';
            if (previewLabel) previewLabel.innerText = `Rendered Email HTML Preview: ${item.title || 'Subject'}`;

            const iframe = document.getElementById('delivery-email-iframe');
            if (iframe) {
                const doc = iframe.contentWindow.document;
                doc.open();
                doc.write(item.body || '<p style="padding:20px; font-family:sans-serif;">No content available.</p>');
                doc.close();
            }
        }

        // Quick Action Button
        const quickActionEl = document.getElementById('delivery-item-quick-action');
        if (quickActionEl) {
            if (item.channel === 'whatsapp') {
                const cleanPhone = item.recipient.replace(/[^0-9]/g, '');
                quickActionEl.innerHTML = `
                    <a href="https://wa.me/${cleanPhone}" target="_blank" class="btn btn-sm btn-primary" style="background:#25D366; border-color:#25D366;">
                        <i class="fa-brands fa-whatsapp"></i> Chat with ${escapeHtml(item.recipient_name)} on WhatsApp
                    </a>
                `;
            } else {
                quickActionEl.innerHTML = `
                    <button class="btn btn-sm btn-primary" onclick="closeDeliveryItemDetail(); closeDeliveryAuditModal(); switchToTab('emails'); openEmailComposer('single', '${item.recipient}', '${escapeHtml(item.recipient_name)}');">
                        <i class="fa-solid fa-paper-plane"></i> Follow Up via Email
                    </button>
                `;
            }
        }

        modal.style.display = 'flex';

    } catch (err) {
        console.error('Error inspecting delivery record:', err);
        showToast('Could not inspect delivery record', 'error');
    }
}

function closeDeliveryItemDetail() {
    const modal = document.getElementById('delivery-item-detail-modal');
    if (modal) {
        modal.style.display = 'none';
    }
}

function copyDeliveryContent() {
    if (!currentInspectedDeliveryRecord || !currentInspectedDeliveryRecord.body) {
        showToast('No content to copy', 'warning');
        return;
    }
    const text = currentInspectedDeliveryRecord.channel === 'email'
        ? (document.getElementById('delivery-email-iframe')?.contentWindow?.document?.body?.innerText || currentInspectedDeliveryRecord.body)
        : currentInspectedDeliveryRecord.body;

    navigator.clipboard.writeText(text).then(() => {
        showToast('Dispatched message content copied to clipboard!', 'success');
    }).catch(() => {
        showToast('Could not copy to clipboard', 'error');
    });
}

async function seedSampleDeliveryData() {
    try {
        const res = await fetch('/api/delivery/seed-demo', { method: 'POST' });
        if (!res.ok) throw new Error('Failed to seed events');
        showToast('Loaded sample sent, delivered, and failed events for WhatsApp & Email!', 'success');
        fetchDeliveryLogs();
    } catch (err) {
        console.error('Error seeding delivery data:', err);
        showToast('Failed to seed delivery data', 'error');
    }
}


// =========================================================================
// INTELLIGENT 3-TOUCH WHATSAPP AI SEQUENCE (FOR CHAT PROSPECTS)
// =========================================================================

let currentSequenceLeadId = null;
window.waSeqDraftBodies = { 1: '', 2: '', 3: '' };

function formatWhatsAppBubbleHtml(rawText) {
    if (!rawText) return '';
    let html = escapeHtml(rawText);
    // Render WhatsApp *bold* as crisp bold tags
    html = html.replace(/\*([^*\n]+)\*/g, '<strong style="color: #ffffff; font-weight: 700;">$1</strong>');
    // Render WhatsApp _italic_ as muted italic disclosures
    html = html.replace(/_([^_\n]+)_/g, '<em style="color: #94a3b8; font-size: 0.72rem;">$1</em>');
    // Style bullet lines cleanly
    html = html.replace(/^•\s+(.*)$/gm, '<div style="padding-left: 0.35rem; margin: 0.18rem 0;">• $1</div>');
    // Preserve line breaks
    html = html.replace(/\n/g, '<br>');
    return `
        <div style="display: flex; justify-content: space-between; align-items: center; font-size: 0.67rem; color: #25D366; font-weight: 700; margin-bottom: 0.4rem; padding-bottom: 0.3rem; border-bottom: 1px solid rgba(255,255,255,0.06);">
            <span><i class="fa-brands fa-whatsapp"></i> Tara &bull; TekTutors AI Advisor</span>
            <span style="color: #64748b; font-weight: 500;">WhatsApp Cloud API</span>
        </div>
        <div>${html}</div>
    `;
}

async function openWhatsAppSequenceModal(specificLeadId = null) {
    currentSequenceLeadId = specificLeadId;
    const modal = document.getElementById('whatsapp-sequence-modal');
    if (modal) {
        modal.style.display = 'flex';
    }
    const resultBanner = document.getElementById('wa-seq-result-banner');
    if (resultBanner) {
        resultBanner.style.display = 'none';
        resultBanner.innerHTML = '';
    }

    // Populate the lead selector
    await populateSequenceLeadSelect(specificLeadId);

    // Load preview of the 3 crafted messages
    await loadSequencePreview(currentSequenceLeadId);
}

function closeWhatsAppSequenceModal() {
    const modal = document.getElementById('whatsapp-sequence-modal');
    if (modal) {
        modal.style.display = 'none';
    }
}

async function populateSequenceLeadSelect(selectedId = null) {
    const selectEl = document.getElementById('wa-seq-lead-select');
    if (!selectEl) return;

    try {
        const res = await fetch('/api/leads');
        if (!res.ok) return;
        const data = await res.json();
        const leads = Array.isArray(data) ? data : (data.leads || []);

        let options = '<option value="">-- All Leads in Selected Audience --</option>';
        leads.forEach(l => {
            const isSel = selectedId && (String(l.id) === String(selectedId)) ? 'selected' : '';
            const labelName = (l.name && l.name !== 'Unknown') ? l.name : 'Prospect';
            const labelCourse = l.course_interest || 'General Track';
            options += `<option value="${l.id}" ${isSel}>${escapeHtml(labelName)} (${escapeHtml(labelCourse)} - ${escapeHtml(l.phone)})</option>`;
        });
        selectEl.innerHTML = options;
    } catch (err) {
        console.error('Error populating sequence leads:', err);
    }
}

function renderSingleWaSeqCard(stepNum, stepObj, accentColor, btnBg, btnBorder) {
    const textEl = document.getElementById(`wa-seq-msg-${stepNum}-text`);
    const editorEl = document.getElementById(`wa-seq-msg-${stepNum}-editor`);
    const titleEl = document.getElementById(`wa-seq-msg-${stepNum}-title`);
    const charsEl = document.getElementById(`wa-seq-msg-${stepNum}-chars`);
    const btnsEl = document.getElementById(`wa-seq-msg-${stepNum}-buttons`);

    if (!stepObj) return;
    const rawBody = stepObj.body || '';
    window.waSeqDraftBodies[stepNum] = rawBody;

    if (titleEl && stepObj.title) titleEl.innerText = stepObj.title;
    if (textEl) textEl.innerHTML = formatWhatsAppBubbleHtml(rawBody);
    if (editorEl) editorEl.value = rawBody;
    if (charsEl) charsEl.innerText = `${rawBody.length} / 1024 chars`;

    if (btnsEl) {
        btnsEl.innerHTML = (stepObj.buttons || []).map(b => `
            <div style="background: ${btnBg}; border: 1px solid ${btnBorder}; color: ${accentColor}; font-size: 0.73rem; padding: 0.35rem 0.5rem; border-radius: 6px; text-align: center; font-weight: 600;">
                <i class="fa-solid fa-reply" style="font-size: 0.65rem; opacity: 0.8;"></i> ${escapeHtml(b.title)}
            </div>
        `).join('');
    }
}

function toggleWaSeqEdit(stepNum) {
    const textEl = document.getElementById(`wa-seq-msg-${stepNum}-text`);
    const editorEl = document.getElementById(`wa-seq-msg-${stepNum}-editor`);
    const btnEl = document.getElementById(`wa-seq-edit-btn-${stepNum}`);
    if (!textEl || !editorEl) return;

    const isEditing = editorEl.style.display !== 'none';
    if (isEditing) {
        editorEl.style.display = 'none';
        textEl.style.display = 'block';
        textEl.innerHTML = formatWhatsAppBubbleHtml(window.waSeqDraftBodies[stepNum]);
        if (btnEl) btnEl.innerHTML = '<i class="fa-solid fa-pen"></i> Edit Draft';
    } else {
        editorEl.value = window.waSeqDraftBodies[stepNum] || '';
        textEl.style.display = 'none';
        editorEl.style.display = 'block';
        editorEl.focus();
        if (btnEl) btnEl.innerHTML = '<i class="fa-solid fa-eye"></i> Preview';
    }
}

function onWaSeqDraftEdited(stepNum, newValue) {
    window.waSeqDraftBodies[stepNum] = newValue;
    const charsEl = document.getElementById(`wa-seq-msg-${stepNum}-chars`);
    if (charsEl) {
        charsEl.innerText = `${newValue.length} / 1024 chars`;
        charsEl.style.color = newValue.length > 1024 ? '#f87171' : '#94a3b8';
    }
}

function copyWaSeqDraft(stepNum) {
    const body = window.waSeqDraftBodies[stepNum] || '';
    if (!body) return;
    navigator.clipboard.writeText(body).then(() => {
        showToast(`Step ${stepNum} WhatsApp draft copied to clipboard!`, 'success');
    }).catch(() => {
        showToast('Could not copy message draft', 'error');
    });
}

async function loadSequencePreview(leadId = null) {
    const url = leadId ? `/api/whatsapp/sequence/preview?lead_id=${leadId}` : `/api/whatsapp/sequence/preview`;

    try {
        const res = await fetch(url);
        if (!res.ok) throw new Error('Failed to load sequence preview');
        const data = await res.json();

        const s1 = data.steps.find(s => s.step === 1) || data.steps[0];
        const s2 = data.steps.find(s => s.step === 2) || data.steps[1];
        const s3 = data.steps.find(s => s.step === 3) || data.steps[2];

        renderSingleWaSeqCard(1, s1, '#38bdf8', 'rgba(56,189,248,0.14)', 'rgba(56,189,248,0.35)');
        renderSingleWaSeqCard(2, s2, '#c084fc', 'rgba(168,85,247,0.14)', 'rgba(168,85,247,0.35)');
        renderSingleWaSeqCard(3, s3, '#25D366', 'rgba(37,211,102,0.14)', 'rgba(37,211,102,0.35)');

        const topicBadge = document.getElementById('wa-seq-topic-badge');
        if (topicBadge && data.discussion_topic) {
            topicBadge.innerHTML = `<i class="fa-solid fa-comments"></i> Topic: ${escapeHtml(data.discussion_topic)}`;
        }

        const statusText = document.getElementById('wa-seq-status-text');
        if (statusText) {
            const targetLabel = leadId
                ? `<strong>${escapeHtml(data.lead_name)}</strong> (${escapeHtml(data.lead_phone || 'Selected Lead')})`
                : `<strong>${escapeHtml(data.lead_name)}</strong> (Sample Preview)`;
            statusText.innerHTML = `Tailored for ${targetLabel} &bull; Program: <strong>${escapeHtml(data.course_name)}</strong> (${escapeHtml(data.skill_level)}) &bull; <span style="color:#25D366;"><i class="fa-solid fa-clock"></i> 2h / 10h / 20h Cadence</span> &bull; <span style="color:#25D366;"><i class="fa-solid fa-circle-check"></i> Meta Cloud API Verified</span>`;
        }

    } catch (err) {
        console.error('Error loading sequence preview:', err);
    }
}

function previewSequenceForLead(leadId) {
    currentSequenceLeadId = leadId || null;
    loadSequencePreview(currentSequenceLeadId);
}

function updateSequencePreviewForSelection() {
    loadSequencePreview(currentSequenceLeadId);
}

async function executeWhatsAppSequenceDispatch(dispatchAllNow = true) {
    const submitBtn = document.getElementById('btn-submit-wa-seq');
    const scheduleBtn = document.getElementById('btn-schedule-wa-seq');
    const resultBanner = document.getElementById('wa-seq-result-banner');
    const audienceSelect = document.getElementById('wa-seq-audience-select');
    const audience = audienceSelect ? audienceSelect.value : 'all_chat_users';

    const activeBtn = dispatchAllNow ? submitBtn : scheduleBtn;
    if (submitBtn) submitBtn.disabled = true;
    if (scheduleBtn) scheduleBtn.disabled = true;
    if (activeBtn) {
        activeBtn.innerHTML = dispatchAllNow
            ? '<i class="fa-solid fa-spinner fa-spin"></i> Dispatching via Meta WhatsApp API...'
            : '<i class="fa-solid fa-spinner fa-spin"></i> Scheduling 3-Step Sequence...';
    }
    if (resultBanner) {
        resultBanner.style.display = 'none';
        resultBanner.innerHTML = '';
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 18000);

    try {
        const customBodiesPayload = {
            1: window.waSeqDraftBodies[1] || null,
            2: window.waSeqDraftBodies[2] || null,
            3: window.waSeqDraftBodies[3] || null
        };

        let endpoint = '/api/whatsapp/sequence/send-all';
        let bodyPayload = {
            target_audience: audience,
            dispatch_all_now: dispatchAllNow,
            custom_bodies: customBodiesPayload
        };

        if (currentSequenceLeadId) {
            endpoint = `/api/whatsapp/sequence/lead/${currentSequenceLeadId}/send?dispatch_all_now=${dispatchAllNow}`;
            bodyPayload = {
                dispatch_all_now: dispatchAllNow,
                custom_bodies: customBodiesPayload
            };
        }

        const res = await fetch(endpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(bodyPayload),
            signal: controller.signal
        });

        clearTimeout(timeoutId);

        if (!res.ok) {
            const errJson = await res.json().catch(() => ({}));
            throw new Error(errJson.detail || `Server returned HTTP ${res.status}`);
        }
        const data = await res.json();

        const deliveredCount = data.delivered_count || 0;
        const failedCount = data.failed_count || 0;
        const leadsCount = data.total_leads_targeted || 1;
        const firstError = data.first_error || null;

        if (!dispatchAllNow) {
            showToast(`Scheduled 3-step WhatsApp sequence (T+2h, T+10h, T+20h) for ${leadsCount} prospect(s)!`, 'success');
            if (resultBanner) {
                resultBanner.style.display = 'block';
                resultBanner.innerHTML = `
                    <div style="background: rgba(56, 189, 248, 0.14); border: 1px solid rgba(56, 189, 248, 0.4); border-radius: 10px; padding: 0.75rem 1rem; display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 0.5rem;">
                        <div style="font-size: 0.8rem; color: #e2e8f0;">
                            <strong style="color: #38bdf8;"><i class="fa-solid fa-calendar-check"></i> 3-Touch Sequence Queued!</strong>
                            Scheduled Step 1 (+2h), Step 2 (+10h), and Step 3 (+20h) for <strong>${leadsCount} prospect(s)</strong>.
                        </div>
                        <button type="button" class="btn btn-secondary btn-sm" style="font-size: 0.72rem;" onclick="closeWhatsAppSequenceModal()">Done</button>
                    </div>
                `;
            }
        } else if (failedCount > 0 && deliveredCount === 0) {
            showToast(`Meta API reported delivery errors (${failedCount} failed). Check banner details.`, 'warning');
            if (resultBanner) {
                resultBanner.style.display = 'block';
                resultBanner.innerHTML = `
                    <div style="background: rgba(245, 158, 11, 0.14); border: 1px solid rgba(245, 158, 11, 0.45); border-radius: 10px; padding: 0.75rem 1rem; display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 0.65rem;">
                        <div style="font-size: 0.78rem; color: #fef3c7; flex: 1;">
                            <strong style="color: #fbbf24; display: block; margin-bottom: 0.2rem;">
                                <i class="fa-solid fa-triangle-exclamation"></i> Meta Cloud API Dispatch Diagnostic (${failedCount} message(s) logged as failed for ${leadsCount} lead(s)):
                            </strong>
                            <span>${escapeHtml(firstError || 'Meta Cloud API rejected dispatch. Verify WHATSAPP_TOKEN in .env.')}</span>
                        </div>
                        <button type="button" class="btn btn-secondary btn-sm" style="font-size: 0.72rem; border-color: rgba(251,191,36,0.4); color: #fbbf24;" onclick="closeWhatsAppSequenceModal(); openDeliveryAuditModal('whatsapp');">
                            <i class="fa-solid fa-satellite-dish"></i> Inspect Delivery Logs
                        </button>
                    </div>
                `;
            }
        } else {
            showToast(`Dispatched 3 tailored WhatsApp messages! (${deliveredCount} delivered across ${leadsCount} lead(s))`, 'success');
            if (resultBanner) {
                resultBanner.style.display = 'block';
                resultBanner.innerHTML = `
                    <div style="background: rgba(37, 211, 102, 0.14); border: 1px solid rgba(37, 211, 102, 0.4); border-radius: 10px; padding: 0.75rem 1rem; display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 0.5rem;">
                        <div style="font-size: 0.8rem; color: #e2e8f0;">
                            <strong style="color: #25D366;"><i class="fa-solid fa-circle-check"></i> Successfully Dispatched via Meta WhatsApp API!</strong>
                            ${deliveredCount} message(s) delivered across ${leadsCount} prospect(s).
                        </div>
                        <button type="button" class="btn btn-secondary btn-sm" style="font-size: 0.72rem; border-color: rgba(37,211,102,0.4); color: #25D366;" onclick="closeWhatsAppSequenceModal(); openDeliveryAuditModal('whatsapp');">
                            <i class="fa-solid fa-satellite-dish"></i> View Delivery Telemetry
                        </button>
                    </div>
                `;
            }
        }

    } catch (err) {
        clearTimeout(timeoutId);
        console.error('Error executing sequence dispatch:', err);
        const errMsg = err.name === 'AbortError'
            ? 'Request timed out after 18s. Please check that your local/cloud server is running.'
            : (err.message || 'Failed to dispatch WhatsApp sequence.');
        showToast(errMsg, 'error');
        if (resultBanner) {
            resultBanner.style.display = 'block';
            resultBanner.innerHTML = `
                <div style="background: rgba(239, 68, 68, 0.14); border: 1px solid rgba(239, 68, 68, 0.4); border-radius: 10px; padding: 0.75rem 1rem; font-size: 0.78rem; color: #fecaca;">
                    <strong style="color: #f87171;"><i class="fa-solid fa-circle-xmark"></i> Dispatch Error:</strong> ${escapeHtml(errMsg)}
                </div>
            `;
        }
    } finally {
        if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.innerHTML = '<i class="fa-solid fa-paper-plane"></i> Dispatch Now via Meta WhatsApp API';
        }
        if (scheduleBtn) {
            scheduleBtn.disabled = false;
            scheduleBtn.innerHTML = '<i class="fa-solid fa-calendar-check"></i> Schedule at 2h / 10h / 20h Intervals';
        }
    }
}

function launch3StepWhatsAppSequence() {
    openWhatsAppSequenceModal();
}

async function trigger3StepWhatsAppForCurrentLead() {
    const currentPhoneEl = document.getElementById('current-chat-phone');
    if (!currentPhoneEl || !currentPhoneEl.innerText || currentPhoneEl.innerText.includes('Choose a chat')) {
        showToast('Please select a conversation from the left first.', 'warning');
        return;
    }

    const activeDigits = currentPhoneEl.innerText.replace(/\D/g, '');
    let matchedLeadId = null;
    try {
        const res = await fetch('/api/leads');
        if (res.ok) {
            const data = await res.json();
            const leads = Array.isArray(data) ? data : (data.leads || []);
            const found = leads.find(l => (l.phone || '').replace(/\D/g, '') === activeDigits);
            if (found) matchedLeadId = found.id;
        }
    } catch (e) { /* ignore */ }

    openWhatsAppSequenceModal(matchedLeadId);
}

// =========================================================================
// Intelligent CSV Email Campaign & Multi-Day Nurture Engine
// =========================================================================

window.currentEmailCsvStrategy = 'broadcast';
window.parsedEmailCsvData = null;
let csvPasteDebounceTimeout = null;

// State for Guided 3-Step Email Campaign Studio
window.selectedDripDuration = 30;
window.currentEmailCsvStrategy = 'broadcast';
window.parsedEmailCsvData = null;
window.campaignWizardStep = 1;
window.campaignAudienceSource = 'saved';
window.selectedSavedListIds = [];
window.wizardLoadedRecipients = [];
window.wizardSelectedEmails = new Set();
window.wizardAudienceLabel = '';
window.selectedWizardCrmSegment = null;
window.csvBroadcastPreviewTimer = null;

async function openEmailCsvCampaignModal(options = {}) {
    const modal = document.getElementById('email-csv-campaign-modal');
    if (!modal) return;

    modal.style.display = 'flex';
    resetEmailCsvModal(false);

    // Default duration to 30 days (1 month)
    setDripDuration(30);

    // Populate templates, senders, saved lists, and live CRM counts
    setupEmailCsvDropzoneEvents();
    const [savedLists] = await Promise.all([
        loadSavedEmailContactLists(),
        loadWizardAudienceCounts(),
        populateEmailCsvTemplates(),
        (window.emailSenders && window.emailSenders.length ? Promise.resolve() : loadEmailSenders())
    ]);

    if (options && options.preselectListId) {
        setCampaignAudienceSourceTab('saved');
        await toggleSavedListSelectionInWizard(options.preselectListId, true);
    } else if (options && options.sourceTab) {
        setCampaignAudienceSourceTab(options.sourceTab);
    } else {
        // Smart default: show Saved CSV Lists if user already has uploaded CSVs, else Upload tab
        setCampaignAudienceSourceTab((savedLists && savedLists.length > 0) ? 'saved' : 'upload');
    }

    goToCampaignWizardStep(1);
    updateCsvBroadcastPreview();
}

function closeEmailCsvCampaignModal() {
    const modal = document.getElementById('email-csv-campaign-modal');
    if (modal) modal.style.display = 'none';
}

async function loadWizardAudienceCounts() {
    try {
        const res = await fetch('/api/emails/audience-counts');
        if (!res.ok) return;
        const data = await res.json();
        const crm = data.crm || {};
        ['all', 'hot', 'qualified', 'new'].forEach(seg => {
            const el = document.getElementById(`crm-seg-count-${seg}`);
            if (el) el.innerText = `${crm[seg] || 0} leads`;
        });
    } catch (err) {
        console.error('Error loading audience counts:', err);
    }
}

function setCampaignAudienceSourceTab(tab) {
    window.campaignAudienceSource = tab;
    ['saved', 'upload', 'crm'].forEach(t => {
        const tabBtn = document.getElementById(`wiz-src-tab-${t}`);
        const panel = document.getElementById(`wiz-source-panel-${t}`);
        if (tabBtn) tabBtn.classList.toggle('active', t === tab);
        if (panel) panel.style.display = t === tab ? 'block' : 'none';
    });
    if (tab === 'saved') {
        renderWizardSavedLists();
    }
}

function renderWizardSavedLists() {
    const container = document.getElementById('wiz-saved-lists-container');
    if (!container) return;

    const allLists = window.savedEmailContactLists || [];
    const searchVal = (document.getElementById('wiz-saved-list-search')?.value || '').trim().toLowerCase();
    const filtered = searchVal
        ? allLists.filter(l =>
            (l.name || '').toLowerCase().includes(searchVal) ||
            (l.filename || '').toLowerCase().includes(searchVal) ||
            (l.sample_emails || []).some(e => e.toLowerCase().includes(searchVal))
        )
        : allLists;

    if (!allLists.length) {
        container.innerHTML = `
            <div style="grid-column: 1 / -1; text-align: center; padding: 1.5rem 1rem; border: 1px dashed rgba(255,255,255,0.14); border-radius: 10px;">
                <div style="font-size: 1.5rem; color: #38bdf8; margin-bottom: 0.35rem;"><i class="fa-solid fa-folder-open"></i></div>
                <div style="font-weight: 700; color: #fff; font-size: 0.85rem;">No previously uploaded CSV lists yet</div>
                <p style="font-size: 0.74rem; color: var(--text-muted); margin: 0.25rem 0 0.7rem 0;">Upload a CSV or Excel file once — it will automatically appear here for future campaigns.</p>
                <button type="button" class="btn btn-sm btn-primary" style="background: linear-gradient(135deg, #10b981, #059669); border: none;" onclick="setCampaignAudienceSourceTab('upload')">
                    <i class="fa-solid fa-cloud-arrow-up"></i> Upload a CSV File Now
                </button>
            </div>
        `;
        return;
    }

    if (!filtered.length) {
        container.innerHTML = '<div class="empty-state" style="grid-column: 1 / -1; padding: 1rem;">No saved CSV lists match your search.</div>';
        return;
    }

    const selectedIds = window.selectedSavedListIds || [];
    container.innerHTML = filtered.map(item => {
        const isSelected = selectedIds.includes(item.id);
        const samples = (item.sample_emails || []).slice(0, 2).map(e => escapeHtml(e)).join(', ');
        return `
            <div class="saved-csv-card selectable ${isSelected ? 'selected' : ''}" onclick="toggleSavedListSelectionInWizard(${item.id})">
                <div style="display: flex; justify-content: space-between; align-items: flex-start; gap: 0.5rem;">
                    <div style="display: flex; align-items: center; gap: 0.5rem; min-width: 0;">
                        <input type="checkbox" ${isSelected ? 'checked' : ''} onclick="event.stopPropagation(); toggleSavedListSelectionInWizard(${item.id});" style="width: 16px; height: 16px; accent-color: #10b981; cursor: pointer; flex-shrink: 0;">
                        <div style="min-width: 0;">
                            <div style="font-weight: 700; color: #fff; font-size: 0.84rem; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${escapeHtml(item.name || 'Saved List')}</div>
                            <div style="font-size: 0.69rem; color: var(--text-muted);">${escapeHtml(item.filename || 'Uploaded CSV')} • ${escapeHtml(item.created_at || '')}</div>
                        </div>
                    </div>
                    <span class="badge" style="background: ${isSelected ? 'rgba(16,185,129,0.28)' : 'rgba(56,189,248,0.16)'}; color: ${isSelected ? '#4ade80' : '#7dd3fc'}; font-weight: 700; white-space: nowrap;">
                        ${item.valid_count || 0} contacts
                    </span>
                </div>
                ${samples ? `<div style="font-size: 0.7rem; color: #94a3b8; font-family: monospace; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; padding-left: 1.5rem;">${samples}${item.valid_count > 2 ? ` +${item.valid_count - 2} more` : ''}</div>` : ''}
            </div>
        `;
    }).join('');
}

async function toggleSavedListSelectionInWizard(listId, forceExclusive = false) {
    const current = window.selectedSavedListIds || [];
    if (forceExclusive) {
        window.selectedSavedListIds = [listId];
    } else if (current.includes(listId)) {
        window.selectedSavedListIds = current.filter(id => id !== listId);
    } else {
        window.selectedSavedListIds = [...current, listId];
    }

    window.selectedWizardCrmSegment = null;
    document.querySelectorAll('.crm-segment-card').forEach(el => el.classList.remove('active'));
    renderWizardSavedLists();

    if (!window.selectedSavedListIds.length) {
        setWizardLoadedRecipients([], { label: '', totalRows: 0, invalidCount: 0 });
        return;
    }

    const previewContainer = document.getElementById('email-csv-preview-container');
    const tableBody = document.getElementById('csv-preview-table-body');
    if (previewContainer) previewContainer.style.display = 'block';
    if (tableBody) tableBody.innerHTML = '<tr><td colspan="6" class="text-center text-muted"><i class="fa-solid fa-spinner fa-spin"></i> Loading saved CSV contacts...</td></tr>';

    try {
        const fetched = await Promise.all(
            window.selectedSavedListIds.map(id =>
                fetch(`/api/emails/contact-lists/${id}`).then(r => {
                    if (!r.ok) throw new Error('Failed to load saved CSV list');
                    return r.json();
                })
            )
        );
        const seen = new Set();
        const merged = [];
        const names = [];
        fetched.forEach(listObj => {
            names.push(listObj.name || listObj.filename || `List #${listObj.id}`);
            (listObj.valid_recipients || []).forEach(c => {
                const em = (c.email || '').trim().toLowerCase();
                if (em && !seen.has(em)) {
                    seen.add(em);
                    merged.push({ ...c, email: em });
                }
            });
        });

        const label = names.length === 1 ? `Saved CSV: ${names[0]}` : `${names.length} Saved Lists (${names.join(', ')})`;
        setWizardLoadedRecipients(merged, { label, totalRows: merged.length, invalidCount: 0 });
        showToast(`Loaded ${merged.length} unique contacts from ${names.length === 1 ? names[0] : `${names.length} saved CSV lists`}!`, 'success');
    } catch (err) {
        console.error('Error loading saved CSV list:', err);
        showToast('Could not load saved CSV contacts: ' + err.message, 'error');
    }
}

async function selectWizardCrmSegment(segment) {
    window.selectedWizardCrmSegment = segment;
    window.selectedSavedListIds = [];
    renderWizardSavedLists();

    document.querySelectorAll('.crm-segment-card').forEach(el => el.classList.remove('active'));
    const activeCard = document.getElementById(`crm-seg-${segment}`);
    if (activeCard) activeCard.classList.add('active');

    const previewContainer = document.getElementById('email-csv-preview-container');
    const tableBody = document.getElementById('csv-preview-table-body');
    if (previewContainer) previewContainer.style.display = 'block';
    if (tableBody) tableBody.innerHTML = '<tr><td colspan="6" class="text-center text-muted"><i class="fa-solid fa-spinner fa-spin"></i> Loading CRM contacts...</td></tr>';

    try {
        const res = await fetch(`/api/emails/crm-recipients?segment=${encodeURIComponent(segment)}`);
        if (!res.ok) throw new Error('Failed to load CRM recipients');
        const data = await res.json();
        const segNames = {
            all: 'CRM: All Leads',
            hot: 'CRM: Hot Prospects',
            qualified: 'CRM: Qualified Leads',
            new: 'CRM: New Inquiries'
        };
        const recipients = data.valid_recipients || [];
        setWizardLoadedRecipients(recipients, {
            label: segNames[segment] || `CRM (${segment})`,
            totalRows: recipients.length,
            invalidCount: 0
        });
        if (!recipients.length) {
            showToast(`No CRM leads with valid emails found in "${segNames[segment] || segment}".`, 'warning');
        } else {
            showToast(`Loaded ${recipients.length} contacts from ${segNames[segment] || segment}!`, 'success');
        }
    } catch (err) {
        console.error('Error loading CRM recipients:', err);
        showToast('Error loading CRM leads: ' + err.message, 'error');
    }
}

function setWizardLoadedRecipients(recipients, meta = {}) {
    window.wizardLoadedRecipients = recipients || [];
    window.wizardSelectedEmails = new Set((recipients || []).map(r => (r.email || '').trim().toLowerCase()).filter(Boolean));
    window.wizardAudienceLabel = meta.label || 'Selected Contacts';
    window.parsedEmailCsvData = {
        total_rows: meta.totalRows ?? recipients.length,
        valid_count: recipients.length,
        invalid_count: meta.invalidCount ?? 0,
        columns_detected: meta.columnsDetected || {},
        valid_recipients: recipients
    };

    const previewContainer = document.getElementById('email-csv-preview-container');
    if (previewContainer) {
        previewContainer.style.display = recipients.length > 0 ? 'block' : 'none';
    }

    const fileBadge = document.getElementById('csv-preview-file-badge');
    const totalBadge = document.getElementById('csv-preview-total-badge');
    const invalidBadge = document.getElementById('csv-preview-invalid-badge');
    const colBar = document.getElementById('csv-detected-columns-bar');

    if (fileBadge) fileBadge.innerText = window.wizardAudienceLabel;
    if (totalBadge) totalBadge.innerText = `${meta.totalRows ?? recipients.length} Loaded`;
    if (invalidBadge) {
        const inv = meta.invalidCount || 0;
        invalidBadge.style.display = inv > 0 ? 'inline-block' : 'none';
        invalidBadge.innerText = `⚠️ ${inv} Invalid`;
    }
    if (colBar) {
        const entries = Object.entries(meta.columnsDetected || {});
        if (entries.length > 0) {
            colBar.style.display = 'flex';
            colBar.innerHTML = '<span>Detected Fields:</span> ' + entries
                .map(([col, label]) => `<span class="badge" style="background: rgba(16,185,129,0.15); color: #10b981; font-size: 0.68rem;"><i class="fa-solid fa-check"></i> ${escapeHtml(col)} (${escapeHtml(label)})</span>`)
                .join(' ');
        } else {
            colBar.style.display = 'none';
        }
    }

    renderWizardRecipientsTable();
    updateWizardFooterAndStepper();
}

function getSelectedWizardRecipients() {
    const loaded = window.wizardLoadedRecipients || [];
    const selectedSet = window.wizardSelectedEmails || new Set();
    return loaded.filter(r => selectedSet.has((r.email || '').trim().toLowerCase()));
}

function toggleWizardRecipientEmail(email, checked) {
    const clean = (email || '').trim().toLowerCase();
    if (!clean) return;
    if (checked) {
        window.wizardSelectedEmails.add(clean);
    } else {
        window.wizardSelectedEmails.delete(clean);
    }
    updateWizardRecipientBadges();
    updateWizardFooterAndStepper();
}

function toggleAllWizardRecipients(selectAll) {
    const searchVal = (document.getElementById('csv-recipient-search')?.value || '').trim().toLowerCase();
    const list = (window.wizardLoadedRecipients || []).filter(r => {
        if (!searchVal) return true;
        return (r.email || '').toLowerCase().includes(searchVal) || (r.name || '').toLowerCase().includes(searchVal);
    });
    list.forEach(r => {
        const em = (r.email || '').trim().toLowerCase();
        if (!em) return;
        if (selectAll) window.wizardSelectedEmails.add(em);
        else window.wizardSelectedEmails.delete(em);
    });
    renderWizardRecipientsTable();
    updateWizardFooterAndStepper();
}

function updateWizardRecipientBadges() {
    const selectedCount = getSelectedWizardRecipients().length;
    const totalCount = (window.wizardLoadedRecipients || []).length;
    const validBadge = document.getElementById('csv-preview-valid-badge');
    if (validBadge) validBadge.innerText = `✅ ${selectedCount} of ${totalCount} Selected`;
    const masterCb = document.getElementById('csv-select-all-checkbox');
    if (masterCb) masterCb.checked = totalCount > 0 && selectedCount === totalCount;
}

function renderWizardRecipientsTable() {
    const tableBody = document.getElementById('csv-preview-table-body');
    if (!tableBody) return;

    updateWizardRecipientBadges();
    const loaded = window.wizardLoadedRecipients || [];
    if (!loaded.length) {
        tableBody.innerHTML = '<tr><td colspan="6" class="text-center text-muted">Choose a saved CSV list, upload a file, or pick CRM leads above.</td></tr>';
        return;
    }

    const searchVal = (document.getElementById('csv-recipient-search')?.value || '').trim().toLowerCase();
    const filtered = searchVal
        ? loaded.filter(r =>
            (r.email || '').toLowerCase().includes(searchVal) ||
            (r.name || '').toLowerCase().includes(searchVal) ||
            (r.course || '').toLowerCase().includes(searchVal)
        )
        : loaded;

    if (!filtered.length) {
        tableBody.innerHTML = '<tr><td colspan="6" class="text-center text-muted">No contacts match your search filter.</td></tr>';
        return;
    }

    const slice = filtered.slice(0, 50);
    tableBody.innerHTML = slice.map(r => {
        const em = (r.email || '').trim().toLowerCase();
        const isChecked = window.wizardSelectedEmails.has(em);
        return `
            <tr style="${isChecked ? '' : 'opacity: 0.48;'}">
                <td><input type="checkbox" ${isChecked ? 'checked' : ''} data-email="${escapeHtml(em)}" onchange="toggleWizardRecipientEmail(this.dataset.email, this.checked)" style="accent-color: #10b981; cursor: pointer;"></td>
                <td style="font-family: monospace; font-weight: 600; color: #38bdf8;">${escapeHtml(em)}</td>
                <td style="color: #fff; font-weight: 500;">${escapeHtml(r.name || 'Student')}</td>
                <td><span class="badge" style="background: rgba(245,158,11,0.15); color: #fbbf24; font-size: 0.68rem;">${escapeHtml(r.course || 'General Track')}</span></td>
                <td style="font-family: monospace; font-size: 0.72rem; color: #94a3b8;">${escapeHtml(r.phone || '—')}</td>
                <td><span class="badge" style="background: rgba(34,197,94,0.18); color: #4ade80; font-size: 0.66rem;">${isChecked ? 'Included' : 'Skipped'}</span></td>
            </tr>
        `;
    }).join('') + (filtered.length > 50 ? `<tr><td colspan="6" class="text-center text-muted" style="font-size: 0.72rem;">Showing first 50 of ${filtered.length} matching contacts (all selected contacts will be included).</td></tr>` : '');
}

function goToCampaignWizardStep(step) {
    const target = Math.max(1, Math.min(3, parseInt(step, 10) || 1));

    // Validate before moving forward from Step 1
    if (target > 1) {
        const selected = getSelectedWizardRecipients();
        const pasteText = document.getElementById('email-csv-paste-input')?.value?.trim();
        if (!selected.length && !pasteText) {
            showToast('Please select a saved CSV list, upload a file, or pick CRM leads first.', 'warning');
            return;
        }
    }

    // Validate before moving to Step 3 for broadcast
    if (target === 3 && (window.currentEmailCsvStrategy || 'broadcast') === 'broadcast') {
        const subject = document.getElementById('csv-email-subject')?.value?.trim();
        const body = document.getElementById('csv-email-body')?.value?.trim();
        if (!subject || !body) {
            showToast('Please enter a subject line and email message (or pick a template).', 'warning');
            return;
        }
    }

    window.campaignWizardStep = target;
    [1, 2, 3].forEach(s => {
        const pane = document.getElementById(`campaign-wizard-step-${s}`);
        if (pane) pane.style.display = s === target ? 'flex' : 'none';
    });

    if (target === 2) {
        setEmailCsvStrategy(window.currentEmailCsvStrategy || 'broadcast');
        if ((window.currentEmailCsvStrategy || 'broadcast') === 'broadcast') {
            updateCsvBroadcastPreview();
        }
    } else if (target === 3) {
        populateCampaignWizardReview();
    }

    updateWizardFooterAndStepper();
}

function nextCampaignWizardStep() {
    goToCampaignWizardStep((window.campaignWizardStep || 1) + 1);
}

function prevCampaignWizardStep() {
    goToCampaignWizardStep((window.campaignWizardStep || 1) - 1);
}

function updateWizardFooterAndStepper() {
    const step = window.campaignWizardStep || 1;
    const selectedCount = getSelectedWizardRecipients().length;
    const strategy = window.currentEmailCsvStrategy || 'broadcast';

    [1, 2, 3].forEach(s => {
        const pill = document.getElementById(`wizard-pill-${s}`);
        const num = document.getElementById(`wizard-num-${s}`);
        if (!pill) return;
        pill.classList.toggle('active', s === step);
        pill.classList.toggle('completed', s < step);
        if (num) {
            num.innerHTML = s < step ? '<i class="fa-solid fa-check"></i>' : String(s);
        }
    });

    const pill1Sub = document.getElementById('wizard-pill-1-sub');
    if (pill1Sub) {
        pill1Sub.innerText = selectedCount > 0 ? `${selectedCount} contacts selected` : 'Saved CSV, Upload, or CRM';
    }

    const prevBtn = document.getElementById('btn-wizard-prev');
    const nextBtn = document.getElementById('btn-wizard-next');
    const nextLabel = document.getElementById('wizard-next-label');
    const submitBtn = document.getElementById('btn-submit-csv-campaign');
    const footerStatus = document.getElementById('wizard-footer-status');

    if (prevBtn) prevBtn.style.display = step > 1 ? 'inline-flex' : 'none';
    if (nextBtn) nextBtn.style.display = step < 3 ? 'inline-flex' : 'none';
    if (submitBtn) submitBtn.style.display = step === 3 ? 'inline-flex' : 'none';

    if (nextLabel) {
        nextLabel.innerText = step === 1 ? 'Next: Campaign & Message' : 'Next: Review & Launch';
    }
    if (footerStatus) {
        const stratName = strategy === 'drip_enroll' ? 'Nurture Drip' : (strategy === 'import_crm' ? 'CRM Sync' : 'Broadcast');
        footerStatus.innerText = `Step ${step} of 3 • ${selectedCount} ${selectedCount === 1 ? 'recipient' : 'recipients'} ready • ${stratName}`;
    }
}

function populateCampaignWizardReview() {
    const selected = getSelectedWizardRecipients();
    const strategy = window.currentEmailCsvStrategy || 'broadcast';

    const countEl = document.getElementById('wiz-review-audience-count');
    const srcEl = document.getElementById('wiz-review-audience-source');
    const stratEl = document.getElementById('wiz-review-strategy');
    const stratDetailEl = document.getElementById('wiz-review-strategy-detail');
    const senderEl = document.getElementById('wiz-review-sender');
    const subjEl = document.getElementById('wiz-review-subject');
    const ctaEl = document.getElementById('wiz-review-cta');

    if (countEl) countEl.innerText = `${selected.length} ${selected.length === 1 ? 'Contact' : 'Contacts'} Selected`;
    if (srcEl) srcEl.innerText = `Source: ${window.wizardAudienceLabel || 'Uploaded Contacts'}`;

    const senderSelectId = strategy === 'drip_enroll' ? 'csv-drip-sender-select' : 'csv-broadcast-sender-select';
    const senderSel = document.getElementById(senderSelectId);
    const selectedSenderText = senderSel && senderSel.selectedOptions && senderSel.selectedOptions[0]
        ? senderSel.selectedOptions[0].textContent
        : 'Default Verified TekTutors Sender';
    if (senderEl) senderEl.innerText = selectedSenderText;

    if (strategy === 'broadcast') {
        if (stratEl) stratEl.innerText = '🚀 Instant Broadcast Blast';
        if (stratDetailEl) stratDetailEl.innerText = 'Sends personalized branded emails immediately with safe Resend pacing.';
        if (subjEl) subjEl.innerText = document.getElementById('csv-email-subject')?.value?.trim() || '(No subject)';
        if (ctaEl) ctaEl.innerText = `CTA: ${document.getElementById('csv-email-cta-text')?.value || 'Enroll Now'}`;
    } else if (strategy === 'drip_enroll') {
        const dur = window.selectedDripDuration === 'custom'
            ? parseInt(document.getElementById('csv-drip-custom-days-input')?.value || 21, 10)
            : (window.selectedDripDuration || 30);
        const cadence = document.getElementById('csv-drip-cadence-select')?.selectedOptions?.[0]?.textContent || 'Conversion Spaced';
        const startText = document.getElementById('csv-drip-start-schedule-select')?.selectedOptions?.[0]?.textContent || 'Tomorrow Morning';
        if (stratEl) stratEl.innerText = `🗓️ ${dur}-Day Automated Nurture Drip`;
        if (stratDetailEl) stratDetailEl.innerText = `${cadence} • Starts: ${startText}`;
        if (subjEl) subjEl.innerText = document.getElementById('drip-steps-counter-text')?.innerText || `${dur}-day sequence`;
        if (ctaEl) ctaEl.innerText = `Course Track: ${document.getElementById('csv-drip-course-fallback')?.value || 'Data Analytics & BI Accelerator'}`;
    } else {
        if (stratEl) stratEl.innerText = '📥 Sync Contacts to Leads CRM';
        if (stratDetailEl) stratDetailEl.innerText = 'Deduplicates and stores contacts in CRM without dispatching emails.';
        if (subjEl) subjEl.innerText = 'No email will be sent';
        if (ctaEl) ctaEl.innerText = 'CRM Pipeline Import';
    }
}

function insertCsvToken(token) {
    const textarea = document.getElementById('csv-email-body');
    if (!textarea) return;
    const start = textarea.selectionStart ?? textarea.value.length;
    const end = textarea.selectionEnd ?? textarea.value.length;
    textarea.value = textarea.value.slice(0, start) + token + textarea.value.slice(end);
    textarea.focus();
    textarea.selectionStart = textarea.selectionEnd = start + token.length;
    updateCsvBroadcastPreviewDebounced();
}

function updateCsvBroadcastPreviewDebounced() {
    clearTimeout(window.csvBroadcastPreviewTimer);
    window.csvBroadcastPreviewTimer = setTimeout(updateCsvBroadcastPreview, 250);
}

async function updateCsvBroadcastPreview() {
    const iframe = document.getElementById('csv-broadcast-preview-iframe');
    if (!iframe) return;

    const firstSelected = getSelectedWizardRecipients()[0] || { name: 'Tunde', course: '' };
    const sampleName = firstSelected.name || 'Tunde';
    const courseName = firstSelected.course || document.getElementById('csv-email-course-fallback')?.value || 'Data Analytics & BI Accelerator';
    const subject = (document.getElementById('csv-email-subject')?.value || 'TekTutors Academy')
        .replace(/\{\{name\}\}/g, sampleName)
        .replace(/\{\{course\}\}/g, courseName);
    const ctaText = document.getElementById('csv-email-cta-text')?.value || 'Enroll Now';
    const ctaUrl = document.getElementById('csv-email-cta-url')?.value || 'https://tektutors.com.ng/registration';
    const taraChatUrl = `https://wa.me/2349112120531?text=${encodeURIComponent(`Hi Tara, I have questions about learning ${courseName} with TekTutors.`)}`;
    const body = (document.getElementById('csv-email-body')?.value || '')
        .replace(/\{\{name\}\}/g, sampleName)
        .replace(/\{\{course\}\}/g, courseName)
        .replace(/\{\{registration_url\}\}/g, ctaUrl)
        .replace(/\{\{tara_chat_url\}\}/g, taraChatUrl);

    try {
        const res = await fetch('/api/emails/preview', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                subject,
                body,
                cta_text: ctaText,
                cta_url: ctaUrl,
                recipient_name: sampleName,
                course_name: courseName,
                tara_chat_url: taraChatUrl
            })
        });
        if (res.ok) {
            const data = await res.json();
            const doc = iframe.contentWindow.document;
            doc.open();
            doc.write(data.html);
            doc.close();
        }
    } catch (err) {
        console.error('Error rendering campaign wizard live preview:', err);
    }
}

async function sendTestEmailFromCsvWizard() {
    const emailInput = document.getElementById('csv-wizard-test-email');
    const toEmail = emailInput?.value?.trim();
    if (!toEmail || !toEmail.includes('@')) {
        showToast('Enter a valid email address to send a test preview.', 'warning');
        return;
    }

    const subject = document.getElementById('csv-email-subject')?.value?.trim() || 'TekTutors Campaign Test';
    const body = document.getElementById('csv-email-body')?.value?.trim() || 'Test preview message.';
    const ctaText = document.getElementById('csv-email-cta-text')?.value?.trim() || 'Enroll Now';
    const ctaUrl = document.getElementById('csv-email-cta-url')?.value?.trim() || 'https://tektutors.com.ng/registration';
    const courseName = document.getElementById('csv-email-course-fallback')?.value || 'Data Analytics & BI Accelerator';
    const senderId = document.getElementById('csv-broadcast-sender-select')?.value || null;

    showToast(`Sending test email to ${toEmail}...`, 'info');
    try {
        const res = await fetch('/api/emails/send-test', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                recipient_email: toEmail,
                recipient_name: 'Campaign Tester',
                subject,
                body,
                cta_text: ctaText,
                cta_url: ctaUrl,
                course_name: courseName,
                campaign_type: 'test',
                sender_id: senderId
            })
        });
        const data = await res.json();
        if (res.ok && data.success) {
            showToast(`✅ Test email sent to ${toEmail}!`, 'success');
        } else {
            showToast(data.detail || 'Test email failed', 'error');
        }
    } catch (err) {
        showToast('Network error sending test email', 'error');
    }
}

function setEmailCsvStrategy(strategy) {
    window.currentEmailCsvStrategy = strategy;

    // Update active card styling
    document.querySelectorAll('.csv-strategy-card').forEach(card => card.classList.remove('active'));
    const targetCard = document.getElementById(`strat-card-${strategy === 'drip_enroll' ? 'drip' : (strategy === 'import_crm' ? 'crm' : 'broadcast')}`);
    if (targetCard) targetCard.classList.add('active');

    // Toggle panels
    const broadcastPanel = document.getElementById('csv-broadcast-config-panel');
    const dripPanel = document.getElementById('csv-drip-config-panel');
    const submitBtnLabel = document.getElementById('csv-submit-btn-label');
    const submitBtnIcon = document.getElementById('csv-submit-btn-icon');

    if (strategy === 'broadcast') {
        if (broadcastPanel) broadcastPanel.style.display = 'grid';
        if (dripPanel) dripPanel.style.display = 'none';
        if (submitBtnLabel) submitBtnLabel.innerText = 'Launch Broadcast Blast';
        if (submitBtnIcon) submitBtnIcon.className = 'fa-solid fa-rocket';
        updateCsvBroadcastPreview();
    } else if (strategy === 'drip_enroll') {
        if (broadcastPanel) broadcastPanel.style.display = 'none';
        if (dripPanel) dripPanel.style.display = 'flex';
        const dur = window.selectedDripDuration || 30;
        const durLabel = dur === 30 ? '1-Month (30-Day)' : `${dur}-Day`;
        if (submitBtnLabel) submitBtnLabel.innerText = `Enroll Contacts in ${durLabel} Nurture`;
        if (submitBtnIcon) submitBtnIcon.className = 'fa-solid fa-calendar-check';
        refreshDripSequenceTimeline();
    } else if (strategy === 'import_crm') {
        if (broadcastPanel) broadcastPanel.style.display = 'none';
        if (dripPanel) dripPanel.style.display = 'none';
        if (submitBtnLabel) submitBtnLabel.innerText = 'Sync Contacts to CRM';
        if (submitBtnIcon) submitBtnIcon.className = 'fa-solid fa-cloud-arrow-up';
    }
    updateWizardFooterAndStepper();
}

function setDripDuration(duration) {
    window.selectedDripDuration = duration;

    // Update duration pills UI
    document.querySelectorAll('.drip-dur-btn').forEach(btn => {
        btn.classList.remove('active');
        btn.style.background = '';
        btn.style.borderColor = '';
        btn.style.color = '';
        btn.style.fontWeight = '';
    });

    const activeBtn = document.getElementById(`dur-btn-${duration}`);
    if (activeBtn) {
        activeBtn.classList.add('active');
        activeBtn.style.background = 'rgba(34,197,94,0.18)';
        activeBtn.style.borderColor = 'rgba(34,197,94,0.5)';
        activeBtn.style.color = '#4ade80';
        activeBtn.style.fontWeight = '700';
    }

    const customWrapper = document.getElementById('csv-drip-custom-days-wrapper');
    if (customWrapper) {
        customWrapper.style.display = duration === 'custom' ? 'flex' : 'none';
    }

    const badge = document.getElementById('drip-total-scheduled-badge');
    const labelText = document.getElementById('drip-duration-label-text');
    const submitBtnLabel = document.getElementById('csv-submit-btn-label');

    const effectiveDays = duration === 'custom' 
        ? parseInt(document.getElementById('csv-drip-custom-days-input')?.value || 21) 
        : duration;

    const labelStr = effectiveDays === 30 ? '1-Month (30 Days)' : `${effectiveDays} Days`;
    if (badge) badge.innerText = `🌟 ${labelStr} Active`;
    if (labelText) labelText.innerText = labelStr;

    if (window.currentEmailCsvStrategy === 'drip_enroll' && submitBtnLabel) {
        submitBtnLabel.innerText = `Enroll Contacts in ${labelStr} Nurture`;
    }

    refreshDripSequenceTimeline();
}

function onCustomDripDaysChange(val) {
    const days = parseInt(val) || 21;
    const badge = document.getElementById('drip-total-scheduled-badge');
    const labelText = document.getElementById('drip-duration-label-text');
    const submitBtnLabel = document.getElementById('csv-submit-btn-label');

    if (badge) badge.innerText = `🌟 ${days} Days Active`;
    if (labelText) labelText.innerText = `${days} Days`;
    if (window.currentEmailCsvStrategy === 'drip_enroll' && submitBtnLabel) {
        submitBtnLabel.innerText = `Enroll Contacts in ${days}-Day Nurture`;
    }
    refreshDripSequenceTimeline();
}

function onDripCadenceChange() {
    refreshDripSequenceTimeline();
}

function onDripStartScheduleChange(val) {
    const wrapper = document.getElementById('csv-drip-custom-date-wrapper');
    if (wrapper) {
        wrapper.style.display = val === 'custom_date' ? 'block' : 'none';
    }
}

async function refreshDripSequenceTimeline() {
    const container = document.getElementById('csv-drip-timeline-container');
    if (!container) return;

    const effectiveDays = window.selectedDripDuration === 'custom'
        ? parseInt(document.getElementById('csv-drip-custom-days-input')?.value || 21)
        : (window.selectedDripDuration || 30);

    const cadence = document.getElementById('csv-drip-cadence-select')?.value || 'smart_spaced';
    const course = document.getElementById('csv-drip-course-fallback')?.value || 'Data Analytics & BI Accelerator';

    container.innerHTML = '<div class="empty-state" style="padding: 0.75rem;"><i class="fa-solid fa-spinner fa-spin"></i> Calculating sequence touchpoints...</div>';

    try {
        const res = await fetch(`/api/emails/drip-sequences?duration_days=${effectiveDays}&cadence=${encodeURIComponent(cadence)}&course_name=${encodeURIComponent(course)}`);
        if (!res.ok) throw new Error('Failed to load sequence metadata');

        const data = await res.json();
        const steps = data.steps || [];

        const counterText = document.getElementById('drip-steps-counter-text');
        if (counterText) counterText.innerText = `${steps.length} Touchpoints`;

        if (!steps.length) {
            container.innerHTML = '<div class="empty-state text-muted" style="padding: 0.5rem;">No sequence steps generated.</div>';
            return;
        }

        container.innerHTML = steps.map((s, idx) => `
            <div class="drip-step-timeline-card" style="background: rgba(15, 23, 42, 0.6); border: 1px solid rgba(255,255,255,0.06); border-radius: 8px; padding: 0.65rem 0.85rem; display: flex; flex-direction: column; gap: 0.35rem; transition: all 0.2s ease;">
                <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 0.35rem;">
                    <div style="display: flex; align-items: center; gap: 0.5rem;">
                        <span class="badge" style="background: rgba(34,197,94,0.22); color: #4ade80; font-size: 0.7rem; font-weight: 700;">
                            Day ${s.day} (${s.day === 1 ? 'T+0' : `+${s.day - 1}d`})
                        </span>
                        <strong style="font-size: 0.78rem; color: #fff;">${escapeHtml(s.title)}</strong>
                    </div>
                    <button type="button" class="btn btn-sm btn-secondary" onclick="toggleDripEmailStepCopy(${idx})" style="font-size: 0.68rem; padding: 0.2rem 0.5rem; border-color: rgba(56,189,248,0.3); color: #38bdf8;">
                        <i class="fa-solid fa-envelope-open-text"></i> Preview Copy
                    </button>
                </div>
                <div style="font-size: 0.74rem; color: #cbd5e1; font-weight: 500;">
                    <span style="color: var(--text-muted);">Subject:</span> ${escapeHtml(s.subject)}
                </div>
                <div id="drip-step-body-${idx}" style="display: none; margin-top: 0.35rem; padding: 0.6rem 0.75rem; background: rgba(0,0,0,0.35); border: 1px dashed rgba(255,255,255,0.1); border-radius: 6px; font-size: 0.72rem; color: #94a3b8; line-height: 1.45; white-space: pre-wrap;">
${escapeHtml(s.body_full || s.body_preview)}
<div style="margin-top: 0.5rem; display: flex; gap: 0.6rem; align-items: center; flex-wrap: wrap; font-size: 0.68rem;">
    <span class="badge" style="background: rgba(235,103,17,0.2); color: #ff8c3a;">CTA: ${escapeHtml(s.cta_text)}</span>
    <span class="badge" style="background: rgba(37,211,102,0.2); color: #25D366;"><i class="fa-brands fa-whatsapp"></i> Chat Tara Link Embedded</span>
</div>
                </div>
            </div>
        `).join('');

    } catch (err) {
        console.error('Error in refreshDripSequenceTimeline:', err);
        container.innerHTML = `<div class="empty-state text-danger" style="padding: 0.5rem;">Failed to load roadmap: ${escapeHtml(err.message)}</div>`;
    }
}

function toggleDripEmailStepCopy(idx) {
    const el = document.getElementById(`drip-step-body-${idx}`);
    if (!el) return;
    el.style.display = el.style.display === 'none' ? 'block' : 'none';
}

async function populateEmailCsvTemplates() {
    const select = document.getElementById('csv-template-select');
    if (!select) return;

    let templates = window.emailTemplates || [];
    if (!templates.length) {
        try {
            const res = await fetch('/api/emails/templates');
            if (res.ok) {
                templates = await res.json();
                window.emailTemplates = templates;
            }
        } catch (err) {
            console.error('Error fetching templates:', err);
        }
    }

    select.innerHTML = '<option value="">-- Choose High-Converting Campaign Template --</option>' +
        templates.map(t => `<option value="${t.id}">${escapeHtml(t.badge || t.category || 'Strategic')}: ${escapeHtml(t.title)}</option>`).join('');

    // Preselect Japa Blueprint if available
    const japaTpl = templates.find(t => t.id === 'japa_global_remote_blueprint' || t.id.includes('japa'));
    if (japaTpl) {
        select.value = japaTpl.id;
        onCsvTemplateSelect(japaTpl.id);
    }
}

function onCsvTemplateSelect(templateId) {
    if (!templateId) return;
    const templates = window.emailTemplates || [];
    const t = templates.find(item => item.id === templateId);
    if (!t) return;

    const subjEl = document.getElementById('csv-email-subject');
    const bodyEl = document.getElementById('csv-email-body');
    const ctaTextEl = document.getElementById('csv-email-cta-text');
    const ctaUrlEl = document.getElementById('csv-email-cta-url');
    const typeEl = document.getElementById('csv-email-campaign-type');

    if (subjEl) subjEl.value = t.subject || '';
    if (bodyEl) bodyEl.value = t.body || '';
    if (ctaTextEl) ctaTextEl.value = t.cta_text || 'Claim Tuition Rebate & Enroll';
    if (ctaUrlEl) ctaUrlEl.value = t.cta_url || 'https://tektutors.com.ng/registration';
    if (typeEl && t.category) typeEl.value = t.category;
    updateCsvBroadcastPreview();
}

function downloadSampleCsv() {
    const sampleCsvContent = `Full Name,Email Address,Course Track,WhatsApp Number
Tunde Bakare,tunde.bakare@example.com,Data Analytics & BI Accelerator,08012345678
Ngozi Eze,ngozi.eze@globaltech.io,AI & Machine Learning Foundations,+2348098765432
Michael Obi,michael.obi@domain.com,Excel for Data Analysis,08033334444
Bolanle Adeleke,bolanle.adeleke@corp.ng,Power BI & Business Intelligence,08022223333
`;
    const blob = new Blob([sampleCsvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'tektutors_email_campaign_sample.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast('Downloaded sample campaign CSV!', 'info');
}

function toggleCsvPasteArea() {
    const pasteArea = document.getElementById('email-csv-paste-area');
    const btn = document.getElementById('btn-toggle-csv-paste');
    if (!pasteArea) return;

    const isHidden = pasteArea.style.display === 'none';
    pasteArea.style.display = isHidden ? 'block' : 'none';
    if (btn) btn.innerHTML = isHidden ? '<i class="fa-solid fa-cloud-arrow-up"></i> Hide Paste Area' : '<i class="fa-solid fa-paste"></i> Or Paste Text';
}

function onCsvPasteInputDebounced() {
    clearTimeout(window.csvPasteDebounceTimeout);
    window.csvPasteDebounceTimeout = setTimeout(() => {
        const text = document.getElementById('email-csv-paste-input')?.value || '';
        if (text.trim().length > 5) {
            parseAndPreviewCsv({ csvText: text, fileName: 'Pasted Contact List' });
        }
    }, 400);
}

function setupEmailCsvDropzoneEvents() {
    const dropzone = document.getElementById('email-csv-dropzone');
    if (!dropzone || dropzone.dataset.initialized === 'true') return;

    dropzone.dataset.initialized = 'true';

    ['dragenter', 'dragover'].forEach(eventName => {
        dropzone.addEventListener(eventName, (e) => {
            e.preventDefault();
            e.stopPropagation();
            dropzone.classList.add('drag-over');
        });
    });

    ['dragleave', 'drop'].forEach(eventName => {
        dropzone.addEventListener(eventName, (e) => {
            e.preventDefault();
            e.stopPropagation();
            dropzone.classList.remove('drag-over');
        });
    });

    dropzone.addEventListener('drop', (e) => {
        const files = e.dataTransfer?.files;
        if (files && files.length > 0) {
            handleEmailCsvFile(files[0]);
        }
    });
}

function handleEmailCsvFileSelected(event) {
    const file = event.target?.files?.[0];
    if (file) handleEmailCsvFile(file);
}

async function handleEmailCsvFile(file) {
    const previewContainer = document.getElementById('email-csv-preview-container');
    const tableBody = document.getElementById('csv-preview-table-body');
    const fileNameBadge = document.getElementById('csv-preview-file-badge');
    const customListName = document.getElementById('csv-upload-list-name')?.value?.trim() || '';

    if (fileNameBadge) fileNameBadge.innerText = file.name || 'Uploaded File';
    if (tableBody) tableBody.innerHTML = '<tr><td colspan="6" class="text-center text-muted"><i class="fa-solid fa-spinner fa-spin"></i> Parsing file and saving to your CSV Lists...</td></tr>';
    if (previewContainer) previewContainer.style.display = 'block';

    try {
        const formData = new FormData();
        formData.append('file', file);
        if (customListName) formData.append('list_name', customListName);

        const res = await fetch('/api/emails/csv-preview', {
            method: 'POST',
            body: formData
        });

        if (!res.ok) {
            const err = await res.json().catch(() => ({}));
            throw new Error(err.detail || 'Failed to parse file');
        }

        const data = await res.json();
        window.selectedSavedListIds = data.saved_list?.id ? [data.saved_list.id] : [];
        window.selectedWizardCrmSegment = null;
        setWizardLoadedRecipients(data.valid_recipients || [], {
            label: data.saved_list?.name || file.name || 'Uploaded CSV',
            totalRows: data.total_rows || 0,
            invalidCount: data.invalid_count || 0,
            columnsDetected: data.columns_detected || {}
        });

        await loadSavedEmailContactLists();
        const savedNote = data.saved_list ? ` & saved as "${data.saved_list.name}" for future reuse` : '';
        showToast(`Parsed ${data.valid_count} valid contacts from ${escapeHtml(file.name)}${savedNote}!`, 'success');

    } catch (err) {
        console.error('Error handling uploaded file:', err);
        if (tableBody) tableBody.innerHTML = `<tr><td colspan="6" class="text-center text-danger">Parsing error: ${escapeHtml(err.message)}</td></tr>`;
        showToast('Error validating uploaded contact records: ' + err.message, 'error');
    }
}

async function parseAndPreviewCsv({ csvText, fileName }) {
    const previewContainer = document.getElementById('email-csv-preview-container');
    const tableBody = document.getElementById('csv-preview-table-body');
    const fileNameBadge = document.getElementById('csv-preview-file-badge');
    const customListName = document.getElementById('csv-upload-list-name')?.value?.trim() || '';

    if (fileNameBadge) fileNameBadge.innerText = fileName || 'Pasted Contact List';
    if (tableBody) tableBody.innerHTML = '<tr><td colspan="6" class="text-center text-muted"><i class="fa-solid fa-spinner fa-spin"></i> Parsing contact telemetry...</td></tr>';
    if (previewContainer) previewContainer.style.display = 'block';

    try {
        const res = await fetch('/api/emails/csv-preview', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                csv_text: csvText,
                list_name: customListName || null,
                save_list: true
            })
        });

        if (!res.ok) throw new Error('Failed to parse contacts');
        const data = await res.json();
        window.selectedSavedListIds = data.saved_list?.id ? [data.saved_list.id] : [];
        window.selectedWizardCrmSegment = null;
        setWizardLoadedRecipients(data.valid_recipients || [], {
            label: data.saved_list?.name || fileName || 'Pasted Contacts',
            totalRows: data.total_rows || 0,
            invalidCount: data.invalid_count || 0,
            columnsDetected: data.columns_detected || {}
        });

        await loadSavedEmailContactLists();
        showToast(`Parsed ${data.valid_count} valid contacts ready for campaign!`, 'success');

    } catch (err) {
        console.error('Error in parseAndPreviewCsv:', err);
        if (tableBody) tableBody.innerHTML = `<tr><td colspan="6" class="text-center text-danger">Parsing error: ${escapeHtml(err.message)}</td></tr>`;
        showToast('Error validating contact records.', 'error');
    }
}

function renderCsvPreviewTelemetry(data) {
    setWizardLoadedRecipients(data.valid_recipients || [], {
        label: data.saved_list?.name || document.getElementById('csv-preview-file-badge')?.innerText || 'Uploaded CSV',
        totalRows: data.total_rows || 0,
        invalidCount: data.invalid_count || 0,
        columnsDetected: data.columns_detected || {}
    });
}

function resetEmailCsvModal(stayOnStepOne = true) {
    window.parsedEmailCsvData = null;
    window.selectedSavedListIds = [];
    window.wizardLoadedRecipients = [];
    window.wizardSelectedEmails = new Set();
    window.wizardAudienceLabel = '';
    window.selectedWizardCrmSegment = null;

    const fileInput = document.getElementById('email-csv-file-input');
    const pasteInput = document.getElementById('email-csv-paste-input');
    const listNameInput = document.getElementById('csv-upload-list-name');
    const searchInput = document.getElementById('csv-recipient-search');
    const previewContainer = document.getElementById('email-csv-preview-container');
    const resultBox = document.getElementById('csv-campaign-result-box');

    if (fileInput) fileInput.value = '';
    if (pasteInput) pasteInput.value = '';
    if (listNameInput) listNameInput.value = '';
    if (searchInput) searchInput.value = '';
    if (previewContainer) previewContainer.style.display = 'none';
    if (resultBox) {
        resultBox.style.display = 'none';
        resultBox.innerHTML = '';
    }
    document.querySelectorAll('.crm-segment-card').forEach(el => el.classList.remove('active'));
    renderWizardSavedLists();
    setEmailCsvStrategy('broadcast');
    if (stayOnStepOne) {
        goToCampaignWizardStep(1);
    }
}

async function submitEmailCsvCampaign() {
    const validRecipients = getSelectedWizardRecipients();
    const pasteText = document.getElementById('email-csv-paste-input')?.value?.trim();

    if (!validRecipients.length && !pasteText) {
        showToast('Please select at least one recipient from a saved CSV list, file upload, or CRM segment.', 'warning');
        goToCampaignWizardStep(1);
        return;
    }

    const strategy = window.currentEmailCsvStrategy || 'broadcast';
    const saveToCrm = document.getElementById('csv-save-to-crm')?.checked ?? true;
    const submitBtn = document.getElementById('btn-submit-csv-campaign');
    const resultBox = document.getElementById('csv-campaign-result-box');

    const payload = {
        action: strategy,
        save_to_crm: saveToCrm,
        recipients: validRecipients.length > 0 ? validRecipients : null,
        csv_text: validRecipients.length === 0 ? pasteText : null,
        contact_list_ids: (window.selectedSavedListIds && window.selectedSavedListIds.length) ? window.selectedSavedListIds : null
    };

    if (strategy === 'broadcast') {
        const subject = document.getElementById('csv-email-subject')?.value?.trim();
        const body = document.getElementById('csv-email-body')?.value?.trim();
        const ctaText = document.getElementById('csv-email-cta-text')?.value?.trim();
        const ctaUrl = document.getElementById('csv-email-cta-url')?.value?.trim();
        const courseContext = document.getElementById('csv-email-course-fallback')?.value;
        const campaignType = document.getElementById('csv-email-campaign-type')?.value;

        if (!subject || !body) {
            showToast('Please provide both subject line and email body.', 'warning');
            return;
        }

        payload.subject = subject;
        payload.body = body;
        payload.cta_text = ctaText;
        payload.cta_url = ctaUrl;
        payload.course_name = courseContext;
        payload.campaign_type = campaignType;
        payload.sender_id = document.getElementById('csv-broadcast-sender-select')?.value || null;
    } else if (strategy === 'drip_enroll') {
        const duration = window.selectedDripDuration === 'custom'
            ? parseInt(document.getElementById('csv-drip-custom-days-input')?.value || 21)
            : (window.selectedDripDuration || 30);

        payload.drip_days = duration;
        payload.cadence = document.getElementById('csv-drip-cadence-select')?.value || 'smart_spaced';

        const startSchedule = document.getElementById('csv-drip-start-schedule-select')?.value || 'tomorrow_morning';
        if (startSchedule === 'custom_date') {
            payload.start_date = document.getElementById('csv-drip-custom-datetime')?.value || 'tomorrow_morning';
        } else {
            payload.start_date = startSchedule;
        }
        payload.course_name = document.getElementById('csv-drip-course-fallback')?.value || 'Data Analytics & BI Accelerator';
        payload.sender_id = document.getElementById('csv-drip-sender-select')?.value || null;
    }

    if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Executing Campaign...';
    }

    try {
        const res = await fetch('/api/emails/csv-campaign', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });

        if (!res.ok) {
            const errData = await res.json().catch(() => ({}));
            throw new Error(errData.detail || 'Campaign execution failed');
        }

        const data = await res.json();

        // Render result inside modal
        if (resultBox) {
            resultBox.style.display = 'block';
            let resultHtml = '';
            if (strategy === 'broadcast') {
                resultHtml = `
                    <div style="background: rgba(16, 185, 129, 0.12); border: 1px solid rgba(16, 185, 129, 0.35); border-radius: 10px; padding: 0.85rem 1rem;">
                        <h4 style="color: #10b981; margin: 0 0 0.35rem 0; font-size: 0.95rem; display: flex; align-items: center; gap: 0.4rem;">
                            <i class="fa-solid fa-circle-check"></i> Broadcast Blast Successfully Completed!
                        </h4>
                        <p style="font-size: 0.8rem; color: #e2e8f0; margin: 0 0 0.5rem 0;">${escapeHtml(data.message || '')}</p>
                        <div style="display: flex; gap: 0.5rem; flex-wrap: wrap; font-size: 0.74rem;">
                            <span class="badge" style="background: rgba(34,197,94,0.2); color: #4ade80;">✅ ${data.success_count || 0} Delivered</span>
                            ${data.failed_count > 0 ? `<span class="badge" style="background: rgba(239,68,68,0.2); color: #f87171;">⚠️ ${data.failed_count} Failed</span>` : ''}
                            <span class="badge" style="background: rgba(37,211,102,0.2); color: #25D366;"><i class="fa-brands fa-whatsapp"></i> Tara Chat Embedded</span>
                        </div>
                    </div>
                `;
            } else if (strategy === 'drip_enroll') {
                const durLabel = data.duration_days === 30 ? '1-Month (30 Days)' : `${data.duration_days || 30} Days`;
                resultHtml = `
                    <div style="background: rgba(34, 197, 94, 0.12); border: 1px solid rgba(34, 197, 94, 0.35); border-radius: 10px; padding: 0.85rem 1rem;">
                        <h4 style="color: #4ade80; margin: 0 0 0.35rem 0; font-size: 0.95rem; display: flex; align-items: center; gap: 0.4rem;">
                            <i class="fa-solid fa-calendar-check"></i> ${durLabel} Conversion Nurture Sequence Enrolled!
                        </h4>
                        <p style="font-size: 0.8rem; color: #e2e8f0; margin: 0 0 0.5rem 0;">${escapeHtml(data.message || '')}</p>
                        <div style="display: flex; gap: 0.5rem; flex-wrap: wrap; font-size: 0.74rem;">
                            <span class="badge" style="background: rgba(34,197,94,0.2); color: #4ade80;">👥 ${data.success_count || 0} Contacts Active</span>
                            <span class="badge" style="background: rgba(56,189,248,0.2); color: #38bdf8;">📬 ${data.scheduled_total || 0} Future Emails Queued</span>
                            <span class="badge" style="background: rgba(168,85,247,0.2); color: #c084fc;">🗓️ ${durLabel} Timeline</span>
                            <span class="badge" style="background: rgba(37,211,102,0.2); color: #25D366;"><i class="fa-brands fa-whatsapp"></i> Tara WhatsApp Links Embedded</span>
                        </div>
                    </div>
                `;
            } else {
                resultHtml = `
                    <div style="background: rgba(56, 189, 248, 0.12); border: 1px solid rgba(56, 189, 248, 0.35); border-radius: 10px; padding: 0.85rem 1rem;">
                        <h4 style="color: #38bdf8; margin: 0 0 0.35rem 0; font-size: 0.95rem; display: flex; align-items: center; gap: 0.4rem;">
                            <i class="fa-solid fa-cloud-arrow-up"></i> Contacts Synced to CRM!
                        </h4>
                        <p style="font-size: 0.8rem; color: #e2e8f0; margin: 0;">${escapeHtml(data.message || '')}</p>
                    </div>
                `;
            }
            resultBox.innerHTML = resultHtml;
        }

        showToast(data.message || 'Campaign processed successfully!', 'success');

        // Refresh stats and tables
        if (typeof loadEmailHub === 'function') loadEmailHub();
        if (typeof loadScheduledEmails === 'function') loadScheduledEmails();

    } catch (err) {
        console.error('Error executing campaign:', err);
        showToast(err.message || 'Campaign dispatch failed.', 'error');
        if (resultBox) {
            resultBox.style.display = 'block';
            resultBox.innerHTML = `
                <div style="background: rgba(239, 68, 68, 0.12); border: 1px solid rgba(239, 68, 68, 0.35); border-radius: 10px; padding: 0.85rem 1rem; color: #f87171;">
                    <i class="fa-solid fa-triangle-exclamation"></i> <strong>Execution Failed:</strong> ${escapeHtml(err.message)}
                </div>
            `;
        }
    } finally {
        if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.innerHTML = '<i class="fa-solid fa-rocket" id="csv-submit-btn-icon"></i> <span id="csv-submit-btn-label">Launch Campaign Now</span>';
            setEmailCsvStrategy(strategy);
        }
    }
}

// =========================================================================
// BULK SMS & TELEPHONY HUB LOGIC
// =========================================================================

window.smsCustomRecipients = [];
let smsPreviewDebounceTimer = null;

const SMS_TEMPLATES = {
    cohort: "Hi {name}! Ben from TekTutors here. Our next cohort for {course} kicks off this Saturday. Limited seats with 1-on-1 mentor guidance. Secure your spot: tektutors.com.ng",
    followup: "Hi {name}! Charles from TekTutors following up on your inquiry about {course}. Have you reviewed our curriculum? Chat with our advisors: wa.me/2349112120531",
    scholarship: "🎉 Exclusive Offer for {name}! Claim 20% off your {course} tuition at TekTutors this week. Flexible installment plans available. Reply YES for details.",
    urgency: "⚡ Urgent: Only 3 mentor slots remaining for {course} at TekTutors! Start your hands-on journey with real portfolio projects: tektutors.com.ng"
};

async function fetchSmsBalance() {
    try {
        const res = await fetch('/api/sms/balance');
        if (!res.ok) return;
        const data = await res.json();
        
        const balanceEl = document.getElementById('sms-balance-display');
        const statusEl = document.getElementById('sms-provider-status');
        const senderEl = document.getElementById('sms-active-sender');
        const previewSender = document.getElementById('preview-sender-label');

        if (balanceEl) {
            const sym = (data.currency === 'USD') ? '$' : '₦';
            balanceEl.textContent = `${sym}${parseFloat(data.balance || 0).toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}`;
        }
        if (statusEl) {
            if (data.status === 'live') {
                statusEl.textContent = 'Termii Live Production Route';
                statusEl.style.color = '#34d399';
            } else if (data.status === 'simulated') {
                statusEl.textContent = 'Termii Simulator Mode';
                statusEl.style.color = '#38bdf8';
            } else {
                statusEl.textContent = 'SMS Gateway Standby';
                statusEl.style.color = '#f59e0b';
            }
        }
        if (senderEl && data.sender_id) {
            senderEl.textContent = data.sender_id;
        }
        if (previewSender && data.sender_id) {
            previewSender.textContent = data.sender_id;
        }
    } catch (err) {
        console.warn('Could not fetch SMS balance:', err);
    }
}

async function fetchSmsLogs() {
    try {
        const res = await fetch('/api/sms/logs');
        if (!res.ok) return;
        const logs = await res.json();

        const countEl = document.getElementById('sms-total-dispatched');
        if (countEl) countEl.textContent = logs.length;

        const tbody = document.getElementById('sms-logs-table-body');
        if (!tbody) return;

        if (!logs || logs.length === 0) {
            tbody.innerHTML = '<tr><td colspan="9" class="text-center" style="color: var(--text-muted); padding: 1.5rem;">No SMS dispatches recorded yet. Launch your first test campaign!</td></tr>';
            return;
        }

        tbody.innerHTML = logs.map(l => {
            let statusBadge = '<span class="badge" style="background: rgba(37,211,102,0.15); color: #25D366; border: 1px solid rgba(37,211,102,0.3); font-size: 0.7rem;">DELIVERED</span>';
            if (l.status === 'simulated') {
                statusBadge = '<span class="badge" style="background: rgba(168,85,247,0.15); color: #c084fc; border: 1px solid rgba(168,85,247,0.3); font-size: 0.7rem;">SIMULATED</span>';
            } else if (l.status === 'failed') {
                statusBadge = `<span class="badge" style="background: rgba(239,68,68,0.15); color: #ef4444; border: 1px solid rgba(239,68,68,0.3); font-size: 0.7rem;" title="${escapeHtml(l.error_message || '')}">FAILED</span>`;
            }

            const snippet = (l.body || '').length > 60 ? (l.body || '').substring(0, 57) + '...' : (l.body || '');

            return `
                <tr>
                    <td style="color: var(--text-muted); font-size: 0.75rem;">#${l.id}</td>
                    <td style="font-weight: 600; color: #fff; font-size: 0.8rem;"><i class="fa-solid fa-phone" style="font-size: 0.7rem; color: #10b981; margin-right: 4px;"></i> ${escapeHtml(l.recipient_phone || '')}</td>
                    <td style="font-size: 0.8rem; color: #cbd5e1;">${escapeHtml(l.recipient_name || 'Student')}</td>
                    <td style="font-size: 0.78rem; color: #ff8c3a; font-weight: 600;">${escapeHtml(l.sender_id || 'TekTutors')}</td>
                    <td style="font-size: 0.76rem; color: #94a3b8; max-width: 240px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;" title="${escapeHtml(l.body || '')}">${escapeHtml(snippet)}</td>
                    <td style="font-size: 0.75rem; text-align: center;"><span style="background: rgba(56,189,248,0.15); color: #38bdf8; padding: 2px 6px; border-radius: 4px;">${l.segments || 1} Part</span></td>
                    <td style="font-size: 0.72rem; text-transform: uppercase; color: #cbd5e1;">${escapeHtml(l.provider || 'termii')}</td>
                    <td>${statusBadge}</td>
                    <td style="font-size: 0.73rem; color: var(--text-muted);">${escapeHtml(l.sent_at || '')}</td>
                </tr>
            `;
        }).join('');

    } catch (err) {
        console.warn('Could not fetch SMS logs:', err);
    }
}

function handleSmsAudienceChange() {
    const sel = document.getElementById('sms-target-audience');
    const customBox = document.getElementById('sms-custom-upload-box');
    if (sel && customBox) {
        customBox.style.display = (sel.value === 'custom') ? 'block' : 'none';
    }
}

function applySmsTemplate(type) {
    const tmpl = SMS_TEMPLATES[type];
    const bodyInput = document.getElementById('sms-body-input');
    if (tmpl && bodyInput) {
        bodyInput.value = tmpl;
        handleSmsBodyInput();
        if (typeof showToast === 'function') showToast(`Loaded "${type}" SMS template`, 'info');
    }
}

function insertSmsTag(tag) {
    const bodyInput = document.getElementById('sms-body-input');
    if (!bodyInput) return;
    const start = bodyInput.selectionStart || 0;
    const end = bodyInput.selectionEnd || 0;
    const val = bodyInput.value;
    bodyInput.value = val.substring(0, start) + tag + val.substring(end);
    bodyInput.focus();
    bodyInput.selectionStart = bodyInput.selectionEnd = start + tag.length;
    handleSmsBodyInput();
}

function handleSmsBodyInput() {
    const bodyInput = document.getElementById('sms-body-input');
    if (!bodyInput) return;
    const text = bodyInput.value;

    // Fast local character & segment calculation
    const isUnicode = /[^\u0000-\u007F]/.test(text.replace(/[\u20AC]/g, ''));
    const charLen = text.length;
    let parts = 1;
    let limit = isUnicode ? 70 : 160;
    let remaining = limit - charLen;

    if (!isUnicode) {
        if (charLen <= 160) {
            parts = 1;
            remaining = 160 - charLen;
        } else {
            parts = Math.ceil(charLen / 153);
            remaining = (parts * 153) - charLen;
        }
    } else {
        if (charLen <= 70) {
            parts = 1;
            remaining = 70 - charLen;
        } else {
            parts = Math.ceil(charLen / 67);
            remaining = (parts * 67) - charLen;
        }
    }

    const charCountEl = document.getElementById('sms-counter-chars');
    const limitEl = document.getElementById('sms-counter-limit');
    const partsEl = document.getElementById('sms-counter-parts');
    const encodingEl = document.getElementById('sms-counter-encoding');
    const remainingEl = document.getElementById('sms-remaining-notice');
    const bubbleEl = document.getElementById('sms-live-bubble-text');
    const senderInput = document.getElementById('sms-sender-id');
    const previewSender = document.getElementById('preview-sender-label');

    if (charCountEl) charCountEl.textContent = charLen;
    if (limitEl) limitEl.textContent = isUnicode ? (parts > 1 ? parts * 67 : 70) : (parts > 1 ? parts * 153 : 160);
    if (partsEl) partsEl.textContent = `${parts} SMS Part${parts > 1 ? 's' : ''}`;
    if (encodingEl) {
        encodingEl.textContent = isUnicode ? 'Unicode (UCS-2)' : 'GSM-7 (Standard)';
        encodingEl.style.color = isUnicode ? '#f59e0b' : '#34d399';
    }
    if (remainingEl) {
        remainingEl.textContent = `${remaining} characters left in part ${parts}`;
    }

    // Update handset simulator bubble with sample preview
    if (bubbleEl) {
        const preview = text
            .replace(/{name}/gi, 'Chinedu')
            .replace(/{course}/gi, 'Data Analytics & AI')
            .replace(/{phone}/gi, '+2348063584517');
        bubbleEl.textContent = preview || 'Type your message on the left to see the live handset preview...';
    }

    if (previewSender && senderInput && senderInput.value.trim()) {
        previewSender.textContent = senderInput.value.trim();
    }
}

function handleSmsCsvUpload(event) {
    const file = event.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = function(e) {
        const content = e.target.result;
        const lines = content.split(/\r?\n/);
        window.smsCustomRecipients = [];

        for (let i = 0; i < lines.length; i++) {
            const line = lines[i].trim();
            if (!line) continue;
            // Ignore header row if contains 'phone' or 'mobile'
            if (i === 0 && (line.toLowerCase().includes('phone') || line.toLowerCase().includes('mobile'))) continue;
            
            const cols = line.split(/[,\t]/);
            const rawPhone = cols[0] ? cols[0].replace(/["']/g, '').trim() : '';
            const rawName = cols[1] ? cols[1].replace(/["']/g, '').trim() : 'Student';
            const rawCourse = cols[2] ? cols[2].replace(/["']/g, '').trim() : 'Data Analytics';

            if (rawPhone.length >= 8) {
                window.smsCustomRecipients.push({
                    phone: rawPhone,
                    name: rawName,
                    course: rawCourse
                });
            }
        }

        const statsEl = document.getElementById('sms-custom-recipient-stats');
        if (statsEl) {
            statsEl.textContent = `✅ Successfully loaded ${window.smsCustomRecipients.length} phone numbers from ${file.name}`;
            statsEl.style.color = '#34d399';
        }
        if (typeof showToast === 'function') showToast(`Loaded ${window.smsCustomRecipients.length} recipients from CSV!`, 'success');
    };
    reader.readAsText(file);
}

function updateSmsRecipientCount() {
    const textarea = document.getElementById('sms-custom-phones-input');
    if (!textarea) return;
    const text = textarea.value.trim();
    if (!text) return;

    const tokens = text.split(/[\n,;]+/).map(t => t.trim()).filter(t => t.length >= 8);
    const statsEl = document.getElementById('sms-custom-recipient-stats');
    if (statsEl) {
        const total = (window.smsCustomRecipients?.length || 0) + tokens.length;
        statsEl.textContent = `${total} recipient phone numbers ready`;
    }
}

async function dispatchBulkSmsCampaign() {
    const audienceSel = document.getElementById('sms-target-audience');
    const bodyInput = document.getElementById('sms-body-input');
    const senderInput = document.getElementById('sms-sender-id');
    const channelSel = document.getElementById('sms-route-channel');
    const broadcastBtn = document.getElementById('btn-broadcast-sms');
    const resultBox = document.getElementById('sms-broadcast-result-box');
    const summaryText = document.getElementById('sms-broadcast-summary-text');
    const timestampEl = document.getElementById('sms-broadcast-timestamp');

    const message = bodyInput ? bodyInput.value.trim() : '';
    if (!message) {
        if (typeof showToast === 'function') showToast('Please write an SMS message body first.', 'error');
        bodyInput?.focus();
        return;
    }

    const audience = audienceSel ? audienceSel.value : 'qualified';
    const senderId = senderInput ? senderInput.value.trim() : 'TekTutors';
    const channel = channelSel ? channelSel.value : 'generic';

    let payload = {
        message: message,
        sender_id: senderId,
        channel: channel
    };

    if (audience === 'custom') {
        let customList = [...(window.smsCustomRecipients || [])];
        const manualText = document.getElementById('sms-custom-phones-input')?.value.trim() || '';
        if (manualText) {
            const manualTokens = manualText.split(/[\n,;]+/).map(t => t.trim()).filter(t => t.length >= 8);
            manualTokens.forEach(p => customList.push({ phone: p, name: 'Student', course: 'Data Analytics' }));
        }
        if (customList.length === 0) {
            if (typeof showToast === 'function') showToast('Please upload a CSV or paste recipient phone numbers.', 'error');
            return;
        }
        payload.recipients = customList;
    } else {
        payload.lead_status_filter = audience;
    }

    // Confirmation dialog
    if (!confirm(`Are you sure you want to broadcast this bulk SMS campaign via "${senderId}"?`)) {
        return;
    }

    try {
        if (broadcastBtn) {
            broadcastBtn.disabled = true;
            broadcastBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Dispatched to SMS Gateway...';
        }

        const res = await fetch('/api/sms/broadcast', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });

        const data = await res.json();
        if (!res.ok) {
            throw new Error(data.detail || 'Bulk SMS dispatch failed');
        }

        const summary = data.campaign_summary || {};
        const total = summary.total || 0;
        const delivered = summary.delivered || 0;
        const simulated = summary.simulated || 0;
        const failed = summary.failed || 0;

        if (resultBox) {
            resultBox.style.display = 'block';
            if (timestampEl) timestampEl.textContent = new Date().toLocaleTimeString();
            if (summaryText) {
                summaryText.innerHTML = `Dispatched to <strong>${total}</strong> recipients • <span style="color: #34d399;">${delivered} Delivered</span> • <span style="color: #c084fc;">${simulated} Simulated</span> ${failed > 0 ? `• <span style="color: #ef4444;">${failed} Failed</span>` : ''}`;
            }
        }

        if (typeof showToast === 'function') {
            showToast(`Bulk SMS broadcast completed! (${total} contacts processed)`, 'success');
        }

        fetchSmsBalance();
        fetchSmsLogs();

    } catch (err) {
        console.error('Error in bulk SMS broadcast:', err);
        if (typeof showToast === 'function') showToast(err.message || 'SMS broadcast failed', 'error');
    } finally {
        if (broadcastBtn) {
            broadcastBtn.disabled = false;
            broadcastBtn.innerHTML = '<i class="fa-solid fa-paper-plane"></i> Launch Bulk SMS Campaign';
        }
    }
}

function openQuickSingleSmsModal() {
    const modal = document.getElementById('quick-sms-modal');
    if (modal) {
        modal.style.display = 'flex';
        document.getElementById('quick-sms-phone')?.focus();
    }
}

function closeQuickSingleSmsModal() {
    const modal = document.getElementById('quick-sms-modal');
    if (modal) modal.style.display = 'none';
    const statusBox = document.getElementById('quick-sms-status');
    if (statusBox) statusBox.style.display = 'none';
}

async function handleQuickSingleSmsSubmit(event) {
    event.preventDefault();
    const phone = document.getElementById('quick-sms-phone')?.value.trim();
    const name = document.getElementById('quick-sms-name')?.value.trim() || 'Student';
    const sender = document.getElementById('quick-sms-sender')?.value.trim() || 'TekTutors';
    const message = document.getElementById('quick-sms-message')?.value.trim();
    const btn = document.getElementById('btn-send-quick-sms');
    const statusBox = document.getElementById('quick-sms-status');

    if (!phone || !message) {
        if (typeof showToast === 'function') showToast('Please enter both phone number and message.', 'error');
        return;
    }

    try {
        if (btn) {
            btn.disabled = true;
            btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Sending SMS...';
        }

        const res = await fetch('/api/sms/send-single', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                phone: phone,
                name: name,
                sender_id: sender,
                message: message
            })
        });

        const data = await res.json();
        if (!res.ok) throw new Error(data.detail || 'Single SMS failed');

        if (statusBox) {
            statusBox.style.display = 'block';
            statusBox.style.background = 'rgba(16,185,129,0.15)';
            statusBox.style.color = '#34d399';
            statusBox.style.border = '1px solid rgba(16,185,129,0.3)';
            statusBox.innerHTML = `✅ SMS successfully dispatched to ${escapeHtml(phone)} via ${escapeHtml(data.result?.provider || 'Termii')}!`;
        }

        if (typeof showToast === 'function') showToast('Test SMS sent successfully!', 'success');
        fetchSmsBalance();
        fetchSmsLogs();

        setTimeout(() => {
            closeQuickSingleSmsModal();
        }, 1500);

    } catch (err) {
        if (statusBox) {
            statusBox.style.display = 'block';
            statusBox.style.background = 'rgba(239,68,68,0.15)';
            statusBox.style.color = '#f87171';
            statusBox.style.border = '1px solid rgba(239,68,68,0.3)';
            statusBox.innerHTML = `❌ Error: ${escapeHtml(err.message)}`;
        }
        if (typeof showToast === 'function') showToast(err.message, 'error');
    } finally {
        if (btn) {
            btn.disabled = false;
            btn.innerHTML = '<i class="fa-solid fa-paper-plane"></i> Send Test SMS Now';
        }
    }
}





