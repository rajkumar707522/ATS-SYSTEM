/**
 * script.js — ATS System Frontend (Fully Client-Side)
 * ─────────────────────────────────────────────────────
 * • PDF text extraction: PDF.js (runs in browser, no server needed)
 * • AI analysis: Groq API called directly via fetch()
 * • No Python backend required — works on GitHub Pages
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

    // Modal & Status refs
    const apiModal      = document.getElementById('api-modal');
    const configApiBtn  = document.getElementById('config-api-btn');
    const closeModalBtn = document.getElementById('close-modal-btn');
    const saveApiBtn    = document.getElementById('save-api-btn');
    const clearApiBtn   = document.getElementById('clear-api-btn');
    const apiKeyInput   = document.getElementById('api-key-input');
    const apiStatusDot  = document.getElementById('api-status-dot');
    const apiStatusText = document.getElementById('api-status-text');

    let currentReportText = '';

    // ── PDF.js Worker ─────────────────────────────────────────────
    if (typeof pdfjsLib !== 'undefined') {
        pdfjsLib.GlobalWorkerOptions.workerSrc =
            'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
    }

    // ── API Key Helpers ───────────────────────────────────────────
    function getApiKey() {
        return localStorage.getItem('GROQ_API_KEY') || '';
    }

    function updateApiStatus() {
        const key = getApiKey();
        if (key && key.trim().startsWith('gsk_')) {
            apiStatusDot.className = 'status-dot online';
            apiStatusText.textContent = 'Groq API: Ready ✓';
        } else if (key && key.trim().length > 0) {
            apiStatusDot.className = 'status-dot online';
            apiStatusText.textContent = 'Groq API: Key Set';
        } else {
            apiStatusDot.className = 'status-dot';
            apiStatusText.textContent = 'Groq API Key: Not Set';
        }
    }

    updateApiStatus();

    // ── Modal Controls ────────────────────────────────────────────
    configApiBtn?.addEventListener('click', () => {
        if (apiKeyInput) apiKeyInput.value = getApiKey();
        apiModal?.classList.remove('hidden');
    });

    closeModalBtn?.addEventListener('click', () => {
        apiModal?.classList.add('hidden');
    });

    apiModal?.addEventListener('click', (e) => {
        if (e.target === apiModal) apiModal.classList.add('hidden');
    });

    saveApiBtn?.addEventListener('click', () => {
        const val = apiKeyInput?.value.trim() || '';
        if (val) {
            localStorage.setItem('GROQ_API_KEY', val);
            hideError();
        } else {
            localStorage.removeItem('GROQ_API_KEY');
        }
        apiModal?.classList.add('hidden');
        updateApiStatus();
    });


    clearApiBtn?.addEventListener('click', () => {
        localStorage.removeItem('GROQ_API_KEY');
        if (apiKeyInput) apiKeyInput.value = '';
        apiModal?.classList.add('hidden');
        updateApiStatus();
    });

    // ── PDF Text Extraction (PDF.js) ──────────────────────────────
    async function extractTextFromPdf(file) {
        if (typeof pdfjsLib === 'undefined') {
            throw new Error('PDF.js failed to load. Please check your internet connection and refresh the page.');
        }

        const arrayBuffer = await file.arrayBuffer();
        let pdf;
        try {
            pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
        } catch (e) {
            // Fallback for browsers with worker restrictions
            pdf = await pdfjsLib.getDocument({ data: arrayBuffer, disableWorker: true }).promise;
        }

        const pageTexts = [];
        for (let i = 1; i <= pdf.numPages; i++) {
            const page = await pdf.getPage(i);
            const content = await page.getTextContent();
            const text = content.items.map(item => item.str).join(' ');
            if (text.trim()) pageTexts.push(text.trim());
        }

        return {
            text: pageTexts.join('\n\n'),
            pages: pdf.numPages,
            fileName: file.name,
            fileSizeKb: Math.round(file.size / 1024 * 10) / 10,
        };
    }

    // ── Groq API Direct Call ──────────────────────────────────────
    const GROQ_MODELS = [
        'llama-3.3-70b-versatile',
        'llama-3.1-8b-instant',
        'llama-3.2-3b-preview',
    ];

    async function callGroq(prompt, apiKey) {
        let lastError = null;

        for (const model of GROQ_MODELS) {
            try {
                const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'Authorization': `Bearer ${apiKey}`,
                    },
                    body: JSON.stringify({
                        model,
                        messages: [
                            {
                                role: 'system',
                                content: 'You are a highly accurate JSON-only assistant. ' +
                                    'You MUST respond with ONLY a valid JSON object. ' +
                                    'No markdown, no code fences, no explanation. ' +
                                    'Only raw JSON that starts with { and ends with }.',
                            },
                            { role: 'user', content: prompt },
                        ],
                        temperature: 0.2,
                        max_tokens: 4096,
                    }),
                });

                if (res.status === 401) {
                    throw new Error('Invalid Groq API key. Click ⚙️ Set API Key to enter a key from another Groq account.');
                }
                if (res.status === 429) {
                    const errJson = await res.json().catch(() => ({}));
                    const msg = errJson.error?.message || ('Rate limit hit on ' + model);
                    lastError = new Error('QUOTA_EXCEEDED: ' + msg);
                    continue; // Try next model
                }
                if (!res.ok) {
                    const errJson = await res.json().catch(() => ({}));
                    const errMsg = errJson.error?.message || `HTTP ${res.status}`;
                    if (errMsg.toLowerCase().includes('quota') || errMsg.toLowerCase().includes('rate')) {
                        throw new Error('QUOTA_EXCEEDED: ' + errMsg);
                    }
                    lastError = new Error(errMsg);
                    continue;
                }

                const data = await res.json();
                const rawText = data.choices?.[0]?.message?.content?.trim();
                if (!rawText) throw new Error('Empty response from ' + model);

                return parseGroqJson(rawText);

            } catch (err) {
                if (err.message.includes('Invalid Groq API key') || err.message.includes('QUOTA_EXCEEDED')) throw err;
                lastError = err;
            }
        }

        if (lastError && (lastError.message.includes('QUOTA_EXCEEDED') || lastError.message.toLowerCase().includes('rate limit') || lastError.message.toLowerCase().includes('quota'))) {
            throw new Error(
                '⚠️ Groq API Quota / Rate Limit Reached! Your Groq API key has exceeded its free limit. ' +
                'Click ⚙️ Set API Key above to paste a key from another Groq account (or click ⚡ Try Demo Mode).'
            );
        }

        throw lastError || new Error('All Groq models failed. Please try again.');
    }


    function parseGroqJson(raw) {
        if (!raw) throw new Error('Empty response from AI.');
        let text = raw.trim();

        // Strip ```json ... ``` or ``` ... ``` fences
        text = text.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();

        try {
            const parsed = JSON.parse(text);
            if (typeof parsed === 'object' && parsed !== null) return parsed;
        } catch (_) {}

        // Fallback: extract first complete {...} block
        const s = text.indexOf('{');
        const e = text.lastIndexOf('}') + 1;
        if (s !== -1 && e > s) {
            try {
                const parsed = JSON.parse(text.slice(s, e));
                if (typeof parsed === 'object' && parsed !== null) return parsed;
            } catch (_) {}
        }
        throw new Error('Could not parse JSON response from Groq.');
    }

    // ── Unified Fast Single Prompt ────────────────────────────────
    function promptUnified(resume, jd) {
        return `You are an expert ATS (Applicant Tracking System), senior recruiter, and resume advisor.

TASK: Perform a complete analysis of the candidate's resume against the job description and return a comprehensive structured JSON response.

JOB DESCRIPTION:
${jd}

RESUME TEXT:
${resume}

CRITICAL INSTRUCTION: Return ONLY a raw JSON object. No markdown, no \`\`\`json fences, no extra text.
The JSON must follow this exact structure:
{
    "review": {
        "ats_score": 80,
        "resume_summary": "2-3 sentence professional summary of candidate",
        "strengths": ["strength 1", "strength 2", "strength 3", "strength 4", "strength 5"],
        "weaknesses": ["weakness 1", "weakness 2", "weakness 3"],
        "overall_verdict": "1-2 sentence overall verdict"
    },
    "keywords": {
        "missing_keywords": ["missing skill 1", "missing skill 2"],
        "present_keywords": ["present skill 1", "present skill 2"],
        "critical_missing": ["critical missing skill 1", "critical missing skill 2"],
        "keyword_match_percentage": 75
    },
    "skills": {
        "programming_languages": ["Language 1"],
        "frameworks_libraries": ["Framework 1"],
        "databases": ["Database 1"],
        "cloud_devops": ["Tool 1"],
        "ai_ml_tools": ["Tool 1"],
        "soft_skills": ["Skill 1"],
        "certifications": ["Cert 1"],
        "other_tools": ["Tool 1"]
    },
    "improvements": {
        "immediate_actions": [
            {"action": "Action 1 Title", "detail": "Specific actionable steps"}
        ],
        "skills_to_learn": [
            {"skill": "Skill Name", "reason": "Why needed", "resource": "Learning resource"}
        ],
        "resume_formatting_tips": ["Tip 1", "Tip 2"],
        "career_path_suggestion": "1-2 sentences on career trajectory"
    },
    "interview": {
        "technical_questions": [
            {"question": "Question text", "difficulty": "Medium", "tip": "Answering strategy"}
        ],
        "behavioral_questions": [
            {"question": "Question text", "framework": "STAR"}
        ],
        "questions_to_ask_interviewer": ["Question 1"]
    }
}`;
    }

    // ── AI Prompts (Individual fallbacks) ──────────

    function promptReview(resume, jd) {
        return `You are an expert ATS (Applicant Tracking System) and professional resume reviewer with 15+ years of HR experience.

TASK: Analyze the resume against the job description and return a structured JSON response.

JOB DESCRIPTION:
${jd}

RESUME TEXT:
${resume}

CRITICAL INSTRUCTION: Return ONLY a raw JSON object. No markdown, no \`\`\`json fences, no extra text before or after.
The JSON must follow this exact structure:
{
    "ats_score": <integer 0-100>,
    "resume_summary": "<2-3 sentence professional summary of the candidate>",
    "strengths": ["<strength 1>", "<strength 2>", "<strength 3>", "<strength 4>", "<strength 5>"],
    "weaknesses": ["<weakness 1>", "<weakness 2>", "<weakness 3>"],
    "overall_verdict": "<1-2 sentence overall assessment>"
}

Base the ATS score on: keyword match (40%), skills alignment (30%), experience relevance (20%), formatting quality (10%).`;
    }

    function promptKeywords(resume, jd) {
        return `You are an expert ATS keyword analyzer. Compare the resume to the job description and identify gaps.

JOB DESCRIPTION:
${jd}

RESUME TEXT:
${resume}

CRITICAL INSTRUCTION: Return ONLY a raw JSON object. No markdown, no \`\`\`json fences, no extra text.
{
    "missing_keywords": ["<up to 15 missing keywords/skills>"],
    "present_keywords": ["<up to 15 keywords found in resume>"],
    "critical_missing": ["<top 3 most important missing skills>"],
    "keyword_match_percentage": <integer 0-100>
}

Focus on: technical skills, tools, certifications, domain knowledge, role-specific terminology.`;
    }

    function promptSkills(resume) {
        return `You are a technical recruiter and skills extractor. Analyze the resume and extract all technical skills.

RESUME TEXT:
${resume}

CRITICAL INSTRUCTION: Return ONLY a raw JSON object. No markdown, no \`\`\`json fences, no extra text.
{
    "programming_languages": ["<language 1>", "<language 2>"],
    "frameworks_libraries": ["<framework 1>", "<framework 2>"],
    "databases": ["<db 1>", "<db 2>"],
    "cloud_devops": ["<tool 1>", "<tool 2>"],
    "ai_ml_tools": ["<tool 1>", "<tool 2>"],
    "soft_skills": ["<skill 1>", "<skill 2>"],
    "certifications": ["<cert 1>", "<cert 2>"],
    "other_tools": ["<tool 1>", "<tool 2>"]
}

Return empty arrays [] for categories with no skills found. Never omit a key.`;
    }

    function promptImprovements(resume, jd) {
        return `You are a professional career coach and resume expert. Provide specific, actionable advice.

JOB DESCRIPTION:
${jd}

RESUME TEXT:
${resume}

CRITICAL INSTRUCTION: Return ONLY a raw JSON object. No markdown, no \`\`\`json fences, no extra text.
{
    "immediate_actions": [
        {"action": "<action title>", "detail": "<specific steps to take>"},
        {"action": "<action title>", "detail": "<specific steps to take>"},
        {"action": "<action title>", "detail": "<specific steps to take>"}
    ],
    "skills_to_learn": [
        {"skill": "<skill name>", "reason": "<why it matters for this role>", "resource": "<recommended learning resource>"},
        {"skill": "<skill name>", "reason": "<why it matters for this role>", "resource": "<recommended learning resource>"},
        {"skill": "<skill name>", "reason": "<why it matters for this role>", "resource": "<recommended learning resource>"}
    ],
    "resume_formatting_tips": ["<tip 1>", "<tip 2>", "<tip 3>"],
    "career_path_suggestion": "<1-2 sentences about career trajectory>"
}`;
    }

    function promptInterview(resume, jd) {
        return `You are a senior technical interviewer. Generate questions based on the candidate's resume and job description.

JOB DESCRIPTION:
${jd}

RESUME TEXT:
${resume}

CRITICAL INSTRUCTION: Return ONLY a raw JSON object. No markdown, no \`\`\`json fences, no extra text.
{
    "technical_questions": [
        {"question": "<question>", "difficulty": "Easy|Medium|Hard", "tip": "<how to answer well>"},
        {"question": "<question>", "difficulty": "Easy|Medium|Hard", "tip": "<how to answer well>"},
        {"question": "<question>", "difficulty": "Easy|Medium|Hard", "tip": "<how to answer well>"},
        {"question": "<question>", "difficulty": "Easy|Medium|Hard", "tip": "<how to answer well>"},
        {"question": "<question>", "difficulty": "Easy|Medium|Hard", "tip": "<how to answer well>"}
    ],
    "behavioral_questions": [
        {"question": "<behavioral question>", "framework": "STAR"},
        {"question": "<behavioral question>", "framework": "STAR"},
        {"question": "<behavioral question>", "framework": "STAR"}
    ],
    "questions_to_ask_interviewer": ["<smart question 1>", "<smart question 2>", "<smart question 3>"]
}`;
    }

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

    // ── Analyze Again ─────────────────────────────────────────────
    analyzeAgainBtn?.addEventListener('click', () => {
        dashboard.classList.add('hidden');
        inputSection.classList.remove('hidden');
        fileInput.value = '';
        fileNameDisplay.textContent = 'Click to upload or drag and drop your PDF';
        fileNameDisplay.style.color = '';
        tabBtns.forEach((b, i) => b.classList.toggle('active', i === 0));
        tabPanes.forEach((p, i) => p.classList.toggle('hidden', i !== 0));
        window.scrollTo({ top: 0, behavior: 'smooth' });
    });

    // ── Download Report (client-side Blob) ────────────────────────
    downloadBtn?.addEventListener('click', () => {
        if (!currentReportText) {
            showError('No report available to download.');
            return;
        }
        const blob = new Blob([currentReportText], { type: 'text/plain;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'ats_analysis_report.txt';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    });

    // ── Loading Animation ─────────────────────────────────────────
    const LOADING_MSGS = [
        '📄 Extracting PDF text in browser...',
        '🔍 Calculating ATS score with Groq AI...',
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
            loadingSteps.textContent = LOADING_MSGS[0];
            loadingInterval = setInterval(() => {
                step = (step + 1) % LOADING_MSGS.length;
                loadingSteps.textContent = LOADING_MSGS[step];
            }, 2500);
        }
    }

    function stopLoadingAnimation() {
        clearInterval(loadingInterval);
        loadingInterval = null;
    }

    // ── Test API Key & Demo Mode Listeners ────────────────────────
    const testApiBtn    = document.getElementById('test-api-btn');
    const apiTestStatus = document.getElementById('api-test-status');
    const demoBtn       = document.getElementById('demo-btn');
    const demoModalBtn  = document.getElementById('demo-modal-btn');

    testApiBtn?.addEventListener('click', async () => {
        const key = apiKeyInput?.value.trim() || getApiKey();
        if (!key) {
            if (apiTestStatus) {
                apiTestStatus.textContent = '❌ Please enter an API key first.';
                apiTestStatus.style.color = '#ff8888';
                apiTestStatus.classList.remove('hidden');
            }
            return;
        }

        if (apiTestStatus) {
            apiTestStatus.textContent = '⏳ Testing connection to Groq API...';
            apiTestStatus.style.color = '#a0a8ff';
            apiTestStatus.classList.remove('hidden');
        }

        try {
            const result = await callGroq('Return ONLY this JSON with no extra text: {"status": "ok"}', key);
            if (result && result.status === 'ok') {
                if (apiTestStatus) {
                    apiTestStatus.textContent = '✅ API Key is valid and working!';
                    apiTestStatus.style.color = '#00C851';
                }
            } else {
                throw new Error('Unexpected API response format.');
            }
        } catch (err) {
            if (apiTestStatus) {
                apiTestStatus.textContent = '❌ Key test failed: ' + err.message;
                apiTestStatus.style.color = '#ff8888';
            }
        }
    });

    const SAMPLE_DEMO_DATA = {
        review: {
            ats_score: 82,
            resume_summary: "Experienced Senior Full-Stack Engineer with strong background in Python, JavaScript, and cloud architectures. Demonstrates proven ability to build scalable REST APIs and modern reactive frontends.",
            strengths: [
                "Strong mastery of core backend technologies (Python, FastAPI, SQL)",
                "Solid experience with modern frontend frameworks and responsive UI design",
                "Proven track record of deploying applications with Docker and AWS",
                "Clean project architecture and automated testing coverage",
                "Clear, quantifiable achievement metrics on past projects"
            ],
            weaknesses: [
                "Limited explicit mention of GraphQL and CI/CD workflow automation",
                "Could add more details on system architecture performance tuning",
                "Kubernetes and orchestration tools are not explicitly listed"
            ],
            overall_verdict: "Strong candidate for Senior Full-Stack and Backend roles. Minor resume tuning to emphasize cloud DevOps will further boost match score."
        },
        keywords: {
            missing_keywords: ["Kubernetes", "GraphQL", "CI/CD Pipelines", "Terraform", "Redis", "Kafka", "Microservices"],
            present_keywords: ["Python", "FastAPI", "React", "JavaScript", "AWS", "Docker", "SQL", "Git", "REST APIs", "HTML/CSS"],
            critical_missing: ["Kubernetes", "GraphQL", "CI/CD Pipelines"],
            keyword_match_percentage: 78
        },
        skills: {
            programming_languages: ["Python", "JavaScript", "TypeScript", "SQL", "HTML/CSS"],
            frameworks_libraries: ["FastAPI", "React", "Node.js", "Express", "TailwindCSS"],
            databases: ["PostgreSQL", "MySQL", "SQLite", "MongoDB"],
            cloud_devops: ["AWS (S3, EC2)", "Docker", "Git", "Linux", "Nginx"],
            ai_ml_tools: ["Groq API", "OpenAI API", "PyTorch basics"],
            soft_skills: ["Problem Solving", "Team Leadership", "Agile/Scrum", "Code Review"],
            certifications: ["AWS Certified Developer - Associate"],
            other_tools: ["Postman", "VS Code", "GitHub Actions"]
        },
        improvements: {
            immediate_actions: [
                { action: "Highlight CI/CD Experience", detail: "Add a bullet point under your main software engineer role showing experience with GitHub Actions or Jenkins." },
                { action: "Quantify Achievements", detail: "Include numerical impact metrics (e.g., 'Reduced API response times by 35% using database query indexing')." },
                { action: "Integrate Key Missing Skills", detail: "Naturally incorporate Kubernetes, GraphQL, or caching concepts into past project descriptions." }
            ],
            skills_to_learn: [
                { skill: "Kubernetes (k8s)", reason: "Required by 70% of senior backend job descriptions.", resource: "Kubernetes Docs & FreeCodeCamp k8s Tutorial" },
                { skill: "GraphQL", reason: "Highly valued for modern frontend-backend API contracts.", resource: "HowToGraphQL.com" }
            ],
            resume_formatting_tips: [
                "Use a clean, single-column layout for optimal ATS parser reading.",
                "Ensure action verbs start every accomplishment bullet point.",
                "Keep file format as text-based PDF to avoid image-parsing issues."
            ],
            career_path_suggestion: "You are well-positioned for Lead Developer / Staff Engineer roles after expanding cloud orchestration skills."
        },
        interview: {
            technical_questions: [
                { question: "How do FastAPI's async endpoints differ from traditional synchronous WSGI applications?", difficulty: "Medium", tip: "Explain event loop non-blocking I/O vs thread workers." },
                { question: "How would you optimize slow SQL queries in a high-concurrency production database?", difficulty: "Hard", tip: "Discuss EXPLAIN ANALYZE, indexing strategies, connection pooling, and caching." },
                { question: "Explain how Docker container networking works between containerized services.", difficulty: "Medium", tip: "Mention bridge networks, DNS service resolution, and docker-compose networks." }
            ],
            behavioral_questions: [
                { question: "Describe a situation where a critical API crashed in production and how you diagnosed and resolved it.", framework: "STAR" },
                { question: "Tell me about a time you had a technical disagreement with a team member on architecture design.", framework: "STAR" }
            ],
            questions_to_ask_interviewer: [
                "What does the current deployment pipeline look like for backend microservices?",
                "How does the engineering team handle technical debt and refactoring velocity?",
                "What are the highest-priority initiatives for this engineering team in the next quarter?"
            ]
        }
    };

    function runDemoMode() {
        hideError();
        apiModal?.classList.add('hidden');

        document.getElementById('job-description').value =
            "We are looking for a Senior Software Engineer with Python, React, JavaScript, AWS, FastAPI, Docker, and SQL experience to join our engineering team. Responsibilities include building scalable REST APIs, optimizing database queries, and leading key technical initiatives.";

        fileNameDisplay.textContent = '📄 Senior_Software_Engineer_Resume.pdf (Sample Demo)';
        fileNameDisplay.style.color = '#a0a8ff';

        inputSection.classList.add('hidden');
        dashboard.classList.add('hidden');
        loadingSection.classList.remove('hidden');
        startLoadingAnimation();

        setTimeout(() => {
            stopLoadingAnimation();
            loadingSection.classList.add('hidden');

            const meta = {
                file_name: 'Senior_Software_Engineer_Resume.pdf',
                pages: 2,
                file_size_kb: 145.8,
            };

            currentReportText = buildTextReport(
                document.getElementById('job-description').value,
                SAMPLE_DEMO_DATA,
                meta
            );

            renderResults(SAMPLE_DEMO_DATA, meta, null);
            dashboard.classList.remove('hidden');

            dashboard.querySelectorAll('.slide-up').forEach(el => {
                el.style.animation = 'none';
                void el.offsetHeight;
                el.style.animation = '';
            });

            window.scrollTo({ top: dashboard.offsetTop - 20, behavior: 'smooth' });
        }, 1200);
    }

    demoBtn?.addEventListener('click', runDemoMode);
    demoModalBtn?.addEventListener('click', runDemoMode);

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

        const apiKey = getApiKey();
        if (!apiKey) {
            showError('Please set your Groq API key first — click ⚙️ Set API Key above. Get a free key at console.groq.com');
            // Auto-open modal
            apiModal?.classList.remove('hidden');
            return;
        }

        // UI: show loading
        inputSection.classList.add('hidden');
        dashboard.classList.add('hidden');
        loadingSection.classList.remove('hidden');
        setButtonLoading(true);
        startLoadingAnimation();

        try {
            // ── Step 1: Extract PDF text with PDF.js ──────────────
            const pdfData = await extractTextFromPdf(fileInput.files[0]);

            if (!pdfData.text || pdfData.text.trim().length < 100) {
                throw new Error(
                    'Could not extract sufficient text from this PDF. ' +
                    'It may be a scanned/image-based PDF. Please use a text-based PDF.'
                );
            }

            // ── Step 2: Single Fast Unified Groq API Call ────────
            let results = {};
            let errors  = {};

            try {
                const unifiedResponse = await callGroq(promptUnified(pdfData.text, jd), apiKey);
                if (unifiedResponse && typeof unifiedResponse === 'object') {
                    results = {
                        review:       unifiedResponse.review       || {},
                        keywords:     unifiedResponse.keywords     || {},
                        skills:       unifiedResponse.skills       || {},
                        improvements: unifiedResponse.improvements || {},
                        interview:    unifiedResponse.interview    || {},
                    };
                }
            } catch (err) {
                errors.unified = err.message;
                if (err.message.includes('Invalid Groq API key')) throw err;
            }

            // Fallback: If unified call missed review, call promptReview directly
            if (!results.review || Object.keys(results.review).length === 0) {
                try {
                    results.review = await callGroq(promptReview(pdfData.text, jd), apiKey);
                } catch (err) {
                    errors.review = err.message;
                    if (err.message.includes('Invalid Groq API key')) throw err;
                }
            }

            if (!results.review || Object.keys(results.review).length === 0) {
                const detail = errors.unified || errors.review || 'Unknown API error.';
                throw new Error(`AI analysis failed: ${detail}`);
            }

            const metadata = {
                file_name:    pdfData.fileName,
                pages:        pdfData.pages,
                file_size_kb: pdfData.fileSizeKb,
            };

            currentReportText = buildTextReport(jd, results, metadata);

            stopLoadingAnimation();
            loadingSection.classList.add('hidden');

            renderResults(results, metadata, errors);
            dashboard.classList.remove('hidden');

            // Re-trigger slide-up animations
            dashboard.querySelectorAll('.slide-up').forEach(el => {
                el.style.animation = 'none';
                void el.offsetHeight;
                el.style.animation = '';
            });

            window.scrollTo({ top: dashboard.offsetTop - 20, behavior: 'smooth' });

        } catch (err) {
            stopLoadingAnimation();
            loadingSection.classList.add('hidden');
            inputSection.classList.remove('hidden');
            const msg = err.message || 'An unexpected error occurred.';
            showError(msg);

            // Auto-open modal on API key or quota/rate limit errors so user can paste new key from another account
            if (msg.includes('Quota') || msg.includes('Rate Limit') || msg.includes('API key') || msg.includes('QUOTA_EXCEEDED')) {
                setTimeout(() => {
                    apiModal?.classList.remove('hidden');
                    if (apiKeyInput) {
                        apiKeyInput.value = '';
                        apiKeyInput.placeholder = 'Paste your new gsk_xxxxxxxx key from another Groq account';
                        apiKeyInput.focus();
                    }
                }, 500);
            }
        } finally {
            setButtonLoading(false);
        }
    });


    // ── Text Report Builder ───────────────────────────────────────
    function buildTextReport(jd, results, meta) {
        const now    = new Date().toLocaleString('en-US', { dateStyle: 'long', timeStyle: 'short' });
        const review = results.review       || {};
        const kw     = results.keywords     || {};
        const skills = results.skills       || {};
        const imp    = results.improvements || {};
        const intv   = results.interview    || {};

        const score = Math.min(100, Math.max(0, parseInt(review.ats_score, 10) || 0));
        const label = score >= 80 ? '🟢 Excellent Match' : score >= 60 ? '🟡 Good Match' : score >= 40 ? '🟠 Fair Match' : '🔴 Poor Match';
        const sep70  = '='.repeat(70);
        const dash40 = '-'.repeat(40);

        const join = (arr) => (arr || []).join(', ') || 'None detected';

        const lines = [
            sep70,
            '           ATS RESUME ANALYSIS REPORT',
            '           Powered by Groq AI (Llama 3) · Client-Side',
            sep70,
            `Generated On  : ${now}`,
            `Resume File   : ${meta.file_name || 'N/A'}`,
            `Pages         : ${meta.pages || 'N/A'}`,
            `File Size     : ${meta.file_size_kb || 'N/A'} KB`,
            '',
            '─'.repeat(70),
            `  ATS SCORE: ${score}/100  |  ${label}`,
            '─'.repeat(70),
            '',
            '📋 RESUME SUMMARY', dash40,
            review.resume_summary || 'N/A',
            '',
            '💡 OVERALL VERDICT', dash40,
            review.overall_verdict || 'N/A',
            '',
            '✅ STRENGTHS', dash40,
            ...(review.strengths || []).map((s, i) => `  ${i + 1}. ${s}`),
            '',
            '⚠️  WEAKNESSES', dash40,
            ...(review.weaknesses || []).map((w, i) => `  ${i + 1}. ${w}`),
            '',
            '🔑 KEYWORD ANALYSIS', dash40,
            `Keyword Match : ${kw.keyword_match_percentage || 0}%`,
            '',
            'MISSING KEYWORDS:',
            ...(kw.missing_keywords || []).map(k => `  ✗ ${k}`),
            '',
            'CRITICAL MISSING:',
            ...(kw.critical_missing || []).map(k => `  ⚡ ${k}`),
            '',
            'PRESENT KEYWORDS:',
            ...(kw.present_keywords || []).map(k => `  ✓ ${k}`),
            '',
            '🛠️  TECHNICAL SKILLS DETECTED', dash40,
            `Programming   : ${join(skills.programming_languages)}`,
            `Frameworks    : ${join(skills.frameworks_libraries)}`,
            `Databases     : ${join(skills.databases)}`,
            `Cloud/DevOps  : ${join(skills.cloud_devops)}`,
            `AI/ML Tools   : ${join(skills.ai_ml_tools)}`,
            `Soft Skills   : ${join(skills.soft_skills)}`,
            `Certifications: ${join(skills.certifications)}`,
            `Other Tools   : ${join(skills.other_tools)}`,
            '',
            '🚀 IMPROVEMENT SUGGESTIONS', dash40,
            'IMMEDIATE ACTIONS:',
            ...(imp.immediate_actions || []).map(it => `  ► ${it.action || ''}: ${it.detail || ''}`),
            '',
            'SKILLS TO LEARN:',
            ...(imp.skills_to_learn || []).map(it => `  • ${it.skill || ''} — ${it.reason || ''} | Resource: ${it.resource || ''}`),
            '',
            'FORMATTING TIPS:',
            ...(imp.resume_formatting_tips || []).map(t => `  → ${t}`),
            ...(imp.career_path_suggestion ? ['', `CAREER PATH: ${imp.career_path_suggestion}`] : []),
            '',
            '🎤 INTERVIEW PREPARATION', dash40,
            'TECHNICAL QUESTIONS:',
            ...(intv.technical_questions || []).flatMap((q, i) => [
                `  Q${i+1} [${q.difficulty || ''}]: ${q.question || ''}`,
                `      Tip: ${q.tip || ''}`,
                '',
            ]),
            'BEHAVIORAL QUESTIONS (STAR Method):',
            ...(intv.behavioral_questions || []).map((q, i) => `  B${i+1}: ${q.question || ''}  [${q.framework || 'STAR'}]`),
            '',
            'QUESTIONS TO ASK INTERVIEWER:',
            ...(intv.questions_to_ask_interviewer || []).map(q => `  ? ${q}`),
            '',
            sep70,
            '  Report generated by ATS System | Powered by Groq AI (Llama 3)',
            sep70,
        ];

        return lines.join('\n');
    }

    // ── Render Results ────────────────────────────────────────────
    function renderResults(results, metadata, errors) {
        if (errors && Object.keys(errors).length > 0) {
            showError(`⚠️ Some sections had issues (${Object.keys(errors).join(', ')}) but the rest loaded.`, 'warning');
        }

        const review = results.review || {};
        let score = parseInt(review.ats_score, 10) || 0;
        score = Math.max(0, Math.min(100, score));

        const scoreText  = document.getElementById('score-text');
        const circlePath = document.getElementById('score-circle-path');
        const scoreLabel = document.getElementById('score-label');

        scoreText.textContent = '0%';
        circlePath.style.strokeDasharray = '0, 100';

        // Animate score counter
        const startTime = performance.now();
        (function animateScore(now) {
            const progress = Math.min((now - startTime) / 1200, 1);
            const eased    = 1 - Math.pow(1 - progress, 3);
            const current  = Math.round(eased * score);
            scoreText.textContent = current + '%';
            circlePath.style.strokeDasharray = `${eased * score}, 100`;
            if (progress < 1) requestAnimationFrame(animateScore);
        })(startTime);

        // Score color
        const [color, label] = score >= 80 ? ['#00C851', 'Excellent Match 🏆']
                             : score >= 60 ? ['#ffbb33', 'Good Match ✅']
                             : score >= 40 ? ['#FF8800', 'Fair Match ⚠️']
                             :               ['#ff4444', 'Poor Match ❌'];
        circlePath.style.stroke = color;
        scoreLabel.textContent  = label;
        scoreLabel.style.color  = color;

        // Metadata badge
        if (metadata) {
            const badge = document.getElementById('file-meta');
            if (badge) badge.textContent = `${metadata.file_name} · ${metadata.pages} page(s) · ${metadata.file_size_kb} KB`;
        }

        // Summary
        setText('resume-summary', review.resume_summary || 'N/A');
        setText('overall-verdict', review.overall_verdict || 'N/A');
        populateList('strengths-list', review.strengths || [], '✓ ');
        populateList('weaknesses-list', review.weaknesses || [], '✗ ');

        // Keywords
        const kw = results.keywords || {};
        setText('kw-match-text', (parseInt(kw.keyword_match_percentage, 10) || 0) + '%');
        populateBadges('critical-missing', kw.critical_missing || [], 'badge orange');
        populateBadges('missing-keywords', kw.missing_keywords  || [], 'badge red');
        populateBadges('present-keywords', kw.present_keywords  || [], 'badge green');

        // Skills
        const skillsData = results.skills || {};
        const sc = document.getElementById('skills-grid-container');
        sc.innerHTML = '';
        const catMap = {
            '💻 Programming':    'programming_languages',
            '🔧 Frameworks':     'frameworks_libraries',
            '🗄️ Databases':       'databases',
            '☁️ Cloud/DevOps':    'cloud_devops',
            '🤖 AI/ML Tools':    'ai_ml_tools',
            '🌟 Soft Skills':    'soft_skills',
            '📜 Certifications': 'certifications',
            '🛠️ Other Tools':     'other_tools',
        };
        let hasSkills = false;
        for (const [title, key] of Object.entries(catMap)) {
            const items = skillsData[key];
            if (items && items.length > 0) {
                hasSkills = true;
                const div = document.createElement('div');
                div.className = 'skill-category';
                div.innerHTML = `<h5>${title}</h5><div class="badge-container"></div>`;
                const bc = div.querySelector('.badge-container');
                items.forEach(s => {
                    const span = document.createElement('span');
                    span.className = 'badge purple';
                    span.textContent = s;
                    bc.appendChild(span);
                });
                sc.appendChild(div);
            }
        }
        if (!hasSkills) sc.innerHTML = '<p style="color:#888">No skills detected.</p>';

        // Improvements
        const imp = results.improvements || {};
        renderActionItems('immediate-actions', imp.immediate_actions || [], item =>
            `<div class="action-title">► ${escapeHtml(item.action || '')}</div>
             <div class="action-detail">${escapeHtml(item.detail || '')}</div>`
        );
        renderActionItems('skills-to-learn', imp.skills_to_learn || [], item =>
            `<div class="action-title">🎯 ${escapeHtml(item.skill || '')}</div>
             <div class="action-detail"><b>Why:</b> ${escapeHtml(item.reason || '')}<br><b>Resource:</b> ${escapeHtml(item.resource || '')}</div>`
        );
        populateList('formatting-tips', imp.resume_formatting_tips || []);
        setText('career-path-text', imp.career_path_suggestion || '');

        // Interview
        const intv = results.interview || {};
        const tc = document.getElementById('technical-questions');
        tc.innerHTML = '';
        (intv.technical_questions || []).forEach((q, i) => {
            if (typeof q !== 'object') return;
            const diffClass = { Easy: 'green', Medium: 'orange', Hard: 'red' }[q.difficulty] || 'purple';
            const div = document.createElement('div');
            div.className = 'question-item';
            div.innerHTML = `
                <div class="action-title">
                    Q${i + 1}: ${escapeHtml(q.question || '')}
                    <span class="badge ${diffClass}" style="font-size:0.7rem;margin-left:6px">${escapeHtml(q.difficulty || '')}</span>
                </div>
                <div class="action-detail">💡 <b>Tip:</b> ${escapeHtml(q.tip || '')}</div>`;
            tc.appendChild(div);
        });

        const bc2 = document.getElementById('behavioral-questions');
        bc2.innerHTML = '';
        (intv.behavioral_questions || []).forEach((q, i) => {
            if (typeof q !== 'object') return;
            const div = document.createElement('div');
            div.className = 'question-item';
            div.innerHTML = `
                <div class="action-title">B${i + 1}: ${escapeHtml(q.question || '')}</div>
                <div class="action-detail">Framework: <span style="color:#a0a8ff">${escapeHtml(q.framework || 'STAR')}</span></div>`;
            bc2.appendChild(div);
        });

        populateList('questions-to-ask', intv.questions_to_ask_interviewer || []);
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

    function renderActionItems(id, items, htmlFn) {
        const el = document.getElementById(id);
        if (!el) return;
        el.innerHTML = '';
        items.forEach(item => {
            if (typeof item !== 'object') return;
            const div = document.createElement('div');
            div.className = 'action-item';
            div.innerHTML = htmlFn(item);
            el.appendChild(div);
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
