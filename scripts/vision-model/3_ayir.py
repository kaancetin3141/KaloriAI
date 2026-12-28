import sys,json,os,csv,hashlib,collections
sys.path.insert(0,'scripts/vision-model')
from classes import CL
sel=json.load(open('.el.json'));au={r['ImageID']:r['AuthorProfileURL'] or r['Author'] for r in csv.DictReader(open('work/meta.csv'))}
o=[]
for k,(s,l) in sel.items():
    if os.path.exists(f'work/img/{k}.jpg'):
        h=int(hashlib.md5(au.get(k,k).encode()).hexdigest(),16)%100
        o.append([k,'test' if h<20 else 'val' if h<28 else 'train',l])
json.dump(o,open('.plit.json','w'));json.dump([c[0] for c in CL],open('work/names.json','w'))
print(collections.Counter(x[1] for x in o));t=collections.Counter(c for x in o if x[1]=='test' for c in x[2]);print(sorted(t.values())[:20])
