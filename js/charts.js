(function (root) {
  'use strict';

  function ns(tag, attrs, parent) {
    var el = document.createElementNS('http://www.w3.org/2000/svg', tag);
    Object.keys(attrs || {}).forEach(function (k) { el.setAttribute(k, attrs[k]); });
    if (parent) parent.appendChild(el);
    return el;
  }

  function renderCmdbGraph(svgEl, assets, layers, selectedId, impactedMap, lang, onSelect) {
    svgEl.innerHTML = '';
    svgEl.setAttribute('viewBox', '0 0 1120 440');

    var layerIdx = {};
    layers.forEach(function (l, idx) { layerIdx[l.id] = idx; });
    var colBuckets = [[], [], [], []];
    assets.forEach(function (a) {
      var ci = layerIdx[a.layer] || 0;
      colBuckets[ci].push(a);
    });

    var pos = {};
    var colX = [130, 410, 690, 970];
    colBuckets.forEach(function (list, ci) {
      var topPad = 68;
      var avail = 350;
      var step = list.length > 1 ? avail / (list.length - 1) : 0;
      list.forEach(function (a, ri) {
        var y = list.length === 1 ? 240 : topPad + ri * step;
        pos[a.id] = { x: colX[ci], y: y, asset: a };
      });
    });

    // Column headers
    layers.forEach(function (l, ci) {
      ns('rect', { x: colX[ci] - 102, y: 12, width: 204, height: 28, rx: 8, fill: '#F1F5F9', stroke: '#CBD5E1' }, svgEl);
      var t = ns('text', { x: colX[ci], y: 30, 'text-anchor': 'middle', 'font-size': '11.5', 'font-weight': '700', fill: '#0F172A' }, svgEl);
      t.textContent = lang === 'ar' ? l.nameAr : l.nameEn;
    });

    // Dependency edges
    var edgeGroup = ns('g', {}, svgEl);
    assets.forEach(function (a) {
      var to = pos[a.id];
      (a.dependsOn || []).forEach(function (pid) {
        var fr = pos[pid];
        if (!fr || !to) return;
        var activeEdge = impactedMap[pid] !== undefined && impactedMap[a.id] !== undefined;
        var midX = (fr.x + to.x) / 2;
        ns('path', {
          d: 'M' + (fr.x + 86) + ',' + fr.y + ' C' + midX + ',' + fr.y + ' ' + midX + ',' + to.y + ' ' + (to.x - 86) + ',' + to.y,
          fill: 'none',
          stroke: activeEdge ? '#DC2626' : '#CBD5E1',
          'stroke-width': activeEdge ? '2.4' : '1.3',
          'stroke-opacity': activeEdge ? '0.95' : '0.65'
        }, edgeGroup);
      });
    });

    // Asset nodes
    var nodeGroup = ns('g', {}, svgEl);
    assets.forEach(function (a) {
      var p = pos[a.id];
      var isRoot = a.id === selectedId;
      var isCascade = impactedMap[a.id] !== undefined && !isRoot;
      var isRtoGap = a.currentDrpRtoHrs > a.rtoTargetHrs;
      var fill = isRoot ? '#DC2626' : isCascade ? '#FEF3C7' : '#FFFFFF';
      var stroke = isRoot ? '#991B1B' : isCascade ? '#D97706' : isRtoGap ? '#DC2626' : '#0B4A6F';
      var textColor = isRoot ? '#FFFFFF' : '#0F172A';
      var subColor = isRoot ? '#FEE2E2' : '#475569';

      var g = ns('g', { style: 'cursor:pointer' }, nodeGroup);
      ns('rect', {
        x: p.x - 86, y: p.y - 24, width: 172, height: 48, rx: 10,
        fill: fill, stroke: stroke, 'stroke-width': isRoot || isCascade ? '2.2' : '1.4'
      }, g);

      var t1 = ns('text', { x: p.x - 74, y: p.y - 5, 'font-size': '10.5', 'font-weight': '700', fill: textColor }, g);
      t1.textContent = a.id + ' · ' + (a.tier.indexOf('Tier 1') === 0 ? 'T1' : a.tier.indexOf('Tier 2') === 0 ? 'T2' : 'T3');

      var rawName = lang === 'ar' ? a.nameAr : a.nameEn;
      var shortName = rawName.length > 23 ? rawName.slice(0, 21) + '…' : rawName;
      var t2 = ns('text', { x: p.x - 74, y: p.y + 12, 'font-size': '10.5', 'font-weight': '600', fill: subColor }, g);
      t2.textContent = shortName;

      g.addEventListener('click', function () {
        if (onSelect) onSelect(a.id);
      });
    });
  }

  function renderLossCurve(svgEl, curve, lang) {
    svgEl.innerHTML = '';
    svgEl.setAttribute('viewBox', '0 0 640 240');
    var padL = 56, padR = 20, padT = 20, padB = 34;
    var w = 640 - padL - padR, h = 240 - padT - padB;
    var maxVal = Math.max(500, curve.reduce(function (m, d) { return Math.max(m, d.lossSarK); }, 0) * 1.12);

    // Axes & grid
    for (var g = 0; g <= 4; g++) {
      var gy = padT + h - (h * g / 4);
      ns('line', { x1: padL, x2: padL + w, y1: gy, y2: gy, stroke: '#E2E8F0', 'stroke-width': '1' }, svgEl);
      var lbl = ns('text', { x: padL - 8, y: gy + 4, 'text-anchor': 'end', 'font-size': '10.5', fill: '#64748B' }, svgEl);
      lbl.textContent = Math.round(maxVal * g / 4) + 'K';
    }

    var n = curve.length;
    var bw = Math.max(10, (w / Math.max(1, n)) * 0.62);
    curve.forEach(function (pt, idx) {
      var cx = padL + (w * (idx + 0.5) / Math.max(1, n));
      var bh = (pt.lossSarK / maxVal) * h;
      var by = padT + h - bh;
      ns('rect', {
        x: cx - bw / 2, y: by, width: bw, height: bh, rx: 4,
        fill: idx === n - 1 ? '#DC2626' : '#0B4A6F', opacity: idx === n - 1 ? '0.92' : '0.78'
      }, svgEl);
      if (n <= 12 || idx % 2 === 0 || idx === n - 1) {
        var xl = ns('text', { x: cx, y: padT + h + 18, 'text-anchor': 'middle', 'font-size': '10.5', fill: '#475569' }, svgEl);
        xl.textContent = pt.hour + (lang === 'ar' ? 'س' : 'h');
      }
    });

    var unitLbl = ns('text', { x: padL, y: 12, 'font-size': '10.5', 'font-weight': '600', fill: '#475569' }, svgEl);
    unitLbl.textContent = lang === 'ar' ? 'الخسارة التراكمية (ألف ريال)' : 'Cumulative Loss (SAR Thousands)';
  }

  root.RiskCharts = {
    renderCmdbGraph: renderCmdbGraph,
    renderLossCurve: renderLossCurve
  };
})(typeof self !== 'undefined' ? self : this);
