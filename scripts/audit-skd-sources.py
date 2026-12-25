"""Audit provenance and structure of existing SKD questions against supplied PDFs.

Reads source PDFs only. Writes derived audit results only with --write.
Text matching is a screening aid and does not establish semantic correctness.
"""
import argparse
import collections
import difflib
import json
import re
import unicodedata
from pathlib import Path

import pymupdf

APP = Path(__file__).resolve().parents[1]
ROOT = APP.parent
SOURCES = {
    "cpns-by-yudi": "Paket Materi + Soal + Pembahasan SKD CPNS by Yudi",
    "sahatu-tkp": "Lynk Materi dan Soal TKP - sahatu.id (TUNGGU ACC ADMIN)",
    "sahatu-tiu": "Lynk Soal TIU SKD CPNS (1800++) - sahatu.id",
    "sahatu-twk": "Lynk Soal TWK SKD CPNS - sahatu.id-20261219T153951Z-1-001",
}
MATERIAL = "Lynk Materi TWK SKD CPNS - sahatu.id-20261219T164506Z-1-001"
EXPECTED = {"sahatu-tiu": "TIU", "sahatu-twk": "TWK", "sahatu-tkp": "TKP"}


def norm(value):
    value = unicodedata.normalize("NFKC", str(value or "")).casefold()
    return " ".join(re.findall(r"\w+|[=<>+×÷−*/√%]", value, flags=re.UNICODE))


def identity(value):
    return " ".join(unicodedata.normalize("NFKC", str(value or "")).casefold().split())


def source_section(q, collection, text):
    """Return the numbered explanation section, avoiding keys from adjacent items."""
    number = re.search(r"(\d+)$", q["id"])
    if not number:
        return ""
    n = int(number[1])
    if collection == "cpns-by-yudi":
        headings = list(re.finditer(r"(?m)^[ \t]*(\d{1,3})\.[ \t]*(?:[^\n]*)$", text))
    else:
        headings = list(re.finditer(
            r"(?im)^[ \t]*(?:Nomor|Soal)\s+(\d{1,3})(?:[ \t]*[·•–—-][^\n]*|[ \t]*\r?$)", text
        ))
    if not headings and collection != "cpns-by-yudi":
        headings = list(re.finditer(r"(?m)^[ \t]*(\d{1,3})\.[ \t\u200b]*\r?$", text))
    candidates = []
    for i, heading in enumerate(headings):
        if int(heading[1]) != n:
            continue
        end = headings[i + 1].start() if i + 1 < len(headings) else len(text)
        section = text[heading.start():end]
        if re.search(r"(?i)\bJawaban(?:nya)?\s*[:：]|✓\s*Jawaban|✓\s*[A-E]\s*[.(]", section) or q["kategori"] == "TKP":
            candidates.append(section)
    return candidates[0] if len(candidates) == 1 else ""


def source_key_check(q, collection, text, question_text=""):
    """Require an explicit key in the corresponding numbered explanation."""
    section = source_section(q, collection, text)
    if not section:
        return "unknown"
    if q["kategori"] == "TKP":
        pairs = re.findall(r"([A-E])\s*\(Skor\s*([1-5])\)", section, re.I)
        if not pairs:
            pairs = re.findall(r"(?m)^\s*([A-E])[ \t]*\r?\n\s*([1-5])[ \t]*$", section)
        if len(pairs) != 5:
            return "unknown"
        return "match" if {k.upper(): int(v) for k, v in pairs} == q["tkpScores"] else "mismatch"
    keys = re.findall(r"\bJawaban(?:nya)?(?:\s+Tepat)?\s*[:：-]\s*\(?([A-E])\)?(?=[.\s]|$)", section, re.I)
    if not keys:
        keys = re.findall(r"✓\s*([A-E])\s*[.(]", section)
    keys = {k.upper() for k in keys}
    if len(keys) != 1:
        return "unknown"
    if collection == "cpns-by-yudi":
        # Some imported choices were reordered. A printed letter alone cannot
        # establish that the selected option has the same content.
        printed = re.search(
            r"\bJawaban(?:nya)?(?:\s+Tepat)?\s*[:：-]\s*\(?[A-E]\)?[.\s]*([\s\S]*)",
            section, re.I
        )
        choice = norm((q.get("pilihan") or {}).get(q.get("jawaban"), "")).split()
        answer_text = norm(printed[1] if printed else "").split()
        if choice and answer_text[:len(choice)] == choice:
            return "match"
        key = next(iter(keys))
        if q.get("imageSrc") and "figural" in identity(q.get("subkategori")):
            return "match" if q.get("jawaban") == key else "mismatch"
        number = int(re.search(r"(\d+)$", q["id"])[1])
        start = re.search(r"(?m)^[ \t]*" + str(number) + r"\.[ \t]*", question_text)
        if not start or not choice:
            return "unknown"
        tail = question_text[start.end():]
        end = re.search(r"(?m)^[ \t]*" + str(number + 1) + r"\.[ \t]*", tail)
        if end:
            tail = tail[:end.start()]
        options = list(re.finditer(r"(?im)^[ \t]*([a-e])[.)][ \t]*", tail))
        for i, option in enumerate(options):
            if option[1].upper() != key:
                continue
            stop = options[i + 1].start() if i + 1 < len(options) else len(tail)
            printed_choice = norm(tail[option.end():stop]).split()
            if printed_choice[:len(choice)] == choice:
                return "match"
        return "unknown"
    return "match" if q.get("jawaban") in keys else "mismatch"


def match_fraction(stem, pages):
    tokens = norm(stem).split()
    page_tokens = norm(pages).split()
    if not tokens or not page_tokens:
        return 0.0
    positions = [i for i, token in enumerate(page_tokens) if token == tokens[0]]
    if not positions:
        words = set(page_tokens)
        return sum(t in words for t in tokens) / len(tokens) * 0.8
    # Measure coverage of the stem, so adjacent options do not penalize short stems.
    best = 0.0
    for i in positions:
        window = page_tokens[i:i + len(tokens) + 8]
        matcher = difflib.SequenceMatcher(None, tokens, window, autojunk=False)
        best = max(best, sum(block.size for block in matcher.get_matching_blocks()) / len(tokens))
        if best == 1.0:
            break
    return best


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--write", action="store_true")
    args = parser.parse_args()
    files = {key: list((ROOT / folder).rglob("*.pdf")) for key, folder in SOURCES.items()}
    material = list((ROOT / MATERIAL).rglob("*.pdf"))
    bank = json.loads((APP / "data/questions.json").read_text(encoding="utf-8"))
    index = {}
    for key, paths in files.items():
        for path in paths:
            index.setdefault((key, path.name.casefold()), []).append(path)
    page_cache = {}

    def pages(path):
        if path not in page_cache:
            with pymupdf.open(path) as doc:
                page_cache[path] = [page.get_text() for page in doc]
        return page_cache[path]

    records = []
    for q in bank:
        source = q.get("source") or {}
        collection = source.get("collectionId")
        if collection not in SOURCES:
            continue
        reasons = []
        category = q.get("kategori")
        if category not in ("TWK", "TIU", "TKP") or EXPECTED.get(collection, category) != category:
            reasons.append("kategori")
        stem = identity(q.get("pertanyaan"))
        if len(stem) < 12:
            reasons.append("pertanyaan")
        choices = q.get("pilihan") or {}
        options = [identity(choices.get(k)) for k in "ABCDE"]
        if not all(options) or len(set(options)) != 5:
            reasons.append("opsi")
        explanation = q.get("pembahasan") or ""
        if len(norm(explanation)) < 15:
            reasons.append("pembahasan")
        if category == "TKP":
            scores = q.get("tkpScores") or {}
            if set(scores) != set("ABCDE") or sorted(scores.values()) != [1, 2, 3, 4, 5]:
                reasons.append("skor-tkp")
        elif q.get("jawaban") not in list("ABCDE"):
            reasons.append("kunci")
        needs_image = (
            "figural" in identity(q.get("subkategori"))
            or re.search(r"(?:perhatikan|lihat|pilih|carilah)\s+(?:gambar|diagram|pola gambar)", stem)
            or all(re.fullmatch(r"gambar\s+[a-e]", opt) for opt in options)
        )
        image = q.get("imageSrc")
        if needs_image and not image:
            reasons.append("gambar-hilang")
        if image and (not image.startswith("/") or not (APP / "public" / image.lstrip("/")).is_file()):
            reasons.append("berkas-gambar")
        filename = str(source.get("pdf") or "").replace("\\", "/").split("/")[-1]
        matches = index.get((collection, filename.casefold()), [])
        if len(matches) > 1:
            suffix = str(source.get("pdf") or "").replace("\\", "/").casefold()
            matches = [p for p in matches if p.as_posix().casefold().endswith(suffix)]
        fraction = 0.0
        key_status = "unknown"
        option_matches = 0
        explanation_overlap = 0.0
        if len(matches) != 1:
            reasons.append("berkas-sumber")
        else:
            texts = pages(matches[0])
            qp = source.get("questionPages") or []
            ep = source.get("explanationPages") or []
            if not qp or not ep or any(not isinstance(n, int) or not 1 <= n <= len(texts) for n in qp + ep):
                reasons.append("halaman")
            else:
                question_text = " ".join(texts[n - 1] for n in qp)
                explanation_text = "\n".join(texts[n - 1] for n in ep)
                fraction = match_fraction(q.get("pertanyaan"), question_text)
                # Figural prompts are generic; the original image is essential.
                if image and "figural" in identity(q.get("subkategori")):
                    number = re.search(r"(\d+)$", q["id"])
                    if number and re.search(r"(?m)^\s*" + str(int(number[1])) + r"\.[\s​]", question_text):
                        fraction = 1.0
                if fraction < 0.72:
                    reasons.append("cocok-teks-rendah")
                page_words = set(norm(question_text).split())
                for option in choices.values():
                    words = norm(option).split()
                    if words and sum(word in page_words for word in words) / len(words) >= 0.8:
                        option_matches += 1
                if not image and option_matches < 5:
                    reasons.append("opsi-sumber")
                explanation_words = norm(explanation).split()[:80]
                section = source_section(q, collection, explanation_text)
                source_words = set(norm(section or explanation_text).split())
                if explanation_words:
                    explanation_overlap = sum(w in source_words for w in explanation_words) / len(explanation_words)
                if explanation_overlap < 0.65:
                    reasons.append("pembahasan-sumber")
                key_status = source_key_check(q, collection, explanation_text, question_text)
                if key_status != "match":
                    reasons.append("kunci-sumber-" + key_status)
        records.append({"id": q["id"], "category": category, "collection": collection,
                        "pdf": source.get("pdf"), "match": round(fraction, 3),
                        "keyCheck": key_status,
                        "optionMatches": option_matches, "explanationOverlap": round(explanation_overlap, 3),
                        "reasons": reasons, "reviewStatus": q.get("reviewStatus"),
                        "stem": stem + (" image:" + str(image) if image else "")})

    # Prefer better source matches, then reviewed records, then stable IDs.
    seen_ids, seen_stems = set(), set()
    for r in sorted(records, key=lambda r: (-r["match"], r["reviewStatus"] != "human-reviewed", r["id"])):
        if r["reasons"]:
            continue
        if r["id"] in seen_ids or r["stem"] in seen_stems:
            r["reasons"].append("duplikat")
        else:
            seen_ids.add(r["id"])
            seen_stems.add(r["stem"])
    accepted = [r for r in records if not r["reasons"]]
    summary = {
        "sourcePdfCounts": {**{k: len(v) for k, v in files.items()}, "materi-twk": len(material)},
        "candidates": len(records), "accepted": len(accepted),
        "byCategory": dict(collections.Counter(r["category"] for r in accepted)),
        "byCollection": dict(collections.Counter(r["collection"] for r in accepted)),
        "excludedReasons": dict(collections.Counter(reason for r in records for reason in r["reasons"])),
    }
    print(json.dumps(summary, ensure_ascii=False, indent=2))
    if args.write:
        out = APP / "data"
        (out / "skd-curated-ids.json").write_text(
            json.dumps(sorted(r["id"] for r in accepted), ensure_ascii=False, separators=(",", ":")) + "\n",
            encoding="utf-8")
        for r in records:
            del r["stem"]
        (out / "skd-source-audit.json").write_text(
            json.dumps({"summary": summary, "items": records}, ensure_ascii=False, indent=2) + "\n",
            encoding="utf-8")


if __name__ == "__main__":
    main()
