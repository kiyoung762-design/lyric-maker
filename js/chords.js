/* 리릭메이커 — 가사 → 기타 코드 악보 (코드 배치 · 카포 · 조옮김 · 운지 SVG · 텍스트/인쇄) */
(function () {
  'use strict';

  var SHARP = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  var FLAT = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
  var Q_SUFFIX = { maj: '', min: 'm', '7': '7', m7: 'm7', maj7: 'maj7', sus4: 'sus4' };

  function pcName(pc, flat) { pc = ((pc % 12) + 12) % 12; return (flat ? FLAT : SHARP)[pc]; }
  function isFlatKey(rootPc) { return [1, 3, 5, 6, 8, 10].indexOf(((rootPc % 12) + 12) % 12) >= 0; }

  /* ── 오픈 코드 모양 (선호) ── frets: 6번줄 → 1번줄, -1 뮤트, 0 개방 */
  var OPEN = {
    '0_maj': { f: [-1, 3, 2, 0, 1, 0], barre: null },          /* C */
    '2_maj': { f: [-1, -1, 0, 2, 3, 2], barre: null },         /* D */
    '4_maj': { f: [0, 2, 2, 1, 0, 0], barre: null },           /* E */
    '7_maj': { f: [3, 2, 0, 0, 0, 3], barre: null },           /* G */
    '9_maj': { f: [-1, 0, 2, 2, 2, 0], barre: null },          /* A */
    '5_maj': { f: [1, 3, 3, 2, 1, 1], barre: { fret: 1, from: 0, to: 5 } }, /* F */
    '2_min': { f: [-1, -1, 0, 2, 3, 1], barre: null },         /* Dm */
    '4_min': { f: [0, 2, 2, 0, 0, 0], barre: null },           /* Em */
    '9_min': { f: [-1, 0, 2, 2, 1, 0], barre: null },          /* Am */
    /* 7th 오픈 */
    '7_7': { f: [3, 2, 0, 0, 0, 1], barre: null },             /* G7 */
    '0_7': { f: [-1, 3, 2, 3, 1, 0], barre: null },            /* C7 */
    '2_7': { f: [-1, -1, 0, 2, 1, 2], barre: null },           /* D7 */
    '4_7': { f: [0, 2, 0, 1, 0, 0], barre: null },             /* E7 */
    '9_7': { f: [-1, 0, 2, 0, 2, 0], barre: null },            /* A7 */
    '11_7': { f: [-1, 2, 1, 2, 0, 2], barre: null },           /* B7 */
    '4_m7': { f: [0, 2, 0, 0, 0, 0], barre: null },            /* Em7 */
    '9_m7': { f: [-1, 0, 2, 0, 1, 0], barre: null },           /* Am7 */
    '2_m7': { f: [-1, -1, 0, 2, 1, 1], barre: null },          /* Dm7 */
    '0_maj7': { f: [-1, 3, 2, 0, 0, 0], barre: null },         /* Cmaj7 */
    '5_maj7': { f: [-1, -1, 3, 2, 1, 0], barre: null },        /* Fmaj7 */
    '7_maj7': { f: [3, 2, 0, 0, 0, 2], barre: null },          /* Gmaj7 */
    '9_maj7': { f: [-1, 0, 2, 1, 2, 0], barre: null },         /* Amaj7 */
    '2_maj7': { f: [-1, -1, 0, 2, 2, 2], barre: null },        /* Dmaj7 */
    '4_maj7': { f: [0, 2, 1, 1, 0, 0], barre: null }           /* Emaj7 */
  };

  /* 이동 가능한 바레 기본형: [6번줄 기준 프렛], 0 = 바레 프렛 그대로 */
  var MOVABLE_E = {
    maj: [0, 2, 2, 1, 0, 0], min: [0, 2, 2, 0, 0, 0], '7': [0, 2, 0, 1, 0, 0],
    m7: [0, 2, 0, 0, 0, 0], maj7: [0, 2, 1, 1, 0, 0], sus4: [0, 2, 2, 2, 0, 0]
  };
  var MOVABLE_A = {
    maj: [0, 2, 2, 2, 0], min: [0, 2, 2, 1, 0], '7': [0, 2, 0, 2, 0],
    m7: [0, 2, 0, 1, 0], maj7: [0, 2, 1, 2, 0], sus4: [0, 2, 2, 3, 0]
  };

  /* (pc, quality) → {name?, frets[6], baseFret, barre:{fret,from,to}|null} */
  function getShape(pc, quality) {
    pc = ((pc % 12) + 12) % 12;
    if (quality === 'dim') quality = 'min';
    if (!MOVABLE_E[quality]) quality = 'maj';
    var key = pc + '_' + quality;
    if (OPEN[key]) {
      var o = OPEN[key];
      return { frets: o.f.slice(), baseFret: 1, barre: o.barre ? { fret: o.barre.fret, from: o.barre.from, to: o.barre.to } : null };
    }
    /* 바레 기본형 2가지 후보 중 더 낮은 프렛 */
    var nE = (pc - 4 + 12) % 12; if (nE === 0) nE = 12;
    var nA = (pc - 9 + 12) % 12; if (nA === 0) nA = 12;
    var useE = nE <= nA;
    var base = useE ? nE : nA;
    var pat = useE ? MOVABLE_E[quality] : MOVABLE_A[quality];
    var frets, barre;
    if (useE) {
      frets = pat.map(function (v) { return base + v; });
      barre = { fret: base, from: 0, to: 5 };
    } else {
      frets = [-1].concat(pat.map(function (v) { return base + v; }));
      barre = { fret: base, from: 1, to: 5 };
    }
    return { frets: frets, baseFret: base <= 4 ? 1 : base, barre: barre, barreAbs: base };
  }

  function chordName(pc, quality, flat) {
    if (quality === 'dim') quality = 'min';
    return pcName(pc, flat) + (Q_SUFFIX[quality] != null ? Q_SUFFIX[quality] : '');
  }

  /* ── 코드 진행 (분위기 × 장/단조) : [반음오프셋, 품질] ── */
  var PROG = {
    bright: {
      maj: [[[0, 'maj'], [7, 'maj'], [9, 'min'], [5, 'maj']], [[0, 'maj'], [9, 'min'], [5, 'maj'], [7, 'maj']], [[5, 'maj'], [7, 'maj'], [9, 'min'], [0, 'maj']]],
      min: [[[0, 'min'], [10, 'maj'], [8, 'maj'], [10, 'maj']], [[8, 'maj'], [10, 'maj'], [0, 'min'], [7, 'maj']], [[0, 'min'], [5, 'min'], [8, 'maj'], [10, 'maj']]]
    },
    tender: {
      maj: [[[9, 'min'], [5, 'maj'], [0, 'maj'], [7, 'maj']], [[0, 'maj'], [4, 'min'], [5, 'maj'], [7, 'maj']], [[5, 'maj'], [7, 'maj'], [2, 'min'], [9, 'min']], [[9, 'min'], [4, 'min'], [5, 'maj'], [7, 'maj']]],
      min: [[[0, 'min'], [8, 'maj'], [5, 'min'], [7, 'maj']], [[0, 'min'], [10, 'maj'], [8, 'maj'], [7, 'maj']], [[5, 'min'], [8, 'maj'], [7, 'maj'], [0, 'min']]]
    },
    epic: {
      maj: [[[0, 'maj'], [7, 'maj'], [9, 'min'], [5, 'maj']], [[9, 'min'], [5, 'maj'], [0, 'maj'], [7, 'maj']], [[0, 'maj'], [7, 'maj'], [5, 'maj'], [7, 'maj']]],
      min: [[[0, 'min'], [8, 'maj'], [10, 'maj'], [0, 'min']], [[0, 'min'], [5, 'min'], [8, 'maj'], [7, 'maj']], [[8, 'maj'], [0, 'min'], [10, 'maj'], [7, 'maj']]]
    },
    jazz: {
      maj: [[[2, 'm7'], [7, '7'], [0, 'maj7'], [9, 'm7']], [[0, 'maj7'], [9, 'm7'], [2, 'm7'], [7, '7']], [[5, 'maj7'], [4, 'm7'], [2, 'm7'], [7, '7']], [[0, 'maj7'], [5, 'maj7'], [2, 'm7'], [7, '7']]],
      min: [[[0, 'm7'], [5, 'm7'], [7, '7'], [0, 'm7']], [[8, 'maj7'], [2, 'm7'], [7, '7'], [0, 'm7']], [[0, 'm7'], [8, 'maj7'], [5, 'm7'], [7, '7']]]
    },
    trot: {
      maj: [[[0, 'maj'], [5, 'maj'], [7, 'maj'], [0, 'maj']], [[0, 'maj'], [9, 'min'], [5, 'maj'], [7, '7']], [[0, 'maj'], [5, 'maj'], [7, '7'], [0, 'maj']]],
      min: [[[0, 'min'], [5, 'min'], [7, 'maj'], [0, 'min']], [[0, 'min'], [8, 'maj'], [7, '7'], [0, 'min']], [[0, 'min'], [10, 'maj'], [5, 'min'], [7, 'maj']]]
    }
  };

  var LABEL_RE = /^\s*(\[[^\]]+\]|[A-Za-z가-힣 ]{2,14}:)\s*$/;

  /* 줄 무게(음절 근사) — 한글 1 · 가나/한자 0.8 · 영문/숫자 0.55 */
  function lineWeight(text) {
    var w = 0;
    for (var i = 0; i < text.length; i++) {
      var c = text.charCodeAt(i);
      if (c >= 0xAC00 && c <= 0xD7A3) w += 1;
      else if ((c >= 0x3040 && c <= 0x30FF) || (c >= 0x4E00 && c <= 0x9FFF)) w += 0.8;
      else if (/[A-Za-z0-9]/.test(text[i])) w += 0.55;
    }
    return w;
  }

  /* 두 번째 코드가 붙을 위치: 단어 경계 중 앞쪽 절반에 가장 가까운 곳 */
  function splitPos(text) {
    var total = lineWeight(text);
    if (total < 8) return 0;
    var target = total * 0.48;
    var cands = [], i;
    for (i = 1; i < text.length - 1; i++) {
      if (text[i - 1] === ' ' && text[i] !== ' ') cands.push(i);
    }
    if (cands.length) {
      var best = cands[0], bestD = 1e9;
      for (var c = 0; c < cands.length; c++) {
        var p = cands[c];
        if (p >= text.length - 1) continue;
        var d = Math.abs(lineWeight(text.slice(0, p)) - target);
        if (d < bestD) { bestD = d; best = p; }
      }
      return best;
    }
    /* 공백이 없는 문장(가나/한자 등): 글자 중간쯤에서 자른다 */
    var acc = 0;
    for (i = 1; i < text.length; i++) {
      acc = lineWeight(text.slice(0, i));
      if (acc >= target) return i;
    }
    return 0;
  }

  function buildChart(text, opts) {
    opts = opts || {};
    var key = LM.KEY_BY_ID[opts.keyId] || LM.KEYS[0];
    var mood = LM.CHORD_MOODS.filter(function (m) { return m.id === opts.moodId; })[0] || LM.CHORD_MOODS[0];
    var transpose = opts.transpose || 0;
    var capo = opts.capo || 0;
    var soundingRoot = ((key.root + transpose) % 12 + 12) % 12;
    var shapeRoot = ((soundingRoot - capo) % 12 + 12) % 12;
    var flat = isFlatKey(soundingRoot);
    var progs = PROG[mood.id][key.minor ? 'min' : 'maj'];
    var prog = progs[Math.floor((opts.progIndex || 0) % progs.length)].map(function (d) {
      return { off: d[0], q: d[1] };
    });

    var rawLines = String(text || '').replace(/\r/g, '').split('\n');
    var out = [];
    var slot = 0;
    var usedChords = [];
    var seq = [];           /* 진행 순서(재생용): {name, frets, shape, bars} */
    var lastKey = -1;

    function makeChord(deg) {
      var pc = ((shapeRoot + deg.off) % 12 + 12) % 12;
      var shape = getShape(pc, deg.q);
      var name = chordName(pc, deg.q, flat);
      return { name: name, frets: shape.frets, shape: shape, quality: deg.q };
    }

    rawLines.forEach(function (ln) {
      var t = ln.replace(/\s+$/, '');
      if (!t.trim()) { out.push({ type: 'blank' }); return; }
      if (LABEL_RE.test(t) && t.replace(/\s/g, '').length <= 20) {
        out.push({ type: 'label', text: t.trim() });
        slot = 0; /* 섹션마다 진행 처음부터 */
        return;
      }
      var syl = lineWeight(t);
      var nCh = syl >= 14 ? 2 : 1;
      var chords = [];
      for (var c = 0; c < nCh; c++) {
        var ch = makeChord(prog[slot % prog.length]);
        slot++;
        usedChords.push(ch);
        var pos = 0;
        if (nCh === 2) pos = c === 0 ? 0 : splitPos(t);
        chords.push({ pos: pos, name: ch.name, frets: ch.frets, shape: ch.shape, quality: ch.quality });
        /* 재생 시퀀스: 같은 코드가 이어지면 bars 증가 */
        if (seq.length && seq[seq.length - 1].name === ch.name) seq[seq.length - 1].bars++;
        else seq.push({ name: ch.name, frets: ch.frets, shape: ch.shape, bars: 1 });
      }
      out.push({ type: 'line', text: t, chords: chords });
    });

    return {
      lines: out, chords: usedChords, progression: seq,
      mood: mood, key: key, transpose: transpose, capo: capo,
      soundingRoot: soundingRoot, shapeRoot: shapeRoot, flat: flat,
      soundingKey: pcName(soundingRoot, flat) + (key.minor ? 'm' : ''),
      shapeKey: pcName(shapeRoot, flat) + (key.minor ? 'm' : ''),
      bpm: mood.bpm,
      title: opts.title || ''
    };
  }

  /* ── 텍스트 폭 (한글 2칸) ── */
  function isWide(c) {
    var code = c.charCodeAt(0);
    return (code >= 0x1100 && code <= 0x115F) || (code >= 0x2E80 && code <= 0xA4CF) || (code >= 0xAC00 && code <= 0xD7A3) ||
      (code >= 0xF900 && code <= 0xFAFF) || (code >= 0xFE30 && code <= 0xFE6F) || (code >= 0xFF00 && code <= 0xFF60) || (code >= 0xFFE0 && code <= 0xFFE6);
  }
  function colWidth(s) {
    var w = 0;
    for (var i = 0; i < s.length; i++) w += isWide(s[i]) ? 2 : 1;
    return w;
  }

  function chartToText(chart) {
    var res = [];
    chart.lines.forEach(function (l) {
      if (l.type === 'blank') { res.push(''); return; }
      if (l.type === 'label') { res.push(l.text); return; }
      var chordLine = '';
      l.chords.forEach(function (c) {
        var col = colWidth(l.text.slice(0, c.pos));
        if (chordLine.length < col) chordLine += ' '.repeat(col - chordLine.length);
        else if (chordLine.length > col) chordLine += ' ';
        chordLine += c.name;
      });
      res.push(chordLine);
      res.push(l.text);
    });
    return res.join('\n');
  }

  /* ── 운지 다이어그램 SVG ── */
  function diagramSVG(shape, name) {
    var W = 150, H = 176;
    var xs = [24, 44, 64, 84, 104, 124];
    var top = 46, rowH = 22, bottom = top + rowH * 5;
    var base = shape.baseFret || 1;
    var s = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + (name || '') + ' chord diagram" class="dg-svg">';
    /* 프렛 줄 */
    for (var r = 0; r <= 5; r++) {
      var y = top + r * rowH;
      var thick = (r === 0 && base === 1) ? 6 : 1.6;
      s += '<line x1="' + xs[0] + '" y1="' + y + '" x2="' + xs[5] + '" y2="' + y + '" stroke="#f7efe2" stroke-opacity="' + (r === 0 && base === 1 ? '0.9' : '0.35') + '" stroke-width="' + thick + '" stroke-linecap="round"/>';
    }
    /* 여섯 줄 */
    for (var i = 0; i < 6; i++) {
      s += '<line x1="' + xs[i] + '" y1="' + top + '" x2="' + xs[i] + '" y2="' + bottom + '" stroke="#f7efe2" stroke-opacity="0.5" stroke-width="' + (i === 0 ? 2.4 : 1.5) + '"/>';
    }
    if (base > 1) {
      s += '<text x="' + (xs[0] - 8) + '" y="' + (top + rowH * 0.62) + '" fill="#f2b84b" font-size="12" font-weight="700" text-anchor="end">' + base + '</text>';
    }
    /* 뮤트 X · 개방 O */
    shape.frets.forEach(function (f, i2) {
      if (f === -1) {
        s += '<path d="M' + (xs[i2] - 5) + ' ' + (top - 17) + ' l10 10 M' + (xs[i2] + 5) + ' ' + (top - 17) + ' l-10 10" stroke="#c4b29b" stroke-width="2" stroke-linecap="round"/>';
      } else if (f === 0) {
        s += '<circle cx="' + xs[i2] + '" cy="' + (top - 12) + '" r="5.5" fill="none" stroke="#f7efe2" stroke-width="1.8"/>';
      }
    });
    /* 바레 */
    if (shape.barre) {
      var b = shape.barre;
      var by = top + (b.fret - base + 0.5) * rowH;
      var x1 = xs[b.from] - 7, x2 = xs[b.to] + 7;
      s += '<rect x="' + x1 + '" y="' + (by - 8) + '" width="' + (x2 - x1) + '" height="16" rx="8" fill="#f2b84b"/>';
    }
    /* 손가락 점 */
    shape.frets.forEach(function (f, i3) {
      if (f <= 0) return;
      if (shape.barre && f === shape.barre.fret && i3 >= shape.barre.from && i3 <= shape.barre.to) return;
      var row = f - base + 1;
      if (row < 1 || row > 5) return;
      var cy = top + (row - 0.5) * rowH;
      s += '<circle cx="' + xs[i3] + '" cy="' + cy + '" r="8.5" fill="#f2b84b" stroke="#1a130d" stroke-width="1.5"/>';
    });
    /* 코드 이름 */
    if (name) s += '<text x="' + (W / 2) + '" y="16" fill="#ffd88a" font-size="15" font-weight="800" text-anchor="middle">' + name + '</text>';
    s += '</svg>';
    return s;
  }

  function fingeringList(shape) {
    var out = [];
    var names = ['6', '5', '4', '3', '2', '1'];
    shape.frets.forEach(function (f, i) {
      if (f <= 0) return;
      if (shape.barre && f === shape.barre.fret && i >= shape.barre.from && i <= shape.barre.to) return;
      out.push({ str: names[i], fret: f });
    });
    return out;
  }

  /* 두 손가락 번호 힌트 (도식 아래 텍스트) */
  function fingeringText(shape) {
    var parts = [];
    var base = shape.baseFret || 1;
    var names = ['6', '5', '4', '3', '2', '1'];
    shape.frets.forEach(function (f, i) {
      if (f <= 0) return;
      if (shape.barre && f === shape.barre.fret && i >= shape.barre.from && i <= shape.barre.to) return;
      parts.push(names[i] + '번줄 ' + f + '프렛');
    });
    return parts.join(' · ');
  }

  LM.Chords = {
    buildChart: buildChart, chartToText: chartToText, diagramSVG: diagramSVG, getShape: getShape, fingeringText: fingeringText, fingeringList: fingeringList, lineWeight: lineWeight,
    pcName: pcName, colWidth: colWidth, PROG: PROG
  };
})();
