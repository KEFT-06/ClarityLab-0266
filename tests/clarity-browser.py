"""Chrome tests for frontend privacy controls and private source retrieval."""
import base64
import json
import os
from urllib.parse import parse_qs, urlsplit
from playwright.sync_api import sync_playwright, expect
base = os.getenv('OPSPILOT_BASE_URL', 'http://localhost:4200')
with sync_playwright() as p:
    browser = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox','--disable-blink-features=AutomationControlled'])
    page = browser.new_page(viewport={'width':390,'height':844}, reduced_motion='reduce')
    errs, stats = [], []
    page.on('pageerror', lambda e: errs.append(str(e)))
    def intercept(route):
        stats.append(route.request.url)
        route.fulfill(content_type='image/gif', body=base64.b64decode('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7'))
    page.context.route('https://r.lilstts.com/**', intercept)
    page.goto(base)
    expect(page.get_by_role('heading', name='Vos choix de confidentialité')).to_be_visible()
    assert page.locator('script[src="/runable.js"]').count() == 0
    page.get_by_role('button',name='Tout refuser').click()
    page.reload()
    expect(page.get_by_role('heading', name='Vos choix de confidentialité')).to_have_count(0)
    assert page.locator('script[src="/runable.js"]').count() == 0 and not stats
    page.get_by_role('button',name='Ouvrir le menu').click()
    expect(page.get_by_role('dialog').get_by_role('link', name='Les ateliers')).to_be_visible()
    page.keyboard.press('Escape')
    expect(page.get_by_role('button',name='Ouvrir le menu')).to_be_focused()
    page.get_by_role('button',name='Préférences de confidentialité').click()
    page.get_by_role('checkbox', name='Mesure d’audience Runable').check()
    with page.expect_response('**/runable.js'), page.expect_response('https://r.lilstts.com/**') as collected:
        page.get_by_role('button',name='Enregistrer mes choix').click()
    data = parse_qs(urlsplit(collected.value.url).query)['data'][0]
    payload = json.loads(base64.b64decode(data))
    assert urlsplit(payload['u']).path in ('', '/') and not urlsplit(payload['u']).query
    assert [event['t'] for event in payload['e']] == ['PageView']
    assert page.locator('script[src="/runable.js"]').count() == 1
    page.get_by_role('button',name='Préférences de confidentialité').click()
    with page.expect_navigation(): page.get_by_role('button',name='Tout refuser').click()
    expect(page.get_by_role('heading', name='Vos choix de confidentialité')).to_have_count(0)
    assert page.locator('script[src="/runable.js"]').count() == 0
    for width in (390,768,1440):
        page.set_viewport_size({'width':width,'height':860})
        for route in ('/','/confidentialite'):
            page.goto(base+route)
            expect(page.get_by_role('heading',level=1)).to_be_visible()
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), (width, route)
    assert len(stats) == 1, stats
    page.set_viewport_size({'width':390,'height':844})
    page.goto(base+'/connexion')
    page.locator('input[name="email"]').fill('admin.a@opspilot.example')
    page.locator('input[name="password"]').fill('OpsPilot-Demo-2026!')
    page.locator('button[type="submit"]').click()
    page.wait_for_url('**/gestion', timeout=30000)
    expect(page.get_by_role('heading', name='Vue d’ensemble')).to_be_visible(timeout=15000)
    page.get_by_role('button',name='Ouvrir la navigation').click()
    page.get_by_role('link',name='Assistant',exact=True).click()
    chat = page.locator('.cl-chat')
    chat.get_by_label('Votre question').fill('Atlas délai et stock')
    chat.locator('select').select_option('ops-demo-a-p-0')
    chat.get_by_role('button',name='Poser la question').click()
    expect(chat.get_by_text('Voici les sources retrouvées')).to_be_visible()
    chat.locator('summary').click()
    expect(chat.get_by_role('link',name='contrat-atlas-demo.csv',exact=False)).to_be_visible()
    expect(chat.get_by_role('link',name='A-001',exact=False)).to_be_visible()
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    page.goto(base+'/integrations')
    expect(page.get_by_role('heading',name='Clés API',exact=True)).to_be_visible()
    expect(page.get_by_text('Aucune clé pour l’instant.')).to_be_visible()
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    page.goto(base+'/mailguard')
    expect(page.get_by_role('heading',name='Depuis Gmail')).to_be_visible()
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    assert not errs, errs
    print('Chrome : consentement, clavier, 3 tailles, assistant à deux sources, intégrations, MailGuard.')
