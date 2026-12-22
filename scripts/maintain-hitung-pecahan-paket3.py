import ast, json, re
from pathlib import Path

DATA=Path('data/questions.json')
STAGE=Path('data/import-staging/tgr-tiu-hitung-cepat-operasi-pecahan-3-50-soal-sahatu-v1-1.json')
PREFIX='TGR-TIU-HITUNG-CEPAT-OPERASI-PECAHAN-3-50-SOAL-SAHATU-V1-1-'
FORMULAS=[
'0,75 + 1 1/2 × 0,4','2,4 ÷ 0,8 − 3/4','40% × 125 − 36 ÷ 4','(1/2 + 1/3) × 3/5','75% − 1/4 + 0,15',
'2 1/3 × 3/7 + 1,5','3/5 × 5/6 + 1/10','4,5 ÷ 1,5 + 1 1/2 × 0,6','(8 − 2 1/2) × 2/11','1 1/4 × 4/5 + 40%',
'2 1/2 × 0,6 + 35% ÷ 1/4','1,40 × 0,25 + 2/5 ÷ 1/4','1 1/4 × 0,6 + 25% ÷ 2/5','(3,6 − 0,6) ÷ 60% + 1 1/2','6,3 ÷ 1,5 − (2/3 × 3/4)',
'(3,2 − 0,4) ÷ 70% + 1 1/3','125% × 1 3/5 − 0,6 ÷ 3/4','35% + 1 1/2 × 0,6 − 3/4 ÷ 5','80% × 1 7/8 − 0,9 ÷ 1 1/5','(1/4 + 0,5) × 80% ÷ 1/5',
'2 3/4 ÷ 0,5 + 15% × 2/3','(1/3 + 0,5) × 36% ÷ 1/5','4 1/2 ÷ 2 1/4 + (1,5 × 30%)','0,48 ÷ 4/5 + 1 1/4 × 20%','2 2/5 ÷ 1 1/5 + (0,8 × 25%)',
'(40% + 0,35) ÷ 1/4 − 1 3/5','(60% − 1/4) ÷ 0,7 + 2 1/2','0,95 − 1/5 + 2 1/4 × 40%','2,7 ÷ 3/5 + (1 1/2 × 30%)','3 1/5 × 0,25 + 1,8 ÷ 3/5',
'(45% + 0,3) ÷ 3/8 − 1 1/6','(175% − 3/4) × (0,8 + 1 1/5)','1,25 + 2 1/4 ÷ (75% − 1/2)','2,4 ÷ 2/3 + (1 3/4 × 20%)','5,6 ÷ 1 2/5 − 75% × 4/5',
'(2/5 + 0,6) × 125% − 0,75','(175% − 2/3) × (0,4 + 1 2/5)','3/4 × 1,6 + 30% − 1 1/10','4 1/2 ÷ 0,9 − 20% × 2 1/2','6,4 ÷ 1 3/5 − 60% × 5/6',
'(0,6 − 1/4) ÷ 7% − 2 1/2','0,6 × (1 2/3 − 50%) ÷ 7/10','(0,6 + 1 1/2) ÷ (1,6 − 25%)','1/4 × 3,2 + (120% ÷ 1 1/2)','7 3/4 − 0,6 ÷ 12% − (2/5 × 1/2)',
'(4 1/6 − 1,5) ÷ 40%','(2,8 ÷ 0,7) − 1 3/4 × 40%','(1,3 − 1/2) × (3 1/4 − 125%)','1,8 ÷ 0,6 × 1/4 + 140%','1 2/3 ÷ (60% + 0,4) + 0,25',
]
PY=[
'.75+1.5*.4','2.4/.8-3/4','.4*125-36/4','(1/2+1/3)*3/5','.75-.25+.15',
'(7/3)*(3/7)+1.5','3/5*5/6+1/10','4.5/1.5+1.5*.6','(8-2.5)*2/11','1.25*.8+.4',
'2.5*.6+.35/.25','1.4*.25+(2/5)/.25','1.25*.6+.25/(2/5)','(3.6-.6)/.6+1.5','6.3/1.5-(2/3*3/4)',
'(3.2-.4)/.7+4/3','1.25*1.6-.6/(3/4)','.35+1.5*.6-(3/4)/5','.8*(15/8)-.9/(6/5)','(.25+.5)*.8/.2',
'2.75/.5+.15*(2/3)','(1/3+.5)*.36/.2','4.5/2.25+1.5*.3','.48/(4/5)+1.25*.2','2.4/1.2+.8*.25',
'(.4+.35)/.25-1.6','(.6-.25)/.7+2.5','.95-.2+2.25*.4','2.7/(3/5)+1.5*.3','3.2*.25+1.8/(3/5)',
'(.45+.3)/(3/8)-7/6','(1.75-.75)*(.8+1.2)','1.25+2.25/(.75-.5)','2.4/(2/3)+1.75*.2','5.6/1.4-.75*.8',
'(.4+.6)*1.25-.75','(1.75-2/3)*(.4+1.4)','3/4*1.6+.3-1.1','4.5/.9-.2*2.5','6.4/1.6-.6*(5/6)',
'(.6-.25)/.07-2.5','.6*(5/3-.5)/.7','(0.6+1.5)/(1.6-.25)','.25*3.2+1.2/1.5','7.75-.6/.12-(.4*.5)',
'(25/6-1.5)/.4','2.8/.7-1.75*.4','(1.3-.5)*(3.25-1.25)','1.8/.6*.25+1.4','(5/3)/(.6+.4)+.25',
]
KEYS='DDABCEABCE'+'DAECCBCDAE'+'CACBCDEBAB'+'DDADACADDB'+'EBECBEEABE'
SUP=str.maketrans('⁰¹²³⁴⁵⁶⁷⁸⁹','0123456789')

def clean_option(raw):
 raw=re.split(r'©|Halaman|Operasi Pecahan',str(raw))[0].strip().replace('−','-')
 plain=raw.translate(SUP);sup=re.findall(r'[⁰¹²³⁴⁵⁶⁷⁸⁹]+',raw)
 if '%' in raw:
  value=re.search(r'-?\d+(?:[.,]\d+)?',plain).group().replace(',','.');return str(float(value)/100)
 if ',' in plain:return plain.replace(' ','')
 nums=re.findall(r'\d+',plain)
 if len(nums)==1:return ('-' if '-' in plain else '')+nums[0]
 if sup:
  num=sup[0].translate(SUP);before=raw[:raw.find(sup[0])];after=raw[raw.find(sup[0])+len(sup[0]):]
  aft=re.findall(r'\d+',after);pre=re.findall(r'\d+',before);den=aft[-1] if aft else nums[-1];sign='-' if '-' in raw else ''
  return (sign+pre[-1]+' ' if pre else sign)+num+'/'+den
 sign='-' if '-' in plain else ''
 return sign+nums[0]+'/'+nums[1]

def numeric(s):
 s=str(s);m=re.fullmatch(r'(-?\d+)\s+(\d+)/(\d+)',s)
 if m:
  a,b,c=map(int,m.groups());return (-1 if a<0 else 1)*(abs(a)+b/c)
 if re.fullmatch(r'-?\d+/\d+',s):a,b=map(int,s.split('/'));return a/b
 if not re.fullmatch(r'-?\d+(?:[.,]\d+)?',s):s=clean_option(s)
 m=re.fullmatch(r'(-?\d+)\s+(\d+)/(\d+)',s)
 if m:
  a,b,c=map(int,m.groups());return (-1 if a<0 else 1)*(abs(a)+b/c)
 if re.fullmatch(r'-?\d+/\d+',s):a,b=map(int,s.split('/'));return a/b
 return float(s.replace(',','.'))

def show(v):return f'{v:,.4f}'.replace(',','X').replace('.',',').replace('X','.').rstrip('0').rstrip(',')
def trace(expr):
 tree=ast.parse(expr,mode='eval').body;lines=[];ops={ast.Add:('+',lambda a,b:a+b),ast.Sub:('−',lambda a,b:a-b),ast.Mult:('×',lambda a,b:a*b),ast.Div:('÷',lambda a,b:a/b)}
 def walk(n):
  if isinstance(n,ast.Constant):return float(n.value)
  if isinstance(n,ast.BinOp):
   a=walk(n.left);b=walk(n.right);symbol,fn=ops[type(n.op)];v=fn(a,b);lines.append(f'{show(a)} {symbol} {show(b)} = {show(v)}.');return v
  if isinstance(n,ast.UnaryOp):return -walk(n.operand)
  raise ValueError(ast.dump(n))
 return walk(tree),lines

data=json.loads(DATA.read_text(encoding='utf-8'));stage=json.loads(STAGE.read_text(encoding='utf-8'));bank={x['id']:x for x in data};errors=[];fixed=[]
if len(KEYS)!=50 or len(PY)!=50 or len(FORMULAS)!=50:raise SystemExit(f'bad source arrays: keys={len(KEYS)}, expr={len(PY)}, formulas={len(FORMULAS)}')
for n,item in enumerate(stage['items'],1):
 q=bank[PREFIX+f'{n:03d}'];correct=KEYS[n-1];options={k:clean_option(v) for k,v in item['pilihan'].items()};result,lines=trace(PY[n-1]);values={k:numeric(v) for k,v in options.items()};nearest=min(values,key=lambda k:abs(values[k]-result))
 if nearest!=correct:errors.append(f'{n}: calculated {result}, nearest {nearest}, PDF key {correct}');continue
 if item['jawaban']!=correct:fixed.append((n,item['jawaban'],correct));item['jawaban']=correct
 if q['jawaban']!=correct:fixed.append((n,q['jawaban'],correct));q['jawaban']=correct
 q['pertanyaan']=f'Hasil dari {FORMULAS[n-1]} adalah ...';q['pilihan']=options
 q['langkahHitung']='\n'.join([f'Operasi pada soal: {FORMULAS[n-1]}.',*lines,f'Jadi, jawaban yang cocok dengan kunci PDF adalah {correct} ({options[correct]}).'])
 q['reviewStatus']='verified-source-visual'
 if q.get('pembahasan')!=item.get('pembahasan'):errors.append(f'{n}: pembahasan source differs between staging and bank')
 item['pertanyaan']=q['pertanyaan'];item['pilihan']=options;item['jawaban']=correct;item['reviewStatus']='verified-source-visual'
if errors:raise SystemExit('\n'.join(errors))
stage['reviewStatus']='verified-source-visual';stage['counts']['duplicateCandidates']=0;stage['counts']['itemsWithDuplicateCandidates']=0;stage['duplicateCandidates']={};stage['promotion']['importedQuestions']=50;stage['promotion']['heldQuestions']=0;stage['promotion']['heldItems']=[]
DATA.write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n',encoding='utf-8');STAGE.write_text(json.dumps(stage,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
print('Paket Pecahan #3: all 50 expressions match visual PDF keys; corrected keys:',fixed)
