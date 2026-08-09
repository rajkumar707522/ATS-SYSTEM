"""
groq_helper.py
--------------
Handles all communication with the Groq API.
Uses Llama 3.3-70B (versatile) with llama3-8b-8192 as fallback.
Includes robust JSON parsing, retries, and rate-limit handling.
"""

import os
import json
import time
from dotenv import load_dotenv

load_dotenv()


# Groq model priority list (best → fastest fallback)
GROQ_MODELS = [
    "llama-3.3-70b-versatile",
    "llama-3.1-8b-instant",
    "llama-3.2-3b-preview",
]



def call_groq(prompt: str, max_retries: int = 2) -> dict:
    """
    Send a prompt to Groq and return a parsed JSON dict.

    Args:
        prompt:      The full prompt string to send.
        max_retries: Number of retry attempts on transient errors.

    Returns:
        Parsed dict from Groq's JSON response.

    Raises:
        ValueError:  If GROQ_API_KEY is missing.
        RuntimeError: If all models and retries fail.
    """
    api_key = os.getenv("GROQ_API_KEY", "").strip()
    if not api_key:
        raise ValueError(
            "GROQ_API_KEY not found. Please add to your .env file:\n"
            "GROQ_API_KEY=your_key_here\n"
            "Get your free key at: https://console.groq.com"
        )

    try:
        from groq import Groq  # type: ignore
    except ImportError:
        raise RuntimeError(
            "Groq SDK not installed. Run: pip install groq"
        )

    client = Groq(api_key=api_key)

    last_error = None
    for model_name in GROQ_MODELS:
        for attempt in range(max_retries + 1):
            try:
                response = client.chat.completions.create(
                    model=model_name,
                    messages=[
                        {
                            "role": "system",
                            "content": (
                                "You are a highly accurate JSON-only assistant. "
                                "You MUST respond with ONLY a valid JSON object. "
                                "No markdown, no code fences, no explanation. "
                                "Only raw JSON that starts with { and ends with }."
                            ),
                        },
                        {
                            "role": "user",
                            "content": prompt,
                        },
                    ],
                    temperature=0.2,
                    max_tokens=4096,
                )

                raw_text = response.choices[0].message.content
                if not raw_text or not raw_text.strip():
                    raise RuntimeError(f"Empty response from {model_name}")

                return _parse_json(raw_text.strip())

            except RuntimeError as e:
                err_str = str(e).lower()
                # Don't retry quota/rate errors — try next model
                if "rate_limit" in err_str or "429" in err_str or "quota" in err_str:
                    last_error = e
                    break  # Move to next model
                last_error = e
                if attempt < max_retries:
                    time.sleep(1.5 * (attempt + 1))
                    continue
                break

            except Exception as e:
                err_str = str(e).lower()
                if "rate_limit" in err_str or "429" in err_str or "quota" in err_str:
                    last_error = e
                    break  # Move to next model
                last_error = e
                if attempt < max_retries:
                    time.sleep(1.5 * (attempt + 1))
                    continue
                break

    err_msg = str(last_error).lower() if last_error else ""
    if "rate_limit" in err_msg or "429" in err_msg or "quota" in err_msg:
        raise RuntimeError(
            "Groq API Quota / Rate Limit Reached! Your Groq API key has exceeded its free limit. "
            "Please update your key in ⚙️ Set API Key in the UI with a new key from another Groq account (or try Demo Mode)."
        )

    raise RuntimeError(
        f"All Groq models failed. Last error: {last_error}\n"
        f"Models tried: {', '.join(GROQ_MODELS)}"
    )



def _parse_json(raw_text: str) -> dict:
    """
    Strip markdown code fences and parse JSON from Groq response.
    Falls back to extracting the first {...} block if full parse fails.
    """
    text = raw_text.strip()

    # Strip ```json ... ``` or ``` ... ``` wrappers
    if text.startswith("```"):
        lines = text.splitlines()
        lines = [ln for ln in lines if not ln.strip().startswith("```")]
        text = "\n".join(lines).strip()

    # Direct parse
    try:
        result = json.loads(text)
        if isinstance(result, dict):
            return result
        raise RuntimeError(f"Expected JSON object, got {type(result).__name__}")
    except json.JSONDecodeError:
        pass

    # Try to extract first complete JSON object
    start = text.find("{")
    end = text.rfind("}") + 1
    if start != -1 and end > start:
        try:
            result = json.loads(text[start:end])
            if isinstance(result, dict):
                return result
        except json.JSONDecodeError:
            pass

    raise RuntimeError(
        f"Could not parse valid JSON from Groq response. "
        f"First 300 chars: {raw_text[:300]}"
    )


def test_api_connection() -> bool:
    """Quick connectivity test — returns True if API key and Groq are reachable."""
    try:
        result = call_groq('Return ONLY this JSON with no extra text: {"status": "ok"}')
        return isinstance(result, dict) and result.get("status") == "ok"
    except Exception:
        return False
