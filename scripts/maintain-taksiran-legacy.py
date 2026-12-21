import json
import math
import re
import unicodedata
from pathlib import Path


DATA = Path("data/questions.json")
SOURCE_METHOD = "Pola Penyelesaian Soal\n1. Bulatkan setiap bilangan ke bilangan terdekat yang ramah (kelipatan 10, 50, atau 100).\n2. Sederhanakan pecahan b/c, lalu coret dengan a.\n3. Kalikan hasilnya, lalu pilih opsi terdekat. Cek arah pembulatan: jika pembilang dibulatkan naik, hasil taksiran sedikit lebih besar."


def normalize_digits(text: str) -> str:
    return "".join(
        str(unicodedata.digit(char))
        if char.isnumeric() and unicodedata.category(char) == "No"
        else char
        for char in text
    )


def numbers(text: str) -> list[int]:
    return [int(value.replace(".", "")) for value in re.findall(r"\d[\d.]*", text)]


def format_id(value: float, decimals: int = 0) -> str:
    if decimals == 0:
        return f"{int(value):,}".replace(",", ".")
    return f"{value:,.{decimals}f}".replace(",", "X").replace(".", ",").replace("X", ".").rstrip("0").rstrip(",")


def explain(question: dict) -> tuple[str, str | None]:
    normalized = normalize_digits(question["pertanyaan"])
    if "×" not in normalized:
        return "", "Bentuk operasi pada teks hasil ekstraksi tidak terbaca utuh; perlu dicocokkan visual dengan PDF."
    left, right = normalized.split("×", 1)
    left_nums, right_nums = numbers(left), numbers(right)
    if len(left_nums) == 1 and len(right_nums) == 2:
        base, numerator, denominator = left_nums[0], right_nums[0], right_nums[1]
    elif len(left_nums) == 2 and len(right_nums) == 1:
        numerator, denominator, base = left_nums[0], left_nums[1], right_nums[0]
    else:
        return "", f"Susunan angka hasil ekstraksi perlu dicocokkan visual dengan PDF: {left_nums} × {right_nums}."

    if denominator == 0:
        return "", "Penyebut terbaca nol; soal perlu dicocokkan visual dengan PDF."
    divisor = math.gcd(numerator, denominator)
    reduced_n, reduced_d = numerator // divisor, denominator // divisor
    value = base * reduced_n / reduced_d
    options = {key: int(text.replace(".", "")) for key, text in question["pilihan"].items()}
    ranked = sorted(options, key=lambda key: abs(options[key] - value))
    nearest = ranked[0]
    correct = question.get("jawaban")
    warning = None if nearest == correct else f"Hitungan menghasilkan opsi {nearest}, sedangkan kunci bank {correct}; perlu verifikasi terhadap PDF."
    if warning:
        return "", warning

    exact = format_id(value, 2)
    lines = [
        f"1. Kenali bentuk operasi: {base} × {numerator}/{denominator}.",
        f"2. Sederhanakan pecahan: {numerator}/{denominator} = {reduced_n}/{reduced_d}.",
    ]
    if reduced_n != numerator or reduced_d != denominator:
        lines.append(f"3. Hitung pembilangnya: {base} × {reduced_n} = {base * reduced_n}.")
        lines.append(f"4. Bagi dengan penyebut: {base * reduced_n} ÷ {reduced_d} = {exact}.")
        step = 5
    else:
        lines.append(f"3. Kalikan lalu bagi: ({base} × {reduced_n}) ÷ {reduced_d} = {exact}.")
        step = 4
    numeric_keys = sorted(options, key=lambda key: options[key])
    below = next((key for key in reversed(numeric_keys) if options[key] <= value), None)
    above = next((key for key in numeric_keys if options[key] >= value), None)
    if below and above and below != above:
        lines.append(f"{step}. Bandingkan pilihan terdekat: {format_id(options[below])} berjarak {format_id(abs(value-options[below]), 2)}, sedangkan {format_id(options[above])} berjarak {format_id(abs(options[above]-value), 2)}.")
        step += 1
    lines.append(f"{step}. Jadi, nilai terdekat adalah opsi {nearest} ({question['pilihan'][nearest]}).")
    return "\n".join(lines), None


def main() -> None:
    rows = json.loads(DATA.read_text(encoding="utf-8"))
    updated = 0
    unresolved = []
    for question in rows:
        if not question.get("id", "").startswith("TGR-TIU-TAKSIRAN-50-SOAL-"):
            continue
        detail, issue = explain(question)
        if issue:
            unresolved.append((question["id"], issue))
            continue
        old = question.get("legacyNote", question.get("pembahasan", ""))
        question["legacyNote"] = old
        question["pembahasan"] = "PDF sumber menjelaskan metode penyelesaian umum. Langkah hitung untuk soal ini ditambahkan di bawah agar prosesnya mudah diikuti."
        question["sourceNote"] = SOURCE_METHOD
        question["langkahHitung"] = detail
        updated += 1
    DATA.write_text(json.dumps(rows, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"Updated {updated} old Taksiran questions")
    if unresolved:
        print("Skipped for source/key verification:")
        for item in unresolved:
            print(*item)


if __name__ == "__main__":
    main()
