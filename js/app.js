/* ==========================================================
   Trampo Acessível – lógica compartilhada por todas as telas
   Protótipo sem servidor: os dados ficam no localStorage do navegador.
   ========================================================== */
(function () {
  'use strict';

  /* ---------------------------------------------------------
     Armazenamento (localStorage com reserva em memória)
     --------------------------------------------------------- */
  var PREFIX = 'trampo:';
  var memory = {};

  function read(key, fallback) {
    try {
      var raw = window.localStorage.getItem(PREFIX + key);
      return raw === null ? fallback : JSON.parse(raw);
    } catch (e) {
      return Object.prototype.hasOwnProperty.call(memory, key) ? memory[key] : fallback;
    }
  }

  function write(key, value) {
    try {
      window.localStorage.setItem(PREFIX + key, JSON.stringify(value));
    } catch (e) {
      memory[key] = value;
    }
  }

  /* ---------------------------------------------------------
     Utilitários
     --------------------------------------------------------- */
  var JOBS = window.TRAMPO_JOBS || [];
  var body = document.body;
  var PAGE = body.getAttribute('data-page');
  var AUTH = body.getAttribute('data-auth');
  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function $(sel, ctx) { return (ctx || document).querySelector(sel); }
  function $all(sel, ctx) { return Array.prototype.slice.call((ctx || document).querySelectorAll(sel)); }

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function norm(s) {
    return String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  }

  function jobById(id) {
    return JOBS.filter(function (j) { return j.id === id; })[0] || null;
  }

  /* ---------------------------------------------------------
     Aviso na tela (lido por leitores de tela)
     --------------------------------------------------------- */
  var toastEl = null;
  var toastTimer = null;

  function ensureToast() {
    if (toastEl) return toastEl;
    toastEl = document.createElement('div');
    toastEl.id = 'toast';
    toastEl.className = 'toast';
    toastEl.setAttribute('role', 'status');
    toastEl.setAttribute('aria-live', 'polite');
    document.body.appendChild(toastEl);
    return toastEl;
  }

  function toast(message, kind) {
    var el = ensureToast();
    el.className = 'toast show' + (kind ? ' ' + kind : '');
    el.textContent = message;
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(function () { el.classList.remove('show'); }, 4500);
  }

  var SOON = 'Esta área ainda está em desenvolvimento. Em breve!';

  /* ---------------------------------------------------------
     Contas e sessão
     --------------------------------------------------------- */
  function getUsers() { return read('users', []); }
  function saveUsers(list) { write('users', list); }

  function currentUser() {
    var email = read('session', null);
    if (!email) return null;
    return getUsers().filter(function (u) { return u.email === email; })[0] || null;
  }

  function updateUser(user) {
    var list = getUsers().map(function (u) { return u.email === user.email ? user : u; });
    saveUsers(list);
  }

  var user = currentUser();

  // Telas que exigem login
  if (AUTH === 'required' && !user) {
    window.location.replace('login.html');
    return;
  }

  /* ---------------------------------------------------------
     Validações
     --------------------------------------------------------- */
  function validEmail(v) {
    return v.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);
  }

  function digits(s) { return String(s).replace(/\D/g, ''); }

  function validCPF(v) {
    var d = digits(v);
    if (d.length !== 11 || /^(\d)\1{10}$/.test(d)) return false;
    for (var t = 9; t < 11; t++) {
      var sum = 0;
      for (var i = 0; i < t; i++) sum += parseInt(d.charAt(i), 10) * (t + 1 - i);
      var check = ((sum * 10) % 11) % 10;
      if (check !== parseInt(d.charAt(t), 10)) return false;
    }
    return true;
  }

  function formatCPF(v) {
    var d = digits(v).slice(0, 11);
    var out = d.slice(0, 3);
    if (d.length > 3) out += '.' + d.slice(3, 6);
    if (d.length > 6) out += '.' + d.slice(6, 9);
    if (d.length > 9) out += '-' + d.slice(9, 11);
    return out;
  }

  function parseAge(v) {
    var m = /^\s*(\d{1,3})\s*(anos?)?\s*$/i.exec(v);
    return m ? parseInt(m[1], 10) : NaN;
  }

  // Cada validador devolve '' (ok) ou a mensagem de erro.
  var V = {
    email: function (v) {
      v = v.trim();
      if (!v) return 'Digite seu e-mail.';
      if (!validEmail(v)) return 'Digite um e-mail válido, como seunome@exemplo.com.';
      return '';
    },
    cpf: function (v) {
      if (!v.trim()) return 'Digite seu CPF.';
      if (!validCPF(v)) return 'CPF inválido. Confira os números digitados.';
      return '';
    },
    nome: function (v) {
      v = v.trim().replace(/\s+/g, ' ');
      if (!v) return 'Digite seu nome completo.';
      if (!/^[\p{L}' .-]+$/u.test(v)) return 'Use apenas letras no nome.';
      if (v.split(' ').length < 2 || v.length < 5) return 'Digite nome e sobrenome.';
      return '';
    },
    idade: function (v) {
      if (!v.trim()) return 'Digite sua idade.';
      var n = parseAge(v);
      if (isNaN(n)) return 'Digite apenas números na idade.';
      if (n < 1) return 'Idade inválida.';
      if (n > 140) return 'Idade inválida: o máximo permitido é 140 anos.';
      return '';
    },
    senha: function (v) {
      if (!v) return 'Digite sua senha.';
      if (v.length < 8) return 'A senha precisa ter pelo menos 8 caracteres.';
      return '';
    },
    texto: function (msg) {
      return function (v) { return v.trim() ? '' : msg; };
    }
  };

  function setError(id, message) {
    var box = document.getElementById('err-' + id);
    var input = document.getElementById(id);
    if (box) { box.textContent = message || ''; box.hidden = !message; }
    if (input) {
      if (message) input.setAttribute('aria-invalid', 'true');
      else input.removeAttribute('aria-invalid');
    }
    return !message;
  }

  function checkedDef(form) {
    var el = form.querySelector('input[name="deficiencia"]:checked');
    return el ? el.value : '';
  }

  function setRadio(form, value) {
    $all('input[name="deficiencia"]', form).forEach(function (r) { r.checked = r.value === value; });
  }

  function checkDef(form) {
    return setError('deficiencia', checkedDef(form) ? '' : 'Selecione uma opção.');
  }

  // Valida os campos da lista; foca no primeiro com erro.
  function runChecks(form, list) {
    var firstBad = null;
    list.forEach(function (item) {
      var el = document.getElementById(item[0]);
      var ok = setError(item[0], item[1](el.value));
      if (!ok && !firstBad) firstBad = el;
    });
    return firstBad;
  }

  function liveValidate(form, list) {
    list.forEach(function (item) {
      var el = document.getElementById(item[0]);
      if (!el) return;
      el.addEventListener('blur', function () { setError(item[0], item[1](el.value)); });
      el.addEventListener('input', function () {
        if (el.getAttribute('aria-invalid') === 'true') setError(item[0], item[1](el.value));
      });
    });
    $all('input[name="deficiencia"]', form).forEach(function (r) {
      r.addEventListener('change', function () { setError('deficiencia', ''); });
    });
  }

  function focusFirst(form, firstBad, defOk) {
    if (firstBad) { firstBad.focus(); return; }
    if (!defOk) {
      var r = form.querySelector('input[name="deficiencia"]');
      if (r) r.focus();
    }
  }

  function bindCpfMask() {
    var cpf = document.getElementById('cpf');
    if (!cpf) return;
    cpf.addEventListener('input', function () { cpf.value = formatCPF(cpf.value); });
  }

  /* ---------------------------------------------------------
     Elementos comuns: atalhos laterais, cartões, busca do cabeçalho
     --------------------------------------------------------- */
  function scrollBehavior() { return reduceMotion ? 'auto' : 'smooth'; }

  function initCommon() {
    document.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-action]');
      if (!btn) return;
      var action = btn.getAttribute('data-action');
      if (action === 'soon') {
        toast(btn.getAttribute('data-msg') || SOON, 'warn');
      } else if (action === 'top') {
        window.scrollTo({ top: 0, behavior: scrollBehavior() });
      } else if (action === 'scroll') {
        var target = document.getElementById(btn.getAttribute('data-target'));
        if (target) {
          target.scrollIntoView({ behavior: scrollBehavior(), block: 'start' });
          target.focus({ preventScroll: true });
        }
      }
    });

    // Cartões da página inicial clicáveis por inteiro
    $all('.cta-card').forEach(function (card) {
      card.addEventListener('click', function (e) {
        if (e.target.closest('a, button')) return;
        var href = card.getAttribute('data-href');
        if (href) window.location.href = href;
        else toast(SOON, 'warn');
      });
    });

    // Busca no cabeçalho (nas telas que não são a própria busca)
    var form = $('.search-form');
    if (form && PAGE !== 'vagas') {
      var input = $('input', form);
      var dest = AUTH === 'required' ? 'vagas.html' : 'cadastro.html';
      input.addEventListener('click', function () { window.location.href = dest; });
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        var q = input.value.trim();
        window.location.href = dest === 'vagas.html' && q ? dest + '?q=' + encodeURIComponent(q) : dest;
      });
    }
  }

  /* ---------------------------------------------------------
     Favoritos e envio de currículo (por usuário)
     --------------------------------------------------------- */
  function listKey(name) { return name + ':' + (user ? user.email : 'visitante'); }
  function favorites() { return read(listKey('fav'), []); }
  function sentList() { return read(listKey('sent'), []); }

  function toggleFavorite(id) {
    var list = favorites();
    var i = list.indexOf(id);
    if (i >= 0) list.splice(i, 1); else list.push(id);
    write(listKey('fav'), list);
    refreshFavorites();
  }

  function refreshFavorites() {
    var list = favorites();
    $all('[data-fav]').forEach(function (btn) {
      var on = list.indexOf(btn.getAttribute('data-fav')) >= 0;
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
      btn.classList.toggle('is-fav', on);
      var star = $('.star', btn);
      if (star) star.textContent = on ? '★' : '☆';
    });
    if (PAGE === 'perfil') renderFavoriteList();
  }

  function cardHTML(job, opts) {
    opts = opts || {};
    var heading = opts.h || 'h2';
    return '<article class="job-card" data-job="' + esc(job.id) + '">' +
      '<header class="job-head"><span class="job-logo"><img src="' + esc(job.logo) + '" alt=""></span>' +
      '<' + heading + ' class="job-company">' + esc(job.empresa) + '</' + heading + '></header>' +
      '<h3 class="job-title">' + esc(job.titulo) + '</h3>' +
      (opts.compact ? '' : '<p class="job-sum">' + esc(job.resumo) + '</p>') +
      '<ul class="job-meta"><li>' + esc(job.cidade) + '</li><li>' + esc(job.modalidade) + '</li>' +
      '<li>' + esc(job.contrato) + '</li><li>' + esc(job.salario) + '</li></ul>' +
      '<p class="job-badge">EXCLUSIVO PCD</p>' +
      '<div class="job-actions">' +
      '<a class="btn-blue" href="' + esc(job.pagina) + '" aria-label="Verificar a vaga da ' + esc(job.empresa) + '">Verificar a vaga</a>' +
      '<button type="button" class="btn-fav" data-fav="' + esc(job.id) + '" aria-pressed="false" aria-label="Favoritar vaga da ' + esc(job.empresa) + '">Favoritar <span class="star" aria-hidden="true">☆</span></button>' +
      '</div></article>';
  }

  function renderFavoriteList() {
    var box = document.getElementById('favoritos');
    var empty = document.getElementById('fav-vazio');
    if (!box) return;
    var ids = favorites();
    var jobs = JOBS.filter(function (j) { return ids.indexOf(j.id) >= 0; });
    box.innerHTML = jobs.map(function (j) { return cardHTML(j, { h: 'h3', compact: true }); }).join('');
    if (empty) empty.hidden = jobs.length > 0;
    $all('[data-fav]', box).forEach(function (btn) {
      btn.setAttribute('aria-pressed', 'true');
      btn.classList.add('is-fav');
      var star = $('.star', btn);
      if (star) star.textContent = '★';
    });
  }

  function initFavorites() {
    document.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-fav]');
      if (!btn) return;
      var id = btn.getAttribute('data-fav');
      var wasInProfile = PAGE === 'perfil';
      toggleFavorite(id);
      if (wasInProfile) {
        var title = document.getElementById('fav-titulo');
        if (title) { title.setAttribute('tabindex', '-1'); title.focus({ preventScroll: true }); }
      }
    });
    refreshFavorites();
  }

  function markSent(btn) {
    btn.textContent = 'Currículo enviado!';
    btn.setAttribute('aria-disabled', 'true');
  }

  function initSend() {
    var buttons = $all('[data-send]');
    if (!buttons.length) return;
    var sent = sentList();
    buttons.forEach(function (btn) {
      var id = btn.getAttribute('data-send');
      if (sent.indexOf(id) >= 0) markSent(btn);
      btn.addEventListener('click', function () {
        if (btn.getAttribute('aria-disabled') === 'true') return;
        var list = sentList();
        if (list.indexOf(id) < 0) list.push(id);
        write(listKey('sent'), list);
        markSent(btn);
        toast('O seu currículo foi enviado!');
      });
    });
  }

  /* ---------------------------------------------------------
     3* Cadastro
     --------------------------------------------------------- */
  function initCadastro() {
    var form = document.getElementById('form-cadastro');
    bindCpfMask();
    var checks = [
      ['email', V.email], ['cpf', V.cpf], ['nome', V.nome], ['idade', V.idade],
      ['senha', function (v) { return !v ? 'Crie uma senha.' : V.senha(v); }],
      ['senha2', function (v) {
        if (!v) return 'Digite a senha novamente.';
        return v === document.getElementById('senha').value ? '' : 'As senhas não são iguais.';
      }]
    ];
    liveValidate(form, checks);
    document.getElementById('senha').addEventListener('input', function () {
      var s2 = document.getElementById('senha2');
      if (s2.getAttribute('aria-invalid') === 'true') setError('senha2', checks[5][1](s2.value));
    });

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var firstBad = runChecks(form, checks);
      var defOk = checkDef(form);
      if (firstBad || !defOk) { focusFirst(form, firstBad, defOk); return; }

      var email = document.getElementById('email').value.trim().toLowerCase();
      var cpf = digits(document.getElementById('cpf').value);
      var users = getUsers();
      if (users.some(function (u) { return u.email === email; })) {
        setError('email', 'Este e-mail já está cadastrado. Use “Entrar” para acessar sua conta.');
        document.getElementById('email').focus();
        return;
      }
      if (users.some(function (u) { return u.cpf && u.cpf === cpf; })) {
        setError('cpf', 'Este CPF já está cadastrado. Use “Entrar” para acessar sua conta.');
        document.getElementById('cpf').focus();
        return;
      }
      users.push({
        email: email,
        cpf: cpf,
        nome: document.getElementById('nome').value.trim().replace(/\s+/g, ' '),
        idade: parseAge(document.getElementById('idade').value),
        deficiencia: checkedDef(form),
        // Protótipo: em produção a senha deve ser tratada pelo servidor (nunca guardada em texto puro).
        senha: document.getElementById('senha').value
      });
      saveUsers(users);
      write('session', email);
      window.location.href = 'inicio.html';
    });
  }

  /* ---------------------------------------------------------
     4* Login
     --------------------------------------------------------- */
  function initLogin() {
    var form = document.getElementById('form-login');
    var checks = [['email', V.email], ['senha', V.senha]];
    liveValidate(form, checks);
    var general = document.getElementById('err-login');

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      general.hidden = true;
      var firstBad = runChecks(form, checks);
      if (firstBad) { firstBad.focus(); return; }

      var email = document.getElementById('email').value.trim().toLowerCase();
      var senha = document.getElementById('senha').value;
      var users = getUsers();
      var found = users.filter(function (u) { return u.email === email; })[0];

      if (found && found.senha !== senha) {
        general.textContent = 'E-mail ou senha incorretos. Confira os dados e tente de novo.';
        general.hidden = false;
        return;
      }
      if (!found) {
        // Protótipo: e-mail ainda não cadastrado entra com um perfil de demonstração (como na tela 8*).
        users.push({
          email: email, cpf: '', nome: 'José Fernando de Oliveira', idade: 26,
          deficiencia: 'Psicossocial', senha: senha, demo: true
        });
        saveUsers(users);
      }
      write('session', email);
      window.location.href = 'inicio.html';
    });
  }

  /* ---------------------------------------------------------
     7* Currículo
     --------------------------------------------------------- */
  function initCurriculo() {
    var form = document.getElementById('form-curriculo');
    var key = 'curriculo:' + user.email;
    var saved = read(key, null);
    var fileName = saved && saved.laudoNome ? saved.laudoNome : '';
    var fileText = document.getElementById('laudo-texto');
    var fileInput = document.getElementById('laudo');

    function showFile() {
      fileText.textContent = '';
      if (fileName) {
        var strong = document.createElement('span');
        strong.className = 'file-name';
        strong.textContent = fileName;
        fileText.appendChild(strong);
        fileText.appendChild(document.createTextNode(' (anexado – clique para trocar)'));
      } else {
        fileText.textContent = 'Inserir arquivo...';
      }
    }

    document.getElementById('resumo').value = saved ? saved.resumo : '';
    document.getElementById('experiencias').value = saved ? saved.experiencias : '';
    document.getElementById('formacoes').value = saved ? saved.formacoes : '';
    setRadio(form, saved ? saved.deficiencia : user.deficiencia);
    showFile();

    var checks = [
      ['resumo', V.texto('Escreva um resumo com suas habilidades e objetivos.')],
      ['formacoes', V.texto('Informe suas formações acadêmicas.')]
    ];
    liveValidate(form, checks);

    fileInput.addEventListener('change', function () {
      var f = fileInput.files && fileInput.files[0];
      if (!f) return;
      var isPdf = f.type === 'application/pdf' || /\.pdf$/i.test(f.name);
      if (!isPdf) { setError('laudo', 'Envie o laudo em formato PDF.'); fileInput.value = ''; return; }
      if (f.size > 10 * 1024 * 1024) { setError('laudo', 'O arquivo é grande demais. O limite é 10 MB.'); fileInput.value = ''; return; }
      setError('laudo', '');
      fileName = f.name;
      showFile();
    });

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var firstBad = runChecks(form, checks);
      var defOk = checkDef(form);
      if (firstBad || !defOk) { focusFirst(form, firstBad, defOk); return; }
      // O PDF em si precisa de um servidor para ser guardado; aqui só o nome do arquivo fica salvo.
      write(key, {
        resumo: document.getElementById('resumo').value.trim(),
        experiencias: document.getElementById('experiencias').value.trim(),
        formacoes: document.getElementById('formacoes').value.trim(),
        deficiencia: checkedDef(form),
        laudoNome: fileName
      });
      toast('Currículo salvo com sucesso!');
    });
  }

  /* ---------------------------------------------------------
     8* Perfil
     --------------------------------------------------------- */
  function initPerfil() {
    var form = document.getElementById('form-perfil');
    var nome = document.getElementById('nome');
    var idade = document.getElementById('idade');

    function show() {
      document.getElementById('info-nome').textContent = user.nome;
      document.getElementById('info-idade').textContent = user.idade + ' anos';
      document.getElementById('info-def').textContent = user.deficiencia;
      nome.value = user.nome;
      idade.value = user.idade + ' anos';
      setRadio(form, user.deficiencia);
    }
    show();

    var checks = [['nome', V.nome], ['idade', V.idade]];
    liveValidate(form, checks);

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var firstBad = runChecks(form, checks);
      var defOk = checkDef(form);
      if (firstBad || !defOk) { focusFirst(form, firstBad, defOk); return; }
      user.nome = nome.value.trim().replace(/\s+/g, ' ');
      user.idade = parseAge(idade.value);
      user.deficiencia = checkedDef(form);
      updateUser(user);
      show();
      toast('Informações atualizadas!');
    });
  }

  /* ---------------------------------------------------------
     10* Pesquisa de vagas
     --------------------------------------------------------- */
  function initVagas() {
    var list = document.getElementById('lista');
    var empty = document.getElementById('vazio');
    var status = document.getElementById('resultado');
    var filters = document.getElementById('filtros');
    var searchForm = $('.search-form');
    var searchInput = $('input', searchForm);

    // Só as três primeiras vagas existem nesta versão do protótipo.
    list.innerHTML = JOBS.map(function (j) { return cardHTML(j, { h: 'h2' }); }).join('');

    var q = new URLSearchParams(window.location.search).get('q');
    if (q) searchInput.value = q;

    function checkedValues(name) {
      return $all('input[name="' + name + '"]:checked', filters).map(function (i) { return i.value; });
    }

    function haystack(job) {
      return norm([job.empresa, job.titulo, job.cidade, job.uf, job.modalidade, job.contrato, job.resumo, job.texto].join(' '));
    }

    function matches(job, state) {
      // Deficiências: a vaga some se alguma marcada não está entre as aceitas por ela.
      if (state.def.length && job.deficienciasAceitas) {
        for (var i = 0; i < state.def.length; i++) {
          if (job.deficienciasAceitas.indexOf(state.def[i]) < 0) return false;
        }
      }
      // Ambiente: a vaga some se há ambientes marcados e o dela não está entre eles.
      if (state.amb.length && state.amb.indexOf(job.modalidade) < 0) return false;
      // Texto da barra de pesquisa: todas as palavras precisam aparecer.
      if (state.words.length) {
        var h = haystack(job);
        for (var k = 0; k < state.words.length; k++) {
          if (h.indexOf(state.words[k]) < 0) return false;
        }
      }
      return true;
    }

    function apply() {
      var state = {
        def: checkedValues('def'),
        amb: checkedValues('amb'),
        words: norm(searchInput.value).split(/\s+/).filter(Boolean)
      };
      var shown = 0;
      $all('.job-card', list).forEach(function (card) {
        var job = jobById(card.getAttribute('data-job'));
        var ok = job && matches(job, state);
        card.hidden = !ok;
        if (ok) shown++;
      });
      empty.hidden = shown > 0;
      status.textContent = shown === 0 ? 'Nenhuma vaga encontrada.' :
        shown + (shown === 1 ? ' vaga encontrada.' : ' vagas encontradas.');
    }

    filters.addEventListener('change', apply);
    filters.addEventListener('submit', function (e) { e.preventDefault(); });
    document.getElementById('limpar').addEventListener('click', function () {
      $all('input[type="checkbox"]', filters).forEach(function (c) { c.checked = false; });
      apply();
    });
    searchForm.addEventListener('submit', function (e) { e.preventDefault(); apply(); });
    searchInput.addEventListener('input', apply);
    apply();
    refreshFavorites();
  }

  /* ---------------------------------------------------------
     Início
     --------------------------------------------------------- */
  initCommon();

  switch (PAGE) {
    case 'cadastro': initCadastro(); break;
    case 'login': initLogin(); break;
    case 'curriculo': initCurriculo(); break;
    case 'perfil': initPerfil(); break;
    case 'vagas': initVagas(); break;
    default: break;
  }

  if (PAGE === 'vagas' || PAGE === 'perfil' || PAGE === 'vaga') initFavorites();
  initSend();

  /* VLibras (tradução para Libras) – carregado do serviço oficial do governo federal */
  window.addEventListener('load', function () {
    try {
      if (window.VLibras && window.VLibras.Widget) new window.VLibras.Widget('https://vlibras.gov.br/app');
    } catch (e) { /* sem internet: o restante do site continua funcionando */ }
  });
})();
