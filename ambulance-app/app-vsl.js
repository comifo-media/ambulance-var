/* ---- Calculateur VSL : tarifs SEFI 2025. Calcul POUR UN PATIENT : son trajet, ses km, son forfait, son abattement. ---- */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var r2 = function (x) { return Math.round((x + Number.EPSILON) * 100) / 100; };
  var nf = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' });
  var fmt = function (x) { return nf.format(r2(x)); };
  var num = function (x) { var v = parseFloat(String(x).replace(',', '.')); return isFinite(v) && v > 0 ? v : 0; };
  var esc = function (s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };

  // Tarifs VSL SEFI 2025 (valeurs transmises pour la mission).
  var FORFAIT = 15.75;      // forfait de base, identique pour l'agglo Grand Toulon et le départemental
  var KM_INCL = 3;          // km inclus dans le forfait (validé : Toulon -> Hyères 20 km = 15,75 + 17 x 1,10 = 34,45)
  var KM_RATE = 1.10;       // tarif kilométrique au-delà des km inclus (non majoré)
  var VTC_0_7 = 8.54;       // valorisation trajet court, 0 à 7 km
  var VTC = { 8: 7.68, 9: 7.03, 10: 6.35, 11: 5.22, 12: 4.62, 13: 4.01, 14: 3.41, 15: 2.80, 16: 2.07, 17: 1.50, 18: 0.91 };
  var COEF = { normal: 0, we: 0.25, nuit: 0.5 };   // majorations sur forfait + valorisation trajet court
  var ABAT = { 1: 0, 2: 0.15, 3: 0.33 };          // abattement transport partagé, selon le nombre de patients dans le véhicule

  function vtc(km) {
    if (km <= 0 || km > 18) return 0;
    if (km <= 7) return VTC_0_7;
    return VTC[km];
  }

  // Calcul pour UN patient. o = { km, zone, period, patients, peage, supp }
  function calc(o) {
    var km = Math.ceil(o.km);                        // un km entamé est un km dû
    var v = vtc(km);
    var sousTotal = r2(FORFAIT + v);
    var coef = COEF[o.period] || 0;
    var majo = r2(sousTotal * coef);
    var kmSup = Math.max(0, km - KM_INCL);
    var kmAmt = r2(kmSup * KM_RATE);
    var brut = r2(sousTotal + majo + kmAmt);          // total brut du trajet de ce patient
    var n = ABAT[o.patients] !== undefined ? o.patients : 1;
    var abatPct = ABAT[n];
    var abat = r2(brut * abatPct);
    var net = r2(brut - abat);
    var supp = r2(o.supp || 0);                       // suppléments de ce patient, hors abattement
    var peage = r2(o.peage || 0);                     // péages de ce trajet, hors abattement
    var total = r2(net + supp + peage);               // net à facturer / régler pour ce patient
    return {
      km: km, kmSup: kmSup, kmAmt: kmAmt, forfait: FORFAIT, vtc: v, sousTotal: sousTotal,
      coef: coef, majo: majo, brut: brut, n: n, abatPct: abatPct, abat: abat, net: net,
      supp: supp, peage: peage, total: total
    };
  }

  function radio(name) {
    var r = document.querySelector('input[name="' + name + '"]:checked');
    return r ? r.value : '';
  }

  function rows(o, d) {
    var zoneLbl = o.zone === 'dep' ? 'départemental' : 'agglomération Grand Toulon';
    var out = [];
    out.push(['Forfait de base ' + zoneLbl, d.forfait]);
    if (d.vtc > 0) out.push(['Valorisation trajet court (' + d.km + ' km)', d.vtc]);
    if (d.coef > 0) {
      out.push(['Sous-total forfait + valorisation', d.sousTotal, 'sub']);
      var lab = o.period === 'nuit' ? 'Majoration nuit 20h - 8h (+50 %)' : 'Majoration samedi après-midi / dimanche / férié (+25 %)';
      out.push([lab, d.majo]);
    }
    if (d.kmSup > 0) out.push(['Kilomètres au-delà de ' + KM_INCL + ' km (' + d.kmSup + ' km x 1,10 €, non majorés)', d.kmAmt]);
    out.push(['Total brut (trajet du patient)', d.brut, 'sub']);
    if (d.abatPct > 0) {
      out.push(['Abattement transport partagé (' + d.n + ' patients dans le véhicule : -' + Math.round(d.abatPct * 100) + '%)', -d.abat, 'abat']);
      out.push(['Net après abattement', d.net, 'sub']);
    }
    if (d.supp > 0) out.push(['Suppléments de ce patient (hors abattement)', d.supp]);
    if (d.peage > 0) out.push(['Péages de ce trajet (hors abattement)', d.peage]);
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
      supp: num($('vslSupp').value)
    };
    var d = calc(o);
    $('vslDetail').innerHTML = tableHtml(rows(o, d));
    $('vslTotal').textContent = fmt(d.total);
  }

  // Référentiel kilométrique : même comportement que la section Ambulance (km auto en jaune, modifiable)
  var R = window.REF;
  var km = $('vslKm'), hint = $('vslKmHint');
  var kmAuto = false;

  function setAuto(on) {
    kmAuto = on;
    km.classList.toggle('autoKm', on);
  }

  function setZone(z) {
    var r = document.querySelector('input[name="vslZone"][value="' + z + '"]');
    if (r) r.checked = true;
  }

  function onRoute() {
    if (!R) return;
    var a = $('vslDep').value.trim(), b = $('vslArr').value.trim();
    if (!a || !b) {
      if (kmAuto) km.value = '';
      setAuto(false);
      hint.textContent = '';
      return;
    }
    if (R.norm(a) === R.norm(b)) {
      if (kmAuto) km.value = '';
      setAuto(false);
      hint.textContent = 'Même commune au départ et à l\'arrivée : saisissez le kilométrage.';
      return;
    }
    var f = R.forfaitFor(a, b);
    var label = f === 'toulon' ? 'Agglo Grand Toulon' : 'Départemental';
    if (f) setZone(f);
    var d = R.distance(a, b);
    if (d !== null) {
      if (km.value === '' || kmAuto) {
        km.value = String(d);
        setAuto(true);
        hint.innerHTML = '<span class="kmAutoNote">Kilométrage pré-rempli automatiquement depuis le référentiel.</span><br>Forfait ' + esc(label) + ' suggéré.';
      } else {
        setAuto(false);
        hint.textContent = 'Distance référentiel ' + d + ' km (' + a + ' → ' + b + ') non appliquée : kilométrage déjà saisi à la main. Forfait ' + label + ' suggéré.';
      }
    } else {
      if (kmAuto) km.value = '';
      setAuto(false);
      hint.textContent = 'Trajet absent du référentiel : saisissez les km à la main. Forfait ' + label + ' suggéré (modifiable).';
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
    if (id === 'vslKm') setAuto(false); // saisie manuelle : la valeur n'est plus automatique
    render();
  });
  root.addEventListener('change', function (e) {
    if (e.target.id === 'vslDep' || e.target.id === 'vslArr') onRoute();
    render();
  });

  $('vslReset').addEventListener('click', function () {
    if (!confirm('Réinitialiser le calcul VSL ?')) return;
    ['vslDep', 'vslArr', 'vslKm', 'vslPeage', 'vslSupp'].forEach(function (id) { $(id).value = ''; });
    setAuto(false);
    hint.textContent = '';
    setZone('dep');
    document.querySelector('input[name="vslPeriod"][value="normal"]').checked = true;
    document.querySelector('input[name="vslPatients"][value="1"]').checked = true;
    render();
  });

  render();
})();
