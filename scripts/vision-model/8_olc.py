import json,numpy as np,sys
sp=json.load(open('.plit.json'));N=json.load(open('work/names.json'))
C=len(N)+1
def load(s):
    l=[x[2] for x in sp if x[1]==s];y=np.zeros((len(l),C),bool)
    for i,a in enumerate(l): y[i,a if a else -1]=1
    return y,np.load(f'work/{s}_logits.npy').astype('f8'),np.load(f'work/{s}_emb.npy')
def sm(z,T): z=z/T;e=np.exp(z-z.max(1,keepdims=True));return e/e.sum(1,keepdims=True)
yv,zv,ev=load('val');yt,zt,et=load('test');ytr=[x[2] for x in sp if x[1]=='train'];etr=np.load('work/train_emb.npy')
def nll(T): p=sm(zv,T);return -np.log((p*yv).sum(1)+1e-9).mean()
T=min(np.arange(.4,2,.05),key=nll);print('T',T)
for nm,y,z in(('val',yv,zv),('test',yt,zt)):
    p=sm(z,T);f=~y[:,-1];q=p[:,:-1];o=np.argsort(-q,1);h=np.take_along_axis(y[:,:-1],o,1)
    print(nm,'n',f.sum(),'top1',h[f,0].mean().round(3),'top3',h[f,:3].any(1).mean().round(3),'top5',h[f,:5].any(1).mean().round(3))
    for t in(.3,.4,.5,.6): print('  notfood>',t,'yemekdışı yakalanan',(p[~f,-1]>=t).mean().round(3),'yanlış ret',(p[f,-1]>=t).mean().round(3))
    c=q.max(1)
    for t in(.3,.4,.45,.5,.6,.7): m=f&(c>=t);print('  conf>=',t,'oran',(m.sum()/f.sum()).round(2),'isabet',h[m,0].mean().round(3))
# öğrenme eşiği: eğitim özetlerinden rastgele 2000 kayıt, val sorgu
r=np.random.default_rng(0).choice(len(ytr),2000,False);n=lambda a:a/np.linalg.norm(a,axis=1,keepdims=True)
for nm,E,y in(('val',ev,yv),('test',et,yt)):
    S=n(E)@n(etr[r]).T;b=S.argmax(1);s=S.max(1);ok=np.array([bool(ytr[r[j]]) and y[i,ytr[r[j]]].any() for i,j in enumerate(b)])
    print(nm,[(t,(s>=t).mean().round(3),ok[s>=t].mean().round(2) if (s>=t).any() else None) for t in(.6,.7,.75,.8,.85,.9)])
p=sm(zt,T);o=np.argsort(-p[:,:-1],1);print('sınıf bazlı test (n, top1, top3):')
print(sorted([(round(float(yt[yt[:,c]][:,:1].size and (o[yt[:,c],:3]==c).any(1).mean()),2),round(float((o[yt[:,c],0]==c).mean()),2),int(yt[:,c].sum()),N[c]) for c in range(C-1) if yt[:,c].any()]))
