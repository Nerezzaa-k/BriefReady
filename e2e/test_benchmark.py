import os
import json
from playwright.sync_api import sync_playwright, expect

def test_benchmark():
    with sync_playwright() as pw:
        browser=pw.chromium.launch(channel=os.getenv('BROWSER_CHANNEL','msedge'))
        page=browser.new_page(viewport={'width':1440,'height':1050})
        page.set_default_timeout(15000)
        page.goto(os.getenv('WEB_URL','http://127.0.0.1:3036'))
        page.get_by_role('link',name='Evaluation').click()
        def click(label):
            page.get_by_role('button',name=label,exact=True).click()
        expect(page.locator('.cases b')).to_contain_text('32')
        expect(page.locator('.method').first).to_contain_text('Missed tasks')
        expect(page.locator('.method').last).to_contain_text('All checks passed')
        click('Original')
        expect(page.locator('.cases b')).to_contain_text('20')
        click('Challenge')
        expect(page.locator('.cases b')).to_contain_text('12')
        click('Improved')
        print('Improved',page.locator('.cases b').inner_text())
        click('Needs review')
        expect(page.locator('.emptyResult')).to_contain_text('All cases passed')
        click('Challenge')
        with page.expect_download() as capture:
            page.get_by_text('Download results').click()
        rows=json.loads(capture.value.path().read_text(encoding='utf8'))
        assert len(rows)==12 and all(r['model']['ok'] for r in rows)
        assert {r['id'] for r in rows}==set(range(21,33))
        click('All')
        field=page.get_by_label('Search briefs')
        field.fill('invoices')
        expect(page.locator('.cases button')).to_have_count(1)
        field.fill('')
        click('Run all 32 cases')
        expect(page.get_by_role('status')).to_contain_text('Live run',timeout=65000)
        print(' '.join(page.locator('.metrics').inner_text().split()))
        expect(page.locator('.metrics strong').last).to_have_text('32 / 32')
        for case in (30,31,32):
            page.locator('.cases button').filter(has_text=str(case)).first.click()
            expect(page.locator('.method').last).to_contain_text('All checks passed')
        page.locator('.detail summary').click()
        page.evaluate('scrollTo(0,0)')
        page.screenshot(path='upgrade9.png',full_page=True)
        page.set_viewport_size({'width':390,'height':844})
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
        page.screenshot(path='upgrade9-mobile.png',full_page=True)
        page.route('**/api/extract',lambda r:r.fulfill(json={'semantic':False}))
        click('Run all 32 cases')
        expect(page.get_by_role('status')).to_contain_text('Previous results kept')
        expect(page.locator('.cases b')).to_contain_text('32')
        browser.close()

