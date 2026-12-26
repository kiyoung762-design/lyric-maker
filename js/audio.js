/* 리릭메이커 — Web Audio 어쿠스틱 기타 (Karplus-Strong 물리 모델 현 합성 · 스트럼/아르페지오) */
(function () {
  'use strict';

  var ac = null, master = null;
  var cache = new Map();
  var active = new Set(); /* 울리고 있는 현(정지 시 즉시 끊기 위해) */
  var OPEN_MIDI = [40, 45, 50, 55, 59, 64]; /* 6번줄 E2 → 1번줄 E4 */
  var pcNames = null; /* chords.js에서 주입 */

  function getAC() {
    if (!ac) {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ac = new AC();
      master = ac.createGain();
      master.gain.value = 0.85;
      var comp = ac.createDynamicsCompressor ? ac.createDynamicsCompressor() : null;
      if (comp) { master.connect(comp); comp.connect(ac.destination); }
      else master.connect(ac.destination);
    }
    if (ac.state === 'suspended') { try { ac.resume(); } catch (e) {} }
    return ac;
  }

  function midiFreq(m) { return 440 * Math.pow(2, (m - 69) / 12); }

  /* Karplus-Strong 현 하나를 AudioBuffer로 합성 (캐시) */
  function ksBuffer(context, midi, dur) {
    var key = midi + '_' + dur.toFixed(2);
    if (cache.has(key)) return cache.get(key);
    var sr = context.sampleRate;
    var len = Math.max(1, Math.floor(sr * dur));
    var buf = context.createBuffer(1, len, sr);
    var out = buf.getChannelData(0);
    var freq = midiFreq(midi);
    var N = Math.max(2, Math.round(sr / freq));
    var delay = new Float32Array(N);
    /* 부드러운 노이즈 버스트 (플럭 여기음) */
    var lp = 0, i;
    for (i = 0; i < N; i++) {
      var w = (Math.random() * 2 - 1);
      lp = lp * 0.62 + w * 0.38;
      delay[i] = lp;
      if (i > 0) delay[i] = delay[i] * 0.5 + delay[i - 1] * 0.5;
    }
    /* 피크 정규화 */
    var peak = 0;
    for (i = 0; i < N; i++) peak = Math.max(peak, Math.abs(delay[i]));
    if (peak > 0) for (i = 0; i < N; i++) delay[i] = delay[i] / peak * 0.9;

    var idx = 0;
    var damp = 0.5 - (freq / 6000) * 0.18; /* 높은 음은 조금 더 빨리 감쇠 */
    var decay = 0.9965;
    for (i = 0; i < len; i++) {
      var cur = delay[idx];
      var nxt = delay[(idx + 1) % N];
      var v = (cur * damp + nxt * (1 - damp)) * decay;
      delay[idx] = v;
      out[i] = cur;
      idx = (idx + 1) % N;
    }
    /* 끝부분 페이드아웃 */
    var fade = Math.min(len, Math.floor(sr * 0.04));
    for (i = 0; i < fade; i++) out[len - 1 - i] *= i / fade;
    /* 앞부분 2ms 클릭 방지 */
    var atk = Math.min(len, Math.floor(sr * 0.002));
    for (i = 0; i < atk; i++) out[i] *= i / atk;

    cache.set(key, buf);
    return buf;
  }

  function playNote(midi, when, dur, gain) {
    var context = getAC();
    if (!context) return;
    var src = context.createBufferSource();
    src.buffer = ksBuffer(context, midi, dur);
    var g = context.createGain();
    g.gain.value = gain;
    src.connect(g); g.connect(master);
    active.add(src);
    src.onended = function () { active.delete(src); };
    src.start(when);
  }

  /* 울리는 모든 현을 즉시 끊는다 (카라오케/진행 정지 공용) */
  function stopSources() {
    active.forEach(function (src) { try { src.stop(); } catch (e) {} });
    active.clear();
  }

  /* 모양(frets[6], -1=뮤트) → 미디 배열 */
  function shapeMidi(frets) {
    var arr = [];
    for (var i = 0; i < 6; i++) {
      if (frets[i] < 0) continue;
      arr.push({ s: i, midi: OPEN_MIDI[i] + frets[i] });
    }
    return arr;
  }

  /* 코드 한 번 치기: dir 'down' | 'up' | 'arp' | 'arp7' */
  function strum(frets, opts) {
    opts = opts || {};
    var context = getAC();
    if (!context) return;
    var when = opts.when != null ? opts.when : context.currentTime + 0.02;
    var dur = opts.dur || 2.2;
    var gain = opts.gain || 0.24;
    var dir = opts.dir || 'down';
    var notes = shapeMidi(frets);
    if (!notes.length) return;

    if (dir === 'arp' || dir === 'arp7') {
      /* 아르페지오: 낮은 줄부터 차례로, 다시 약간 내려오기 */
      var gap = opts.gap || 0.11;
      var seq = notes.map(function (n) { return n.midi; });
      var order = seq.concat(seq.slice(1, 5).reverse());
      order.forEach(function (m, i) {
        playNote(m, when + i * gap, Math.max(0.8, dur - i * gap * 0.5), gain * (i === 0 ? 0.95 : 0.72));
      });
    } else if (dir === 'up') {
      var up = notes.slice().reverse().slice(0, 4);
      var gapU = 0.022;
      up.forEach(function (n, i) {
        playNote(n.midi, when + i * gapU, dur * 0.7, gain * 0.72);
      });
    } else {
      var gapD = 0.026;
      notes.forEach(function (n, i) {
        /* 베이스 줄을 살짝 세게 */
        var g = gain * (i === 0 ? 1.05 : 0.82);
        playNote(n.midi, when + i * gapD, dur, g);
      });
    }
  }

  /* 코드 다이어그램 클릭 시: 아르페지오 한 번 */
  function playChord(frets) {
    var context = getAC();
    if (!context) return;
    var t = context.currentTime + 0.02;
    strum(frets, { when: t, dir: 'arp', dur: 2.0, gain: 0.26, gap: 0.085 });
  }

  /* ── 전체 코드 진행 재생 ── */
  var prog = null; /* {timer, stopAt, steps...} */

  function stopProgression() {
    if (prog) {
      clearInterval(prog.timer);
      if (prog.onEnd) prog.onEnd();
      prog = null;
    }
    stopSources();
  }

  function stopAll() {
    if (prog) { clearInterval(prog.timer); prog = null; }
    stopSources();
  }

  function playProgression(chords, bpm, style, onStep, onEnd) {
    stopProgression();
    var context = getAC();
    if (!context || !chords.length) return false;
    var beat = 60 / bpm;
    var bar = beat * 4;
    var start = context.currentTime + 0.08;
    var t = start;
    var idx = 0;
    var total = chords.reduce(function (a, c) { return a + (c.bars || 1); }, 0);

    /* 신호음 스케줄러: 25ms마다 0.2초 앞까지 예약 */
    var scheduled = 0;
    function scheduleBar(barIdx) {
      var chord = null, acc = 0, k;
      for (k = 0; k < chords.length; k++) {
        if (barIdx < acc + (chords[k].bars || 1)) { chord = chords[k]; break; }
        acc += (chords[k].bars || 1);
      }
      if (!chord) return;
      var t0 = start + barIdx * bar;
      var evs = [];
      if (style === 'arp' || style === 'arp7') {
        var gap = Math.min(0.14, bar / 9);
        evs.push({ d: 0, dir: style, dur: bar + 0.8, gap: gap });
      } else if (style === 'swing') {
        evs.push({ d: 0, dir: 'down', dur: bar * 0.8 });
        evs.push({ d: beat * 1.66, dir: 'up', dur: bar * 0.5 });
        evs.push({ d: beat * 2, dir: 'down', dur: bar * 0.8 });
        evs.push({ d: beat * 3.66, dir: 'up', dur: bar * 0.5 });
      } else {
        /* 기본 스트럼: D . D U . U D U (8분음표) */
        evs.push({ d: 0, dir: 'down', dur: bar * 0.9 });
        evs.push({ d: beat * 1, dir: 'down', dur: bar * 0.55 });
        evs.push({ d: beat * 1.5, dir: 'up', dur: bar * 0.45 });
        evs.push({ d: beat * 2.5, dir: 'up', dur: bar * 0.45 });
        evs.push({ d: beat * 3, dir: 'down', dur: bar * 0.55 });
        evs.push({ d: beat * 3.5, dir: 'up', dur: bar * 0.45 });
      }
      evs.forEach(function (e) {
        strum(chord.frets, { when: t0 + e.d, dir: e.dir, dur: e.dur, gain: style === 'arp' || style === 'arp7' ? 0.2 : 0.22, gap: e.gap });
      });
      /* 현재 코드 하이라이트 */
      setTimeout(function () { if (prog && onStep) onStep(barIdx, chord); }, Math.max(0, (t0 - context.currentTime) * 1000));
    }

    prog = { timer: null, onEnd: null, endAt: start + total * bar };
    prog.timer = setInterval(function () {
      if (!prog) return;
      var now = context.currentTime;
      while (scheduled < total && start + scheduled * bar < now + 0.3) {
        scheduleBar(scheduled);
        scheduled++;
      }
      if (scheduled >= total && now > start + total * bar + 0.4) {
        clearInterval(prog.timer);
        prog = null;
        if (onEnd) onEnd();
      }
    }, 40);
    return true;
  }

  LM.Audio = {
    strum: strum, playChord: playChord, stopProgression: stopProgression, playProgression: playProgression,
    stopSources: stopSources, stopAll: stopAll,
    shapeMidi: shapeMidi, getAC: getAC,
    isPlaying: function () { return !!prog; }
  };
})();
