"""
prompts.py
----------
All Gemini prompt templates for the ATS system.
Fixed: Added explicit JSON-only instruction guards and stricter output formatting.
"""


def get_resume_review_prompt(resume_text: str, job_description: str) -> str:
    """Prompt 1: Comprehensive ATS resume review with score."""
    return f"""You are an expert ATS (Applicant Tracking System) and professional resume reviewer with 15+ years of HR experience.

TASK: Analyze the resume against the job description and return a structured JSON response.

JOB DESCRIPTION:
{job_description}

RESUME TEXT:
{resume_text}

CRITICAL INSTRUCTION: Return ONLY a raw JSON object. No markdown, no ```json fences, no extra text before or after.
The JSON must follow this exact structure:
{{
    "ats_score": <integer 0-100>,
    "resume_summary": "<2-3 sentence professional summary of the candidate>",
    "strengths": ["<strength 1>", "<strength 2>", "<strength 3>", "<strength 4>", "<strength 5>"],
    "weaknesses": ["<weakness 1>", "<weakness 2>", "<weakness 3>"],
    "overall_verdict": "<1-2 sentence overall assessment>"
}}

Base the ATS score on: keyword match (40%), skills alignment (30%), experience relevance (20%), formatting quality (10%).
"""


def get_missing_keywords_prompt(resume_text: str, job_description: str) -> str:
    """Prompt 2: Missing keywords and skills gap analysis."""
    return f"""You are an expert ATS keyword analyzer. Compare the resume to the job description and identify gaps.

JOB DESCRIPTION:
{job_description}

RESUME TEXT:
{resume_text}

CRITICAL INSTRUCTION: Return ONLY a raw JSON object. No markdown, no ```json fences, no extra text.
{{
    "missing_keywords": ["<up to 15 missing keywords/skills>"],
    "present_keywords": ["<up to 15 keywords found in resume>"],
    "critical_missing": ["<top 3 most important missing skills>"],
    "keyword_match_percentage": <integer 0-100>
}}

Focus on: technical skills, tools, certifications, domain knowledge, role-specific terminology.
"""


def get_technical_skills_prompt(resume_text: str) -> str:
    """Prompt 3: Extract and categorize all technical skills."""
    return f"""You are a technical recruiter and skills extractor. Analyze the resume and extract all technical skills.

RESUME TEXT:
{resume_text}

CRITICAL INSTRUCTION: Return ONLY a raw JSON object. No markdown, no ```json fences, no extra text.
{{
    "programming_languages": ["<language 1>", "<language 2>"],
    "frameworks_libraries": ["<framework 1>", "<framework 2>"],
    "databases": ["<db 1>", "<db 2>"],
    "cloud_devops": ["<tool 1>", "<tool 2>"],
    "ai_ml_tools": ["<tool 1>", "<tool 2>"],
    "soft_skills": ["<skill 1>", "<skill 2>"],
    "certifications": ["<cert 1>", "<cert 2>"],
    "other_tools": ["<tool 1>", "<tool 2>"]
}}

Return empty arrays [] for categories with no skills found. Never omit a key.
"""


def get_improvement_suggestions_prompt(resume_text: str, job_description: str) -> str:
    """Prompt 4: Actionable improvement suggestions."""
    return f"""You are a professional career coach and resume expert. Provide specific, actionable advice.

JOB DESCRIPTION:
{job_description}

RESUME TEXT:
{resume_text}

CRITICAL INSTRUCTION: Return ONLY a raw JSON object. No markdown, no ```json fences, no extra text.
{{
    "immediate_actions": [
        {{"action": "<action title>", "detail": "<specific steps to take>"}},
        {{"action": "<action title>", "detail": "<specific steps to take>"}},
        {{"action": "<action title>", "detail": "<specific steps to take>"}}
    ],
    "skills_to_learn": [
        {{"skill": "<skill name>", "reason": "<why it matters for this role>", "resource": "<recommended learning resource>"}},
        {{"skill": "<skill name>", "reason": "<why it matters for this role>", "resource": "<recommended learning resource>"}},
        {{"skill": "<skill name>", "reason": "<why it matters for this role>", "resource": "<recommended learning resource>"}}
    ],
    "resume_formatting_tips": ["<tip 1>", "<tip 2>", "<tip 3>"],
    "career_path_suggestion": "<1-2 sentences about career trajectory>"
}}
"""


def get_interview_questions_prompt(resume_text: str, job_description: str) -> str:
    """Prompt 5: Generate likely interview questions with tips."""
    return f"""You are a senior technical interviewer. Generate questions based on the candidate's resume and job description.

JOB DESCRIPTION:
{job_description}

RESUME TEXT:
{resume_text}

CRITICAL INSTRUCTION: Return ONLY a raw JSON object. No markdown, no ```json fences, no extra text.
{{
    "technical_questions": [
        {{"question": "<question>", "difficulty": "Easy|Medium|Hard", "tip": "<how to answer well>"}},
        {{"question": "<question>", "difficulty": "Easy|Medium|Hard", "tip": "<how to answer well>"}},
        {{"question": "<question>", "difficulty": "Easy|Medium|Hard", "tip": "<how to answer well>"}},
        {{"question": "<question>", "difficulty": "Easy|Medium|Hard", "tip": "<how to answer well>"}},
        {{"question": "<question>", "difficulty": "Easy|Medium|Hard", "tip": "<how to answer well>"}}
    ],
    "behavioral_questions": [
        {{"question": "<behavioral question>", "framework": "STAR"}},
        {{"question": "<behavioral question>", "framework": "STAR"}},
        {{"question": "<behavioral question>", "framework": "STAR"}}
    ],
    "questions_to_ask_interviewer": ["<smart question 1>", "<smart question 2>", "<smart question 3>"]
}}
"""


def get_unified_analysis_prompt(resume_text: str, job_description: str) -> str:
    """Unified prompt: Performs full ATS analysis in 1 fast API call."""
    return f"""You are an expert ATS (Applicant Tracking System), senior technical recruiter, and career advisor with 15+ years of experience.

TASK: Thoroughly analyze the candidate's resume against the target job description and return a comprehensive, structured JSON report.

JOB DESCRIPTION:
{job_description}

RESUME TEXT:
{resume_text}

CRITICAL INSTRUCTION: Return ONLY a raw JSON object. Do NOT include markdown blocks, code fences (no ```), or explanatory text before/after.

The JSON MUST strictly follow this exact structure:
{{
    "review": {{
        "ats_score": <integer 0-100>,
        "resume_summary": "<2-3 sentence summary of candidate background>",
        "strengths": ["<strength 1>", "<strength 2>", "<strength 3>", "<strength 4>", "<strength 5>"],
        "weaknesses": ["<weakness 1>", "<weakness 2>", "<weakness 3>"],
        "overall_verdict": "<1-2 sentence overall verdict>"
    }},
    "keywords": {{
        "missing_keywords": ["<up to 15 missing keywords/skills>"],
        "present_keywords": ["<up to 15 present keywords/skills>"],
        "critical_missing": ["<top 3 most vital missing skills>"],
        "keyword_match_percentage": <integer 0-100>
    }},
    "skills": {{
        "programming_languages": ["<lang 1>", "<lang 2>"],
        "frameworks_libraries": ["<framework 1>", "<framework 2>"],
        "databases": ["<db 1>", "<db 2>"],
        "cloud_devops": ["<tool 1>", "<tool 2>"],
        "ai_ml_tools": ["<tool 1>", "<tool 2>"],
        "soft_skills": ["<skill 1>", "<skill 2>"],
        "certifications": ["<cert 1>", "<cert 2>"],
        "other_tools": ["<tool 1>", "<tool 2>"]
    }},
    "improvements": {{
        "immediate_actions": [
            {{"action": "<action title>", "detail": "<specific actionable advice>"}},
            {{"action": "<action title>", "detail": "<specific actionable advice>"}},
            {{"action": "<action title>", "detail": "<specific actionable advice>"}}
        ],
        "skills_to_learn": [
            {{"skill": "<skill>", "reason": "<why needed>", "resource": "<recommended resource>"}},
            {{"skill": "<skill>", "reason": "<why needed>", "resource": "<recommended resource>"}},
            {{"skill": "<skill>", "reason": "<why needed>", "resource": "<recommended resource>"}}
        ],
        "resume_formatting_tips": ["<tip 1>", "<tip 2>", "<tip 3>"],
        "career_path_suggestion": "<1-2 sentence career path advice>"
    }},
    "interview": {{
        "technical_questions": [
            {{"question": "<question>", "difficulty": "Easy|Medium|Hard", "tip": "<answering strategy>"}},
            {{"question": "<question>", "difficulty": "Easy|Medium|Hard", "tip": "<answering strategy>"}},
            {{"question": "<question>", "difficulty": "Easy|Medium|Hard", "tip": "<answering strategy>"}}
        ],
        "behavioral_questions": [
            {{"question": "<question>", "framework": "STAR"}},
            {{"question": "<question>", "framework": "STAR"}}
        ],
        "questions_to_ask_interviewer": ["<question 1>", "<question 2>", "<question 3>"]
    }}
}}
"""
