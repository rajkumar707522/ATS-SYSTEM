"""
main.py
-------
FastAPI backend for ATS System.
Fixed bugs:
  - pdf_reader now receives raw bytes (not BytesIO), fixing the .name AttributeError
  - get_pdf_metadata receives bytes + filename separately
  - Added /api/download-report POST endpoint for report download
  - Proper CORS headers for local dev
  - Structured error responses with detail fields
  - Input validation improvements
"""

from fastapi import FastAPI, File, UploadFile, Form, HTTPException, Request
from fastapi.staticfiles import StaticFiles
from fastapi.responses import JSONResponse, FileResponse, PlainTextResponse
from fastapi.middleware.cors import CORSMiddleware
import os
import io
from dotenv import load_dotenv

from utils.pdf_reader import extract_text_from_pdf, get_pdf_metadata
from utils.groq_helper import call_groq
from utils.ats_calculator import generate_text_report
from utils.prompts import (
    get_resume_review_prompt,
    get_missing_keywords_prompt,
    get_technical_skills_prompt,
    get_improvement_suggestions_prompt,
    get_interview_questions_prompt,
    get_unified_analysis_prompt,
)

load_dotenv()

app = FastAPI(
    title="ATS System API",
    description="AI-Powered Resume Analysis using Groq AI (Llama 3)",
    version="2.0.0",
)

# CORS — allow same origin + localhost dev
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["GET", "POST"],
    allow_headers=["*"],
)

os.makedirs("static", exist_ok=True)
os.makedirs("reports", exist_ok=True)

app.mount("/static", StaticFiles(directory="static"), name="static")

# Serve root CSS and JS assets if requested directly
@app.get("/style.css")
async def serve_css():
    path = "style.css" if os.path.exists("style.css") else "static/style.css"
    return FileResponse(path, media_type="text/css")

@app.get("/script.js")
async def serve_js():
    path = "script.js" if os.path.exists("script.js") else "static/script.js"
    return FileResponse(path, media_type="application/javascript")

@app.get("/")
async def serve_index():
    """Serve the main frontend UI."""
    index_path = "index.html" if os.path.exists("index.html") else "static/index.html"
    if not os.path.exists(index_path):
        raise HTTPException(status_code=404, detail="Frontend not found.")
    return FileResponse(index_path)


@app.get("/api/health")
async def health_check():
    """Health check endpoint."""
    return {"status": "ok", "service": "ATS System API", "version": "2.0.0"}


@app.post("/api/analyze")
async def analyze_resume(
    job_description: str = Form(...),
    resume: UploadFile = File(...),
):
    """
    Main analysis endpoint.
    Accepts a job description string and a PDF resume file.
    Returns structured AI analysis results.
    """
    # --- Input validation ---
    if not job_description or len(job_description.strip()) < 50:
        raise HTTPException(
            status_code=400,
            detail="Job description must be at least 50 characters long."
        )

    if not resume.filename:
        raise HTTPException(status_code=400, detail="No file uploaded.")

    if not resume.filename.lower().endswith(".pdf"):
        raise HTTPException(
            status_code=400,
            detail="Only PDF files are accepted. Please upload a .pdf resume."
        )

    # Max 10 MB file size
    MAX_SIZE_BYTES = 10 * 1024 * 1024
    file_bytes = await resume.read()
    if len(file_bytes) > MAX_SIZE_BYTES:
        raise HTTPException(
            status_code=400,
            detail=f"File too large ({round(len(file_bytes)/1024/1024, 1)} MB). Maximum allowed is 10 MB."
        )

    if len(file_bytes) == 0:
        raise HTTPException(status_code=400, detail="Uploaded file is empty.")

    # --- PDF extraction ---
    try:
        resume_text = extract_text_from_pdf(file_bytes)
    except RuntimeError as e:
        raise HTTPException(status_code=422, detail=str(e))

    if not resume_text or len(resume_text.strip()) < 100:
        raise HTTPException(
            status_code=422,
            detail=(
                "Could not extract sufficient text from this PDF. "
                "It may be a scanned/image-based PDF. Please use a text-based PDF."
            )
        )

    # --- PDF metadata (uses same bytes, no double-read bug) ---
    pdf_metadata = get_pdf_metadata(file_bytes, resume.filename)

    # --- Run AI analysis (Single Unified Fast Call) ---
    results = {}
    errors = {}

    try:
        raw_analysis = call_groq(get_unified_analysis_prompt(resume_text, job_description))
        if isinstance(raw_analysis, dict):
            results["review"] = raw_analysis.get("review", {})
            results["keywords"] = raw_analysis.get("keywords", {})
            results["skills"] = raw_analysis.get("skills", {})
            results["improvements"] = raw_analysis.get("improvements", {})
            results["interview"] = raw_analysis.get("interview", {})
    except Exception as err:
        errors["unified"] = str(err)

    # Fallback if unified call failed or missed review section
    if not results.get("review"):
        try:
            results["review"] = call_groq(get_resume_review_prompt(resume_text, job_description))
        except Exception as e:
            errors["review"] = str(e)

    # If critical review analysis still failed, return error
    if not results.get("review"):
        error_detail = errors.get("unified") or errors.get("review") or "Unknown Groq error"
        raise HTTPException(
            status_code=502,
            detail=f"AI analysis failed: {error_detail}"
        )


    # Build the text report and cache it server-side for download
    try:
        report_text = generate_text_report(
            job_description=job_description,
            resume_text=resume_text,
            review_data=results.get("review", {}),
            keywords_data=results.get("keywords", {}),
            skills_data=results.get("skills", {}),
            improvements_data=results.get("improvements", {}),
            interview_data=results.get("interview", {}),
            pdf_metadata=pdf_metadata,
        )
    except Exception:
        report_text = ""

    return JSONResponse(content={
        "metadata": pdf_metadata,
        "results": results,
        "report_text": report_text,
        "errors": errors if errors else None,
    })


@app.post("/api/download-report")
async def download_report(request: Request):
    """
    Accept report text from the frontend and return it as a downloadable .txt file.
    This avoids storing files server-side between requests.
    """
    body = await request.json()
    report_text = body.get("report_text", "")
    filename = body.get("filename", "ats_report.txt")

    if not report_text:
        raise HTTPException(status_code=400, detail="No report text provided.")

    return PlainTextResponse(
        content=report_text,
        headers={
            "Content-Disposition": f'attachment; filename="{filename}"',
            "Content-Type": "text/plain; charset=utf-8",
        }
    )


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
