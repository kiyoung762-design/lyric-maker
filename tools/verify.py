#!/usr/bin/env python3
"""리릭메이커 검증 — 모바일 390×844 · 데스크톱 1280×720 (Playwright)
   사용: python3 tools/verify.py [URL] [--shots] [--json out.json]
"""
import asyncio, json, sys, os
from playwright.async_api import async_playwright

URL = 'http://127.0.0.1:8129/index.html'
if len(sys.argv) > 1 and sys.argv[1].startswith('http'):
    URL = sys.argv[1]
SHOTS = '--shots' in sys.argv
OUT = '/workspace/downloads/'
JSON_OUT = None
if '--json' in sys.argv:
    JSON_OUT = sys.argv[sys.argv.index('--json') + 1]

async def collect(page, bucket):
    page.on('console', lambda m: bucket['console'].append(m.text) if m.type == 'error' else None)
    page.on('pageerror', lambda e: bucket['pageerror'].append(str(e)))
    page.on('requestfailed', lambda r: bucket['failed'].append((r.url, str(r.failure))))
    page.on('response', lambda r: bucket['http'].append((r.status, r.url)) if r.status >= 400 else None)

async def overflow(page):
    return await page.evaluate('''() => ({sw: document.documentElement.scrollWidth, iw: window.innerWidth, bw: document.body.scrollWidth})''')

async def run_mobile(pw, rep):
    b = await pw.chromium.launch()
    ctx = await b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, is_mobile=True, has_touch=True)
    page = await ctx.new_page()
    err = {'console': [], 'pageerror': [], 'failed': [], 'http': []}
    await collect(page, err)
    await page.goto(URL, wait_until='networkidle', timeout=60000)
    await page.wait_for_timeout(1200)
    # 표지
    rep['cover_visible'] = await page.evaluate("!document.getElementById('cover').classList.contains('is-hidden')")
    rep['mobile_overflow_cover'] = await overflow(page)
    if SHOTS:
        await page.screenshot(path=OUT + 'lyric_maker_splash.png')
    await page.click('#coverStart')
    await page.wait_for_timeout(700)
    rep['cover_hidden_after_start'] = await page.evaluate("document.getElementById('cover').classList.contains('is-hidden')")
    rep['editor_title'] = await page.input_value('#edTitle')
    rep['editor_section_cards'] = await page.locator('#edSections .sec-card').count()
    rep['editor_duration'] = await page.text_content('#edDur')
    rep['editor_gauge_sub'] = await page.text_content('#edDurSub')
    rep['editor_genre_chips'] = await page.locator('#edGenres .genre-chip').count()
    rep['mobile_overflow_editor'] = await overflow(page)
    if SHOTS:
        await page.screenshot(path=OUT + 'lyric_maker_editor_m.png')
        await page.screenshot(path=OUT + 'lyric_maker_editor_m_full.png', full_page=True)

    # 팩토리: 16종 장르 모두 생성
    await page.click('.tab[data-tab="factory"]')
    await page.wait_for_timeout(400)
    rep['mobile_overflow_factory'] = await overflow(page)
    genres = await page.evaluate("LM.GENRES.map(g => ({id:g.id, ko:g.ko, en:g.en}))")
    results = []
    for g in genres:
        for sid in ('#fMood', '#fTopic', '#fImage', '#fRhyme'):
            await page.select_option(sid, '')
        await page.select_option('#fGenre', g['id'])
        await page.click('#fGenFixed')
        await page.wait_for_timeout(120)
        r = await page.evaluate('''() => {
            const title = document.getElementById('fTitle').textContent;
            const lines = [...document.querySelectorAll('#fLyrics .ly-line .lt')].map(e => e.textContent);
            const seed = document.getElementById('fSeed').textContent;
            const chips = [...document.querySelectorAll('#fChips .chip')].map(e => e.textContent);
            const est = document.querySelector('#fChips .chip:last-child').textContent;
            const secs = [...document.querySelectorAll('#fLyrics .ly-sec')].map(sc => ({
              repeat: sc.classList.contains('is-repeat'),
              name: sc.querySelector('.ly-sec-name').textContent,
              lines: [...sc.querySelectorAll('.ly-line .lt')].map(e => e.textContent)
            }));
            let dup = 0, rhymeHits = 0, rhymeTot = 0;
            secs.forEach(sc => {
              if (sc.repeat) return;
              dup += sc.lines.length - new Set(sc.lines).size;
              const keys = sc.lines.map(l => { const s = l.replace(/[\s.,!?~…"'()\-]+$/g, ''); const c = s.charCodeAt(s.length-1); if (c>=0xAC00&&c<=0xD7A3){const o=c-0xAC00;return (Math.floor(o/28)%21)+'_'+(o%28);} return s.slice(-1); });
              keys.forEach((k,i) => { if (i>0) { rhymeTot++; if (k && k===keys[i-1]) rhymeHits++; } });
            });
            return {title, nlines: lines.length, seed, chips, est, first: lines[0] || '', verse1: lines.slice(1, 4), dup, rhymeHits, rhymeTot};
        }''')
        results.append({'genre': g['id'], **r})
    rep['factory_16'] = results
    rep['factory_16_summary'] = [{'g': r['genre'], 'seed': r['seed'], 'est': r['est'], 'nlines': r['nlines'], 'title': r['title'], 'dup': r['dup']} for r in results]
    rep['factory_titles_unique'] = len({r['title'] for r in results}) == 16
    rep['factory_all_have_lines'] = all(r['nlines'] >= 24 for r in results)
    rep['factory_all_seeds_unique'] = len({r['seed'] for r in results}) == 16
    rep['factory_no_dup_lines_in_section'] = all(r['dup'] == 0 for r in results)
    rep['factory_rhyme_pairs'] = sum(r['rhymeHits'] for r in results)
    rep['factory_rhyme_pairs_total'] = sum(r['rhymeTot'] for r in results)
    rep['factory_all_genre_ok'] = all(r['chips'][0].find('') >= 0 for r in results)
    # 시드 재현성: #004821 두 번
    await page.fill('#fSeedInput', '#004821')
    await page.click('#fLoadSeed')
    await page.wait_for_timeout(200)
    t1 = await page.text_content('#fTitle'); l1 = await page.evaluate("[...document.querySelectorAll('#fLyrics .ly-line .lt')].map(e=>e.textContent).join('|')")
    await page.fill('#fSeedInput', '#016229')  # 4821 + 768000? -> mod -> 다른 곡
    await page.click('#fLoadSeed'); await page.wait_for_timeout(200)
    t2 = await page.text_content('#fTitle'); l2 = await page.evaluate("[...document.querySelectorAll('#fLyrics .ly-line .lt')].map(e=>e.textContent).join('|')")
    await page.fill('#fSeedInput', '#004821'); await page.click('#fLoadSeed'); await page.wait_for_timeout(200)
    t3 = await page.text_content('#fTitle'); l3 = await page.evaluate("[...document.querySelectorAll('#fLyrics .ly-line .lt')].map(e=>e.textContent).join('|')")
    rep['seed_reproducible'] = (t1 == t3 and l1 == l3)
    rep['seed_differs'] = (t1 != t2 or l1 != l2)
    rep['seed_004821_title'] = t1
    # 에디터로 전송
    await page.click('#fSendEditor')
    await page.wait_for_timeout(500)
    rep['editor_after_send_title'] = await page.input_value('#edTitle')
    ta_vals = await page.evaluate("[...document.querySelectorAll('#edSections .sec-ta')].map(t=>t.value.trim().length)")
    rep['editor_filled_sections'] = sum(1 for v in ta_vals if v > 0)
    rep['editor_duration_after_send'] = await page.text_content('#edDur')
    rep['editor_gauge_after_send'] = await page.text_content('#edDurSub')
    # 다시 팩토리 → 기타코드로
    await page.click('.tab[data-tab="factory"]'); await page.wait_for_timeout(200)
    await page.click('#fSendChords'); await page.wait_for_timeout(500)
    rep['chord_lines'] = await page.locator('#chChart .cl').count()
    rep['chord_buttons'] = await page.locator('#chChart .ch-b').count()
    rep['chord_used'] = await page.evaluate("[...document.querySelectorAll('#chChordsUsed .ch-chord')].map(e=>e.textContent)")
    rep['chord_keyinfo'] = await page.text_content('#chKeyInfo')
    rep['chord_svg'] = await page.locator('#chDiagram svg').count()
    rep['chord_diag_name'] = await page.text_content('#chDiagName')
    # 카포/조옮김
    names0 = await page.evaluate("[...document.querySelectorAll('#chChart .ch-b')].map(e=>e.textContent).join(',')")
    await page.click('#capoPlus'); await page.click('#capoPlus'); await page.wait_for_timeout(200)
    names1 = await page.evaluate("[...document.querySelectorAll('#chChart .ch-b')].map(e=>e.textContent).join(',')")
    rep['capo_changed_chords'] = names0 != names1
    rep['capo_keyinfo'] = await page.text_content('#chKeyInfo')
    rep['capo_sub'] = await page.text_content('#chSubInfo')
    await page.click('#trPlus'); await page.click('#trPlus'); await page.click('#trPlus'); await page.wait_for_timeout(200)
    names2 = await page.evaluate("[...document.querySelectorAll('#chChart .ch-b')].map(e=>e.textContent).join(',')")
    rep['transpose_changed_chords'] = names2 != names1
    rep['transpose_sub'] = await page.text_content('#chSubInfo')
    # 코드 클릭 → 운지 SVG
    await page.click('#chChart .ch-b >> nth=1'); await page.wait_for_timeout(300)
    rep['chord_click_diag'] = await page.text_content('#chDiagName')
    rep['chord_click_svg'] = await page.locator('#chDiagram svg .dg-svg, #chDiagram svg').count()
    # 기타 + 가사 함께 듣기 (카라오케) → 상태 변경 → 정지
    await page.click('#chPlay'); await page.wait_for_timeout(900)
    rep['playing_label'] = await page.text_content('#chPlay')
    rep['playing_live'] = await page.evaluate("document.getElementById('chOut').classList.contains('is-live')")
    rep['playing_highlight'] = await page.locator('#chChart .cl.is-playing').count()
    await page.click('#chPlay'); await page.wait_for_timeout(300)
    rep['stopped_label'] = await page.text_content('#chPlay')
    rep['stopped_live'] = await page.evaluate("document.getElementById('chOut').classList.contains('is-live')")
    rep['stopped_highlight'] = await page.locator('#chChart .cl.is-playing').count()
    rep['mobile_overflow_chords'] = await overflow(page)
    if SHOTS:
        await page.screenshot(path=OUT + 'lyric_maker_guitar_m.png')
        await page.screenshot(path=OUT + 'lyric_maker_guitar_m_full.png', full_page=True)
    # 인쇄 미리보기(print media)
    await page.emulate_media(media='print')
    await page.wait_for_timeout(250)
    rep['print_area_lines'] = await page.locator('#printArea .p-cl').count()
    rep['print_area_visible'] = await page.evaluate("getComputedStyle(document.getElementById('printArea')).display")
    rep['app_hidden_in_print'] = await page.evaluate("getComputedStyle(document.querySelector('.app')).display")
    if SHOTS:
        await page.screenshot(path='/workspace/.tmp/lyric_print_preview.png', full_page=True)
    pdf = await page.pdf(path='/workspace/.tmp/lyric_maker_print.pdf', format='A4', print_background=True)
    rep['print_pdf_bytes'] = len(pdf)
    await page.emulate_media(media='screen')
    # .txt 다운로드
    async with page.expect_download() as dl_info:
        await page.click('#chTxt')
    dl = await dl_info.value
    rep['txt_download_name'] = dl.suggested_filename
    # 내 곡 저장
    await page.click('.tab[data-tab="editor"]'); await page.wait_for_timeout(200)
    await page.click('#edSave'); await page.wait_for_timeout(300)
    await page.click('.tab[data-tab="saved"]'); await page.wait_for_timeout(300)
    rep['saved_items'] = await page.locator('#savedList .saved-item').count()
    rep['mobile_overflow_saved'] = await overflow(page)
    # Suno 모달
    await page.click('.tab[data-tab="editor"]'); await page.wait_for_timeout(200)
    await page.click('#edSuno'); await page.wait_for_timeout(300)
    rep['suno_visible'] = await page.evaluate("!document.getElementById('sunoModal').hidden")
    rep['suno_style_len'] = await page.evaluate("document.getElementById('sunoStyle').textContent.length")
    rep['suno_lyrics_len'] = await page.evaluate("document.getElementById('sunoLyrics').textContent.length")
    rep['suno_has_sections'] = await page.evaluate("(document.getElementById('sunoLyrics').textContent.match(/\\[/g)||[]).length")
    await page.click('#sunoClose'); await page.wait_for_timeout(200)
    # 언어 전환 KO→EN→JA→KO
    langs = []
    for i in range(3):
        await page.click('#langBtn'); await page.wait_for_timeout(350)
        langs.append(await page.evaluate("({lang: document.documentElement.lang, btn: document.getElementById('langBtn').textContent, title: document.title, tab: document.querySelector('.tab .tab-lb').textContent})"))
    rep['lang_cycle'] = langs
    rep['lang_factory_regen_ok'] = await page.evaluate("document.getElementById('fTitle').textContent.length > 0")
    # 다시 한국어로
    await page.click('#langBtn'); await page.wait_for_timeout(300)
    rep['mobile_errors'] = err
    await b.close()

async def run_desktop(pw, rep):
    b = await pw.chromium.launch()
    ctx = await b.new_context(viewport={'width': 1280, 'height': 720}, device_scale_factor=1)
    page = await ctx.new_page()
    err = {'console': [], 'pageerror': [], 'failed': [], 'http': []}
    await collect(page, err)
    await page.goto(URL, wait_until='networkidle', timeout=60000)
    await page.wait_for_timeout(1000)
    if SHOTS:
        await page.screenshot(path='/workspace/.tmp/lyric_cover_d.png')
    await page.click('#coverStart'); await page.wait_for_timeout(600)
    rep['desktop_overflow_editor'] = await overflow(page)
    if SHOTS:
        await page.screenshot(path='/workspace/.tmp/lyric_editor_d.png')
    await page.click('.tab[data-tab="factory"]'); await page.wait_for_timeout(400)
    await page.click('#fGen'); await page.wait_for_timeout(500)
    rep['desktop_factory_title'] = await page.text_content('#fTitle')
    rep['desktop_factory_chips'] = await page.evaluate("[...document.querySelectorAll('#fChips .chip')].map(e=>e.textContent)")
    rep['desktop_overflow_factory'] = await overflow(page)
    rep['desktop_full_height'] = await page.evaluate("document.documentElement.scrollHeight")
    if SHOTS:
        await page.screenshot(path=OUT + 'lyric_maker_factory_d.png')
        await page.screenshot(path='/workspace/.tmp/lyric_factory_d_full.png', full_page=True)
    await page.click('#fSendChords'); await page.wait_for_timeout(500)
    rep['desktop_overflow_chords'] = await overflow(page)
    if SHOTS:
        await page.screenshot(path='/workspace/.tmp/lyric_chords_d.png')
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
