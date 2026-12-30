from playwright.sync_api import sync_playwright, expect
import os

def test_review():
    with sync_playwright() as pw:
        browser=pw.chromium.launch(channel=os.getenv('BROWSER_CHANNEL','msedge'))
        page=browser.new_page(viewport={'width':1366,'height':910})
        page.set_default_timeout(10000)
        errors=[]
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.goto(os.getenv('WEB_URL','http://127.0.0.1:3019')+'/#workspace')
        button=lambda s:page.get_by_role('button',name=s,exact=True)
        button('New project').click()
        page.fill('#name','Orbit Studio')
        button('Create project').click()
        text='👋 नमस्ते! Build a modern portfolio website with a contact form by 2027-03-14. No analytics. We will send the photos.'
        page.fill('textarea',text)
        button('Review request').click()
        expect(page.locator('.confirmed')).to_contain_text('portfolio website')
        expect(page.locator('.excluded')).to_contain_text('analytics')
        def choose(q):
            page.locator('.locate').filter(has_text=q).first.click()
            expect(page.locator('mark')).to_have_text(q)
        choose('contact form')
        choose('modern')
        page.screenshot(path='review.png',full_page=True)
        button('Edit modern').click()
        page.get_by_label('Label',exact=True).fill('Style reference')
        page.get_by_role('combobox',name='Status').select_option('confirmed')
        button('Save finding').click()
        page.reload()
        expect(page.locator('.confirmed')).to_contain_text('Style reference')
        page.locator('.sourceText').evaluate("""el=>{
          const walker=document.createTreeWalker(el,NodeFilter.SHOW_TEXT)
          while(walker.nextNode()){
            let n=walker.currentNode,i=n.data.indexOf('photos')
            if(i<0)continue
            getSelection().setBaseAndExtent(n,i,n,i+6);break
          }
        }""")
        button('Add selection').click()
        page.get_by_label('Label',exact=True).fill('Assets')
        button('Save finding').click()
        expect(page.locator('mark')).to_have_text('photos')
        page.set_viewport_size({'width':390,'height':844})
        choose('analytics')
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
        page.evaluate('scrollTo(0,0)')
        page.screenshot(path='review-mobile.png',full_page=True)
        button('Edit message').click()
        page.route('**/api/extract',lambda route:route.fulfill(status=422,body='{}'))
        button('Review request').click()
        expect(page.locator('.original [role=alert]')).to_be_visible()
        expect(page.locator('textarea')).to_have_value(text)
        button('Cancel').click()
        expect(page.locator('.confirmed')).to_contain_text('Style reference')
        assert not errors,errors
        browser.close()

