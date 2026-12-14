#!/usr/bin/env python3
"""Integrity, DAG, engine math, PDF page-count, and OPSEC verification for AI Risk, BIA & CMDB Command Center."""
import json
import re
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data" / "ai_risk_cmdb.json"
ENGINE = ROOT / "js" / "engine.js"
PDF = ROOT / "docs" / "AI_Risk_CMDB_Continuity_Deck.pdf"


def main():
    d = json.loads(DATA.read_text("utf-8"))
    assert len(d["assets"]) == 18, f"Expected 18 CMDB assets, got {len(d['assets'])}"
    assert len(d["risks"]) == 14, f"Expected 14 risks, got {len(d['risks'])}"
    assert len(d["kris"]) == 8, f"Expected 8 KRIs, got {len(d['kris'])}"

    asset_ids = {a["id"] for a in d["assets"]}
    kri_ids = {k["id"] for k in d["kris"]}
    for r in d["risks"]:
        assert r["kriId"] in kri_ids, f"Unknown KRI {r['kriId']}"
        for aid in r["linkedAssets"]:
            assert aid in asset_ids, f"Unknown asset {aid} in {r['id']}"

    node_script = f"""
    const fs = require('fs');
    const eng = require({json.dumps(str(ENGINE))});
    const data = JSON.parse(fs.readFileSync({json.dumps(str(DATA))}, 'utf8'));
    if (eng.detectCycles(data.assets)) throw new Error('Cycle detected in CMDB DAG');
    const base = eng.computeModel(data, {{ failedAssetId: 'CMDB-10', outageHrs: 4, drpMode: 'degraded' }});
    const sso = eng.computeModel(data, {{ failedAssetId: 'CMDB-01', outageHrs: 4, drpMode: 'degraded' }});
    const manual = eng.computeModel(data, {{ failedAssetId: 'CMDB-10', outageHrs: 6, drpMode: 'manual' }});
    if (sso.simulation.impactedCount !== 13) throw new Error('Expected 13 impacted for CMDB-01, got ' + sso.simulation.impactedCount);
    if (base.kpis.staleDrpTestCount !== 3) throw new Error('Expected 3 stale drills');
    if (manual.simulation.totalLossSarK <= base.simulation.totalLossSarK) throw new Error('Manual 6h should exceed degraded 4h');
    console.log('NODE_VERIFY_PASS');
    """
    res = subprocess.run(["node", "-e", node_script], capture_output=True, text=True, check=True)
    assert "NODE_VERIFY_PASS" in res.stdout

    info = subprocess.run(["pdfinfo", str(PDF)], capture_output=True, text=True, check=True).stdout
    m = re.search(r"Pages:\s+(\d+)", info)
    assert m and int(m.group(1)) == 10, f"Expected 10 PDF pages, got {info}"

    # Zero OPSEC / years / military leaks
    bad = re.compile(r"7\+?\s*year|7\s*سنو|National\s*Guard|الحرس\s*الوطني|military|1118315546|\bGPA\b|3\.96|2\.96|Regiment|Tamheer|2019", re.I)
    for p in ROOT.rglob("*"):
        if p.resolve() == Path(__file__).resolve():
            continue
        if p.is_file() and ".git" not in p.parts and p.suffix in {".md", ".html", ".js", ".json", ".css", ".py"}:
            hits = bad.findall(p.read_text("utf-8", errors="ignore"))
            assert not hits, f"Leak detected in {p}: {hits}"

    print("ALL VERIFICATION CHECKS PASSED (18 assets, DAG acyclic, 14 risks, 8 KRIs, 10-page PDF, 0 leaks)")


if __name__ == "__main__":
    main()
