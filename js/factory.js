/* 리릭메이커 — 가사 생성 엔진 (시드 · 조사 처리 · 끝운 · 길이 추정 · Suno 프롬프트) */
(function () {
  'use strict';

  var GENRES = LM.GENRES, MOODS = LM.MOODS, TOPICS = LM.TOPICS, IMAGES = LM.IMAGES, RHYMES = LM.RHYMES;
  var DIMS = { genre: GENRES.length, mood: MOODS.length, topic: TOPICS.length, image: IMAGES.length, rhyme: RHYMES.length };
  var COMBOS = DIMS.genre * DIMS.mood * DIMS.topic * DIMS.image * DIMS.rhyme; /* 768,000 */

  /* 장르별 인트로 애드립 */
  var GENRE_INTRO = {
    ballad:  { ko: '우~ 우~ (허밍)',        en: 'Ooh… ooh… (humming)',          ja: 'ふ〜 ふ〜（ハミング）' },
    hiphop:  { ko: 'Yeah, uh — let’s go',    en: 'Yeah, uh — let’s go',           ja: 'Yeah, uh — let’s go' },
    kpop:    { ko: 'Hey! Listen to my heart', en: 'Hey! Listen to my heart',      ja: 'Hey! Listen to my heart' },
    rock:    { ko: 'Oh— yeah—!',             en: 'Oh— yeah—!',                    ja: 'Oh— yeah—!' },
    trot:    { ko: '어허~ 좋다~',            en: 'Eo-heo~ jo-ta~',                ja: 'アホ〜 チョッタ〜' },
    rnb:     { ko: 'Ooh… baby…',             en: 'Ooh… baby…',                    ja: 'Ooh… baby…' },
    citypop: { ko: 'Ah— 해질녘 바람…',        en: 'Ah— evening breeze…',           ja: 'Ah— 夕暮れの風…' },
    indie:   { ko: '라라라 라라라',           en: 'La la la, la la la',            ja: 'ラララ ラララ' },
    ost:     { ko: 'Ooh— ooh—',              en: 'Ooh— ooh—',                     ja: 'Ooh— ooh—' },
    edm:     { ko: 'Three, two, one — let’s go!', en: 'Three, two, one — let’s go!', ja: 'Three, two, one — let’s go!' },
    jazz:    { ko: 'Mm… mm… yeah…',          en: 'Mm… mm… yeah…',                 ja: 'Mm… mm… yeah…' },
    latin:   { ko: '¡Olé! ¡Vamos!',          en: '¡Olé! ¡Vamos!',                 ja: '¡Olé! ¡Vamos!' },
    funk:    { ko: 'Ow! Get down!',          en: 'Ow! Get down!',                 ja: 'Ow! Get down!' },
    country: { ko: 'Yeehaw… oh yeah',        en: 'Yeehaw… oh yeah',               ja: 'Yeehaw… oh yeah' },
    kids:    { ko: '안녕! 같이 노래해요!',     en: 'Hello! Let’s sing together!',   ja: 'こんにちは！いっしょに歌おう！' },
    gugak:   { ko: '아~ 아~ (구음)',          en: 'Ah~ ah~ (traditional chant)',   ja: 'あ〜 あ〜（伝統唱）' }
  };

  var TITLE_TPL = {
    ko: ['{I}처럼 {M} {T}', '{I}의 {T}', '{M} {T}', '{T:과} {I}', '{I} 아래 {T}', '{T:이} 머문 자리', '{I:과} {T} 사이', '{M} {I}처럼', '{T:을} 닮은 {I}'],
    en: ['{T} in the {I}', 'The {I} of {T}', '{M} {T}', '{T} and the {I}', 'Where the {I} Meet {T}', '{T} Under the {I}'],
    ja: ['{I}と{T}', '{M}{T}', '{I}の下の{T}', '{T}のうた', '{I}にのせて{T}', '{M}{I}と{T}']
  };

  /* ── 결정적 난수 (mulberry32) ── */
  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* ── 시드 ↔ 5차원 인덱스 (혼합 진법) ── */
  function seedToIdx(seed) {
    seed = ((Math.floor(seed) % COMBOS) + COMBOS) % COMBOS;
    var n = seed, g = n % DIMS.genre; n = Math.floor(n / DIMS.genre);
    var m = n % DIMS.mood; n = Math.floor(n / DIMS.mood);
    var t = n % DIMS.topic; n = Math.floor(n / DIMS.topic);
    var i = n % DIMS.image; n = Math.floor(n / DIMS.image);
    var r = n % DIMS.rhyme;
    return { genre: g, mood: m, topic: t, image: i, rhyme: r };
  }
  function idxToSeed(idx) {
    var n = idx.genre + DIMS.genre * (idx.mood + DIMS.mood * (idx.topic + DIMS.topic * (idx.image + DIMS.image * idx.rhyme)));
    return ((n % COMBOS) + COMBOS) % COMBOS;
  }
  function pad6(n) { var s = String(n); while (s.length < 6) s = '0' + s; return '#' + s; }

  /* ── 한글 조사 처리 ── */
  var JA_PARTICLE = { '을': 'を', '를': 'を', '이': 'が', '가': '가', '은': 'は', '는': 'は', '과': 'と', '와': 'と', '아': 'よ', '야': 'よ', '로': 'へ', '으로': 'へ', '의': 'の', '에': 'に', '에서': 'で', '도': 'も', '만': 'だけ', '처럼': 'のように', '같은': 'のような', '보다': 'より', '까지': 'まで' };
  function hasBatchim(word) {
    if (!word) return false;
    var ch = word.charCodeAt(word.length - 1);
    if (ch >= 0xAC00 && ch <= 0xD7A3) return ((ch - 0xAC00) % 28) !== 0;
    if (ch >= 48 && ch <= 57) return '013678'.indexOf(word[word.length - 1]) >= 0;
    return false;
  }
  function applyJosa(word, j, lang) {
    if (!j) return word;
    if (lang === 'en') return word;
    if (lang === 'ja') return word + (JA_PARTICLE[j] || '');
    var b = hasBatchim(word);
    var last = word.charAt(word.length - 1);
    switch (j) {
      case '은': return word + (b ? '은' : '는');
      case '이': return word + (b ? '이' : '가');
      case '을': return word + (b ? '을' : '를');
      case '과': return word + (b ? '과' : '와');
      case '아': return word + (b ? '아' : '야');
      case '로': return word + (b && last !== 'ㄹ' ? '으로' : '로');
      default: return word + j;
    }
  }

  /* ── 음절 수 · 라임 키 ── */
  function countSyllables(line, lang) {
    if (!line) return 0;
    var s = String(line).trim();
    if (!s) return 0;
    if (lang === 'en') {
      var words = s.match(/[A-Za-z’'\-]+/g) || [];
      var n = 0;
      words.forEach(function (w) {
        var m = w.toLowerCase().match(/[aeiouy]+/g);
        n += Math.max(1, m ? m.length : 1);
      });
      return n;
    }
    if (lang === 'ja') {
      var k = s.replace(/[\s。、！？!?.,「」『』（）()…—\-~〜]/g, '');
      return k.length;
    }
    /* 한국어: 한글 음절 1개 = 1, 영문/숫자는 1자당 0.6 (라운드) */
    var hangul = 0, latin = 0;
    for (var i = 0; i < s.length; i++) {
      var c = s.charCodeAt(i);
      if (c >= 0xAC00 && c <= 0xD7A3) hangul++;
      else if (/[A-Za-z0-9]/.test(s[i])) latin++;
    }
    return hangul + Math.round(latin * 0.6);
  }

  function rhymeKey(line, lang) {
    if (!line) return '';
    var s = String(line).replace(/[\s.,!?~…"'“”‘’()\[\]\-—·]+$/g, '').trim();
    if (!s) return '';
    if (lang === 'en') {
      var m = s.toLowerCase().match(/[a-z']+$/);
      if (!m) return '';
      var w = m[0].replace(/'/g, '');
      var v = w.match(/[aeiouy]+[^aeiouy]*$/);
      return v ? v[0] : w.slice(-2);
    }
    if (lang === 'ja') {
      var c = s.slice(-1);
      return c;
    }
    var ch = s.charCodeAt(s.length - 1);
    if (ch >= 0xAC00 && ch <= 0xD7A3) {
      var o = ch - 0xAC00;
      var vIdx = Math.floor(o / 28) % 21;
      var fin = o % 28;
      return vIdx + '_' + fin;
    }
    return s.slice(-1).toLowerCase();
  }

  /* ── 슬롯 채우기 ── */
  function pickWeighted(items, weights, rng) {
    var sum = 0, i;
    for (i = 0; i < weights.length; i++) sum += weights[i];
    var r = rng() * sum;
    for (i = 0; i < items.length; i++) { r -= weights[i]; if (r <= 0) return items[i]; }
    return items[items.length - 1];
  }

  function pickImage(ctx, tag) {
    var pool = tag ? IMAGES.filter(function (im) { return im.tags.indexOf(tag) >= 0; }) : IMAGES;
    if (!pool.length) pool = IMAGES;
    var weights = pool.map(function (im) {
      var w = 1 / (1 + 2 * (ctx.imgCount[im.id] || 0));
      if (ctx.image && im.id === ctx.image.id) w *= 2.2;
      return w;
    });
    var chosen = pickWeighted(pool, weights, ctx.rng);
    ctx.imgCount[chosen.id] = (ctx.imgCount[chosen.id] || 0) + 1;
    return chosen;
  }

  function moodWord(m, kind, lang) {
    if (lang === 'ko') return kind === 'Madv' ? m.adv : (kind === 'Mnoun' ? m.noun : m.adj);
    if (lang === 'en') return m.enAdj;
    return m.jaAdj;
  }

  function fillLine(tpl, ctx, skipImg) {
    return tpl.replace(/\{([IT])(?:@([a-z]+))?(?::([^}|]+))?\}|\{(Madv|Mnoun|M)\}/g, function (m, kind, tag, josa, mkind) {
      if (mkind) return moodWord(ctx.mood, mkind, ctx.lang);
      if (kind === 'I') {
        var im = skipImg && ctx._img ? ctx._img : pickImage(ctx, tag);
        var w = im[ctx.lang] || im.ko;
        return applyJosa(w, josa, ctx.lang);
      }
      if (kind === 'T') {
        var t = ctx.topic[ctx.lang + 'Noun'] || ctx.topic[ctx.lang] || ctx.topic.ko;
        return applyJosa(t, josa, ctx.lang);
      }
      return m;
    });
  }
  /* 표시용 이름 (토픽/무드/이미지 라벨) */
  function topicWord(topic, lang) { return topic[lang + 'Noun'] || topic[lang] || topic.ko; }
  function imageWord(im, lang) { return im[lang] || im.ko; }
  function moodLabel(m, lang) { return m[lang] || m.ko; }
  function genreLabel(g, lang) { return g[lang] || g.ko; }
  function rhymeLabel(r, lang) { return r[lang] || r.ko; }

  /* ── 길이 추정 ── */
  function sectionSeconds(genre, lines, lang, pad) {
    var syl = 0, n = 0;
    (lines || []).forEach(function (l) {
      if (l && l.trim()) { syl += countSyllables(l, lang); n++; }
    });
    return syl / genre.sylPerSec + n * genre.gap + (pad == null ? 0.8 : pad);
  }
  function estimate(sections, genre, lang) {
    var total = 0, per = {};
    LM.SECTIONS.forEach(function (sec) {
      var lines = sections[sec.id] || [];
      var s = sectionSeconds(genre, lines, lang, sec.pad);
      per[sec.id] = s; total += s;
    });
    return { total: total, per: per };
  }

  function fmtTime(sec) {
    sec = Math.max(0, Math.round(sec));
    var m = Math.floor(sec / 60), s = sec % 60;
    return m + ':' + (s < 10 ? '0' : '') + s;
  }

  /* ── 풀 생성 ── */
  function getBank(lang, family) {
    if (lang === 'ko') return LM.BANK_KO[family];
    if (lang === 'en') return LM.BANK_EN[family];
    return LM.BANK_JA[family];
  }
  function getHooks(lang, genreId) {
    if (lang === 'ko') return LM.GENRE_CHORUS_KO[genreId];
    if (lang === 'en') return LM.GENRE_HOOK_EN[genreId];
    return LM.GENRE_HOOK_JA[genreId];
  }

  function poolFor(ctx, role) {
    var bank = getBank(ctx.lang, ctx.genre.voice);
    if (role === 'chorus') {
      var hooks = getHooks(ctx.lang, ctx.genre.id) || [];
      return hooks.concat(bank.chorus);
    }
    return bank[role] || [];
  }

  function linesFor(ctx, sec) {
    if (sec.role === 'intro') return 1;
    var pool = poolFor(ctx, sec.role);
    if (!pool.length) return 2;
    /* 평균 음절: 슬롯을 샘플로 채워 계산 (이미지 카운트에 영향 없도록 복제 ctx) */
    var probe = { lang: ctx.lang, genre: ctx.genre, mood: ctx.mood, topic: ctx.topic, image: ctx.image, imgCount: Object.assign({}, ctx.imgCount), rng: mulberry32(Math.floor(ctx.rng() * 1e9)) };
    var sum = 0;
    pool.forEach(function (t) { sum += countSyllables(fillLine(t, probe), ctx.lang); });
    var avg = sum / pool.length;
    var per = avg / ctx.genre.sylPerSec + ctx.genre.gap;
    var n = Math.round((sec.target - sec.pad) / Math.max(0.8, per));
    var cap = sec.role === 'verse' ? 12 : sec.role === 'chorus' ? 10 : sec.role === 'pre' ? 6 : sec.role === 'bridge' ? 6 : 3;
    n = Math.max(1, Math.min(cap, n));
    /* EN/JA는 풀 길이를 넘지 않게 (같은 줄 반복 방지) */
    if (ctx.lang !== 'ko') n = Math.min(n, pool.length);
    return n;
  }

  function shuffle(arr, rng) {
    arr = arr.slice();
    for (var i = arr.length - 1; i > 0; i--) {
      var j = Math.floor(rng() * (i + 1));
      var t = arr[i]; arr[i] = arr[j]; arr[j] = t;
    }
    return arr;
  }

  function renderUnique(tpl, ctx, usedLines, tries) {
    var line = fillLine(tpl, ctx);
    var k = 0;
    while (usedLines.has(line) && k < (tries || 8)) { line = fillLine(tpl, ctx); k++; }
    usedLines.add(line);
    return line;
  }
  /* 같은 섹션 안에서 같은 줄이 두 번 나오지 않게: 중복이면 그 줄만 새 채움으로 교체 */

  function genRole(ctx, role, n, state) {
    var pool = poolFor(ctx, role);
    var lines = new Array(n);
    var usedLines = state.usedLines;
    var usedTpls = state.usedTpls;

    if (ctx.lang !== 'ko') {
      /* EN/JA: 자유 선택 (장르 훅 우선) */
      var hooks = getHooks(ctx.lang, ctx.genre.id) || [];
      var others = shuffle(pool, ctx.rng);
      var picks = [];
      hooks.forEach(function (h) { if (picks.length < Math.min(2, n - 1) && pool.indexOf(h) >= 0) picks.push(h); });
      others.forEach(function (t) { if (picks.length < n && picks.indexOf(t) < 0) picks.push(t); });
      var k = 0;
      while (picks.length < n) picks.push(pool[k++ % pool.length]);
      for (var i = 0; i < n; i++) lines[i] = renderUnique(picks[i], ctx, usedLines);
      return lines;
    }

    /* 한국어: 4줄 단위 스탠자마다 끝운(라임) 스킴 적용 */
    var sig = ctx.rhyme.sig;
    var byRk = {};
    pool.forEach(function (t) {
      var rk = rhymeKey(t, 'ko');
      (byRk[rk] = byRk[rk] || []).push(t);
    });
    var rks = Object.keys(byRk);
    var hooksK = getHooks('ko', ctx.genre.id) || [];
    var hasSlot = function (t) { return /\{I/.test(t); };
    var usedTplSet = state.usedTplSet || (state.usedTplSet = {});
    var usedRkAll = {};

    var takeFrom = function (arr, k, preferHooks) {
      var fresh = arr.filter(function (t) { return !usedTplSet[t]; });
      var old = arr.filter(function (t) { return usedTplSet[t]; });
      fresh = shuffle(fresh, ctx.rng);
      old = shuffle(old, ctx.rng);
      if (preferHooks) {
        var hscore = function (t) { return hooksK.indexOf(t) >= 0 ? 1 : 0; };
        fresh.sort(function (a, b) { return hscore(b) - hscore(a); });
      }
      var list = fresh.slice(0, k);
      var refill = old.filter(hasSlot);
      var cyc = 0;
      while (list.length < k && refill.length) list.push(refill[cyc++ % refill.length]);
      if (list.length < k) {
        var anyOld = old.concat(fresh);
        cyc = 0;
        while (list.length < k && anyOld.length) list.push(anyOld[cyc++ % anyOld.length]);
      }
      return list;
    };

    var emit = function (li, tpl) {
      var line = fillLine(tpl, ctx);
      var tries = 0;
      while (usedLines.has(line) && tries < 80) {
        if (hasSlot(tpl)) line = fillLine(tpl, ctx);
        else break;
        tries++;
      }
      usedLines.add(line);
      usedTplSet[tpl] = (usedTplSet[tpl] || 0) + 1;
      usedTpls[tpl] = (usedTpls[tpl] || 0) + 1;
      lines[li] = line;
    };

    for (var st = 0; st < n; st += 4) {
      var stanza = [];
      for (var q = st; q < Math.min(n, st + 4); q++) stanza.push(q);
      var groups = {}, order = [];
      stanza.forEach(function (li, j) {
        var g = sig[j % sig.length];
        if (!groups[g]) { groups[g] = []; order.push(g); }
        groups[g].push(li);
      });

      order.forEach(function (g) {
        var idxs = groups[g];
        var k = idxs.length;
        /* 클래스별 수용량: 쓰지 않은 템플릿 수 + (이미지 슬롯 재활용 여력) */
        var scored = rks.map(function (rk) {
          var arr = byRk[rk];
          var fresh = arr.filter(function (t) { return !usedTplSet[t]; });
          var slotAll = arr.filter(hasSlot).length;
          var cap = fresh.length + (k > fresh.length ? Math.min(slotAll * 2, k - fresh.length) : 0);
          var hookN = 0;
          if (role === 'chorus') arr.forEach(function (t) { if (hooksK.indexOf(t) >= 0) hookN++; });
          return { rk: rk, cap: Math.min(cap, k), fresh: fresh.length, count: arr.length, hookN: hookN, unused: !usedRkAll[rk] };
        });
        var ok = scored.filter(function (s) { return s.cap >= k; });
        if (ok.length) {
          var poolTop = ok.filter(function (s) { return s.unused; });
          if (!poolTop.length) poolTop = ok;
          var wts = poolTop.map(function (s) { return Math.pow(s.fresh + 0.5, 1.4) * (1 + s.hookN * 1.2); });
          var pick = pickWeighted(poolTop, wts, ctx.rng);
          usedRkAll[pick.rk] = true;
          var list = takeFrom(byRk[pick.rk], k, role === 'chorus');
          idxs.forEach(function (li2, j2) { emit(li2, list[j2]); });
        } else {
          /* 같은 끝운으로 묶을 수 없으면 → 풀 전체에서 안 쓴 줄 자유 선택 (중복 방지) */
          var freeFresh = shuffle(pool.filter(function (t) { return !usedTplSet[t]; }), ctx.rng);
          if (role === 'chorus') {
            var hscore2 = function (t) { return hooksK.indexOf(t) >= 0 ? 1 : 0; };
            freeFresh.sort(function (a, b) { return hscore2(b) - hscore2(a); });
          }
          var list2 = freeFresh.slice(0, k);
          var refillAll = pool.filter(hasSlot);
          var cyc2 = 0;
          while (list2.length < k && refillAll.length) list2.push(refillAll[cyc2++ % refillAll.length]);
          idxs.forEach(function (li2, j2) { emit(li2, list2[j2]); });
        }
      });
    }
    /* 마지막 안전장치: 섹션 안에 같은 줄이 두 번 있으면 슬롯 있는 템플릿으로 새 줄 뽑기 */
    var seenFinal = {};
    for (var di = 0; di < lines.length; di++) {
      if (seenFinal[lines[di]]) {
        var slotPool = pool.filter(hasSlot);
        for (var dtry = 0; dtry < 40 && slotPool.length; dtry++) {
          var dtpl = slotPool[Math.floor(ctx.rng() * slotPool.length)];
          var dl = fillLine(dtpl, ctx);
          if (!seenFinal[dl] && lines.indexOf(dl) < 0) { lines[di] = dl; usedLines.add(dl); break; }
        }
      }
      seenFinal[lines[di]] = true;
    }
    return lines;
  }

  function buildTitle(ctx) {
    var arr = TITLE_TPL[ctx.lang] || TITLE_TPL.ko;
    var tpl = arr[Math.floor(ctx.rng() * arr.length)];
    var s = fillLine(tpl, ctx);
    if (ctx.lang === 'en') s = s.replace(/\w+/g, function (w, i) { return (i === 0 || ['of','in','the','and','to','under','on','at','a','an'].indexOf(w.toLowerCase()) < 0) ? w.charAt(0).toUpperCase() + w.slice(1) : w.toLowerCase(); });
    return s;
  }

  function styleLine(genre, mood, topic, image, lang) {
    var parts = genre.tags.slice();
    if (mood) parts.push(mood.tag);
    if (topic) parts.push(topic.enNoun + ' theme');
    if (image) parts.push(image.en + ' imagery');
    parts.push(lang === 'en' ? 'English lyrics' : lang === 'ja' ? 'Japanese lyrics' : 'Korean lyrics');
    parts.push('full 4-minute song');
    return parts.join(', ');
  }

  function sectionLabel(sec, lang) {
    var nm = LM.SECTION_NAMES[sec.id][lang] || LM.SECTION_NAMES[sec.id].ko;
    return nm;
  }

  function lyricsWithTags(sections, lang) {
    var out = [];
    LM.SECTIONS.forEach(function (sec) {
      var lines = sections[sec.id] || [];
      var clean = lines.filter(function (l) { return l && l.trim(); });
      if (!clean.length && sec.role !== 'intro') return;
      out.push('[' + sectionLabel(sec, lang) + ']');
      clean.forEach(function (l) { out.push(l); });
      out.push('');
    });
    return out.join('\n').trim();
  }

  function buildPrompt(song) {
    var g = song.genre, m = song.mood, t = song.topic, im = song.image;
    var style = styleLine(g, m, t, im, song.lang);
    var lines = ['Style: ' + style, 'Title: ' + (song.title || ''), 'Lyrics:'];
    lines.push(lyricsWithTags(song.sections, song.lang));
    return lines.join('\n');
  }

  function generate(opts) {
    opts = opts || {};
    var lang = opts.lang || 'ko';
    var seed = opts.seed;
    if (seed == null) {
      if (opts.genreId != null || opts.moodId != null || opts.topicId != null || opts.imageId != null || opts.rhymeId != null) {
        var idx = {
          genre: opts.genreId != null ? opts.genreId : Math.floor(Math.random() * DIMS.genre),
          mood: opts.moodId != null ? opts.moodId : Math.floor(Math.random() * DIMS.mood),
          topic: opts.topicId != null ? opts.topicId : Math.floor(Math.random() * DIMS.topic),
          image: opts.imageId != null ? opts.imageId : Math.floor(Math.random() * DIMS.image),
          rhyme: opts.rhymeId != null ? opts.rhymeId : Math.floor(Math.random() * DIMS.rhyme)
        };
        seed = idxToSeed(idx);
      } else {
        seed = Math.floor(Math.random() * COMBOS);
      }
    }
    seed = ((Math.floor(seed) % COMBOS) + COMBOS) % COMBOS;
    var ix = seedToIdx(seed);
    var genre = GENRES[ix.genre], mood = MOODS[ix.mood], topic = TOPICS[ix.topic], image = IMAGES[ix.image], rhyme = RHYMES[ix.rhyme];
    var ctx = {
      lang: lang, genre: genre, mood: mood, topic: topic, image: image, rhyme: rhyme,
      imgCount: {}, rng: mulberry32(((seed + 1) * 2654435761 + (lang.charCodeAt(0) * 7919)) >>> 0)
    };
    var state = { usedLines: new Set(), usedTpls: {} };
    var sections = {};

    /* 인트로 */
    sections.intro = [ GENRE_INTRO[genre.id][lang] || GENRE_INTRO[genre.id].ko ];

    /* 라인 수 (섹션 목표 길이 기준) */
    var counts = {};
    var seen = {};
    LM.SECTIONS.forEach(function (sec) {
      if (seen[sec.role]) return;
      seen[sec.role] = true;
      counts[sec.role] = linesFor(ctx, sec);
    });

    sections.verse1 = genRole(ctx, 'verse', counts.verse, state);
    sections.pre1 = genRole(ctx, 'pre', counts.pre, state);
    sections.chorus1 = genRole(ctx, 'chorus', counts.chorus, state);
    sections.verse2 = genRole(ctx, 'verse', counts.verse, state);
    sections.pre2 = sections.pre1.slice();
    sections.chorus2 = sections.chorus1.slice();
    sections.bridge = genRole(ctx, 'bridge', counts.bridge, state);
    sections.final = sections.chorus1.slice();
    sections.outro = genRole(ctx, 'outro', counts.outro, state);

    var title = buildTitle(ctx);
    var song = {
      seed: seed, seedLabel: pad6(seed), lang: lang,
      idx: ix, genreId: genre.id, moodId: mood.id, topicId: topic.id, imageId: image.id, rhymeId: rhyme.id,
      genre: genre, mood: mood, topic: topic, image: image, rhyme: rhyme,
      title: title, sections: sections
    };
    var est = estimate(sections, genre, lang);
    song.estSec = est.total; song.estPer = est.per;
    song.style = styleLine(genre, mood, topic, image, lang);
    song.prompt = buildPrompt(song);
    return song;
  }

  /* 에디터에서 섹션 하나만 다시 뽑기 */
  function rerollSection(meta, sectionId, lang) {
    var role = (LM.SECTIONS.filter(function (s) { return s.id === sectionId; })[0] || {}).role;
    if (!role) return null;
    var genre = LM.GENRE_BY_ID[meta.genreId] || GENRES[0];
    var mood = MOODS.filter(function (m) { return m.id === meta.moodId; })[0] || MOODS[Math.floor(Math.random() * MOODS.length)];
    var topic = TOPICS.filter(function (t) { return t.id === meta.topicId; })[0] || TOPICS[Math.floor(Math.random() * TOPICS.length)];
    var image = IMAGES.filter(function (i) { return i.id === meta.imageId; })[0] || IMAGES[Math.floor(Math.random() * IMAGES.length)];
    var rhyme = RHYMES.filter(function (r) { return r.id === meta.rhymeId; })[0] || RHYMES[0];
    var ctx = {
      lang: lang, genre: genre, mood: mood, topic: topic, image: image, rhyme: rhyme,
      imgCount: {}, rng: mulberry32((Date.now() & 0x7fffffff) >>> 0)
    };
    if (role === 'intro') return [ GENRE_INTRO[genre.id][lang] || GENRE_INTRO[genre.id].ko ];
    var sec = LM.SECTIONS.filter(function (s) { return s.id === sectionId; })[0];
    var n = linesFor(ctx, sec);
    var state = { usedLines: new Set(), usedTpls: {} };
    return genRole(ctx, role, n, state);
  }

  /* ── 내보내기 ── */
  LM.Factory = {
    COMBOS: COMBOS, DIMS: DIMS,
    seedToIdx: seedToIdx, idxToSeed: idxToSeed, pad6: pad6,
    generate: generate, rerollSection: rerollSection,
    estimate: estimate, sectionSeconds: sectionSeconds,
    countSyllables: countSyllables, rhymeKey: rhymeKey,
    fillLine: fillLine, applyJosa: applyJosa,
    fmtTime: fmtTime,
    sectionLabel: sectionLabel, lyricsWithTags: lyricsWithTags, buildPrompt: buildPrompt, styleLine: styleLine,
    topicWord: topicWord, imageWord: imageWord, moodLabel: moodLabel, genreLabel: genreLabel, rhymeLabel: rhymeLabel,
    GENRE_INTRO: GENRE_INTRO
  };
})();
