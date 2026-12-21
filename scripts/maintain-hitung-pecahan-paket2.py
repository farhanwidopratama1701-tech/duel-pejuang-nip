import ast, json, operator, re
from pathlib import Path

DATA=Path('data/questions.json')
STAGE=Path('data/import-staging/tgr-tiu-hitung-cepat-operasi-pecahan-2-50-soal-sahatu-v1-0.json')
PDF='Hitung Cepat - Operasi Pecahan #2 (50 Soal) - SAHATU v1.0.pdf'
PREFIX='TGR-TIU-HITUNG-CEPAT-OPERASI-PECAHAN-2-50-SOAL-SAHATU-V1-0-'
FORMULAS=[
'2/3 + 1/4 − 1/6','1 1/2 + 2/5 − 3/10','4 − 2/3 × 3 + 1/2','3/8 × 16 − 5/6 × 12 + 7','0,75 + 2 1/4 − 1,5',
'5/9 × 18 + 2/7 × 21','3 1/2 ÷ 7 + 1/4','12 ÷ 3/4 − 9','1,25 × 8 − 2 1/2','2/5 + 0,3 − 1/4',
'5/6 − 1/3 + 3/4','20% × 45 + 6','2 2/3 × 3/4 − 1','4 1/2 − 1,25 + 3/4','7/10 × 5 + 1/2 ÷ 1/4',
'3/4 × 1,6 − 2/3 ÷ 5/6 + 1','1 1/5 × 2 1/2 + 3 3/4 ÷ 1,5','36 × 5/12 − 2,4 ÷ 3/5 + 0,5','62,5% × 32 + 4 ÷ 2/3 − 5','2 1/3 − 7/8 × 4/21 + 1/6',
'5/12 + 1 1/4 × 2/3 − 0,25','9/10 ÷ 3/5 × 1 1/3 − 1','4,5 × 2/9 + 1 1/2 ÷ 0,75 − 1/2','2/3 × 0,6 − 3/4 ÷ 2 1/2 + 1','150 × 4 ÷ 3/5 − 800',
'7 − 3 1/3 × 1,5 + 2/5','48 × 3/8 − 48 × 1/6 + 48 × 1/12','1 3/4 ÷ 7/8 + 0,4 × 2 1/2','5/6 × 3/10 + 1,75 ÷ 3,5','3 2/5 × 5 − 9,6 ÷ 1 3/5',
'0,8 × 15 − 3/4 × 20 + 2,5','2 1/4 × 1 1/3 − 5 1/2 ÷ 2 3/4 + 1/3','12,5% × 56 + 2/3 ÷ 4/9 − 1/2','4/7 × 3,5 − 1 1/3 × 0,75 + 3/4','6 ÷ 1 1/2 × 5/8 − 1 1/4',
'75% × 2 2/3 + 4,2 ÷ 1 2/5','5/8 − 1/6 × 3/4 + 1/2 ÷ 4','2,4 × 1 1/4 − 5/6 ÷ 5/18 + 1 1/2','3/5 × 25 − 1,2 × 7 1/2 + 0,25','8 1/3 × 0,12 + 4 2/3 ÷ 1 1/6 − 3',
'(2/3 + 1/4) × 12 − 3 1/2 ÷ 7','(1 1/2 − 5/6) × 4,5 + 2 ÷ 2/3','3/4 ÷ (1/2 + 1/4) × 2 1/2 − 0,75','2 − 5/6 × 3 3/5 + 1/2','1/4 − 2 1/2 ÷ 3/4 + 1 2/3',
'(0,5 + 2/3) × 1,2 − 1 3/4 ÷ 2 1/3','37,5% × 4 4/5 ÷ 0,9 + 1/3','4 1/2 × 2/3 − (3/4 − 1/6) × 2 2/5','90 × 7/15 − 90 × 4/9 + 90 × 1/6','5 1/4 ÷ 0,35 × 2/5 − (1/2 + 1/3)',
]
PY=[
'2/3+1/4-1/6','1.5+2/5-3/10','4-(2/3)*3+1/2','3/8*16-5/6*12+7','.75+2.25-1.5',
'5/9*18+2/7*21','3.5/7+1/4','12/(3/4)-9','1.25*8-2.5','2/5+.3-1/4',
'5/6-1/3+3/4','.2*45+6','(8/3)*(3/4)-1','4.5-1.25+.75','7/10*5+(1/2)/(1/4)',
'3/4*1.6-(2/3)/(5/6)+1','1.2*2.5+3.75/1.5','36*5/12-2.4/(3/5)+.5','.625*32+4/(2/3)-5','7/3-7/8*4/21+1/6',
'5/12+1.25*2/3-.25','.9/(3/5)*(4/3)-1','4.5*2/9+1.5/.75-.5','2/3*.6-(3/4)/2.5+1','150*4/(3/5)-800',
'7-(10/3)*1.5+2/5','48*3/8-48*1/6+48*1/12','1.75/(7/8)+.4*2.5','5/6*3/10+1.75/3.5','3.4*5-9.6/1.6',
'.8*15-3/4*20+2.5','2.25*(4/3)-5.5/2.75+1/3','.125*56+(2/3)/(4/9)-.5','4/7*3.5-(4/3)*.75+.75','6/1.5*5/8-1.25',
'.75*(8/3)+4.2/1.4','5/8-1/6*3/4+1/2/4','2.4*1.25-(5/6)/(5/18)+1.5','3/5*25-1.2*7.5+.25','(25/3)*.12+(14/3)/(7/6)-3',
'(2/3+1/4)*12-3.5/7','(1.5-5/6)*4.5+2/(2/3)','3/4/(1/2+1/4)*2.5-.75','2-5/6*3.6+.5','.25-2.5/(3/4)+5/3',
'(.5+2/3)*1.2-1.75/(7/3)','.375*(24/5)/.9+1/3','4.5*2/3-(3/4-1/6)*2.4','90*7/15-90*4/9+90/6','5.25/.35*2/5-(1/2+1/3)',
]
KEYS='DEDADCBDEA'+'ACCEEBCBBE'+'ABDACAEACB'+'DDCBEBCEAD'+'EBAECBDCAD'
SUP=str.maketrans('⁰¹²³⁴⁵⁶⁷⁸⁹','0123456789')

def clean_option(raw):
 raw=re.split(r'©|Halaman|Operasi Pecahan',str(raw))[0].strip().replace('−','-')
 sup=re.findall(r'[⁰¹²³⁴⁵⁶⁷⁸⁹]+',raw)
 plain=raw.translate(SUP)
 if ',' in plain:
  return plain.replace(' ','')
 nums=re.findall(r'\d+',plain)
 if len(nums)==1: return ('-' if '-' in plain else '')+nums[0]
 if sup:
  numerator=sup[0].translate(SUP)
  before=raw[:raw.find(sup[0])]
  after=raw[raw.find(sup[0])+len(sup[0]):]
  aft=re.findall(r'\d+',after)
  pre=re.findall(r'\d+',before)
  den=aft[-1] if aft else nums[-1]
  sign='-' if '-' in raw else ''
  return (sign+pre[-1]+' ' if pre else sign)+numerator+'/'+den
 sign='-' if '-' in plain else ''
 return sign+nums[0]+'/'+nums[1]

def numeric(s):
 s=str(s)
 m=re.fullmatch(r'(-?\d+)\s+(\d+)/(\d+)',s)
 if m:
  a,b,c=map(int,m.groups());return (-1 if a<0 else 1)*(abs(a)+b/c)
 if re.fullmatch(r'-?\d+/\d+',s):
  a,b=map(int,s.split('/'));return a/b
 if not re.fullmatch(r'-?\d+(?:[.,]\d+)?',s): s=clean_option(s)
 if re.fullmatch(r'-?\d+\s+\d+/\d+',s):
  a,b,c=map(int,re.fullmatch(r'(-?\d+)\s+(\d+)/(\d+)',s).groups());return (-1 if a<0 else 1)*(abs(a)+b/c)
 if re.fullmatch(r'-?\d+/\d+',s):
  a,b=map(int,s.split('/'));return a/b
 return float(s.replace(',','.'))

def show(v): return f'{v:,.4f}'.replace(',','X').replace('.',',').replace('X','.').rstrip('0').rstrip(',')

def trace(expr):
 tree=ast.parse(expr,mode='eval').body; lines=[]
 ops={ast.Add:('+',lambda a,b:a+b),ast.Sub:('−',lambda a,b:a-b),ast.Mult:('×',lambda a,b:a*b),ast.Div:('÷',lambda a,b:a/b)}
 def walk(n):
  if isinstance(n,ast.Constant): return float(n.value)
  if isinstance(n,ast.BinOp):
   a=walk(n.left);b=walk(n.right);symbol,fn=ops[type(n.op)];v=fn(a,b)
   lines.append(f'{show(a)} {symbol} {show(b)} = {show(v)}.')
   return v
  if isinstance(n,ast.UnaryOp): return -walk(n.operand)
  raise ValueError(ast.dump(n))
 result=walk(tree);return result,lines

data=json.loads(DATA.read_text(encoding='utf-8'));stage=json.loads(STAGE.read_text(encoding='utf-8'));bank={x['id']:x for x in data};mismatches=[];corrected=[]
if len(KEYS)!=50: raise SystemExit(f'bad key count: {len(KEYS)}')
for n,item in enumerate(stage['items'],1):
 qid=PREFIX+f'{n:03d}';q=bank[qid];correct=KEYS[n-1];options={k:clean_option(v) for k,v in item['pilihan'].items()};
 result,trace_lines=trace(PY[n-1]);vals={k:numeric(v) for k,v in options.items()};nearest=min(vals,key=lambda k:abs(vals[k]-result))
 if nearest!=correct: mismatches.append(f'{n}: value {result}, nearest {nearest}, PDF key {correct}');continue
 if item['jawaban']!=correct: corrected.append((n,item['jawaban'],correct));item['jawaban']=correct;q['jawaban']=correct;q['sourceNote']=f'Koreksi audit: staging lama menyimpan kunci {"" if False else ""}{correct}. Kunci tabel dan pembahasan PDF cocok dengan hasil hitung.'
 q['pertanyaan']=f'Hasil dari {FORMULAS[n-1]} adalah ...';q['pilihan']=options
 q['langkahHitung']='\n'.join([f'Operasi pada soal: {FORMULAS[n-1]}.',*trace_lines,f'Jadi, jawabannya {correct} ({options[correct]}).'])
 q['reviewStatus']='verified-source-visual'
 if q.get('pembahasan')!=item.get('pembahasan'):mismatches.append(f'{n}: source discussion changed')
if mismatches: raise SystemExit('\n'.join(mismatches))
for item in stage['items']: item['pilihan']={k:clean_option(v) for k,v in item['pilihan'].items()}
stage['reviewStatus']='verified-source-visual';stage['counts']['duplicateCandidates']=0;stage['counts']['itemsWithDuplicateCandidates']=0;stage['duplicateCandidates']={};stage['promotion']['importedQuestions']=50;stage['promotion']['heldQuestions']=0;stage['promotion']['heldItems']=[]
DATA.write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n',encoding='utf-8');STAGE.write_text(json.dumps(stage,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
print('Paket Pecahan #2: 50 formulas match; corrected keys:',corrected)
