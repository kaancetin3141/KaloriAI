import onnx,numpy as np,os
from onnx import numpy_helper as nh,helper as h
def go(bits,out):
    m=onnx.load('work/food_fp32.onnx');g=m.graph;use={}
    for n in g.node:
        for k,i in enumerate(n.input): use.setdefault(i,[]).append((n.op_type,k))
    new=[];nodes=[]
    for t in g.initializer:
        a=nh.to_array(t)
        if a.dtype!=np.float32 or a.size<256: new.append(t);continue
        nm=t.name;u=use.get(nm,[]);ax=0 if all(x[0]=='Conv' for x in u) else a.ndim-1
        if bits==16: new.append(nh.from_array(a.astype('float16'),nm+'_q'));nodes.append(h.make_node('Cast',[nm+'_q'],[nm],to=1));continue
        s=np.abs(a).max(axis=tuple(i for i in range(a.ndim) if i!=ax));s=np.maximum(s/127,1e-9).astype('f');sh=[1]*a.ndim;sh[ax]=-1
        q=np.clip(np.round(a/s.reshape(sh)),-127,127).astype('int8')
        new+=[nh.from_array(q,nm+'_q'),nh.from_array(s,nm+'_s'),nh.from_array(np.zeros(len(s),'int8'),nm+'_z')]
        nodes.append(h.make_node('DequantizeLinear',[nm+'_q',nm+'_s',nm+'_z'],[nm],axis=ax))
    old=list(g.node);del g.node[:];g.node.extend(nodes+old);del g.initializer[:];g.initializer.extend(new)
    onnx.checker.check_model(m);onnx.save(m,out);print(out,os.path.getsize(out)/1e6)
go(8,'work/food-v1.onnx')
