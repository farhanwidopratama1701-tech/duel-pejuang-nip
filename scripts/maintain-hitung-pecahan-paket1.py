import json,re
from pathlib import Path

DATA=Path('data/questions.json')
STAGE=Path('data/import-staging/tgr-tiu-hitung-cepat-operasi-pecahan-1-30-soal-sahatu-v1-0.json')
PDF='Hitung Cepat - Operasi Pecahan #1 (30 Soal) - SAHATU v1.0.pdf'
PREFIX='TGR-TIU-HITUNG-CEPAT-OPERASI-PECAHAN-1-30-SOAL-SAHATU-V1-0-'
FORMULAS=[
'2/3 + 5/6 − 1/4','3/5 + 1 1/2 − 0,75','5 − 2/3 × 6 + 1/2','3/4 × 8 − 5/6 × 12 + 3 1/2','4 1/2 ÷ 3 + 2/5 × 10 − 1/4',
'200 × 6 ÷ (3/4) − 900','5 × 2 2/3 × 1 1/4','(3/4 − 1/3 + 1/6)','85 − 96 × 5/8 ÷ (5/12) + 30','2.520 ÷ 28 ÷ (15/60)',
'5 1/4 ÷ 3,5 + 3 × 1 2/3','3/4 + 5 1/3 ÷ 2,5 + 1,5 × 4/9 − 2','3 2/5 × 5 − 7,5 ÷ 2 1/2','3,5 + 3/4 × 2,4 ÷ 3 − 1,1','5/8 × 16 − 12 ÷ 5 + 0,4',
'4 × 6 + 12 1/2 × 12 1/2','13,5 × 26 ÷ 4 1/2','12 × 15 ÷ (3/5)','5/6 × 12 − 2,5 × 3','15 − 5/3 × 0,6 + 4',
'(3/4 + 1/2) × 8 − 3 1/2 ÷ 7','3 1/3 ÷ (1/2 + 1/3) + 1 3/4 × 4 − 0,5','36 × 5/9 + 36 × 7/12 − 36 × 1/3','0,6 ÷ (3/5) + 0,25 × 2/5 − 1/4','7/8 ÷ (7/16) × 3 1/2 − 2 1/4',
'1 1/5 × 2 1/2 + 4 1/2 ÷ 1,5 − 4','1 1/2 + 4 2/3 ÷ 3,5 × 2 1/4 − 5/6','(2,5 + 1 1/2) × 3/8 ÷ 0,5 + 1/4','100 − 5/7 × 49 + 0,5 ÷ 2/5','2/3 ÷ 4/9 × 1 1/5 − 0,8 × 1/2',
]
PYEXPR=[
'2/3+5/6-1/4','3/5+1.5-.75','5-(2/3)*6+.5','(3/4)*8-(5/6)*12+3.5','4.5/3+(2/5)*10-.25',
'200*6/(3/4)-900','5*(8/3)*(5/4)','3/4-1/3+1/6','85-96*(5/8)/(5/12)+30','2520/28/(15/60)',
'5.25/3.5+3*(5/3)','3/4+(16/3)/2.5+1.5*(4/9)-2','(17/5)*5-7.5/2.5','3.5+(3/4)*2.4/3-1.1','(5/8)*16-12/5+.4',
'4*6+12.5*12.5','13.5*26/4.5','12*15/(3/5)','(5/6)*12-2.5*3','15-(5/3)*.6+4',
'(3/4+1/2)*8-3.5/7','(10/3)/(1/2+1/3)+(7/4)*4-.5','36*(5/9)+36*(7/12)-36*(1/3)','0.6/(3/5)+.25*(2/5)-.25','(7/8)/(7/16)*3.5-2.25',
'1.2*2.5+4.5/1.5-4','1.5+(14/3)/3.5*2.25-5/6','(2.5+1.5)*(3/8)/.5+.25','100-(5/7)*49+.5/(2/5)','(2/3)/(4/9)*1.2-.8*.5',
]
# Exact keys transcribed from the visual answer table (PDF p. 19).
KEYS='CAEBDBECADECBADADEBCDBAECEADBC'
STEPS=[
"Samakan penyebut ke 12: 2/3 = 8/12, 5/6 = 10/12, dan 1/4 = 3/12.\n8/12 + 10/12 − 3/12 = 15/12 = 1 1/4.",
"Ubah pecahan campuran dan pecahan ke desimal: 3/5 = 0,6 dan 1 1/2 = 1,5.\n0,6 + 1,5 − 0,75 = 1,35.",
"Kerjakan perkalian lebih dulu: 2/3 × 6 = 4.\nLalu 5 − 4 + 1/2 = 1,5.",
"3/4 × 8 = 6 dan 5/6 × 12 = 10.\n6 − 10 + 3 1/2 = −0,5.",
"Kerjakan bagi dan kali: 4 1/2 ÷ 3 = 1,5; 2/5 × 10 = 4.\n1,5 + 4 − 1/4 = 5,25 = 5 1/4.",
"200 × 6 = 1.200. Membagi dengan 3/4 sama dengan mengalikan 4/3: 1.200 × 4/3 = 1.600.\n1.600 − 900 = 700.",
"Ubah campuran: 2 2/3 = 8/3 dan 1 1/4 = 5/4.\n5 × 8/3 × 5/4 = 200/12 = 16 2/3.",
"Samakan penyebut ke 12: 3/4 = 9/12, 1/3 = 4/12, dan 1/6 = 2/12.\n9/12 − 4/12 + 2/12 = 7/12.",
"96 × 5/8 = 60. Lalu 60 ÷ 5/12 = 60 × 12/5 = 144.\n85 − 144 + 30 = −29.",
"15/60 = 1/4. Kerjakan dari kiri: 2.520 ÷ 28 = 90.\n90 ÷ 1/4 = 90 × 4 = 360.",
"5 1/4 ÷ 3,5 = 5,25 ÷ 3,5 = 1,5. Selain itu, 3 × 1 2/3 = 3 × 5/3 = 5.\n1,5 + 5 = 6,5.",
"Kerjakan bagi dan kali: 5 1/3 ÷ 2,5 = 16/3 ÷ 5/2 = 32/15; 1,5 × 4/9 = 2/3.\n3/4 + 32/15 + 2/3 − 2 = 31/20 = 1 11/20.",
"3 2/5 × 5 = 17. Lalu 7,5 ÷ 2 1/2 = 7,5 ÷ 2,5 = 3.\n17 − 3 = 14.",
"3/4 × 2,4 = 1,8, lalu 1,8 ÷ 3 = 0,6.\n3,5 + 0,6 − 1,1 = 3.",
"5/8 × 16 = 10 dan 12 ÷ 5 = 2,4.\n10 − 2,4 + 0,4 = 8.",
"4 × 6 = 24. Lalu 12 1/2 × 12 1/2 = 12,5 × 12,5 = 156,25.\n24 + 156,25 = 180,25 = 180 1/4.",
"13,5 × 26 = 351.\n351 ÷ 4 1/2 = 351 ÷ 4,5 = 78.",
"12 × 15 = 180. Membagi dengan 3/5 sama dengan mengalikan 5/3.\n180 × 5/3 = 300.",
"5/6 × 12 = 10 dan 2,5 × 3 = 7,5.\n10 − 7,5 = 2,5.",
"5/3 × 0,6 = 1.\n15 − 1 + 4 = 18.",
"Di dalam kurung: 3/4 + 1/2 = 5/4. Lalu 5/4 × 8 = 10.\n3 1/2 ÷ 7 = 0,5; jadi 10 − 0,5 = 9,5.",
"Di dalam kurung: 1/2 + 1/3 = 5/6. Maka 3 1/3 ÷ 5/6 = 10/3 × 6/5 = 4.\n1 3/4 × 4 = 7; jadi 4 + 7 − 0,5 = 10,5.",
"Hitung tiap blok: 36 × 5/9 = 20; 36 × 7/12 = 21; 36 × 1/3 = 12.\n20 + 21 − 12 = 29.",
"0,6 ÷ 3/5 = 0,6 ÷ 0,6 = 1. Lalu 0,25 × 2/5 = 0,1.\n1 + 0,1 − 0,25 = 0,85.",
"7/8 ÷ 7/16 = 7/8 × 16/7 = 2. Lalu 2 × 3 1/2 = 7.\n7 − 2 1/4 = 4 3/4.",
"1 1/5 × 2 1/2 = 1,2 × 2,5 = 3. Lalu 4 1/2 ÷ 1,5 = 3.\n3 + 3 − 4 = 2.",
"4 2/3 ÷ 3,5 = 14/3 ÷ 7/2 = 4/3. Lalu 4/3 × 2 1/4 = 3.\n1 1/2 + 3 − 5/6 = 11/3 = 3 2/3.",
"Di dalam kurung: 2,5 + 1 1/2 = 4. Lalu 4 × 3/8 = 1,5; 1,5 ÷ 0,5 = 3.\n3 + 1/4 = 3 1/4.",
"5/7 × 49 = 35. Lalu 0,5 ÷ 2/5 = 0,5 ÷ 0,4 = 1,25.\n100 − 35 + 1,25 = 66,25 = 66 1/4.",
"2/3 ÷ 4/9 = 2/3 × 9/4 = 1,5. Lalu 1,5 × 1 1/5 = 1,8.\n0,8 × 1/2 = 0,4; jadi 1,8 − 0,4 = 1,4.",
]
OPTIONS=[
['1 1/12','1 1/5','1 1/4','1 1/2','1 3/4'],['1.35','.35','1.05','1.85','2.85'],['.5','2.5','3.5','26.5','1.5'],['-7.5','-.5','-4.5','-1.5','.5'],['5.5','5.75','6.25','5.25','18.75'],
['0','700','300','1600','2500'],['14 7/12','16 1/3','16 5/6','17 1/3','16 2/3'],['5/12','3/4','7/12','11/12','1 1/12'],['-29','-89','-59','29','90'],['22.5','90','270','360','540'],
['5.5','6.0','7.5','8.0','6.5'],['1.15','1.65','1.55','2.35','3.55'],['3.8','14','12','17','20'],['3','2.6','4.2','5.2','7.8'],['7.2','7.6','9.6','8','12.8'],
['180.25','168.25','180','180.5','456.25'],['39','72','156','78','702'],['108','180','540','900','300'],['1.5','2.5','4.5','7.5','17.5'],['10','12','18','16','20'],
['8','9','10','9.5','10.5'],['9.5','10.5','10','11','11.5'],['29','19','27','41','53'],['.21','.35','1.10','1.35','.85'],['3.75','4.25','4.75','5.25','9.25'],
['1','3','6','10','2'],['3 2/3','3 1/3','3 5/6','4.5','5 1/3'],['1.75','2.75','3.75','3.25','6.25'],['64.75','66.25','65','65.2','66.75'],['.4','1','1.4','1.8','2.2'],
]
keys='CAEBDBECADECBADEDBCE CBAEDC'.replace(' ','')
def val(s):
 s=str(s).strip().replace('−','-').replace(',','.')
 s=re.sub(r'[^0-9./+ -]','',s)
 m=re.fullmatch(r'(-?\d+)\s+(\d+)/(\d+)',s)
 if m:
  sign=-1 if m.group(1).startswith('-') else 1
  return sign*(abs(int(m.group(1)))+int(m.group(2))/int(m.group(3)))
 if re.fullmatch(r'-?\d+/\d+',s):
  a,b=map(int,s.split('/'));return a/b
 return float(s)

rows=json.loads(DATA.read_text(encoding='utf-8'));stage=json.loads(STAGE.read_text(encoding='utf-8'));byid={q['id']:q for q in rows};problems=[]
for n,item in enumerate(stage['items'],1):
 qid=PREFIX+f'{n:03d}';q=byid[qid];correct=KEYS[n-1]; options={chr(65+i):v for i,v in enumerate(OPTIONS[n-1])}; result=eval(PYEXPR[n-1],{'__builtins__':{}},{})
 nearest=min(options,key=lambda k:abs(val(options[k])-result))
 if nearest!=correct:problems.append(f'{n}: {result}, nearest {nearest}, source {correct}');continue
 q['pertanyaan']=f'Hasil dari {FORMULAS[n-1]} adalah ...'
 q['pilihan']=options
 if item['jawaban']!=correct:
  item['jawaban']=correct
  q['jawaban']=correct
  q['sourceNote']='Koreksi audit sumber: kunci staging sebelumnya berbeda. Kunci pada tabel jawaban dan pembahasan PDF adalah C; isi soal, pilihan, dan pembahasan PDF tetap sama.'
 q['langkahHitung']='\n'.join([f"Operasi pada soal: {FORMULAS[n-1]}.",STEPS[n-1],f"Jadi, jawabannya {correct} ({options[correct]})."])
 q['reviewStatus']='verified-source-visual'
 if q.get('source',{}).get('pdf')!=PDF:problems.append(f'{n}: source PDF mismatch')
 if q['pembahasan']!=item['pembahasan']:problems.append(f'{n}: source discussion changed')
if problems:raise SystemExit('\n'.join(problems))
DATA.write_text(json.dumps(rows,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
stage['reviewStatus']='verified-source-visual';stage['counts']['duplicateCandidates']=0;stage['counts']['itemsWithDuplicateCandidates']=0;stage['duplicateCandidates']={};stage['promotion']['importedQuestions']=30;stage['promotion']['heldQuestions']=0;stage['promotion']['heldItems']=[]
for item in stage['items']:
 n=int(item['id'][-3:]);item['pilihan']={chr(65+i):v for i,v in enumerate(OPTIONS[n-1])}
STAGE.write_text(json.dumps(stage,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
print('Operasi Pecahan #1: all 30 expressions and keys match PDF; updated stems and steps.')
