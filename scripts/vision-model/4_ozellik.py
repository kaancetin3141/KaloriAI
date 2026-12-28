# B0 gövdesini dondur; block6a girişindeki aktivasyonları ve son özellikleri kaydet
import os,json,sys,time;os.environ['TF_CPP_MIN_LOG_LEVEL']='3'
import tensorflow as tf,numpy as np
sp=json.load(open('.plit.json'))
b=tf.keras.applications.EfficientNetV2B0(include_top=False,weights='imagenet',input_shape=(224,224,3))
print([ (l.name,l.output.shape) for l in b.layers if l.name in('block5e_add','block5a_project_bn','block6a_expand_conv','top_activation')])
m=tf.keras.Model(b.input,b.get_layer('block5e_add').output)
def ld(p,mode):
    im=tf.image.decode_jpeg(tf.io.read_file(p),3);s=tf.shape(im);h,w=s[0],s[1];q=tf.minimum(h,w)
    if mode==0: # kare orta kırpma %100 kısa kenar
        im=tf.image.crop_to_bounding_box(im,(h-q)//2,(w-q)//2,q,q)
    else:
        f=tf.random.uniform([],.55,1.0);c=tf.cast(tf.cast(q,tf.float32)*f,tf.int32)
        im=tf.image.random_crop(im,[c,c,3]);im=tf.image.random_flip_left_right(im)
        im=tf.image.random_brightness(im,.15);im=tf.image.random_contrast(im,.8,1.25);im=tf.image.random_saturation(im,.7,1.3)
    return tf.cast(tf.clip_by_value(tf.image.resize(tf.cast(im,tf.float32),(224,224),antialias=True),0,255),tf.float32)
def run(ids,mode,out):
    ds=tf.data.Dataset.from_tensor_slices([f'work/img/{i}.jpg' for i in ids]).map(lambda p:ld(p,mode),num_parallel_calls=4).batch(64).prefetch(2)
    a=np.lib.format.open_memmap(out,'w+','float16',(len(ids),14,14,112));k=0;t=time.time()
    for x in ds: y=m(x,training=False).numpy();a[k:k+len(y)]=y;k+=len(y)
    print(out,k,time.time()-t,flush=True)
for s in('train','val','test'):
    ids=[x[0] for x in sp if x[1]==s]
    run(ids,0,f'work/{s}_0.npy')
    if s=='train':
        for v in(1,2,3): run(ids,v,f'work/{s}_{v}.npy')
