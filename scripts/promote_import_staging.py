#!/usr/bin/env python3
"""Promote staging-only import batches into the local SKD question bank.

The script is intentionally conservative:
- only reads batches whose publicationStatus is still ``staging-only``;
- validates every item before writing anything;
- refuses ID collisions;
- holds an item whose normalized stem already exists in the bank or an
  earlier promoted item, because the app and shard builder require unique
  question stems;
- writes the bank and updates the source batch with promotion metadata.

It does not rebuild shards or deploy anything.
"""

import argparse
import json
import re
import sys
from datetime import date
from pathlib import Path

OPTIONS = ("A", "B", "C", "D", "E")


def normalize_stem(text):
    return re.sub(
        r"\s+",
        " ",
        re.sub(r"[^\w\s]", " ", str(text).casefold(), flags=re.UNICODE),
    ).strip()


def load_json(path):
    with path.open(encoding="utf-8") as handle:
        return json.load(handle)


def validate_item(item, filename):
    item_id = item.get("id")
    if not item_id:
        raise ValueError(f"{filename}: item tanpa id.")
    if item.get("kategori") not in ("TWK", "TIU", "TKP"):
        raise ValueError(f"{filename}:{item_id}: kategori tidak valid.")
    if not str(item.get("subkategori") or "").strip():
        raise ValueError(f"{filename}:{item_id}: subkategori kosong.")
    if not str(item.get("pertanyaan") or "").strip():
        raise ValueError(f"{filename}:{item_id}: pertanyaan kosong.")
    if not str(item.get("pembahasan") or "").strip():
        raise ValueError(f"{filename}:{item_id}: pembahasan kosong.")
    choices = item.get("pilihan")
    if not isinstance(choices, dict) or list(choices) != list(OPTIONS):
        raise ValueError(f"{filename}:{item_id}: pilihan harus A-E berurutan.")
    if any(not str(value).strip() for value in choices.values()):
        raise ValueError(f"{filename}:{item_id}: ada opsi kosong.")
    choice_key = (
        (lambda value: " ".join(str(value).split()))
        if item["kategori"] == "TWK"
        else (lambda value: " ".join(str(value).split()).casefold())
    )
    if len({choice_key(value) for value in choices.values()}) != 5:
        raise ValueError(f"{filename}:{item_id}: ada opsi dengan teks kembar.")
    source = item.get("source")
    if not isinstance(source, dict):
        raise ValueError(f"{filename}:{item_id}: source tidak ada.")
    for key in ("pdf", "questionPages", "explanationPages", "collectionId", "collectionName", "modelId"):
        if key not in source:
            raise ValueError(f"{filename}:{item_id}: source.{key} tidak ada.")
    if not source["questionPages"] or not source["explanationPages"]:
        raise ValueError(f"{filename}:{item_id}: halaman sumber tidak lengkap.")

    if item["kategori"] == "TKP":
        if item.get("jawaban") is not None:
            raise ValueError(f"{filename}:{item_id}: TKP harus memakai jawaban null.")
        scores = item.get("tkpScores")
        if not isinstance(scores, dict) or list(scores) != list(OPTIONS):
            raise ValueError(f"{filename}:{item_id}: tkpScores harus A-E.")
        if sorted(scores.values()) != [1, 2, 3, 4, 5]:
            raise ValueError(f"{filename}:{item_id}: tkpScores harus unik 1-5.")
    else:
        if item.get("jawaban") not in OPTIONS:
            raise ValueError(f"{filename}:{item_id}: jawaban non-TKP harus A-E.")
        if item.get("tkpScores") is not None:
            raise ValueError(f"{filename}:{item_id}: tkpScores non-TKP harus null.")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--staging-dir", type=Path, default=Path("data/import-staging"))
    parser.add_argument("--bank", type=Path, default=Path("data/questions.json"))
    parser.add_argument(
        "--include",
        nargs="+",
        required=True,
        metavar="FILE",
        help="Staging JSON filenames to promote, relative to --staging-dir.",
    )
    parser.add_argument("--dry-run", action="store_true")
    args = parser.parse_args()

    staging_dir = args.staging_dir.resolve()
    bank_path = args.bank.resolve()
    bank = load_json(bank_path)
    if not isinstance(bank, list):
        raise ValueError("Bank soal harus berupa array JSON.")

    existing_ids = {str(item.get("id")) for item in bank}
    existing_stems = {}
    for item in bank:
        stem = normalize_stem(item.get("pertanyaan", ""))
        if stem:
            existing_stems.setdefault(stem, str(item.get("id")))

    pending_batches = []
    seen_ids = set(existing_ids)
    seen_stems = dict(existing_stems)
    total_imported = 0
    total_held = 0

    for filename in args.include:
        path = staging_dir / filename
        batch = load_json(path)
        if batch.get("publicationStatus") != "staging-only":
            print(f"[SKIP] {filename}: publicationStatus={batch.get('publicationStatus')!r}")
            continue

        source = batch.get("source") or {}
        if source.get("licenseStatus") != "user-asserted-not-independently-verified":
            raise ValueError(f"{filename}: licenseStatus tidak sesuai.")
        if batch.get("reviewStatus") != "pending-human-review":
            raise ValueError(f"{filename}: reviewStatus batch tidak sesuai.")

        imported = []
        held = []
        for item in batch.get("items", []):
            validate_item(item, filename)
            item_id = str(item["id"])
            if item_id in seen_ids:
                raise ValueError(f"{filename}:{item_id}: ID sudah ada di bank/staging sebelumnya.")
            stem = normalize_stem(item.get("pertanyaan", ""))
            # Figural packets use the same short instruction for many distinct
            # image-based questions. The image asset is part of their identity.
            if item.get("imageSrc"):
                stem = f"{stem} image:{item['imageSrc']}"
            if stem in seen_stems:
                held.append({
                    "id": item_id,
                    "reason": (
                        f"Stem identik dengan {seen_stems[stem]}; bank mensyaratkan teks "
                        "pertanyaan unik. Item tetap di staging untuk revisi editorial."
                    ),
                })
                continue
            seen_ids.add(item_id)
            seen_stems[stem] = item_id
            imported.append(item)

        pending_batches.append({
            "filename": filename,
            "path": path,
            "batch": batch,
            "imported": imported,
            "held": held,
        })
        total_imported += len(imported)
        total_held += len(held)
        print(f"[CHECK] {filename}: {len(imported)} siap, {len(held)} ditahan.")

    if args.dry_run:
        print(f"[DRY-RUN] {total_imported} soal akan ditambahkan, {total_held} ditahan.")
        return 0

    promoted_on = date.today().isoformat()
    for entry in pending_batches:
        if not entry["imported"]:
            continue
        bank.extend(entry["imported"])
        entry["batch"]["publicationStatus"] = "imported-to-local-bank"
        entry["batch"]["promotion"] = {
            "promotedOn": promoted_on,
            "bank": "data/questions.json",
            "importedQuestions": len(entry["imported"]),
            "heldQuestions": len(entry["held"]),
            "heldItems": entry["held"],
            "note": (
                "Diimpor ke bank lokal tanpa deployment. Review manusia dan "
                "publikasi produksi tetap pending."
            ),
        }
        entry["path"].write_text(
            json.dumps(entry["batch"], ensure_ascii=False, indent=2) + "\n",
            encoding="utf-8",
        )

    bank_path.write_text(
        json.dumps(bank, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    print(f"[PROMOTED] {total_imported} soal -> {bank_path}")
    print(f"[HELD] {total_held} soal tetap di staging karena stem duplikat.")
    print("[NEXT] Bangun ulang shard, jalankan validator, tes fokus, dan build.")
    return 0


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except (OSError, ValueError, json.JSONDecodeError) as exc:
        print(f"[ERROR] {exc}", file=sys.stderr)
        raise SystemExit(1)
