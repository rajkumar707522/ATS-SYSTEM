/**
 * script.js — ATS System Frontend
 * Compatible with FastAPI backend & GitHub Pages
 */

document.addEventListener('DOMContentLoaded', () => {
    // ── Element refs ──────────────────────────────────────────────
    const form            = document.getElementById('analyze-form');
    const fileInput       = document.getElementById('resume-file');
    const fileNameDisplay = document.getElementById('file-name-display');
    const dropZone        = document.getElementById('file-drop-zone');
    const submitBtn       = document.getElementById('analyze-btn');
    const btnText         = submitBtn.querySelector('.btn-text');
    const spinner         = submitBtn.querySelector('.spinner');
    const inputSection    = document.getElementById('input-section');
    const loadingSection  = document.getElementById('loading-section');
    const dashboard       = document.getElementById('results-dashboard');
    const errorMsg        = document.getElementById('error-message');
    const loadingSteps    = document.getElementById('loading-steps');
    const downloadBtn     = document.getElementById('download-btn');
    const analyzeAgainBtn = document.getElementById('analyze-again-btn');

    // API Modal & Status refs
    const apiModal        = document.getElementById('api-modal');
    const configApiBtn    = document.getElementById('config-api-btn');
    const closeModalBtn   = document.getElementById('close-modal-btn');
    const saveApiBtn      = document.getElementById('save-api-btn');
    const apiUrlInput     = document.getElementById('api-url-input');
    const apiStatusDot    = document.getElementById('api-status-dot');
    const apiStatusText   = document.getElementById('api-status-text');

    // Store report text for download
    let currentReportText = '';

    // ── API Base URL Helper ────────────────────────────────────────
    function getApiBaseUrl() {
        const saved = localStorage.getItem('ATS_BACKEND_URL');
        if (saved && saved.trim()) return saved.trim().replace(/\/+$/, '');
        if (window.BACKEND_URL) return window.BACKEND_URL.trim().replace(/\/+$/, '');
        if (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1' || window.location.port === '8000') {
            return '';
        }
        return 'http://localhost:8000';
    }

    async function checkApiHealth() {
        const baseUrl = getApiBaseUrl();
        const displayUrl = baseUrl || 'http://localhost:8000';
        if (apiStatusText) apiStatusText.textContent = `Backend: ${displayUrl}`;
        
        try {
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 4000);
            const res = await fetch(`${baseUrl}/api/health`, { method: 'GET', signal: controller.signal });
            clearTimeout(timeoutId);
            if (res.ok) {
                if (apiStatusDot) apiStatusDot.className = 'status-dot online';
                if (apiStatusText) apiStatusText.textContent = `Online: ${displayUrl}`;
                return true;
            }
        } catch (e) {}

        if (apiStatusDot) apiStatusDot.className = 'status-dot';
        if (apiStatusText) apiStatusText.textContent = `Offline: ${displayUrl}`;
        return false;
    }

    // Modal controls
    if (configApiBtn) {
        configApiBtn.addEventListener('click', () => {
            if (apiUrlInput) apiUrlInput.value = getApiBaseUrl() || 'http://localhost:8000';
            if (apiModal) apiModal.classList.remove('hidden');
        });
    }
    if (closeModalBtn) {
        closeModalBtn.addEventListener('click', () => {
            if (apiModal) apiModal.classList.add('hidden');
        });
    }
    if (saveApiBtn) {
        saveApiBtn.addEventListener('click', async () => {
            const val = apiUrlInput.value.trim();
            if (val) {
                localStorage.setItem('ATS_BACKEND_URL', val);
            } else {
                localStorage.removeItem('ATS_BACKEND_URL');
            }
            if (apiModal) apiModal.classList.add('hidden');
            await checkApiHealth();
        });
    }

    // Check health on start
    checkApiHealth();

    // ── Drag-and-Drop ─────────────────────────────────────────────
    ['dragenter', 'dragover', 'dragleave', 'drop'].forEach(evt =>
        dropZone.addEventListener(evt, e => { e.preventDefault(); e.stopPropagation(); })
    );
    ['dragenter', 'dragover'].forEach(evt =>
        dropZone.addEventListener(evt, () => dropZone.classList.add('drag-over'))
    );
    ['dragleave', 'drop'].forEach(evt =>
        dropZone.addEventListener(evt, () => dropZone.classList.remove('drag-over'))
    );

    dropZone.addEventListener('drop', e => {
        const files = e.dataTransfer.files;
        if (files.length) {
            if (!files[0].name.toLowerCase().endsWith('.pdf')) {
                showError('Only PDF files are accepted.');
                return;
            }
            fileInput.files = files;
            updateFileName();
        }
    });

    fileInput.addEventListener('change', updateFileName);

    function updateFileName() {
        if (fileInput.files.length > 0) {
            const name = fileInput.files[0].name;
            if (!name.toLowerCase().endsWith('.pdf')) {
                showError('Only PDF files are accepted.');
                fileInput.value = '';
                fileNameDisplay.textContent = 'Click to upload or drag and drop your PDF';
                fileNameDisplay.style.color = '';
                return;
            }
            const sizeMB = (fileInput.files[0].size / 1024 / 1024).toFixed(1);
            fileNameDisplay.textContent = `📄 ${name} (${sizeMB} MB)`;
            fileNameDisplay.style.color = '#a0a8ff';
            hideError();
        }
    }

    // ── Tabs ──────────────────────────────────────────────────────
    const tabBtns  = document.querySelectorAll('.tab-btn');
    const tabPanes = document.querySelectorAll('.tab-pane');

    tabBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            tabBtns.forEach(b => b.classList.remove('active'));
            tabPanes.forEach(p => p.classList.add('hidden'));
            btn.classList.add('active');
            document.getElementById(btn.dataset.tab).classList.remove('hidden');
        });
    });

    // ── Analyze Again button ──────────────────────────────────────
    if (analyzeAgainBtn) {
        analyzeAgainBtn.addEventListener('click', () => {
            dashboard.classList.add('hidden');
            inputSection.classList.remove('hidden');
            // Reset file input
            fileInput.value = '';
            fileNameDisplay.textContent = 'Click to upload or drag and drop your PDF';
            fileNameDisplay.style.color = '';
            // Reset first tab
            tabBtns.forEach((b, i) => b.classList.toggle('active', i === 0));
            tabPanes.forEach((p, i) => p.classList.toggle('hidden', i !== 0));
            window.scrollTo({ top: 0, behavior: 'smooth' });
        });
    }

    // ── Download Report ───────────────────────────────────────────
    if (downloadBtn) {
        downloadBtn.addEventListener('click', async () => {
            if (!currentReportText) {
                showError('No report available to download.');
                return;
            }
            try {
                const apiBase = getApiBaseUrl();

                const response = await fetch(`${apiBase}/api/download-report`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        report_text: currentReportText,
                        filename: 'ats_analysis_report.txt',
                    }),
                });
                if (!response.ok) throw new Error('Download failed.');
                const blob = await response.blob();
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = 'ats_analysis_report.txt';
                document.body.appendChild(a);
                a.click();
                document.body.removeChild(a);
                URL.revokeObjectURL(url);
            } catch (err) {
                // Fallback: client-side download
                const blob = new Blob([currentReportText], { type: 'text/plain' });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = 'ats_analysis_report.txt';
                document.body.appendChild(a);
                a.click();
                document.body.removeChild(a);
                URL.revokeObjectURL(url);
            }
        });
    }

    // ── Loading steps animation ───────────────────────────────────
    const LOADING_MESSAGES = [
        '📄 Extracting resume text...',
        '🔍 Calculating ATS score...',
        '🔑 Analyzing keyword gaps...',
        '🛠️ Mapping technical skills...',
        '🚀 Generating improvement tips...',
        '🎤 Preparing interview questions...',
        '📊 Compiling your report...',
    ];
    let loadingInterval = null;

    function startLoadingAnimation() {
        let step = 0;
        if (loadingSteps) {
            loadingSteps.textContent = LOADING_MESSAGES[0];
            loadingInterval = setInterval(() => {
                step = (step + 1) % LOADING_MESSAGES.length;
                loadingSteps.textContent = LOADING_MESSAGES[step];
            }, 2200);
        }
    }

    function stopLoadingAnimation() {
        if (loadingInterval) {
            clearInterval(loadingInterval);
            loadingInterval = null;
        }
    }

    // ── Form Submit ───────────────────────────────────────────────
    form.addEventListener('submit', async e => {
        e.preventDefault();
        hideError();

        const jd = document.getElementById('job-description').value.trim();
        if (jd.length < 50) {
            showError('Job description must be at least 50 characters.');
            return;
        }
        if (!fileInput.files.length) {
            showError('Please upload a PDF resume.');
            return;
        }

        // UI: show loading
        inputSection.classList.add('hidden');
        dashboard.classList.add('hidden');
        loadingSection.classList.remove('hidden');
        setButtonLoading(true);
        startLoadingAnimation();

        try {
            const formData = new FormData(form);
            const apiBase = getApiBaseUrl();

            const response = await fetch(`${apiBase}/api/analyze`, {
                method: 'POST',
                body: formData,
            }).catch(() => {
                throw new Error('Could not connect to Python backend server. Please ensure "python main.py" is running locally at http://localhost:8000 or deploy your backend on Render.');
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.detail || 'Analysis failed. Please try again.');
            }

            // Store report for download
            currentReportText = data.report_text || '';

            stopLoadingAnimation();
            loadingSection.classList.add('hidden');

            renderResults(data.results, data.metadata, data.errors);

            dashboard.classList.remove('hidden');

            // Re-trigger animations
            dashboard.querySelectorAll('.slide-up').forEach(el => {
                el.style.animation = 'none';
                void el.offsetHeight; // force reflow
                el.style.animation = '';
            });

            window.scrollTo({ top: dashboard.offsetTop - 20, behavior: 'smooth' });

        } catch (err) {
            stopLoadingAnimation();
            loadingSection.classList.add('hidden');
            inputSection.classList.remove('hidden');
            showError(err.message || 'An unexpected error occurred.');
        } finally {
            setButtonLoading(false);
        }
    });

    // ── Render Results ────────────────────────────────────────────
    function renderResults(results, metadata, errors) {
        // Partial error warnings
        if (errors && Object.keys(errors).length > 0) {
            const failedSections = Object.keys(errors).join(', ');
            showError(`⚠️ Some sections had issues (${failedSections}) but the rest loaded successfully.`, 'warning');
        }

        // Score
        const review = results.review || {};
        let score = parseInt(review.ats_score, 10);
        if (isNaN(score)) score = 0;
        score = Math.max(0, Math.min(100, score));

        const scoreText   = document.getElementById('score-text');
        const circlePath  = document.getElementById('score-circle-path');
        const scoreLabel  = document.getElementById('score-label');

        scoreText.textContent = '0%';
        circlePath.style.strokeDasharray = '0, 100';

        // Animate score counter
        const duration = 1200;
        const startTime = performance.now();
        function animateScore(now) {
            const elapsed = now - startTime;
            const progress = Math.min(elapsed / duration, 1);
            const eased = 1 - Math.pow(1 - progress, 3); // ease-out cubic
            const current = Math.round(eased * score);
            scoreText.textContent = current + '%';
            circlePath.style.strokeDasharray = `${eased * score}, 100`;
            if (progress < 1) requestAnimationFrame(animateScore);
        }
        requestAnimationFrame(animateScore);

        // Score color + label
        if (score >= 80) {
            circlePath.style.stroke = '#00C851';
            scoreLabel.textContent = 'Excellent Match 🏆';
            scoreLabel.style.color = '#00C851';
        } else if (score >= 60) {
            circlePath.style.stroke = '#ffbb33';
            scoreLabel.textContent = 'Good Match ✅';
            scoreLabel.style.color = '#ffbb33';
        } else if (score >= 40) {
            circlePath.style.stroke = '#FF8800';
            scoreLabel.textContent = 'Fair Match ⚠️';
            scoreLabel.style.color = '#FF8800';
        } else {
            circlePath.style.stroke = '#ff4444';
            scoreLabel.textContent = 'Poor Match ❌';
            scoreLabel.style.color = '#ff4444';
        }

        // Metadata badge
        if (metadata) {
            const metaBadge = document.getElementById('file-meta');
            if (metaBadge) {
                metaBadge.textContent = `${metadata.file_name} · ${metadata.pages} page(s) · ${metadata.file_size_kb} KB`;
            }
        }

        // Summary
        setText('resume-summary', review.resume_summary || 'N/A');
        setText('overall-verdict', review.overall_verdict || 'N/A');
        populateList('strengths-list', review.strengths || [], '✓ ');
        populateList('weaknesses-list', review.weaknesses || [], '✗ ');

        // Keywords
        const kw = results.keywords || {};
        let kwPct = parseInt(kw.keyword_match_percentage, 10);
        if (isNaN(kwPct)) kwPct = 0;
        setText('kw-match-text', kwPct + '%');
        populateBadges('critical-missing', kw.critical_missing || [], 'badge orange');
        populateBadges('missing-keywords', kw.missing_keywords || [], 'badge red');
        populateBadges('present-keywords', kw.present_keywords || [], 'badge green');

        // Skills
        const skillsData = results.skills || {};
        const skillsContainer = document.getElementById('skills-grid-container');
        skillsContainer.innerHTML = '';
        const categoryMap = {
            '💻 Programming':     'programming_languages',
            '🔧 Frameworks':      'frameworks_libraries',
            '🗄️ Databases':        'databases',
            '☁️ Cloud/DevOps':     'cloud_devops',
            '🤖 AI/ML Tools':     'ai_ml_tools',
            '🌟 Soft Skills':     'soft_skills',
            '📜 Certifications':  'certifications',
            '🛠️ Other Tools':      'other_tools',
        };
        let hasSkills = false;
        for (const [title, key] of Object.entries(categoryMap)) {
            const items = skillsData[key];
            if (items && items.length > 0) {
                hasSkills = true;
                const catDiv = document.createElement('div');
                catDiv.className = 'skill-category';
                catDiv.innerHTML = `<h5>${title}</h5><div class="badge-container"></div>`;
                const bc = catDiv.querySelector('.badge-container');
                items.forEach(s => {
                    const span = document.createElement('span');
                    span.className = 'badge purple';
                    span.textContent = s;
                    bc.appendChild(span);
                });
                skillsContainer.appendChild(catDiv);
            }
        }
        if (!hasSkills) {
            skillsContainer.innerHTML = '<p style="color:#888">No skills detected.</p>';
        }

        // Improvements
        const imp = results.improvements || {};
        const immediateContainer = document.getElementById('immediate-actions');
        immediateContainer.innerHTML = '';
        (imp.immediate_actions || []).forEach(item => {
            if (typeof item !== 'object') return;
            const div = document.createElement('div');
            div.className = 'action-item';
            div.innerHTML = `
                <div class="action-title">► ${escapeHtml(item.action || '')}</div>
                <div class="action-detail">${escapeHtml(item.detail || '')}</div>`;
            immediateContainer.appendChild(div);
        });

        const learnContainer = document.getElementById('skills-to-learn');
        learnContainer.innerHTML = '';
        (imp.skills_to_learn || []).forEach(item => {
            if (typeof item !== 'object') return;
            const div = document.createElement('div');
            div.className = 'action-item';
            div.innerHTML = `
                <div class="action-title">🎯 ${escapeHtml(item.skill || '')}</div>
                <div class="action-detail">
                    <b>Why:</b> ${escapeHtml(item.reason || '')}<br>
                    <b>Resource:</b> ${escapeHtml(item.resource || '')}
                </div>`;
            learnContainer.appendChild(div);
        });

        const formTipsContainer = document.getElementById('formatting-tips');
        if (formTipsContainer) {
            formTipsContainer.innerHTML = '';
            (imp.resume_formatting_tips || []).forEach(tip => {
                const li = document.createElement('li');
                li.textContent = tip;
                formTipsContainer.appendChild(li);
            });
        }

        setText('career-path-text', imp.career_path_suggestion || '');

        // Interview
        const intv = results.interview || {};
        const techContainer = document.getElementById('technical-questions');
        techContainer.innerHTML = '';
        (intv.technical_questions || []).forEach((q, i) => {
            if (typeof q !== 'object') return;
            const diffClass = {Easy: 'green', Medium: 'orange', Hard: 'red'}[q.difficulty] || 'purple';
            const div = document.createElement('div');
            div.className = 'question-item';
            div.innerHTML = `
                <div class="action-title">
                    Q${i + 1}: ${escapeHtml(q.question || '')}
                    <span class="badge ${diffClass}" style="font-size:0.7rem;margin-left:6px">${escapeHtml(q.difficulty || '')}</span>
                </div>
                <div class="action-detail">💡 <b>Tip:</b> ${escapeHtml(q.tip || '')}</div>`;
            techContainer.appendChild(div);
        });

        const behavContainer = document.getElementById('behavioral-questions');
        behavContainer.innerHTML = '';
        (intv.behavioral_questions || []).forEach((q, i) => {
            if (typeof q !== 'object') return;
            const div = document.createElement('div');
            div.className = 'question-item';
            div.innerHTML = `
                <div class="action-title">B${i + 1}: ${escapeHtml(q.question || '')}</div>
                <div class="action-detail">Framework: <span style="color:#a0a8ff">${escapeHtml(q.framework || 'STAR')}</span></div>`;
            behavContainer.appendChild(div);
        });

        const askContainer = document.getElementById('questions-to-ask');
        if (askContainer) {
            askContainer.innerHTML = '';
            (intv.questions_to_ask_interviewer || []).forEach(q => {
                const li = document.createElement('li');
                li.textContent = q;
                askContainer.appendChild(li);
            });
        }
    }

    // ── Helpers ───────────────────────────────────────────────────
    function setText(id, text) {
        const el = document.getElementById(id);
        if (el) el.textContent = text;
    }

    function populateList(id, items, prefix = '') {
        const el = document.getElementById(id);
        if (!el) return;
        el.innerHTML = '';
        items.forEach(item => {
            const li = document.createElement('li');
            li.textContent = prefix + item;
            el.appendChild(li);
        });
    }

    function populateBadges(id, items, className) {
        const el = document.getElementById(id);
        if (!el) return;
        el.innerHTML = '';
        items.forEach(item => {
            const span = document.createElement('span');
            span.className = className;
            span.textContent = item;
            el.appendChild(span);
        });
    }

    function escapeHtml(str) {
        return String(str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    }

    function showError(msg, type = 'error') {
        errorMsg.textContent = (type === 'error' ? '❌ ' : '⚠️ ') + msg;
        errorMsg.className = `error-msg ${type === 'warning' ? 'warning-msg' : ''}`;
        errorMsg.classList.remove('hidden');
    }

    function hideError() {
        errorMsg.classList.add('hidden');
    }

    function setButtonLoading(isLoading) {
        submitBtn.disabled = isLoading;
        btnText.textContent = isLoading ? 'Analyzing...' : '🚀 Analyze Resume with AI';
        spinner.classList.toggle('hidden', !isLoading);
    }
});
