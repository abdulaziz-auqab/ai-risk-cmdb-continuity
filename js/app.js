(function () {
  'use strict';

  var rawData = null;
  var state = {
    lang: 'en',
    tab: 'overview',
    selectedAssetId: 'CMDB-10',
    simAssetId: 'CMDB-10',
    simHours: 4,
    simMode: 'degraded',
    riskMode: 'residual',
    hmFilter: null,
    cmdbSearch: '',
    cmdbLayer: 'all',
    cmdbTier: 'all',
    riskCategory: 'all'
  };

  function $(sel) { return document.querySelector(sel); }
  function $$(sel) { return Array.prototype.slice.call(document.querySelectorAll(sel)); }

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function applyStaticCopy() {
    var t = RiskI18n.get(state.lang);
    document.documentElement.lang = state.lang === 'ar' ? 'ar' : 'en';
    document.documentElement.dir = state.lang === 'ar' ? 'rtl' : 'ltr';
    $$('[data-i18n]').forEach(function (el) {
      var k = el.getAttribute('data-i18n');
      if (t[k]) el.textContent = t[k];
    });
    var searchEl = $('#cmdbSearch');
    if (searchEl) searchEl.placeholder = t.cmdbSearch;
  }

  function renderAll() {
    if (!rawData) return;
    applyStaticCopy();
    var t = RiskI18n.get(state.lang);
    var model = AIRiskEngine.computeModel(rawData, {
      failedAssetId: state.simAssetId,
      outageHrs: state.simHours,
      drpMode: state.simMode
    });

    // Overview KPIs
    $('#kpiReadiness').textContent = model.kpis.centerReadinessIndex + '/100';
    $('#kpiRto').textContent = model.kpis.tier1RtoCompliancePct + '%';
    $('#kpiRtoSub').textContent = state.lang === 'ar'
      ? (model.kpis.tier1RtoMet + ' من أصل ' + model.kpis.tier1Count + ' أصول حرجة ضمن الهدف')
      : (model.kpis.tier1RtoMet + ' of ' + model.kpis.tier1Count + ' Tier-1 assets compliant');
    $('#kpiRisks').textContent = String(model.kpis.highResidualRiskCount);
    $('#kpiRisksSub').textContent = state.lang === 'ar'
      ? ('انخفاض حدة المخاطر بنسبة ' + model.kpis.overallRiskReductionPct + '% بعد الضوابط')
      : (model.kpis.overallRiskReductionPct + '% inherent-to-residual reduction');
    $('#kpiSim').textContent = 'SAR ' + model.simulation.totalLossSarM + 'M';
    $('#kpiSimSub').textContent = state.lang === 'ar'
      ? ('عبر ' + model.simulation.impactedCount + ' أصول تابعة (' + model.simulation.breachedCount + ' تجاوز RTO)')
      : ('Across ' + model.simulation.impactedCount + ' assets (' + model.simulation.breachedCount + ' RTO breaches)');

    // KRI Cards
    var kriGrid = $('#kriGrid');
    kriGrid.innerHTML = model.kris.map(function (k) {
      var badgeTxt = k.rag === 'green' ? t.statusGreen : k.rag === 'amber' ? t.statusAmber : t.statusRed;
      var targetTxt = (state.lang === 'ar' ? 'الحد الأخضر: ' : 'Green target: ') +
        (k.direction === 'lower_better' ? '≤ ' : '≥ ') + k.greenThreshold + ' ' + k.unit;
      return '<div class="kri-item">' +
        '<div class="kri-top"><span class="kri-id">' + esc(k.id) + '</span><span class="badge ' + k.rag + '">' + esc(badgeTxt) + '</span></div>' +
        '<div class="kri-name">' + esc(state.lang === 'ar' ? k.nameAr : k.nameEn) + '</div>' +
        '<div class="kri-val">' + esc(k.currentValue) + ' <span style="font-size:12px;color:#64748B">' + esc(k.unit) + '</span></div>' +
        '<div class="kri-meta">' + esc(targetTxt) + '</div>' +
        '</div>';
    }).join('');

    // Layer Bars
    $('#layerBars').innerHTML = model.layerStats.map(function (ls) {
      return '<div class="layer-bar-row">' +
        '<div class="layer-bar-top"><span>' + esc(state.lang === 'ar' ? ls.nameAr : ls.nameEn) + ' (' + ls.count + ')</span>' +
        '<span>' + ls.avgResilience + '/100 · ' + ls.totalHourlyImpactSarK + 'K SAR/hr</span></div>' +
        '<div class="progress-track"><div class="progress-fill" style="width:' + ls.avgResilience + '%"></div></div>' +
        '</div>';
    }).join('');

    // CMDB Tab Filters & Graph
    var cascade = AIRiskEngine.getCascade(rawData.assets, state.selectedAssetId);
    RiskCharts.renderCmdbGraph($('#cmdbSvg'), rawData.assets, rawData.layers, state.selectedAssetId, cascade.hops, state.lang, function (id) {
      state.selectedAssetId = id;
      openAssetDrawer(id);
      renderAll();
    });

    var layerSel = $('#cmdbLayer');
    if (layerSel.options.length <= 1) {
      rawData.layers.forEach(function (l) {
        var opt = document.createElement('option');
        opt.value = l.id;
        opt.textContent = state.lang === 'ar' ? l.nameAr : l.nameEn;
        layerSel.appendChild(opt);
      });
    } else {
      Array.prototype.slice.call(layerSel.options, 1).forEach(function (opt, i) {
        opt.textContent = state.lang === 'ar' ? rawData.layers[i].nameAr : rawData.layers[i].nameEn;
      });
    }

    var filteredAssets = model.assets.filter(function (a) {
      if (state.cmdbLayer !== 'all' && a.layer !== state.cmdbLayer) return false;
      if (state.cmdbTier !== 'all' && a.tier.indexOf(state.cmdbTier) !== 0) return false;
      if (state.cmdbSearch) {
        var q = state.cmdbSearch.toLowerCase();
        var blob = (a.id + ' ' + a.nameEn + ' ' + a.nameAr + ' ' + a.owner).toLowerCase();
        if (blob.indexOf(q) === -1) return false;
      }
      return true;
    });

    $('#cmdbTbody').innerHTML = filteredAssets.map(function (a) {
      var rtoOk = a.currentDrpRtoHrs <= a.rtoTargetHrs;
      var testOk = a.drpTestedDaysAgo <= 90;
      var statusBadge = (rtoOk && testOk)
        ? '<span class="badge green">' + esc(t.statusGreen) + '</span>'
        : '<span class="badge red">' + esc(t.statusRed) + '</span>';
      return '<tr data-asset="' + esc(a.id) + '">' +
        '<td><strong>' + esc(a.id) + '</strong></td>' +
        '<td>' + esc(state.lang === 'ar' ? a.nameAr : a.nameEn) + '</td>' +
        '<td>' + esc(a.tier.split(' ')[0] + ' ' + a.tier.split(' ')[1]) + '</td>' +
        '<td>' + a.rtoTargetHrs + 'h / <strong>' + a.currentDrpRtoHrs + 'h</strong></td>' +
        '<td>' + a.drpTestedDaysAgo + 'd</td>' +
        '<td>' + a.hourlyImpactSarK + 'K</td>' +
        '<td>' + statusBadge + '</td>' +
        '</tr>';
    }).join('');

    // Simulator Tab
    var simAssetSel = $('#simAsset');
    if (simAssetSel.options.length === 0) {
      rawData.assets.forEach(function (a) {
        var o = document.createElement('option');
        o.value = a.id;
        o.textContent = a.id + ' — ' + (state.lang === 'ar' ? a.nameAr : a.nameEn);
        simAssetSel.appendChild(o);
      });
    } else {
      Array.prototype.slice.call(simAssetSel.options).forEach(function (o, i) {
        var a = rawData.assets[i];
        o.textContent = a.id + ' — ' + (state.lang === 'ar' ? a.nameAr : a.nameEn);
      });
    }
    simAssetSel.value = state.simAssetId;
    $('#simHours').value = state.simHours;
    $('#simHoursVal').textContent = state.simHours + (state.lang === 'ar' ? ' ساعات' : ' hrs');
    $('#simMode').value = state.simMode;

    $('#presetRow').innerHTML = rawData.stressPresets.map(function (p) {
      var active = p.failedAssetId === state.simAssetId && p.outageHrs === state.simHours && p.drpMode === state.simMode;
      return '<button type="button" class="btn' + (active ? ' active' : '') + '" data-preset="' + esc(p.id) + '">' +
        esc(state.lang === 'ar' ? p.nameAr : p.nameEn) + '</button>';
    }).join('');

    $('#simImpactedCount').textContent = String(model.simulation.impactedCount);
    $('#simBreachedCount').textContent = String(model.simulation.breachedCount);
    $('#simTotalLoss').textContent = 'SAR ' + model.simulation.totalLossSarK + 'K';
    $('#simTriggeredRisks').textContent = String(model.simulation.triggeredRisks.length);

    RiskCharts.renderLossCurve($('#lossSvg'), model.simulation.hourlyCurve, state.lang);

    $('#simTbody').innerHTML = model.simulation.impactedAssets.map(function (a) {
      var b = a.rtoBreach ? '<span class="badge red">RTO Breach</span>' : '<span class="badge green">Protected</span>';
      return '<tr>' +
        '<td><strong>' + esc(a.id) + '</strong></td>' +
        '<td>' + esc(state.lang === 'ar' ? a.nameAr : a.nameEn) + '</td>' +
        '<td>Hop +' + a.hop + '</td>' +
        '<td>' + a.effectiveHours + 'h</td>' +
        '<td>SAR ' + a.lossSarK + 'K</td>' +
        '<td>' + b + '</td>' +
        '</tr>';
    }).join('');

    // Risk Register & 5x5 Heatmap
    renderHeatmap(model.risks);
    var catSel = $('#riskCategory');
    if (catSel.options.length <= 1) {
      var cats = [];
      model.risks.forEach(function (r) { if (cats.indexOf(r.category) === -1) cats.push(r.category); });
      cats.forEach(function (c) {
        var o = document.createElement('option');
        o.value = c;
        o.textContent = c;
        catSel.appendChild(o);
      });
    }

    var filteredRisks = model.risks.filter(function (r) {
      if (state.riskCategory !== 'all' && r.category !== state.riskCategory) return false;
      if (state.hmFilter) {
        var L = state.riskMode === 'inherent' ? r.inherentL : r.residualL;
        var I = state.riskMode === 'inherent' ? r.inherentI : r.residualI;
        if (L !== state.hmFilter.l || I !== state.hmFilter.i) return false;
      }
      return true;
    });

    $('#riskTbody').innerHTML = filteredRisks.map(function (r) {
      var score = state.riskMode === 'inherent' ? r.inherentScore : r.residualScore;
      var cls = score >= 12 ? 'red' : score >= 6 ? 'amber' : 'green';
      return '<tr>' +
        '<td><strong>' + esc(r.id) + '</strong></td>' +
        '<td>' + esc(state.lang === 'ar' ? r.titleAr : r.titleEn) +
        '<div style="font-size:11.5px;color:#64748B;margin-top:3px">' + esc(state.lang === 'ar' ? r.contingencyPlanAr : r.contingencyPlanEn) + '</div></td>' +
        '<td>' + esc(r.category) + '</td>' +
        '<td>' + (r.linkedAssets || []).join(', ') + '</td>' +
        '<td><span class="badge ' + cls + '">' + score + ' (' + r.treatment + ')</span></td>' +
        '<td><span class="badge cobalt">' + esc(r.kriId) + '</span></td>' +
        '</tr>';
    }).join('');

    renderFlashReport(model);
  }

  function renderHeatmap(risks) {
    var grid = $('#heatmapGrid');
    grid.innerHTML = '';
    for (var l = 5; l >= 1; l--) {
      var axisY = document.createElement('div');
      axisY.className = 'hm-axis';
      axisY.textContent = 'L' + l;
      grid.appendChild(axisY);
      for (var i = 1; i <= 5; i++) {
        var score = l * i;
        var matches = risks.filter(function (r) {
          var rl = state.riskMode === 'inherent' ? r.inherentL : r.residualL;
          var ri = state.riskMode === 'inherent' ? r.inherentI : r.residualI;
          return rl === l && ri === i;
        });
        var cell = document.createElement('button');
        cell.type = 'button';
        cell.className = 'hm-cell' + (state.hmFilter && state.hmFilter.l === l && state.hmFilter.i === i ? ' selected' : '');
        cell.style.background = score >= 15 ? '#FCA5A5' : score >= 10 ? '#FDE68A' : score >= 5 ? '#E0F2FE' : '#D1FAE5';
        cell.style.color = '#0F172A';
        cell.innerHTML = '<span>' + matches.length + '</span><small>L' + l + '×I' + i + '</small>';
        (function (ll, ii) {
          cell.addEventListener('click', function () {
            if (state.hmFilter && state.hmFilter.l === ll && state.hmFilter.i === ii) state.hmFilter = null;
            else state.hmFilter = { l: ll, i: ii };
            renderAll();
          });
        })(l, i);
        grid.appendChild(cell);
      }
    }
    var corner = document.createElement('div');
    corner.className = 'hm-axis';
    grid.appendChild(corner);
    for (var c = 1; c <= 5; c++) {
      var ax = document.createElement('div');
      ax.className = 'hm-axis';
      ax.textContent = 'I' + c;
      grid.appendChild(ax);
    }
  }

  function openAssetDrawer(id) {
    var a = rawData.assets.filter(function (x) { return x.id === id; })[0];
    if (!a) return;
    var cascade = AIRiskEngine.getCascade(rawData.assets, id);
    var downstream = cascade.impactedIds.filter(function (x) { return x !== id; });
    var linkedRisks = rawData.risks.filter(function (r) { return (r.linkedAssets || []).indexOf(id) !== -1; });
    $('#drawerBody').innerHTML =
      '<span class="badge cobalt">' + esc(a.id) + ' · ' + esc(a.tier) + '</span>' +
      '<h2 style="margin:10px 0 6px;font-size:19px">' + esc(state.lang === 'ar' ? a.nameAr : a.nameEn) + '</h2>' +
      '<p style="color:#64748B;font-size:13px;margin:0 0 16px">' + esc(a.layer) + ' · Owner: ' + esc(a.owner) + '</p>' +
      '<div class="kpi-grid" style="grid-template-columns:repeat(2,1fr);gap:10px">' +
      '<div class="kpi-card"><div class="kpi-label">RTO Target / DRP</div><div class="kpi-val" style="font-size:20px">' + a.rtoTargetHrs + 'h / ' + a.currentDrpRtoHrs + 'h</div></div>' +
      '<div class="kpi-card"><div class="kpi-label">RPO Target / DRP</div><div class="kpi-val" style="font-size:20px">' + a.rpoTargetMins + 'm / ' + a.currentDrpRpoMins + 'm</div></div>' +
      '<div class="kpi-card"><div class="kpi-label">Downtime Impact</div><div class="kpi-val" style="font-size:20px">SAR ' + a.hourlyImpactSarK + 'K/h</div></div>' +
      '<div class="kpi-card"><div class="kpi-label">Last DRP Drill</div><div class="kpi-val" style="font-size:20px">' + a.drpTestedDaysAgo + 'd ago</div></div>' +
      '</div>' +
      '<p style="font-size:13px"><strong>Upstream Dependencies:</strong> ' + ((a.dependsOn && a.dependsOn.length) ? a.dependsOn.join(', ') : 'None (Root Layer)') + '</p>' +
      '<p style="font-size:13px"><strong>Downstream Cascade Blast (' + downstream.length + '):</strong> ' + (downstream.length ? downstream.join(', ') : 'None') + '</p>' +
      '<p style="font-size:13px"><strong>Linked ISO 31000 Risks (' + linkedRisks.length + '):</strong> ' + (linkedRisks.map(function (r) { return r.id; }).join(', ') || 'None') + '</p>';
    $('#assetDrawer').classList.add('open');
  }

  function renderFlashReport(model) {
    $('#flashContent').innerHTML =
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;border-bottom:2px solid #0B4A6F;padding-bottom:10px">' +
      '<div><strong>AI Risk, BIA &amp; CMDB Continuity Committee Pack</strong><br><span style="font-size:12px;color:#64748B">100% Synthetic KSA AI Center Dataset — ISO 31000 · ISO 22301 · CMDB</span></div>' +
      '<span class="badge cobalt">Readiness: ' + model.kpis.centerReadinessIndex + '/100</span></div>' +
      '<div class="kpi-grid" style="grid-template-columns:repeat(4,1fr);gap:10px;margin-bottom:14px">' +
      '<div class="kpi-card"><div class="kpi-label">CMDB Assets</div><div class="kpi-val" style="font-size:20px">' + model.kpis.totalAssets + '</div></div>' +
      '<div class="kpi-card"><div class="kpi-label">Tier-1 RTO Met</div><div class="kpi-val" style="font-size:20px">' + model.kpis.tier1RtoCompliancePct + '%</div></div>' +
      '<div class="kpi-card"><div class="kpi-label">High Risks</div><div class="kpi-val" style="font-size:20px">' + model.kpis.highResidualRiskCount + '</div></div>' +
      '<div class="kpi-card"><div class="kpi-label">Risk Cut</div><div class="kpi-val" style="font-size:20px">' + model.kpis.overallRiskReductionPct + '%</div></div></div>' +
      '<h3 style="font-size:14px;margin:10px 0 6px">Top 3 Immediate Risk Committee Actions</h3>' +
      '<ol style="margin:0 0 12px 18px;font-size:13px;line-height:1.55">' +
      '<li><strong>Primary GPU Inference Cluster (CMDB-10 · KRI-01 Red):</strong> Execute 35% warm-standby failover drill to cut current 2.9h DRP below 2.0h Tier-1 RTO target.</li>' +
      '<li><strong>HSM Key Vault (CMDB-04) &amp; Lakehouse (CMDB-06 · KRI-02 Red):</strong> Close >90-day DRP drill overdue backlog and enforce 15-min synchronous WAL replication.</li>' +
      '<li><strong>Identity/SSO Gateway (CMDB-01):</strong> Preserve 13-asset blast-radius protection by automating 30-day ACME certificate renewal and quarterly break-glass tests.</li>' +
      '</ol>';
  }

  function bindEvents() {
    $$('.tab-btn').forEach(function (b) {
      b.addEventListener('click', function () {
        state.tab = b.dataset.tab;
        $$('.tab-btn').forEach(function (x) { x.classList.toggle('active', x === b); });
        $$('.panel-view').forEach(function (p) { p.classList.toggle('active', p.id === 'tab-' + state.tab); });
        if (window.gsap && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
          window.gsap.fromTo('#tab-' + state.tab, { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: 0.25, ease: 'power2.out' });
        }
        renderAll();
      });
    });

    $('#langBtn').addEventListener('click', function () {
      state.lang = state.lang === 'en' ? 'ar' : 'en';
      renderAll();
    });

    $('#cmdbSearch').addEventListener('input', function (e) { state.cmdbSearch = e.target.value; renderAll(); });
    $('#cmdbLayer').addEventListener('change', function (e) { state.cmdbLayer = e.target.value; renderAll(); });
    $('#cmdbTier').addEventListener('change', function (e) { state.cmdbTier = e.target.value; renderAll(); });
    $('#cmdbTbody').addEventListener('click', function (e) {
      var tr = e.target.closest('tr[data-asset]');
      if (tr) {
        state.selectedAssetId = tr.dataset.asset;
        openAssetDrawer(tr.dataset.asset);
        renderAll();
      }
    });

    $('#simAsset').addEventListener('change', function (e) { state.simAssetId = e.target.value; renderAll(); });
    $('#simHours').addEventListener('input', function (e) { state.simHours = Number(e.target.value); renderAll(); });
    $('#simMode').addEventListener('change', function (e) { state.simMode = e.target.value; renderAll(); });
    $('#presetRow').addEventListener('click', function (e) {
      var btn = e.target.closest('button[data-preset]');
      if (!btn) return;
      var p = rawData.stressPresets.filter(function (x) { return x.id === btn.dataset.preset; })[0];
      if (!p) return;
      state.simAssetId = p.failedAssetId;
      state.simHours = p.outageHrs;
      state.simMode = p.drpMode;
      renderAll();
    });

    $('#btnInherent').addEventListener('click', function () {
      state.riskMode = 'inherent';
      state.hmFilter = null;
      $('#btnInherent').classList.add('active');
      $('#btnResidual').classList.remove('active');
      renderAll();
    });
    $('#btnResidual').addEventListener('click', function () {
      state.riskMode = 'residual';
      state.hmFilter = null;
      $('#btnResidual').classList.add('active');
      $('#btnInherent').classList.remove('active');
      renderAll();
    });
    $('#riskCategory').addEventListener('change', function (e) { state.riskCategory = e.target.value; renderAll(); });

    $('#closeDrawer').addEventListener('click', function () { $('#assetDrawer').classList.remove('open'); });
    $('#assetDrawer').addEventListener('click', function (e) { if (e.target === this) this.classList.remove('open'); });
    $('#flashBtn').addEventListener('click', function () { $('#flashModal').classList.add('open'); });
    $('#closeFlash').addEventListener('click', function () { $('#flashModal').classList.remove('open'); });
    $('#printFlash').addEventListener('click', function () { window.print(); });
  }

  fetch('data/ai_risk_cmdb.json')
    .then(function (r) { return r.json(); })
    .then(function (d) {
      rawData = d;
      bindEvents();
      renderAll();
    });
})();
