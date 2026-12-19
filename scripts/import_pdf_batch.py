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
OPTION_LINE = re.compile(r"^\s*([A-Ea-e])\s*[.)]\s*(.*)$")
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
    return re.sub(r"\s+", " ", line).strip()


def extract_page_text(page):
    lines = []
    for block in page.get_text("dict")["blocks"]:
        for line in block.get("lines", []):
            lines.append(line["spans"])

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
        match = OPTION_LINE.match(line)
        if match:
            key = match.group(1).upper()
            if key in pilihan:
                raise ValueError(f"Opsi {key} berulang pada soal {block['number']}.")
            active_option = key
            pilihan[key] = [match.group(2)]
        elif active_option:
            pilihan[active_option].append(line)
        else:
            stem_lines.append(line)

    missing = [key for key in OPTIONS if key not in pilihan]
    if missing:
        raise ValueError(f"Soal {block['number']} kehilangan opsi: {', '.join(missing)}.")

    stem = normalized_text(stem_lines)
    choices = {key: normalized_text(pilihan[key]) for key in OPTIONS}
    if not stem or any(not value for value in choices.values()):
        raise ValueError(f"Pertanyaan atau opsi kosong pada soal {block['number']}.")
    return stem, choices


def parse_explanation(block, choices=None):
    text = normalized_text(block["lines"])
    match = re.search(
        r"\b(?:Jawaban|Jawban)(?:nya)?(?:\s+Tepat)?\s*[:\-]?\s*([A-E])(?:[.:\s])",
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
        r"\b(?:Jawaban|Jawban)(?:nya)?(?:\s+Tepat)?\s*[:\-]?\s*([A-E])\b",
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
            explanation = re.sub(
                r"^\d{1,3}\.\s*", "", normalized_text(explanation_block["lines"]), count=1
            )
        else:
            stem, choices = parse_question(question_block)
            answer, explanation = parse_explanation(explanation_block, choices)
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

    questions = numbered_blocks(pages[:heading_index], expected_count)
    if held_reason:
        explanations = None
        explanation_pages = [page_number for page_number, _ in pages[heading_index:]]
    else:
        explanations = numbered_blocks(pages[heading_index:], expected_count)
        explanation_pages = None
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
            "publisher": "Yudi Pilato",
            "licenseStatus": "user-asserted-not-independently-verified",
            "licenseNote": "Pengguna menyatakan izin penggunaan dan publikasi ulang gratis.",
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
