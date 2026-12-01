/* Verrou d'accès Codes d'accès : écran de mot de passe intermédiaire (utilisé par index2.html uniquement) */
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

  /* Styles : une seule vue visible à la fois ; écran de verrouillage propre */
  var css = [
    '.view:not(.active){display:none !important}',
    '#view-codes-lock.active{display:block}',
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

  /* Écran intermédiaire : section ajoutée au DOM (classe view, cachée par défaut) */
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

  /* Affiche UNIQUEMENT la vue demandée (toutes les autres sections .view, y compris view-codes, sont masquées).
     Lit le DOM à chaque appel : app-core.js ne connaît pas view-codes-lock. */
  function showOnly(name) {
    var all = document.querySelectorAll('.view');
    for (var i = 0; i < all.length; i++) {
      all[i].classList.toggle('active', all[i].id === 'view-' + name);
    }
    window.scrollTo(0, 0);
  }
  function setHash(h) {
    history.replaceState(null, '', h);
  }
  function goCodes() {
    if (isUnlocked()) { setHash('#codes'); showOnly('codes'); }
    else { setHash('#codes-lock'); showOnly('codes-lock'); }
  }
  function goMenu() {
    setHash(location.pathname + location.search);
    showOnly('menu');
  }
  function showErr(t) {
    var e = document.getElementById('codesLockErr');
    e.textContent = t; e.style.display = 'block';
  }

  /* Clic sur Codes d'accès : intercepté en phase de capture pour empêcher que la vue Codes s'affiche */
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-go="codes"]');
    if (!b) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    goCodes();
  }, true);

  document.querySelectorAll('[data-lock-back]').forEach(function (b) {
    b.addEventListener('click', goMenu);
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
        goCodes();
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
    goMenu();
  });

  /* Routage : après chaque changement de hash, si la cible est #codes ou #codes-lock, on affiche la bonne vue seule.
     Les autres hash sont laissés à app-core.js. Ce gestionnaire est enregistré après app-core.js, donc il a le dernier mot. */
  function route() {
    var h = (location.hash || '').slice(1);
    if (h !== 'codes' && h !== 'codes-lock') return;
    if (isUnlocked()) { setHash('#codes'); showOnly('codes'); }
    else { setHash('#codes-lock'); showOnly('codes-lock'); }
  }
  window.addEventListener('hashchange', route);
  route();
})();
