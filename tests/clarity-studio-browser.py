"""Verify the ClarityLab identity and layouts in Chrome with synthetic credentials."""
import os
from playwright.sync_api import expect, sync_playwright

base = os.getenv('OPSPILOT_BASE_URL', 'http://localhost:4200')
with sync_playwright() as p:
    browser = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    page = browser.new_page(viewport={'width': 1440, 'height': 900}, reduced_motion='reduce')
    errors = []
    page.on('pageerror', lambda err: errors.append(str(err)))
    page.goto(base)
    page.get_by_role('button', name='Tout refuser').click()
    for image in ('.cl-brand img', '.studio-plate img'):
        assert page.locator(image).first.evaluate('(img) => img.decode().then(() => img.naturalWidth > 0)')
    avatars = page.locator('.studio-portrait img')
    expect(avatars).to_have_count(4)
    assert avatars.evaluate_all('(images) => Promise.all(images.map(i => i.decode())).then(() => images.every(i => i.naturalWidth === 360))')
    assert page.locator('.studio-plate img').evaluate("el => getComputedStyle(el).transform === 'none' && el.getAnimations().length === 0")
    for title, path in [('MailGuard','mailguard'),('ClearMatch','clearmatch'),('Verity','fake-news'),('OpsPilot','gestion')]:
        expect(page.get_by_role('link', name=f'Ouvrir {title}')).to_have_attribute('href', f'/{path}')
    question = page.get_by_role('button', name='Que mesure Verity ?')
    question.focus()
    page.keyboard.press('Enter')
    expect(question).to_have_attribute('aria-expanded', 'true')
    expect(page.get_by_text('Verity compare le vocabulaire', exact=False)).to_be_visible()
    assert page.locator('.studio-accordion-body[data-state="open"]').evaluate("el => getComputedStyle(el).animationName === 'none'")
    page.keyboard.press('Enter')
    expect(question).to_have_attribute('aria-expanded', 'false')
    for asset in ('social.jpg','logo.svg'):
        response = page.request.get(f'{base}/images/claritylab/{asset}')
        assert response.ok and response.headers['content-type'].startswith('image/')

    def check_layout(routes):
        for route in routes:
            page.goto(base + route)
            expect(page.get_by_role('heading', level=1)).to_be_visible()
            page.evaluate('document.fonts.ready')
            for width in (320, 390, 768, 1440):
                page.set_viewport_size({'width':width, 'height':900})
                assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), (route, width)
    check_layout(('/', '/connexion', '/inscription', '/confidentialite'))
    page.goto(base+'/connexion')
    page.locator('input[name="email"]').fill('admin.a@opspilot.example')
    page.locator('input[name="password"]').fill('OpsPilot-Demo-2026!')
    page.locator('button[type="submit"]').click()
    page.wait_for_url('**/gestion', timeout=30000)
    check_layout(('/dashboard', '/gestion', '/mailguard', '/clearmatch', '/fake-news', '/integrations', '/gestion/assistant'))
    assert not errors, errors
    print('Studio : SVG, quatre portraits, FAQ au clavier, mouvement réduit, 11 pages à quatre largeurs.')
