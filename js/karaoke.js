/* 리릭메이커 — 카라오케 엔진: 기타 반주(Karplus-Strong) + 가사 읽어주기(TTS) 동시 재생
   · 한 줄 = 한 마디(코드 2개면 두 마디)씩 진행
   · utterance.onstart / onend + BPM 마디 길이(최소 가드) + 최대 타임아웃 가드
   · speechSynthesis 미지원/무음성이면 기타 반주만 같은 박자로 진행 */
(function () {
  'use strict';

  var synth = (typeof window !== 'undefined' && 'speechSynthesis' in window && typeof window.SpeechSynthesisUtterance !== 'undefined')
    ? window.speechSynthesis : null;
  var session = null;
  var seqNo = 0;

  function now() { return (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now(); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function ttsSupported() { return !!synth; }

  /* ── 언어 판별 · 목소리 선택 ── */
  function detectLang(text) {
    if (/[\uAC00-\uD7A3\u1100-\u11FF\u3130-\u318F]/.test(text)) return 'ko-KR';
    if (/[\u3040-\u30FF]/.test(text)) return 'ja-JP';
    if (/[A-Za-z]/.test(text)) return 'en-US';
    return 'ko-KR';
  }

  var voices = [];
  function refreshVoices() {
    if (!synth) return voices;
    try { voices = synth.getVoices() || []; } catch (e) { voices = []; }
    return voices;
  }
  function pickVoice(lang) {
    var vs = refreshVoices();
    if (!vs.length) return null;
    var want = lang.toLowerCase(), base = want.slice(0, 2);
    var best = null, bestScore = 0;
    vs.forEach(function (v) {
      var l = String(v.lang || '').toLowerCase().replace('_', '-');
      var sc = 0;
      if (l === want) sc = 3;
      else if (l.indexOf(base) === 0) sc = 2;
      else if (v.name && base === 'ko' && /korean|한국/i.test(v.name)) sc = 2;
      if (sc && v.localService) sc += 0.4;
      if (sc > bestScore) { bestScore = sc; best = v; }
    });
    return bestScore >= 2 ? best : null;
  }

  /* 가이드 리딩 예상 길이(rate 1 기준, 초) — 마디 길이에 맞춰 말하기 속도를 맞춘다 */
  function estSpeakSec(text) {
    var w = 0, c;
    for (var i = 0; i < text.length; i++) {
      c = text.charCodeAt(i);
      if (c >= 0xAC00 && c <= 0xD7A3) w += 0.21;
      else if ((c >= 0x3040 && c <= 0x30FF) || (c >= 0x4E00 && c <= 0x9FFF)) w += 0.2;
      else if (/[A-Za-z0-9]/.test(text[i])) w += 0.065;
      else if (text[i] === ' ') w += 0.05;
    }
    return w + 0.25;
  }

  /* ── 기타 한 마디(4박) 예약 ── */
  function scheduleBar(s, chord, style, when, barSec) {
    if (!chord || !chord.frets || !LM.Audio) return;
    var beat = barSec / 4;
    var arp = style === 'arp' || style === 'arp7';
    var evs = [];
    if (arp) {
      var gap = Math.min(0.16, barSec / 9);
      evs.push({ d: 0, dir: style, dur: barSec + 0.9, gain: 0.2, gap: gap });
    } else if (style === 'swing') {
      evs.push({ d: 0, dir: 'down', dur: barSec * 0.8, gain: 0.22 });
      evs.push({ d: beat * 1.66, dir: 'up', dur: barSec * 0.5, gain: 0.22 });
      evs.push({ d: beat * 2, dir: 'down', dur: barSec * 0.8, gain: 0.22 });
      evs.push({ d: beat * 3.66, dir: 'up', dur: barSec * 0.5, gain: 0.22 });
    } else {
      /* 기본 스트럼: D . D U . U D U */
      evs.push({ d: 0, dir: 'down', dur: barSec * 0.9, gain: 0.24 });
      evs.push({ d: beat * 1, dir: 'down', dur: barSec * 0.55, gain: 0.2 });
      evs.push({ d: beat * 1.5, dir: 'up', dur: barSec * 0.45, gain: 0.2 });
      evs.push({ d: beat * 2.5, dir: 'up', dur: barSec * 0.45, gain: 0.2 });
      evs.push({ d: beat * 3, dir: 'down', dur: barSec * 0.55, gain: 0.2 });
      evs.push({ d: beat * 3.5, dir: 'up', dur: barSec * 0.45, gain: 0.2 });
    }
    evs.forEach(function (e) {
      LM.Audio.strum(chord.frets, {
        when: when + e.d, dir: e.dir, dur: e.dur, gain: e.gain, gap: e.gap
      });
    });
  }

  /* ── 타이머 ── */
  function later(s, fn, ms) {
    var id = setTimeout(function () {
      if (session !== s) return;
      for (var i = 0; i < s.timers.length; i++) { if (s.timers[i] === id) { s.timers.splice(i, 1); break; } }
      fn();
    }, Math.max(0, ms));
    s.timers.push(id);
    return id;
  }
  function clearTimers(s) {
    s.timers.forEach(function (id) { clearTimeout(id); });
    s.timers = [];
  }

  /* 진행 중인 읽기를 끊는다 (handlers를 먼저 떼어 재진입 방지) */
  function cancelSpeech(s) {
    if (!s) return;
    if (s.curUtt) {
      var u = s.curUtt; s.curUtt = null;
      u.onstart = null; u.onend = null; u.onerror = null;
      try { synth.cancel(); } catch (e) {}
      s.speechDone = true;
    }
  }

  function notify(s, kind) {
    if (s.warned) return;
    s.warned = true;
    if (s.onNotice) { try { s.onNotice(kind); } catch (e) {} }
  }

  /* ── 한 줄(스텝) 실행 ── */
  function runStep(s) {
    if (session !== s) return;
    clearTimers(s);
    if (s.idx >= s.steps.length) { finish(s); return; }

    var step = s.steps[s.idx];
    var beatMs = 60000 / (s.bpm * s.tempo);
    var barMs = beatMs * 4;
    var nBars = Math.max(1, step.bars || (step.chords ? step.chords.length : 1));
    var nominalMs = barMs * nBars;

    s.step = step;
    s.stepStart = now();
    s.nominalMs = nominalMs;
    s.barMs = barMs;
    s.minReached = false;
    s.speechDone = false;
    s.started = false;
    s.ended = false;
    s.curUtt = null;

    if (s.onStep) { try { s.onStep(step, s.idx, s.steps.length); } catch (e) {} }

    /* 기타: 첫 코드 한 마디 */
    var ctx = LM.Audio ? LM.Audio.getAC() : null;
    var t0 = (ctx ? ctx.currentTime : 0) + 0.05;
    s.barT0 = t0;
    if (step.chords && step.chords[0]) {
      scheduleBar(s, step.chords[0], s.style, t0, barMs / 1000);
      s.lastChord = step.chords[0];
    }
    if (s.onChord) { try { s.onChord(step, 0); } catch (e) {} }

    /* 박자 콜백(운지 카드 맥동 등) — 한 스텝의 모든 박자를 예약 */
    if (s.onBeat) {
      var totalBeats = nBars * 4;
      (function (stepRef) {
        s.onBeat(stepRef, 0, 0);
        for (var bi = 1; bi < totalBeats; bi++) {
          (function (b) {
            later(s, function () { s.onBeat(stepRef, b % 4, b); }, b * beatMs);
          })(bi);
        }
      })(step);
    }

    /* 두 번째 마디 (두 번째 코드 또는 같은 코드 한 마디 더) */
    if (nBars > 1) {
      later(s, function () {
        var c = LM.Audio ? LM.Audio.getAC() : null;
        var when = c ? Math.max(c.currentTime + 0.02, s.barT0 + barMs / 1000) : 0;
        var ch = (step.chords.length > 1 ? step.chords[1] : step.chords[0]) || s.lastChord;
        scheduleBar(s, ch, s.style, when, barMs / 1000);
        if (step.chords.length > 1 && s.onChord) { try { s.onChord(step, 1); } catch (e) {} }
      }, barMs);
    }

    /* 최소 가드: BPM 마디 길이만큼은 다음 줄로 넘어가지 않는다 */
    later(s, function () {
      s.minReached = true;
      if (s.speechDone || s.ttsDead || !s.started || !s.curUtt) advance(s, 'min');
    }, nominalMs);

    var canSing = s.vocal && step.kind === 'line' && step.text;
    if (canSing && !synth) { notify(s, 'unsupported'); canSing = false; }
    if (canSing && s.ttsDead) canSing = false;
    if (!canSing) return;

    startSpeech(s, step, nominalMs);
  }

  function startSpeech(s, step, nominalMs) {
    var text = step.text;
    var lang = detectLang(text);
    var u;
    try { u = new SpeechSynthesisUtterance(text); } catch (e) { s.ttsDead = true; notify(s, 'failed'); return; }
    s.curUtt = u;
    u.lang = lang;
    var v = pickVoice(lang);
    if (v) { try { u.voice = v; } catch (e) {} }
    var nominalSec = nominalMs / 1000;
    u.rate = clamp(estSpeakSec(text) / (nominalSec * 0.88), 0.7, 1.4);
    u.pitch = 1;
    u.volume = 1;

    var stepIdx = s.idx;
    function same() { return session === s && s.idx === stepIdx; }

    u.onstart = function () { if (same()) s.started = true; };
    u.onend = function () { onSpeechDone(s, same, stepIdx); };
    u.onerror = function (ev) {
      if (!same()) return;
      var err = ev && ev.error;
      if (err && err !== 'interrupted' && err !== 'canceled') { s.ttsDead = true; notify(s, 'failed'); }
      onSpeechDone(s, same, stepIdx);
    };

    try { synth.speak(u); } catch (e) { s.ttsDead = true; s.curUtt = null; notify(s, 'failed'); return; }

    /* 소리 내지 못하고 멈춘 엔진(무음성 등) 감지 — 1.2초 안에 시작 못 하면 이번 세션은 기타만 */
    later(s, function () {
      if (same() && s.curUtt && !s.started && !s.speechDone) {
        s.ttsDead = true;
        notify(s, 'failed');
        cancelSpeech(s);
      }
    }, Math.min(1400, Math.max(700, nominalMs * 0.4)));

    /* 최대 가드: TTS가 끝나지 않아도 마디 길이의 1.6배 + 여유 뒤에는 넘어간다 */
    later(s, function () {
      if (same() && s.curUtt && !s.speechDone) {
        cancelSpeech(s);
        advance(s, 'watchdog');
      }
    }, nominalMs + Math.max(1800, nominalMs * 0.6));
  }

  function onSpeechDone(s, same, stepIdx) {
    if (!same()) return;
    s.curUtt = null;
    s.speechDone = true;
    s.endedAt = now() - s.stepStart;
    if (s.minReached || s.endedAt >= s.nominalMs) advance(s, 'speech');
  }

  function advance(s, why) {
    if (session !== s) return;
    clearTimers(s);
    cancelSpeech(s);
    s.idx++;
    runStep(s);
  }

  function finish(s) {
    if (session !== s) return;
    session = null;
    clearTimers(s);
    cancelSpeech(s);
    if (s.onEnd) { try { s.onEnd('ended'); } catch (e) {} }
  }

  /* ── 공개 API ── */
  function start(opts) {
    stop(true);
    if (!opts || !opts.steps || !opts.steps.length) return false;
    var s = {
      token: ++seqNo,
      steps: opts.steps,
      idx: clamp(opts.startIndex || 0, 0, opts.steps.length - 1),
      bpm: opts.bpm || 80,
      tempo: opts.tempo || 1,
      style: opts.style || 'strum',
      vocal: opts.vocal !== false,
      onStep: opts.onStep, onChord: opts.onChord, onEnd: opts.onEnd, onNotice: opts.onNotice, onBeat: opts.onBeat,
      timers: [], step: null, stepStart: 0, nominalMs: 0, barMs: 0, barT0: 0,
      ttsDead: false, warned: false, curUtt: null, started: false, speechDone: false,
      minReached: false, ended: false, endedAt: 0, lastChord: null
    };
    session = s;
    runStep(s);
    return true;
  }

  function stop(silent) {
    if (!session) return false;
    var s = session;
    session = null;
    clearTimers(s);
    cancelSpeech(s);
    if (LM.Audio && LM.Audio.stopAll) LM.Audio.stopAll();
    if (!silent && s.onEnd) { try { s.onEnd('stopped'); } catch (e) {} }
    return true;
  }

  function setVocal(on) {
    if (!session) return;
    var s = session;
    s.vocal = !!on;
    if (!on) {
      var had = !!s.curUtt;
      cancelSpeech(s);
      if (had && s.minReached) advance(s, 'vocal-off');
    }
  }
  function setTempo(tempo) { if (session) session.tempo = clamp(tempo || 1, 0.6, 1.5); }
  function setStyle(style) { if (session) session.style = style || 'strum'; }

  LM.Karaoke = {
    start: start, stop: stop, setVocal: setVocal, setTempo: setTempo, setStyle: setStyle,
    ttsSupported: ttsSupported,
    isPlaying: function () { return !!session; },
    getState: function () {
      if (!session) return null;
      return { idx: session.idx, total: session.steps.length, step: session.step, bpm: session.bpm, tempo: session.tempo, vocal: session.vocal, style: session.style };
    }
  };
})();
