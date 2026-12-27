"""Deterministic desktop/mobile UI test with mocked provider data.
Requires Python Playwright and a system Chromium at /usr/bin/chromium.
Tests browser behavior without claiming live-site validation.
"""
import asyncio, json, threading, http.server, re
from pathlib import Path
from playwright.async_api import async_playwright

SITE=Path(__file__).resolve().parents[1]/'site'
PORT=8798

class Server(http.server.SimpleHTTPRequestHandler):
    def __init__(self,*a,**kw):super().__init__(*a, directory=str(SITE), **kw)
    def log_message(self,*a,**kw):pass

server=http.server.ThreadingHTTPServer(('127.0.0.1',PORT),Server)
threading.Thread(target=server.serve_forever,daemon=True).start()

def mock():
    gs=[]
    for i in range(11):
        gs.append({'chain':'base','pool':'0x'+format(i+1,'040x'),'gauge':'0x'+format(100+i,'040x'),
                   'weight':10000+i*650,'feesUsdPerDay':300-i*17,'incentivesUsdPerDay':65+i*3,
                   'partial':False,'symbol0':['AERO','USDC','WETH'][i%3],'symbol1':'USDC','kind':'CL100'})
    return {'checkedAt':'2026-12-27T11:45:00Z','status':'live','windowHours':96,'gauges':gs}

async def main():
    async with async_playwright() as pw:
        browser=await pw.chromium.launch(headless=True,executable_path='/usr/bin/chromium',args=['--no-sandbox'])
        errors=[]
        for label,width,height in [('desktop',1440,1000),('mobile',390,844)]:
            page=await browser.new_page(viewport={'width':width,'height':height},device_scale_factor=1)
            page.set_default_timeout(6000)
            page.on('pageerror',lambda e:errors.append(str(e)))
            async def route(r):await r.fulfill(status=200,content_type='application/json',
                                               body=json.dumps(mock()),headers={'Access-Control-Allow-Origin':'*'})
            await page.route('**/araxis33/aero-vote-radar/**',route)
            html=(SITE/'index.html').read_text()
            html=re.sub(r'<script[^>]+></script>','',html)
            html=html.replace('<link rel="stylesheet" href="./styles.css">',
                              '<style>'+(SITE/'styles.css').read_text()+'</style>')
            await page.set_content(html,wait_until='domcontentloaded',timeout=15000)
            for file in ['math.js','config.js','app.js']:
                await page.add_script_tag(content=(SITE/file).read_text())
            await page.wait_for_selector('#result-ready:not([hidden])')
            horizontal_scroll=await page.evaluate("""() => {
                window.scrollTo(999999,0);
                const x=window.scrollX;
                window.scrollTo(0,0);
                return x;
            }""")
            assert horizontal_scroll==0,'Unexpected whole-page horizontal scrolling'
            shares=await page.locator('.alloc-value span').all_inner_texts()
            assert len(shares)>=3
            assert all(float(v.replace('%','').replace(',','.'))<=35.01 for v in shares)
            assert not await page.locator('#donate-copy').is_enabled()
            await page.locator('#amount').fill('20000')
            await page.get_by_role('button',name='Dağılımı hesapla').click()
            assert '20.000' in await page.locator('#result-power').inner_text()
            await page.locator('#market-search').fill('no-such-pair')
            assert 'bulunamadı' in await page.locator('#market-rows').inner_text()
            await page.close()
        await browser.close()
        if errors:raise AssertionError('JS errors: '+repr(errors))
        print('BROWSER: PASS desktop/mobile, cap, input, search, donation placeholder, no JS errors')
    server.shutdown()

asyncio.run(main())
