import csv,json,random,collections,sys
sys.path.insert(0,'scripts/vision-model')
from classes import CL
d='work/oi/';random.seed(7)
name={}
for r in csv.reader(open(d+'oidv7-class-descriptions.csv')): name.setdefault(r[1],[]).append(r[0])
m2c={}
for i,(n,_,o) in enumerate(CL):
    for x in o:
        assert x in name,x
        for k in name[x]: assert k not in m2c,(x); m2c[k]=i
inv={k:n for n,ks in name.items() for k in ks}
foodish=set(k for k in inv if inv[k] in('Food','Dish','Cuisine','Ingredient','Drink','Fruit','Vegetable','Produce','Meal','Dessert','Recipe','Snack','Baked goods','Tableware','Fast food','Coffee','Meat','Plant','Natural foods'))
lab=collections.defaultdict(set);split={};foodimgs=set();allneg={}
for s in('val','test','train'):
    for l in open(d+s+'.pos.csv'):
        a,_,k,c=l.rstrip().split(',')
        if k in m2c: lab[a].add(m2c[k]);split[a]=s
        if k in foodish: foodimgs.add(a)
        if s!='train' or a[:2]=='0a': allneg[a]=s
by=collections.defaultdict(list)
for a,ls in lab.items():
    for c in ls: by[c].append(a)
CAP=330;keep=set()
for c in sorted(by,key=lambda c:len(by[c])):
    l=by[c];random.shuffle(l)
    l.sort(key=lambda a:(split[a]=='train'))  # önce val/test
    ev=[a for a in l if split[a]!='train'][:60];tr=[a for a in l if split[a]=='train'][:CAP]
    keep.update(ev+tr)
neg=[a for a in allneg if a not in foodimgs and a not in lab];random.shuffle(neg)
ne=[a for a in neg if allneg[a]!='train'][:600];nt=[a for a in neg if allneg[a]=='train'][:2500]
out={a:[split[a],sorted(lab[a])] for a in keep}
for a in ne+nt: out[a]=[allneg[a],[]]
json.dump(out,open('.el.json','w'))
print(len(out),'neg',len(ne),len(nt));print([(CL[c][0],len(by[c])) for c in sorted(by,key=lambda c:len(by[c]))][:40],len(CL))
