"""
ats_calculator.py
-----------------
Helper functions for ATS scoring, color mapping,
report generation, and data formatting.
"""

from datetime import datetime


def get_score_color(score: int) -> str:
    """Return a hex color for a given ATS score (0-100)."""
    if score >= 80:
        return "#00C851"   # Green  — Excellent
    elif score >= 60:
        return "#ffbb33"   # Amber  — Good
    elif score >= 40:
        return "#FF8800"   # Orange — Fair
    else:
        return "#ff4444"   # Red    — Poor


def get_score_label(score: int) -> str:
    """Return a human-readable label for an ATS score."""
    if score >= 80:
        return "🟢 Excellent Match"
    elif score >= 60:
        return "🟡 Good Match"
    elif score >= 40:
        return "🟠 Fair Match"
    else:
        return "🔴 Poor Match"


def get_score_emoji(score: int) -> str:
    """Return an emoji for a given ATS score."""
    if score >= 80:
        return "🏆"
    elif score >= 60:
        return "✅"
    elif score >= 40:
        return "⚠️"
    else:
        return "❌"


def format_skills_list(skills: list) -> str:
    """Format a list of skills as a comma-separated string."""
    if not skills:
        return "None detected"
    return ", ".join(str(s) for s in skills if s)


def generate_text_report(
    job_description: str,
    resume_text: str,
    review_data: dict,
    keywords_data: dict,
    skills_data: dict,
    improvements_data: dict,
    interview_data: dict,
    pdf_metadata: dict,
) -> str:
    """
    Generate a comprehensive plain-text ATS analysis report for download.

    Args:
        All analysis result dicts from Gemini and metadata.

    Returns:
        Formatted plain-text report string.
    """
    now = datetime.now().strftime("%B %d, %Y at %I:%M %p")
    ats_score = review_data.get("ats_score", 0)
    # Guard: ensure score is an integer
    try:
        ats_score = int(ats_score)
    except (ValueError, TypeError):
        ats_score = 0

    score_label = get_score_label(ats_score)

    lines = [
        "=" * 70,
        "           ATS RESUME ANALYSIS REPORT",
        "           Powered by Groq AI (Llama 3)",
        "=" * 70,
        f"Generated On  : {now}",
        f"Resume File   : {pdf_metadata.get('file_name', 'N/A')}",
        f"Pages         : {pdf_metadata.get('pages', 'N/A')}",
        f"File Size     : {pdf_metadata.get('file_size_kb', 'N/A')} KB",
        "",
        "─" * 70,
        f"  ATS SCORE: {ats_score}/100  |  {score_label}",
        "─" * 70,
        "",
        "📋 RESUME SUMMARY",
        "-" * 40,
        review_data.get("resume_summary", "N/A"),
        "",
        "💡 OVERALL VERDICT",
        "-" * 40,
        review_data.get("overall_verdict", "N/A"),
        "",
        "✅ STRENGTHS",
        "-" * 40,
    ]

    for i, s in enumerate(review_data.get("strengths", []), 1):
        lines.append(f"  {i}. {s}")

    lines += [
        "",
        "⚠️  WEAKNESSES",
        "-" * 40,
    ]
    for i, w in enumerate(review_data.get("weaknesses", []), 1):
        lines.append(f"  {i}. {w}")

    kw_pct = keywords_data.get("keyword_match_percentage", 0)
    try:
        kw_pct = int(kw_pct)
    except (ValueError, TypeError):
        kw_pct = 0

    lines += [
        "",
        "🔑 KEYWORD ANALYSIS",
        "-" * 40,
        f"Keyword Match : {kw_pct}%",
        "",
        "MISSING KEYWORDS:",
    ]
    for kw in keywords_data.get("missing_keywords", []):
        lines.append(f"  ✗ {kw}")

    lines += ["", "CRITICAL MISSING:"]
    for kw in keywords_data.get("critical_missing", []):
        lines.append(f"  ⚡ {kw}")

    lines += ["", "PRESENT KEYWORDS:"]
    for kw in keywords_data.get("present_keywords", []):
        lines.append(f"  ✓ {kw}")

    lines += [
        "",
        "🛠️  TECHNICAL SKILLS DETECTED",
        "-" * 40,
        f"Programming   : {format_skills_list(skills_data.get('programming_languages', []))}",
        f"Frameworks    : {format_skills_list(skills_data.get('frameworks_libraries', []))}",
        f"Databases     : {format_skills_list(skills_data.get('databases', []))}",
        f"Cloud/DevOps  : {format_skills_list(skills_data.get('cloud_devops', []))}",
        f"AI/ML Tools   : {format_skills_list(skills_data.get('ai_ml_tools', []))}",
        f"Soft Skills   : {format_skills_list(skills_data.get('soft_skills', []))}",
        f"Certifications: {format_skills_list(skills_data.get('certifications', []))}",
        f"Other Tools   : {format_skills_list(skills_data.get('other_tools', []))}",
        "",
        "🚀 IMPROVEMENT SUGGESTIONS",
        "-" * 40,
        "IMMEDIATE ACTIONS:",
    ]

    for item in improvements_data.get("immediate_actions", []):
        action = item.get("action", "") if isinstance(item, dict) else str(item)
        detail = item.get("detail", "") if isinstance(item, dict) else ""
        lines.append(f"  ► {action}: {detail}")

    lines += ["", "SKILLS TO LEARN:"]
    for item in improvements_data.get("skills_to_learn", []):
        if isinstance(item, dict):
            lines.append(
                f"  • {item.get('skill', '')} — {item.get('reason', '')} | Resource: {item.get('resource', '')}"
            )

    lines += ["", "FORMATTING TIPS:"]
    for tip in improvements_data.get("resume_formatting_tips", []):
        lines.append(f"  → {tip}")

    career = improvements_data.get("career_path_suggestion", "")
    if career:
        lines += ["", f"CAREER PATH: {career}"]

    lines += [
        "",
        "🎤 INTERVIEW PREPARATION",
        "-" * 40,
        "TECHNICAL QUESTIONS:",
    ]

    for i, q in enumerate(interview_data.get("technical_questions", []), 1):
        if isinstance(q, dict):
            lines.append(f"  Q{i} [{q.get('difficulty', '')}]: {q.get('question', '')}")
            lines.append(f"      Tip: {q.get('tip', '')}")
            lines.append("")

    lines += ["BEHAVIORAL QUESTIONS (Use STAR Method):"]
    for i, q in enumerate(interview_data.get("behavioral_questions", []), 1):
        if isinstance(q, dict):
            lines.append(f"  B{i}: {q.get('question', '')}  [{q.get('framework', 'STAR')}]")

    lines += [
        "",
        "QUESTIONS TO ASK YOUR INTERVIEWER:",
    ]
    for q in interview_data.get("questions_to_ask_interviewer", []):
        lines.append(f"  ? {q}")

    lines += [
        "",
        "=" * 70,
        "  Report generated by ATS System | Powered by Groq AI (Llama 3)",
        "=" * 70,
    ]

    return "\n".join(lines)
