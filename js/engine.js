(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.AIRiskEngine = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  function evalKriRag(kri) {
    var v = Number(kri.currentValue);
    if (kri.direction === 'lower_better') {
      if (v <= kri.greenThreshold) return 'green';
      if (v < kri.redThreshold) return 'amber';
      return 'red';
    }
    if (v >= kri.greenThreshold) return 'green';
    if (v > kri.redThreshold) return 'amber';
    return 'red';
  }

  function buildDownstreamMap(assets) {
    var down = {};
    assets.forEach(function (a) { down[a.id] = []; });
    assets.forEach(function (a) {
      (a.dependsOn || []).forEach(function (parentId) {
        if (down[parentId]) down[parentId].push(a.id);
      });
    });
    return down;
  }

  function detectCycles(assets) {
    var inDeg = {};
    var adj = {};
    assets.forEach(function (a) {
      inDeg[a.id] = (a.dependsOn || []).length;
      adj[a.id] = [];
    });
    assets.forEach(function (a) {
      (a.dependsOn || []).forEach(function (p) {
        if (adj[p]) adj[p].push(a.id);
      });
    });
    var q = Object.keys(inDeg).filter(function (id) { return inDeg[id] === 0; });
    var visited = 0;
    while (q.length) {
      var cur = q.shift();
      visited += 1;
      (adj[cur] || []).forEach(function (nxt) {
        inDeg[nxt] -= 1;
        if (inDeg[nxt] === 0) q.push(nxt);
      });
    }
    return visited !== assets.length;
  }

  function getCascade(assets, startId) {
    var down = buildDownstreamMap(assets);
    var assetMap = {};
    assets.forEach(function (a) { assetMap[a.id] = a; });
    if (!assetMap[startId]) return { root: null, hops: {}, impactedIds: [] };

    var hops = {};
    hops[startId] = 0;
    var queue = [startId];
    var impactedIds = [startId];

    while (queue.length) {
      var cur = queue.shift();
      (down[cur] || []).forEach(function (nxt) {
        if (hops[nxt] === undefined) {
          hops[nxt] = hops[cur] + 1;
          impactedIds.push(nxt);
          queue.push(nxt);
        }
      });
    }
    return {
      root: assetMap[startId],
      hops: hops,
      impactedIds: impactedIds,
      downstreamMap: down
    };
  }

  function computeModel(rawData, simInput) {
    var data = rawData || {};
    var assets = data.assets || [];
    var risks = data.risks || [];
    var kris = data.kris || [];
    var layers = data.layers || [];
    var sim = simInput || { failedAssetId: 'CMDB-10', outageHrs: 4, drpMode: 'degraded' };

    var assetMap = {};
    assets.forEach(function (a) { assetMap[a.id] = a; });

    // CMDB Tier & RTO/RPO Compliance
    var tier1 = assets.filter(function (a) { return a.tier.indexOf('Tier 1') === 0; });
    var tier1RtoMet = tier1.filter(function (a) { return a.currentDrpRtoHrs <= a.rtoTargetHrs; }).length;
    var allRtoMet = assets.filter(function (a) { return a.currentDrpRtoHrs <= a.rtoTargetHrs; }).length;
    var allRpoMet = assets.filter(function (a) { return a.currentDrpRpoMins <= a.rpoTargetMins; }).length;
    var staleTests = assets.filter(function (a) { return a.drpTestedDaysAgo > 90; });
    var avgResilience = assets.length
      ? assets.reduce(function (s, a) { return s + a.resilienceScore; }, 0) / assets.length
      : 0;

    var layerStats = layers.map(function (lay) {
      var items = assets.filter(function (a) { return a.layer === lay.id; });
      var avg = items.length ? items.reduce(function (s, a) { return s + a.resilienceScore; }, 0) / items.length : 0;
      var compliant = items.filter(function (a) {
        return a.currentDrpRtoHrs <= a.rtoTargetHrs && a.drpTestedDaysAgo <= 90;
      }).length;
      return {
        id: lay.id,
        nameEn: lay.nameEn,
        nameAr: lay.nameAr,
        count: items.length,
        avgResilience: Number(avg.toFixed(1)),
        compliantCount: compliant,
        totalHourlyImpactSarK: items.reduce(function (s, a) { return s + a.hourlyImpactSarK; }, 0)
      };
    });

    // Risk Register & 5x5 Heatmap
    var enrichedRisks = risks.map(function (r) {
      var inhScore = r.inherentL * r.inherentI;
      var resScore = r.residualL * r.residualI;
      return Object.assign({}, r, {
        inherentScore: inhScore,
        residualScore: resScore,
        riskReductionPct: inhScore ? Number((((inhScore - resScore) / inhScore) * 100).toFixed(1)) : 0,
        residualBand: resScore >= 12 ? 'high' : resScore >= 6 ? 'medium' : 'low',
        inherentBand: inhScore >= 12 ? 'high' : inhScore >= 6 ? 'medium' : 'low'
      });
    });

    var highResidualRisks = enrichedRisks.filter(function (r) { return r.residualScore >= 12; });
    var totalInh = enrichedRisks.reduce(function (s, r) { return s + r.inherentScore; }, 0);
    var totalRes = enrichedRisks.reduce(function (s, r) { return s + r.residualScore; }, 0);
    var overallRiskReductionPct = totalInh ? Number((((totalInh - totalRes) / totalInh) * 100).toFixed(1)) : 0;

    // KRIs
    var enrichedKris = kris.map(function (k) {
      return Object.assign({}, k, { rag: evalKriRag(k) });
    });
    var redKris = enrichedKris.filter(function (k) { return k.rag === 'red'; }).length;
    var amberKris = enrichedKris.filter(function (k) { return k.rag === 'amber'; }).length;
    var greenKris = enrichedKris.filter(function (k) { return k.rag === 'green'; }).length;

    // Interactive BIA & DRP Failover Simulator
    var failId = assetMap[sim.failedAssetId] ? sim.failedAssetId : (assets[0] ? assets[0].id : '');
    var outageHrs = Math.max(0, Math.min(24, Number(sim.outageHrs || 0)));
    var drpMode = sim.drpMode || 'degraded';
    // Failover damping factor on effective blast duration / recovery attenuation
    var modeFactor = drpMode === 'full' ? 0.35 : drpMode === 'degraded' ? 0.72 : 1.0;

    var cascade = getCascade(assets, failId);
    var impactedAssets = cascade.impactedIds.map(function (id) {
      var a = assetMap[id];
      var hop = cascade.hops[id];
      var hopWeight = hop === 0 ? 1.0 : Math.max(0.45, 1 - hop * 0.22);
      var effectiveHours = Number((outageHrs * modeFactor * hopWeight).toFixed(2));
      var rtoBreach = outageHrs > a.rtoTargetHrs && drpMode !== 'full';
      var lossSarK = Number((a.hourlyImpactSarK * effectiveHours).toFixed(1));
      return Object.assign({}, a, {
        hop: hop,
        effectiveHours: effectiveHours,
        rtoBreach: rtoBreach,
        lossSarK: lossSarK
      });
    });

    var totalLossSarK = Number(impactedAssets.reduce(function (s, a) { return s + a.lossSarK; }, 0).toFixed(1));
    var breachedCount = impactedAssets.filter(function (a) { return a.rtoBreach; }).length;
    var hourlyCurve = [];
    for (var h = 1; h <= Math.max(1, Math.round(outageHrs)); h++) {
      var cum = Number(impactedAssets.reduce(function (s, a) {
        var hopWeight = a.hop === 0 ? 1.0 : Math.max(0.45, 1 - a.hop * 0.22);
        return s + a.hourlyImpactSarK * h * modeFactor * hopWeight;
      }, 0).toFixed(1));
      hourlyCurve.push({ hour: h, lossSarK: cum });
    }

    var triggeredRisks = enrichedRisks.filter(function (r) {
      return (r.linkedAssets || []).some(function (id) { return cascade.hops[id] !== undefined; });
    });

    var centerReadinessIndex = Number((
      avgResilience * 0.6 +
      (tier1.length ? (tier1RtoMet / tier1.length) * 100 * 0.25 : 25) +
      (kris.length ? (greenKris / kris.length) * 100 * 0.15 : 15)
    ).toFixed(1));

    return {
      kpis: {
        totalAssets: assets.length,
        tier1Count: tier1.length,
        tier1RtoMet: tier1RtoMet,
        tier1RtoCompliancePct: tier1.length ? Number(((tier1RtoMet / tier1.length) * 100).toFixed(1)) : 100,
        allRtoMet: allRtoMet,
        allRpoMet: allRpoMet,
        staleDrpTestCount: staleTests.length,
        staleAssetIds: staleTests.map(function (a) { return a.id; }),
        avgResilience: Number(avgResilience.toFixed(1)),
        centerReadinessIndex: centerReadinessIndex,
        totalRisks: enrichedRisks.length,
        highResidualRiskCount: highResidualRisks.length,
        overallRiskReductionPct: overallRiskReductionPct,
        redKris: redKris,
        amberKris: amberKris,
        greenKris: greenKris
      },
      layerStats: layerStats,
      assets: assets,
      risks: enrichedRisks,
      kris: enrichedKris,
      simulation: {
        failedAssetId: failId,
        rootAsset: cascade.root,
        outageHrs: outageHrs,
        drpMode: drpMode,
        modeFactor: modeFactor,
        impactedCount: impactedAssets.length,
        downstreamCount: Math.max(0, impactedAssets.length - 1),
        breachedCount: breachedCount,
        totalLossSarK: totalLossSarK,
        totalLossSarM: Number((totalLossSarK / 1000).toFixed(2)),
        impactedAssets: impactedAssets,
        hourlyCurve: hourlyCurve,
        triggeredRisks: triggeredRisks
      }
    };
  }

  return {
    computeModel: computeModel,
    detectCycles: detectCycles,
    getCascade: getCascade,
    evalKriRag: evalKriRag
  };
});
