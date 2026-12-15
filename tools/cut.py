import sys, base64, io, json
from collections import deque
from PIL import Image, ImageFilter
import numpy as np
src = Image.open('/tmp/pdfimg/pg-001.png').convert('RGB')
A = np.asarray(src).astype(np.int16)
boxes = {
 'gatotkaca':(60,50,250,352),'anoman':(270,110,475,355),'arjuna':(500,45,700,355),'bima':(690,50,893,355),
 'srikandi':(925,75,1110,357),'garuda':(1085,40,1385,348),
 'prajurit':(60,465,285,702),'pemanah':(340,420,530,702),'kebo':(560,425,820,708),'ketapel':(835,490,1080,702),'prau':(1090,425,1365,698)}
out = {}
for name,(x0,y0,x1,y1) in boxes.items():
    sub = A[y0:y1, x0:x1]
    h,w,_ = sub.shape
    white = (sub.min(axis=2) > 228) & ((sub.max(axis=2)-sub.min(axis=2)) < 22)
    bg = np.zeros((h,w),bool)
    q = deque()
    for x in range(w):
        for y in (0,h-1):
            if white[y,x] and not bg[y,x]: bg[y,x]=True; q.append((y,x))
    for y in range(h):
        for x in (0,w-1):
            if white[y,x] and not bg[y,x]: bg[y,x]=True; q.append((y,x))
    while q:
        y,x = q.popleft()
        for dy,dx in ((1,0),(-1,0),(0,1),(0,-1)):
            ny,nx=y+dy,x+dx
            if 0<=ny<h and 0<=nx<w and white[ny,nx] and not bg[ny,nx]:
                bg[ny,nx]=True; q.append((ny,nx))
    # enclosed pure-white holes (inside bows, frames, sails)
    pure = (sub.min(axis=2) > 240) & ~bg
    seen = np.zeros((h,w),bool)
    for sy in range(h):
        for sx in range(w):
            if pure[sy,sx] and not seen[sy,sx]:
                comp=[(sy,sx)]; seen[sy,sx]=True; i=0
                while i<len(comp):
                    y,x=comp[i]; i+=1
                    for dy,dx in ((1,0),(-1,0),(0,1),(0,-1)):
                        ny,nx=y+dy,x+dx
                        if 0<=ny<h and 0<=nx<w and pure[ny,nx] and not seen[ny,nx]:
                            seen[ny,nx]=True; comp.append((ny,nx))
                if len(comp) > (400 if name in ('anoman','garuda') else 60):
                    for y,x in comp: bg[y,x]=True
    fg = ~bg
    lab = np.zeros((h,w),np.int32); best=0; bestn=0; nid=0
    for sy in range(h):
        for sx in range(w):
            if fg[sy,sx] and not lab[sy,sx]:
                nid+=1; st=[(sy,sx)]; lab[sy,sx]=nid; n=0
                while st:
                    y,x=st.pop(); n+=1
                    for dy,dx in ((1,0),(-1,0),(0,1),(0,-1),(1,1),(-1,-1),(1,-1),(-1,1)):
                        ny,nx=y+dy,x+dx
                        if 0<=ny<h and 0<=nx<w and fg[ny,nx] and not lab[ny,nx]: lab[ny,nx]=nid; st.append((ny,nx))
                if n>bestn: bestn=n; best=nid
    keep = lab==best
    # keep sizeable secondary parts (e.g. detached bow/spear pieces) only if large
    for k in range(1,nid+1):
        if k!=best and (lab==k).sum() > 0.04*bestn: keep |= lab==k
    bg = ~keep
    alpha = Image.fromarray(((~bg)*255).astype(np.uint8))
    alpha = alpha.filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(0.8))
    im = Image.fromarray(sub.astype(np.uint8)).convert('RGBA'); im.putalpha(alpha)
    bb = im.getbbox(); im = im.crop(bb)
    s = 256/max(im.size); im = im.resize((max(1,round(im.width*s)), max(1,round(im.height*s))), Image.LANCZOS)
    im.save(f'/tmp/pwtools/spr/{name}.png')
    b = io.BytesIO(); im.save(b,'WEBP',quality=82,method=6)
    out[name] = {'w':im.width,'h':im.height,'src':'data:image/webp;base64,'+base64.b64encode(b.getvalue()).decode()}
open('/tmp/pwbuild/src/sprites.js','w').write('export default '+json.dumps(out)+';\n')
print({k:(v['w'],v['h'],len(v['src'])//1024) for k,v in out.items()})
