import json
from pathlib import Path

DATA=Path('data/questions.json')
STAGE=Path('data/import-staging/tgr-tiu-perbandingan-kuantitatif-paket-1-hitung-langsung-dan-coret.json')
PREFIX='TGR-TIU-PERBANDINGAN-KUANTITATIF-PAKET-1-HITUNG-LANGSUNG-DAN-CORET-'
KEYS='AEBCD'+'ACDEB'+'DDECA'+'EDCBA'+'BCBAE'
STEMS=[
'Tentukan hubungan yang tepat antara X dan Y berikut.\nX = 17 + 26 − 21\nY = −9 − 7 + 40',
'Tentukan hubungan yang tepat antara X dan Y berikut.\nX = 35 + 18 − 27\nY = −14 − 6 + 46',
'Tentukan hubungan yang tepat antara X dan Y berikut.\nX = 25% dari 168\nY = 2/7 dari 154',
'Tentukan hubungan yang tepat antara X dan Y berikut.\nX = 20% dari 345\nY = 3/8 dari 192',
'Tentukan hubungan yang tepat antara X dan Y berikut.\nX = 48% dari 25\nY = 25% dari 48',
'Harga satu kemeja lebih mahal daripada harga satu kaus. Tentukan hubungan X dan Y.\nX = harga 5 kemeja dan 2 kaus\nY = harga 2 kemeja dan 5 kaus',
'Tentukan hubungan yang tepat antara X dan Y berikut.\nX = 32% dari 75\nY = 75% dari 40',
'Tentukan hubungan yang tepat antara X dan Y berikut.\nX = 99 × 47\nY = 100 × 47 − 40',
'Tentukan hubungan yang tepat antara X dan Y berikut.\nX = 0,4 × 85 + 3/4 × 28\nY = 75% × 52',
'Tentukan hubungan yang tepat antara X dan Y berikut.\nX = 1,5 × 36 + 2/3 × 27\nY = 120% × 45',
'Tentukan hubungan yang tepat antara X dan Y berikut.\nX = 20% dari 30% dari 800\nY = 10% dari 60% dari 900',
'Tentukan hubungan yang tepat antara X dan Y berikut.\nX = 25% dari 40% dari 360\nY = 15% dari 50% dari 480',
'Tentukan hubungan yang tepat antara X dan Y berikut.\nX = 3/4 dari 2/5 dari 600\nY = 35% dari 520',
'Tentukan hubungan yang tepat antara X dan Y berikut.\nX = 5/6 dari 3/10 dari 720\nY = 18% dari 1.200',
'Tentukan hubungan yang tepat antara X dan Y berikut.\nX = 84 ÷ 3/4\nY = 75 × 8/5',
'Tentukan hubungan yang tepat antara X dan Y berikut.\nX = 96 ÷ 4/7\nY = 63 × 8/3',
'Tentukan hubungan yang tepat antara X dan Y berikut.\nX = 27²\nY = 26² + 50',
'Tentukan hubungan yang tepat antara X, Y, dan Z berikut.\nX = 15% dari 240\nY = 5/9 × 63\nZ = 3/4 × 52',
'Tentukan hubungan yang tepat antara X, Y, dan Z berikut.\nX = 0,25 × 148\nY = 60% dari 65\nZ = 2/3 × 57',
'Tentukan hubungan yang tepat antara X dan Y berikut.\nX = 37 × 43\nY = 40²',
'Tentukan hubungan yang tepat antara X dan Y berikut.\nX = 36/25 × 15/48 × 7/9\nY = 7/9 × 20/48 × 36/45',
'Diketahui x > y. Tentukan hubungan X dan Y.\nX = 5x + 8y\nY = 8x + 5y',
'Tentukan hubungan yang tepat antara X dan Y berikut.\nX = 15 − 1/21 + 1/22\nY = 15 − 1/25 + 1/26',
'Tentukan hubungan yang tepat antara X dan Y berikut.\nX = 45/32 × 18/27 × 5/9\nY = 5/9 × 24/32 × 45/40',
'Tentukan hubungan yang tepat antara X dan Y berikut.\nX = 999 × 38\nY = 1.000 × 38 − 45',
]
OPTIONS=[
['X < Y','11X = 12Y','3X = Y','Y − X = 3','X > Y'],
['X > Y','X − Y = 3','X < Y','3X = 2Y','X = Y'],
['X = Y','Y − X = 2','Y − X = 3','21X = 22Y','X = 2Y'],
['X > Y','X = Y','X < Y','Y − X = 2','23X = 24Y'],
['X = 2Y','X < Y','X > Y','X = Y','X − Y = 1'],
['X > Y','X = 2Y','X = Y','Hubungan X dan Y tidak dapat ditentukan','X < Y'],
['X > Y','X − Y = 11','5X = 4Y','4X = 5Y','X − Y = 6'],
['X > Y','2X = 3Y','X = Y','Y − X = 7','X − Y = 5'],
['Y − X = 26','2X = Y','X < Y','X = Y','X − Y = 16'],
['X − Y = 28','3X = 4Y','Y − X = 28','X = Y','4X = 3Y'],
['X = Y','8X = 9Y','X > Y','9X = 8Y','2X = 3Y'],
['Y − X = 4','X > Y','X − Y = 1','X = Y','X < Y'],
['X = Y','2X = 3Y','X > Y','Y − X = 3','Y − X = 2'],
['5X = 6Y','X = Y','6X = 5Y','Y − X = 56','X > Y'],
['Y − X = 8','Y − X = 13','X > Y','X = Y','14X = 15Y'],
['X < Y','2X = Y','X − Y = 20','2X = 3Y','X = Y'],
['Y − X = 2','X < Y','X − Y = 2','X − Y = 3','X = Y'],
['X + Y = Z','Z < Y < X','Y < X < Z','Z < X < Y','X + Y = Z + 52'],
['X + Z = 2Y','X < Z < Y','X + Y = Z + 58','X < Y < Z','Y < X < Z'],
['Y − X = 9','X > Y','X = Y','X − Y = 18','2X = Y'],
['2X = 3Y','20X = 27Y','27X = 20Y','X = Y','X < Y'],
['X = Y','X = 2Y','X < Y','X > Y','Hubungan X dan Y tidak dapat ditentukan'],
['Hubungan X dan Y tidak dapat ditentukan','X < Y','X = 2Y','X = Y','X > Y'],
['9X = 10Y','2X = Y','10X = 9Y','X = Y','X < Y'],
['X = 3Y','Y − X = 5','2X = Y','X = Y','X − Y = 7'],
]
EXPLANATIONS=[
'X = 17 + 26 − 21 = 22.\nY = −9 − 7 + 40 = 24.\nKarena 22 < 24, maka X < Y. Jawaban A.',
'X = 35 + 18 − 27 = 26.\nY = −14 − 6 + 46 = 26.\nNilainya sama, maka X = Y. Jawaban E.',
'X = 25% × 168 = 1/4 × 168 = 42.\nY = 2/7 × 154 = 2 × 22 = 44.\nY − X = 44 − 42 = 2. Jawaban B.',
'X = 20% × 345 = 1/5 × 345 = 69.\nY = 3/8 × 192 = 3 × 24 = 72.\nKarena 69 < 72, maka X < Y. Jawaban C.',
'X = 48% × 25 = 48/100 × 25 = 12.\nY = 25% × 48 = 25/100 × 48 = 12.\nNilainya sama, maka X = Y. Jawaban D.',
'Misalkan harga satu kemeja k dan satu kaus s, dengan k > s.\nX − Y = (5k + 2s) − (2k + 5s) = 3k − 3s = 3(k − s).\nKarena k − s > 0, maka X − Y > 0, jadi X > Y. Jawaban A.',
'X = 32% × 75 = 75% × 32 = 24.\nY = 75% × 40 = 30.\n5X = 120 dan 4Y = 120, maka 5X = 4Y. Jawaban C.',
'X = 99 × 47 = (100 − 1) × 47 = 4.700 − 47 = 4.653.\nY = 100 × 47 − 40 = 4.700 − 40 = 4.660.\nY − X = 7. Jawaban D.',
'X = 0,4 × 85 + 3/4 × 28 = 34 + 21 = 55.\nY = 75% × 52 = 3/4 × 52 = 39.\nX − Y = 16. Jawaban E.',
'X = 1,5 × 36 + 2/3 × 27 = 54 + 18 = 72.\nY = 120% × 45 = 1,2 × 45 = 54.\n3X = 216 dan 4Y = 216, maka 3X = 4Y. Jawaban B.',
'X = 20% × 30% × 800 = 0,2 × 0,3 × 800 = 48.\nY = 10% × 60% × 900 = 0,1 × 0,6 × 900 = 54.\n9X = 432 dan 8Y = 432, maka 9X = 8Y. Jawaban D.',
'X = 25% × 40% × 360 = 0,25 × 0,4 × 360 = 36.\nY = 15% × 50% × 480 = 0,15 × 0,5 × 480 = 36.\nNilainya sama, maka X = Y. Jawaban D.',
'X = 3/4 × 2/5 × 600 = 3 × 2 × 30 = 180.\nY = 35% × 520 = 0,35 × 520 = 182.\nY − X = 2. Jawaban E.',
'X = 5/6 × 3/10 × 720 = 5 × 3 × 12 = 180.\nY = 18% × 1.200 = 0,18 × 1.200 = 216.\n6X = 1.080 dan 5Y = 1.080, maka 6X = 5Y. Jawaban C.',
'X = 84 ÷ 3/4 = 84 × 4/3 = 112.\nY = 75 × 8/5 = 15 × 8 = 120.\nY − X = 8. Jawaban A.',
'X = 96 ÷ 4/7 = 96 × 7/4 = 24 × 7 = 168.\nY = 63 × 8/3 = 21 × 8 = 168.\nNilainya sama, maka X = Y. Jawaban E.',
'X = 27² = 27 × 27 = 729.\nY = 26² + 50 = 676 + 50 = 726.\nX − Y = 3. Jawaban D.',
'X = 15% × 240 = 36.\nY = 5/9 × 63 = 35.\nZ = 3/4 × 52 = 39.\nUrutannya 35 < 36 < 39, jadi Y < X < Z. Jawaban C.',
'X = 0,25 × 148 = 37.\nY = 60% × 65 = 39.\nZ = 2/3 × 57 = 38.\nUrutannya 37 < 38 < 39, jadi X < Z < Y. Jawaban B.',
'X = 37 × 43 = 37 × (40 + 3) = 1.480 + 111 = 1.591.\nY = 40² = 1.600.\nY − X = 9. Jawaban A.',
'X = 36/25 × 15/48 × 7/9. Coret faktor yang sama, hasilnya 7/20.\nY = 7/9 × 20/48 × 36/45. Coret faktor yang sama, hasilnya 7/27.\nBandingkan: 20X = 7 dan 27Y = 7, maka 20X = 27Y. Jawaban B.',
'X − Y = (5x + 8y) − (8x + 5y) = 3y − 3x = 3(y − x).\nKarena x > y, maka y − x < 0. Jadi X − Y < 0 dan X < Y. Jawaban C.',
'X = 15 − (1/21 − 1/22) = 15 − 1/462.\nY = 15 − (1/25 − 1/26) = 15 − 1/650.\nKarena 1/462 > 1/650, X mengurangi bagian yang lebih besar dari 15. Maka X < Y. Jawaban B.',
'X = 45/32 × 18/27 × 5/9. Coret faktor yang sama, hasilnya 2/3.\nY = 5/9 × 24/32 × 45/40. Coret faktor yang sama, hasilnya 3/5.\nKalikan kedua nilai dengan 15: X menjadi 10 dan Y menjadi 9. Jadi 9X = 10Y. Jawaban A.',
'X = 999 × 38 = (1.000 − 1) × 38 = 38.000 − 38 = 37.962.\nY = 1.000 × 38 − 45 = 38.000 − 45 = 37.955.\nX − Y = 7. Jawaban E.',
]

data=json.loads(DATA.read_text(encoding='utf-8'));stage=json.loads(STAGE.read_text(encoding='utf-8'));bank={q['id']:q for q in data}
if not all(len(x)==25 for x in (KEYS,STEMS,OPTIONS,EXPLANATIONS)):raise SystemExit('Expected 25 source records')
for i,item in enumerate(stage['items']):
 q=bank[PREFIX+f'{i+1:03d}'];correct=KEYS[i]
 if len(OPTIONS[i])!=5:raise SystemExit(f'bad option count {i+1}')
 if q.get('pembahasan')!=item.get('pembahasan'):raise SystemExit(f'source discussion changed before audit at {i+1}')
 q['pertanyaan']=STEMS[i];q['pilihan']={letter:text for letter,text in zip('ABCDE',OPTIONS[i])};q['jawaban']=correct;q['langkahHitung']=EXPLANATIONS[i];q['reviewStatus']='verified-source-visual'
 item['pertanyaan']=STEMS[i];item['pilihan']=q['pilihan'];item['jawaban']=correct;item['reviewStatus']='verified-source-visual'
 if i==5:q['sourceNote']='Klarifikasi audit: pembahasan PDF menulis harga kemeja dan kaus dengan simbol k yang sama. Agar premis “harga kemeja lebih mahal” terwakili, misalkan harga kemeja k dan harga kaus s dengan k > s. Teks pembahasan PDF tetap dipertahankan; uraian tambahan di atas memakai dua simbol berbeda.'
stage['reviewStatus']='verified-source-visual'
DATA.write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n',encoding='utf-8');STAGE.write_text(json.dumps(stage,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
print('Perbandingan Kuantitatif Paket 1: 25 stems/options/keys aligned to visual source; original pembahasan retained.')
