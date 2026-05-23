# 🎯 ATS_SYSTEM — AI-Powered Resume Scanner

> Analyze your resume against any job description using Google Gemini 1.5 Flash AI.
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
| 📥 Report Download | Full analysis as a downloadable .txt file |
| 🎨 Modern Dark UI | Professional dashboard with animated cards |

---

## 🚀 Quick Start

### Step 1 — Get a Gemini API Key (Free)

1. Visit [https://aistudio.google.com/app/apikey](https://aistudio.google.com/app/apikey)
2. Sign in with your Google account
3. Click **"Create API Key"**
4. Copy the key

---

### Step 2 — Clone / Download the Project

```bash
# If using git
git clone https://github.com/yourusername/ATS_SYSTEM.git
cd ATS_SYSTEM

# Or just download and unzip, then navigate to the folder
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

```bash
# Copy the example env file
cp .env.example .env
```

Open `.env` in any text editor and replace the placeholder:

```env
GEMINI_API_KEY=your_actual_gemini_api_key_here
```

---

### Step 6 — Run the App

```bash
streamlit run app.py
```

The app opens automatically at **http://localhost:8501**

---

## 📁 Project Structure

```
ATS_SYSTEM/
│
├── app.py                    ← Main Streamlit application
├── requirements.txt          ← Python dependencies
├── .env.example              ← API key template
├── README.md                 ← This file
│
├── utils/
│   ├── __init__.py
│   ├── pdf_reader.py         ← PDF text extraction (pdfplumber)
│   ├── prompts.py            ← All 5 Gemini prompt templates
│   ├── gemini_helper.py      ← Gemini API client & JSON parser
│   └── ats_calculator.py     ← Score logic & report generator
│
├── components/
│   ├── __init__.py
│   ├── navbar.py             ← Sidebar navigation
│   └── result_cards.py       ← All result UI cards
│
├── assets/                   ← Static assets (optional)
└── reports/                  ← Auto-generated reports (optional)
```

---

## 🧪 How to Test

1. Open the app in your browser
2. Paste a sample job description (e.g., from LinkedIn or Indeed)
3. Upload a resume PDF
4. Click **"Analyze Resume with AI"**
5. Wait ~15–30 seconds for all 5 AI analyses to complete
6. Review your ATS Score, Keywords, Skills, Suggestions, and Interview Prep
7. Download the full report

---

## 🔧 Tech Stack

- **Python 3.9+**
- **Streamlit** — Web UI framework
- **Google Gemini 1.5 Flash** — AI analysis engine
- **pdfplumber** — PDF text extraction
- **python-dotenv** — Environment variable management
- **google-generativeai** — Official Gemini SDK

---

## ⚠️ Troubleshooting

| Problem | Solution |
|---|---|
| `GEMINI_API_KEY not found` | Check your `.env` file exists and key is correct |
| `PDF extraction failed` | Ensure PDF is text-based (not scanned image) |
| `Gemini returned invalid JSON` | Retry — occasional model formatting issue |
| `Module not found` | Run `pip install -r requirements.txt` again |
| App won't start | Ensure Python 3.9+ and Streamlit installed |

---

## 📜 License

MIT License — Free to use, modify, and distribute.

---

## 🙏 Credits

Built with ❤️ using [Google Gemini AI](https://deepmind.google/technologies/gemini/) and [Streamlit](https://streamlit.io/).
