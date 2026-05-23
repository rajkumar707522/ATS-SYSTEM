"""
gemini_helper.py
----------------
Handles all communication with Google Gemini API.
Supports both new (google-genai) and legacy (google-generativeai) SDKs.
Includes robust JSON parsing, retries, and error handling.
"""

import os
import json
import time
from dotenv import load_dotenv

load_dotenv()


def call_gemini(prompt: str, max_retries: int = 2) -> dict:
    """
    Send a prompt to Gemini and return a parsed JSON dict.
    Tries new SDK first, falls back to legacy SDK.

    Args:
        prompt: The full prompt string to send.
        max_retries: Number of retry attempts on transient errors.

    Returns:
        Parsed dict from Gemini's JSON response.

    Raises:
        ValueError: If API key is missing.
        RuntimeError: If all models and retries fail.
    """
    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    if not api_key:
        raise ValueError(
            "GEMINI_API_KEY not found. Please create a .env file with:\n"
            "GEMINI_API_KEY=your_key_here\n"
            "Get your free key at: https://aistudio.google.com/app/apikey"
        )

    # Try new SDK first, then legacy
    for attempt in range(max_retries + 1):
        try:
            return _call_with_new_sdk(api_key, prompt)
        except ImportError:
            break  # SDK not installed, skip retries and try legacy
        except RuntimeError as e:
            if "quota" in str(e).lower() or "429" in str(e):
                raise  # Don't retry rate limit errors
            if attempt < max_retries:
                time.sleep(1.5 * (attempt + 1))
                continue
            break
        except Exception as e:
            if attempt < max_retries:
                time.sleep(1.5 * (attempt + 1))
                continue
            break

    for attempt in range(max_retries + 1):
        try:
            return _call_with_old_sdk(api_key, prompt)
        except ImportError:
            raise RuntimeError(
                "No Gemini SDK found. Run: pip install google-genai"
            )
        except RuntimeError as e:
            if "quota" in str(e).lower() or "429" in str(e):
                raise
            if attempt < max_retries:
                time.sleep(1.5 * (attempt + 1))
                continue
            raise
        except Exception as e:
            if attempt < max_retries:
                time.sleep(1.5 * (attempt + 1))
                continue
            raise RuntimeError(f"Gemini API call failed after {max_retries + 1} attempts: {str(e)}")


def _call_with_new_sdk(api_key: str, prompt: str) -> dict:
    """Use the new google-genai SDK (preferred)."""
    from google import genai           # type: ignore
    from google.genai import types     # type: ignore

    client = genai.Client(api_key=api_key)

    models_to_try = [
        "gemini-2.5-flash",
        "gemini-2.0-flash",
        "gemini-2.0-flash-lite",
        "gemini-1.5-flash",
    ]

    last_error = None
    for model_name in models_to_try:
        try:
            response = client.models.generate_content(
                model=model_name,
                contents=prompt,
                config=types.GenerateContentConfig(
                    temperature=0.2,
                    max_output_tokens=4096,
                ),
            )
            raw_text = response.text.strip() if response.text else ""
            if not raw_text:
                raise RuntimeError(f"Empty response from {model_name}")
            return _parse_json(raw_text)
        except Exception as e:
            last_error = e
            err = str(e).lower()
            if "429" in err or "quota" in err or "exhausted" in err:
                raise RuntimeError(f"Rate limit / quota exceeded on {model_name}: {e}")
            # Model not found or unavailable — try next
            continue

    raise RuntimeError(f"All new-SDK models failed. Last error: {last_error}")


def _call_with_old_sdk(api_key: str, prompt: str) -> dict:
    """Fallback: use legacy google-generativeai SDK."""
    import google.generativeai as genai  # type: ignore

    genai.configure(api_key=api_key)

    models_to_try = [
        "gemini-2.0-flash",
        "gemini-1.5-flash",
        "gemini-1.5-flash-latest",
    ]

    last_error = None
    for model_name in models_to_try:
        try:
            model = genai.GenerativeModel(model_name=model_name)
            response = model.generate_content(prompt)
            raw_text = response.text.strip() if response.text else ""
            if not raw_text:
                raise RuntimeError(f"Empty response from {model_name}")
            return _parse_json(raw_text)
        except Exception as e:
            last_error = e
            err = str(e).lower()
            if "429" in err or "quota" in err or "exhausted" in err:
                raise RuntimeError(f"Rate limit / quota exceeded on {model_name}: {e}")
            continue

    raise RuntimeError(f"All legacy-SDK models failed. Last error: {last_error}")


def _parse_json(raw_text: str) -> dict:
    """
    Strip markdown code fences and parse JSON from Gemini response.
    Falls back to extracting the first {...} block if full parse fails.
    """
    # Strip ```json ... ``` or ``` ... ``` wrappers
    text = raw_text.strip()
    if text.startswith("```"):
        lines = text.splitlines()
        # Remove first and last fence lines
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
        f"Could not parse valid JSON from Gemini response. "
        f"First 300 chars: {raw_text[:300]}"
    )


def test_api_connection() -> bool:
    """Quick connectivity test — returns True if API key works."""
    try:
        result = call_gemini('Return ONLY this JSON with no extra text: {"status": "ok"}')
        return isinstance(result, dict) and result.get("status") == "ok"
    except Exception:
        return False
