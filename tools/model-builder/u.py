import sys; sys.path.insert(0,'/tmp/meshy'); from m import *
import threading
ACT={'prajurit':[0,672,240,138,8],'pemanah':[0,613,224,178,8],'dukun':[0,613,4,178,8],'resi':[0,613,4,178,8],'kebo':[1155,1174,1257,1250]}
PC={'kebo':6000,'ketapel':5000,'prau':5000,'elang':4000}
def go(n,img):
    u='data:image/png;base64,'+base64.b64encode(open(img,'rb').read()).decode()
    tid=req('image-to-3d',{'image_url':u,'model_type':'smart-topology','ai_model':'meshy-t2.5','target_polycount':PC.get(n,4000),'should_texture':True,'target_formats':['glb']})['result']
    open('/tmp/meshy/ids.txt','a').write(f'{n}_v4 {tid}\n')
    t=wait('image-to-3d',tid); print(n,t['status'],t.get('task_error'),flush=True)
    if t['status']!='SUCCEEDED': return
    urllib.request.urlretrieve(t['model_urls']['glb'],f'/tmp/s4/{n}_3d.glb')
    if n not in ACT: return
    body={'input_task_id':tid}
    if n=='kebo': body['animation_type']='quadruped'
    else: body['height_meters']=1.8
    try: r=req('rigging',body)['result']
    except Exception as e: print(n,'rig req fail',flush=True); return
    open('/tmp/meshy/ids.txt','a').write(f'{n}_v4rig {r}\n')
    t=wait('rigging',r); print(n,'rig',t['status'],t.get('task_error'),flush=True)
    if t['status']!='SUCCEEDED': return
    try: a=req('animations',{'rig_task_id':r,'action_ids':ACT[n]})['result']
    except Exception as e: print(n,'anim req fail',flush=True); return
    t=wait('animations',a); print(n,'anim',t['status'],t.get('task_error'),flush=True)
    if t['status']=='SUCCEEDED': urllib.request.urlretrieve(t['result']['animation_glb_url'],f'/tmp/s4/{n}_anim.glb')
jobs=[a.split('=') for a in sys.argv[1:]]
th=[threading.Thread(target=go,args=(n,p)) for n,p in jobs]
[x.start() for x in th]; [x.join() for x in th]
