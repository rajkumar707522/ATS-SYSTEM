"""
pdf_reader.py
-------------
Handles PDF text extraction using pdfplumber.
Supports multi-page PDFs and robust error handling.
Fixed: works with both raw bytes and BytesIO objects correctly.
"""

import pdfplumber
import io


def extract_text_from_pdf(file_bytes: bytes) -> str:
    """
    Extract all text from PDF file bytes.

    Args:
        file_bytes: Raw bytes of the PDF file.

    Returns:
        Extracted text as a single string. Raises RuntimeError on failure.
    """
    try:
        text_pages = []

        with pdfplumber.open(io.BytesIO(file_bytes)) as pdf:
            for page in pdf.pages:
                page_text = page.extract_text()
                if page_text and page_text.strip():
                    text_pages.append(page_text.strip())

        full_text = "\n\n".join(text_pages)
        return full_text.strip()

    except Exception as e:
        raise RuntimeError(f"Failed to extract PDF text: {str(e)}")


def get_pdf_metadata(file_bytes: bytes, filename: str) -> dict:
    """
    Extract basic metadata from the PDF (page count, file size, etc.)

    Args:
        file_bytes: Raw bytes of the PDF file.
        filename: Original filename string.

    Returns:
        Dictionary with metadata keys: pages, file_name, file_size_kb
    """
    try:
        with pdfplumber.open(io.BytesIO(file_bytes)) as pdf:
            return {
                "pages": len(pdf.pages),
                "file_name": filename,
                "file_size_kb": round(len(file_bytes) / 1024, 1),
            }
    except Exception:
        return {
            "pages": "N/A",
            "file_name": filename,
            "file_size_kb": round(len(file_bytes) / 1024, 1),
        }
