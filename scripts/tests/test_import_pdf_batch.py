import argparse
import unittest
import json
import tempfile
from pathlib import Path

from scripts.import_pdf_batch import (
    build_items,
    find_duplicate_candidates,
    numbered_blocks,
    parse_excluded_question,
    parse_explanation,
    parse_question,
)


class ImportPdfBatchTests(unittest.TestCase):
    def test_numbered_block_tracks_pages_across_page_break(self):
        blocks = numbered_blocks([
            (1, "1. Stem soal\nbaris lanjutan\na. Pilihan satu"),
            (2, "baris opsi\nb. Pilihan dua\nc. Pilihan tiga\nd. Pilihan empat\ne. Pilihan lima"),
        ], 1)

        self.assertEqual(blocks[0]["pages"], [1, 2])
        stem, choices = parse_question(blocks[0])
        self.assertEqual(stem, "Stem soal baris lanjutan")
        self.assertEqual(choices["A"], "Pilihan satu baris opsi")

    def test_header_filter_preserves_nationalism_term_in_question_text(self):
        blocks = numbered_blocks([
            (1, "BY : YUDI PILATO\nNASIONALISME\nTWK – SKD CPNS\nNASIONALISME\n1. Makna nasionalisme\nNASIONALISME\nadalah persatuan.\na. Satu\nb. Dua\nc. Tiga\nd. Empat\ne. Lima"),
        ], 1)

        stem, _ = parse_question(blocks[0])
        self.assertEqual(stem, "Makna nasionalisme NASIONALISME adalah persatuan.")

    def test_question_and_explanation_preserve_answer_key(self):
        question = numbered_blocks([
            (1, "1. Apa bunyi sila pertama?\na. Persatuan\nb. Ketuhanan\nc. Keadilan\nd. Kerakyatan\ne. Kemanusiaan"),
        ], 1)[0]
        explanation = numbered_blocks([
            (2, "1. Jawaban: B. Ketuhanan Yang Maha Esa\nPenjelasan: Sesuai rumusan Pancasila."),
        ], 1)[0]

        stem, choices = parse_question(question)
        answer, discussion = parse_explanation(explanation)
        self.assertEqual(stem, "Apa bunyi sila pertama?")
        self.assertEqual(choices["B"], "Ketuhanan")
        self.assertEqual(answer, "B")
        self.assertIn("Penjelasan:", discussion)

    def test_duplicate_scan_checks_existing_bank_and_same_batch(self):
        first = {
            "id": "new-1",
            "kategori": "TWK",
            "subkategori": "Nasionalisme",
            "pertanyaan": "Apa makna persatuan dalam keberagaman bangsa?",
        }
        second = {**first, "id": "new-2"}
        existing = {
            **first,
            "id": "old-1",
            "subkategori": "Pancasila",
        }

        with tempfile.TemporaryDirectory() as temp_dir:
            bank_path = Path(temp_dir) / "questions.json"
            bank_path.write_text(json.dumps([existing]), encoding="utf-8")
            matches = find_duplicate_candidates([first, second], bank_path)

        self.assertEqual(matches["new-1"][0]["matchSource"], "bank")
        self.assertEqual(matches["new-2"][0]["matchSource"], "bank")
        self.assertEqual(matches["new-2"][1]["matchSource"], "same-batch")

    def test_excluded_question_keeps_source_pages_and_raw_text_out_of_items(self):
        question = {
            "number": 1,
            "pages": [2],
            "lines": ["1. Stem", "a. Opsi satu", "a. Opsi lain"],
        }
        explanation = {
            "number": 1,
            "pages": [5],
            "lines": ["1. Jawaban: A. Opsi satu"],
        }

        items, excluded = build_items(
            [question],
            [explanation],
            "TIU",
            "Silogisme",
            "yudi-tiu-silogisme",
            "TIU/5 - SILOGISME.pdf",
            "cpns-by-yudi",
            "CPNS by Yudi",
            "model-baru",
            {1: "Label opsi berulang pada PDF sumber."},
        )

        self.assertEqual(items, [])
        self.assertEqual(excluded[0]["reason"], "Label opsi berulang pada PDF sumber.")
        self.assertEqual(excluded[0]["source"]["questionPages"], [2])
        self.assertEqual(excluded[0]["source"]["explanationPages"], [5])
        self.assertEqual(excluded[0]["source"]["questionLines"], question["lines"])

    def test_excluded_question_argument_requires_number_and_reason(self):
        self.assertEqual(
            parse_excluded_question("28=Label opsi tidak konsisten"),
            (28, "Label opsi tidak konsisten"),
        )
        with self.assertRaises(argparse.ArgumentTypeError):
            parse_excluded_question("28")


if __name__ == "__main__":
    unittest.main()
