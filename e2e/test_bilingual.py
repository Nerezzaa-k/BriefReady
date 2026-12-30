import os
import pytest
from playwright.sync_api import sync_playwright,expect

@pytest.mark.parametrize('language,quote,excluded,question',[
 ('Hindi','संपर्क फॉर्म','लाइव चैट','होस्टिंग'),
 ('Hinglish','Contact form','online payment','live slot')])
def test_bilingual(language,quote,excluded,question):
    with sync_playwright() as pw:
        browser=pw.chromium.launch(channel=os.getenv('BROWSER_CHANNEL','msedge'))
        page=browser.new_page(viewport={'width':1440,'height':980})
        page.set_default_timeout(30000)
        page.goto(os.getenv('WEB_URL','http://127.0.0.1:3044'))
        def click(name):
            page.get_by_role('button',name=name,exact=True).first.click()
        click('Start a brief')
        click(language)
        click('Review request')
        expect(page.locator('.languageNote')).to_contain_text(language)
        expect(page.locator('.excluded')).to_contain_text(excluded)
        page.locator('.locate').filter(has_text=quote).first.click()
        expect(page.locator('mark')).to_have_text(quote)
        page.evaluate('scrollTo(0,0)')
        page.screenshot(path=language+'-review.png',full_page=True)
        page.set_viewport_size({'width':390,'height':844})
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
        page.screenshot(path=language+'-mobile.png',full_page=True)
        page.set_viewport_size({'width':1440,'height':980})
        click('Client questions')
        expect(page.get_by_label('Question 1',exact=True)).to_be_visible()
        assert any(question in t.input_value() for t in page.locator('textarea[id^="q-"]').all())
        page.screenshot(path=language+'-questions.png',full_page=True)
        click('Open brief')
        expect(page.locator('.task strong').last).to_have_text(quote)
        expect(page.locator('.task strong')).to_have_count(2)
        browser.close()

