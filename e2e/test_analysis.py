import os
from playwright.sync_api import sync_playwright, expect

def test_bakery_flow():
    with sync_playwright() as pw:
        browser=pw.chromium.launch(channel=os.getenv('BROWSER_CHANNEL','msedge'))
        page=browser.new_page(viewport={'width':1366,'height':940})
        page.set_default_timeout(12000)
        page.goto(os.getenv('WEB_URL','http://127.0.0.1:3019')+'/#workspace')
        def click(name):
            page.get_by_role('button',name=name,exact=True).click()
        click('New project')
        page.fill('#name','Bakery website')
        click('Create project')
        page.fill('textarea','Hi! Looking for a simple website for our bakery with 4 pages (Home, Menu, About, Contact) and a contact form. No payments needed right now. We have photos ready, and want it launched ASAP.')
        click('Review request')
        expect(page.locator('.excluded')).to_contain_text('payments')
        page.locator('.excluded .locate').click()
        expect(page.locator('mark')).to_have_text('payments')
        page.evaluate('scrollTo(0,0)')
        page.screenshot(path='bakery-review.png',full_page=True)
        click('Open only')
        expect(page.locator('.excluded')).to_have_count(0)
        click('Client questions')
        expect(page.get_by_label('Question 1',exact=True)).to_be_visible()
        click('Open brief')
        expect(page.locator('.task strong')).to_have_text(['website for our bakery','contact form'])
        expect(page.locator('.row').filter(has_text='Out of scope')).to_contain_text('payments')
        expect(page.locator('.row').filter(has_text='To be confirmed').last).not_to_contain_text('payments')
        page.screenshot(path='bakery-brief.png',full_page=True)
        browser.close()
