"""Trang quét mã vạch công khai, độc lập quản trị và không thay đổi dữ liệu bán hàng."""
import re
from django.db.models import Value
from django.db.models.functions import Replace
from django.http import Http404
from django.shortcuts import render, redirect
from .models import Book

# ---------- PUBLIC ISBN SCANNER (NO STAFF LOGIN REQUIRED) ----------
# This module is read-only; it NEVER creates orders, alters stock or registers payments.
_ISBN_SKU_PATTERN = re.compile(r'[A-Za-z0-9._-]{3,30}\Z')


def clean_code(raw):
    """Keep only the code from what people type off the cover: "ISBN 978-604-1-20755-4" or "9 786041 207554"."""
    return re.sub(r'\s+', '', re.sub(r'^\s*isbn[\s:]*', '', raw or '', flags=re.I))[:30]


def find_book_by_code(code, books):
    """Book whose ISBN (with or without dashes) or second barcode matches a scanned / typed code."""
    code = clean_code(code)
    if not code:
        return None
    book = books.filter(isbn__iexact=code).first() or books.filter(barcode2__iexact=code).first()
    # EAN-13 barcodes are digits, while some publishers store hyphenated ISBNs.
    if book is None and code.replace('-', '').isdigit():
        canonical = code.replace('-', '')
        book = books.annotate(
            canonical_isbn=Replace(Replace('isbn', Value('-'), Value('')), Value(' '), Value('')),
        ).filter(canonical_isbn=canonical).first()
    return book


def public_scan(request):
    """Public scanner UI: https://site/quet-ma/ (localhost works in development)."""
    return render(request, 'shop/public_scan.html')


def public_scan_lookup(request):
    """Convert an ISBN or SKU entered by hand into a shareable result URL."""
    code = clean_code(request.GET.get('isbn', ''))
    if not _ISBN_SKU_PATTERN.fullmatch(code):
        return render(request, 'shop/public_scan.html', {
            'scan_error': 'Vui lòng nhập ISBN / SKU hợp lệ (3–30 ký tự, chữ, số, dấu gạch hoặc chấm).',
            'scan_value': code[:30],
        }, status=400)
    return redirect('public_scan_result', code=code)


def public_scan_result(request, code):
    """Show the price of an ACTIVE book without exposing supplier/private information."""
    if not _ISBN_SKU_PATTERN.fullmatch(code):
        raise Http404('Mã ISBN / SKU không hợp lệ')
    book = find_book_by_code(code, Book.objects.filter(active=True).select_related('category'))
    return render(request, 'shop/public_scan_result.html', {
        'book': book,
        'scanned_code': code,
    }, status=200 if book is not None else 404)


