import json
import math
import re
from pathlib import Path

DATA = Path("data/questions.json")
STAGING = Path("data/import-staging/tgr-tiu-taksiran-paket-1-bulat-dan-pecahan-50-soal.json")
BASE = "TGR-TIU-TAKSIRAN-PAKET-1-BULAT-DAN-PECAHAN-50-SOAL-"
ANSWERS = "CBAECCDAADDAAAEDBCED EABBEBDCECAEEDDCBBCD BBECAAEBCD".replace(" ", "")
OPTIONS = [
    [60,80,100,120,140], [1500,2000,2500,3000,3500], [500,600,700,800,900],
    [250,500,750,1000,1250], [200,400,600,800,1000], [500,1000,1500,2000,2500],
    [100,150,200,250,300], [120,140,160,180,200], [3000,4000,5000,6000,7000],
    [75,100,125,150,175], [200,400,600,800,1000], [4000,5000,6000,7000,8000],
    [500,600,700,800,900], [800,1000,1200,1400,1600], [500,1000,1500,2000,2500],
    [600,800,1000,1200,1400], [1500,2000,2500,3000,3500], [1500,2000,2500,3000,3500],
    [50,100,150,200,250], [2500,5000,7500,10000,12500], [1000,2000,3000,4000,5000],
    [50,60,70,80,90], [6000,8000,10000,12000,14000], [125,150,175,200,225],
    [1000,2000,3000,4000,5000], [3000,4000,5000,6000,7000], [200,400,600,800,1000],
    [1000,1250,1500,1750,2000], [1000,2000,3000,4000,5000], [150,200,250,300,350],
    [40,50,60,70,80], [1000,2000,3000,4000,5000], [20,40,60,80,100],
    [250,500,750,1000,1250], [2000,3000,4000,5000,6000], [75,100,125,150,175],
    [6000,7000,8000,9000,10000], [100,125,150,175,200], [400,500,600,700,800],
    [1500,2000,2500,3000,3500], [140,160,180,200,220], [5000,6000,7000,8000,9000],
    [1000,1500,2000,2500,3000], [1000,1500,2000,2500,3000], [120,140,160,180,200],
    [150,200,250,300,350], [20,40,60,80,100], [800,1000,1200,1400,1600],
    [40,60,80,100,120], [2000,4000,6000,8000,10000],
]
EXPRESSIONS = [
    "491 × 4/21", "1.973 + 505 + 1.989 − 2.461", "42/72 × 839", "1.957 − 97 − 603",
    "876 × 61 ÷ 84", "31 × 51", "38/87 × 543", "572 × 6/29", "464/92 × 633",
    "208 × 51/72", "1.019 − 886 + 678", "198 × 21", "1.128 × 9/19", "364 × 89/39",
    "52 × 49", "789 + 1.189 − 797", "161/59 × 777", "31 × 82", "83/49 × 147",
    "1.181 × 422/52", "42 × 127", "482 × 3/29", "1.755 × 223/48", "286 × 9/17",
    "29 × 169", "2.532 + 304 + 1.247", "69/61 × 719", "176 × 171 ÷ 21", "68 × 72",
    "49/76 × 397", "6/25 × 157", "256/62 × 1.174", "974 × 3/29",
    "1.026 + 675 − 681", "985 + 594 + 1.782 + 1.471", "1.204 × 3/29", "29 × 244",
    "7/29 × 517", "19 × 31", "48 × 63", "976 × 11/67", "995 + 2.498 + 2.503",
    "194/41 × 642", "253 × 394 ÷ 49", "228 × 9/17", "454 × 11/31", "352 × 19/67",
    "79/58 × 718", "4/21 × 409", "57 × 144",
]
STORY = {1,5,6,25,28,40,44,47}


def fmt(value):
    if abs(value - round(value)) < 1e-9:
        return f"{round(value):,}".replace(",", ".")
    return f"{value:,.2f}".replace(",", "X").replace(".", ",").replace("X", ".").rstrip("0").rstrip(",")


def parse_expression(number):
    raw = EXPRESSIONS[number - 1].replace(".", "")
    parts = re.split(r"\s*([+−×÷])\s*", raw)
    expr = parts[0]
    for op, value in zip(parts[1::2], parts[2::2]):
        expr += op + value
    expr = expr.replace("−", "-").replace("×", "*").replace("÷", "/")
    return expr


def compute(number):
    expr = parse_expression(number)
    return eval(expr, {"__builtins__": {}}, {})


def steps(number, options, correct):
    expression = EXPRESSIONS[number - 1]
    value = compute(number)
    choices = {chr(65+i): x for i, x in enumerate(options)}
    closest = min(choices, key=lambda key: abs(choices[key] - value))
    if closest != correct:
        return None, f"Nomor {number}: hitung {fmt(value)} paling dekat ke {closest}, tabel PDF menyatakan {correct}."
    lines = [f"Operasi pada soal: {expression}."]
    fraction = re.search(r"(\d+)\s*/\s*(\d+)", expression)
    if fraction:
        numerator, denominator = map(int, fraction.groups())
        gcd = math.gcd(numerator, denominator)
        reduced_n, reduced_d = numerator // gcd, denominator // gcd
        if gcd > 1:
            lines.append(f"Sederhanakan pecahan: {numerator}/{denominator} = {reduced_n}/{reduced_d}.")
        else:
            lines.append(f"Pecahan {numerator}/{denominator} tidak dapat disederhanakan lagi.")
        nums = re.findall(r"\d+", expression)
        if expression.startswith(f"{numerator}/{denominator}"):
            factor = int(nums[2])
            lines.append(f"Kalikan pembilang dengan bilangan di luar pecahan: {reduced_n} × {factor} = {reduced_n*factor}.")
            lines.append(f"Bagi dengan penyebut: {reduced_n*factor} ÷ {reduced_d} = {fmt(value)}.")
        elif "÷" in expression:
            a, b, d = map(int, nums)
            lines.append(f"Kalikan dahulu: {a} × {b} = {a*b}.")
            lines.append(f"Bagi hasilnya: {a*b} ÷ {d} = {fmt(value)}.")
        else:
            base = int(nums[0])
            lines.append(f"Kalikan bilangan utama dengan pembilang: {base} × {reduced_n} = {base*reduced_n}.")
            lines.append(f"Bagi dengan penyebut: {base*reduced_n} ÷ {reduced_d} = {fmt(value)}.")
    else:
        lines.append(f"Hitung bertahap sesuai urutan operasi: hasilnya {fmt(value)}.")
    lower = max((x for x in choices.values() if x <= value), default=None)
    upper = min((x for x in choices.values() if x >= value), default=None)
    if lower is not None and upper is not None and lower != upper:
        lines.append(f"Bandingkan pilihan: {fmt(lower)} berjarak {fmt(value-lower)}; {fmt(upper)} berjarak {fmt(upper-value)}.")
    lines.append(f"Jadi, pilihan terdekat adalah {correct} ({fmt(choices[correct])}).")
    return "\n".join(lines), None


def format_source(text):
    result = text
    for label in ("Maksud soal", "Penyelesaian", "Letak di pilihan jawaban", "Nilai sebenarnya", "✓ Jawaban:"):
        result = re.sub(rf"\s+(?={re.escape(label)})", "\n\n", result)
    result = re.sub(r"(Nomor \d+ · Pola \d+ · (?:Mudah|Sedang|Sulit))\s+", r"\1\n\n", result)
    return result.strip()


def main():
    staging = json.loads(STAGING.read_text(encoding="utf-8"))
    rows = json.loads(DATA.read_text(encoding="utf-8"))
    active = {question["id"]: question for question in rows}
    issues = []
    prepared = []
    for number, original in enumerate(staging["items"], 1):
        options = OPTIONS[number - 1]
        correct = ANSWERS[number - 1]
        detail, issue = steps(number, options, correct)
        if issue:
            issues.append(issue)
            continue
        question = dict(original)
        question["pilihan"] = {chr(65+i): f"{value:,}".replace(",", ".") for i, value in enumerate(options)}
        question["jawaban"] = correct
        question["pertanyaan"] = (
            original["pertanyaan"] if number in STORY
            else f"Nilai yang paling mendekati dari hitungan berikut adalah {EXPRESSIONS[number-1]} ...."
        )
        question["pembahasan"] = format_source(original["pembahasan"])
        question["langkahHitung"] = detail
        question["reviewStatus"] = "pending-source-explanation-review"
        question.pop("sourceNote", None)
        existing = active.get(question["id"])
        if existing and existing.get("pembahasan") != question["pembahasan"]:
            question["legacyNote"] = existing.get("pembahasan", "")
        prepared.append(question)
    if issues:
        print("HOLD:")
        print("\n".join(issues))
        raise SystemExit(1)
    ids = {question["id"] for question in prepared}
    rows = [question for question in rows if question.get("id") not in ids]
    rows.extend(prepared)
    DATA.write_text(json.dumps(rows, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"Saved {len(prepared)} visually transcribed and answer-checked Paket 1 questions")


if __name__ == "__main__":
    main()
