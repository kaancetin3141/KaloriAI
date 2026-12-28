import os,json;os.environ['TF_CPP_MIN_LOG_LEVEL']='3'
import tensorflow as tf,numpy as np,tf2onnx,onnx
from tensorflow.keras import layers as L
M=tf.keras.models.load_model('work/head.keras')
b=tf.keras.applications.EfficientNetV2B0(include_top=False,weights='imagenet',input_shape=(224,224,3))
nl=[l for l in b.layers if isinstance(l,L.Normalization)][0];rl=[l for l in b.layers if isinstance(l,L.Rescaling)][0]
NM=np.array(nl.mean,'f').reshape(1,1,1,3);NS=np.sqrt(np.array(nl.variance,'f')).reshape(1,1,1,3);print(rl.scale,rl.offset,NM,NS)
body=tf.keras.Model(nl.output,b.get_layer('block5e_add').output)
gap=[l for l in M.layers if isinstance(l,L.GlobalAveragePooling2D)][0];G=tf.keras.Model(M.input,gap.output)
f=G.predict(np.load('work/train_0.npy',mmap_mode='r'),batch_size=128,verbose=0)
mu=f.mean(0);u,s,vt=np.linalg.svd(f-mu,full_matrices=False);W=(vt[:64].T).astype('f');mu=mu.astype('f')
np.savez('work/pca.npz',W=W,mu=mu)
for sp in('train','val','test'):
    g=f if sp=='train' else G.predict(np.load(f'work/{sp}_0.npy',mmap_mode='r'),batch_size=128,verbose=0);np.save(f'work/{sp}_emb.npy',(g-mu)@W)
head=M.get_layer('head');K,B=[w.numpy() for w in head.weights]
@tf.function(input_signature=[tf.TensorSpec([1,224,224,3],tf.float32,name='image')])
def fn(x):
    g=G(body((x*np.float32(rl.scale)+np.float32(rl.offset)-NM)/NS,training=False),training=False)
    return {'logits':tf.matmul(g,K)+B,'embedding':tf.matmul(g-mu,W)}
m,_=tf2onnx.convert.from_function(fn,input_signature=fn.input_signature,opset=17)
print([o.name for o in m.graph.output],[i.name for i in m.graph.input]);onnx.save(m,'work/food_fp32.onnx');print(os.path.getsize('work/food_fp32.onnx'))
