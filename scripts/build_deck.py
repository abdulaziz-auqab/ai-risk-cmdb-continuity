#!/usr/bin/env python3
"""Generate an executive 10-slide 16:9 Risk & Business Continuity PDF deck from data/ai_risk_cmdb.json + js/engine.js."""
import html
import json
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA_PATH = ROOT / "data" / "ai_risk_cmdb.json"
ENGINE_PATH = ROOT / "js" / "engine.js"
DECK_HTML = ROOT / "docs" / "deck.html"
DECK_PDF = ROOT / "docs" / "AI_Risk_CMDB_Continuity_Deck.pdf"
CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"


def compute_all() -> dict:
    script = f"""
    const fs = require('fs');
    const eng = require({json.dumps(str(ENGINE_PATH))});
    const data = JSON.parse(fs.readFileSync({json.dumps(str(DATA_PATH))}, 'utf8'));
    const base = eng.computeModel(data, {{ failedAssetId: 'CMDB-10', outageHrs: 4, drpMode: 'degraded' }});
    const sso = eng.computeModel(data, {{ failedAssetId: 'CMDB-01', outageHrs: 4, drpMode: 'degraded' }});
    const gpuManual = eng.computeModel(data, {{ failedAssetId: 'CMDB-10', outageHrs: 6, drpMode: 'manual' }});
    const lake = eng.computeModel(data, {{ failedAssetId: 'CMDB-06', outageHrs: 8, drpMode: 'degraded' }});
    console.log(JSON.stringify({{ raw: data, base, sso, gpuManual, lake }}));
    """
    res = subprocess.run(["node", "-e", script], capture_output=True, text=True, check=True)
    return json.loads(res.stdout)


def slide_shell(num: int, kicker: str, title: str, body: str, extra_cls: str = "") -> str:
    return f"""
    <section class="slide {extra_cls}">
      <header class="s-head">
        <div>
          <div class="s-kicker">{html.escape(kicker)}</div>
          <h1 class="s-title">{html.escape(title)}</h1>
        </div>
        <div class="s-badge">Synthetic KSA AI Center Case Study</div>
      </header>
      <div class="s-body">{body}</div>
      <footer class="s-foot">
        <span>Illustrative / Synthetic KSA AI Center Dataset — ISO 31000 · ISO 22301 · ITIL CMDB (Portfolio Case Study)</span>
        <span>Slide {num} / 10</span>
      </footer>
    </section>"""


def build_html(m: dict) -> str:
    base = m["base"]
    k = base["kpis"]
    raw = m["raw"]
    hero_uri = (ROOT / "assets" / "hero-ai-resilience.jpg").as_uri()
    topo_uri = (ROOT / "assets" / "cmdb-topology-visual.jpg").as_uri()

    # Slide 1: Cover
    s1 = f"""
    <section class="slide cover">
      <div class="cover-bg"><img src="{hero_uri}" alt=""></div>
      <div class="cover-veil"></div>
      <div class="cover-inner">
        <span class="cover-pill">Portfolio Case Study · 100% Synthetic KSA AI Center Dataset</span>
        <h1>AI Risk Governance, BIA &amp; CMDB Continuity Blueprint</h1>
        <p>Integrating ISO 31000 Enterprise Risk Registers, ISO 22301 Business Impact Analysis (RTO/RPO &amp; DRP Failover), KRI Thresholds, and CMDB Dependency Modeling.</p>
        <div class="cover-meta">
          <span>Prepared by Abdulaziz Auqab Alharbi</span>
          <span>18 CMDB Assets · 14 Risks · 8 KRIs</span>
        </div>
      </div>
      <footer class="s-foot cover-foot">
        <span>Illustrative / Synthetic KSA AI Center Dataset — Zero real organizational or operational data</span>
        <span>Slide 1 / 10</span>
      </footer>
    </section>"""

    # Slide 2: Executive Answer-First
    s2 = slide_shell(2, "01 · Executive Summary (SCQA)",
        f"Center Readiness Stands at {k['centerReadinessIndex']}/100, Yet 3 Tier-1 Assets Breach RTO or 90-Day Drill SLAs",
        f"""
        <div class="kpi-row">
          <div class="kbox"><small>Readiness Index</small><b>{k['centerReadinessIndex']}/100</b><span>Weighted CMDB + RTO + KRI</span></div>
          <div class="kbox"><small>Tier-1 RTO Met</small><b>{k['tier1RtoCompliancePct']}%</b><span>{k['tier1RtoMet']} of {k['tier1Count']} Tier-1 assets</span></div>
          <div class="kbox"><small>Inherent → Residual Cut</small><b>-{k['overallRiskReductionPct']}%</b><span>Across {k['totalRisks']} ISO 31000 risks</span></div>
          <div class="kbox"><small>Overdue DRP Drills</small><b class="red">{k['staleDrpTestCount']}</b><span>CMDB-04, CMDB-06, CMDB-10</span></div>
        </div>
        <div class="cols-2">
          <div class="box"><h3>Situation &amp; Complication</h3><p>Mission-critical AI inference, sovereign lakehouse data, and national decision APIs rely on tightly coupled identity and storage layers. While security controls cut overall inherent risk by {k['overallRiskReductionPct']}%, three Tier-1 nodes exceed either target RTO (2.0h) or quarterly DRP testing thresholds.</p></div>
          <div class="box accent"><h3>Executive Recommendation</h3><p>Prioritize 90-day warm-standby failover drills on Primary GPU Inference (<strong>CMDB-10</strong>) and synchronous WAL replication on the Sovereign Lakehouse (<strong>CMDB-06</strong>) to close 100% of Tier-1 recovery gaps within one quarter.</p></div>
        </div>""")

    # Slide 3: KRI Dashboard
    kri_rows = "".join(
        f"<tr><td><strong>{kr['id']}</strong></td><td>{html.escape(kr['nameEn'])}</td><td>{kr['currentValue']} {kr['unit']}</td>"
        f"<td>{'≤' if kr['direction']=='lower_better' else '≥'} {kr['greenThreshold']} {kr['unit']}</td>"
        f"<td><span class='rag {kr['rag']}'>{kr['rag'].upper()}</span></td></tr>"
        for kr in base["kris"]
    )
    s3 = slide_shell(3, "02 · Key Risk Indicators (KRIs)",
        f"2 KRIs Trigger Red Escalation: Tier-1 Failover Time (2.9h vs 2.0h) & Overdue DRP Drills (3 Assets)",
        f"<table><thead><tr><th>KRI</th><th>Indicator Definition</th><th>Current</th><th>Green Target</th><th>Status</th></tr></thead><tbody>{kri_rows}</tbody></table>")

    # Slide 4: CMDB Layer Readiness
    lay_rows = "".join(
        f"<div class='lbar'><div class='ltop'><span>{html.escape(ls['nameEn'])} ({ls['count']} assets)</span><span>{ls['avgResilience']}/100 · SAR {ls['totalHourlyImpactSarK']}K/hr</span></div>"
        f"<div class='track'><i style='width:{ls['avgResilience']}%'></i></div></div>"
        for ls in base["layerStats"]
    )
    s4 = slide_shell(4, "03 · ITIL CMDB Architecture Inventory",
        "18 CMDB Assets Span 4 Dependency Layers, Concentrating Hourly Exposure in Identity & Compute",
        f"""<div class="cols-2">
          <div class="box"><h3>Layer Resilience &amp; Hourly Outage Cost</h3>{lay_rows}</div>
          <div class="box"><img src="{topo_uri}" class="slide-img" alt=""><p style="margin-top:10px;font-size:12px">Foundational Identity (CMDB-01) and Optical Backbone (CMDB-02) anchor all upstream-to-downstream service trees across the synthetic center.</p></div>
        </div>""")

    # Slide 5: Tier-1 Gaps
    t1_gaps = [a for a in base["assets"] if a["currentDrpRtoHrs"] > a["rtoTargetHrs"] or a["drpTestedDaysAgo"] > 90]
    gap_rows = "".join(
        f"<tr><td><strong>{a['id']}</strong></td><td>{html.escape(a['nameEn'])}</td><td>{a['rtoTargetHrs']}h</td><td><strong>{a['currentDrpRtoHrs']}h</strong></td>"
        f"<td>{a['drpTestedDaysAgo']} days</td><td>SAR {a['hourlyImpactSarK']}K/hr</td></tr>"
        for a in t1_gaps
    )
    s5 = slide_shell(5, "04 · ISO 22301 RTO / RPO Compliance Audit",
        "Three Tier-1 Assets Account for 100% of RTO Gaps and Stale DRP Tests (> 90 Days)",
        f"""<table><thead><tr><th>Asset</th><th>System Name</th><th>Target RTO</th><th>Actual DRP</th><th>Last Drill</th><th>Hourly Impact</th></tr></thead><tbody>{gap_rows}</tbody></table>
        <div class="box" style="margin-top:14px"><h3>Remediation Action</h3><p>All other 15 CMDB assets meet RTO targets and hold current drill logs (19–88 days). Focusing engineering sprints strictly on CMDB-04, CMDB-06, and CMDB-10 closes every compliance breach.</p></div>""")

    # Slide 6: BIA Stress Test Scenarios
    sc_rows = "".join(
        f"<tr><td><strong>{lbl}</strong></td><td>{sc['simulation']['impactedCount']} assets</td>"
        f"<td>{sc['simulation']['breachedCount']} breaches</td>"
        f"<td>SAR {sc['simulation']['totalLossSarM']}M</td>"
        f"<td>{len(sc['simulation']['triggeredRisks'])} risks</td></tr>"
        for lbl, sc in [
            ("Identity / SSO Outage (CMDB-01 · 4h Degraded)", m["sso"]),
            ("GPU Inference Failover (CMDB-10 · 4h Degraded)", m["base"]),
            ("GPU Inference Manual Recovery (CMDB-10 · 6h Manual)", m["gpuManual"]),
            ("Data Lakehouse RPO Lag (CMDB-06 · 8h Degraded)", m["lake"]),
        ]
    )
    s6 = slide_shell(6, "05 · ISO 22301 BIA Blast-Radius Simulation",
        "Zero-Trust SSO Failure Propagates to 13 Downstream Assets (SAR 2.95M Loss in 4 Hours)",
        f"""<table><thead><tr><th>Simulated Disruption Scenario</th><th>Blast Radius</th><th>RTO Breaches</th><th>Total BIA Loss</th><th>Risks Triggered</th></tr></thead><tbody>{sc_rows}</tbody></table>
        <div class="cols-2" style="margin-top:14px">
          <div class="box"><h3>Key Finding #1: Highest Dependency Fan-Out</h3><p>CMDB-01 triggers 13 downstream assets immediately, making automated certificate &amp; break-glass resilience non-negotiable.</p></div>
          <div class="box"><h3>Key Finding #2: Steepest Per-Hour Loss</h3><p>Manual GPU fallback over 6h reaches SAR {m['gpuManual']['simulation']['totalLossSarM']}M across inference microservices and CV pipelines.</p></div>
        </div>""")

    # Slide 7: ISO 31000 Inherent vs Residual Risk Reduction
    cats = []
    for r in base["risks"]:
        if r["category"] not in cats:
            cats.append(r["category"])
    cat_rows = ""
    for c in cats:
        items = [r for r in base["risks"] if r["category"] == c]
        inh = sum(r["inherentScore"] for r in items) / len(items)
        res = sum(r["residualScore"] for r in items) / len(items)
        cut = ((inh - res) / inh) * 100
        cat_rows += f"<tr><td><strong>{html.escape(c)}</strong></td><td>{len(items)}</td><td>{inh:.1f}</td><td>{res:.1f}</td><td>-{cut:.1f}%</td></tr>"
    s7 = slide_shell(7, "06 · ISO 31000 Control Effectiveness",
        f"Preventive & Detective Controls Reduce Portfolio Risk Exposure by {k['overallRiskReductionPct']}% Across 5 Domains",
        f"<table><thead><tr><th>Risk Domain</th><th>Count</th><th>Avg Inherent</th><th>Avg Residual</th><th>Risk Cut</th></tr></thead><tbody>{cat_rows}</tbody></table>")

    # Slide 8: Top Escalated Risks & Contingency Plans
    top_risks = sorted(base["risks"], key=lambda x: x["residualScore"], reverse=True)[:4]
    r_rows = "".join(
        f"<tr><td><strong>{r['id']}</strong></td><td>{html.escape(r['titleEn'])}</td><td>{r['inherentScore']} → <strong>{r['residualScore']}</strong></td>"
        f"<td>{html.escape(r['contingencyPlanEn'])}</td></tr>"
        for r in top_risks
    )
    s8 = slide_shell(8, "07 · Escalated Risks & Contingency Plans",
        "Top 4 Residual Risks Target Failover Automation, HSM Quorum Drills, and Hot-Spare Capacity",
        f"<table><thead><tr><th>ID</th><th>Risk Title</th><th>Inherent → Residual</th><th>BCP / DRP Contingency Control</th></tr></thead><tbody>{r_rows}</tbody></table>")

    # Slide 9: 90-Day Resilience Roadmap
    s9 = slide_shell(9, "08 · 90-Day ISO 22301 & 31000 Execution Roadmap",
        "Three Sequenced Sprints Lift Tier-1 RTO Compliance from 70% to 100% Within One Quarter",
        """<div class="cols-3">
          <div class="box"><h3>Days 1–30: Immediate Closure</h3><p>• Execute split-quorum HSM recovery drill (CMDB-04)<br>• Automate 15-min synchronous WAL replication alerts (CMDB-06)<br>• Enforce 30-day ACME cert automation (CMDB-01)</p></div>
          <div class="box"><h3>Days 31–60: Failover &amp; Capacity</h3><p>• Validate 35% warm-standby GPU failover under 90m (CMDB-10)<br>• Maintain 8–10% GPU hot-spare buffer<br>• Weekly automated service-mesh vs CMDB graph sync</p></div>
          <div class="box"><h3>Days 61–90: Assurance &amp; PDPL</h3><p>• Full cross-layer tabletop + live DRP failover simulation<br>• Quarterly BIA ownership attestation via GRC store (CMDB-17)<br>• Maintain 0 unmasked PII gate bypasses (KRI-06)</p></div>
        </div>""")

    # Slide 10: Governance Decision & Portfolio Notice
    s10 = slide_shell(10, "09 · Risk Committee Sign-Off & Portfolio Note",
        "Risk Committee Approves 90-Day DRP Sprint & Monthly KRI Escalation Cadence",
        """<div class="cols-2">
          <div class="box accent"><h3>Decision Items Requested</h3><p>1. Authorize Priority-1 DRP engineering window for CMDB-10, CMDB-06, and CMDB-04.<br>2. Adopt 2.0h Tier-1 failover &amp; 90-day drill thresholds as mandatory KRIs.<br>3. Link quarterly BIA sign-offs to CMDB asset relationship audits.</p></div>
          <div class="box"><h3>Portfolio Case Study Disclosure</h3><p>This interactive web command center and 10-slide pack were engineered on a <strong>100% Synthetic KSA AI Center Dataset</strong> by Abdulaziz Auqab Alharbi to demonstrate ISO 31000, ISO 22301, CMDB dependency mapping, and KRI reporting capabilities.</p></div>
        </div>""")

    css = """
    @page { size: 1280px 720px; margin: 0; }
    * { box-sizing: border-box; }
    body { margin: 0; font-family: 'IBM Plex Sans', Arial, sans-serif; color: #0F172A; background: #fff; }
    .slide { width: 1280px; height: 720px; padding: 36px 46px 28px; display: flex; flex-direction: column; justify-content: space-between; page-break-after: always; position: relative; overflow: hidden; background: #F8FAFC; }
    .slide:last-child { page-break-after: auto; }
    .cover { padding: 0; background: #071928; color: #fff; }
    .cover-bg { position: absolute; inset: 0; }
    .cover-bg img { width: 100%; height: 100%; object-fit: cover; opacity: 0.48; }
    .cover-veil { position: absolute; inset: 0; background: linear-gradient(120deg, rgba(7,25,40,0.92), rgba(11,74,111,0.55)); }
    .cover-inner { position: relative; z-index: 2; padding: 96px 64px; max-width: 920px; }
    .cover-pill { display: inline-block; padding: 6px 14px; border-radius: 999px; background: rgba(52,211,153,.18); color: #6EE7B7; border: 1px solid rgba(52,211,153,.4); font-size: 13px; font-weight: 600; margin-bottom: 20px; }
    .cover-inner h1 { font-size: 46px; line-height: 1.15; margin: 0 0 18px; }
    .cover-inner p { font-size: 19px; line-height: 1.55; color: #CBD5E1; margin: 0 0 28px; }
    .cover-meta { display: flex; gap: 24px; font-size: 14px; color: #94A3B8; font-weight: 600; }
    .cover-foot { position: relative; z-index: 2; padding: 0 64px 24px; color: #94A3B8 !important; border-top-color: rgba(255,255,255,0.16) !important; }
    .s-head { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #0B4A6F; padding-bottom: 12px; gap: 20px; }
    .s-kicker { font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: .06em; color: #0B4A6F; margin-bottom: 4px; }
    .s-title { margin: 0; font-size: 24px; line-height: 1.25; color: #0F172A; }
    .s-badge { background: #E0F2FE; color: #0B4A6F; padding: 5px 11px; border-radius: 999px; font-size: 11px; font-weight: 700; white-space: nowrap; }
    .s-body { flex: 1; padding: 18px 0; display: flex; flex-direction: column; justify-content: center; }
    .s-foot { display: flex; justify-content: space-between; font-size: 11.5px; color: #64748B; border-top: 1px solid #CBD5E1; padding-top: 8px; }
    .kpi-row { display: grid; grid-template-columns: repeat(4, 1fr); gap: 16px; margin-bottom: 18px; }
    .kbox { background: #fff; border: 1px solid #E2E8F0; border-radius: 12px; padding: 16px; }
    .kbox small { display: block; font-size: 11.5px; font-weight: 700; color: #64748B; text-transform: uppercase; }
    .kbox b { display: block; font-size: 32px; margin: 6px 0 4px; color: #0F172A; }
    .kbox b.red { color: #DC2626; }
    .kbox span { font-size: 12px; color: #475569; }
    .cols-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 18px; }
    .cols-3 { display: grid; grid-template-columns: repeat(3, 1fr); gap: 16px; }
    .box { background: #fff; border: 1px solid #E2E8F0; border-radius: 12px; padding: 18px; }
    .box.accent { background: #F0FDF4; border-color: #A7F3D0; }
    .box h3 { margin: 0 0 8px; font-size: 15.5px; color: #0B4A6F; }
    .box p { margin: 0; font-size: 13.5px; line-height: 1.6; color: #334155; }
    table { width: 100%; border-collapse: collapse; background: #fff; border: 1px solid #E2E8F0; border-radius: 10px; overflow: hidden; font-size: 12.5px; }
    th, td { padding: 9px 12px; border-bottom: 1px solid #E2E8F0; text-align: left; }
    th { background: #F1F5F9; font-weight: 700; font-size: 11.5px; color: #475569; text-transform: uppercase; }
    .rag { padding: 2px 8px; border-radius: 999px; font-size: 10.5px; font-weight: 700; }
    .rag.green { background: #D1FAE5; color: #065F46; }
    .rag.amber { background: #FEF3C7; color: #92400E; }
    .rag.red { background: #FEE2E2; color: #991B1B; }
    .lbar { margin-bottom: 14px; }
    .ltop { display: flex; justify-content: space-between; font-size: 12.5px; font-weight: 600; margin-bottom: 5px; }
    .track { height: 10px; background: #E2E8F0; border-radius: 999px; overflow: hidden; }
    .track i { display: block; height: 100%; background: #0B4A6F; border-radius: 999px; }
    .slide-img { width: 100%; aspect-ratio: 16/9; object-fit: cover; border-radius: 8px; }
    """
    return f"<!doctype html><html><head><meta charset='utf-8'><style>{css}</style></head><body>{s1}{s2}{s3}{s4}{s5}{s6}{s7}{s8}{s9}{s10}</body></html>"


def main():
    m = compute_all()
    DECK_HTML.write_text(build_html(m), encoding="utf-8")
    subprocess.run([CHROME, "--headless", "--disable-gpu", "--no-pdf-header-footer", f"--print-to-pdf={DECK_PDF}", DECK_HTML.as_uri()], check=True)
    print("Generated PDF:", DECK_PDF, DECK_PDF.stat().st_size)


if __name__ == "__main__":
    main()
