/* ---- Calculateur VSL : tarifs SEFI 2025. Calcul POUR UN PATIENT : son trajet, ses km, son forfait, ses suppléments, son abattement. ---- */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var r2 = function (x) { return Math.round((x + Number.EPSILON) * 100) / 100; };
  var nf = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' });
  var fmt = function (x) { return nf.format(r2(x)); };
  var num = function (x) { var v = parseFloat(String(x).replace(',', '.')); return isFinite(v) && v > 0 ? v : 0; };
  var esc = function (s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var fkm = function (x) { return (Math.round(x * 10) / 10).toString().replace('.', ','); };
  var fmtNum = function (x) { return r2(x).toFixed(2).replace('.', ','); };

  // Tarifs VSL SEFI 2025 (Majoré SEFI).
  var FORFAIT = 15.75;      // forfait de base, départemental et agglomération
  var KM_INCL = 3;          // km inclus dans le forfait (contrôlé : Toulon -> Hyères 20 km = 15,75 + 17 x 1,10 = 34,45)
  var KM_RATE = 1.10;       // tarif kilométrique au-delà des km inclus (majoré avec le forfait et le trajet court)
  var VTC_0_7 = 8.54;       // valorisation trajet court, 0 à 7 km
  var VTC = { 8: 7.68, 9: 7.03, 10: 6.35, 11: 5.22, 12: 4.62, 13: 4.01, 14: 3.41, 15: 2.80, 16: 2.07, 17: 1.50, 18: 0.91 };
  var COEF = { normal: 0, we: 0.25, nuit: 0.5 };   // majorations appliquées sur la somme [forfait + KM + VTC]
  var ABAT = { 1: 0, 2: 0.15, 3: 0.33 };          // abattement sur transport simultané, sur toute la facture du patient sauf péages
  var SUPP = { port: 19.07, fauteuil: 30 };        // suppléments remboursables VSL, non cumulables, non soumis à majoration

  var tolls = [];                                   // péages du trajet (hors abattement)
  var waitCount = 0;
  var bagsCount = 0;
  var detourCount = 0;

  function vtc(km) {
    if (km <= 0 || km > 18) return 0;
    if (km <= 7) return VTC_0_7;
    return VTC[km];
  }

  // Un kilométrage unique : le kilomètre entamé est dû. Il sert aux km facturés
  // (après déduction des 3 km inclus) ET à la tranche de valorisation trajet court.
  // L'abattement porte uniquement sur le tarif conventionnel du trajet (forfait + KM + VTC et majorations). Suppléments, prestations libres et péages restent hors abattement.
  function calc(o) {
    var km = Math.ceil(o.km);
    var v = vtc(km);
    var kmSup = Math.max(0, km - KM_INCL);
    var kmAmt = r2(kmSup * KM_RATE);
    var sousTotal = r2(FORFAIT + kmAmt + v);
    var coef = COEF[o.period] || 0;
    var majo = r2(sousTotal * coef);
    var brut = r2(sousTotal + majo);
    var supp = r2(o.supp || 0);
    var base = brut;
    var n = ABAT[o.patients] !== undefined ? o.patients : 1;
    var abatPct = ABAT[n];
    var abat = r2(base * abatPct);
    var net = r2(base - abat);
    var peage = r2(o.peage || 0);
    var extras = o.extras || {};
    var attente = r2((extras.attente || 0) * 25);
    var bagages = r2((extras.bagages || 0) * 2);
    var detourKm = Math.ceil(extras.detourKm || 0);
    var detourBase = r2(detourKm * 1.10);
    var detourMajo = r2(detourBase * coef);
    var detour = r2(detourBase + detourMajo);
    var deplacementBase = extras.deplacement ? 30 : 0;
    var deplacementMajo = r2(deplacementBase * coef);
    var deplacement = r2(deplacementBase + deplacementMajo);
    var prestationsLibres = r2(attente + bagages + detour + deplacement);
    var total = r2(net + supp + peage + prestationsLibres);
    return {
      km: km, vtc: v, kmSup: kmSup, kmAmt: kmAmt, sousTotal: sousTotal, coef: coef, majo: majo,
      brut: brut, supp: supp, base: base, n: n, abatPct: abatPct, abat: abat, net: net, peage: peage,
      attente: attente, bagages: bagages, detourKm: detourKm, detourBase: detourBase,
      detourMajo: detourMajo, detour: detour, deplacementBase: deplacementBase,
      deplacementMajo: deplacementMajo, deplacement: deplacement, prestationsLibres: prestationsLibres, total: total
    };
  }

  function radio(name) {
    var r = document.querySelector('input[name="' + name + '"]:checked');
    return r ? r.value : '';
  }
  function isChecked(id) { var e = $(id); return !!(e && e.checked); }
  function tollSum() {
    return r2(tolls.reduce(function (s, x) { return s + x; }, 0));
  }

  function rows(o, d) {
    var zoneLbl = o.zone === 'dep' ? 'départemental' : 'agglomération Grand Toulon';
    var out = [];
    // 1. Forfait
    out.push(['Forfait de base ' + zoneLbl, FORFAIT]);
    // 2. Km facturés (avant majoration) : Total - 3, prix dans le libellé, colonne montant vide
    if (d.kmSup > 0) out.push(['Km facturés (Total - ' + KM_INCL + ') : ' + fkm(d.kmSup) + ' km × ' + fmtNum(KM_RATE) + ' € = ' + fmtNum(d.kmAmt) + ' €', d.kmAmt, 'km']);
    // 3. Valorisation Trajet Court (avant majoration) : titre de ligne, puis sous-ligne VTC avec prix affiché une seule fois
    if (d.vtc > 0) {
      out.push(['Valorisation Trajet Court', 0, 'head']);
      out.push(['VTC (distance totale retenue : ' + d.km + ' km) : ' + fmtNum(d.vtc) + ' €', d.vtc, 'vtc']);
    }
    // Bloc 1 : sous-total avant majoration (bloc de synthèse, inséré avant la ligne Majoration)
    out.push(['Sous-total FORFAIT + KM + VTC', d.sousTotal, 'block']);
    // 4. Majoration sur [Forfait + KM + VTC]
    if (d.coef > 0) {
      var lab = o.period === 'nuit' ? 'Majoration nuit 20h - 8h (+50 %)' : 'Majoration samedi après-midi / dimanche / férié (+25 %)';
      out.push([lab, d.majo]);
    }
    // Bloc 2 : forfait + KM + VTC après majoration (bloc de synthèse, inséré après la ligne Majoration)
    out.push(['Forfait + KM + VTC après majoration', d.brut, 'block']);
    out.push(['Total brut (trajet du patient)', d.brut, 'sub']);
    // 5. Suppléments (après majoration, non majorés)
    if (d.abatPct > 0) {
      out.push(['Montant soumis à l\'abattement', d.base, 'sub']);
      out.push(['Abattement sur transport simultané (' + d.n + ' patients dans le véhicule : -' + Math.round(d.abatPct * 100) + ' %)', -d.abat, 'abat']);
      out.push(['Net après abattement', d.net, 'sub']);
    }
    if (d.supp > 0) out.push(['Supplément remboursable (hors abattement, non cumulable et non majoré)', d.supp]);
    if (d.peage > 0) out.push(['Péages (hors abattement)', d.peage]);
    if (d.prestationsLibres > 0) {
      out.push(['Prestations non remboursables (à charge du patient)', 0, 'head']);
      if (d.attente > 0) out.push(['Attente au-delà de 15 min (' + waitCount + ' tranche(s) de 30 min × 25,00 €)', d.attente]);
      if (d.bagages > 0) out.push(['Bagages supplémentaires au-delà de 2 (' + bagsCount + ' × 2,00 €)', d.bagages]);
      if (d.detour > 0) {
        out.push(['Kilométrage de détour non remboursable (' + d.detourKm + ' km × 1,10 €)', d.detourBase]);
        if (d.detourMajo > 0) out.push(['Majoration horaire sur kilomètres de détour (' + Math.round(d.coef * 100) + ' %)', d.detourMajo]);
      }
      if (d.deplacementBase > 0) {
        out.push(['Déplacement', d.deplacementBase]);
        if (d.deplacementMajo > 0) out.push(['Majoration horaire sur déplacement (' + Math.round(d.coef * 100) + ' %)', d.deplacementMajo]);
      }
      out.push(['Sous-total prestations non remboursables', d.prestationsLibres, 'sub']);
    }
    return out;
  }

  function tableHtml(list) {
    return list.map(function (r) {
      if (r[2] === 'block') {
        return '<tr class="blockrow"><td colspan="2"><div class="subtotal-block"><span>' + esc(r[0]) + '</span> <span>' + fmt(r[1]) + '</span></div></td></tr>';
      }
      if (r[2] === 'head') {
        return '<tr class="head"><td colspan="2">' + esc(r[0]) + '</td></tr>';
      }
      var cls = r[2] === 'sub' ? 'sub' : (r[2] === 'abat' ? 'vtc' : '');
      // Lignes KM et VTC : le prix figure déjà dans le libellé, la colonne montant reste vide (pas de doublon)
      var price = (r[2] === 'km' || r[2] === 'vtc') ? '' : fmt(r[1]);
      return '<tr class="' + cls + '"><td>' + esc(r[0]) + '</td><td class="n">' + price + '</td></tr>';
    }).join('');
  }

  function renderTolls() {
    $('vslTicketList').innerHTML = tolls.map(function (x, i) {
      return '<li><span>Péage ' + (i + 1) + '</span><span>' + fmt(x) + ' <button type="button" class="btn ghost small" data-del="' + i + '">Retirer</button></span></li>';
    }).join('');
    $('vslPeageTotal').textContent = fmt(tollSum());
  }

  function render() {
    var o = {
      km: num($('vslKm').value),
      zone: radio('vslZone') || 'dep',
      period: radio('vslPeriod') || 'normal',
      patients: parseInt(radio('vslPatients'), 10) || 1,
      supp: (isChecked('vslSPort') ? SUPP.port : 0) + (isChecked('vslSFauteuil') ? SUPP.fauteuil : 0),
      peage: tollSum(),
      extras: { attente: waitCount, bagages: bagsCount, detourKm: detourCount, deplacement: isChecked('vslDeplacement') }
    };
    var d = calc(o);
    $('vslDetail').innerHTML = tableHtml(rows(o, d));
    $('vslTotal').textContent = fmt(d.total);
    renderTolls();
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

  // Suppléments non cumulables : un seul coché à la fois
  function onSupp(e) {
    if (!e.target.classList.contains('vslSupp') || !e.target.checked) return;
    document.querySelectorAll('.vslSupp').forEach(function (c) { if (c !== e.target) c.checked = false; });
  }

  function addToll() {
    var v = num($('vslPeageIn').value);
    if (!v) return;
    tolls.push(r2(v));
    $('vslPeageIn').value = '';
    render();
  }

  function copyText() {
    var lines = [];
    document.querySelectorAll('#vslDetail tr').forEach(function (tr) {
      var t = tr.querySelectorAll('td');
      if (t.length < 2) { lines.push(tr.textContent.trim()); return; }
      if (t[1].textContent.trim() === '') { lines.push(t[0].textContent); return; }
      lines.push(t[0].textContent + ' : ' + t[1].textContent);
    });
    lines.push('Total à régler par le patient (part conventionnelle + prestations non remboursables) : ' + $('vslTotal').textContent);
    var text = lines.join('\n');
    var btn = $('vslCopy');
    function ok() { btn.textContent = 'Copié ✓'; setTimeout(function () { btn.textContent = 'Copier le devis / la facture'; }, 1500); }
    function fallback() {
      var ta = document.createElement('textarea');
      ta.value = text; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); ok(); } catch (err) { btn.textContent = 'Erreur'; }
      document.body.removeChild(ta);
    }
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(text).then(ok, fallback);
    else fallback();
  }

  function resetAll() {
    ['vslDep', 'vslArr', 'vslKm', 'vslPeageIn', 'vslDetourKm'].forEach(function (id) { $(id).value = ''; });
    waitCount = 0;
    bagsCount = 0;
    detourCount = 0;
    $('vslWaitN').textContent = '0';
    $('vslBagsN').textContent = '0';
    $('vslDetourN').textContent = '0';
    $('vslDeplacement').checked = false;
    setAuto(false);
    hint.textContent = '';
    tolls = [];
    document.querySelectorAll('.vslSupp').forEach(function (c) { c.checked = false; });
    setZone('dep');
    document.querySelector('input[name="vslPeriod"][value="normal"]').checked = true;
    document.querySelector('input[name="vslPatients"][value="1"]').checked = true;
    render();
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
    onSupp(e);
    if (e.target.id === 'vslDeplacement' && e.target.checked) {
      var one = document.querySelector('input[name="vslPatients"][value="1"]');
      if (one) one.checked = true;
    }
    if (e.target.name === 'vslPatients' && e.target.value !== '1' && e.target.checked) {
      $('vslDeplacement').checked = false;
    }
    render();
  });
  root.addEventListener('click', function (e) {
    var counter = e.target.closest('[data-vsl-act]');
    if (counter) {
      var delta = parseInt(counter.getAttribute('data-d'), 10) || 0;
      if (counter.getAttribute('data-vsl-act') === 'wait') waitCount = Math.max(0, waitCount + delta);
      if (counter.getAttribute('data-vsl-act') === 'bags') bagsCount = Math.max(0, bagsCount + delta);
      if (counter.getAttribute('data-vsl-act') === 'detour') detourCount = Math.max(0, detourCount + delta);
      $('vslWaitN').textContent = String(waitCount);
      $('vslBagsN').textContent = String(bagsCount);
      $('vslDetourN').textContent = String(detourCount);
      render();
      return;
    }
    var del = e.target.closest('[data-del]');
    if (del) { tolls.splice(parseInt(del.getAttribute('data-del'), 10), 1); render(); }
  });

  $('vslAddToll').addEventListener('click', addToll);
  $('vslCopy').addEventListener('click', copyText);
  $('vslReset').addEventListener('click', function () { if (confirm('Réinitialiser le calcul VSL ?')) resetAll(); });
  $('vslReset2').addEventListener('click', function () { if (confirm('Réinitialiser le calcul VSL ?')) resetAll(); });

  render();
})();
