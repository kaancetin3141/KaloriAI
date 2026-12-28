import json,io,sys,os,requests
from PIL import Image,ImageOps
from concurrent.futures import ProcessPoolExecutor,ThreadPoolExecutor
sel=json.load(open('.el.json'));O='work/img/';os.makedirs(O,exist_ok=True)
def one(S,a):
    p=O+a+'.jpg'
    if os.path.exists(p): return 1
    s={'val':'validation'}.get(sel[a][0],sel[a][0])
    for _ in range(3):
        try:
            r=S.get(f'https://open-images-dataset.s3.amazonaws.com/{s}/{a}.jpg',timeout=30)
            if r.status_code!=200: return 0
            im=Image.open(io.BytesIO(r.content));im.draft('RGB',(384,384));im=im.convert('RGB');im.thumbnail((320,320),Image.BICUBIC)
            im.save(p+'.t','JPEG',quality=90);os.rename(p+'.t',p);return 1
        except Exception: pass
    return 0
def ch(l):
    S=requests.Session();S.mount('https://',requests.adapters.HTTPAdapter(pool_maxsize=16))
    with ThreadPoolExecutor(16) as t: return sum(t.map(lambda a:one(S,a),l))
if __name__=='__main__':
    ids=list(sel);n=0
    with ProcessPoolExecutor(4) as p:
        for i,c in enumerate(p.map(ch,[ids[i:i+200] for i in range(0,len(ids),200)])):
            n+=c
            if i%20==0: print(i*200,n,flush=True)
    print('done',n)
