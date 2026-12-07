#!/usr/bin/env python3
"""Aggregate voluntary Louvre study exports locally; no external dependencies."""
import argparse,csv,json,statistics
from pathlib import Path

def analyze(paths):
    accepted={}
    rejected=[]
    conflicts=set()
    for path in paths:
        with path.open(encoding="utf-8-sig",newline="") as f:
            for row in csv.DictReader(f):
                try:
                    code=row["participant_code"].strip()
                    n=int(row["question_count"]); pre=int(row["pre_correct"]); post=int(row["post_correct"])
                    if not code or n!=6 or not 0<=pre<=n or not 0<=post<=n or row["mission_observed"].lower()!="true" or not row.get("completed"):
                        raise ValueError("Incomplete or invalid paired record")
                    value=(pre,post)
                    if code in conflicts: continue
                    if code in accepted and accepted[code]!=value:
                        conflicts.add(code);del accepted[code];rejected.append("Conflicting duplicate participant code");continue
                    accepted[code]=value
                except (KeyError,ValueError,AttributeError):
                    rejected.append("Invalid or incomplete row")
    pairs=list(accepted.values())
    gains=[(b-a)/6*100 for a,b in pairs]
    mean=lambda xs:round(statistics.mean(xs),2) if xs else None
    return {"completed_valid_pairs":len(pairs),"invalid_or_conflicting_records":len(rejected),"mean_pre_out_of_6":mean([a for a,b in pairs]),"mean_post_out_of_6":mean([b for a,b in pairs]),"mean_gain_percentage_points":mean(gains),"gain_range_percentage_points":[round(min(gains),2),round(max(gains),2)] if gains else None,"improved":sum(b>a for a,b in pairs),"unchanged":sum(b==a for a,b in pairs),"decreased":sum(b<a for a,b in pairs),"limitations":"Voluntary convenience sample; repeated assessment items; no control group. Descriptive paired scores, not causal evidence."}

if __name__=="__main__":
    p=argparse.ArgumentParser(description=__doc__);p.add_argument("folder",type=Path);a=p.parse_args()
    print(json.dumps(analyze(sorted(a.folder.glob("*.csv"))),indent=2))
