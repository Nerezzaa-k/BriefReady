import os
from playwright.sync_api import sync_playwright, expect


def test_structured_brief(tmp_path):
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel=os.getenv('BROWSER_CHANNEL','msedge'))
        page = browser.new_page(viewport={'width':1440,'height':1020},
                                permissions=['clipboard-read','clipboard-write'])
        page.set_default_timeout(18000)
        page.goto(os.getenv('WEB_URL','http://127.0.0.1:8050')+'/#workspace')
        def click(name):
            page.get_by_role('button',name=name,exact=True).click()
        def add(name,value):
            click('Add '+name)
            page.get_by_label('Manual entry').fill(value)
            click('Save entry')
        click('New project')
        page.fill('#name','Willow Studio')
        click('Create project')
        page.fill('textarea','Build a one-page website with a contact form. Use WordPress. Budget INR 35,000. We will supply photos and copy. No payments. Acceptance criteria: the form sends an email.')
        click('Review request')
        expect(page.locator('.confirmed')).to_be_visible(timeout=30000)
        click('Brief')
        def field(title):
            return page.locator('.briefField').filter(has=page.get_by_role('heading',name=title,exact=True))
        expect(field('Budget')).to_contain_text('35,000')
        expect(field('Technology and hosting')).to_contain_text('WordPress')
        expect(field('Acceptance criteria')).to_contain_text('the form sends an email')
        expect(field('Functional requirements')).to_contain_text('contact form')
        expect(field('Payment milestones')).to_contain_text('To be confirmed')
        expect(field('Target audience')).to_contain_text('To be confirmed')
        add('Project overview','A one-page portfolio for Willow Studio.')
        add('Business objectives','Turn portfolio visits into design enquiries.')
        add('Target audience','Small businesses looking for a designer.')
        add('Acceptance criteria','An invalid email address displays a clear error.')
        add('Definition of done','The studio owner approves the staging site after both form checks pass.')
        page.evaluate('scrollTo(0,0)')
        page.screenshot(path='structured-brief.png')
        page.screenshot(path='structured-full.png',full_page=True)
        click('Approve version 1')
        click('Edit draft')
        add('Payment milestones','Half on approval of the first design.')
        click('Approve version 2')
        click('Copy brief')
        expect(page.get_by_text('Brief copied.')).to_be_visible()
        copied=page.evaluate('navigator.clipboard.readText()')
        assert '## Acceptance criteria' in copied and 'Manual · Half on approval' in copied
        with page.expect_download() as pdf:
            click('Export PDF')
            click('Download PDF')
        pdf.value.save_as(tmp_path/'Willow-brief.pdf')
        assert pdf.value.path().read_bytes().startswith(b'%PDF')
        with page.expect_download() as data:
            click('Export JSON')
        path=tmp_path/'willow.json'
        data.value.save_as(path)
        page.locator('input[accept=".json"]').set_input_files(str(path))
        expect(page.locator('select option:checked').first).to_contain_text('Willow Studio (import)')
        page.reload()
        click('Brief')
        picker=page.get_by_label('Brief version')
        picker.select_option('1')
        expect(field('Payment milestones')).to_contain_text('To be confirmed')
        picker.select_option('2')
        expect(field('Payment milestones')).to_contain_text('Half on approval')
        expect(page.get_by_role('button',name='Add Target audience')).to_have_count(0)
        page.set_viewport_size({'width':390,'height':844})
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
        page.screenshot(path='structured-mobile.png')
        browser.close()
