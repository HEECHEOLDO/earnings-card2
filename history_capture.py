"""이미 도착한 정기보고서에서만 기간별 보충 자료를 고른다. HTTP 및 파일 접근 없음."""
from collections import defaultdict
from datetime import date
import re

US = {
    "Revenues": "rev", "SalesRevenueNet": "rev",
    "RevenueFromContractWithCustomerExcludingAssessedTax": "rev",
    "OperatingIncomeLoss": "op", "NetIncomeLoss": "ni",
    "GrossProfit": "gross", "CostOfRevenue": "cogs",
    "ResearchAndDevelopmentExpense": "rnd", "SellingGeneralAndAdministrativeExpense": "sga",
    "InterestExpense": "interest_cost", "IncomeTaxExpenseBenefit": "tax",
    "NetCashProvidedByUsedInOperatingActivities": "cfo",
    "NetCashProvidedByUsedInInvestingActivities": "cfi",
    "NetCashProvidedByUsedInFinancingActivities": "cff",
    "PaymentsToAcquirePropertyPlantAndEquipment": "ppe_buy", "PaymentsOfDividends": "div_paid",
    "Assets": "assets", "Liabilities": "liab", "StockholdersEquity": "equity",
    "AssetsCurrent": "current_assets", "LiabilitiesCurrent": "current_liabilities",
    "CashAndCashEquivalentsAtCarryingValue": "cash", "Goodwill": "goodwill",
    "InventoryNet": "inventory", "AccountsReceivableNetCurrent": "receivables",
    "AccountsPayableCurrent": "payables", "PropertyPlantAndEquipmentNet": "ppe",
    "LongTermDebtNoncurrent": "long_debt",
}
STOCK = set("assets liab equity current_assets current_liabilities cash goodwill inventory receivables payables ppe long_debt".split())
CASH = set("cfo cfi cff ppe_buy div_paid".split())
KR = {
    ("IS","ifrs-full_Revenue"): "rev", ("IS","dart_OperatingIncomeLoss"): "op",
    ("IS","ifrs-full_ProfitLoss"): "ni", ("IS","ifrs-full_GrossProfit"): "gross",
    ("IS","ifrs-full_CostOfSales"): "cogs", ("IS","dart_TotalSellingGeneralAdministrativeExpenses"): "sga",
    ("IS","ifrs-full_ResearchAndDevelopmentExpense"): "rnd", ("IS","ifrs-full_IncomeTaxExpenseContinuingOperations"): "tax",
    ("BS","ifrs-full_Assets"): "assets", ("BS","ifrs-full_Liabilities"): "liab",
    ("BS","ifrs-full_Equity"): "equity", ("BS","ifrs-full_CurrentAssets"): "current_assets",
    ("BS","ifrs-full_CurrentLiabilities"): "current_liabilities",
    ("BS","ifrs-full_CashAndCashEquivalents"): "cash", ("BS","ifrs-full_Inventories"): "inventory",
    ("BS","ifrs-full_PropertyPlantAndEquipment"): "ppe",
    ("CF","ifrs-full_CashFlowsFromUsedInOperatingActivities"): "cfo",
    ("CF","ifrs-full_CashFlowsFromUsedInInvestingActivities"): "cfi",
    ("CF","ifrs-full_CashFlowsFromUsedInFinancingActivities"): "cff",
    ("CF","ifrs-full_PurchaseOfPropertyPlantAndEquipmentClassifiedAsInvestingActivities"): "ppe_buy",
}
METRICS=set(US.values())|set(KR.values())
def cleaned(raw):
    values={k:next(iter(v)) for k,v in raw.items() if len(v)==1}
    if all(k in values for k in ("assets","liab","equity")) and values["assets"]!=values["liab"]+values["equity"]:
        for k in ("assets","liab","equity"):
            values.pop(k)
    if values.get("rev",0)<0 or values.get("assets",0)<0:
        return {}
    return values

def comparative(fact, rows, number):
    """비교 열에 실린 값만 보존. 발표일은 비교값을 실제로 읽은 공시의 접수일이다."""
    suffix={"11011":"Y","11013":"1","11012":"2","11014":"3"}[fact["report"]]
    year=int(fact["year"])
    if fact["currency"]!="KRW" or year<2015:
        return []
    pools=defaultdict(lambda:defaultdict(set))
    for row in rows:
        group=row.get("sj_div")
        key=KR.get(("IS" if group=="CIS" else group,row.get("account_id")))
        if not key or row.get("currency")!="KRW":
            continue
        fields=[]
        if suffix=="Y":
            fields=[(1,"frmtrm_amount"),(2,"bfefrmtrm_amount")]
        elif key not in STOCK|CASH:
            fields=[(1,"frmtrm_q_amount")]
        # 분기 BS 비교열은 전기말이고, 현금흐름 비교열은 누적일 수 있다.
        if key in {"assets","liab","equity"}:
            fields.append((0,"thstrm_amount"))
        for offset,col in fields:
            val=number(row.get(col))
            if type(val) is int and abs(val)<=9007199254740991:
                pools[offset][key].add(val)
    results=[]
    for offset, pool in pools.items():
        values=cleaned(pool)
        if values:
            results.append(dict(t=str(year-offset)+suffix,ref=fact["receipt"],basis=fact["fs"],
                                compared=offset,values=values))
    return results

def sec_history(facts, cik):
    """동일 CIK·원본 양식·접수번호의 당기 USD 값. 전년 비교값을 당기 값으로 쓰지 않는다."""
    if int(facts.get("cik",0))!=int(cik):
        return []
    docs=defaultdict(list)
    for tag,k in US.items():
        items=facts["facts"].get("us-gaap",{}).get(tag,{}).get("units",{}).get("USD",[])
        for r in items:
            form=r.get("form")
            fp=r.get("fp")
            if not ((form in ("10-K","10-K/A") and fp=="FY") or
                    (form in ("10-Q","10-Q/A") and fp in ("Q1","Q2","Q3"))):
                continue
            ref=r.get("accn","")
            val=r.get("val")
            year=r.get("fy")
            if not (re.fullmatch(r"[0-9]{10}-[0-9]{2}-[0-9]{6}",ref) and
                    type(year) is int and 1980<=year<=date.today().year+1 and
                    type(val) is int and abs(val)<=9007199254740991):
                continue
            try:
                end=date.fromisoformat(r["end"])
                filed=date.fromisoformat(r["filed"])
                start=date.fromisoformat(r["start"]) if "start" in r else None
            except (KeyError,TypeError,ValueError):
                continue
            if filed>date.today() or not 0<=(filed-end).days<=180 or abs(end.year-year)>1:
                continue
            docs[(year,fp,ref,filed)].append((end,start,k,val))
    results=[]
    for (year,fp,ref,filed),items in docs.items():
        end=max(v[0] for v in items)
        q=4 if fp=="FY" else int(fp[1])
        pool=defaultdict(set)
        starts=defaultdict(set)
        for last,start,key,val in items:
            if last!=end: continue
            length=(end-start).days+1 if start else 0
            n=q if key in CASH or q==4 else 1
            if key in STOCK:
                if start:continue
            elif not 90*n-12<=length<=92*n+12:
                continue
            else:
                starts[n].add(start)
            pool[key].add(val)
        if any(len(v)>1 for v in starts.values()):continue
        values=cleaned(pool)
        if not values or not any(k in values for k in ("rev","ni","assets","cfo")):continue
        out=dict(t=str(year)+fp[-1],basis="US-GAAP",ref=ref,values=values,
                 end=end.isoformat(),filed=filed.isoformat())
        if starts.get(q):out["start"]=next(iter(starts[q])).isoformat()
        if q<4 and starts.get(1):out["quarter_start"]=next(iter(starts[1])).isoformat()
        results.append(out)
    return sorted(results,key=lambda r:(r["t"],r["filed"],r["ref"]))
