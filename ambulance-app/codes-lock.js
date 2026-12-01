/* Verrou d'accès Codes d'accès (index2.html). Affiche le mot de passe ou les codes, jamais les deux. */
(function () {
  'use strict';
  var LOCK_KEY = 'ambulance-var-codes-unlocked';
  var PASS_HASH = '2eb5f140bc33d79a63c764e7b74e83af5164b6344ad2321b646db0f8386deec5';
  /* Clés de stockage des codes (voir app-core.js) */
  var KEY_SYNC = 'ambulance-var-codes-sync';
  var KEY_MANUAL = 'ambulance-var-codes-manual';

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

  var css = [
    '#view-codes-lock .lockWrap{max-width:420px;margin:32px auto 0;padding:0 16px;text-align:center}',
    '#view-codes-lock .lockIco{font-size:44px;margin:8px 0 12px}',
    '#view-codes-lock .lockTitle{font-size:20px;font-weight:700;color:#f8fafc;margin:0 0 6px}',
    '#view-codes-lock .lockSub{font-size:17px;color:#94a3b8;margin:0 0 22px}',
    '#view-codes-lock .lockInput{box-sizing:border-box;width:100%;height:52px;padding:0 14px;font-size:17px;color:#f8fafc;background:#1e293b;border:1px solid #334155;border-radius:12px;outline:none;text-align:center;letter-spacing:2px}',
    '#view-codes-lock .lockInput:focus{border-color:#1759ED;box-shadow:0 0 0 3px rgba(23,89,237,.35)}',
    '#view-codes-lock .lockBtn{box-sizing:border-box;width:100%;height:52px;margin-top:12px;font-size:17px;font-weight:600;color:#ffffff;background:#1759ED;border:2px solid #60a5fa;border-radius:12px;cursor:pointer}',
    '#view-codes-lock .lockBtn:disabled{opacity:.6;cursor:default}',
    '#view-codes-lock .lockBack{box-sizing:border-box;width:100%;height:52px;margin-top:10px;font-size:17px;color:#cbd5e1;background:transparent;border:1px solid #334155;border-radius:12px;cursor:pointer}',
    '#view-codes-lock .lockErr{display:none;margin-top:14px;font-size:17px;color:#ff5b6b;font-weight:600}',
    '#codesLockBtn{box-sizing:border-box;min-height:52px;padding:0 16px;font-size:17px;color:#cbd5e1;background:transparent;border:1px solid #334155;border-radius:12px;cursor:pointer;white-space:nowrap}',
    '#codesResetBtn{box-sizing:border-box;min-height:52px;padding:0 12px;font-size:14px;font-weight:600;color:#ff5b6b;background:transparent;border:1px dashed #ff5b6b;border-radius:12px;cursor:pointer;white-space:nowrap;margin-left:8px}'
  ].join('\n');
  var st = document.createElement('style');
  st.textContent = css;
  document.head.appendChild(st);

  /* Vue de verrouillage : section .view ajoutée au DOM */
  var lock = document.createElement('section');
  lock.className = 'view';
  lock.id = 'view-codes-lock';
  lock.innerHTML =
    '<div class="subbar"><button class="btn ghost small" type="button" data-lock-back>\u2190 Menu</button><h2>Codes d\'acc\u00e8s</h2></div>' +
    '<div class="lockWrap">' +
      '<div class="lockIco">\uD83D\uDD10</div>' +
      '<p class="lockTitle">Acc\u00e8s prot\u00e9g\u00e9</p>' +
      '<p class="lockSub">Saisissez le mot de passe pour afficher les codes.</p>' +
      '<form id="codesLockForm" autocomplete="off">' +
        '<input class="lockInput" id="codesLockInput" type="password" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="Mot de passe" required>' +
        '<button class="lockBtn" id="codesLockSubmit" type="submit">Valider</button>' +
      '</form>' +
      '<button class="lockBack" type="button" data-lock-back>Retour au menu</button>' +
      '<div class="lockErr" id="codesLockErr"></div>' +
    '</div>';
  document.body.appendChild(lock);

  /* Boutons dans l'en-t\u00eate de la vue Codes : Reverrouiller + Tout r\u00e9initialiser (temporaire) */
  var codesView = document.getElementById('view-codes');
  var relock = document.createElement('button');
  relock.type = 'button';
  relock.id = 'codesLockBtn';
  relock.textContent = 'Reverrouiller';
  var resetAll = document.createElement('button');
  resetAll.type = 'button';
  resetAll.id = 'codesResetBtn';
  resetAll.textContent = 'Tout r\u00e9initialiser';
  if (codesView) {
    var bar = codesView.querySelector('.subbar');
    if (bar) {
      bar.appendChild(relock);
      bar.appendChild(resetAll);
    }
  }

  /* Affiche uniquement la section demand\u00e9e. Ne touche pas au hash. */
  function showView(name) {
    var all = document.querySelectorAll('.view');
    for (var i = 0; i < all.length; i++) {
      all[i].classList.toggle('active', all[i].id === 'view-' + name);
    }
    window.scrollTo(0, 0);
  }

  /* Routage des vues Codes. Si le hash ne concerne pas les codes, app-core.js s'en charge. */
  function apply() {
    var h = (location.hash || '').slice(1);
    if (h !== 'codes' && h !== 'codes-lock') return;
    if (isUnlocked()) {
      if (h !== 'codes') history.replaceState(null, '', '#codes');
      showView('codes');
    } else {
      if (h !== 'codes-lock') history.replaceState(null, '', '#codes-lock');
      showView('codes-lock');
    }
  }

  function goMenu() {
    history.replaceState(null, '', location.pathname + location.search);
    showView('menu');
  }

  function showErr(t) {
    var e = document.getElementById('codesLockErr');
    e.textContent = t; e.style.display = 'block';
  }

  /* Clic sur Codes d'acc\u00e8s : si verrouill\u00e9, on emp\u00eache app-core.js d'afficher la vue Codes */
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-go="codes"]');
    if (!b || isUnlocked()) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    history.replaceState(null, '', '#codes-lock');
    showView('codes-lock');
  }, true);

  /* Retour au menu depuis l'\u00e9cran de verrouillage */
  lock.querySelectorAll('[data-lock-back]').forEach(function (b) {
    b.addEventListener('click', goMenu);
  });

  var form = document.getElementById('codesLockForm');
  var input = document.getElementById('codesLockInput');
  var submit = document.getElementById('codesLockSubmit');
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    /* Normalisation : espaces retirés au début et à la fin, majuscules (ex. "va1974 " == "VA1974") */
    var pwd = input.value.trim().toUpperCase();
    if (!pwd) return;
    if (!(window.crypto && crypto.subtle)) {
      showErr('V\u00e9rification impossible : connexion s\u00e9curis\u00e9e (HTTPS) requise.');
      return;
    }
    submit.disabled = true;
    sha256Hex(pwd).then(function (h) {
      submit.disabled = false;
      if (h === PASS_HASH) {
        setUnlocked(true);
        input.value = '';
        document.getElementById('codesLockErr').style.display = 'none';
        history.replaceState(null, '', '#codes');
        showView('codes');
      } else {
        showErr('Mot de passe incorrect.');
        input.select();
      }
    }, function () {
      submit.disabled = false;
      showErr('V\u00e9rification impossible sur cet appareil.');
    });
  });
  input.addEventListener('input', function () {
    document.getElementById('codesLockErr').style.display = 'none';
  });

  relock.addEventListener('click', function () {
    setUnlocked(false);
    goMenu();
  });

  /* TEMPORAIRE : remise à zéro complète (codes synchronisés, codes manuels, verrou), puis rechargement */
  resetAll.addEventListener('click', function () {
    if (!confirm('Tout r\u00e9initialiser ? Les codes synchronis\u00e9s, les codes manuels et le verrou seront effac\u00e9s sur cet appareil.')) return;
    try {
      localStorage.removeItem(KEY_SYNC);
      localStorage.removeItem(KEY_MANUAL);
      localStorage.removeItem(LOCK_KEY);
    } catch (e) { }
    location.hash = '';
    location.reload();
  });

  /* Enregistr\u00e9 apr\u00e8s app-core.js : sur hashchange, ce gestionnaire a le dernier mot pour les codes */
  window.addEventListener('hashchange', apply);

  /* Au chargement : app-core.js a d\u00e9j\u00e0 trait\u00e9 le hash, on r\u00e9tablit la vue Codes correcte */
  apply();
})();
