from playwright.sync_api import sync_playwright, expect
from pathlib import Path
import os

def test_workspace(tmp_path):
    with sync_playwright() as pw:
        browser=pw.chromium.launch(channel=os.getenv('BROWSER_CHANNEL','msedge'))
        page=browser.new_page(viewport={'width':1366,'height':900})
        errors=[]
        page.on('pageerror',lambda e:errors.append(e))
        page.set_default_timeout(10000)
        page.goto(os.getenv('WEB_URL','http://127.0.0.1:3019')+'/#workspace')
        button=lambda s:page.get_by_role('button',name=s,exact=True)
        expect(button('New project')).to_be_enabled()
        page.evaluate('document.fonts.ready')
        expect(page.locator('.finding')).to_have_count(7)
        page.screenshot(path='desktop.png',full_page=True)
        button('Open only').click()
        # The sample includes an approved reply for the booking question.
        expect(page.locator('.finding')).to_have_count(4)
        expect(page.locator('.finding').filter(has_text='Approved reply')).to_have_count(0)
        button('All').click()
        expect(page.locator('.finding')).to_have_count(7)
        button('Dark mode').click()
        page.reload()
        expect(button('Light mode')).to_be_visible()
        page.screenshot(path='dark.png',full_page=True)
        button('Light mode').click()
        for i in range(5):
            page.locator('.steps button').nth(i).click()
            expect(page.locator('h1')).to_be_visible()
        expect(page.get_by_text('pending',exact=True)).to_be_visible()
        button('New project').click()
        page.fill('#name','Studio')
        button('Create project').click()
        msg='Hello 👋 नमस्ते <script>bad()</script>'
        page.locator('textarea').fill(msg)
        page.reload()
        expect(page.locator('textarea')).to_have_value(msg)
        with page.expect_download() as download:
            button('Export JSON').click()
        path=tmp_path/'copy.json'
        download.value.save_as(path)
        page.locator('[type=file][accept=".json"]').set_input_files(str(path))
        expect(page.locator('select option:checked')).to_have_text('Studio (import)')
        path.write_text('{}')
        page.locator('[type=file][accept=".json"]').set_input_files(str(path))
        expect(page.get_by_role('alert').filter(has_text='Invalid project')).to_be_visible()
        expect(page.locator('textarea')).to_have_value(msg)
        page.locator('.empty button').click()
        page.set_viewport_size({'width':390,'height':844})
        page.screenshot(path='mobile.png',full_page=True)
        for i in range(5):
            page.locator('.steps button').nth(i).click()
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
        assert not errors,errors
        browser.close()

