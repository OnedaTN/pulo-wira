import json,struct,sys
def ren(src,dst,m):
    d=open(src,'rb').read(); l=struct.unpack('<I',d[12:16])[0]; j=json.loads(d[20:20+l]); rest=d[20+l:]
    for a in j.get('animations',[]): a['name']=m.get(a['name'],a['name'])
    js=json.dumps(j,separators=(',',':')).encode(); js+=b' '*((4-len(js)%4)%4)
    out=struct.pack('<III',0x46546C67,2,12+8+len(js)+len(rest))+struct.pack('<II',len(js),0x4E4F534A)+js+rest
    open(dst,'wb').write(out); print(dst,[a['name'] for a in j['animations']])
G={'Casual_Walk_inplace':'Walk','Kung_Fu_Punch':'Attack','Block1':'Block','Hit_Reaction':'Hit','Dead':'Death'}
B={'Slow_Orc_Walk_inplace':'Walk','Block1':'Block','Hit_Reaction':'Hit','Dead':'Death'}
ren('/tmp/out2/gatotkaca.glb','/tmp/out3/gatotkaca.glb',G); ren('/tmp/out2/bima.glb','/tmp/out3/bima.glb',B)
