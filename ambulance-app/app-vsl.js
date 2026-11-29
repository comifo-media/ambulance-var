/* ---- Calculateur VSL : tarifs SEFI 2025 (T-012 B, à compter du 1er octobre 2025) ---- */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var r2 = function (x) { return Math.round((x + Number.EPSILON) * 100) / 100; };
  var nf = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' });
  var fmt = function (x) { return nf.format(r2(x)); };
  var num = function (x) { var v = parseFloat(String(x).replace(',', '.')); return isFinite(v) && v > 0 ? v : 0; };
  var esc = function (s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };

  // Tarifs VSL SEFI 2025 (T-012 B). Forfait 15,75 € pour les deux zones (consigne de la mission).
  var FORFAIT_ZONE = { dep: 15.75, toulon: 15.75 };
  var KM_INCL = 3;          // km inclus dans le forfait
  var KM_RATE = 1.10;       // tarif kilométrique majoré SEFI, au-delà des 3 km inclus (non majoré)
  var VTC_0_7 = 8.54;       // valorisation trajet court, 0 à 7 km
  var VTC = { 8: 7.68, 9: 7.03, 10: 6.35, 11: 5.22, 12: 4.62, 13: 4.01, 14: 3.41, 15: 2.80, 16: 2.07, 17: 1.50, 18: 0.91 };
  var COEF = { normal: 0, we: 0.25, nuit: 0.5 };   // majorations sur forfait + valorisation
  var ABAT = { 1: 0, 2: 0.15, 3: 0.33 };          // abattement transport simultané, sur le montant de chaque facture
  var SUPP_PORT = 19.07;    // port / gare / aéroport (hors abattement)
  var SUPP_FAUTEUIL = 30;   // patient en fauteuil roulant, par trajet (hors abattement)

  function vtc(km) {
    if (km <= 0 || km > 18) return 0;
    if (km <= 7) return VTC_0_7;
    return VTC[km];
  }

  // Calcul pur (sans DOM). o = { km, zone, period, patients, peage, port, fauteuil }
  function calc(o) {
    var km = Math.ceil(o.km);                       // un km entamé est un km dû
    var forfait = FORFAIT_ZONE[o.zone] || FORFAIT_ZONE.dep;
    var v = vtc(km);
    var sousTotal = r2(forfait + v);
    var coef = COEF[o.period] || 0;
    var majo = r2(sousTotal * coef);
    var kmSup = Math.max(0, km - KM_INCL);
    var kmAmt = r2(kmSup * KM_RATE);
    var brut = r2(sousTotal + majo + kmAmt);         // total brut avant abattement, par patient
    var n = ABAT[o.patients] !== undefined ? o.patients : 1;
    var abatPct = ABAT[n];
    var abat = r2(brut * abatPct);
    var net = r2(brut - abat);
    var supp = r2((o.port ? SUPP_PORT : 0) + (o.fauteuil ? SUPP_FAUTEUIL : 0));
    var perPatient = r2(net + supp);
    var peage = r2(o.peage || 0);
    var vehicle = r2(perPatient * n + peage);
    return {
      km: km, kmSup: kmSup, kmAmt: kmAmt, forfait: forfait, vtc: v, sousTotal: sousTotal,
      coef: coef, majo: majo, brut: brut, n: n, abatPct: abatPct, abat: abat, net: net,
      supp: supp, perPatient: perPatient, peage: peage, vehicle: vehicle
    };
  }

  function radio(name) {
    var r = document.querySelector('input[name="' + name + '"]:checked');
    return r ? r.value : '';
  }

  function rows(o, d) {
    var zoneLbl = o.zone === 'dep' ? 'départemental' : 'agglomération Grand Toulon';
    var out = [];
    out.push(['Forfait ' + zoneLbl + ' (3 km inclus)', d.forfait]);
    if (d.vtc > 0) out.push(['Valorisation trajet court (' + d.km + ' km)', d.vtc]);
    if (d.coef > 0) {
      out.push(['Sous-total forfait + valorisation', d.sousTotal, 'sub']);
      var lab = o.period === 'nuit' ? 'Majoration nuit 20h - 8h (+50 %)' : 'Majoration samedi après-midi / dimanche / férié (+25 %)';
      out.push([lab, d.majo]);
    }
    if (d.kmSup > 0) out.push(['Kilomètres au-delà de 3 km (' + d.kmSup + ' km x 1,10 €, non majorés)', d.kmAmt]);
    out.push(['Total brut avant abattement (par patient)', d.brut, 'sub']);
    if (d.abatPct > 0) {
      out.push(['Abattement -' + Math.round(d.abatPct * 100) + ' % (' + d.n + ' patients simultanés)', -d.abat, 'abat']);
      out.push(['Net après abattement (par patient)', d.net, 'sub']);
    }
    if (d.supp > 0) out.push(['Suppléments par patient (hors abattement)', d.supp]);
    if (d.peage > 0) out.push(['Péages (hors abattement)', d.peage]);
    return out;
  }

  function tableHtml(list) {
    return list.map(function (r) {
      var cls = r[2] === 'sub' ? 'sub' : (r[2] === 'abat' ? 'vtc' : '');
      return '<tr class="' + cls + '"><td>' + esc(r[0]) + '</td><td class="n">' + fmt(r[1]) + '</td></tr>';
    }).join('');
  }

  function render() {
    var o = {
      km: num($('vslKm').value),
      zone: radio('vslZone') || 'dep',
      period: radio('vslPeriod') || 'normal',
      patients: parseInt(radio('vslPatients'), 10) || 1,
      peage: num($('vslPeage').value),
      port: $('vslPort').checked,
      fauteuil: $('vslFauteuil').checked
    };
    var d = calc(o);
    $('vslDetail').innerHTML = tableHtml(rows(o, d));
    $('vslPerPatient').textContent = fmt(d.perPatient);
    var box = $('vslVehicleBox');
    if (d.n > 1) {
      box.style.display = 'flex';
      $('vslVehicleLbl').textContent = d.n + ' patients x ' + fmt(d.perPatient) + (d.peage > 0 ? ' + péages' : '');
      $('vslVehicle').textContent = fmt(d.vehicle);
    } else {
      box.style.display = 'none';
    }
    $('vslTotalLbl').textContent = d.n > 1 ? 'Prix par patient' : 'Total à facturer';
    $('vslTotal').textContent = fmt(d.n > 1 ? d.perPatient : d.vehicle);
  }

  // Référentiel kilométrique : remplit le forfait et les km si le trajet est connu
  var R = window.REF;
  var kmManual = false;

  function setZone(z) {
    var r = document.querySelector('input[name="vslZone"][value="' + z + '"]');
    if (r) r.checked = true;
  }

  function onRoute() {
    var a = $('vslDep').value.trim(), b = $('vslArr').value.trim(), hint = $('vslKmHint');
    if (!R) return;
    if (!a || !b) { hint.textContent = ''; return; }
    if (R.norm(a) === R.norm(b)) { hint.textContent = 'Même commune au départ et à l\'arrivée : saisissez le kilométrage.'; return; }
    var f = R.forfaitFor(a, b);
    if (f) setZone(f);
    var d = R.distance(a, b);
    if (d !== null) {
      if (!kmManual || $('vslKm').value === '') { $('vslKm').value = String(d); kmManual = false; }
      hint.textContent = 'Distance référentiel : ' + d + ' km (modifiable).';
    } else {
      hint.textContent = 'Trajet absent du référentiel : saisissez les km.';
    }
  }

  function fillPlaces() {
    if (!R || !$('vslPlaces')) return;
    $('vslPlaces').innerHTML = R.suggestions().map(function (p) { return '<option value="' + esc(p) + '"></option>'; }).join('');
  }

  var root = $('view-vsl');
  if (!root) return;
  fillPlaces();

  root.addEventListener('input', function (e) {
    var id = e.target.id;
    if (id === 'vslDep' || id === 'vslArr') onRoute();
    if (id === 'vslKm' && e.isTrusted) kmManual = true;
    render();
  });
  root.addEventListener('change', function (e) {
    if (e.target.id === 'vslDep' || e.target.id === 'vslArr') onRoute();
    render();
  });

  $('vslReset').addEventListener('click', function () {
    if (!confirm('Réinitialiser le calcul VSL ?')) return;
    ['vslDep', 'vslArr', 'vslKm', 'vslPeage'].forEach(function (id) { $(id).value = ''; });
    $('vslKmHint').textContent = '';
    kmManual = false;
    setZone('dep');
    document.querySelector('input[name="vslPeriod"][value="normal"]').checked = true;
    document.querySelector('input[name="vslPatients"][value="1"]').checked = true;
    $('vslPort').checked = false;
    $('vslFauteuil').checked = false;
    render();
  });

  render();
})();
