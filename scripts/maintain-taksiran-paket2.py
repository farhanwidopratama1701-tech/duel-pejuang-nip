import json
import math
import re
from pathlib import Path

DATA = Path("data/questions.json")
STAGING = Path("data/import-staging/tgr-tiu-taksiran-paket-2-desimal-persen-dan-akar-50-soal.json")
BASE = "TGR-TIU-TAKSIRAN-PAKET-2-DESIMAL-PERSEN-DAN-AKAR-50-SOAL-"
PDF = "Taksiran - Paket 2 (Desimal, Persen, dan Akar) (50 Soal).pdf"

# Expressions transcribed from the visual question pages (PDF pp. 13-25).
EXPRESSIONS = [
    "0,0396 × 4.843", "41² ÷ 32", "1.934 × 0,00994", "542 × 133 ÷ 93",
    "31 × 157", "0,0204 × 2.187", "3.993 × 75,4%", "422 ÷ 0,0506",
    "221 ÷ 0,504", "9.726 × 0,0294", "√2.511 × 78", "798 × 50,1%",
    "349 × 189 ÷ 52", "8.022 × 25,4%", "5.056 × 0,0295", "49,6% × 4.763",
    "1.577 × 134 ÷ 83", "√4.859 × 94", "2.022 × 0,302", "80,1% × 4.826",
    "516 × 52 ÷ 21", "802 × 0,00988", "5,2% × 9.356", "√928 × 19",
    "1.371 × 19 ÷ 68", "116 ÷ 77 × 963", "30,2% × 632", "√3.631",
    "0,0407 × 4.479", "322 × 0,0505", "58 × 134", "68 × 134",
    "1.964 × 0,253", "493 × 273 ÷ 71", "0,0197 × 197", "0,00992 × 9.339",
    "9.657 × 79,7%", "√2.506", "182 × 19", "286 ÷ 0,253",
    "458 ÷ 0,0508", "802 × 416 ÷ 52", "398 × 134 ÷ 49", "√3.587",
    "7.479 × 79,9%", "√2.493", "471 × 80,3%", "√1.622", "19 × 363", "√2.536",
]
STORIES = {
    5: "Sebuah bimbel menyiapkan 31 kelas, dan setiap kelas membutuhkan 157 lembar soal latihan. Jumlah lembar soal seluruhnya paling mendekati ...",
    13: "Pemerintah daerah menyalurkan 349 paket yang masing-masing berisi 189 buku ke 52 perpustakaan secara merata. Jumlah buku yang diterima tiap perpustakaan paling mendekati ...",
    25: "Pemerintah daerah menyalurkan 1.371 paket yang masing-masing berisi 19 buku ke 68 perpustakaan secara merata. Jumlah buku yang diterima tiap perpustakaan paling mendekati ...",
    31: "Sebuah kantor pos mengirim 58 paket tiap minggu. Dalam 134 minggu, jumlah paket yang dikirim paling mendekati ...",
    32: "Sebuah kereta barang melaju 68 meter per menit selama 134 menit. Jarak yang ditempuh paling mendekati ... meter.",
    39: "Seorang kurir berjalan kaki 182 menit dengan kecepatan 19 meter per menit. Jarak yang ditempuh kurir paling mendekati ... meter.",
    42: "Pemerintah daerah menyalurkan 802 paket yang masing-masing berisi 416 buku ke 52 perpustakaan secara merata. Jumlah buku yang diterima tiap perpustakaan paling mendekati ...",
    49: "Sebuah pompa mengalirkan 19 liter air per menit. Dalam 363 menit, air yang mengalir paling mendekati ... liter.",
}

def number(raw):
    match = re.match(r"\s*[\d.,]+", str(raw))
    if not match:
        raise ValueError(f"Not a numeric option: {raw!r}")
    raw = match.group(0).strip()
    if "," in raw:
        return float(raw.replace(".", "").replace(",", "."))
    if "." in raw:
        whole, fraction = raw.rsplit(".", 1)
        if len(fraction) == 3 and whole.isdigit() and len(whole) <= 3:
            return float(raw.replace(".", ""))
    return float(raw)

def evaluate(source):
    s = re.sub(r"√([\d.,]+)", lambda m: f"sqrt({number(m.group(1))})", source).replace("²", "**2")
    # Convert Indonesian-formatted numbers while retaining multiplication/division symbols.
    tokens = re.findall(r"sqrt\([\d.,]+\)|\d[\d.,]*%?|\*\*2|[×÷()]", s)
    out = ""
    for token in tokens:
        if token.startswith("sqrt("):
            out += "math.sqrt(" + repr(number(token[5:-1])) + ")"
        elif token == "×":
            out += "*"
        elif token == "÷":
            out += "/"
        elif token.endswith("%"):
            out += repr(number(token[:-1]) / 100)
        elif token == "**2":
            out += "**2"
        elif token in "()":
            out += token
        else:
            out += repr(number(token))
    return eval(out, {"__builtins__": {}, "math": math}, {})

def formatted_num(value):
    return f"{value:,.2f}".replace(",", "X").replace(".", ",").replace("X", ".").rstrip("0").rstrip(",")

def calculation_lines(source):
    percent = re.search(r"([\d.,]+)\s*×\s*([\d,]+)%", source)
    if percent:
        left, pct = map(number, percent.groups())
        factor = pct / 100
        return [f"Ubah persen menjadi desimal: {formatted_num(pct)}% = {formatted_num(factor)}.",
                f"Kalikan: {formatted_num(left)} × {formatted_num(factor)} = {formatted_num(left * factor)}."]
    percent = re.search(r"([\d,]+)%\s*×\s*([\d.,]+)", source)
    if percent:
        pct, right = map(number, percent.groups())
        factor = pct / 100
        return [f"Ubah persen menjadi desimal: {formatted_num(pct)}% = {formatted_num(factor)}.",
                f"Kalikan: {formatted_num(factor)} × {formatted_num(right)} = {formatted_num(factor * right)}."]
    root = re.search(r"√([\d.,]+)(?:\s*×\s*([\d.,]+))?", source)
    if root:
        radicand = number(root.group(1))
        root_value = math.sqrt(radicand)
        if root.group(2):
            factor = number(root.group(2))
            return [f"Cari akar terlebih dahulu: √{formatted_num(radicand)} ≈ {formatted_num(root_value)}.",
                    f"Kalikan dengan angka di luar akar: {formatted_num(root_value)} × {formatted_num(factor)} ≈ {formatted_num(root_value * factor)}."]
        return [f"Cari akar kuadrat: √{formatted_num(radicand)} ≈ {formatted_num(root_value)}."]
    square = re.search(r"([\d.,]+)²\s*÷\s*([\d.,]+)", source)
    if square:
        base, divisor = map(number, square.groups())
        return [f"Kuadratkan bilangan: {formatted_num(base)}² = {formatted_num(base ** 2)}.",
                f"Bagi dengan penyebut: {formatted_num(base ** 2)} ÷ {formatted_num(divisor)} ≈ {formatted_num(base ** 2 / divisor)}."]
    fraction = re.search(r"([\d.,]+)\s*×\s*([\d.,]+)\s*÷\s*([\d.,]+)", source)
    if fraction:
        a, b, divisor = map(number, fraction.groups())
        product = a * b
        return [f"Kalikan dahulu: {formatted_num(a)} × {formatted_num(b)} = {formatted_num(product)}.",
                f"Bagi hasilnya: {formatted_num(product)} ÷ {formatted_num(divisor)} ≈ {formatted_num(product / divisor)}."]
    fraction = re.search(r"([\d.,]+)\s*÷\s*([\d.,]+)\s*×\s*([\d.,]+)", source)
    if fraction:
        a, divisor, b = map(number, fraction.groups())
        quotient = a / divisor
        return [f"Bagi dahulu: {formatted_num(a)} ÷ {formatted_num(divisor)} ≈ {formatted_num(quotient)}.",
                f"Kalikan hasilnya: {formatted_num(quotient)} × {formatted_num(b)} ≈ {formatted_num(quotient * b)}."]
    product = re.search(r"([\d.,]+)\s*×\s*([\d.,]+)", source)
    if product:
        a, b = map(number, product.groups())
        return [f"Kalikan kedua angka: {formatted_num(a)} × {formatted_num(b)} = {formatted_num(a * b)}."]
    quotient = re.search(r"([\d.,]+)\s*÷\s*([\d.,]+)", source)
    if quotient:
        a, b = map(number, quotient.groups())
        return [f"Bagi pembilang dengan penyebut: {formatted_num(a)} ÷ {formatted_num(b)} ≈ {formatted_num(a / b)}."]
    return [f"Hitung sesuai urutan operasi: hasilnya sekitar {formatted_num(evaluate(source))}."]

rows = json.loads(DATA.read_text(encoding="utf-8"))
stage = json.loads(STAGING.read_text(encoding="utf-8"))
existing = {row["id"]: row for row in rows}
updated = 0
added = 0
errors = []
for index, item in enumerate(stage["items"], start=1):
    qid = BASE + f"{index:03d}"
    row = existing.get(qid, dict(item))
    row["pilihan"] = {key: re.match(r"\s*[\d.,]+", str(val)).group(0).strip() for key, val in row["pilihan"].items()}
    if index not in STORIES:
        row["pertanyaan"] = f"Nilai yang paling mendekati dari hitungan {EXPRESSIONS[index-1]} adalah ..."
    else:
        row["pertanyaan"] = STORIES[index]
    value = evaluate(EXPRESSIONS[index-1])
    choices = {key: number(str(val)) for key, val in row["pilihan"].items()}
    nearest = min(choices, key=lambda key: abs(choices[key] - value))
    if nearest != row["jawaban"]:
        errors.append(f"{index}: result={value:.6g}, nearest={nearest}, source key={row['jawaban']}")
        continue
    formatted = f"{value:,.2f}".replace(",", "X").replace(".", ",").replace("X", ".").rstrip("0").rstrip(",")
    details = [f"Operasi pada soal: {EXPRESSIONS[index-1]}."]
    details.extend(calculation_lines(EXPRESSIONS[index-1]))
    lower = max((v for v in choices.values() if v <= value), default=None)
    upper = min((v for v in choices.values() if v >= value), default=None)
    if lower is not None and upper is not None and lower != upper:
        lk = next(k for k,v in choices.items() if v == lower)
        uk = next(k for k,v in choices.items() if v == upper)
        details.append(f"Bandingkan pilihan terdekat: {lk} ({row['pilihan'][lk]}) berjarak {formatted_num(abs(value-lower))}; {uk} ({row['pilihan'][uk]}) berjarak {formatted_num(abs(upper-value))}.")
    details.append(f"Jadi, pilihan terdekat adalah {nearest} ({row['pilihan'][nearest]}).")
    row["langkahHitung"] = "\n".join(details)
    row["reviewStatus"] = "verified-source-visual"
    if qid in existing:
        updated += 1
    else:
        rows.append(row)
        added += 1

if errors:
    raise SystemExit("Key/option mismatch:\n" + "\n".join(errors))
DATA.write_text(json.dumps(rows, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
stage["counts"]["duplicateCandidates"] = 0
stage["counts"]["itemsWithDuplicateCandidates"] = 0
stage["duplicateCandidates"] = {}
stage["reviewStatus"] = "verified-source-visual"
for item in stage["items"]:
    item["pilihan"] = {key: re.match(r"\s*[\d.,]+", str(val)).group(0).strip() for key, val in item["pilihan"].items()}
stage["promotion"]["importedQuestions"] = 50
stage["promotion"]["heldQuestions"] = 0
stage["promotion"]["heldItems"] = []
STAGING.write_text(json.dumps(stage, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
print(f"Paket 2: updated {updated}, added {added}; all 50 formulas match source answer keys.")
