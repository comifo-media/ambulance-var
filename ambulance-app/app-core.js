/* Logique applicative */
/* ---- Navigation SPA ---- */
(function () {
  var views = document.querySelectorAll('.view');
  function show(name, push) {
    var found = false;
    views.forEach(function (v) {
      var on = v.id === 'view-' + name;
      v.classList.toggle('active', on);
      if (on) found = true;
    });
    if (!found) name = 'menu';
    if (push !== false) {
      history.replaceState(null, '', name === 'menu' ? location.pathname : '#' + name);
    }
    window.scrollTo(0, 0);
  }
  document.querySelectorAll('[data-go]').forEach(function (b) {
    b.addEventListener('click', function () { show(b.getAttribute('data-go')); });
  });
  document.querySelectorAll('[data-back]').forEach(function (b) {
    b.addEventListener('click', function () { show('menu'); });
  });
  window.addEventListener('hashchange', function () {
    show((location.hash || '#menu').slice(1), false);
  });
  if (location.hash) show(location.hash.slice(1), false);
})();


/* ---- Référentiel KM : liste filtrable ---- */
(function () {
  var R = window.REF; if (!R) return;
  var list = document.getElementById('kmList');
  var input = document.getElementById('kmSearch');
  function draw() {
    var q = R.norm(input.value);
    var rows = R.PAIRS.filter(function (p) {
      return !q || R.norm(p[0]).indexOf(q) !== -1 || R.norm(p[1]).indexOf(q) !== -1;
    });
    if (!rows.length) { list.innerHTML = '<div class="empty">Aucun trajet trouvé.</div>'; return; }
    list.innerHTML = rows.slice(0, 400).map(function (p) {
      return '<div class="listItem"><span>' + p[0] + ' → ' + p[1] + '</span><span class="m">' + p[2] + ' km</span></div>';
    }).join('') + (rows.length > 400 ? '<div class="empty">Affinez la recherche (' + rows.length + ' trajets).</div>' : '');
  }
  input.addEventListener('input', draw);
  draw();
})();


/* ---- Codes d'accès : recherche, cartes, copie, mise à jour hors connexion (localStorage) ---- */
(function () {
  'use strict';
  /* Deux clés séparées :
     - ambulance-var-codes-sync   : écrite uniquement par Synchroniser (Gist)
     - ambulance-var-codes-manual : écrite uniquement par l'import / le collage manuel
     La liste affichée (allCodes) = codes synchronisés + codes manuels ; à nom égal, le manuel prend le dessus. */
  var KEY_SYNC = 'ambulance-var-codes-sync';
  var KEY_MANUAL = 'ambulance-var-codes-manual';
  var KEY_LEGACY = 'ambulance-var-codes-v2';
  var $ = function (id) { return document.getElementById(id); };
  function norm(s) { return String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim(); }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (ch) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]; }); }
  function readKey(key) {
    try {
      var d = JSON.parse(localStorage.getItem(key) || 'null');
      if (d && Array.isArray(d.items)) return d;
    } catch (e) { }
    return null;
  }
  function writeKey(key, d) {
    try { localStorage.setItem(key, JSON.stringify(d)); return true; }
    catch (e) { msg('Enregistrement local impossible sur cet appareil.'); return false; }
  }
  var syncData = readKey(KEY_SYNC) || { items: [], updated: null };
  var manualData = readKey(KEY_MANUAL);
  if (!manualData) {
    manualData = readKey(KEY_LEGACY) || { items: [], updated: null };
    writeKey(KEY_MANUAL, manualData);
  }
  var allCodes = [];
  function rebuild() {
    var manualNames = {};
    manualData.items.forEach(function (x) { manualNames[norm(x.n)] = true; });
    var syncOnly = syncData.items.filter(function (x) { return !manualNames[norm(x.n)]; });
    allCodes = syncOnly.concat(manualData.items);
  }
  function split(name) {
    var m = /^(.*?)\s*\((.*)\)\s*$/.exec(name);
    return m ? { place: m[1].trim(), detail: m[2].trim() } : { place: name, detail: '' };
  }
  function classify(item) {
    var raw = (typeof item === 'string') ? item : (item && (item.nom || item.lieu || item.name || item.libelle || item.n || '')) || '';
    var str = String(raw).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
    if (/sass|st anne|sainte anne|adiva|mar vivo|atrium|beausset/.test(str)) return 'Porte';
    if (/st martin|sainte martin|mas des senes|senes|ehpad la garde|ressence/.test(str)) return 'Portail';
    if (/st michel|michel dialyse|timone/.test(str)) return 'Barrière';
    if (str.includes('ascenseur')) return 'Ascenseur';
    if (str.includes('ehpad')) return 'EHPAD';
    if (str.includes('dialyse')) return 'Dialyse';
    if (str.includes('casier')) return 'Casier';
    if (str.includes('barriere') || str.includes('portail')) return 'Barrière / portail';
    if (str.includes('porte')) return 'Porte';
    return 'Autre accès';
  }
  function msg(t) { var m = $('codeMsg'); m.style.display = 'block'; m.textContent = t; }
  function card(x) {
    var p = split(x.n), t = classify(x.n);
    return '<article class="codeCard"><span class="codeType">' + esc(t) + '</span>' +
      '<div class="codeName">' + esc(p.place) + '</div>' +
      (p.detail ? '<div class="codeSub">' + esc(p.detail) + '</div>' : '') +
      '<div class="codeRow"><span class="codeVal">' + esc(x.c) + '</span></div></article>';
  }
  function render() {
    var q = norm($('codeSearch').value);
    var items = allCodes.filter(function (x) {
      return !q || norm(x.n).indexOf(q) > -1 || norm(classify(x.n)).indexOf(q) > -1;
    });
    $('codeCount').textContent = items.length + ' résultat' + (items.length > 1 ? 's' : '') + ' sur ' + allCodes.length;
    $('codeList').innerHTML = items.length
      ? '<div class="codeGrid">' + items.map(card).join('') + '</div>'
      : (allCodes.length ? '<div class="codeEmpty">Aucun accès ne correspond à cette recherche.</div>' : '<div class="codeEmpty">Aucun code en mémoire locale. Cliquez sur Synchroniser pour charger les codes.</div>');
    $('codeSync').textContent = syncData.updated
      ? 'Synchronisation : ' + new Date(syncData.updated).toLocaleDateString('fr-FR') + ' ' + new Date(syncData.updated).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
      : 'Aucune synchronisation · disponible hors connexion';
  }
  function copyText(t, btn) {
    function ok() {
      btn.textContent = 'Copié ✓'; btn.classList.add('done');
      setTimeout(function () { btn.textContent = 'Copier'; btn.classList.remove('done'); }, 1500);
    }
    function fallback() {
      var ta = document.createElement('textarea');
      ta.value = t; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); ok(); } catch (e) { btn.textContent = 'Erreur'; }
      document.body.removeChild(ta);
    }
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(t).then(ok, fallback);
    else fallback();
  }
  function parseText(t) {
    return t.split(/\r?\n/).map(function (l) { return l.trim(); }).filter(Boolean).map(function (l) {
      var p = l.split(';');
      return { n: (p[0] || '').trim(), c: (p.slice(1).join(';') || '').trim() };
    }).filter(function (x) { return x.n && x.c; });
  }
  function mergeManual(items) {
    items.forEach(function (it) {
      var hit = manualData.items.filter(function (x) { return norm(x.n) === norm(it.n); })[0];
      if (hit) hit.c = it.c; else manualData.items.push(it);
    });
    manualData.updated = new Date().toISOString();
    writeKey(KEY_MANUAL, manualData); rebuild(); render();
    msg(items.length + ' code(s) mis à jour.');
  }
  $('codeSearch').addEventListener('input', render);
  $('codeList').addEventListener('click', function (e) {
    var b = e.target.closest('[data-copy]'); if (!b) return;
    copyText(b.getAttribute('data-copy'), b);
  });
  $('codeImport').addEventListener('click', function () {
    var items = parseText($('codeIn').value);
    if (!items.length) { msg('Format non reconnu : utilisez Nom;Code.'); return; }
    mergeManual(items); $('codeIn').value = '';
  });
  $('codeFile').addEventListener('change', function (e) {
    var f = e.target.files[0]; if (!f) return;
    var r = new FileReader();
    r.onload = function () {
      try {
        var d = JSON.parse(r.result);
        var arr = Array.isArray(d) ? d : (d && Array.isArray(d.codes_acces) ? d.codes_acces : []);
        var items = arr.map(function (x) { return { n: String((x && (x.service_ou_lieu || x.nom)) || '').trim(), c: String((x && x.code) || '').trim() }; })
          .filter(function (x) { return x.n && x.c; });
        if (!items.length) { msg('Fichier JSON vide ou invalide.'); return; }
        manualData = { items: items, updated: new Date().toISOString() };
        writeKey(KEY_MANUAL, manualData); rebuild(); render(); msg(items.length + ' code(s) importé(s), liste manuelle remplacée.');
      } catch (err) { msg('Fichier JSON invalide.'); }
    };
    r.readAsText(f);
  });
  $('codeReset').addEventListener('click', function () {
    if (!confirm('Vider les codes manuels enregistrés sur cet appareil ? (les codes synchronisés sont conservés)')) return;
    manualData = { items: [], updated: null }; writeKey(KEY_MANUAL, manualData); rebuild(); render(); msg('Codes manuels effacés de cet appareil.');
  });
  function setSync(t) { $('codeSyncStatus').textContent = t; }
  function parseRemote(d) {
    var arr = Array.isArray(d) ? d : (d && Array.isArray(d.codes_acces) ? d.codes_acces : []);
    return arr.map(function (x) { return { n: String((x && (x.service_ou_lieu || x.nom)) || '').trim(), c: String((x && x.code) || '').trim() }; })
      .filter(function (x) { return x.n && x.c; });
  }
  function applyRemote(items) {
    if (!items.length) throw new Error('vide');
    syncData = { items: items, updated: new Date().toISOString() };
    writeKey(KEY_SYNC, syncData); rebuild(); render();
    var d = new Date(syncData.updated);
    setSync('Synchronisé le ' + d.toLocaleDateString('fr-FR') + ' à ' + d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) + ' · ' + items.length + ' codes chargés');
  }
  var GIST_URL = 'https://gist.githubusercontent.com/comifo-media/e811a59667cb8a4ca9066a2c1d0dd5c7/raw';
  $('codeSyncBtn').addEventListener('click', function () {
    setSync('Synchronisation en cours…');
    fetch(GIST_URL + '?t=' + Date.now(), { cache: 'no-store' })
      .then(function (r) { if (!r.ok) throw new Error('http ' + r.status); return r.json(); })
      .then(function (d) {
        var items = parseRemote(d);
        if (!items.length) throw new Error('vide');
        applyRemote(items);
        msg(items.length + ' code(s) chargé(s) depuis le Gist.');
      })
      .catch(function (e) {
        setSync('Synchronisation impossible (' + (e && e.message ? e.message : 'erreur réseau') + '). Utilisez l’import de fichier ci-dessous.');
        $('codeMaint').open = true;
      });
  });
  rebuild();
  render();
})();


/* ---- Verrou d'accès Codes d'accès : écran de mot de passe intermédiaire ---- */
(function () {
  'use strict';
  var LOCK_KEY = 'ambulance-var-codes-unlocked';
  /* SHA-256 du mot de passe (le mot de passe lui-même n'est pas stocké dans le code) */
  var PASS_HASH = '2eb5f140bc33d79a63c764e7b74e83af5164b6344ad2321b646db0f8386deec5';

  function isUnlocked() {
    try { return localStorage.getItem(LOCK_KEY) === 'true'; } catch (e) { return false; }
  }
  function setUnlocked(v) {
    try {
      if (v) localStorage.setItem(LOCK_KEY, 'true');
      else localStorage.removeItem(LOCK_KEY);
    } catch (e) { }
  }
  function sha256Hex(text) {
    var buf = new TextEncoder().encode(text);
    return crypto.subtle.digest('SHA-256', buf).then(function (h) {
      return Array.prototype.map.call(new Uint8Array(h), function (b) {
        return ('0' + b.toString(16)).slice(-2);
      }).join('');
    });
  }

  /* Styles de l'écran de verrouillage et du bouton Reverrouiller */
  var css = [
    '#view-codes-lock .lockWrap{max-width:420px;margin:32px auto 0;padding:0 16px;text-align:center}',
    '#view-codes-lock .lockIco{font-size:44px;margin:8px 0 12px}',
    '#view-codes-lock .lockTitle{font-size:20px;font-weight:700;color:#f8fafc;margin:0 0 6px}',
    '#view-codes-lock .lockSub{font-size:17px;color:#94a3b8;margin:0 0 22px}',
    '#view-codes-lock .lockInput{box-sizing:border-box;width:100%;height:52px;padding:0 14px;font-size:17px;color:#f8fafc;background:#1e293b;border:1px solid #334155;border-radius:12px;outline:none;text-align:center;letter-spacing:2px}',
    '#view-codes-lock .lockInput:focus{border-color:#1759ED;box-shadow:0 0 0 3px rgba(23,89,237,.35)}',
    '#view-codes-lock .lockBtn{box-sizing:border-box;width:100%;height:52px;margin-top:12px;font-size:17px;font-weight:600;color:#ffffff;background:#1759ED;border:2px solid #60a5fa;border-radius:12px;cursor:pointer;box-shadow:0 4px 14px rgba(23,89,237,.45)}',
    '#view-codes-lock .lockBtn:disabled{opacity:.6;cursor:default}',
    '#view-codes-lock .lockBack{box-sizing:border-box;width:100%;height:52px;margin-top:10px;font-size:17px;color:#cbd5e1;background:transparent;border:1px solid #334155;border-radius:12px;cursor:pointer}',
    '#view-codes-lock .lockErr{display:none;margin-top:14px;font-size:17px;color:#ff5b6b;font-weight:600}',
    '#codesLockBtn{box-sizing:border-box;min-height:52px;padding:0 16px;font-size:17px;color:#cbd5e1;background:transparent;border:1px solid #334155;border-radius:12px;cursor:pointer;white-space:nowrap}'
  ].join('\n');
  var st = document.createElement('style');
  st.textContent = css;
  document.head.appendChild(st);

  /* Écran intermédiaire */
  var lock = document.createElement('section');
  lock.className = 'view';
  lock.id = 'view-codes-lock';
  lock.innerHTML =
    '<div class="subbar"><button class="btn ghost small" type="button" data-lock-back>← Menu</button><h2>Codes d\'accès</h2></div>' +
    '<div class="lockWrap">' +
      '<div class="lockIco">🔐</div>' +
      '<p class="lockTitle">Accès protégé</p>' +
      '<p class="lockSub">Saisissez le mot de passe pour afficher les codes.</p>' +
      '<form id="codesLockForm" autocomplete="off">' +
        '<input class="lockInput" id="codesLockInput" type="password" inputmode="text" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="Mot de passe" required>' +
        '<button class="lockBtn" id="codesLockSubmit" type="submit">Valider</button>' +
      '</form>' +
      '<button class="lockBack" type="button" data-lock-back>Retour au menu</button>' +
      '<div class="lockErr" id="codesLockErr"></div>' +
    '</div>';
  document.body.appendChild(lock);

  /* Bouton Reverrouiller dans l'en-tête de la vue Codes */
  var codesView = document.getElementById('view-codes');
  var relock = document.createElement('button');
  relock.type = 'button';
  relock.id = 'codesLockBtn';
  relock.textContent = 'Reverrouiller';
  if (codesView) {
    var bar = codesView.querySelector('.subbar');
    if (bar) bar.appendChild(relock);
    else codesView.insertBefore(relock, codesView.firstChild);
  }

  function goTo(name) { location.hash = '#' + name; }
  function showErr(t) {
    var e = document.getElementById('codesLockErr');
    e.textContent = t; e.style.display = 'block';
  }

  /* Tous les accès à Codes passent par l'écran de verrouillage tant que le flag n'est pas posé */
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-go="codes"]');
    if (!b || isUnlocked()) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    goTo('codes-lock');
  }, true);

  document.querySelectorAll('[data-lock-back]').forEach(function (b) {
    b.addEventListener('click', function () { goTo('menu'); });
  });

  var form = document.getElementById('codesLockForm');
  var input = document.getElementById('codesLockInput');
  var submit = document.getElementById('codesLockSubmit');
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var pwd = input.value;
    if (!pwd) return;
    if (!(window.crypto && crypto.subtle)) {
      showErr('Vérification impossible : connexion sécurisée (HTTPS) requise.');
      return;
    }
    submit.disabled = true;
    sha256Hex(pwd).then(function (h) {
      submit.disabled = false;
      if (h === PASS_HASH) {
        setUnlocked(true);
        input.value = '';
        document.getElementById('codesLockErr').style.display = 'none';
        goTo('codes');
      } else {
        showErr('Mot de passe incorrect.');
        input.select();
      }
    }, function () {
      submit.disabled = false;
      showErr('Vérification impossible sur cet appareil.');
    });
  });
  input.addEventListener('input', function () {
    document.getElementById('codesLockErr').style.display = 'none';
  });

  relock.addEventListener('click', function () {
    setUnlocked(false);
    goTo('menu');
  });

  /* Routage : #codes sans déverrouillage -> écran de mot de passe ; #codes-lock déjà déverrouillé -> Codes */
  function route() {
    var h = (location.hash || '').slice(1);
    if (h === 'codes' && !isUnlocked()) goTo('codes-lock');
    else if (h === 'codes-lock' && isUnlocked()) goTo('codes');
  }
  window.addEventListener('hashchange', route);
  route();
})();
