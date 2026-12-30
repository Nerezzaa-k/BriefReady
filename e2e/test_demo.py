import os
from playwright.sync_api import sync_playwright,expect

def test_walkthrough():
    with sync_playwright() as pw:
        browser=pw.chromium.launch(channel=os.getenv('BROWSER_CHANNEL','msedge'))
        page=browser.new_page(viewport={'width':1440,'height':980})
        page.set_default_timeout(18000)
        page.goto(os.getenv('WEB_URL','http://127.0.0.1:3040'))
        page.get_by_role('link',name='Walk through a project').click()
        def click(text):
            page.get_by_role('button',name=text,exact=True).click()
        click('Review message')
        expect(page.locator('.pickReply')).to_be_visible()
        page.screenshot(path='demo-choices.png',full_page=True)
        page.locator('.pickReply button').last.click()
        click('Apply reply')
        expect(page.locator('.tourCard')).to_contain_text('live slot')
        expect(page.locator('.tourCard')).not_to_contain_text('Return booking calls')
        click('Change reply')
        page.locator('.pickReply button').first.click()
        click('Apply reply')
        expect(page.locator('.tourCard')).to_contain_text('Return booking calls')
        expect(page.locator('.tourCard')).not_to_contain_text('live slot')
        expect(page.locator('.tourCard')).to_contain_text('Live scheduling')
        click('Approve sample brief')
        expect(page.locator('.tourCard')).to_contain_text('Approved in demo')
        page.screenshot(path='demo-approved.png',full_page=True)
        page.set_viewport_size({'width':390,'height':844})
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
        page.screenshot(path='demo-mobile.png',full_page=True)
        click('Export PDF')
        with page.expect_download() as pending:
            click('Download PDF')
        assert pending.value.path().read_bytes().startswith(b'%PDF')
        click('Restart')
        expect(page.locator('.tourCard')).to_contain_text('Review message')
        page.route('**/api/extract',lambda route:route.fulfill(status=503))
        click('Review message')
        expect(page.locator('.tourCard [role=alert]')).to_be_visible()
        browser.close()

