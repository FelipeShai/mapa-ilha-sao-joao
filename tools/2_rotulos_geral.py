import cv2, numpy as np, json, re
img = cv2.imread('g300-1.png')  # cor
b,g,r = cv2.split(img.astype(int))
red = ((r > 150) & (g < 90) & (b < 90)).astype(np.uint8)*255
n, lab, stats, cents = cv2.connectedComponentsWithStats(red)
marks = [tuple(cents[i]) for i in range(1,n) if stats[i,4] > 15]
print(len(marks), "marcadores vermelhos")
S = 300/72
words = re.findall(r'xMin="([\d.]+)" yMin="([\d.]+)" xMax="([\d.]+)" yMax="([\d.]+)">([^<]+)<', open('bbox.html').read())
# junta palavras na mesma linha próximas
items=[]
for x0,y0,x1,y1,t in words:
    x0,y0,x1,y1=[float(v)*S for v in (x0,y0,x1,y1)]
    if items and abs(items[-1]['y0']-y0)<5 and x0-items[-1]['x1']<20:
        items[-1]['t']+=' '+t; items[-1]['x1']=x1
    else: items.append(dict(t=t,x0=x0,y0=y0,x1=x1,y1=y1))
# "BOTECO" + "DA NEIDE", "IGREJA" + "CATÓLICA" (2 linhas)
d = json.load(open('extraido.json'))
predios = [np.array(p) for p in d['predios']]
def nearest_building(pt):
    ds=[abs(cv2.pointPolygonTest(p.astype(np.float32), pt, True)) for p in predios]
    return int(np.argmin(ds)), min(ds)
rot=[]
for it in items:
    c=((it['x0']+it['x1'])/2,(it['y0']+it['y1'])/2)
    if re.match(r'(BLOCO|SOBRADO) \d+',it['t']):
        # marcador vermelho mais próximo do texto
        m=min(marks,key=lambda m:(m[0]-c[0])**2+(m[1]-c[1])**2)
        i,dist=nearest_building(m)
        rot.append(dict(t=it['t'],predio=i,dist=round(dist,1)))
    else:
        rot.append(dict(t=it['t'],pos=c))
for x in rot: print(x)
d['rotulos']=rot
json.dump(d,open('extraido.json','w'))
