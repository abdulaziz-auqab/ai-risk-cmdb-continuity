# KSA AI Risk, BIA & CMDB Continuity Command Center (`ISO 31000 · ISO 22301 · CMDB`)

![Banner](assets/hero-ai-resilience.jpg)

> **Portfolio Case Study Disclosure (100% Synthetic Data):** All CMDB asset inventories (`18` assets), risk registers (`14` risks), `KRI` metrics (`8` indicators), and SAR downtime loss estimates belong to a **100% Synthetic / Illustrative KSA AI Center Dataset** built solely to demonstrate risk governance, business continuity (`BIA / BCP / DRP`), and dependency modeling capabilities. **Zero real organizational or confidential infrastructure data** is included.

* **Live Interactive App (EN / AR RTL):** https://abdulaziz-auqab.github.io/ai-risk-cmdb-continuity/
* **Executive Risk Committee Deck (10-Slide 16:9 PDF):** [AI_Risk_CMDB_Continuity_Deck.pdf](https://abdulaziz-auqab.github.io/ai-risk-cmdb-continuity/docs/AI_Risk_CMDB_Continuity_Deck.pdf)
* **Main Portfolio:** https://abdulaziz-auqab.github.io/project/

---

## Answer-First Analytical Summary

* **Center Readiness Index (`73.7 / 100`):** Across `18` CMDB assets spanning `4` architectural layers (`Identity & Network`, `Data & Feature Platforms`, `AI Compute & Models`, `Core Operations & Governance`), `70%` (`7/10`) of Tier-1 mission-critical assets currently meet `RTO` targets.
* **Red KRI Bottlenecks Identified (`KRI-01` & `KRI-02`):** Primary GPU Inference (`CMDB-10`, `2.9h` vs `2.0h` target), Sovereign Data Lakehouse (`CMDB-06`), and HSM Key Vault (`CMDB-04`) exceed either `RTO` or `90-day` DRP drill SLAs.
* **Control Effectiveness (`-58.4%`):** Preventive and detective ISO 31000 controls cut total risk exposure from inherent to residual posture across 5 categories (`AI & Model Ops`, `Cyber & Identity`, `Infrastructure & DRP`, `Data Governance & PDPL`, `Third-Party & Vendor`).
* **BIA Blast-Radius Insights:** BFS traversal across the CMDB DAG proves that Zero-Trust Identity failure (`CMDB-01`) cascades to `13` downstream assets (`SAR 2.95M` simulated 4-hour BIA loss under degraded failover).

---

## Live Preview Screenshots

| Executive Overview & KRI Command | BIA & DRP Outage Simulator | Arabic RTL Governance View |
| :---: | :---: | :---: |
| ![Overview EN](docs/screenshots/app-overview-en.png) | ![Simulator EN](docs/screenshots/app-sim-en.png) | ![Overview AR](docs/screenshots/app-overview-ar.png) |

---

## Repository Verification

```bash
python3 scripts/build_deck.py
python3 tests/verify_model.py
```

**Author:** Abdulaziz Auqab Alharbi (`عبدالعزيز عقاب الحربي`) · Bachelor of Business Administration (BBA), Qassim University · Operations, Risk Governance & Analytics
