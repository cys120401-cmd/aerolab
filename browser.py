"""End-to-end checks for the static and offline distributions.

Requires Python Playwright and Chromium. Run 'npm run offline' first.
"""
import csv
import io
import os
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from shutil import which
from threading import Thread

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
OFFLINE = ROOT / "dist" / "AEROLAB.html"


class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def enter(page, key, value):
    field = page.locator('#number-' + key)
    field.fill(str(value))
    field.press('Enter')


def click_mode(page, key):
    page.locator(f'[data-mode={key}]').click()


def check_width(page):
    for w in (320, 375, 390, 600, 720, 768, 911, 1024, 1280, 1440):
        page.set_viewport_size({'width': w, 'height': 900})
        page.evaluate('() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))')
        widths = page.evaluate('() => [document.body.scrollWidth,innerWidth]')
        assert widths[0] <= widths[1], (page.title(), widths)
        assert 'NaN' not in page.inner_text('body') and 'Infinity' not in page.inner_text('body')


def export(page):
    with page.expect_download() as event:
        page.click('#export')
    download = event.value
    assert download.suggested_filename.endswith('.csv')
    return download.path().read_bytes()


def check_tunnel(page):
    page.wait_for_selector('#slider-deg')
    assert '3,930.30' in page.inner_text('.F .reading')
    assert '206.45' in page.inner_text('.D .reading')
    assert '19.04' in page.inner_text('.E .reading')
    assert 'No CFD' in page.inner_text('.caption')
    assert 'Schematic' in page.inner_text('.view')
    assert page.locator('#tunnel').evaluate('el=>el.width>300 && el.height>200')
    before = page.locator('#tunnel').evaluate('el=>el.toDataURL()')
    page.wait_for_timeout(160)
    assert before != page.locator('#tunnel').evaluate('el=>el.toDataURL()')
    page.click('#pause')
    before = page.locator('#tunnel').evaluate('el=>el.toDataURL()')
    page.wait_for_timeout(130)
    assert before == page.locator('#tunnel').evaluate('el=>el.toDataURL()')
    page.click('#layers')
    page.uncheck('[data-layer=flow]')
    assert page.is_disabled('#pause')
    page.check('[data-layer=flow]')
    page.keyboard.press('Escape')
    page.click('#expand')
    assert 'expanded' in page.locator('body').get_attribute('class')
    page.keyboard.press('Escape')
    page.click('#pin')
    page.click('#double')
    assert '15,721.18' in page.inner_text('.F')
    assert '825.80' in page.inner_text('.D')
    assert 'Δ 0.00' in page.inner_text('.E')
    assert page.is_disabled('#double')
    check_width(page)
    page.click('#reset')
    page.locator('#slider-deg').press('Home')
    assert '0.00' in page.inner_text('.F')
    assert '141.12' in page.inner_text('.D')
    assert '100%' in page.locator('#drag-bar span').get_attribute('style')
    page.locator('#slider-deg').press('ArrowRight')
    assert page.input_value('#number-deg') == '0.25'
    enter(page, 'deg', 22)
    assert page.input_value('#number-deg') == '8.00'
    page.click('#pin')
    page.click('#wing-picker [data-preset=racing]')
    assert '483.61' in page.inner_text('.F .reading')
    assert '−483.61' in page.inner_text('.F .metric-detail')
    assert not page.locator('.delta').count()
    page.click('.math summary')
    assert '−0.43865' in page.inner_text('#equations')
    page.click('#advanced summary')
    enter(page, 'rho', 1.0)
    enter(page, 'e', 0.9)
    enter(page, 'cd0', 0.02)
    assert '1,800.00 Pa' in page.inner_text('#equations')
    assert '18.00 N' in page.inner_text('#drag-legend')
    assert page.is_visible('.custom-tag')
    page.click('#advanced summary')
    page.click('.math summary')
    page.click('.guide-trigger')
    assert page.is_visible('#guide')
    page.keyboard.press('Escape')
    assert not page.is_visible('#guide')
    print('PASS  Tunnel controls, force readouts, pause, layers, pin, reset, guide, keyboard, custom air')



def drag(page, selector, dx, dy):
    handle = page.locator(selector)
    handle.scroll_into_view_if_needed()
    box = handle.bounding_box()
    x, y = box['x'] + box['width'] / 2, box['y'] + box['height'] / 2
    page.mouse.move(x, y)
    page.mouse.down()
    page.mouse.move(x + dx, y + dy, steps=6)
    page.mouse.up()


def check_interactions(page):
    page.click('#wing-picker [data-preset=aircraft]')
    page.click('#expand')
    assert page.is_visible('#number-v')
    page.click('[aria-label="Increase angle of attack"]')
    assert page.input_value('#number-deg')=='4.25'
    page.click('[aria-label="Decrease angle of attack"]')
    drag(page,'#grip',0,-32)
    assert page.input_value('#number-deg')=='6.00'
    assert 'Halving' in page.inner_text('#insight')
    page.locator('#wing-handle').press('ArrowDown')
    assert page.input_value('#number-deg')=='5.75'
    drag(page,'#wind-handle',30,0)
    assert page.input_value('#number-v')=='50'
    page.locator('#wind-handle').press('ArrowRight')
    assert page.input_value('#number-v')=='51'
    page.click('#explain')
    page.locator('.choices button').nth(1).click()
    assert 'Correct' in page.inner_text('#reveal')
    page.keyboard.press('Escape')
    assert page.is_visible('#expand')
    assert 'expanded' in page.locator('body').get_attribute('class')
    page.click('#lift-tag')
    assert 'point up' in page.inner_text('#lesson-title')
    page.click('#lesson-dismiss')
    page.click('#drag-tag')
    assert 'drag' in page.inner_text('#lesson-title')
    page.click('#lesson-dismiss')
    page.click('.metric.E button')
    assert 'drag' in page.inner_text('#lesson-title')
    page.click('#lesson-dismiss')
    page.click('#reset')
    page.click('#hold')
    assert page.is_disabled('#slider-deg')
    assert page.is_hidden('#wing-handle')
    assert '5.089' in page.inner_text('#auto-angle')
    page.click('#double')
    assert '1.272' in page.inner_text('#auto-angle')
    assert '8.46' in page.inner_text('.metric.E')
    page.fill('#target','4000')
    page.press('#target','Enter')
    assert '4,000.00' in page.inner_text('.metric.F')
    enter(page,'v',20)
    assert 'out of range' in page.inner_text('#insight-title')
    assert page.is_disabled('#pin')
    page.click('#wing-picker [data-preset=racing]')
    page.click('#hold')
    assert '−400.00' in page.inner_text('.metric.F')
    page.click('#hold')
    assert page.input_value('#number-deg')=='-6.00'
    page.click('#reset')
    page.click('#expand')
    print('PASS  Direct wing and speed gestures, arrow keys, steppers, expanded view, lessons, fixed loads')

    readings = page.inner_text('.metrics')
    page.click('#trace')
    assert page.is_visible('#tracer')
    drag(page,'#tracer',0,105)
    assert int(page.get_attribute('#tracer','aria-valuenow'))<0
    page.locator('#tracer').press('End')
    assert page.get_attribute('#tracer','aria-valuenow')=='100'
    scene=page.locator('.scene').bounding_box()
    page.mouse.click(scene['x']+scene['width']*.55,scene['y']+scene['height']*.72)
    assert int(page.get_attribute('#tracer','aria-valuenow'))<0
    page.click('#layers')
    for style in ['particles','lines','traces']:
        page.select_option('#flow-style',style)
    page.select_option('#flow-density','1.5')
    page.uncheck('[data-layer=flow]')
    assert page.is_hidden('#tracer')
    page.check('[data-layer=flow]')
    page.select_option('#flow-density','1')
    page.keyboard.press('Escape')
    assert page.is_visible('#tracer')
    assert readings == page.inner_text('.metrics')
    page.click('#trace')
    page.click('#wing-picker [data-preset=aircraft]')
    print('PASS  Tracer drag, tap and keyboard, style and density changes preserve all force results')


def check_rounds(page):
    click_mode(page,'challenges')
    page.locator('.challenge-list button').first.click()
    settings = [
        dict(v=37), dict(v=33), dict(v=44),
        dict(deg=5.75,ar=8), dict(deg=6.5,ar=11), dict(deg=5,ar=6.5),
        dict(deg=-8,ar=6,s=0.4), dict(deg=-7.75,ar=5,s=0.55), dict(deg=-7,ar=5,s=0.4)
    ]
    for i, inputs in enumerate(settings):
        for key,value in inputs.items():
            enter(page,key,value)
        page.click('#check')
        assert 'Passed' in page.inner_text('#feedback'),i
        assert 'Best result' in page.inner_text('#debrief'),i
        if i==1:
            enter(page,'v',40)
            page.click('#restore')
            assert page.input_value('#number-v')=='33'
        if i < len(settings)-1:
            page.click('#next-round')
    assert '9 / 9 solved' in page.inner_text('#solved')
    print('PASS  Nine rounds completed, progression, independent scores and design restoration')


def check_challenges(page):
    click_mode(page,'challenges')
    assert page.is_disabled('#slider-deg')
    assert page.is_disabled('#slider-s')
    assert page.is_disabled('#slider-ar')
    assert '5.089' in page.inner_text('#auto-angle')
    page.click('.objective summary')
    assert page.is_visible('#hint')
    y = page.locator('#slider-v').bounding_box()['y']
    enter(page,'v',30)
    assert '9.047' in page.inner_text('#auto-angle')
    assert abs(page.locator('#slider-v').bounding_box()['y']-y) < 1
    assert '—' in page.inner_text('.F')
    page.click('#check')
    assert 'Outside model range' in page.inner_text('#feedback')
    enter(page,'v',37)
    page.click('#check')
    assert '244.32 N' in page.inner_text('#record')
    enter(page,'v',38)
    page.click('#check')
    assert '244.32 N' in page.inner_text('#record')
    assert '2 passed' in page.inner_text('#record')
    page.click('#reset')
    assert page.input_value('#number-v') == '40'
    page.locator('.challenge-list button').nth(1).click()
    enter(page,'deg',5.75)
    page.click('#check')
    assert '276.12 N' in page.inner_text('#record')
    page.locator('.challenge-list button').nth(2).click()
    enter(page,'deg',-8)
    enter(page,'s',0.40)
    enter(page,'ar',6)
    page.click('#check')
    assert '546.20 N' in page.inner_text('#record')
    assert 'New best' in page.inner_text('#feedback')
    check_width(page)
    page.locator('.challenge-list button').first.click()
    assert '244.32 N' in page.inner_text('#record')
    print('PASS  All three challenges, locked inputs, invalid load, hint, scores and reset')


def check_runs(page):
    click_mode(page,'experiment')
    assert '20.4623' in page.inner_text('#peak-list')
    assert not page.locator('#data .outside').count()
    for preset, sweep, count, gaps in [
        ('aircraft','angle',99,0),('aircraft','speed',122,12),('aircraft','area',58,4),
        ('racing','angle',99,0),('racing','speed',122,28),('racing','area',22,1)
    ]:
        page.click(f'#study-picker [data-preset={preset}]')
        page.select_option('#sweep',sweep)
        assert not page.is_visible('#results')
        assert page.is_disabled('#export')
        page.click('#run')
        assert page.locator('#data tbody tr').count() == count
        assert page.locator('#data .outside').count() == gaps
        for metric in ('E','F','D','D0','Di'):
            page.select_option('#metric',metric)
            page.locator('#graph>svg').press('ArrowRight')
            assert page.is_visible('.tooltip')
            assert not page.locator('#graph path[d*="NaN"]').count()
        page.locator('.scroll-table').focus()
        page.keyboard.press('End')
        content = export(page)
        rows = list(csv.DictReader(io.StringIO(content.decode('utf-8'))))
        assert len(rows) == count
        assert len(rows[0]) == 26
        assert {row['preset'] for row in rows} == {preset}
        assert {row['rho_kg_m3'] for row in rows} == {'1.225'}
        invalid = [row for row in rows if row['status']=='outside_range']
        assert len(invalid) == gaps
        assert all(abs(float(row['alpha_deg']))>8 and not row['L_N'] and not row['E'] for row in invalid)
        if preset=='aircraft' and sweep=='speed':
            assert 'Same efficiency throughout' in page.inner_text('#peak-list')
            values = [round(float(row['E']),4) for row in rows if row['x'] in ('40','80')]
            assert values == [19.0375,19.0375,20.2551,8.4615]
        page.click('#run')
        assert content == export(page)
        print(f'PASS  {preset} {sweep}: {count} rows, {gaps} gaps, five plots and identical CSV rerun')
    page.select_option('#sweep','compare')
    page.click('#run')
    assert page.locator('#data tbody tr').count() == 66
    page.locator('.compare-s').first.select_option('0.35')
    assert '0.35 m²' in page.inner_text('#legend')
    assert list(csv.DictReader(io.StringIO(export(page).decode())))[0]['S_m2']=='0.35'
    check_width(page)
    click_mode(page,'tunnel')
    assert page.input_value('#number-rho')=='1.000'
    print('PASS  Live comparison, CSV, and isolation of tunnel settings')
    print('PASS  All three modes checked for page overflow at 10 widths from 320 to 1440 px')


def check_offline(page):
    page.context.set_offline(True)
    # This environment's Chromium policy disallows file:// navigation.
    # Load the exact distribution bytes in a blank, offline document instead.
    page.set_content(OFFLINE.read_text(encoding='utf-8'))
    page.wait_for_selector('#slider-v')
    assert page.inner_text('#live').lower() == 'paused'
    assert '3,930.30' in page.inner_text('.F')
    page.locator('#slider-v').press('ArrowRight')
    assert page.input_value('#number-v') == '41'
    click_mode(page,'challenges')
    enter(page,'v',37)
    page.click('#check')
    assert '244.32 N' in page.inner_text('#record')
    click_mode(page,'experiment')
    assert len(export(page).splitlines())==100
    print('PASS  Offline single file, mobile viewport, reduced motion, keyboard, challenge and download')


def main():
    server = ThreadingHTTPServer(('127.0.0.1',0), partial(Handler,directory=str(ROOT)))
    Thread(target=server.serve_forever,daemon=True).start()
    errors = []
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=os.getenv('CHROMIUM') or which('chromium'))
        print('Chromium',browser.version)
        page = browser.new_page(viewport={'width':1440,'height':900})
        page.set_default_timeout(8000)
        page.on('pageerror',lambda err: errors.append(str(err)))
        page.goto(f'http://127.0.0.1:{server.server_port}/',wait_until='networkidle')
        check_tunnel(page)
        check_challenges(page)
        check_runs(page)
        check_interactions(page)
        check_rounds(page)
        page.close()
        mobile = browser.new_page(viewport={'width':390,'height':844},reduced_motion='reduce',has_touch=True)
        mobile.set_default_timeout(8000)
        mobile.on('pageerror',lambda err: errors.append(str(err)))
        check_offline(mobile)
        browser.close()
    server.shutdown()
    assert not errors,errors
    print('PASS  No uncaught page errors')


if __name__ == '__main__':
    main()
