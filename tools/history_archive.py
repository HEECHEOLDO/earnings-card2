"""공시의 실제 식별자를 보존하고 기존 색인 작업에서 바뀐 기간만 합친다."""
from datetime import date
from hashlib import sha256
from pathlib import Path
import json
import re
from history_capture import METRICS

BASE = Path("data/metadata/history")


def require(ok):
    if not ok:
        raise ValueError("원천 이력 확인")


def check(market, issuer, rows):
    require(market in ("US","KR") and isinstance(issuer,str))
    us = market == "US"
    require(re.fullmatch(r"[0-9]{10}" if us else r"[0-9]{8}", issuer) and int(issuer))
    require(isinstance(rows,list) and 0 < len(rows) <= 500)
    for r in rows:
        require(isinstance(r,dict) and re.fullmatch(r"(19[89][0-9]|20[0-9]{2})[123Y]", r["t"]))
        require(int(r["t"][:4]) <= date.today().year + 1)
        values=r["values"]
        require(isinstance(values,dict) and values and set(values)<=METRICS and
                all(type(n) is int and abs(n)<=9007199254740991 for n in values.values()))
        require(values.get("rev",0)>=0 and values.get("assets",0)>=0)
        if all(k in values for k in ("assets","liab","equity")):
            require(values["assets"]==values["liab"]+values["equity"])
        keys={"ref","basis","values","t"}
        if us:
            require(r["basis"]=="US-GAAP" and re.fullmatch(r"[0-9]{10}-[0-9]{2}-[0-9]{6}",r["ref"]))
            require(keys|{"filed","end"}<=set(r)<=keys|{"filed","end","start","quarter_start"})
            for k in set(r)-keys:
                require(date.fromisoformat(r[k]).isoformat()==r[k])
            require(r["end"]<=r["filed"]<=date.today().isoformat())
            require(0 <= (date.fromisoformat(r["filed"])-date.fromisoformat(r["end"])).days <=180)
            require(all(r.get(k,r["end"])<=r["end"] for k in ("start","quarter_start")))
        else:
            require(set(r)==keys|{"compared"} and type(r["compared"]) is int and r["compared"] in (0,1,2))
            require(r["basis"] in ("CFS","OFS") and re.fullmatch(r"[0-9]{14}",r["ref"]))
            require(date.fromisoformat(r["ref"][:8])<=date.today())
            require(int(r["t"][:4])+r["compared"]<=int(r["ref"][:4]))
    return BASE / market / (issuer + ".json")


def merge(inbox, when, payload):
    market, issuer, rows = payload
    path=check(market,issuer,rows)
    for record in rows:
        key=":".join([record["t"],record["basis"],record["ref"]])
        inbox.store(path,key,record,when,"SEC Companyfacts USD" if market=="US" else "OpenDART KRW")


def publish_index(paths, read, write):
    """기존 일괄 게시 경로에서만 실행. 원천 파일과 지문을 한 커밋으로 보낸다."""
    if not BASE.exists():return
    index=BASE / "index.json"
    info=read(index,{"schema":1,"files":{}})
    for p in paths:
        if BASE not in p.parents: continue
        name=p.relative_to(BASE).as_posix()
        info["files"][name]=sha256(p.read_bytes()).hexdigest()
    if info["files"]:write(index, info)


def snapshots(inbox, when, root=Path("data")):
    """현재 한 시점만 남기는 사업·주식 자료의 변경분을 누적한다. 주주명은 저장하지 않는다."""
    import math
    def numeric(n):
        return type(n) in (int,float) and math.isfinite(n) and abs(n)<=9007199254740991
    def pairs(parts,rev):
        if not parts or not isinstance(parts,list) or not 1<len(parts)<=32:return None
        out={}
        for name,v in parts:
            if (not isinstance(name,str) or len(name)>64 or name in out or
                not re.fullmatch(r"[가-힣A-Za-z0-9·&+,.%/() _-]+",name) or not numeric(v) or v<0):
                return None
            out[name]=v
        return parts if abs(sum(out.values())-rev)<=max(.11,rev*.00001) else None
    for kind in ("holders","flow"):
        for p in (root/kind).glob("*.json"):
            if not re.fullmatch(r"[0-9][A-Z0-9]{5}|[A-Z][A-Z0-9.-]{0,12}",p.stem):continue
            try:
                x=json.loads(p.read_bytes())
                market=x.get("market") if kind=="flow" else "KR"
                if market not in ("KR","US"):continue
                code=p.stem
                key=market+"-"+code
                if kind=="holders":
                    ref=x["rcept_no"]
                    end=x["asof"]
                    require(re.fullmatch(r"[0-9]{14}",ref) and date.fromisoformat(end)<=date.fromisoformat(ref[:8])<=date.today())
                    require(type(x["issued"]) is int and 0<x["issued"]<=9007199254740991)
                    row=dict(issued=x["issued"],end=end,ref=ref)
                    if type(x.get("treasury")) is int and 0<=x["treasury"]<=x["issued"]:
                        row["treasury"]=x["treasury"]
                else:
                    ref=x["src"]
                    require(re.fullmatch(r"[0-9]{14}" if market=="KR" else r"[0-9]{10}-[0-9]{2}-[0-9]{6}",ref))
                    require(x["code"]==code and x["unit"]==("억원" if market=="KR" else "백만달러"))
                    end=x["end"]
                    last=date.fromisoformat(end)
                    days=(last-date.fromisoformat(x["start"])).days+1
                    require(last<=date.today() and (75<=days<=105 or 350<=days<=380))
                    rev=x["rev"]
                    require(numeric(rev) and rev>0)
                    row=dict(start=x["start"],end=end,ref=ref,rev=rev)
                    if not x.get("seg_note"):
                        parts=pairs(x.get("segs"),rev)
                        if parts:row["parts"]=parts
                    if not x.get("ccy_note"):
                        regions=pairs(x.get("regions"),rev)
                        if regions:row["regions"]=regions
                    if all(numeric(x.get(k)) for k in ("op","cogs","sga")) and min(x["cogs"],x["sga"])>=0 and abs(rev-x["op"]-x["cogs"]-x["sga"])<=.31:
                        row.update(cogs=x["cogs"],sga=x["sga"])
                    o=x.get("orders") or {}
                    if o and market=="KR" and o.get("unit") in ("억원","백만원") and o.get("end")==end:
                        total=o.get("total") if "total" in o else o["opening"]+o["change"]
                        if all(numeric(v) and v>=0 for v in (total,o["delivered"],o["remaining"])) and total-o["delivered"]==o["remaining"]:
                            row["remaining"]=o["remaining"]/(100 if o["unit"]=="백만원" else 1)
                    if len(row)==4:continue
                shard=sha256(key.encode()).hexdigest()[:2]
                inbox.store(BASE/"business"/(shard+".json"),":".join([key,kind,end,ref]),row,when,"DART KRW 1e8 / SEC USD 1e6 / shares")
            except (KeyError,AttributeError,TypeError,ValueError,OSError,OverflowError):
                inbox.review["business_skipped"]+=1
