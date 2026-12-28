import os,json,sys,time;os.environ['TF_CPP_MIN_LOG_LEVEL']='3'
import tensorflow as tf,numpy as np
from tensorflow.keras import layers as L
tf.keras.utils.set_random_seed(3)
sp=json.load(open('.plit.json'));names=json.load(open('work/names.json'));C=len(names)+1
S={s:[x for x in sp if x[1]==s] for s in('train','val','test')}
def Y(l):
    y=np.zeros((len(l),C),'f')
    for i,x in enumerate(l):
        if x[2]: y[i,x[2]]=1/len(x[2])
        else: y[i,-1]=1
    return y
y={s:Y(S[s]) for s in S}
X=[np.load(f'work/train_{v}.npy') for v in range(4)]
b=tf.keras.applications.EfficientNetV2B0(include_top=False,weights='imagenet',input_shape=(224,224,3))

tail=tf.keras.Model(b.get_layer('block5e_add').output,b.get_layer('top_activation').output)
for l in tail.layers:
    if isinstance(l,L.BatchNormalization): l.trainable=False
inp=L.Input((14,14,112));z=tail(inp);g=L.GlobalAveragePooling2D()(z);g=L.Dropout(.35)(g);out=L.Dense(C,name='head',kernel_regularizer=tf.keras.regularizers.l2(1e-5))(g)
M=tf.keras.Model(inp,out)
cnt=(y['train']>0).sum(0);w=np.sqrt(np.median(cnt)/np.maximum(cnt,1)).clip(.4,3);sw=(y['train']*w).sum(1)
rng=np.random.default_rng(1);n=len(sw)
def ev(s):
    p=M.predict(np.load(f'work/{s}_0.npy',mmap_mode='r'),batch_size=128,verbose=0);f=y[s][:,-1]==0;t=(y[s]>0)
    o=np.argsort(-p,1);h=np.take_along_axis(t,o,1);return p,h[f,0].mean(),h[f,:3].any(1).mean(),h[f,:5].any(1).mean(),h[~f,0].mean()
import math
EP=int(sys.argv[1]);bs=64;steps=EP*(n//bs)
head=M.get_layer('head')
opt=tf.keras.optimizers.AdamW(1e-3,weight_decay=1e-4)
lf=tf.keras.losses.CategoricalCrossentropy(from_logits=True,label_smoothing=.1,reduction='none')
@tf.function
def step(x,t,sw):
    with tf.GradientTape() as g: p=M(x,training=True);l=tf.reduce_mean(lf(t,p)*sw)+tf.add_n(M.losses)
    v=M.trainable_variables;gr=g.gradient(l,v)
    gr=[a if u.path.startswith('head') else a for a,u in zip(gr,v)]
    opt.apply_gradients(zip(gr,v));return l
opt.build(M.trainable_variables);k=0;t0=time.time()
for e in range(EP):
    P=rng.permutation(n);tot=0
    for i in range(0,n-bs+1,bs):
        ix=np.sort(P[i:i+bs]);vs=rng.integers(0,4,bs)
        x=np.stack([X[v][j] for v,j in zip(vs,ix)]).astype('f');t=y['train'][ix]
        lr=4e-4*min(1,(k+1)/150)*.5*(1+math.cos(math.pi*k/steps)) ;opt.learning_rate.assign(lr)
        lam=rng.beta(.2,.2);q=rng.permutation(bs)
        x=np.float32(lam)*x+np.float32(1-lam)*x[q];t=(lam*t+(1-lam)*t[q]).astype("f");s=lam*sw[ix]+(1-lam)*sw[ix][q]
        tot+=float(step(x,t,s.astype("f")));k+=1
        if k in(5,50,100): print(k,time.time()-t0,flush=True)
    r=ev('val');print(e,round(tot/(n//bs),3),[round(float(a),3) for a in r[1:]],round(time.time()-t0),flush=True)
p,*r=ev('test');print('TEST',[round(float(a),3) for a in r]);np.save('work/test_logits.npy',p);np.save('work/val_logits.npy',ev('val')[0])
M.save('work/head.keras')
