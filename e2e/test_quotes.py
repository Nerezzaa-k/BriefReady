import os
from playwright.sync_api import sync_playwright,expect

def test_quote():
    with sync_playwright() as pw:
        browser=pw.chromium.launch(channel=os.getenv('BROWSER_CHANNEL','msedge'))
        page=browser.new_page(viewport={'width':1440,'height':1000},permissions=['clipboard-read','clipboard-write'])
        page.set_default_timeout(22000)
        page.goto(os.getenv('WEB_URL','http://127.0.0.1:3045')+'/#changes')
        def click(s):
            page.get_by_role('button',name=s,exact=True).click()
        click('Create quote')
        modal=page.get_by_role('dialog',name='Change quote')
        expect(modal).to_contain_text('13,200.00')
        expect(modal).to_contain_text('39,600.00')
        expect(modal).to_contain_text('19 Jan 2027')
        page.screenshot(path='quote-preview.png')
        click('Copy quote')
        message=page.evaluate('navigator.clipboard.readText()')
        assert 'INR 13,200.00' in message and '1500' not in message
        with page.expect_download() as pending:
            click('Quote PDF')
        pdf=pending.value.path().read_bytes()
        assert pdf.startswith(b'%PDF')
        from pathlib import Path
        if os.getenv('QUOTE_SAMPLE'):
            Path(os.environ['QUOTE_SAMPLE']).write_bytes(pdf)
        page.get_by_label('Extra hours').fill('0')
        expect(page.get_by_role('button',name='Save quote as pending')).to_be_disabled()
        page.get_by_label('Extra hours').fill('4')
        expect(modal).to_contain_text('6,600.00')
        page.set_viewport_size({'width':390,'height':844})
        assert modal.evaluate('el=>el.scrollWidth<=el.clientWidth+1')
        modal.locator('.quoteHero').scroll_into_view_if_needed()
        page.screenshot(path='quote-mobile.png')
        page.set_viewport_size({'width':1440,'height':1000})
        click('Save quote as pending')
        expect(page.get_by_text('pending',exact=True)).to_be_visible()
        page.reload()
        click('View quote · INR 6,600.00')
        expect(page.get_by_role('dialog',name='Saved change quote')).to_contain_text('33,000.00')
        click('Close quote')
        click('Reject')
        click('View quote · INR 6,600.00')
        click('Close quote')
        page.locator('.steps button').nth(3).click()
        expect(page.get_by_text('Changes need review')).to_have_count(0)
        expect(page.get_by_text('Add a booking request form',exact=True)).to_be_visible()
        browser.close()

