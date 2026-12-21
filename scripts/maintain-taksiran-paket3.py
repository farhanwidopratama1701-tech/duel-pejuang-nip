import json, math, re
from pathlib import Path

DATA = Path("data/questions.json")
STAGING = Path("data/import-staging/tgr-tiu-taksiran-paket-3-campuran-ala-skd-50-soal.json")
BASE = "TGR-TIU-TAKSIRAN-PAKET-3-CAMPURAN-ALA-SKD-50-SOAL-"
EXP = [
"57 × 128","7/38 × 563","√878","402 × 213 ÷ 81","141 × 57","178 × 49 ÷ 29","57/72 × 983","1.472 × 254 ÷ 57","8.034 × 90,3%","362 × 452 ÷ 42",
"√869","59,8% × 4.468","0,0304 × 6.615","123 × 76","2/21 × 507","0,0102 × 2.475","0,0101 × 503","284 × 477 ÷ 69","84 × 119","0,304 × 387",
"72 × 29","401 × 211 ÷ 48","963 × 701 ÷ (78 × 48)","20,4% × 7.402","39 × 162","19 × 497","956 × 542 ÷ (42 × 59)","7/27 × 579","67 × 123","√8.136 × 39",
"723 × 292 ÷ 88","361 × 21 ÷ 31","169 × 41","√2.475 × 52","1.031 + 2.978 − 309","11/41 × 959","562 × 397 ÷ 68","524 ÷ 0,198","7/51 × 1.825","961 ÷ 0,248",
"72²","701 − 2.028 + 2.531 + 2.031","√3.618","89 × 93","781 + 1.208 + 723 − 1.173","337/39 × 202","42/91 × 902","59 × 162","69,8% × 4.082","196 + 307 − 293 + 1.769",
]
STORIES = {
5:"Sebuah kantor pos mengirim 141 paket tiap minggu. Dalam 57 minggu, jumlah paket yang dikirim paling mendekati ...",
6:"Sebuah dinas mencetak 178 bundel modul. Tiap bundel berisi 49 lembar, dan seluruh lembar dibagi sama banyak ke 29 kantor cabang. Jumlah lembar yang diterima tiap kantor cabang paling mendekati ...",
8:"Sebuah dinas mencetak 1.472 bundel modul. Tiap bundel berisi 254 lembar, dan seluruh lembar dibagi sama banyak ke 57 kantor cabang. Jumlah lembar yang diterima tiap kantor cabang paling mendekati ...",
10:"Pemerintah daerah menyalurkan 362 paket yang masing-masing berisi 452 buku ke 42 perpustakaan secara merata. Jumlah buku yang diterima tiap perpustakaan paling mendekati ...",
18:"Sebuah dinas mencetak 284 bundel modul. Tiap bundel berisi 477 lembar, dan seluruh lembar dibagi sama banyak ke 69 kantor cabang. Jumlah lembar yang diterima tiap kantor cabang paling mendekati ...",
19:"Sebuah percetakan menghasilkan 84 lembar formulir setiap hari. Selama 119 hari, jumlah lembar formulir yang dihasilkan paling mendekati ...",
29:"Sebuah kereta barang melaju 67 meter per menit selama 123 menit. Jarak yang ditempuh paling mendekati ... meter.",
33:"Seorang kurir berjalan kaki 169 menit dengan kecepatan 41 meter per menit. Jarak yang ditempuh kurir paling mendekati ... meter.",
37:"Panitia menyiapkan 562 kotak alat tulis. Tiap kotak berisi 397 pulpen, lalu semuanya dibagikan merata kepada 68 sekolah. Jumlah pulpen untuk tiap sekolah paling mendekati ...",
44:"Sebuah bimbel menyiapkan 89 kelas, dan setiap kelas membutuhkan 93 lembar soal latihan. Jumlah lembar soal seluruhnya paling mendekati ...",
}

def num(raw):
    raw=raw.strip()
    if "," in raw: return float(raw.replace(".","").replace(",","."))
    if "." in raw:
        a,b=raw.rsplit(".",1)
        if len(b)==3 and a.isdigit() and len(a)<=3: return float(raw.replace(".",""))
    return float(raw)

def expr_value(source):
    source=re.sub(r"√([\d.,]+)",lambda m:f"sqrt({num(m.group(1))})",source).replace("²","**2")
    toks=re.findall(r"sqrt\([\d.]+\)|\d[\d.,]*%?|\*\*2|[×÷/()+−-]",source)
    out=""
    for t in toks:
        if t.startswith("sqrt("): out += "math.sqrt("+t[5:-1]+")"
        elif t.endswith("%"): out += repr(num(t[:-1])/100)
        elif t[0].isdigit(): out += repr(num(t))
        elif t=="×": out += "*"
        elif t=="÷": out += "/"
        elif t=="/": out += "/"
        elif t=="−": out += "-"
        else: out += t
    return eval(out,{"__builtins__":{},"math":math},{})

def fmt(x): return f"{x:,.2f}".replace(",","X").replace(".",",").replace("X",".").rstrip("0").rstrip(",")

rows=json.loads(DATA.read_text(encoding="utf-8")); stage=json.loads(STAGING.read_text(encoding="utf-8")); byid={x["id"]:x for x in rows}; errors=[]; added=updated=0
for n,item in enumerate(stage["items"],1):
    qid=BASE+f"{n:03d}"; q=byid.get(qid,dict(item))
    q["pilihan"]={k:re.match(r"\s*[\d.,]+",str(v)).group(0).strip() for k,v in q["pilihan"].items()}
    q["pertanyaan"]=STORIES.get(n,f"Nilai yang paling mendekati dari hitungan {EXP[n-1]} adalah ...")
    value=expr_value(EXP[n-1]); opts={k:num(v) for k,v in q["pilihan"].items()}; nearest=min(opts,key=lambda k:abs(opts[k]-value))
    if nearest!=q["jawaban"]: errors.append(f"{n}: {value:.5f}, nearest {nearest}, PDF key {q['jawaban']}"); continue
    calc=[f"Operasi pada soal: {EXP[n-1]}.",f"Hitung sesuai urutan operasi: hasilnya sekitar {fmt(value)}."]
    lower=max((v for v in opts.values() if v<=value),default=None); upper=min((v for v in opts.values() if v>=value),default=None)
    if lower is not None and upper is not None and lower!=upper:
        lk=next(k for k,v in opts.items() if v==lower); uk=next(k for k,v in opts.items() if v==upper)
        calc.append(f"Bandingkan pilihan terdekat: {lk} ({q['pilihan'][lk]}) berjarak {fmt(value-lower)}; {uk} ({q['pilihan'][uk]}) berjarak {fmt(upper-value)}.")
    calc.append(f"Jadi, pilihan terdekat adalah {nearest} ({q['pilihan'][nearest]}).")
    q["langkahHitung"]="\n".join(calc); q["reviewStatus"]="verified-source-visual"
    if qid in byid: updated+=1
    else: rows.append(q); added+=1
if errors: raise SystemExit("Key mismatch:\n"+"\n".join(errors))
DATA.write_text(json.dumps(rows,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
stage["counts"]["duplicateCandidates"]=0;stage["counts"]["itemsWithDuplicateCandidates"]=0;stage["duplicateCandidates"]={}
stage["reviewStatus"]="verified-source-visual";stage["promotion"]["importedQuestions"]=50;stage["promotion"]["heldQuestions"]=0;stage["promotion"]["heldItems"]=[]
for item in stage["items"]: item["pilihan"]={k:re.match(r"\s*[\d.,]+",str(v)).group(0).strip() for k,v in item["pilihan"].items()}
STAGING.write_text(json.dumps(stage,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
print(f"Paket 3: updated {updated}, added {added}; all formulas match source answer keys.")
