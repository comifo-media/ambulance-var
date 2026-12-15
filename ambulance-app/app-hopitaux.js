/* ---- Services Hôpitaux : Sainte-Anne / Sainte-Musse, filtre type, recherche instantanée ---- */
(function () {
  var DATA = window.HOSPITAL_DATA;
  var ETAB = { sa: 'Sainte-Anne (HIA)', sm: 'Sainte-Musse' };
  var TYPE = { hosp: 'Hospitalisation', cons: 'Consultation', dial: 'Dialyse', autre: 'Accueil / logistique / urgences' };
  var URG = [
    ['Urgences Hyères', '04.94.00.24.51'],
    ['Urgences Sainte-Musse', '04.94.14.50.40'],
    ['Urgences Sainte-Anne', '04.83.16.20.15'],
    ['Urgences La Seyne', '04.94.11.31.31'],
    ['Caisson HIA Sainte-Anne', '04.83.16.21.82']
  ];
  var etab = 'sm', type = 'cons';
  var list = document.getElementById('hopList');
  var input = document.getElementById('hopSearch');
  var count = document.getElementById('hopCount');
  var urg = document.getElementById('hopUrg');
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  var IMAGERIE_RE = /imag|scann|irm/i;
  var IMAGERIE_ALIAS = 'radio radiologie radiographie imagerie scanner scanographie tdm irm resonance magnetique echographie';
  function aliasText(x) { return IMAGERIE_RE.test(x.s) ? IMAGERIE_ALIAS : ''; }
  function norm(s) { return String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ophthalm/g, 'ophtalm'); }
  urg.innerHTML = '<h2>Numéros d\'urgence</h2>' + URG.map(function (u) {
    return '<div class="ul"><span>' + esc(u[0]) + '</span><a href="tel:' + u[1].replace(/\./g, '') + '">' + esc(u[1]) + '</a></div>';
  }).join('');
  function draw() {
    var q = norm(input.value.trim());
    var items = DATA.filter(function (x) {
      if (String(x.e).toLowerCase() !== etab) return false;
      if (type !== 'all' && x.t !== type) return false;
      if (!q) return true;
      return norm([x.s, x.n, x.z, TYPE[x.t], aliasText(x)].join(' ')).indexOf(q) !== -1;
    });
    count.textContent = items.length + ' service' + (items.length > 1 ? 's' : '') + ' · ' + ETAB[etab] + (type === 'all' ? '' : ' · ' + TYPE[type]);
    if (!items.length) { list.innerHTML = '<div class="hopEmpty">Aucun résultat.</div>'; return; }
    var groups = {}, order = [];
    items.forEach(function (x) { if (!groups[x.n]) { groups[x.n] = []; order.push(x.n); } groups[x.n].push(x); });
    list.innerHTML = order.map(function (g) {
      return '<div class="hopGroup">' + esc(g) + '</div>' + groups[g].map(function (x) {
        var ss = sectorStyle(x.z);
        var tb = typeBadge(x);
        return '<div class="hopCard ' + x.t + '"><div class="nm">' + esc(x.s) + '</div><div class="meta">' +
          '<span class="tag t"' + (tb.style ? ' style="' + tb.style + '"' : '') + '>' + esc(tb.label) + '</span>' +
          '<span class="tag niv" style="' + pill('#475569', '#ffffff') + '">' + esc(x.n) + '</span>' +
          (x.z && x.z !== '-' ? '<span class="tag' + (ss ? ' sec' : '') + '"' + (ss ? ' style="' + ss + '"' : '') + '>Secteur : ' + esc(x.z) + '</span>' : '') +
          '</div></div>';
      }).join('');
    }).join('');
  }
  // Couleurs de secteur en fond plein (style inline + !important : aucune règle CSS ne peut les écraser)
  var SECTOR_COLORS = {
    jaune: { bg: '#eab308', fg: '#0f172a' },
    vert: { bg: '#16a34a', fg: '#ffffff' },
    verte: { bg: '#16a34a', fg: '#ffffff' },
    ouest: { bg: '#1e40af', fg: '#ffffff' },
    centre: { bg: '#16a34a', fg: '#ffffff' },
    est: { bg: '#eab308', fg: '#0f172a' },
    bleu: { bg: '#2563eb', fg: '#ffffff' },
    bleue: { bg: '#2563eb', fg: '#ffffff' },
    rose: { bg: '#db2777', fg: '#ffffff' },
    blanche: { bg: '#ffffff', fg: '#0f172a' },
    noire: { bg: '#000000', fg: '#ffffff', bd: '#64748b' },
    orange: { bg: '#f97316', fg: '#0f172a' }
  };
  // Mots-clés reconnus, dans l'ordre de priorité en cas d'égalité de position (ouest avant est)
  var SECTOR_KEYS = ['ouest', 'centre', 'est', 'bleue', 'bleu', 'verte', 'vert', 'jaune', 'rose', 'blanche', 'noire', 'orange'];
  // Badges de type et de niveau : fond plein, style inline + !important
  function pill(bg, fg) {
    return 'display:inline-block !important;background:' + bg + ' !important;background-color:' + bg + ' !important;color:' + fg + ' !important;font-weight:700 !important;padding:4px 10px !important;border-radius:999px !important;border:0 !important;';
  }
  function typeBadge(x) {
    if (x.t === 'autre') {
      if (/urgence/i.test(x.s)) return { label: 'Urgences', style: pill('#dc2626', '#ffffff') };
      return { label: 'Accueil / Logistique', style: pill('#ffffff', '#0f172a') };
    }
    return { label: TYPE[x.t], style: '' };
  }
  function sectorStyle(z) {
    var t = String(z || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
    if (!t || t === '-') return '';
    var best = null, bestPos = Infinity;
    SECTOR_KEYS.forEach(function (k) {
      var m = new RegExp('(^|[^a-z])' + k + '([^a-z]|$)').exec(t);
      if (m && m.index < bestPos) { bestPos = m.index; best = k; }
    });
    if (!best) return '';
    var c = SECTOR_COLORS[best];
    return 'display:inline-block !important;background:' + c.bg + ' !important;background-color:' + c.bg + ' !important;color:' + c.fg + ' !important;font-weight:700 !important;padding:4px 10px !important;border-radius:999px !important;border:' + (c.bd ? '1px solid ' + c.bd : '0') + ' !important;';
  }
  document.querySelectorAll('[data-etab]').forEach(function (b) {
    b.addEventListener('click', function () {
      etab = b.getAttribute('data-etab');
      document.querySelectorAll('[data-etab]').forEach(function (x) { x.classList.toggle('on', x === b); x.setAttribute('aria-selected', String(x === b)); });
      draw();
    });
  });
  document.querySelectorAll('[data-type]').forEach(function (b) {
    b.addEventListener('click', function () {
      type = b.getAttribute('data-type');
      document.querySelectorAll('[data-type]').forEach(function (x) { x.classList.toggle('on', x === b); x.setAttribute('aria-selected', String(x === b)); });
      draw();
    });
  });
  input.addEventListener('input', draw);
  draw();
})();
