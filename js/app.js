/* 리릭메이커 — 앱 컨트롤러 (에디터 · 리릭 팩토리 · 기타 코드 · 내 곡 · 언어 · 표지) */
(function () {
  'use strict';

  var F = LM.Factory, C = LM.Chords, A = LM.Audio, I18 = LM.I18N;
  function t(k, v) { return I18.t(k, v); }
  function $(id) { return document.getElementById(id); }
  function el(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }

  var LS = {
    get: function (k, d) { try { var v = localStorage.getItem('lyricmaker.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem('lyricmaker.' + k, JSON.stringify(v)); } catch (e) {} }
  };

  var state = {
    tab: 'editor',
    editor: null,
    factory: { song: null, madeCount: LS.get('madeCount', 0) },
    chords: { text: '', moodId: 'tender', keyId: 'C', transpose: 0, capo: 0, style: 'arp', chart: null, sel: null, playing: false, mode: null, vocal: true, tempo: 1 },
    saved: LS.get('songs', [])
  };
  var sectionEls = {}; /* sectionId → {ta, est, rhyme, badge, card} */
  var chordRegistry = []; /* 클릭된 코드 객체 */
  var chartRowEls = []; /* chart.lines 인덱스 → DOM 줄 */
  var saveTimer = null, toastTimer = null;

  /* ───────── 공통 ───────── */
  function toast(msg) {
    var elx = $('toast');
    elx.textContent = msg;
    elx.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { elx.classList.remove('is-on'); }, 2200);
  }
  function copyText(txt) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(txt).catch(function () { return legacyCopy(txt); });
    }
    return Promise.resolve(legacyCopy(txt));
  }
  function legacyCopy(txt) {
    var ta = document.createElement('textarea');
    ta.value = txt; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); } catch (e) {}
    document.body.removeChild(ta);
  }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); }

  /* ───────── 표지 ───────── */
  function showCover() { $('cover').classList.remove('is-hidden'); }
  function hideCover() {
    $('cover').classList.add('is-hidden');
    try { sessionStorage.setItem('lyricmaker.coverSeen', '1'); } catch (e) {}
  }

  /* ───────── 탭 ───────── */
  function switchTab(name) {
    if (state.tab === 'chords' && name !== 'chords' && state.chords.playing) stopKaraoke();
    state.tab = name;
    document.querySelectorAll('.tab').forEach(function (b) {
      var on = b.getAttribute('data-tab') === name;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    ['editor', 'factory', 'chords', 'saved'].forEach(function (n) {
      $('panel-' + n).hidden = n !== name;
    });
    if (name === 'saved') renderSaved();
    if (name === 'chords' && state.chords.chart) renderChart(state.chords.chart);
  }

  /* ───────── 에디터 ───────── */
  function newEditorFromSong(song) {
    var secs = {};
    LM.SECTIONS.forEach(function (s) { secs[s.id] = (song.sections[s.id] || []).join('\n'); });
    return {
      title: song.title || '', genreId: song.genreId, bpm: song.genre.bpm, rhymeId: song.rhymeId,
      seed: song.seed, moodId: song.moodId, topicId: song.topicId, imageId: song.imageId, sections: secs
    };
  }

  function defaultEditor() {
    var saved = LS.get('editor', null);
    if (saved && saved.sections) {
      return saved;
    }
    var song = F.generate({ seed: 4821, lang: I18.getLang() });
    return newEditorFromSong(song);
  }

  function parseLines(text) {
    return String(text || '').replace(/\r/g, '').split('\n').map(function (l) { return l.replace(/\s+$/, ''); })
      .filter(function (l) { return l.trim().length > 0; });
  }
  function editorLines() {
    var out = {};
    LM.SECTIONS.forEach(function (s) { out[s.id] = parseLines(state.editor.sections[s.id] || ''); });
    return out;
  }
  function saveEditorSoon() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(function () { LS.set('editor', state.editor); }, 250);
  }

  function buildGenreChips() {
    var wrap = $('edGenres');
    wrap.innerHTML = '';
    var lang = I18.getLang();
    LM.GENRES.forEach(function (g) {
      var b = el('button', 'genre-chip' + (state.editor.genreId === g.id ? ' is-on' : ''));
      b.type = 'button';
      b.setAttribute('role', 'radio');
      b.setAttribute('aria-checked', state.editor.genreId === g.id ? 'true' : 'false');
      b.dataset.genre = g.id;
      b.innerHTML = '<span aria-hidden="true">' + g.emoji + '</span><span>' + esc(g[lang] || g.ko) + '</span>';
      if (state.editor.genreId === g.id) b.style.background = 'linear-gradient(180deg, ' + g.accent + ', ' + g.accent + ')';
      b.addEventListener('click', function () {
        state.editor.genreId = g.id;
        state.editor.bpm = g.bpm;
        $('edBpm').value = g.bpm;
        buildGenreChips();
        updateEditorStats();
        saveEditorSoon();
      });
      wrap.appendChild(b);
    });
    /* 선택된 장르 칩이 보이도록 가로 스크롤 맞추기 */
    var on = wrap.querySelector('.genre-chip.is-on');
    if (on) wrap.scrollLeft = Math.max(0, on.offsetLeft - wrap.offsetLeft - 24);
  }

  function buildRhymeSelects() {
    var lang = I18.getLang();
    ['edRhyme', 'fRhyme'].forEach(function (id) {
      var sel = $(id);
      var cur = sel.value;
      sel.innerHTML = '';
      if (id === 'fRhyme') { var o0 = el('option', '', '🎲 …'); o0.value = ''; sel.appendChild(o0); }
      LM.RHYMES.forEach(function (r) {
        var o = el('option', '', r[lang] || r.ko);
        o.value = r.id;
        sel.appendChild(o);
      });
      if (cur) sel.value = cur;
    });
    $('edRhyme').value = state.editor.rhymeId;
  }

  function buildEditorSections() {
    var wrap = $('edSections');
    wrap.innerHTML = '';
    sectionEls = {};
    var lang = I18.getLang();
    LM.SECTIONS.forEach(function (sec) {
      var card = el('article', 'sec-card');
      card.dataset.sec = sec.id;
      var head = el('header', 'sec-head');
      var name = el('div', 'sec-name');
      var time = el('span', 'sec-time', F.fmtTime(sec.t));
      var nm = el('b', '', LM.SECTION_NAMES[sec.id][lang] || LM.SECTION_NAMES[sec.id].ko);
      var est = el('span', 'sec-est');
      name.appendChild(time); name.appendChild(nm); name.appendChild(est);
      var tools = el('div', 'sec-tools');
      var badge = el('span', 'rhyme-badge');
      var rb = el('button', 'mini-btn', '🎲');
      rb.type = 'button';
      rb.title = t('editor.reroll');
      rb.setAttribute('aria-label', t('editor.reroll'));
      rb.addEventListener('click', function () { rerollSection(sec.id); });
      tools.appendChild(badge); tools.appendChild(rb);
      head.appendChild(name); head.appendChild(tools);

      var ta = el('textarea', 'sec-ta');
      ta.setAttribute('spellcheck', 'false');
      ta.rows = 4;
      ta.placeholder = LM.SECTION_HINTS[sec.id][lang] || LM.SECTION_HINTS[sec.id].ko;
      ta.setAttribute('aria-label', LM.SECTION_NAMES[sec.id][lang] || sec.id);
      ta.value = state.editor.sections[sec.id] || '';
      ta.addEventListener('input', function () {
        state.editor.sections[sec.id] = ta.value;
        autoGrow(ta);
        updateSectionStats(sec.id);
        updateEditorStats();
        saveEditorSoon();
      });
      var strip = el('div', 'rhyme-strip');
      card.appendChild(head); card.appendChild(ta); card.appendChild(strip);
      wrap.appendChild(card);
      sectionEls[sec.id] = { card: card, ta: ta, est: est, badge: badge, strip: strip, nm: nm };
      autoGrow(ta);
    });
  }

  function autoGrow(ta) {
    ta.style.height = 'auto';
    ta.style.height = Math.max(76, ta.scrollHeight + 4) + 'px';
  }

  function rhymeCheckSection(secId) {
    var lines = parseLines(state.editor.sections[secId] || '');
    var rhyme = LM.RHYMES.filter(function (r) { return r.id === state.editor.rhymeId; })[0] || LM.RHYMES[0];
    var sig = rhyme.sig;
    var groups = {}, order = [];
    lines.forEach(function (ln, i) {
      var g = sig[i % sig.length];
      if (!groups[g]) { groups[g] = []; order.push(g); }
      groups[g].push(ln);
    });
    var pairs = [], ok = 0, total = 0;
    order.forEach(function (g) {
      var arr = groups[g];
      for (var i = 1; i < arr.length; i++) {
        var a = arr[i - 1], b = arr[i];
        var ka = F.rhymeKey(a, I18.getLang() === 'en' ? 'en' : 'ko'), kb = F.rhymeKey(b, I18.getLang() === 'en' ? 'en' : 'ko');
        var match = ka !== '' && ka === kb;
        total++; if (match) ok++;
        pairs.push({ a: a, b: b, match: match });
      }
    });
    return { pairs: pairs, ok: ok, total: total, lines: lines };
  }

  function updateSectionStats(secId) {
    var s = sectionEls[secId];
    if (!s) return;
    var sec = LM.SECTIONS.filter(function (x) { return x.id === secId; })[0];
    var genre = LM.GENRE_BY_ID[state.editor.genreId] || LM.GENRES[0];
    var lines = parseLines(state.editor.sections[secId] || '');
    var lang = I18.getLang();
    var est = F.sectionSeconds(genre, lines, lang === 'ja' ? 'ja' : lang === 'en' ? 'en' : 'ko', sec.pad);
    var syl = lines.reduce(function (a, l) { return a + F.countSyllables(l, lang === 'ja' ? 'ja' : lang === 'en' ? 'en' : 'ko'); }, 0);
    s.est.textContent = t('editor.secEst') + ' ' + F.fmtTime(est) + ' · ' + t('editor.syl', { n: syl });
    var chk = rhymeCheckSection(secId);
    if (chk.total > 0) {
      s.badge.textContent = t('editor.rhymeOk', { n: chk.ok, t: chk.total });
      s.badge.className = 'rhyme-badge' + (chk.ok > 0 ? '' : ' none');
    } else {
      s.badge.textContent = t('editor.rhymeOff');
      s.badge.className = 'rhyme-badge none';
    }
    s.strip.innerHTML = '';
    chk.pairs.forEach(function (p) {
      var chip = el('span', 'rhyme-pair ' + (p.match ? 'ok' : 'no'));
      var wa = p.a.length > 10 ? '…' + p.a.slice(-9) : p.a;
      var wb = p.b.length > 10 ? '…' + p.b.slice(-9) : p.b;
      chip.innerHTML = esc(wa) + ' <b>' + (p.match ? '✓' : '✕') + '</b> ' + esc(wb);
      s.strip.appendChild(chip);
    });
  }

  function updateEditorStats() {
    var genre = LM.GENRE_BY_ID[state.editor.genreId] || LM.GENRES[0];
    var lang = I18.getLang(); var lg = lang === 'ja' ? 'ja' : lang === 'en' ? 'en' : 'ko';
    var lines = editorLines();
    var est = F.estimate(lines, genre, lg);
    var total = Math.round(est.total);
    var dur = $('edDur'), fill = $('edGaugeFill'), gauge = $('edGauge'), sub = $('edDurSub');
    dur.textContent = F.fmtTime(total);
    /* 바 최대 6:24(384초) 기준 → 4:00 = 62.5% */
    fill.style.width = Math.min(100, (total / 384) * 100) + '%';
    gauge.classList.remove('good', 'short', 'long');
    var cls, msg;
    if (total < 222) { cls = 'short'; msg = t('editor.short'); }
    else if (total > 258) { cls = 'long'; msg = t('editor.long'); }
    else { cls = 'good'; msg = t('editor.good'); }
    gauge.classList.add(cls);
    var syl = 0;
    LM.SECTIONS.forEach(function (s) { (lines[s.id] || []).forEach(function (l) { syl += F.countSyllables(l, lg); }); });
    sub.textContent = msg + ' · ' + t('editor.syl', { n: syl });
  }

  function refreshEditorAll() {
    buildGenreChips();
    buildRhymeSelects();
    buildEditorSections();
    $('edTitle').value = state.editor.title || '';
    $('edBpm').value = state.editor.bpm || 72;
    LM.SECTIONS.forEach(function (s) { updateSectionStats(s.id); });
    updateEditorStats();
  }

  function applySongToEditor(song) {
    state.editor = newEditorFromSong(song);
    refreshEditorAll();
    saveEditorSoon();
  }

  function rerollSection(secId) {
    var genre = LM.GENRE_BY_ID[state.editor.genreId] || LM.GENRES[0];
    var lines = F.rerollSection({
      genreId: state.editor.genreId, moodId: state.editor.moodId, topicId: state.editor.topicId,
      imageId: state.editor.imageId, rhymeId: state.editor.rhymeId
    }, secId, I18.getLang() === 'ja' ? 'ja' : I18.getLang() === 'en' ? 'en' : 'ko');
    if (!lines) return;
    var text = lines.join('\n');
    state.editor.sections[secId] = text;
    if (sectionEls[secId]) { sectionEls[secId].ta.value = text; autoGrow(sectionEls[secId].ta); }
    updateSectionStats(secId);
    updateEditorStats();
    saveEditorSoon();
  }

  function editorSongObject() {
    var genre = LM.GENRE_BY_ID[state.editor.genreId] || LM.GENRES[0];
    var mood = LM.MOODS.filter(function (m) { return m.id === state.editor.moodId; })[0] || null;
    var topic = LM.TOPICS.filter(function (x) { return x.id === state.editor.topicId; })[0] || null;
    var image = LM.IMAGES.filter(function (x) { return x.id === state.editor.imageId; })[0] || null;
    var rhyme = LM.RHYMES.filter(function (x) { return x.id === state.editor.rhymeId; })[0] || null;
    var lang = I18.getLang(); var lg = lang === 'ja' ? 'ja' : lang === 'en' ? 'en' : 'ko';
    var lines = editorLines();
    return {
      title: state.editor.title || '', genre: genre, mood: mood, topic: topic, image: image, rhyme: rhyme,
      lang: lg, sections: lines,
      style: F.styleLine(genre, mood, topic, image, lg)
    };
  }

  function editorLyricsPlain(withTags) {
    var lg = editorSongObject().lang;
    var lines = editorLines();
    if (withTags) return F.lyricsWithTags(lines, lg);
    var out = [];
    LM.SECTIONS.forEach(function (s) {
      var arr = lines[s.id] || [];
      if (!arr.length) return;
      out.push('[' + (LM.SECTION_NAMES[s.id][lg] || LM.SECTION_NAMES[s.id].ko) + ']');
      arr.forEach(function (l) { out.push(l); });
      out.push('');
    });
    return out.join('\n').trim();
  }

  /* ───────── Suno 모달 ───────── */
  function openSuno() {
    var song = editorSongObject();
    var hasAny = LM.SECTIONS.some(function (s) { return (state.editor.sections[s.id] || '').trim(); });
    if (!hasAny) { toast(t('toast.emptyLyrics')); return; }
    $('sunoStyle').textContent = song.style;
    $('sunoLyrics').textContent = F.lyricsWithTags(song.sections, song.lang);
    $('sunoModal').hidden = false;
  }
  function closeSuno() { $('sunoModal').hidden = true; }

  /* ───────── 리릭 팩토리 ───────── */
  function populateFactorySelects() {
    var lang = I18.getLang();
    function fill(id, items, labelFn) {
      var sel = $(id); var cur = sel.value; sel.innerHTML = '';
      var o0 = el('option', '', '🎲 ' + t('editor.rhyme').replace(/^.*$/, '') ); /* placeholder replaced below */
      o0.textContent = lang === 'ko' ? '🎲 랜덤' : lang === 'ja' ? '🎲 ランダム' : '🎲 Random';
      o0.value = ''; sel.appendChild(o0);
      items.forEach(function (it) { var o = el('option', '', labelFn(it)); o.value = it.id; sel.appendChild(o); });
      if (cur) sel.value = cur;
    }
    fill('fGenre', LM.GENRES, function (g) { return g.emoji + ' ' + (g[lang] || g.ko); });
    fill('fMood', LM.MOODS, function (m) { return m[lang] || m.ko; });
    fill('fTopic', LM.TOPICS, function (x) { return x[lang] || x.ko; });
    fill('fImage', LM.IMAGES, function (x) { return x.emoji ? x.emoji + ' ' + x.ko : '✦ ' + (x[lang] || x.ko); });
    fill('fRhyme', LM.RHYMES, function (r) { return r[lang] || r.ko; });
    $('fCombos').textContent = F.COMBOS.toLocaleString('en-US');
    $('fCombosUnit').textContent = t('factory.combosUnit');
  }

  function setFactorySelects(song) {
    $('fGenre').value = song.genre.id;
    $('fMood').value = song.mood.id;
    $('fTopic').value = song.topic.id;
    $('fImage').value = song.image.id;
    $('fRhyme').value = song.rhyme.id;
  }

  function findSelIdx(selId) {
    var v = $(selId).value; if (!v) return null;
    if (selId === 'fGenre') return LM.GENRES.findIndex(function (g) { return g.id === v; });
    if (selId === 'fMood') return LM.MOODS.findIndex(function (g) { return g.id === v; });
    if (selId === 'fTopic') return LM.TOPICS.findIndex(function (g) { return g.id === v; });
    if (selId === 'fImage') return LM.IMAGES.findIndex(function (g) { return g.id === v; });
    if (selId === 'fRhyme') return LM.RHYMES.findIndex(function (g) { return g.id === v; });
    return null;
  }

  function factoryGenerate(seed, useSelects) {
    var lg = I18.getLang(); var lang = lg === 'ja' ? 'ja' : lg === 'en' ? 'en' : 'ko';
    var opts = { lang: lang };
    if (seed != null) opts.seed = seed;
    else if (useSelects) {
      opts.genreId = findSelIdx('fGenre'); opts.moodId = findSelIdx('fMood'); opts.topicId = findSelIdx('fTopic');
      opts.imageId = findSelIdx('fImage'); opts.rhymeId = findSelIdx('fRhyme');
    } else {
      opts.seed = Math.floor(Math.random() * F.COMBOS);
    }
    var song = F.generate(opts);
    state.factory.song = song;
    state.factory.madeCount = (state.factory.madeCount || 0) + 1;
    LS.set('madeCount', state.factory.madeCount);
    setFactorySelects(song);
    renderFactoryResult(song);
    return song;
  }

  function renderFactoryResult(song) {
    $('fEmpty').hidden = true;
    $('fResult').hidden = false;
    $('fSeed').textContent = F.pad6(song.seed);
    $('fSeedInput').value = F.pad6(song.seed);
    $('fTitle').textContent = song.title;
    var lang = song.lang;
    var chips = $('fChips'); chips.innerHTML = '';
    function chip(cls, txt) { var c = el('span', 'chip ' + cls); c.innerHTML = txt; chips.appendChild(c); return c; }
    chip('c-genre', '<i>' + song.genre.emoji + '</i>' + esc(song.genre[lang] || song.genre.ko));
    chip('', '🎭 ' + esc(song.mood[lang] || song.mood.ko));
    chip('', '💡 ' + esc(song.topic[lang] || song.topic.ko));
    chip('', '✦ ' + esc(song.image[lang] || song.image.ko));
    chip('', '🎵 ' + esc(song.rhyme[lang] || song.rhyme.ko));
    chip('', '⏱ ' + F.fmtTime(song.estSec));
    var mc = '· ' + t('factory.madeCount', { n: state.factory.madeCount });
    $('fMadeCount').textContent = t('factory.madeCount', { n: state.factory.madeCount });
    $('fMadeCount2').textContent = mc;

    /* 가사 뷰 */
    var view = $('fLyrics'); view.innerHTML = '';
    var repeatIds = { pre2: 1, chorus2: 1, final: 1 };
    LM.SECTIONS.forEach(function (sec) {
      var lines = (song.sections[sec.id] || []).filter(function (l) { return l && l.trim(); });
      if (!lines.length) return;
      var box = el('div', 'ly-sec' + (repeatIds[sec.id] ? ' is-repeat' : ''));
      var head = el('div', 'ly-sec-head');
      head.appendChild(el('span', 'ly-sec-name', LM.SECTION_NAMES[sec.id][lang] || LM.SECTION_NAMES[sec.id].ko));
      head.appendChild(el('span', 'ly-sec-time', F.fmtTime(sec.t)));
      head.appendChild(el('span', 'ly-sec-est', t('editor.secEst') + ' ' + F.fmtTime(song.estPer[sec.id] || 0)));
      box.appendChild(head);
      /* 같은 끝운이 있는 줄 표시 */
      var keys = lines.map(function (l) { return F.rhymeKey(l, lang === 'en' ? 'en' : 'ko'); });
      lines.forEach(function (l, i) {
        var on = keys.some(function (k, j) { return j !== i && k && k === keys[i]; });
        var row = el('div', 'ly-line' + (on ? ' r-on' : ''));
        row.appendChild(el('span', 'rk'));
        row.appendChild(el('span', 'lt', l));
        box.appendChild(row);
      });
      view.appendChild(box);
    });
  }

  function parseSeedInput() {
    var raw = String($('fSeedInput').value || '').replace(/[^0-9]/g, '');
    if (!raw) { toast(t('toast.noSong')); return null; }
    var n = parseInt(raw, 10) % F.COMBOS;
    return n;
  }

  /* ───────── 내 곡 ───────── */
  function saveSongToLibrary(item) {
    if (!item || !item.title && !item.preview) { /* 제목 없어도 저장 */ }
    var songs = LS.get('songs', []);
    songs.unshift(item);
    if (songs.length > 60) songs = songs.slice(0, 60);
    state.saved = songs;
    LS.set('songs', songs);
    toast(t('toast.saved'));
  }

  function saveEditorSong() {
    var hasAny = LM.SECTIONS.some(function (s) { return (state.editor.sections[s.id] || '').trim(); });
    if (!hasAny) { toast(t('toast.saveEmpty')); return; }
    var song = editorSongObject();
    var firstLine = '';
    for (var i = 0; i < LM.SECTIONS.length; i++) {
      var arr = parseLines(state.editor.sections[LM.SECTIONS[i].id] || '');
      if (arr.length) { firstLine = arr[0]; break; }
    }
    saveSongToLibrary({
      id: 's' + Date.now(), title: state.editor.title || t('editor.emptyTitle'), genreId: state.editor.genreId,
      seed: state.editor.seed, moodId: state.editor.moodId, topicId: state.editor.topicId, imageId: state.editor.imageId,
      rhymeId: state.editor.rhymeId, bpm: state.editor.bpm, lang: song.lang, date: new Date().toISOString(),
      sections: JSON.parse(JSON.stringify(state.editor.sections)), preview: firstLine
    });
  }

  function renderSaved() {
    var wrap = $('savedList'); wrap.innerHTML = '';
    var lang = I18.getLang();
    $('savedCount').textContent = t('saved.count', { n: state.saved.length });
    if (!state.saved.length) {
      wrap.appendChild(el('div', 'card saved-empty', t('saved.empty')));
      return;
    }
    state.saved.forEach(function (it) {
      var g = LM.GENRE_BY_ID[it.genreId] || LM.GENRES[0];
      var card = el('div', 'saved-item');
      var top = el('div', 'saved-item-top');
      top.appendChild(el('span', 'saved-title', it.title || t('editor.emptyTitle')));
      var d = new Date(it.date);
      var ds = isNaN(d) ? '' : (d.getFullYear() + '.' + String(d.getMonth() + 1).padStart(2, '0') + '.' + String(d.getDate()).padStart(2, '0'));
      top.appendChild(el('span', 'saved-date', ds));
      card.appendChild(top);
      var meta = el('div', 'saved-meta');
      var c1 = el('span', 'chip c-genre'); c1.innerHTML = '<i>' + g.emoji + '</i>' + esc(g[lang] || g.ko); meta.appendChild(c1);
      if (it.seed != null) { var c2 = el('span', 'chip'); c2.textContent = 'SEED ' + F.pad6(it.seed); meta.appendChild(c2); }
      var c3 = el('span', 'chip'); c3.textContent = '⏱ ' + F.fmtTime(F.estimate(normalizeSec(it.sections), g, lgNorm(it.lang)).total); meta.appendChild(c3);
      card.appendChild(meta);
      card.appendChild(el('div', 'saved-preview', it.preview || ''));
      var acts = el('div', 'saved-actions');
      var bOpen = el('button', 'btn btn-sm btn-gold', t('saved.open')); bOpen.type = 'button';
      bOpen.addEventListener('click', function () { openSavedInEditor(it); });
      var bCh = el('button', 'btn btn-sm', t('saved.chords')); bCh.type = 'button';
      bCh.addEventListener('click', function () { sendSavedToChords(it); });
      var bDel = el('button', 'btn btn-sm btn-ghost', t('saved.delete')); bDel.type = 'button';
      bDel.addEventListener('click', function () {
        state.saved = state.saved.filter(function (x) { return x.id !== it.id; });
        LS.set('songs', state.saved);
        renderSaved(); toast(t('toast.deleted'));
      });
      acts.appendChild(bOpen); acts.appendChild(bCh); acts.appendChild(bDel);
      card.appendChild(acts);
      wrap.appendChild(card);
    });
  }
  function lgNorm(l) { return l === 'en' ? 'en' : l === 'ja' ? 'ja' : 'ko'; }
  function normalizeSec(secs) {
    var out = {};
    LM.SECTIONS.forEach(function (s) {
      var v = secs ? secs[s.id] : '';
      out[s.id] = Array.isArray(v) ? v : parseLines(v || '');
    });
    return out;
  }

  function openSavedInEditor(it) {
    state.editor = {
      title: it.title || '', genreId: it.genreId || 'ballad', bpm: it.bpm || (LM.GENRE_BY_ID[it.genreId] || LM.GENRES[0]).bpm,
      rhymeId: it.rhymeId || 'AABB', seed: it.seed != null ? it.seed : null, moodId: it.moodId || 'tender',
      topicId: it.topicId || 'firstlove', imageId: it.imageId || 'star',
      sections: {}
    };
    LM.SECTIONS.forEach(function (s) {
      var v = it.sections && it.sections[s.id];
      state.editor.sections[s.id] = Array.isArray(v) ? v.join('\n') : (v || '');
    });
    refreshEditorAll();
    saveEditorSoon();
    switchTab('editor');
    toast(t('toast.sentEditor'));
  }

  function sendSavedToChords(it) {
    var lines = normalizeSec(it.sections);
    var txt = F.lyricsWithTags(lines, lgNorm(it.lang));
    $('chLyrics').value = txt;
    state.chords.text = txt;
    LS.set('chordsText', txt);
    switchTab('chords');
    buildChordChart();
  }

  /* ───────── 기타 코드 ───────── */
  function populateChordSelects() {
    var lang = I18.getLang();
    var ms = $('chMood'); ms.innerHTML = '';
    LM.CHORD_MOODS.forEach(function (m) { var o = el('option', '', m[lang] || m.ko); o.value = m.id; ms.appendChild(o); });
    ms.value = state.chords.moodId;
    var ks = $('chKey'); ks.innerHTML = '';
    LM.KEYS.forEach(function (k) { var o = el('option', '', k.id); o.value = k.id; ks.appendChild(o); });
    ks.value = state.chords.keyId;
    updateChordControls();
  }

  function updateChordControls() {
    $('capoVal').textContent = state.chords.capo;
    var tr = state.chords.transpose;
    $('trVal').textContent = (tr > 0 ? '+' : '') + tr;
    var arp = state.chords.style === 'arp' || state.chords.style === 'arp7';
    $('chStyle').textContent = arp ? t('chords.styleArp') : t('chords.styleStrum');
    $('chStyle').classList.toggle('is-active', arp);
    var playing = !!state.chords.playing;
    var main = $('chPlay');
    main.textContent = playing ? t('chords.karaokePlaying') : t('chords.karaokePlay');
    main.classList.toggle('is-playing', playing);
    $('chGuitarOnly').classList.toggle('is-active', playing && state.chords.mode === 'guitar');
    $('chVocal').textContent = state.chords.vocal ? t('chords.vocalOn') : t('chords.vocalOff');
    $('chVocal').setAttribute('aria-pressed', state.chords.vocal ? 'true' : 'false');
    $('chVocal').classList.toggle('is-off', !state.chords.vocal);
    $('tempoVal').textContent = Math.round(state.chords.tempo * 100) + '%';
  }

  function buildChordChart() {
    var txt = $('chLyrics').value;
    if (!txt.trim()) { toast(t('chords.needLyrics')); return; }
    if (state.chords.playing) stopKaraoke();
    state.chords.text = txt;
    LS.set('chordsText', txt);
    var chart = C.buildChart(txt, {
      moodId: state.chords.moodId, keyId: state.chords.keyId, transpose: state.chords.transpose, capo: state.chords.capo,
      title: state.editor.title || '', progIndex: 0
    });
    state.chords.chart = chart;
    state.chords.sel = null;
    $('chHint').hidden = true;
    $('chOut').hidden = false;
    $('chTtsWarn').hidden = true;
    renderChart(chart);
    updateChartInfo(chart);
    updatePrintArea(chart);
  }

  function updateChartInfo(chart) {
    var info = t('chords.soundKey', { s: chart.soundingKey }) + ' · ' + t('chords.shapeKey', { k: chart.shapeKey });
    $('chKeyInfo').textContent = info;
    var parts = [];
    if (chart.capo) parts.push(t('chords.capoInfo', { c: chart.capo })); else parts.push(t('chords.noCapo'));
    if (chart.transpose) parts.push(t('chords.transposeInfo', { n: (chart.transpose > 0 ? '+' : '') + chart.transpose }));
    parts.push(chart.mood[I18.getLang()] || chart.mood.ko);
    parts.push('♩=' + chart.bpm);
    $('chSubInfo').textContent = parts.join(' · ');
  }

  function renderChart(chart) {
    var host = $('chChart'); host.innerHTML = '';
    chordRegistry = [];
    chartRowEls = [];
    var lang = I18.getLang();

    /* 사용한 코드 목록 (중복 제거, 등장 순) */
    var used = $('chChordsUsed'); used.innerHTML = '';
    var seen = {};
    chart.chords.forEach(function (c) {
      if (seen[c.name]) return; seen[c.name] = true;
      var chip = el('span', 'ch-chord', c.name);
      used.appendChild(chip);
    });

    chart.lines.forEach(function (ln, lnIdx) {
      if (ln.type === 'blank') {
        var bl = el('div', 'cl is-blank');
        host.appendChild(bl); chartRowEls[lnIdx] = bl;
        return;
      }
      if (ln.type === 'label') {
        var lb = el('div', 'cl is-label', ln.text);
        lb.dataset.line = lnIdx;
        host.appendChild(lb); chartRowEls[lnIdx] = lb;
        return;
      }
      var row = el('div', 'cl cl-line');
      row.dataset.line = lnIdx;
      row.dataset.name = ln.chords.map(function (c) { return c.name; }).join(' ');
      row.setAttribute('tabindex', '0');
      row.setAttribute('title', t('chords.lineTap'));
      var posArr = ln.chords.map(function (c) { return c.pos; });
      var regs = [];
      for (var i = 0; i < ln.chords.length; i++) {
        var start = posArr[i];
        var end = i + 1 < posArr.length ? posArr[i + 1] : ln.text.length;
        var seg = ln.text.slice(start, end);
        var ck = el('span', 'ck');
        var btn = el('button', 'ch-b', ln.chords[i].name);
        btn.type = 'button';
        btn.setAttribute('aria-label', ln.chords[i].name + ' chord');
        var regIdx = chordRegistry.length;
        chordRegistry.push(ln.chords[i]);
        regs.push(regIdx);
        btn.dataset.reg = regIdx;
        btn.addEventListener('click', function (e) {
          e.stopPropagation();
          selectChord(parseInt(this.dataset.reg, 10));
        });
        ck.appendChild(btn);
        ck.appendChild(el('span', 'lt', seg));
        row.appendChild(ck);
      }
      ln.__regs = regs;
      row.addEventListener('click', function (e) {
        if (e.target && e.target.closest && e.target.closest('.ch-b')) return;
        if (state.chords.chart) startKaraoke(lnIdx, state.chords.mode === 'guitar' ? { guitarOnly: true } : {});
      });
      row.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' && e.target === row) {
          e.preventDefault();
          startKaraoke(lnIdx, state.chords.mode === 'guitar' ? { guitarOnly: true } : {});
        }
      });
      chartRowEls[lnIdx] = row;
      host.appendChild(row);
    });
    /* 첫 코드 선택 표시 */
    if (chart.chords.length) selectChord(0, true);
  }

  function fmtFingering(shape) {
    var list = C.fingeringList(shape);
    var lang = I18.getLang();
    if (!list.length) {
      return shape.frets.every(function (f) { return f === 0; }) ? (lang === 'ko' ? '개방현' : lang === 'ja' ? '開放弦' : 'open strings') : '';
    }
    return list.map(function (x) {
      if (lang === 'en') return (x.str === '6' ? '6th' : x.str === '5' ? '5th' : x.str === '4' ? '4th' : x.str === '3' ? '3rd' : x.str === '2' ? '2nd' : '1st') + ' string · fret ' + x.fret;
      if (lang === 'ja') return x.str + '弦 ' + x.fret + 'フレット';
      return x.str + '번줄 ' + x.fret + '프렛';
    }).join(' · ');
  }

  function showChordDiagram(ch) {
    if (!ch) return;
    $('chDiagram').innerHTML = C.diagramSVG(ch.shape, ch.name);
    $('chDiagName').textContent = ch.name;
    $('chDiagSub').textContent = fmtFingering(ch.shape);
  }

  function selectChord(idx, silent) {
    var ch = chordRegistry[idx];
    if (!ch) return;
    state.chords.sel = idx;
    document.querySelectorAll('#chChart .ch-b').forEach(function (b) {
      b.classList.toggle('is-sel', b.dataset.reg === String(idx));
    });
    showChordDiagram(ch);
    if (!silent) A.playChord(ch.frets);
  }

  function setChordOpt(key, val) {
    state.chords[key] = val;
    if (state.chords.playing) stopKaraoke();
    updateChordControls();
    if (state.chords.chart) {
      state.chords.chart = C.buildChart(state.chords.text, {
        moodId: state.chords.moodId, keyId: state.chords.keyId, transpose: state.chords.transpose, capo: state.chords.capo,
        title: state.editor.title || ''
      });
      renderChart(state.chords.chart);
      updateChartInfo(state.chords.chart);
      updatePrintArea(state.chords.chart);
    }
  }

  /* ── 카라오케: 기타 반주 + 가사 읽어주기(TTS) 동시 재생 ── */
  function buildKaraokeSteps(chart) {
    var steps = [], lines = chart.lines;
    var fallback = chart.chords.length ? chart.chords[0] : null;
    lines.forEach(function (ln, i) {
      if (ln.type === 'label') {
        var next = null;
        for (var j = i + 1; j < lines.length; j++) {
          if (lines[j].type === 'line' && lines[j].chords && lines[j].chords.length) { next = lines[j].chords[0]; break; }
          if (lines[j].type === 'label') break;
        }
        var ch = next || fallback;
        if (!ch) return;
        var inst = /인트로|간주|인터루드|intro|interlude|outro|間奏|イントロ|アウトロ|instrumental/i.test(ln.text);
        steps.push({ kind: 'label', line: i, text: ln.text, chords: [ch], regs: [null], bars: inst ? 2 : 1 });
      } else if (ln.type === 'line') {
        if (!ln.chords || !ln.chords.length) return;
        fallback = ln.chords[ln.chords.length - 1];
        steps.push({
          kind: 'line', line: i, text: ln.text, chords: ln.chords.slice(),
          regs: (ln.__regs || []).slice(), bars: Math.max(1, ln.chords.length)
        });
      }
    });
    return steps;
  }

  function startKaraoke(fromLineIdx, opts) {
    opts = opts || {};
    var chart = state.chords.chart;
    if (!chart) { toast(t('chords.needLyrics')); return; }
    var steps = buildKaraokeSteps(chart);
    if (!steps.length) { toast(t('chords.needLyrics')); return; }
    var startStep = 0;
    if (fromLineIdx != null) {
      for (var i = 0; i < steps.length; i++) { if (steps[i].line >= fromLineIdx) { startStep = i; break; } }
    }
    var guitarOnly = !!opts.guitarOnly;
    state.chords.vocal = !guitarOnly;
    state.chords.mode = guitarOnly ? 'guitar' : 'karaoke';
    clearKaraokeHighlight();
    var warn = $('chTtsWarn');
    if (warn) warn.hidden = true;
    if (!guitarOnly && !LM.Karaoke.ttsSupported()) karaokeNotice('unsupported');
    var ok = LM.Karaoke.start({
      steps: steps, startIndex: startStep, bpm: chart.bpm, tempo: state.chords.tempo, style: state.chords.style,
      vocal: !guitarOnly,
      onStep: karaokeOnStep, onChord: karaokeOnChord, onNotice: karaokeNotice, onBeat: karaokeOnBeat, onEnd: karaokeOnEnd
    });
    state.chords.playing = !!ok;
    if (!ok) state.chords.mode = null;
    $('chOut').classList.toggle('is-live', !!ok);
    updateChordControls();
  }

  function stopKaraoke() {
    var had = LM.Karaoke.stop(); /* onEnd → karaokeOnEnd */
    if (!had) { karaokeOnEnd(); }
  }

  function karaokeOnEnd() {
    state.chords.playing = false;
    state.chords.mode = null;
    $('chOut').classList.remove('is-live');
    var bar = $('diagBar');
    if (bar) bar.classList.remove('is-pulse', 'is-pulse-strong');
    clearKaraokeHighlight();
    updateChordControls();
  }

  function karaokeNotice(kind) {
    var w = $('chTtsWarn');
    if (!w) return;
    w.textContent = kind === 'unsupported' ? t('chords.ttsUnsupported') : t('chords.ttsFailed');
    w.hidden = false;
  }

  function karaokeOnStep(step) {
    chartRowEls.forEach(function (r, i) {
      if (!r) return;
      r.classList.toggle('is-done', i < step.line && r.classList.contains('cl-line'));
      r.classList.toggle('is-playing', i === step.line);
    });
    var cur = chartRowEls[step.line];
    if (cur && cur.scrollIntoView) {
      try { cur.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch (e) { try { cur.scrollIntoView(); } catch (e2) {} }
    }
  }

  function karaokeOnChord(step, chordIdx) {
    var reg = step.regs ? step.regs[chordIdx] : null;
    document.querySelectorAll('#chChart .ch-b').forEach(function (b) {
      b.classList.toggle('is-playing', reg != null && b.dataset.reg === String(reg));
    });
    if (reg != null) selectChord(reg, true);
    else if (step.chords && step.chords[chordIdx]) showChordDiagram(step.chords[chordIdx]);
  }

  /* 스트럼 박자에 맞춘 운지 카드 미세 맥동 */
  function karaokeOnBeat(step, beatInBar) {
    var bar = $('diagBar');
    if (!bar) return;
    bar.classList.remove('is-pulse', 'is-pulse-strong');
    void bar.offsetWidth; /* 애니메이션 재시작 */
    bar.classList.add(beatInBar === 0 ? 'is-pulse-strong' : 'is-pulse');
  }

  function clearKaraokeHighlight() {
    document.querySelectorAll('#chChart .cl').forEach(function (r) { r.classList.remove('is-playing', 'is-done'); });
    document.querySelectorAll('#chChart .ch-b.is-playing').forEach(function (b) { b.classList.remove('is-playing'); });
  }

  function bumpTempo(d) {
    var v = Math.round((state.chords.tempo + d) * 10) / 10;
    state.chords.tempo = Math.max(0.7, Math.min(1.3, v));
    LM.Karaoke.setTempo(state.chords.tempo);
    updateChordControls();
  }

  function updatePrintArea(chart) {
    var area = $('printArea');
    var title = chart.title || t('editor.emptyTitle');
    var sub = t('chords.printSub');
    var info = t('chords.soundKey', { s: chart.soundingKey }) + ' · ' + t('chords.shapeKey', { k: chart.shapeKey }) + ' · ' +
      (chart.capo ? t('chords.capoInfo', { c: chart.capo }) : t('chords.noCapo')) + ' · ♩=' + chart.bpm;
    var h = '<h1>' + esc(title) + '</h1><div class="p-sub">' + esc(sub) + '</div><div class="p-tools">' + esc(info) + '</div>';
    chart.lines.forEach(function (ln) {
      if (ln.type === 'blank') { h += '<div class="p-blank"></div>'; return; }
      if (ln.type === 'label') { h += '<div class="p-label">' + esc(ln.text) + '</div>'; return; }
      h += '<div class="p-cl">';
      ln.chords.forEach(function (c, i) {
        var start = c.pos;
        var end = i + 1 < ln.chords.length ? ln.chords[i + 1].pos : ln.text.length;
        h += '<span class="p-ck"><span class="p-ch">' + esc(c.name) + '</span><span class="p-lt">' + esc(ln.text.slice(start, end)) + '</span></span>';
      });
      h += '</div>';
    });
    h += '<div class="p-foot">© DAONSOFT · 리릭메이커 (Lyric Maker)</div>';
    area.innerHTML = h;
  }

  function chordTxtDownload() {
    var chart = state.chords.chart;
    if (!chart) return;
    var title = (chart.title || t('editor.emptyTitle')) + ' — ' + t('tab.chords');
    var info = t('chords.soundKey', { s: chart.soundingKey }) + ' · ' + t('chords.shapeKey', { k: chart.shapeKey }) + ' · ' +
      (chart.capo ? t('chords.capoInfo', { c: chart.capo }) : t('chords.noCapo')) + ' · ♩=' + chart.bpm;
    var body = title + '\n' + info + '\n' + '='.repeat(40) + '\n\n' + C.chartToText(chart) + '\n\n© DAONSOFT · Lyric Maker\n';
    var blob = new Blob([body], { type: 'text/plain;charset=utf-8' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'lyricmaker-chords.txt';
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
    toast(t('toast.txtSaved'));
  }

  var SAMPLES = {
    ko: '[Verse 1]\n아침 햇살이 창문을 톡톡 두드려\n가벼운 운동화를 신고서 집을 나서\n바람이 볼을 간지럽히면 난 웃음이 나\n오늘은 어디로 가 볼까 떠나 볼까\n\n[Chorus]\n별처럼 밝게 웃어 봐요\n우리 함께라면 어디든 갈 수 있어\n즐거운 우리 추억을 노래해요\n오늘도 좋은 일이 생길 거야',
    en: '[Verse 1]\nMorning sunshine taps softly on my window\nTie my sneakers up and walk out the door\nThe gentle wind makes me smile again\nEvery step I take feels like a holiday\n\n[Chorus]\nShine like a star in the morning sun\nWe can go anywhere together as one\nSing it out loud, sing it out strong\nThis little song will carry us along',
    ja: '[Verse 1]\n朝の光が窓をトントン\nスニーカーを履いて外へ出よう\nやさしい風がほほえむ朝\n今日はどこへ行こうかな\n\n[Chorus]\n星のようにきらきら笑おう\n一緒ならどこへでも行ける\n大きな声で歌おうよ\n今日もいいことがありそう'
  };

  /* ───────── 언어 ───────── */
  function cycleLang() {
    var order = ['ko', 'en', 'ja'];
    var next = order[(order.indexOf(I18.getLang()) + 1) % 3];
    setLang(next);
  }
  function setLang(l) {
    if (state.chords.playing) stopKaraoke();
    I18.setLang(l);
    $('langBtn').textContent = l.toUpperCase();
    /* 동적 UI 다시 그리기 */
    buildGenreChips();
    buildRhymeSelects();
    /* 섹션 이름·힌트 갱신 (텍스트 내용은 유지) */
    LM.SECTIONS.forEach(function (sec) {
      var s = sectionEls[sec.id];
      if (!s) return;
      s.nm.textContent = LM.SECTION_NAMES[sec.id][l] || LM.SECTION_NAMES[sec.id].ko;
      s.ta.placeholder = LM.SECTION_HINTS[sec.id][l] || LM.SECTION_HINTS[sec.id].ko;
      updateSectionStats(sec.id);
    });
    updateEditorStats();
    populateFactorySelects();
    populateChordSelects();
    if (state.factory.song) {
      /* 같은 시드를 현재 언어로 다시 생성해 보여 준다 */
      var seed = state.factory.song.seed;
      state.factory.madeCount = Math.max(0, state.factory.madeCount - 1);
      factoryGenerate(seed, false);
    }
    if (state.chords.chart) {
      var txt = $('chLyrics').value;
      state.chords.chart = C.buildChart(txt, {
        moodId: state.chords.moodId, keyId: state.chords.keyId, transpose: state.chords.transpose, capo: state.chords.capo,
        title: state.editor.title || ''
      });
      renderChart(state.chords.chart); updateChartInfo(state.chords.chart); updatePrintArea(state.chords.chart);
    }
    if (state.tab === 'saved') renderSaved();
    updateChordControls();
  }

  /* ───────── 이벤트 연결 ───────── */
  function bind() {
    /* 표지 */
    $('coverStart').addEventListener('click', function () { hideCover(); });
    $('coverBtn').addEventListener('click', showCover);

    /* 탭 */
    document.querySelectorAll('.tab').forEach(function (b) {
      b.addEventListener('click', function () { switchTab(b.getAttribute('data-tab')); });
    });

    /* 언어 */
    $('langBtn').addEventListener('click', cycleLang);

    /* 에디터 */
    $('edTitle').addEventListener('input', function () { state.editor.title = this.value; saveEditorSoon(); });
    $('edBpm').addEventListener('input', function () {
      var v = parseInt(this.value, 10);
      if (!isNaN(v) && v >= 40 && v <= 220) { state.editor.bpm = v; saveEditorSoon(); }
    });
    $('edRhyme').addEventListener('change', function () {
      state.editor.rhymeId = this.value; saveEditorSoon();
      LM.SECTIONS.forEach(function (s) { updateSectionStats(s.id); });
    });
    $('edSave').addEventListener('click', saveEditorSong);
    $('edSuno').addEventListener('click', openSuno);
    $('edCopy').addEventListener('click', function () {
      var txt = editorLyricsPlain(true);
      if (!txt) { toast(t('toast.emptyLyrics')); return; }
      copyText(txt).then(function () { toast(t('toast.copied')); });
    });
    $('edClear').addEventListener('click', function () {
      LM.SECTIONS.forEach(function (s) {
        state.editor.sections[s.id] = '';
        if (sectionEls[s.id]) { sectionEls[s.id].ta.value = ''; autoGrow(sectionEls[s.id].ta); updateSectionStats(s.id); }
      });
      updateEditorStats(); saveEditorSoon(); toast(t('toast.cleared'));
    });
    $('edToChords').addEventListener('click', function () {
      var txt = editorLyricsPlain(true);
      if (!txt) { toast(t('toast.emptyLyrics')); return; }
      $('chLyrics').value = txt;
      state.chords.text = txt; LS.set('chordsText', txt);
      switchTab('chords');
      buildChordChart();
      toast(t('toast.sentChords'));
    });
    $('edPreview').addEventListener('click', function () {
      var txt = editorLyricsPlain(true);
      if (!txt) { toast(t('toast.emptyLyrics')); return; }
      $('chLyrics').value = txt;
      state.chords.text = txt; LS.set('chordsText', txt);
      switchTab('chords');
      buildChordChart();
      if (state.chords.chart) startKaraoke(null, {});
    });

    /* Suno */
    $('sunoClose').addEventListener('click', closeSuno);
    $('sunoClose2').addEventListener('click', closeSuno);
    $('sunoModal').addEventListener('click', function (e) { if (e.target === this) closeSuno(); });
    $('sunoCopyStyle').addEventListener('click', function () { copyText($('sunoStyle').textContent).then(function () { toast(t('toast.copied')); }); });
    $('sunoCopyLyrics').addEventListener('click', function () { copyText($('sunoLyrics').textContent).then(function () { toast(t('toast.copied')); }); });
    $('sunoCopyAll').addEventListener('click', function () {
      var all = 'Style: ' + $('sunoStyle').textContent + '\nTitle: ' + (state.editor.title || t('suno.untitled')) + '\n\n' + $('sunoLyrics').textContent;
      copyText(all).then(function () { toast(t('toast.copied')); });
    });

    /* 팩토리 */
    $('fGen').addEventListener('click', function () { factoryGenerate(null, false); });
    $('fGenFixed').addEventListener('click', function () { factoryGenerate(null, true); });
    $('fLoadSeed').addEventListener('click', function () {
      var n = parseSeedInput(); if (n == null) return;
      var song = factoryGenerate(n, false);
      toast(t('toast.seedLoaded', { s: F.pad6(song.seed) }));
    });
    $('fSeedInput').addEventListener('keydown', function (e) { if (e.key === 'Enter') $('fLoadSeed').click(); });
    $('fCopyLink').addEventListener('click', function () {
      var song = state.factory.song; if (!song) { toast(t('toast.noSong')); return; }
      var url = location.origin + location.pathname + '?seed=' + song.seed;
      copyText(url).then(function () { toast(t('toast.linkCopied')); });
    });
    $('fCopySeed').addEventListener('click', function () {
      var v = $('fSeedInput').value; if (!v) { toast(t('toast.noSong')); return; }
      copyText(v).then(function () { toast(t('toast.copied')); });
    });
    $('fSendEditor').addEventListener('click', function () {
      if (!state.factory.song) { toast(t('toast.noSong')); return; }
      applySongToEditor(state.factory.song);
      switchTab('editor');
      toast(t('toast.sentEditor'));
    });
    $('fSendChords').addEventListener('click', function () {
      var song = state.factory.song; if (!song) { toast(t('toast.noSong')); return; }
      var txt = F.lyricsWithTags(song.sections, song.lang);
      $('chLyrics').value = txt; state.chords.text = txt; LS.set('chordsText', txt);
      $('chLyrics').dataset.title = song.title;
      switchTab('chords');
      buildChordChart();
      toast(t('toast.sentChords'));
    });
    $('fCopyLyrics').addEventListener('click', function () {
      var song = state.factory.song; if (!song) return;
      copyText(F.lyricsWithTags(song.sections, song.lang)).then(function () { toast(t('toast.copied')); });
    });
    $('fSave').addEventListener('click', function () {
      var song = state.factory.song; if (!song) { toast(t('toast.noSong')); return; }
      var secs = {};
      LM.SECTIONS.forEach(function (s) { secs[s.id] = (song.sections[s.id] || []).join('\n'); });
      var first = (song.sections.verse1 && song.sections.verse1[0]) || '';
      saveSongToLibrary({
        id: 's' + Date.now() + '-' + song.seed, title: song.title, genreId: song.genreId, seed: song.seed,
        moodId: song.moodId, topicId: song.topicId, imageId: song.imageId, rhymeId: song.rhymeId, bpm: song.genre.bpm,
        lang: song.lang, date: new Date().toISOString(), sections: secs, preview: first
      });
    });

    /* 기타 코드 */
    $('chMood').addEventListener('change', function () {
      state.chords.moodId = this.value;
      var m = LM.CHORD_MOODS.filter(function (x) { return x.id === this.value; }.bind(this))[0];
      if (m) state.chords.style = (m.style === 'arp' || m.style === 'arp7') ? m.style : 'strum';
      setChordOpt('moodId', this.value);
    });
    $('chKey').addEventListener('change', function () { setChordOpt('keyId', this.value); });
    $('capoMinus').addEventListener('click', function () { setChordOpt('capo', Math.max(0, state.chords.capo - 1)); });
    $('capoPlus').addEventListener('click', function () { setChordOpt('capo', Math.min(7, state.chords.capo + 1)); });
    $('trMinus').addEventListener('click', function () { setChordOpt('transpose', Math.max(-6, state.chords.transpose - 1)); });
    $('trPlus').addEventListener('click', function () { setChordOpt('transpose', Math.min(6, state.chords.transpose + 1)); });
    $('chMake').addEventListener('click', buildChordChart);
    $('chPlay').addEventListener('click', function () {
      if (state.chords.playing && state.chords.mode === 'karaoke') { stopKaraoke(); return; }
      if (!state.chords.chart) { toast(t('chords.needLyrics')); return; }
      startKaraoke(null, {});
    });
    $('chGuitarOnly').addEventListener('click', function () {
      if (state.chords.playing && state.chords.mode === 'guitar') { stopKaraoke(); return; }
      if (!state.chords.chart) { toast(t('chords.needLyrics')); return; }
      startKaraoke(null, { guitarOnly: true });
    });
    $('chStop').addEventListener('click', function () { stopKaraoke(); });
    $('chVocal').addEventListener('click', function () {
      state.chords.vocal = !state.chords.vocal;
      if (state.chords.playing) {
        state.chords.mode = state.chords.vocal ? 'karaoke' : 'guitar';
        LM.Karaoke.setVocal(state.chords.vocal);
      }
      updateChordControls();
    });
    $('tempoMinus').addEventListener('click', function () { bumpTempo(-0.1); });
    $('tempoPlus').addEventListener('click', function () { bumpTempo(0.1); });
    $('chStyle').addEventListener('click', function () {
      var cur = state.chords.style;
      state.chords.style = (cur === 'arp' || cur === 'arp7') ? 'strum' : 'arp';
      LM.Karaoke.setStyle(state.chords.style);
      updateChordControls();
    });
    $('chPrint').addEventListener('click', function () {
      if (!state.chords.chart) { toast(t('chords.needLyrics')); return; }
      updatePrintArea(state.chords.chart);
      toast(t('toast.printReady'));
      setTimeout(function () { window.print(); }, 120);
    });
    $('chTxt').addEventListener('click', chordTxtDownload);
    $('chFromEditor').addEventListener('click', function () {
      var txt = editorLyricsPlain(true);
      if (!txt) { toast(t('toast.emptyLyrics')); return; }
      $('chLyrics').value = txt; state.chords.text = txt; LS.set('chordsText', txt);
      buildChordChart();
    });
    $('chSample').addEventListener('click', function () {
      var lg = I18.getLang() === 'ja' ? 'ja' : I18.getLang() === 'en' ? 'en' : 'ko';
      $('chLyrics').value = SAMPLES[lg];
      buildChordChart();
    });
    $('chClear').addEventListener('click', function () {
      if (state.chords.playing) stopKaraoke();
      $('chLyrics').value = ''; state.chords.text = ''; LS.set('chordsText', '');
      state.chords.chart = null; $('chOut').hidden = true; $('chHint').hidden = false;
      $('chTtsWarn').hidden = true;
      toast(t('toast.cleared'));
    });
    $('chLyrics').addEventListener('input', function () { state.chords.text = this.value; LS.set('chordsText', this.value); });
  }

  /* ───────── 시작 ───────── */
  function init() {
    I18.setLang(I18.getLang());
    $('langBtn').textContent = I18.getLang().toUpperCase();

    state.editor = defaultEditor();
    populateFactorySelects();
    refreshEditorAll();
    populateChordSelects();

    var ct = LS.get('chordsText', '');
    if (ct && typeof ct === 'string') { $('chLyrics').value = ct; state.chords.text = ct; }

    bind();

    /* 표지: 세션당 1회 */
    var seen = false;
    try { seen = sessionStorage.getItem('lyricmaker.coverSeen') === '1'; } catch (e) {}
    if (seen) $('cover').classList.add('is-hidden');

    /* URL: ?seed=4821  / ?tab=chords */
    var q = new URLSearchParams(location.search);
    if (q.get('tab') && ['editor', 'factory', 'chords', 'saved'].indexOf(q.get('tab')) >= 0) switchTab(q.get('tab'));
    if (q.get('seed')) {
      var s = parseInt(String(q.get('seed')).replace(/[^0-9]/g, ''), 10);
      if (!isNaN(s)) {
        var song = factoryGenerate(s % F.COMBOS, false);
        if (!q.get('tab')) switchTab('factory');
        try { history.replaceState(null, '', location.pathname); } catch (e) {}
      }
    }

    /* 서비스워커 */
    if ('serviceWorker' in navigator) {
      window.addEventListener('load', function () {
        navigator.serviceWorker.register('./sw.js').catch(function () {});
      });
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
