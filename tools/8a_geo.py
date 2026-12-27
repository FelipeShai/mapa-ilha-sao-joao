import math
R = 6378137
BB = (-4281848.6, -1439182.0, -4281069.2, -1438597.4)   # bbox 3857 da imagem
W, H = 1024, 768
def ll2px(lat, lon):
    x = R*math.radians(lon); y = R*math.log(math.tan(math.pi/4+math.radians(lat)/2))
    return ((x-BB[0])/(BB[2]-BB[0])*W, (BB[3]-y)/(BB[3]-BB[1])*H)
def px2ll(px, py):
    x = BB[0] + px/W*(BB[2]-BB[0]); y = BB[3] - py/H*(BB[3]-BB[1])
    return (math.degrees(2*math.atan(math.exp(y/R)) - math.pi/2), math.degrees(x/R))
