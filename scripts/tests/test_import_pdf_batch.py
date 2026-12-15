import argparse
import unittest
import json
import tempfile
from pathlib import Path

from scripts.import_pdf_batch import (
    build_items,
    extract_page_text,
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

    def test_decimal_values_are_not_mistaken_for_question_numbers(self):
        blocks = numbered_blocks([
            (1, "1. Apakah waktu tiba sebelum pukul 17.00?\n12.30 + 3 jam 15 menit = 15.45\n15.45 < 17.00\n2. Soal berikutnya"),
        ], 2)

        self.assertIn("15.45 < 17.00", blocks[0]["lines"])
        self.assertEqual(blocks[1]["lines"], ["2. Soal berikutnya"])

    def test_pdf_superscript_spans_remain_superscript_in_extracted_text(self):
        class FakePage:
            def get_text(self, mode):
                self.assert_mode = mode
                return {
                    "blocks": [{
                        "lines": [{
                            "spans": [
                                {"text": "y", "flags": 0, "size": 11},
                                {"text": "2", "flags": 1, "size": 7},
                                {"text": " = 25", "flags": 0, "size": 11},
                            ],
                        }],
                    }],
                }

        page = FakePage()
        self.assertEqual(extract_page_text(page), "y² = 25")
        self.assertEqual(page.assert_mode, "dict")

    def test_stacked_fraction_is_rendered_inline_from_source_geometry(self):
        class FakePage:
            def get_text(self, mode):
                return {
                    "blocks": [{
                        "lines": [
                            {
                                "spans": [{
                                    "text": "Rata-rata =",
                                    "flags": 0,
                                    "size": 11,
                                    "bbox": (0, 0, 70, 12),
                                }],
                            },
                            {
                                "spans": [{
                                    "text": "12(85)+n(75)",
                                    "flags": 4,
                                    "size": 8,
                                    "bbox": (100, 10, 160, 18),
                                }],
                            },
                            {
                                "spans": [
                                    {
                                        "text": "12+n",
                                        "flags": 4,
                                        "size": 8,
                                        "bbox": (115, 22, 145, 30),
                                    },
                                    {
                                        "text": " x 35",
                                        "flags": 0,
                                        "size": 11,
                                        "bbox": (145, 20, 180, 32),
                                    },
                                ],
                            },
                            {
                                "spans": [
                                    {
                                        "text": " = 75",
                                        "flags": 0,
                                        "size": 11,
                                        "bbox": (145, 20, 180, 32),
                                    },
                                ],
                            },
                        ],
                    }],
                }

        self.assertEqual(
            extract_page_text(FakePage()),
            "Rata-rata =\n(12(85)+n(75))/(12+n)\n x 35\n = 75",
        )

    def test_header_filter_preserves_nationalism_term_in_question_text(self):
        blocks = numbered_blocks([
            (1, "BY : YUDI PILATO\nNASIONALISME\nTWK – SKD CPNS\nNASIONALISME\n1. Makna nasionalisme\nNASIONALISME\nadalah persatuan.\na. Satu\nb. Dua\nc. Tiga\nd. Empat\ne. Lima"),
        ], 1)

        stem, _ = parse_question(blocks[0])
        self.assertEqual(stem, "Makna nasionalisme NASIONALISME adalah persatuan.")

    def test_topic_headers_are_removed_only_at_page_margins(self):
        blocks = numbered_blocks([
            (1, "BY : YUDI PILATO\nKECUKUPAN DATA\nTIU – SKD CPNS\n1. Pertanyaan\nKECUKUPAN DATA\nlanjutan\nA. Satu\nB. Dua\nC. Tiga\nD. Empat\nE. Lima\nKECUKUPAN DATA"),
        ], 1)

        stem, choices = parse_question(blocks[0])
        self.assertEqual(stem, "Pertanyaan KECUKUPAN DATA lanjutan")
        self.assertEqual(choices["A"], "Satu")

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
