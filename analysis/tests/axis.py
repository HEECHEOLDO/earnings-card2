"""Measure the subset font against the actual SVG labels, independently of browser layout."""
import sys
import json
from fontTools.ttLib import TTFont
f=TTFont('web/dongul-sans.woff2')
history = "--history" in sys.argv
d=json.load(sys.stdin)
cm=f.getBestCmap()
w={chr(i):f['hmtx'][v][0]/f['head'].unitsPerEm for i,v in cm.items()}
fails=[];total=0
for pair,k,width,labels,*dims in d:
 a=[]
 size,height=dims or [13 if width<350 else 14,222 if history else 220]
 for x,y,anchor,t in labels:
  length=sum(w[c] for c in t)*size
  x0=x-length*{'middle': 0.5, 'end': 1, 'start': 0}[anchor]
  x1=x0+length
  if x0<0 or x1>width or y-size <0 or y+3>height or any(abs(y-b)<size and x1>l and x0<r for l,r,b in a):
   fails.append([pair,k,width,x0,x1,y,t])
  a.append((x0,x1,y));total+=1
print(len(d),total,len(fails),fails[:3])

assert len(d)>0 and total>0 and not fails
