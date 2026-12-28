#!/usr/bin/env python3
"""Extract a numbered MCQ PDF and its numbered explanations into a review batch."""

import argparse
import itertools
import json
import re
import sys
from datetime import date
from pathlib import Path

NUMBERED_LINE = re.compile(r"^\s*(\d{1,3})[.)](?!\d)\s*(.*)$")
OPTION_LINE = re.compile(r"^\s*([A-Ea-e])(?:\s*[.)]\s*|\s*\|\s*)(.*)$")
OPTION_MARKER = re.compile(r"(?<!\S)([A-Ea-e])(?:\s*[.)]\s*|\s*\|\s*)")
SOURCE_WATERMARK = re.compile(
    r"©\s*SAHATU\s*Academy.*$|Khusus pembeli,?\s*dilarang disebarluaskan.*$|"
    r"Halaman\s+\d+.*$|(?:Campuran|Pancasila|UUD NRI Tahun 1945|Bahasa Indonesia|"
    r"Bela Negara|Ketahanan Nasional|Integritas|Nasionalisme|Hubungan Internasional|"
    r"NKRI\s*&\s*BTI)\s*(?:·\s*)?#\s*\d+\s*$",
    re.I,
)
ANSWER_LINE = re.compile(r"^\s*\d{1,3}\.\s*Jawaban(?:\s+Tepat)?\s*:\s*([A-E])\b", re.I)
SUPERSCRIPT_FLAG = 1
SUPERSCRIPT_TRANSLATION = str.maketrans("0123456789+-=()", "⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻⁼⁽⁾")
HEADER_LINES = {
    "analitis dan soal cerita",
    "analitis dan tabel",
    "anti radikalisme",
    "bahasa indonesia",
    "bela negara",
    "deret angka",
    "figural",
    "hubungan kuantitas x dan y",
    "integritas",
    "jejaring kerja",
    "kecukupan data",
    "nasionalisme",
    "pelayanan publik",
    "pembahasan",
    "pecahan dan desimal",
    "penalaran induktif",
    "perbandingan kuantitatif",
    "pilar negara",
    "pola bilangan",
    "pola bilangan (model tabel)",
    "profesionalisme",
    "silogisme",
    "sosial budaya",
    "teknologi informasi dan komunikasi",
    "tik",
    "tiu – skd cpns",
    "tiu - skd cpns",
    "twk – skd cpns",
    "twk - skd cpns",
    "tkp – skd cpns",
    "tkp - skd cpns",
    "optimasi biaya tiu – skd cpns",
    "optimasi biaya tiu - skd cpns",
    "optimasi biaya",
}
OPTIONS = ("A", "B", "C", "D", "E")


def clean_line(line):
    # PDF text extracted from Google Docs often contains zero-width markers
    # between a question number and its punctuation. Normalize them before
    # matching question and option lines.
    import unicodedata
    line = re.sub(r"[\u200b\u200c\u200d\ufeff\u2060]", "", line)
    # Normalize Mathematical Alphanumeric Symbols (e.g. 𝑥, 𝑦, 𝑛 -> x, y, n)
    line = re.sub(
        r"[\U0001D400-\U0001D7FF]",
        lambda m: unicodedata.normalize("NFKC", m.group(0)),
        line,
    )
    return re.sub(r"\s+", " ", line).strip()


SUP_TO_ASCII = str.maketrans("⁰¹²³⁴⁵⁶⁷⁸⁹", "0123456789")
UNICODE_FRAC_MAP = {
    "¼": "1/4", "½": "1/2", "¾": "3/4",
    "⅓": "1/3", "⅔": "2/3",
    "⅕": "1/5", "⅖": "2/5", "⅗": "3/5", "⅘": "4/5",
    "⅙": "1/6", "⅚": "5/6",
    "⅛": "1/8", "⅜": "3/8", "⅝": "5/8", "⅞": "7/8",
}


def normalize_math_and_layout(text):
    """Restore PDF-flattened fractions, unicode fractions, plain roots, and step breaks."""
    if not text:
        return text
    out = re.sub(
        r"[¼½¾⅓⅔⅕⅖⅗⅘⅙⅚⅛⅜⅝⅞]",
        lambda m: UNICODE_FRAC_MAP.get(m.group(0), m.group(0)),
        text,
    )
    # Restore flattened superscript fractions: "5 ¹ 4" -> "5 1/4", "−²⁰ 4" -> "−20/4"
    out = re.sub(
        r"([−-])\s*([⁰¹²³⁴⁵⁶⁷⁸⁹]+)\s+(\d+)(?=\s|$|[÷×+\-−:=,.)])",
        lambda m: f"{m.group(1)}{m.group(2).translate(SUP_TO_ASCII)}/{m.group(3)}",
        out,
    )
    out = re.sub(
        r"([⁰¹²³⁴⁵⁶⁷⁸⁹]+)\s+(\d+)(?=\s|$|[÷×+\-−:=,.)])",
        lambda m: f"{m.group(1).translate(SUP_TO_ASCII)}/{m.group(2)}",
        out,
    )
    # Fix spaced Indonesian decimals inside calculation expressions ("÷ 3, 5" -> "÷ 3,5")
    out = re.sub(r"((?:÷|×|\+|=|−|-)\s*)(\d+),\s+(\d+)(?!\s*,)", r"\1\2,\3", out)
    # Canonicalize "2akar2" / "akar 225" -> "2√2" / "√225"
    out = re.sub(r"(^|[^\w])(\d*)\s*akar\s*(\d+)", r"\1\2√\3", out, flags=re.I)
    # Keep verification checks and answer labels on their own lines, drop orphan "✓ ✗" before headings
    out = re.sub(r"✓\s*✗\s*(?=(?:Kenapa|Pengecoh|Tips|Penyelesaian|Jawaban))", "✓\n\n", out, flags=re.I)
    out = re.sub(r"([^\n\s])[ \t]+(Cek dengan Cara\s+\d+\s*:)", r"\1\n\2", out, flags=re.I)
    out = re.sub(r"([^\n\s])[ \t]+(Kenapa pilihan lain salah\??)", r"\1\n\n\2", out, flags=re.I)
    out = re.sub(r"([^\n\s])[ \t]+(✓\s*Jawaban\s*:)", r"\1\n\n\2", out)
    out = re.sub(
        r"\s+(?:Operasi Pecahan|Pola Bilangan\s*\([^)]+\)|Taksiran|Hitung Cepat)\s*#\d+\s*$",
        "",
        out,
    )
    return re.sub(r"\n{3,}", "\n\n", out).strip()


def extract_page_text(page):
    lines = []
    for block in page.get_text("dict")["blocks"]:
        for line in block.get("lines", []):
            lines.append(line["spans"])

    # Keep source tables as accessible pipe-delimited rows. RichMathText renders
    # these rows as real responsive HTML tables in Learn and Tryout.
    table_rows_by_line = {}
    skipped_lines = set()
    try:
        for table in page.find_tables().tables:
            rows = table.extract()
            if len(rows) < 2 or max((len(row) for row in rows), default=0) < 2:
                continue
            x0, y0, x1, y1 = table.bbox
            overlapping = []
            for line_index, spans in enumerate(lines):
                if not spans:
                    continue
                line_x0 = min(span["bbox"][0] for span in spans)
                line_y0 = min(span["bbox"][1] for span in spans)
                line_x1 = max(span["bbox"][2] for span in spans)
                line_y1 = max(span["bbox"][3] for span in spans)
                if line_x0 < x1 and line_x1 > x0 and line_y0 < y1 and line_y1 > y0:
                    overlapping.append(line_index)
            if not overlapping:
                continue
            first_line = min(overlapping)
            table_rows_by_line[first_line] = [
                " | ".join(clean_line(str(cell or "")) for cell in row)
                for row in rows
            ]
            skipped_lines.update(overlapping)
    except (AttributeError, RuntimeError, ValueError):
        # Some scanned/older PDFs have no detectable table structure; retain
        # their original text and never drop it during fallback.
        pass

    skipped_spans = set()
    fraction_spans = {}
    for numerator_line_index, spans in enumerate(lines):
        for numerator_span_index, numerator_span in enumerate(spans):
            numerator = numerator_span["text"].strip()
            if not re.fullmatch(r"[\w\s()+\-−×.]+", numerator, re.UNICODE):
                continue
            prefix = "".join(
                span["text"] for span in spans[:numerator_span_index]
            ).strip()
            if not prefix.endswith("="):
                if numerator_span_index != 0 or numerator_line_index == 0:
                    continue
                prefix = "".join(
                    span["text"] for span in lines[numerator_line_index - 1]
                ).strip()
                if not prefix.endswith("="):
                    continue

            numerator_center = (
                numerator_span["bbox"][0] + numerator_span["bbox"][2]
            ) / 2
            fraction_found = False
            for denominator_line_index in range(
                numerator_line_index + 1,
                min(numerator_line_index + 3, len(lines)),
            ):
                denominator_spans = lines[denominator_line_index]
                for denominator_span_index, denominator_span in enumerate(denominator_spans):
                    denominator = denominator_span["text"].strip()
                    denominator_center = (
                        denominator_span["bbox"][0] + denominator_span["bbox"][2]
                    ) / 2
                    vertical_gap = (
                        denominator_span["bbox"][1] - numerator_span["bbox"][1]
                    )
                    if (
                        abs(denominator_center - numerator_center) <= 4
                        and 0 < vertical_gap <= 20
                        and re.fullmatch(
                            r"[\w\s()+\-−×.]+", denominator, re.UNICODE
                        )
                    ):
                        fraction_numerator = (
                            f"({numerator})"
                            if re.search(r"[+\-−]", numerator)
                            else numerator
                        )
                        fraction_denominator = (
                            f"({denominator})"
                            if re.search(r"[+\-−]", denominator)
                            else denominator
                        )
                        fraction_spans[
                            (numerator_line_index, numerator_span_index)
                        ] = f"{fraction_numerator}/{fraction_denominator}"
                        skipped_spans.add(
                            (denominator_line_index, denominator_span_index)
                        )
                        fraction_found = True
                        break
                if fraction_found:
                    break
            if fraction_found:
                break

    rendered_lines = []
    for line_index, spans in enumerate(lines):
        if line_index in skipped_lines:
            if line_index in table_rows_by_line:
                rendered_lines.extend(table_rows_by_line[line_index])
            continue
        fragments = []
        baseline_size = max((span["size"] for span in spans), default=0)
        for span_index, span in enumerate(spans):
            if (line_index, span_index) in skipped_spans:
                continue
            text = fraction_spans.get((line_index, span_index), span["text"])
            if (
                (span["flags"] & SUPERSCRIPT_FLAG)
                and span["size"] < baseline_size * 0.85
            ):
                text = text.translate(SUPERSCRIPT_TRANSLATION)
            fragments.append(text)
        rendered_lines.append("".join(fragments))
    return "\n".join(rendered_lines)


def normalized_text(lines):
    parts = []
    for raw in lines:
        line = clean_line(raw)
        if not line:
            continue
        if parts and parts[-1].endswith("-"):
            parts[-1] += line
        else:
            parts.append(line)
    return re.sub(r"\s+", " ", " ".join(parts)).strip()


def normalized_layout_text(lines):
    """Keep table row boundaries while joining ordinary wrapped PDF text."""
    parts = []
    for raw in lines:
        line = clean_line(raw)
        if not line:
            continue
        if "|" in line and len(line.split("|")) >= 2:
            if parts and not parts[-1].startswith("|"):
                parts.append("\n")
            parts.append(line)
            parts.append("\n")
        else:
            if re.match(r"^\d{1,2}[.)]\s+", line):
                parts.append("\n")
            if parts and parts[-1] != "\n":
                parts.append(" ")
            parts.append(line)
    result = re.sub(r" *\n *", "\n", "".join(parts))
    return normalize_math_and_layout(re.sub(r"\n{2,}", "\n", result).strip())


def format_tkp_explanation(lines):
    """Keep TKP source sections and score tables readable on narrow screens."""
    sections = []
    paragraph = []
    in_score_table = False
    for raw in lines:
        line = clean_line(raw)
        if not line:
            continue
        if line.casefold() == "cek opsi":
            in_score_table = False
        if in_score_table:
            split_row = re.match(r"^([A-E])\s+([1-5])\s+(.+)$", line, re.I)
            if split_row:
                line = f"{split_row.group(1).upper()} | {split_row.group(2)} | {split_row.group(3)}"
            elif line.casefold().startswith("urutan skor:"):
                in_score_table = False
        is_table_row = line.count("|") >= 2
        is_heading = line.casefold() in {"maksud soal", "penyelesaian", "cek opsi"}
        if is_table_row or is_heading:
            if paragraph:
                sections.append(normalized_text(paragraph))
                paragraph = []
            sections.append(line)
            if line.casefold() == "opsi | skor | alasan":
                in_score_table = True
        else:
            paragraph.append(line)
    if paragraph:
        sections.append(normalized_text(paragraph))
    return "\n\n".join(section for section in sections if section)


def strip_source_watermarks(text):
    value = str(text or "")
    while True:
        cleaned = SOURCE_WATERMARK.sub("", value)
        if cleaned == value:
            break
        value = cleaned
    return re.sub(r"\s+", " ", value).strip()


def is_section_heading(line):
    cleaned = clean_line(line)
    return (
        cleaned == "PEMBAHASAN"
        or cleaned.startswith("PEMBAHASAN ")
        or cleaned.startswith("PEMBAHASAN :")
        or cleaned.startswith("PEMBAHASAN:")
        or cleaned == "Pembahasan"
    )


def is_header(line):
    cleaned = clean_line(line).casefold()
    return (
        cleaned in HEADER_LINES
        or is_section_heading(line)
        or cleaned == "pembahasan"
        or bool(re.fullmatch(r"tkp\s+.+?\s*·\s*(?:paket\s+\d+|\d+\s+soal)", cleaned))
        or cleaned == "perbandingan kuantitatif"
        or bool(re.fullmatch(r"by\s*:\s*yudi pilato", cleaned))
        or bool(re.fullmatch(r"pembahasan\s*:?", cleaned))
    )


def numbered_blocks(pages, expected_count):
    blocks = []
    current = None
    expected = 1

    for page_number, text in pages:
        raw_lines = text.splitlines()
        nonempty_indexes = [
            index for index, raw_line in enumerate(raw_lines)
            if clean_line(raw_line)
        ]
        margin_indexes = set(nonempty_indexes[:4] + nonempty_indexes[-4:])
        for line_index, raw_line in enumerate(raw_lines):
            line = clean_line(raw_line)
            if not line:
                continue
            if is_header(line) and line_index in margin_indexes:
                continue
            match = NUMBERED_LINE.match(line)
            if match and int(match.group(1)) == expected:
                if current is not None:
                    blocks.append(current)
                current = {
                    "number": expected,
                    "pages": [],
                    "lines": [],
                }
                expected += 1
            if current is not None:
                current["lines"].append(line)
                if not current["pages"] or current["pages"][-1] != page_number:
                    current["pages"].append(page_number)

    if current is not None:
        blocks.append(current)

    actual = [block["number"] for block in blocks]
    wanted = list(range(1, expected_count + 1))
    if actual != wanted:
        raise ValueError(f"Nomor soal tidak berurutan: ditemukan {actual}, diharapkan {wanted}.")
    return blocks


def parse_question(block):
    lines = block["lines"]
    first = NUMBERED_LINE.match(lines[0])
    stem_lines = [first.group(2)] if first else []
    pilihan = {}
    active_option = None

    for line in lines[1:]:
        # Rows with several pipe-separated cells belong to a data table, even
        # when the first cell happens to be A–E. They are not answer choices.
        markers = [] if line.count("|") >= 2 else list(OPTION_MARKER.finditer(line))
        starts_option = bool(markers and not line[:markers[0].start()].strip())
        if starts_option and markers[0].group(1).upper() in pilihan:
            # A wrapped option can end with a single-letter place name such as
            # "D." on its own line. Treat repeated labels as continuation text.
            starts_option = False
        if starts_option:
            ordered_markers = [markers[0]]
            last_option_index = OPTIONS.index(markers[0].group(1).upper())
            for candidate in markers[1:]:
                candidate_index = OPTIONS.index(candidate.group(1).upper())
                # Avoid mistaking prose like "Desa A." for another option label
                # inside an option that began earlier on this same line.
                if candidate_index > last_option_index and candidate.group(1).upper() not in pilihan:
                    ordered_markers.append(candidate)
                    last_option_index = candidate_index
            for marker_index, match in enumerate(ordered_markers):
                key = match.group(1).upper()
                if key in pilihan:
                    raise ValueError(f"Opsi {key} berulang pada soal {block['number']}.")
                active_option = key
                next_start = ordered_markers[marker_index + 1].start() if marker_index + 1 < len(ordered_markers) else len(line)
                pilihan[key] = [line[match.end():next_start].strip()]
        elif active_option:
            pilihan[active_option].append(line)
        else:
            stem_lines.append(line)

    missing = [key for key in OPTIONS if key not in pilihan]
    if missing:
        raise ValueError(f"Soal {block['number']} kehilangan opsi: {', '.join(missing)}.")

    stem = strip_source_watermarks(normalized_layout_text(stem_lines))
    choices = {key: strip_source_watermarks(normalized_layout_text(pilihan[key])) for key in OPTIONS}
    if not stem or any(not value for value in choices.values()):
        raise ValueError(f"Pertanyaan atau opsi kosong pada soal {block['number']}.")
    return stem, choices


def parse_explanation(block, choices=None):
    text = normalized_layout_text(block["lines"])
    match = re.search(
        r"\b(?:Jawaban|Jawban)(?:nya)?(?:\s+Tepat)?\s*[:\-]?\s*\(?\s*([A-E])\s*\)?(?=[.:\s)]|$)",
        text,
        re.I,
    )
    answer = None
    if match is not None:
        answer = match.group(1).upper()

    if answer is None:
        answer_match = re.search(
            r"\b(?:Jawaban|Jawban)(?:nya)?(?:\s+Tepat)?\s*[:\-]?\s*(.+?)(?=\bPembahasan\b|$)",
            text,
            re.I,
        )
        answer_text = answer_match.group(1).strip() if answer_match else text
        if choices:
            answer_normalized = normalize_stem(answer_text)
            matches = []
            for key, choice in choices.items():
                choice_normalized = normalize_stem(choice)
                if (
                    choice_normalized
                    and (
                        choice_normalized in answer_normalized
                        or answer_normalized in choice_normalized
                    )
                ):
                    matches.append(key)
            if len(matches) == 1:
                answer = matches[0]

    match2 = re.search(
        r"\b(?:Jawaban|Jawban)(?:nya)?(?:\s+Tepat)?\s*[:\-]?\s*\(?\s*([A-E])\s*\)?(?=[.:\s)]|$)",
        text,
        re.I,
    )
    if answer is None and match2 is not None:
        answer = match2.group(1).upper()

    if answer is None:
        raise ValueError(f"Kunci jawaban A-E tidak ditemukan pada pembahasan soal {block['number']}.")
    return answer, re.sub(r"^\d{1,3}\.\s*", "", text, count=1)


def normalize_stem(text):
    return re.sub(r"\s+", " ", re.sub(r"[^\w\s]", " ", text.casefold(), flags=re.UNICODE)).strip()


TKP_MARK_PATTERNS = (
    ("poin_label", re.compile(r"\bPoin\s*[:=]?\s*([1-5])\s*\(\s*(?:Opsi\s*)?([A-E])\s*\)", re.I)),
    ("poin_colon", re.compile(r"\bPoin\s*[:=]?\s*([1-5])\s*[:\-]\s*([A-E])\b", re.I)),
    ("letter_dot_paren", re.compile(r"(?<![A-Za-z])([A-E])\s*\.\s*\(\s*(?:Poin|Skor|Skorn)\s*[:=]?\s*([1-5])\s*\)", re.I)),
    ("letter_paren_word", re.compile(r"(?<![A-Za-z])([A-E])\s*\(\s*(?:Skor|Skorn|Poin|Point|Pembahasan)\s*[:=]?\s*([1-5])\s*\)", re.I)),
    ("letter_paren_noun", re.compile(r"(?<![A-Za-z])([A-E])\s*\(\s*([1-5])\s*(?:Poin|Point|Skor)\s*\)", re.I)),
    ("letter_eq", re.compile(r"(?<![A-Za-z])([A-E])\s*=\s*([1-5])\s*(?:Point|Poin|Skor)\b", re.I)),
    ("paren_score", re.compile(r"\(\s*(?:Skor|Skorn|Poin|Point|Pembahasan)\s*[:=]?\s*([1-5])\s*\)?", re.I)),
    ("poin_paren", re.compile(r"\bPoin\s*[:=]?\s*([1-5])\s*\(", re.I)),
    ("skor_colon", re.compile(r"\b(?:Skor|Skorn)\s*[:=]\s*([1-5])\b", re.I)),
    ("poin_plain", re.compile(r"\bPoin\s+([1-5])\b", re.I)),
)
TKP_LABEL_PATTERNS = (
    re.compile(r"\(\s*([A-E])\s*\)"),
    re.compile(r"(?<![A-Za-z0-9])([A-Ea-e])\s*[.)]\s+"),
    re.compile(r"(?<![A-Za-z0-9])([A-E])\s+(?=\(\s*(?:Skor|Skorn|Poin|Point))"),
)


def _tkp_marker_entries(text):
    markers = []
    for name, pattern in TKP_MARK_PATTERNS:
        for match in pattern.finditer(text):
            groups = match.groups()
            if name in ("poin_label", "poin_colon"):
                score, letter = int(groups[0]), groups[1].upper()
            elif name in ("letter_dot_paren", "letter_paren_word", "letter_paren_noun", "letter_eq"):
                letter, score = groups[0].upper(), int(groups[1])
            else:
                score, letter = int(groups[0]), None
            markers.append({
                "name": name,
                "start": match.start(),
                "end": match.end(),
                "score": score,
                "letter": letter,
                "text": match.group(0),
            })

    markers.sort(key=lambda item: (item["start"], -(item["end"] - item["start"]), 0 if item["letter"] else 1))
    deduplicated = []
    for marker in markers:
        overlapping = [
            kept for kept in deduplicated
            if not (marker["end"] <= kept["start"] or marker["start"] >= kept["end"])
        ]
        if not overlapping:
            deduplicated.append(marker)
            continue
        if marker["letter"] and not any(kept["letter"] for kept in overlapping):
            deduplicated = [kept for kept in deduplicated if kept not in overlapping]
            deduplicated.append(marker)
    markers = sorted(deduplicated, key=lambda item: item["start"])

    entries = []
    for marker in markers:
        letter = marker["letter"]
        label_start = None
        label_end = None
        if letter is None:
            best = None
            prefix = text[: marker["start"]]
            for label_pattern in TKP_LABEL_PATTERNS:
                for label_match in label_pattern.finditer(prefix):
                    if best is None or label_match.start() > best[0]:
                        best = (label_match.start(), label_match.end(), label_match.group(1).upper())
            if best is not None:
                label_start, label_end, letter = best
        entries.append({
            **marker,
            "letter": letter,
            "labelStart": label_start,
            "labelEnd": label_end,
        })
    return entries


def _score_signature(scores):
    return ", ".join(f"{letter}={scores.get(letter)}" for letter in OPTIONS)


def parse_tkp_scores(block, choices=None):
    text = normalized_text(block["lines"])
    # Sahatu TKP bundles print the rubric as a three-column table:
    # ``A | 4 | explanation``. PyMuPDF keeps each row intact after table
    # extraction, so read those cells directly before trying inline markers.
    table_scores = {}
    raw_lines = [clean_line(line) for line in block["lines"]]
    for raw_line in raw_lines:
        cells = [clean_line(cell) for cell in raw_line.split("|")]
        if len(cells) >= 3 and re.fullmatch(r"[A-E]", cells[0], re.I) and re.fullmatch(r"[1-5]", cells[1]):
            table_scores[cells[0].upper()] = int(cells[1])
    # On a few page breaks, PDF extraction moves the final rubric row into
    # separate `E`, `4`, `reason` lines. Preserve and read that row too.
    for index, line in enumerate(raw_lines[:-1]):
        if re.fullmatch(r"[A-E]", line, re.I):
            next_index = index + 1
            while next_index < len(raw_lines) and is_header(raw_lines[next_index]):
                next_index += 1
            if next_index < len(raw_lines) and re.fullmatch(r"[1-5]", raw_lines[next_index]):
                table_scores[line.upper()] = int(raw_lines[next_index])
    if len(table_scores) == 5 and sorted(table_scores.values()) == [1, 2, 3, 4, 5]:
        return table_scores

    entries = _tkp_marker_entries(text)
    scores = {letter: set() for letter in OPTIONS}
    for entry in entries:
        if entry["letter"]:
            scores[entry["letter"]].add(entry["score"])

    valid = all(len(scores[letter]) == 1 for letter in OPTIONS) and sorted(
        next(iter(scores[letter])) for letter in OPTIONS
    ) == [1, 2, 3, 4, 5]
    if valid:
        return {letter: next(iter(scores[letter])) for letter in OPTIONS}

    label_counts = [entry["letter"] for entry in entries]
    labels_complete = len(entries) == 5 and sorted(letter for letter in label_counts if letter) == list(OPTIONS)
    if not labels_complete and choices and len(entries) == 5:
        # Some PDFs mislabel repeated option letters in the explanation (e.g. a,b,c,a,b).
        # Resolve the five entries by matching the repeated option text to the question's options.
        option_tokens = {
            letter: set(normalize_stem(value).split())
            for letter, value in choices.items()
        }
        regions = []
        for index, entry in enumerate(entries):
            if entry["labelStart"] is not None and entry["labelStart"] < entry["start"]:
                region = text[entry["labelStart"]:entry["start"]]
            else:
                next_start = entries[index + 1]["start"] if index + 1 < len(entries) else len(text)
                region = text[entry["end"]:next_start]
            regions.append(set(normalize_stem(region).split()))

        def similarity(region_tokens, choice_tokens):
            if not choice_tokens:
                return 0.0
            return len(region_tokens & choice_tokens) / len(choice_tokens)

        best_assignment = None
        best_value = -1.0
        for permutation in itertools.permutations(OPTIONS):
            value = sum(
                similarity(regions[index], option_tokens[letter])
                for index, letter in enumerate(permutation)
            )
            if value > best_value:
                best_value = value
                best_assignment = permutation
        if best_assignment is not None:
            aligned = {
                letter: entries[index]["score"]
                for index, letter in enumerate(best_assignment)
            }
            if sorted(aligned.values()) == [1, 2, 3, 4, 5]:
                return aligned

    if len(entries) != 5:
        raise ValueError(
            f"Skor TKP pada pembahasan sumber tidak lengkap: ditemukan {len(entries)} penanda skor."
        )
    if not labels_complete:
        raise ValueError(
            f"Label opsi pada skor TKP sumber tidak lengkap/ganda: {label_counts}."
        )
    raise ValueError(
        f"Skor TKP pada pembahasan sumber tidak unik (harus tepat 1–5): {_score_signature({k: sorted(v)[0] if len(v) == 1 else sorted(v) for k, v in scores.items()})}."
    )


def parse_excluded_question(value):
    number_text, separator, reason = value.partition("=")
    if not separator or not number_text.isdecimal() or not reason.strip():
        raise argparse.ArgumentTypeError("Gunakan format NUMBER=alasan.")
    number = int(number_text)
    if number < 1:
        raise argparse.ArgumentTypeError("Nomor soal yang dikecualikan harus lebih dari 0.")
    return number, reason.strip()


def extract_question_images(source_path, question_blocks, output_dir, url_prefix):
    """Render each figure question as a clean crop with its diagram and choices."""
    import pymupdf

    output_dir = Path(output_dir)
    output_dir.mkdir(parents=True, exist_ok=True)
    assets = {}
    with pymupdf.open(source_path) as document:
        question_numbers = {block["number"] for block in question_blocks}
        for block in question_blocks:
            number = block["number"]
            found = None
            for page_number in block["pages"]:
                page = document[page_number - 1]
                markers = []
                for text_block in page.get_text("dict")["blocks"]:
                    text_lines = text_block.get("lines", [])
                    for line_index, line in enumerate(text_lines):
                        line_text = clean_line("".join(span["text"] for span in line["spans"]))
                        match = NUMBERED_LINE.match(line_text)
                        bbox = line["bbox"]
                        if not match and re.fullmatch(r"\d{1,3}", line_text) and line_index + 1 < len(text_lines):
                            punctuation_line = text_lines[line_index + 1]
                            punctuation = clean_line("".join(span["text"] for span in punctuation_line["spans"]))
                            if punctuation == ".":
                                match = re.match(r"(\d{1,3})", line_text)
                                bbox = (
                                    min(bbox[0], punctuation_line["bbox"][0]), min(bbox[1], punctuation_line["bbox"][1]),
                                    max(bbox[2], punctuation_line["bbox"][2]), max(bbox[3], punctuation_line["bbox"][3]),
                                )
                        if not match and re.fullmatch(r"\d{1,3}", line_text):
                            match = re.match(r"(\d{1,3})", line_text)
                        if match and int(match.group(1)) in question_numbers:
                            markers.append({
                                "number": int(match.group(1)),
                                "bbox": bbox,
                                "x": (bbox[0] + bbox[2]) / 2,
                                "y": bbox[1],
                            })
                found = next((item for item in markers if item["number"] == number), None)
                if found:
                    break
            if not found:
                raise ValueError(f"Gambar soal figural {number} tidak ditemukan pada halaman sumber.")

            page = document[page_number - 1]
            page_markers = [
                item for item in markers
                if item["number"] in question_numbers
            ]
            xs = [item["x"] for item in page_markers]
            two_columns = bool(xs and max(xs) - min(xs) > page.rect.width * 0.35)
            if two_columns:
                mid = (min(xs) + max(xs)) / 2
                if found["x"] < mid:
                    x0, x1 = 32, page.rect.width / 2 - 12
                else:
                    x0, x1 = page.rect.width / 2 + 12, page.rect.width - 32
                same_column = [item for item in page_markers if (item["x"] < mid) == (found["x"] < mid)]
            else:
                x0, x1 = 32, page.rect.width - 32
                same_column = page_markers
            lower_markers = [item for item in same_column if item["y"] > found["y"] + 5]
            next_marker = min(lower_markers, key=lambda item: item["y"], default=None)
            y0 = max(24, found["bbox"][1] - 10)
            y1 = (next_marker["y"] - 10) if next_marker else (page.rect.height - 42)
            if y1 <= y0 + 30:
                y1 = min(page.rect.height - 30, y0 + 240)
            clip = pymupdf.Rect(x0, y0, x1, y1)
            pixmap = page.get_pixmap(matrix=pymupdf.Matrix(1.5, 1.5), clip=clip, alpha=False)
            filename = f"q{number:03d}.png"
            pixmap.save(output_dir / filename)
            assets[number] = {
                "imageSrc": f"{url_prefix.rstrip('/')}/{filename}",
                "imageAlt": f"Diagram dan pilihan gambar soal figural {number}",
            }
    return assets


def figural_worksheet_blocks(source_path, start_index, end_index, expected_count):
    """Create ordered metadata blocks for older multi-column image worksheets."""
    import pymupdf

    found = {}
    with pymupdf.open(source_path) as document:
        for page_index in range(start_index, end_index):
            page = document[page_index]
            for text_block in page.get_text("dict")["blocks"]:
                text_lines = text_block.get("lines", [])
                for line_index, line in enumerate(text_lines):
                    line_text = clean_line("".join(span["text"] for span in line["spans"]))
                    match = NUMBERED_LINE.match(line_text)
                    if not match and re.fullmatch(r"\d{1,3}", line_text) and line_index + 1 < len(text_lines):
                        punctuation = clean_line("".join(
                            span["text"] for span in text_lines[line_index + 1].get("spans", [])
                        ))
                        if punctuation == ".":
                            match = re.match(r"(\d{1,3})", line_text)
                    if not match and re.fullmatch(r"\d{1,3}", line_text):
                        match = re.match(r"(\d{1,3})", line_text)
                    if match:
                        number = int(match.group(1))
                        if 1 <= number <= expected_count:
                            found.setdefault(number, page_index + 1)
    wanted = list(range(1, expected_count + 1))
    missing = [number for number in wanted if number not in found]
    if missing:
        raise ValueError(f"Nomor soal figural tidak ditemukan di tata letak gambar: {missing}.")
    return [
        {"number": number, "pages": [found[number]], "lines": [f"{number}. Pilih gambar yang tepat untuk melengkapi pola."]}
        for number in wanted
    ]


def build_items(
    questions,
    explanations,
    category,
    subcategory,
    id_prefix,
    source_pdf,
    collection_id,
    collection_name,
    model_id,
    excluded_questions=None,
    held_reason=None,
    explanation_pages=None,
    answer_key_map=None,
    image_assets=None,
):
    excluded_questions = dict(excluded_questions or {})
    if held_reason:
        for block in questions:
            excluded_questions.setdefault(block["number"], held_reason)
    explanation_by_number = {block["number"]: block for block in (explanations or [])}
    question_numbers = {block["number"] for block in questions}
    unknown_exclusions = set(excluded_questions) - question_numbers
    if unknown_exclusions:
        numbers = ", ".join(str(number) for number in sorted(unknown_exclusions))
        raise ValueError(f"Nomor pengecualian tidak ditemukan di PDF: {numbers}.")

    def make_excluded(number, reason, question_block, explanation_block=None):
        return {
            "number": number,
            "reason": reason,
            "source": {
                "pdf": source_pdf,
                "questionPages": question_block["pages"],
                "explanationPages": (
                    explanation_block["pages"]
                    if explanation_block is not None
                    else list(explanation_pages or [])
                ),
                "collectionId": collection_id,
                "collectionName": collection_name,
                "modelId": model_id,
                "questionLines": question_block["lines"],
                "explanationLines": explanation_block["lines"] if explanation_block is not None else [],
            },
        }

    items = []
    excluded_items = []
    for question_block in questions:
        number = question_block["number"]
        explanation_block = explanation_by_number.get(number)
        if number in excluded_questions:
            excluded_items.append(
                make_excluded(number, excluded_questions[number], question_block, explanation_block)
            )
            continue
        if explanation_block is None:
            raise ValueError(f"Pembahasan soal {number} tidak ditemukan di PDF.")

        clean_explanation_block = dict(explanation_block)
        explanation_lines = list(explanation_block["lines"])
        if explanation_lines and re.match(
            r"^(?:Nomor|Soal)\s+\d{1,3}(?:\s*[·•].*)?$",
            clean_line(explanation_lines[0]), re.I
        ):
            explanation_lines = explanation_lines[1:]
        clean_explanation_block["lines"] = explanation_lines

        if category == "TKP":
            try:
                stem, choices = parse_question(question_block)
                tkp_scores = parse_tkp_scores(explanation_block, choices)
            except ValueError as exc:
                excluded_items.append(
                    make_excluded(number, str(exc), question_block, explanation_block)
                )
                continue
            answer = None
            # Remove the heading from its source line before joining wrapped
            # paragraph lines. Removing it after normalization would consume
            # every prose line up to the first table row.
            explanation_lines = list(explanation_block["lines"])
            first_section = next((
                index for index, line in enumerate(explanation_lines)
                if clean_line(line).casefold() == "maksud soal"
            ), None)
            if first_section is not None:
                # The numbered title can wrap onto a second line before the
                # first section heading (often at a page or column boundary).
                explanation_lines = explanation_lines[first_section:]
            elif explanation_lines and re.match(
                r"^(?:Nomor|Soal)\s+\d{1,3}(?:\s*[·•].*)?$",
                clean_line(explanation_lines[0]), re.I
            ):
                explanation_lines = explanation_lines[1:]
            explanation = format_tkp_explanation(explanation_lines)
        else:
            is_figural = category == "TIU" and "figural" in subcategory.casefold()
            if is_figural:
                # Figure answer choices are embedded in the PDF artwork. Text extraction
                # can mistake footer/header glyphs for A–E option labels, so keep the
                # instruction as the prompt and render the complete original question.
                stem_lines = []
                for line_index, raw_line in enumerate(question_block["lines"]):
                    line = clean_line(raw_line)
                    if line_index == 0 and NUMBERED_LINE.match(line):
                        line = NUMBERED_LINE.match(line).group(2).strip()
                    if (
                        not line
                        or "sahatu academy" in line.casefold()
                        or "dilarang disebarluaskan" in line.casefold()
                        or re.match(r"^Halaman\s+\d+\b", line, re.I)
                        or re.match(r"^Figural\s+.+#\d+\s*$", line, re.I)
                    ):
                        continue
                    stem_lines.append(line)
                stem = normalized_layout_text(stem_lines) or "Pilih gambar yang tepat untuk melengkapi pola."
                choices = {key: f"Gambar {key}" for key in OPTIONS}
            else:
                stem, choices = parse_question(question_block)
            try:
                answer, explanation = parse_explanation(clean_explanation_block, choices)
            except ValueError:
                answer = (answer_key_map or {}).get(number)
                if answer is None:
                    raise
                explanation = normalized_layout_text(clean_explanation_block["lines"])
            explanation = re.sub(
                r"^(?:Nomor|Soal)\s+\d{1,3}(?:\s*[·•][^\n]*)?\s*(?:\n|$)", "", explanation, count=1, flags=re.I
            )
            explanation = re.sub(
                r"(?:©\s*SAHATU Academy|Khusus pembeli,?\s*dilarang disebarluaskan|"
                r"KUMPULAN LATIHAN SOAL|SKD CPNS DAN SEKOLAH KEDINASAN|"
                r"Halaman\s+\d+|Figural\s+[^\n]+#\d+)",
                "", explanation, flags=re.I
            ).strip()
            explanation = re.sub(
                r"^Jawaban(?:nya)?(?:\s+Tepat)?\s*[:\-]?\s*\(?[A-E]\)?[.:]?\s*",
                "", explanation, count=1, flags=re.I
            ).strip()
            tkp_scores = None
        items.append({
            "id": f"{id_prefix}-{number:03d}",
            "kategori": category,
            "subkategori": subcategory,
            "pertanyaan": stem,
            "pilihan": choices,
            "jawaban": answer,
            "pembahasan": explanation,
            "tkpScores": tkp_scores,
            **(image_assets or {}).get(number, {}),
            "source": {
                "pdf": source_pdf,
                "questionPages": question_block["pages"],
                "explanationPages": explanation_block["pages"],
                "collectionId": collection_id,
                "collectionName": collection_name,
                "modelId": model_id,
            },
            "reviewStatus": "pending",
        })
    return items, excluded_items


def token_set(text):
    return {word for word in normalize_stem(text).split() if len(word) >= 2}


def jaccard(left, right):
    if not left or not right:
        return 0
    return len(left & right) / len(left | right)


def find_duplicate_candidates(items, bank_path, category=None, threshold=0.78):
    existing = []
    if bank_path.exists():
        bank = json.loads(bank_path.read_text(encoding="utf-8"))
        existing = [
            item for item in bank
            if category is None or item.get("kategori") == category
        ]
    candidates = {}

    for index, item in enumerate(items):
        stem = normalize_stem(item["pertanyaan"])
        tokens = token_set(item["pertanyaan"])
        matches = []
        comparisons = [(previous, "bank") for previous in existing]
        comparisons.extend((previous, "same-batch") for previous in items[:index])
        for previous, match_source in comparisons:
            previous_stem = normalize_stem(previous.get("pertanyaan", ""))
            previous_subcategory = str(previous.get("subkategori") or "").strip().casefold()
            same_subcategory = previous_subcategory == item["subkategori"].casefold()
            score = 1.0 if stem == previous_stem else jaccard(tokens, token_set(previous.get("pertanyaan", "")))
            if score == 1.0 or (same_subcategory and score >= threshold):
                matches.append({
                    "id": previous.get("id"),
                    "matchSource": match_source,
                    "similarity": round(score, 3),
                    "pertanyaan": previous.get("pertanyaan", ""),
                })
        if matches:
            candidates[item["id"]] = matches
    return candidates


def extract_batch(
    source_path,
    expected_count,
    category,
    subcategory,
    id_prefix,
    source_pdf,
    collection_id,
    collection_name,
    model_id,
    excluded_questions=None,
    held_reason=None,
    image_output_dir=None,
    image_url_prefix="",
):
    try:
        import pymupdf
    except ImportError as exc:
        raise RuntimeError("PyMuPDF dibutuhkan. Pasang pada Python lokal dengan `python -m pip install pymupdf`.") from exc

    with pymupdf.open(source_path) as document:
        pages = [(index + 1, extract_page_text(page)) for index, page in enumerate(document)]

    heading_index = None
    for page_index, (_, text) in enumerate(pages):
        if any(
            is_section_heading(line) or clean_line(line).casefold() == "pembahasan"
            for line in text.splitlines()
        ):
            heading_index = page_index
            break
    if heading_index is None:
        raise ValueError("Bagian PEMBAHASAN tidak ditemukan.")

    question_start_index = 0
    question_candidate_found = False
    # Prefer a page with a numbered question 1 and a nearby complete A-E option
    # set. This avoids picking numbered study notes or a prose mention of "Soal".
    for page_index, (_, text) in enumerate(pages[:heading_index]):
        lines = text.splitlines()
        for line_index, raw_line in enumerate(lines):
            match = NUMBERED_LINE.match(clean_line(raw_line))
            if not match or int(match.group(1)) != 1:
                continue
            candidate = "\n".join(lines[line_index:line_index + 160])
            option_letters = {m.group(1).upper() for m in OPTION_MARKER.finditer(candidate)}
            if set(OPTIONS).issubset(option_letters):
                question_start_index = page_index
                question_candidate_found = True
                break
        if question_candidate_found:
            break
    if not question_candidate_found:
        for page_index, (_, text) in enumerate(pages[:heading_index]):
            if any(clean_line(line).casefold() == "soal" for line in text.splitlines()):
                question_start_index = page_index
                break

    answer_key_index = next((
        page_index
        for page_index, (_, text) in enumerate(pages[question_start_index:heading_index], question_start_index)
        if any(clean_line(line).casefold() == "kunci jawaban" for line in text.splitlines())
    ), None)
    answer_key_map = {}
    if answer_key_index is not None:
        for _, text in pages[answer_key_index:heading_index]:
            for line in text.splitlines():
                cells = [clean_line(cell) for cell in line.split("|")]
                if len(cells) > 1:
                    for index in range(0, len(cells) - 1, 2):
                        answer_cell = re.fullmatch(r"\(?\s*([A-E])\s*\)?", cells[index + 1], re.I)
                        if cells[index].isdigit() and answer_cell:
                            answer_key_map[int(cells[index])] = answer_cell.group(1).upper()
                else:
                    pair = re.match(r"^\s*(\d{1,3})\s+\(?([A-E])\)?\s*$", clean_line(line), re.I)
                    if pair:
                        answer_key_map[int(pair.group(1))] = pair.group(2).upper()
    is_figural_worksheet = category == "TIU" and "figural" in subcategory.casefold() and source_path.name.casefold().endswith((".pdf")) and ("20 soal" in source_path.name.casefold() or "matriks" in source_path.name.casefold())
    if is_figural_worksheet:
        question_end_index = answer_key_index if answer_key_index is not None else heading_index
        questions = figural_worksheet_blocks(source_path, question_start_index, question_end_index, expected_count)
    elif answer_key_index is not None:
        questions = numbered_blocks(pages[question_start_index:answer_key_index], expected_count)
    else:
        questions = numbered_blocks(pages[question_start_index:heading_index], expected_count)

    if held_reason:
        explanations = None
        explanation_pages = [page_number for page_number, _ in pages[heading_index:]]
    elif answer_key_index is not None and any(
        re.match(r"^(?:Nomor|Soal)\s+\d{1,3}(?:\s*[·•]|\s+[–—-]|\s*$)", clean_line(line), re.I)
        for _, text in pages[heading_index:]
        for line in text.splitlines()
    ):
        explanations = []
        current = None
        for page_number, text in pages[heading_index:]:
            for raw_line in text.splitlines():
                line = clean_line(raw_line)
                if (
                    not line
                    or is_header(line)
                    or "sahatu academy" in line.casefold()
                    or "dilarang disebarluaskan" in line.casefold()
                    or re.match(r"^Halaman\s+\d+\b", line, re.I)
                ):
                    continue
                heading = re.match(r"^(?:Nomor|Soal)\s+(\d{1,3})(?:\s*[·•]|\s+[–—-]|\s*$)", line, re.I)
                if heading:
                    if current is not None:
                        explanations.append(current)
                    current = {"number": int(heading.group(1)), "pages": [page_number], "lines": [line]}
                elif current is not None:
                    current["lines"].append(line)
                    if current["pages"][-1] != page_number:
                        current["pages"].append(page_number)
        if current is not None:
            explanations.append(current)
        explanations = [block for block in explanations if 1 <= block["number"] <= expected_count]
        actual = [block["number"] for block in explanations]
        wanted = list(range(1, expected_count + 1))
        if actual != wanted:
            raise ValueError(f"Nomor pembahasan tidak berurutan: ditemukan {actual}, diharapkan {wanted}.")
        explanation_pages = None
    else:
        explanation_source = pages[heading_index:]
        answer_marker = re.compile(r"^\s*\d{1,3}[.)]\s*Jawaban(?:\s+Tepat)?\s*[:\-]", re.I)
        for page_offset, (page_number, text) in enumerate(explanation_source):
            lines = text.splitlines()
            marker_index = next((
                i for i, line in enumerate(lines)
                if answer_marker.match(clean_line(line))
                or (
                    NUMBERED_LINE.match(clean_line(line))
                    and not NUMBERED_LINE.match(clean_line(line)).group(2).strip()
                    and i + 1 < len(lines)
                    and re.match(r"^Jawaban(?:\s+Tepat)?\s*[:\-]", clean_line(lines[i + 1]), re.I)
                )
            ), None)
            if marker_index is not None:
                explanation_source = [
                    (page_number, "\n".join(lines[marker_index:])),
                    *explanation_source[page_offset + 1:],
                ]
                break
        explanations = numbered_blocks(explanation_source, expected_count)
        explanation_pages = None
    image_assets = {}
    if image_output_dir:
        image_assets = extract_question_images(
            source_path,
            questions,
            image_output_dir,
            image_url_prefix,
        )
    return build_items(
        questions,
        explanations,
        category,
        subcategory,
        id_prefix,
        source_pdf,
        collection_id,
        collection_name,
        model_id,
        excluded_questions,
        held_reason,
        explanation_pages,
        answer_key_map,
        image_assets,
    )


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source", type=Path, required=True, help="Path to the source PDF.")
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("--bank", type=Path, default=Path("data/questions.json"))
    parser.add_argument("--expected-count", type=int, required=True)
    parser.add_argument("--category", choices=("TWK", "TIU", "TKP"), required=True)
    parser.add_argument("--subcategory", required=True)
    parser.add_argument("--id-prefix", required=True)
    parser.add_argument("--source-pdf", required=True)
    parser.add_argument("--batch", required=True)
    parser.add_argument("--collection-id", required=True)
    parser.add_argument("--collection-name", required=True)
    parser.add_argument("--model-id", choices=("model-baru", "model-lama"), required=True)
    parser.add_argument("--publisher", default="Tegar Indera Hidayat")
    parser.add_argument("--image-output-dir", type=Path)
    parser.add_argument("--image-url-prefix", default="")
    parser.add_argument(
        "--exclude-question",
        action="append",
        type=parse_excluded_question,
        default=[],
        metavar="NUMBER=REASON",
        help="Keep a source-inconsistent question in excludedItems, not the extracted batch.",
    )
    parser.add_argument(
        "--hold-all",
        metavar="REASON",
        help="Hold every question in excludedItems without parsing explanations (for image-only explanation pages).",
    )
    parser.add_argument("--overwrite", action="store_true")
    args = parser.parse_args()

    output = args.output.resolve()
    if output.exists() and not args.overwrite:
        parser.error(f"Output sudah ada: {output} (gunakan --overwrite untuk mengganti).")
    excluded_questions = dict(args.exclude_question)
    if len(excluded_questions) != len(args.exclude_question):
        parser.error("--exclude-question tidak boleh memuat nomor yang sama lebih dari sekali.")
    if args.hold_all and args.exclude_question:
        parser.error("--hold-all tidak dapat digabung dengan --exclude-question.")

    try:
        items, excluded_items = extract_batch(
            args.source.resolve(),
            args.expected_count,
            args.category,
            args.subcategory,
            args.id_prefix,
            args.source_pdf,
            args.collection_id,
            args.collection_name,
            args.model_id,
            excluded_questions,
            args.hold_all.strip() if args.hold_all else None,
            args.image_output_dir.resolve() if args.image_output_dir else None,
            args.image_url_prefix,
        )
        duplicate_candidates = find_duplicate_candidates(
            items,
            args.bank.resolve(),
            category=args.category,
        )
    except (OSError, ValueError, RuntimeError, json.JSONDecodeError) as exc:
        print(f"[ERROR] {exc}", file=sys.stderr)
        return 1

    batch = {
        "schemaVersion": 1,
        "batch": args.batch,
        "generatedOn": date.today().isoformat(),
        "publicationStatus": "staging-only",
        "reviewStatus": "pending-human-review",
        "source": {
            "pdf": args.source_pdf,
            "publisher": args.publisher,
            "licenseStatus": "user-asserted-not-independently-verified",
            "licenseNote": "User states Tegar Indera Hidayat granted redistribution permission via direct message after purchase; permission was not independently verified by the assistant.",
            "collectionId": args.collection_id,
            "collectionName": args.collection_name,
            "modelId": args.model_id,
        },
        "counts": {
            "questions": len(items),
            "excludedQuestions": len(excluded_items),
            "duplicateCandidates": len(duplicate_candidates),
            "itemsWithDuplicateCandidates": len(duplicate_candidates),
        },
        "duplicateCandidates": duplicate_candidates,
        "excludedItems": excluded_items,
        "items": items,
    }

    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text(json.dumps(batch, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"[STAGED] {len(items)} soal -> {output}")
    print(f"[HELD] {len(excluded_items)} soal dikecualikan karena masalah sumber.")
    print(f"[REVIEW] {len(duplicate_candidates)} soal memiliki kandidat duplikasi di data/questions.json.")
    print("[SAFEGUARD] Batch belum dipublikasikan; seluruh soal berstatus pending-human-review.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
