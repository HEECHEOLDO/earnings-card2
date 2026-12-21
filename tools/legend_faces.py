# 전설적 투자자 캐릭터 얼굴 만들기 (직접 그린 그림 · 사진 아님) — python3 tools/legend_faces.py color → *.svg, 그 다음 브라우저로 PNG 200px 로 바꿔 img/legends/ 에 넣는다
# 전설적 투자자 캐리커처 (직접 그린 그림 · 사진 아님) — 200x200 SVG
SK='#F1C9A5'; SKD='#D9A27F'; LN='#5B3A2B'
def face(shape):
    if shape=='wide': return f'<ellipse cx="100" cy="104" rx="50" ry="56" fill="{SK}"/>'
    if shape=='long': return f'<ellipse cx="100" cy="106" rx="41" ry="60" fill="{SK}"/>'
    if shape=='square': return f'<rect x="56" y="48" width="88" height="112" rx="34" fill="{SK}"/>'
    return f'<ellipse cx="100" cy="104" rx="46" ry="56" fill="{SK}"/>'
def ears(w): return f'<ellipse cx="{100-w}" cy="108" rx="9" ry="14" fill="{SK}"/><ellipse cx="{100+w}" cy="108" rx="9" ry="14" fill="{SK}"/>'
def suit(tie):
    t=f'<path d="M95 166 L105 166 L109 200 L91 200 Z" fill="{tie}"/><path d="M93 160 L107 160 L105 170 L95 170Z" fill="{tie}"/>' if tie else ''
    return f'<path d="M18 200 Q24 160 70 152 L100 176 L130 152 Q176 160 182 200 Z" fill="#26303D"/><path d="M76 152 L100 178 L124 152 L114 148 L100 160 L86 148Z" fill="#fff"/>{t}<rect x="86" y="140" width="28" height="18" fill="{SK}"/>'
def eyes(y=104, dx=18, r=4.2): return f'<circle cx="{100-dx}" cy="{y}" r="{r}" fill="#222"/><circle cx="{100+dx}" cy="{y}" r="{r}" fill="#222"/>'
def brows(c, y=90, thick=4, tilt=0, dx=18, w=15):
    return (f'<path d="M{100-dx-w/2} {y+tilt} Q{100-dx} {y-4} {100-dx+w/2} {y}" stroke="{c}" stroke-width="{thick}" fill="none" stroke-linecap="round"/>'
            f'<path d="M{100+dx-w/2} {y} Q{100+dx} {y-4} {100+dx+w/2} {y+tilt}" stroke="{c}" stroke-width="{thick}" fill="none" stroke-linecap="round"/>')
def nose(big=False): return f'<path d="M100 104 Q{94 if big else 96} {126 if big else 120} {100} {128 if big else 122} Q{106} {128 if big else 122} {108 if big else 105} {124 if big else 119}" stroke="{SKD}" stroke-width="3" fill="none" stroke-linecap="round"/>'
def mouth(kind):
    if kind=='grin': return '<path d="M80 136 Q100 156 120 136 Q100 144 80 136Z" fill="#fff" stroke="#7A3B2E" stroke-width="3"/>'
    if kind=='smile': return '<path d="M84 138 Q100 150 116 138" stroke="#7A3B2E" stroke-width="3.5" fill="none" stroke-linecap="round"/>'
    if kind=='stern': return '<path d="M86 142 Q100 138 114 142" stroke="#7A3B2E" stroke-width="3.5" fill="none" stroke-linecap="round"/>'
    return '<path d="M86 140 L114 140" stroke="#7A3B2E" stroke-width="3.5" stroke-linecap="round"/>'
def glasses(kind, y=104, dx=18):
    if kind=='thick': return f'<rect x="{100-dx-17}" y="{y-12}" width="34" height="25" rx="7" fill="none" stroke="#1A1A1A" stroke-width="8"/><rect x="{100+dx-17}" y="{y-12}" width="34" height="25" rx="7" fill="none" stroke="#1A1A1A" stroke-width="8"/><path d="M{100-dx+15} {y-3} L{100+dx-15} {y-3}" stroke="#1A1A1A" stroke-width="5"/>'
    if kind=='owl': return f'<circle cx="{100-dx}" cy="{y}" r="19" fill="#ffffff22" stroke="#111" stroke-width="9"/><circle cx="{100+dx}" cy="{y}" r="19" fill="#ffffff22" stroke="#111" stroke-width="9"/><path d="M{100-dx+16} {y-2} L{100+dx-16} {y-2}" stroke="#111" stroke-width="5"/>'
    if kind=='thin': return f'<rect x="{100-dx-14}" y="{y-10}" width="28" height="19" rx="6" fill="none" stroke="#555" stroke-width="2.5"/><rect x="{100+dx-14}" y="{y-10}" width="28" height="19" rx="6" fill="none" stroke="#555" stroke-width="2.5"/><path d="M{100-dx+14} {y-3} L{100+dx-14} {y-3}" stroke="#555" stroke-width="2.5"/>'
    return ''
def lines(n):  # 주름
    s=''
    if n>=1: s+=f'<path d="M72 124 Q70 136 78 146" stroke="{SKD}" stroke-width="2.5" fill="none"/><path d="M128 124 Q130 136 122 146" stroke="{SKD}" stroke-width="2.5" fill="none"/>'
    if n>=2: s+=f'<path d="M84 70 Q100 66 116 70" stroke="{SKD}" stroke-width="2" fill="none"/><path d="M86 77 Q100 73 114 77" stroke="{SKD}" stroke-width="2" fill="none"/>'
    return s
def cheeks(): return '<circle cx="72" cy="124" r="9" fill="#E8907A55"/><circle cx="128" cy="124" r="9" fill="#E8907A55"/>'
P={}
# 워런 버핏: 넓은 얼굴, 옆 가르마로 부풀린 흰머리, 짙은 눈썹, 굵은 사각 안경, 활짝 웃음, 빨간 넥타이
P['WB']=(suit('#B0303A')+ears(50)+face('wide')+
 '<path d="M50 104 Q42 46 92 36 Q150 26 156 90 L150 104 Q146 66 124 60 Q100 74 70 64 Q56 76 56 104Z" fill="#F3F2EE"/><path d="M70 64 Q96 48 140 58" stroke="#D8D6CF" stroke-width="3" fill="none"/>'+
 brows('#3B2F2A',86,6,3)+eyes(104)+glasses('thick',104)+nose(True)+mouth('grin')+lines(1)+cheeks())
# 찰리 멍거: 긴 얼굴, 대머리 + 흰 옆머리, 부엉이처럼 두꺼운 둥근 안경, 굳은 입, 처진 볼
P['CM']=(suit('#2D4B7A')+ears(41)+face('long')+
 '<path d="M59 112 Q54 70 66 64 L68 112Z M141 112 Q146 70 134 64 L132 112Z" fill="#EDECE8"/><ellipse cx="88" cy="58" rx="12" ry="6" fill="#ffffff66"/>'+
 brows('#D9D7D0',86,5,0)+eyes(104,18,3.6)+glasses('owl',104)+nose(True)+mouth('stern')+lines(2)+'<path d="M70 132 Q68 152 84 160" stroke="#C98F6C" stroke-width="3.5" fill="none"/><path d="M130 132 Q132 152 116 160" stroke="#D9A27F" stroke-width="2.5" fill="none"/>')
# 짐 사이먼스: 둥근 얼굴, 짧은 흰 수염·콧수염, 벗겨진 머리 흰 옆머리, 안경 없음
P['JS']=(suit(None)+ears(46)+face('round')+
 '<path d="M56 100 Q52 56 76 50 L74 92Z M144 100 Q148 56 124 50 L126 92Z" fill="#EEEDE9"/><path d="M76 50 Q100 42 124 50 Q100 47 76 50Z" fill="#EEEDE9"/>'+
 '<path d="M58 112 Q56 182 100 184 Q144 182 142 112 Q132 134 120 136 Q100 128 80 136 Q68 134 58 112Z" fill="#EEEDE9"/><path d="M80 134 Q100 122 120 134 Q100 128 80 134Z" fill="#E2E0DA"/>'+
 brows('#CFCDC6',90,5,0)+eyes(104)+nose()+'<path d="M88 144 Q100 152 112 144" stroke="#7A3B2E" stroke-width="3" fill="none" stroke-linecap="round"/>'+lines(2))
# 피터 린치: 긴 얼굴, 높게 부풀린 숱 많은 흰머리, 큰 코, 웃음
P['PL']=(suit('#2D4B7A')+ears(41)+face('long')+
 '<path d="M58 104 Q38 8 100 2 Q164 6 144 104 Q140 70 128 62 Q100 54 72 62 Q60 72 58 104Z" fill="#F4F3EF"/><path d="M66 52 Q100 30 138 50 M72 40 Q100 26 128 38" stroke="#DCDAD3" stroke-width="3" fill="none"/>'+
 brows('#C9C6BE',90,5,0)+eyes(106)+nose(True)+mouth('smile')+lines(1))
# 조지 소로스: 긴 얼굴, 뒤로 넘긴 성긴 흰머리, 얇은 테 안경, 깊은 주름, 굳은 입
P['GS']=(suit('#5A5F66')+ears(41)+face('long')+
 '<path d="M60 96 Q56 52 100 46 Q144 52 140 96 Q134 64 100 60 Q66 64 60 96Z" fill="#E6E5E1"/><path d="M70 58 L80 50 M90 54 L98 46 M110 54 L118 48" stroke="#CFCDC6" stroke-width="3"/>'+
 brows('#BDBAB2',90,4,2)+eyes(106,18,3.6)+glasses('thin',106)+nose(True)+mouth('stern')+lines(2))
# 줄리언 로버트슨: 넓고 둥근 얼굴, 벗겨진 이마의 흰머리, 혈색 좋은 볼, 웃음
P['JR']=(suit('#3A6B4A')+ears(50)+face('wide')+
 '<path d="M52 100 Q48 52 80 46 L84 58 Q66 64 60 100Z M148 100 Q152 52 120 46 L116 58 Q134 64 140 100Z" fill="#F1F0EC"/><path d="M80 46 Q100 40 120 46 L116 54 Q100 50 84 54Z" fill="#F1F0EC"/>'+
 brows('#CFCDC6',90,5,0)+eyes(104)+nose()+mouth('grin')+cheeks()+lines(1))
# 스탠리 드러켄밀러: 각진 얼굴, 옆 가르마 모래빛 머리, 안경 없음
P['SD']=(suit('#2D4B7A')+ears(44)+face('square')+
 '<path d="M56 100 Q50 40 104 38 Q152 40 146 100 Q142 66 126 60 Q96 72 70 62 Q58 74 56 100Z" fill="#B9A585"/><path d="M76 50 Q100 42 140 56" stroke="#9E8B6C" stroke-width="3" fill="none"/>'+
 brows('#8E7B5E',90,5,0)+eyes(104)+nose()+mouth('flat')+lines(1))
# 조엘 그린블랫: 둥근 얼굴, 짧은 짙은 머리(정수리 숱 적음), 웃음
P['JG']=(suit(None)+ears(46)+face('round')+
 '<path d="M56 98 Q52 52 100 48 Q148 52 144 98 Q140 66 122 62 Q100 58 78 62 Q60 66 56 98Z" fill="#3E352F"/>'+
 brows('#3E352F',90,6,0)+eyes(104)+nose()+mouth('smile'))
# 월터 슐로스: 둥근 얼굴, 대머리 + 흰 옆머리, 큰 귀, 얇은 안경, 웃음
P['WS']=(suit('#8A6A3A')+'<ellipse cx="50" cy="108" rx="12" ry="18" fill="#F1C9A5"/><ellipse cx="150" cy="108" rx="12" ry="18" fill="#F1C9A5"/>'+face('round')+
 '<path d="M56 106 Q52 76 64 70 L66 106Z M144 106 Q148 76 136 70 L134 106Z" fill="#EEEDE9"/><ellipse cx="88" cy="56" rx="12" ry="6" fill="#ffffff66"/>'+
 brows('#CFCDC6',90,4,0)+eyes(106,18,3.6)+glasses('thin',106)+nose()+mouth('smile')+lines(2))
# 데이비드 스웬슨: 긴 얼굴, 옆 가르마 회색 머리, 얇은 테 안경, 살짝 웃음
P['DS']=(suit('#1F3F75')+ears(41)+face('long')+
 '<path d="M58 100 Q52 44 104 42 Q150 46 142 100 Q138 68 122 62 Q96 74 72 64 Q60 74 58 100Z" fill="#9EA3A9"/>'+
 brows('#7D8288',90,4,0)+eyes(106,18,3.6)+glasses('thin',106)+nose()+mouth('smile'))
# 빌 애크먼: 각진 턱, 뒤로 넘긴 숱 많은 은발, 안경 없음, 자신감 있는 웃음
P['BA']=(suit(None)+ears(44)+face('square')+
 '<path d="M56 100 Q42 20 100 14 Q160 20 144 100 Q140 64 122 58 Q100 54 78 58 Q60 64 56 100Z" fill="#C9CCCF"/><path d="M70 46 Q100 32 134 46 M64 60 Q100 44 138 60" stroke="#AEB2B6" stroke-width="3" fill="none"/>'+
 brows('#6E7378',90,5,0)+eyes(104)+nose()+mouth('grin'))
import os, sys
BG={}
if len(sys.argv)>1 and sys.argv[1]=='color':
    C={'fund':'#CFE3F5','hedge':'#F6E7B8','part':'#CFE8DA','etc':'#E9D9F2'}
    T={'PL':'fund','BR':'fund','JS':'hedge','JR':'hedge','SD':'hedge','GS':'hedge','JG':'hedge','BA':'hedge','WS':'part','TB':'part','CM':'part','RG':'part','SP':'part','WB':'etc','DS':'etc'}
    BG={k:C[v] for k,v in T.items()}
for k,v in P.items():
    open(k+'.svg','w').write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" width="400" height="400"><defs><clipPath id="c"><circle cx="100" cy="100" r="100"/></clipPath></defs><g clip-path="url(#c)"><rect width="200" height="200" fill="{BG.get(k,"#CFE8DA")}"/>{v}</g></svg>')
print(len(P))
# 생김새 자료를 확인하지 못한 4명 — 서로 구별되는 노신사 캐릭터 (실제 얼굴 닮음 아님)
Q={}
Q['BR']=(suit('#7A2E3A')+ears(46)+face('round')+'<path d="M56 98 Q52 60 70 54 L72 98Z M144 98 Q148 60 130 54 L128 98Z" fill="#D9D7D1"/><path d="M70 54 Q100 46 130 54 Q100 52 70 54Z" fill="#D9D7D1"/>'+brows('#A9A69E',90,5,0)+eyes(106,18,3.6)+glasses('thin',106)+nose()+mouth('smile')+lines(1))
Q['TB']=(suit('#2E5E4E')+ears(41)+face('long')+'<path d="M58 100 Q50 44 100 40 Q150 44 142 100 Q138 64 100 60 Q62 64 58 100Z" fill="#ECEBE7"/>'+brows('#BDBAB2',90,4,0)+eyes(106,18,3.6)+glasses('thick',106)+nose(True)+mouth('flat')+lines(2))
Q['RG']=(suit(None)+ears(46)+face('square')+'<path d="M56 98 Q50 40 104 38 Q150 42 144 98 Q140 66 124 60 Q98 70 72 62 Q60 72 56 98Z" fill="#8C8F93"/>'+brows('#5E6165',90,5,0)+eyes(104)+nose()+'<path d="M80 128 Q100 120 120 128 Q112 134 100 131 Q88 134 80 128Z" fill="#8C8F93"/>'+mouth('smile'))
Q['SP']=(suit('#5B4A8A')+ears(50)+face('wide')+'<path d="M52 96 Q48 50 100 44 Q152 50 148 96 Q144 62 100 58 Q56 62 52 96Z" fill="#4A403A"/><path d="M100 44 Q84 50 72 64" stroke="#3A322D" stroke-width="3" fill="none"/>'+brows('#4A403A',90,6,0)+eyes(104)+nose()+mouth('grin')+cheeks())
for k,v in Q.items():
    open(k+'.svg','w').write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" width="400" height="400"><defs><clipPath id="c"><circle cx="100" cy="100" r="100"/></clipPath></defs><g clip-path="url(#c)"><rect width="200" height="200" fill="{BG.get(k,"#CFE8DA")}"/>{v}</g></svg>')
