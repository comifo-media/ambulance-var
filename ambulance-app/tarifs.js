(function () {
  var $ = function (id) { return document.getElementById(id); };
  var r2 = function (x) { return Math.round((x + Number.EPSILON) * 100) / 100; };
  var nf = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' });
  var fmt = function (x) { return nf.format(r2(x)); };
  var num = function (x) { var v = parseFloat(String(x).replace(',', '.')); return isFinite(v) && v > 0 ? v : 0; };
  var fmtNum = function (x) { return r2(x).toFixed(2).replace('.', ','); };
  var fkm = function (x) { return (Math.round(x * 10) / 10).toString().replace('.', ','); };

  var FORFAIT = { dep: 57.39, toulon: 64.08 };
  var KM = 2.44;
  var VTC = [[5, 9.75], [10, 7.53], [15, 5.47], [19, 3.42]];
  var UPH = { forfait: 150, incl: 20, km: 2.32 };
  var WAIT = 45, BAG = 2;

  var state = { tickets: [], wait: 0, bags: 0 };

  function vtc(km) {
    if (km <= 0 || km > 19) return { amt: 0, label: '' };
    for (var i = 0; i < VTC.length; i++) {
      if (km <= VTC[i][0]) {
        var lo = i === 0 ? 0 : VTC[i - 1][0] + 1;
        return { amt: VTC[i][1], label: lo + '-' + VTC[i][0] + ' km' };
      }
    }
    return { amt: 0, label: '' };
  }

  function compute() {
    var c15 = $('c15').checked;
    var zone = document.querySelector('input[name=zone]:checked').value;
    var period = document.querySelector('input[name=period]:checked').value;
    // Règle métier : tout km entamé est un km dû, le kilométrage est toujours un entier arrondi au supérieur
    var km = Math.ceil(num($('km').value));
    var sections = [];
    var convTotal = 0;

    if (c15) {
      // Mode Mission SAMU prioritaire : neutralise les sections 1 à 6
      var conv = [];
      var kmSup = Math.max(0, km - UPH.incl);
      var kmAmt = r2(kmSup * UPH.km);
      conv.push(['Forfait SAMU / T.UPH (20 km inclus)', UPH.forfait]);
      if (kmSup > 0) conv.push(['Km au-delà de 20 km (' + fkm(kmSup) + ' x 2,32 €)', kmAmt]);
      convTotal = r2(UPH.forfait + kmAmt);
      conv.push(['Résultat conventionnel', convTotal, 'sub']);
      sections.push({ title: 'Mission SAMU (T.UPH)', rows: conv });
    } else {
      var coef = period === 'nuit' ? 1.75 : (period === 'we' ? 1.5 : 1);
      var base = FORFAIT[zone];
      var kmF = Math.max(0, km - 3);
      var kmAmt2 = r2(kmF * KM);
      var v = vtc(km);

      // 1. Forfait
      sections.push({ title: 'Forfait', rows: [
        ['Forfait ' + (zone === 'dep' ? 'départemental' : 'agglomération Grand Toulon') + ' (3 km inclus)', base]
      ] });

      // 2. Kilomètres facturés (avant majoration) : libellé fixe, montant total affiché à droite
      var kmRows = [];
      if (kmF > 0) kmRows.push(['Km facturés (Total - 3)\n' + fkm(kmF) + ' km × ' + fmtNum(KM) + ' €', kmAmt2, 'km']);
      sections.push({ title: 'Kilomètres facturés', rows: kmRows });

      // 3. Valorisation Trajet Court (avant majoration) : libellé de tranche, montant à droite
      var vtcRows = [];
      if (v.amt > 0) vtcRows.push(['VTC (Tranche ' + v.label + ')', v.amt, 'vtc']);
      sections.push({ title: 'Valorisation Trajet Court', rows: vtcRows });

      // 4. Majoration appliquée sur la somme [Forfait + KM + VTC]
      var baseSum = r2(base + kmAmt2 + v.amt);
      var majo = r2(baseSum * (coef - 1));
      // Bloc 1 : sous-total avant majoration (bloc de synthèse, inséré avant la ligne Majoration)
      var majRows = [['Sous-total FORFAIT + KM + VTC', baseSum, 'block']];
      if (coef > 1) {
        var pct = Math.round((coef - 1) * 100);
        var majLabel = period === 'nuit' ? 'Majoration nuit\n(+' + pct + ' %)' : 'Majoration week-end\n(+' + pct + ' %)';
        majRows.push([majLabel, majo]);
      } else {
        majRows.push(['Aucune majoration (tarif normal)', 0]);
      }
      convTotal = r2(baseSum + majo);
      // Bloc 2 : forfait + KM + VTC après majoration (bloc de synthèse, inséré après la ligne Majoration)
      majRows.push(['Forfait + KM + VTC après majoration', convTotal, 'block']);
      sections.push({ title: 'Majoration', rows: majRows });

      // 5. Suppléments remboursables (non majorés, ajoutés après majoration) : cases à cocher indépendantes
      // La section n'apparaît que si au moins un supplément est coché
      var remb = [];
      if ($('sPort').checked) remb.push(['Prise en charge port / gare / aéroport', 21.67]);
      if ($('sPrem').checked) remb.push(['Transport prématuré', 10.83]);
      if (remb.length) {
        sections.push({ title: 'Suppléments remboursables', rows: remb });
      }

      // 6. Prestations complémentaires non remboursables (non majorées)
      var non = [];
      if (state.wait > 0) non.push(['Attente > 15 min (' + state.wait + ' x 30 min)', r2(state.wait * WAIT)]);
      if ($('pVide').checked) non.push(['Déplacement / Portage', 90]);
      if (state.bags > 0) non.push(['Bagages supplémentaires (' + state.bags + ' x 2,00 €)', r2(state.bags * BAG)]);
      var renfort = num($('renfort').value);
      if (renfort > 0) non.push(['Ambulancier en renfort', r2(renfort)]);
      sections.push({ title: 'Prestations complémentaires non remboursables', rows: non });
    }

    var peage = r2(state.tickets.reduce(function (a, b) { return a + b; }, 0));
    var peRows = [];
    state.tickets.forEach(function (amt, i) { peRows.push(['Péage ' + (i + 1), amt]); });
    sections.push({ title: 'Péages', rows: peRows });

    var total = 0;
    sections.forEach(function (s) { s.rows.forEach(function (r) { if (r[2] !== 'sub' && r[2] !== 'block' && r[2] !== 'note') total += r[1]; }); });
    return { sections: sections, total: r2(total), km: km, c15: c15, zone: zone, period: period };
  }

  function tableHtml(d) {
    var h = '';
    d.sections.forEach(function (s) {
      if (!s.rows.length) return;
      h += '<tr class="head"><td colspan="2">' + s.title + '</td></tr>';
      s.rows.forEach(function (r) {
        if (r[2] === 'block') {
          h += '<tr class="blockrow"><td colspan="2"><div class="subtotal-block"><span>' + r[0] + '</span> <span>' + fmt(r[1]) + '</span></div></td></tr>';
          return;
        }
        if (r[2] === 'note') {
          h += '<tr class="noterow"><td colspan="2"><span class="kmYellow">' + r[0] + '</span></td></tr>';
          return;
        }
        var cls = r[2] === 'sub' ? 'sub' : (r[2] === 'vtc' ? 'vtc' : '');
        // Libellés multi-lignes : le saut de ligne est rendu par <br> pour éviter la coupure au milieu du taux sur mobile
        var label = String(r[0]).replace('\n', '<br>');
        // Toutes les lignes ont leur montant aligné à droite (colonne de résultat)
        h += '<tr class="' + cls + '"><td>' + label + '</td><td class="n">' + fmt(r[1]) + '</td></tr>';
      });
    });
    return h;
  }

  function textHtml(d) {
    var t = 'FACTURE TRANSPORT AMBULANCE - VAR (83)\n';
    t += 'Date : ' + new Date().toLocaleString('fr-FR') + '\n';
    t += 'Tarif : Majoré SEFI 2025\n';
    t += 'Zone : ' + (d.zone === 'dep' ? 'Départemental' : 'Agglo Grand Toulon') + '\n';
    t += 'Mode : ' + (d.c15 ? 'Mission SAMU (T.UPH)' : 'Conventionnel') + '\n';
    t += 'Kilométrage total : ' + d.km + ' km\n';
    d.sections.forEach(function (s) {
      if (!s.rows.length) return;
      t += '\n' + s.title.toUpperCase() + '\n';
      s.rows.forEach(function (r) { t += (r[2] === 'note') ? '- ' + r[0] + '\n' : '- ' + String(r[0]).replace('\n', ' ') + ' : ' + fmt(r[1]) + '\n'; });
    });
    t += '\nTOTAL : ' + fmt(d.total) + '\n';
    return t;
  }

  function renderTickets() {
    var ul = $('ticketList');
    ul.innerHTML = '';
    state.tickets.forEach(function (amt, i) {
      var li = document.createElement('li');
      li.innerHTML = '<span>Péage ' + (i + 1) + '</span><span>' + fmt(amt) + ' <button class="btn ghost small" type="button" data-act="del" data-i="' + i + '">Supprimer</button></span>';
      ul.appendChild(li);
    });
    $('peageTotal').textContent = fmt(state.tickets.reduce(function (a, b) { return a + b; }, 0));
  }

  function render() {
    var c15 = $('c15').checked;
    document.querySelectorAll('input[name=period]').forEach(function (r) { r.disabled = c15; });
    $('periodNote').textContent = c15 ? 'Désactivé en mode Mission SAMU : aucune majoration horaire ou calendaire.' : '';
    $('forfaitInfo').textContent = 'Forfait : ' + fmt(FORFAIT[document.querySelector('input[name=zone]:checked').value]) + ' (3 km inclus)';
    $('waitN').textContent = state.wait;
    $('bagsN').textContent = state.bags;
    var d = compute();
    $('detail').innerHTML = tableHtml(d);
    $('grand').textContent = fmt(d.total);
    renderTickets();
  }

  function resetAll() {
    if (!confirm('Réinitialiser le calcul ?')) return;
    state = { tickets: [], wait: 0, bags: 0 };
    $('km').value = '';
    $('c15').checked = false;
    document.querySelector('input[name=zone][value=dep]').checked = true;
    document.querySelector('input[name=period][value=normal]').checked = true;
    ['sPort', 'sPrem', 'pVide'].forEach(function (id) { $(id).checked = false; });
    $('renfort').value = ''; $('peageIn').value = '';
    render();
  }

  function addTicket() {
    var v = num($('peageIn').value);
    if (v > 0) { state.tickets.push(r2(v)); $('peageIn').value = ''; render(); }
  }

  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-act]');
    if (!b) return;
    var act = b.getAttribute('data-act');
    if (act === 'wait') state.wait = Math.max(0, state.wait + parseInt(b.getAttribute('data-d'), 10));
    if (act === 'bags') state.bags = Math.max(0, state.bags + parseInt(b.getAttribute('data-d'), 10));
    if (act === 'del') state.tickets.splice(parseInt(b.getAttribute('data-i'), 10), 1);
    render();
  });

  document.addEventListener('input', render);
  document.addEventListener('change', render);
  $('addTicket').addEventListener('click', addTicket);
  $('peageIn').addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); addTicket(); } });
  $('resetBtn').addEventListener('click', resetAll);
  $('resetBtn2').addEventListener('click', resetAll);

  $('copyBtn').addEventListener('click', function () {
    var text = textHtml(compute());
    var done = function () { var t = $('toast'); t.style.display = 'block'; setTimeout(function () { t.style.display = 'none'; }, 1500); };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, fallback);
    } else { fallback(); }
    function fallback() {
      var ta = document.createElement('textarea');
      ta.value = text; document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); done(); } catch (err) { alert(text); }
      document.body.removeChild(ta);
    }
  });


  render();
})();


/* Départ / arrivée : forfait et km automatiques, toujours modifiables à la main */
(function () {
  var R = window.REF;
  if (!R) return;
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var dep = $('dep'), arr = $('arr'), km = $('km'), hint = $('kmHint');
  var kmAuto = false; // true = la valeur de km vient du référentiel et n'a pas été retouchée

  $('placesDl').innerHTML = R.suggestions().map(function (p) {
    return '<option value="' + esc(p) + '"></option>';
  }).join('');

  function setAuto(on) {
    kmAuto = on;
    km.classList.toggle('autoKm', on);
  }

  // Saisie utilisateur dans km : on reprend la main, la valeur devient manuelle
  km.addEventListener('input', function (e) { if (e.isTrusted) setAuto(false); });

  // Règle métier : kilomètre entamé = kilomètre dû. Le champ ne garde qu'un entier arrondi au supérieur.
  function normalizeKm() {
    var raw = String(km.value).trim().replace(',', '.');
    if (raw === '') return;
    var v = parseFloat(raw);
    if (!isFinite(v) || v < 0) { km.value = ''; return; }
    var up = String(Math.ceil(v));
    if (km.value !== up) {
      km.value = up;
      km.dispatchEvent(new Event('input', { bubbles: true }));
    }
  }
  km.addEventListener('change', normalizeKm);
  km.addEventListener('blur', normalizeKm);

  function setZone(v) {
    var r = document.querySelector('input[name=zone][value="' + v + '"]');
    if (r && !r.checked) { r.checked = true; r.dispatchEvent(new Event('change', { bubbles: true })); }
  }

  // Efface le km seulement s'il provient du référentiel (un km saisi à la main est conservé)
  function clearAutoKm() {
    if (kmAuto) km.value = '';
    setAuto(false);
  }

  function notifyCalc() {
    km.dispatchEvent(new Event('input', { bubbles: true }));
  }

  function update() {
    var a = dep.value.trim(), b = arr.value.trim();

    // Un des deux champs est vide : pas de trajet, on retire le km automatique
    if (!a || !b) {
      clearAutoKm();
      hint.textContent = '';
      notifyCalc();
      return;
    }

    var f = R.forfaitFor(a, b);
    var label = f === 'toulon' ? 'Agglo Grand Toulon' : 'Départemental';
    if (f) setZone(f);

    // Même commune au départ et à l'arrivée : trajet intramuros, pas de distance référentiel
    if (R.norm(a) === R.norm(b)) {
      clearAutoKm();
      hint.textContent = 'Même commune au départ et à l\'arrivée : saisissez le kilométrage manuellement.';
      notifyCalc();
      return;
    }

    var d = R.distance(a, b);
    if (d !== null) {
      if (km.value === '' || kmAuto) {
        km.value = String(d);
        setAuto(true);
        hint.innerHTML = '<span class="kmAutoNote">Kilométrage pré-rempli automatiquement depuis le référentiel.</span><br>Forfait ' + label + ' suggéré.';
      } else {
        setAuto(false);
        hint.textContent = 'Distance référentiel ' + d + ' km (' + a + ' → ' + b + ') non appliquée : kilométrage déjà saisi à la main. Forfait ' + label + ' suggéré.';
      }
    } else {
      // Trajet absent du référentiel : on vide l'ancien km automatique pour éviter une erreur
      clearAutoKm();
      hint.textContent = 'Trajet absent du référentiel : saisissez les km. Forfait ' + label + ' suggéré (modifiable).';
    }
    notifyCalc();
  }

  dep.addEventListener('input', update);
  dep.addEventListener('change', update);
  arr.addEventListener('input', update);
  arr.addEventListener('change', update);

  // Réinitialisation : on vide départ/arrivée si le calcul a bien été remis à zéro
  function afterReset() {
    setTimeout(function () {
      if (km.value === '') { dep.value = ''; arr.value = ''; hint.textContent = ''; setAuto(false); }
    }, 0);
  }
  $('resetBtn').addEventListener('click', afterReset);
  $('resetBtn2').addEventListener('click', afterReset);
})();
