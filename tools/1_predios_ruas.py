import cv2, numpy as np, json
img = cv2.imread('g300-1.png', 0)
H, W = img.shape
# --- prédios ---
_, bw = cv2.threshold(img, 60, 255, cv2.THRESH_BINARY_INV)
dil = cv2.dilate(bw, np.ones((3,3),np.uint8))
solid = cv2.morphologyEx(dil, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(15,15)), iterations=2)
solid = cv2.morphologyEx(solid, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(11,11)))
cnts, _ = cv2.findContours(solid, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
predios = []
for c in cnts:
    x,y,w,h = cv2.boundingRect(c)
    if w > W*0.5 or h > H*0.5: continue
    r = cv2.minAreaRect(c); rw, rh = r[1]
    if min(rw, rh) < 32 or cv2.contourArea(c) < 3000: continue
    predios.append(cv2.boxPoints(r))
# --- ruas: linhas claras (meio-fio) ---
lines = cv2.inRange(img, 150, 235)
lines = cv2.bitwise_or(lines, cv2.inRange(img, 61, 149))
lines[solid > 0] = 0
# fecha o espaço entre os dois meios-fios de cada rua
ruas = cv2.morphologyEx(lines, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(41,41)))
ruas = cv2.morphologyEx(ruas, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(9,9)))
# tira a moldura da folha
m = 80; frame = np.zeros_like(ruas); frame[m:H-m, m:W-m] = 255; ruas = cv2.bitwise_and(ruas, frame)
rc, _ = cv2.findContours(ruas, cv2.RETR_CCOMP, cv2.CHAIN_APPROX_SIMPLE)
ruas_polys = [cv2.approxPolyDP(c, 3, True).reshape(-1,2).tolist() for c in rc if cv2.contourArea(c) > 4000]
json.dump({"W":W,"H":H,"predios":[p.tolist() for p in predios],"ruas":ruas_polys}, open('extraido.json','w'))
print(len(predios), "prédios,", len(ruas_polys), "polígonos de rua")
cv2.imwrite('ruas.png', cv2.resize(ruas, (W//3,H//3)))
