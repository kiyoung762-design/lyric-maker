#!/usr/bin/env python3
"""리릭메이커 v2 검증 — 기타 + 가사 동시 재생(카라오케) · 모바일 390×844 · 데스크톱 1280×720
   사용: python3 tools/verify_karaoke.py [URL] [--json out.json]
"""
import asyncio, json, sys, time
from playwright.async_api import async_playwright

URL = 'http://127.0.0.1:8129/index.html'
if len(sys.argv) > 1 and sys.argv[1].startswith('http'):
    URL = sys.argv[1]
JSON_OUT = None
if '--json' in sys.argv:
    JSON_OUT = sys.argv[sys.argv.index('--json') + 1]
OUT = '/workspace/downloads/'

SNAP = r'''() => {
  const cur = document.querySelector('#chChart .cl.is-playing');
  const cb = document.querySelector('#chChart .ch-b.is-playing');
  const ks = (window.LM && LM.Karaoke && LM.Karaoke.getState) ? LM.Karaoke.getState() : null;
  return {
    live: document.getElementById('chOut').classList.contains('is-live'),
    playText: document.getElementById('chPlay').textContent,
    playIsPlaying: document.getElementById('chPlay').classList.contains('is-playing'),
    guitarActive: document.getElementById('chGuitarOnly').classList.contains('is-active'),
    vocalText: document.getElementById('chVocal').textContent,
    vocalPressed: document.getElementById('chVocal').getAttribute('aria-pressed'),
    tempo: document.getElementById('tempoVal').textContent,
    style: document.getElementById('chStyle').textContent,
    curRow: cur ? cur.dataset.line : null,
    curIsLabel: cur ? cur.classList.contains('is-label') : null,
    curText: cur ? (cur.querySelector('.lt') ? cur.querySelector('.lt').textContent : cur.textContent).slice(0, 60) : null,
    curChord: cb ? cb.textContent : null,
    chordCount: document.querySelectorAll('#chChart .ch-b.is-playing').length,
    diagName: document.getElementById('chDiagName').textContent,
    diagSvg: !!document.querySelector('#chDiagram svg'),
    diagSub: document.getElementById('chDiagSub').textContent,
    done: document.querySelectorAll('#chChart .cl.is-done').length,
    warn: document.getElementById('chTtsWarn').hidden ? '' : document.getElementById('chTtsWarn').textContent,
    scrollY: window.scrollY,
    kstate: ks ? {idx: ks.idx, total: ks.total, vocal: ks.vocal, tempo: ks.tempo, style: ks.style, bpm: ks.bpm} : null
  };
}'''


async def overflow(page):
    return await page.evaluate('''() => ({sw: document.documentElement.scrollWidth, iw: window.innerWidth, bw: document.body.scrollWidth})''')


async def wait_js(page, expr, timeout=15000, every=100):
    t0 = time.time()
    while (time.time() - t0) * 1000 < timeout:
        if await page.evaluate(expr):
            return True
        await page.wait_for_timeout(every)
    return False


async def snap(page):
    return await page.evaluate(SNAP)


def attach(page, bucket):
    page.on('console', lambda m: bucket['console'].append(m.text) if m.type == 'error' else None)
    page.on('pageerror', lambda e: bucket['pageerror'].append(str(e)))
    page.on('requestfailed', lambda r: bucket['failed'].append((r.url, str(r.failure))))
    page.on('response', lambda r: bucket['http'].append((r.status, r.url)) if r.status >= 400 else None)


async def run_mobile(pw, rep):
    b = await pw.chromium.launch()
    ctx = await b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, is_mobile=True, has_touch=True)
    page = await ctx.new_page()
    err = {'console': [], 'pageerror': [], 'failed': [], 'http': []}
    attach(page, err)
    await page.goto(URL, wait_until='networkidle', timeout=60000)
    await page.wait_for_timeout(1000)
    await page.click('#coverStart')
    await page.wait_for_timeout(600)

    # ── 에디터: ▶ 미리 듣기 버튼 ──
    rep['ed_preview_visible'] = await page.locator('#edPreview').is_visible()
    rep['ed_preview_text'] = (await page.text_content('#edPreview')).strip()
    rep['ed_actions'] = await page.evaluate("[...document.querySelectorAll('.ed-actions .btn')].map(b => b.textContent.trim())")
    rep['ed_preview_adjacent_to_chords'] = await page.evaluate('''() => {
      const btns = [...document.querySelectorAll('.ed-actions .btn')];
      return btns.findIndex(b => b.id === 'edPreview') + 1 === btns.findIndex(b => b.id === 'edToChords');
    }''')
    rep['mobile_overflow_editor'] = await overflow(page)
    await page.wait_for_timeout(200)
    await page.screenshot(path=OUT + 'lyric_maker_v2_editor_m.png')

    # ── 미리 듣기 → 기타코드 탭 + 즉시 재생 ──
    await page.click('#edPreview')
    await page.wait_for_timeout(600)
    rep['preview_tab'] = await page.evaluate("document.querySelector('.tab.is-active').dataset.tab")
    rep['preview_chOut_visible'] = await page.locator('#chOut').is_visible()
    rep['preview_tip'] = (await page.text_content('.ch-knote')).strip()
    rep['preview_tip_visible'] = await page.locator('.ch-knote').is_visible()
    rep['preview_state'] = await snap(page)
    rep['preview_svg'] = await page.locator('#chDiagram svg').count()
    rep['preview_overflow'] = await overflow(page)

    # ▶ 다시 누르면 정지(토글) → 초기화
    await page.click('#chPlay')
    await page.wait_for_timeout(300)
    rep['toggle_stop'] = await snap(page)

    # 다시 시작
    await page.click('#chPlay')
    await page.wait_for_timeout(200)
    rep['restart'] = await snap(page)

    # 가사 줄 하이라이트까지 대기 (인트로 라벨 1~2마디 뒤)
    reached = await wait_js(page, "!!document.querySelector('#chChart .cl.cl-line.is-playing') && document.querySelectorAll('#chChart .ch-b.is-playing').length === 1", 22000)
    rep['lyric_line_reached'] = reached
    await page.wait_for_timeout(500)
    s = await snap(page)
    rep['lyric_state'] = s
    rep['lyric_diag_matches_chord'] = (s['curChord'] is not None and s['curChord'] == s['diagName'])
    rep['lyric_diag_svg'] = await page.locator('#chDiagram svg .dg-svg, #chDiagram svg').count()
    rep['live_row_style'] = await page.evaluate('''() => {
      const cur = document.querySelector('#chChart .cl.cl-line.is-playing');
      const other = [...document.querySelectorAll('#chChart .cl.cl-line')].find(r => r !== cur);
      const gs = el => el ? parseFloat(getComputedStyle(el).opacity) : null;
      const lt = cur ? cur.querySelector('.lt') : null;
      return {
        curOpacity: gs(cur), otherOpacity: gs(other),
        curBg: cur ? getComputedStyle(cur).backgroundImage : null,
        curShadow: cur ? getComputedStyle(cur).boxShadow : null,
        curLtColor: lt ? getComputedStyle(lt).color : null,
        curLtWeight: lt ? getComputedStyle(lt).fontWeight : null,
        curTitle: cur ? cur.getAttribute('title') : null
      };
    }''')
    # 스크롤 자동 이동 확인
    rep['lyric_scrollY'] = s['scrollY']
    await page.screenshot(path=OUT + 'lyric_maker_v2_sync_m.png')

    # 스트럼 박자 맥동(pulse) 관찰
    rep['beat_pulse'] = await page.evaluate('''() => new Promise(res => {
      const bar = document.getElementById('diagBar');
      const seen = {pulse: false, strong: false, live: false};
      const t0 = performance.now();
      (function tick() {
        if (bar.classList.contains('is-pulse')) seen.pulse = true;
        if (bar.classList.contains('is-pulse-strong')) seen.strong = true;
        if (document.getElementById('chOut').classList.contains('is-live')) seen.live = true;
        const dt = performance.now() - t0;
        if (dt > 3200 && (seen.pulse || seen.strong)) return res(seen);
        if (dt > 7000) return res(seen);
        requestAnimationFrame(tick);
      })();
    })''')
    rep['tts_notice'] = await page.evaluate("document.getElementById('chTtsWarn').hidden ? '' : document.getElementById('chTtsWarn').textContent")

    # ── 줄 탭 → 그 줄부터 바로 재생 ──
    lines = await page.evaluate("[...document.querySelectorAll('#chChart .cl.cl-line')].map(r => ({line: +r.dataset.line, text: r.querySelector('.lt').textContent.slice(0, 40)}))")
    target_i = 8 if len(lines) > 8 else len(lines) - 1
    before = await snap(page)
    await page.locator('#chChart .cl.cl-line').nth(target_i).locator('.lt').first.click()
    await page.wait_for_timeout(450)
    after = await snap(page)
    rep['line_tap'] = {
        'target': lines[target_i],
        'beforeCurRow': before['curRow'], 'beforeScrollY': before['scrollY'],
        'afterCurRow': after['curRow'], 'afterCurChord': after['curChord'], 'afterDiag': after['diagName'],
        'afterLive': after['live'], 'afterScrollY': after['scrollY'],
        'afterIdx': after['kstate']['idx'] if after['kstate'] else None,
        'afterDone': after['done'], 'afterCurText': after['curText']
    }
    rep['line_tap_ok'] = (after['curRow'] == str(lines[target_i]['line']) and after['live'] and after['diagName'] == after['curChord'])
    rep['line_tap_scrolled'] = after['scrollY'] != before['scrollY']

    # ── 템포 / 보컬 / 아르페지오-스트럼 토글 ──
    await page.click('#tempoPlus'); await page.click('#tempoPlus'); await page.wait_for_timeout(150)
    await page.click('#chVocal'); await page.wait_for_timeout(150)
    v_off = await snap(page)
    await page.click('#chVocal'); await page.wait_for_timeout(150)
    v_on = await snap(page)
    await page.click('#chStyle'); await page.wait_for_timeout(150)
    st1 = await snap(page)
    await page.click('#chStyle'); await page.wait_for_timeout(150)
    st2 = await snap(page)
    rep['tempo_plus2'] = {'label': v_off['tempo'], 'kstateTempo': v_off['kstate']['tempo'] if v_off['kstate'] else None}
    rep['vocal_off'] = {'text': v_off['vocalText'], 'pressed': v_off['vocalPressed'], 'kstateVocal': v_off['kstate']['vocal'] if v_off['kstate'] else None}
    rep['vocal_on'] = {'text': v_on['vocalText'], 'pressed': v_on['vocalPressed'], 'kstateVocal': v_on['kstate']['vocal'] if v_on['kstate'] else None}
    rep['style_toggle'] = {'after1': st1['style'], 'after2': st2['style']}
    await page.click('#tempoMinus'); await page.click('#tempoMinus'); await page.wait_for_timeout(120)
    rep['tempo_restored'] = (await snap(page))['tempo']

    # ── 🎸 기타만 → ⏹ 정지 초기화 ──
    await page.click('#chGuitarOnly'); await page.wait_for_timeout(500)
    g1 = await snap(page)
    rep['guitar_only_state'] = g1
    await page.wait_for_timeout(300)
    await page.click('#chStop'); await page.wait_for_timeout(350)
    g2 = await snap(page)
    rep['after_stop'] = g2
    rep['stop_reset_ok'] = (not g2['live'] and g2['curRow'] is None and g2['chordCount'] == 0 and g2['done'] == 0
                            and g2['playText'] == '▶ 기타 + 가사 함께 듣기' and not g2['playIsPlaying'] and not g2['guitarActive']
                            and g2['kstate'] is None)
    rep['mobile_overflow_after_stop'] = await overflow(page)
    rep['mobile_errors'] = err
    await b.close()


async def run_desktop(pw, rep):
    b = await pw.chromium.launch()
    ctx = await b.new_context(viewport={'width': 1280, 'height': 720}, device_scale_factor=1)
    page = await ctx.new_page()
    err = {'console': [], 'pageerror': [], 'failed': [], 'http': []}
    attach(page, err)
    await page.goto(URL, wait_until='networkidle', timeout=60000)
    await page.wait_for_timeout(1000)
    await page.click('#coverStart')
    await page.wait_for_timeout(500)
    rep['desktop_overflow_editor'] = await overflow(page)
    rep['desktop_ed_preview_visible'] = await page.locator('#edPreview').is_visible()
    rep['desktop_preview_same_row'] = await page.evaluate('''() => {
      const p = document.getElementById('edPreview').getBoundingClientRect();
      const c = document.getElementById('edToChords').getBoundingClientRect();
      return Math.abs(p.top - c.top) < 4 && p.right <= c.left + 1;
    }''')

    await page.click('#edPreview')
    await page.wait_for_timeout(500)
    reached = await wait_js(page, "!!document.querySelector('#chChart .cl.cl-line.is-playing') && document.querySelectorAll('#chChart .ch-b.is-playing').length === 1", 22000)
    rep['desktop_lyric_line_reached'] = reached
    await page.wait_for_timeout(550)
    rep['desktop_lyric_state'] = await snap(page)
    rep['desktop_order'] = await page.evaluate('''() => {
      const d = document.getElementById('diagBar').getBoundingClientRect();
      const c = document.getElementById('chChart').getBoundingClientRect();
      const t = document.querySelector('.ch-knote').getBoundingClientRect();
      return {diagTop: d.top, diagBottom: d.bottom, chartTop: c.top, tipTop: t.top, diagBeforeChart: d.bottom <= c.top + 2};
    }''')
    rep['desktop_overflow_live'] = await overflow(page)
    await page.screenshot(path=OUT + 'lyric_maker_v2_sync_d.png')

    # 데스크톱: 예시 가사로 새 악보 → 줄 탭 시작 → 정지
    await page.click('#chSample'); await page.wait_for_timeout(300)
    rep['desktop_sample_rows'] = await page.locator('#chChart .cl.cl-line').count()
    await page.locator('#chChart .cl.cl-line').nth(2).locator('.lt').first.click()
    await page.wait_for_timeout(500)
    rep['desktop_line_tap'] = await snap(page)
    await page.click('#chStop'); await page.wait_for_timeout(300)
    rep['desktop_after_stop'] = await snap(page)

    # 언어 전환 시 카라오케 정지 + 라벨 번역
    await page.click('#chPlay'); await page.wait_for_timeout(300)
    await page.click('#langBtn'); await page.wait_for_timeout(500)
    rep['lang_en'] = await snap(page)
    rep['lang_en_playtext'] = (await snap(page))['playText']
    await page.click('#langBtn'); await page.wait_for_timeout(400)
    await page.click('#langBtn'); await page.wait_for_timeout(400)
    rep['lang_back_ko'] = (await snap(page))['playText']
    rep['desktop_errors'] = err
    await b.close()


async def main():
    rep = {}
    async with async_playwright() as pw:
        await run_mobile(pw, rep)
        await run_desktop(pw, rep)
    print(json.dumps(rep, ensure_ascii=False, indent=1))
    if JSON_OUT:
        open(JSON_OUT, 'w', encoding='utf-8').write(json.dumps(rep, ensure_ascii=False, indent=1))

asyncio.run(main())
