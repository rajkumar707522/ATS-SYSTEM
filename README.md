# 🎯 ATS_SYSTEM — AI-Powered Resume Scanner

> Analyze your resume against any job description using AI (Groq Llama 3 / Gemini).
> Get ATS scores, keyword gaps, skill maps, improvement suggestions, and interview prep — instantly.

---

## ✨ Features

| Feature | Description |
|---|---|
| 📊 ATS Score | AI-generated match percentage (0–100) |
| 🔑 Keyword Analysis | Missing vs present keywords from JD |
| 🛠️ Skills Extraction | Categorized technical skills map |
| 💡 Improvement Tips | Actionable resume enhancement advice |
| 🎤 Interview Prep | AI-generated technical & behavioral questions |
| ⚡ Demo Mode | Try sample analysis instantly without an API key |
| 🧪 Key Tester | Test your Groq API key validity in 1 click |
| 📥 Report Download | Full analysis as a downloadable .txt file |
| 🌐 GitHub Pages | Runs 100% in browser or with Python FastAPI backend |


---

## 🚀 Quick Start

### Step 1 — Get an API Key

- **Groq API Key (Free):** Visit [https://console.groq.com](https://console.groq.com) and create an API key.

---

### Step 2 — Clone / Download the Project

```bash
cd ATS_SYSTEM
```

---

### Step 3 — Create a Virtual Environment (Recommended)

```bash
# Windows
python -m venv venv
venv\Scripts\activate

# macOS / Linux
python3 -m venv venv
source venv/bin/activate
```

---

### Step 4 — Install Dependencies

```bash
pip install -r requirements.txt
```

---

### Step 5 — Configure API Key

Create or edit `.env` in the root folder:

```env
GROQ_API_KEY=your_actual_groq_api_key_here
```

---

### Step 6 — Run the App

```bash
python main.py
# Or using uvicorn directly:
# uvicorn main:app --reload --port 8000
```

The app opens at **http://localhost:8000**

---

## 📁 Project Structure

```
ATS_SYSTEM/
│
├── main.py                   ← FastAPI backend server
├── requirements.txt          ← Python dependencies
├── .env                      ← API keys and configuration
├── README.md                 ← Project documentation
│
├── utils/
│   ├── __init__.py
│   ├── pdf_reader.py         ← PDF text extraction (pdfplumber)
│   ├── prompts.py            ← Gemini & Groq prompt templates
│   ├── groq_helper.py        ← Groq API client & JSON parser
│   └── ats_calculator.py     ← Score logic & report generator
│
└── static/                   ← Frontend static files
    ├── index.html            ← Modern Dashboard UI
    ├── style.css             ← Custom CSS styling
    └── script.js             ← Frontend API integration logic
```

---

## 🧪 How to Test

1. Open **http://localhost:8000** in your browser.
2. Paste a job description into the input text area.
3. Upload a PDF resume.
4. Click **"Analyze Resume with AI"**.
5. View ATS score, keyword analysis, extracted skills, suggestions, and interview prep.
6. Click **"Download Full Report"** to save the results.

---

## 🔧 Tech Stack

- **Python 3.9+**
- **FastAPI & Uvicorn** — Web API framework & server
- **Groq AI (Llama 3.3 70B)** — Fast AI analysis engine
- **pdfplumber** — PDF text extraction
- **python-dotenv** — Environment variable management

---

## ⚠️ Troubleshooting Guide

| Problem | Cause | Solution |
|---|---|---|
| `GEMINI_API_KEY not found` / `GROQ_API_KEY not found` | `.env` file missing or key is not set properly | Create `.env` in the project root directory and add `GROQ_API_KEY=gsk_...` or `GEMINI_API_KEY=...` |
| `PDF extraction failed` | Scanned/image-based PDF or corrupted file | Ensure PDF is text-based (test by selecting text in your PDF viewer). Convert scanned PDFs with OCR before uploading. |
| `Gemini / Groq returned invalid JSON` | Model response formatting mismatch | Retry the analysis. The backend includes auto-retries and fallback parsers for Markdown/fences. |
| `Module not found` | Missing dependencies or virtual environment not activated | Activate virtual environment (`venv\Scripts\activate` on Windows) and run `pip install -r requirements.txt`. |
| `App won’t start` | Python version mismatch or missing dependencies | Ensure Python 3.9+ is installed and dependencies are installed. Run `python main.py` or `uvicorn main:app --reload`. |

---

## 📜 License

MIT License — Free to use, modify, and distribute.

