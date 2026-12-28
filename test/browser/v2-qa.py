from playwright.sync_api import sync_playwright
import json, os, re
from pathlib import Path
url=os.environ.get('COTEXT_V2_URL','http://127.0.0.1:8000/v2/')
engine=os.environ.get('COTEXT_BROWSER','chromium')
results=[]
Path('qa-results/screens').mkdir(parents=True,exist_ok=True)
with sync_playwright() as p:
 options={'headless':True}
 if os.environ.get('COTEXT_CHROMIUM_EXECUTABLE') and engine=='chromium':options['executable_path']=os.environ['COTEXT_CHROMIUM_EXECUTABLE'];options['args']=['--no-sandbox']
 browser=getattr(p,engine).launch(**options)
 for width,height in [(360,800),(390,844),(768,1024),(1280,900)]:
  context=browser.new_context(viewport={'width':width,'height':height},accept_downloads=True)
  page=context.new_page(); errors=[];failed=[];requests=[]
  page.on('pageerror',lambda e:errors.append(str(e)))
  page.on('requestfailed',lambda r:failed.append(r.url))
  page.on('request',lambda r:requests.append(r.url))
  assert page.goto(url,wait_until='networkidle',timeout=30000).status==200
  page.get_by_text('32',exact=True).first.wait_for(timeout=10000)
  for route,title in [('overview','Correct once.'),('decisions','Document decisions'),('policies','Policy library'),('impact','Correction impact'),('reports','Audit reports'),('sandbox','Try a correction'),('controls','Controlled experiments')]:
   page.locator('nav a[data-page="'+route+'"]').click()
   page.get_by_role('heading',level=1,name=re.compile(re.escape(title),re.I)).wait_for(state='visible',timeout=5000)
   assert title.lower() in page.locator('#page h1').inner_text().lower()
   assert not page.evaluate('document.documentElement.scrollWidth>innerWidth+1'),(width,route)
   if width in [360,1280] and route in ['overview','decisions','impact','reports']:page.screenshot(path=f'qa-results/screens/v2-{engine}-{width}-{route}.png',full_page=True)
  page.locator('nav a[data-page="decisions"]').click()
  page.get_by_text('32 of 32 recorded decisions',exact=True).wait_for()
  assert page.locator('#match-count').inner_text()=='32 of 32 recorded decisions'
  page.locator('#search').fill('H01')
  page.locator('button[data-id="H01"]').click()
  assert page.locator('#decision-detail').get_by_text('UNSUPPORTED',exact=True).first.is_visible()
  assert page.locator('#decision-detail .badge.alert').first.inner_text()=='UNSUPPORTED'
  assert 'No final human approval is recorded' in page.locator('#decision-detail').inner_text()
  if width==1280:page.locator('#decision-detail').screenshot(path=f'qa-results/screens/v2-{engine}-H01-detail.png')
  page.locator('#search').fill('')
  page.locator('#project').select_option('PROCUREMENT')
  page.get_by_text('2 of 32 recorded decisions',exact=True).wait_for()
  assert page.locator('#match-count').inner_text()=='2 of 32 recorded decisions'
  page.locator('#project').select_option('')
  page.locator('nav a[data-page="impact"]').click()
  page.locator('.queue-item').first.wait_for()
  assert page.locator('.queue-item').count()==27
  page.locator('nav a[data-page="controls"]').click()
  page.get_by_role('heading',name='Controlled change experiments').wait_for()
  assert '6 histories and 4 test actions' in page.locator('#page').inner_text()
  page.locator('nav a[data-page="impact"]').click()
  page.locator('.queue-item').first.wait_for()
  page.locator('.queue-item a').first.click()
  page.locator('#decision-detail').wait_for(state='visible',timeout=5000)
  assert page.locator('#decision-detail').is_visible()
  page.locator('nav a[data-page="impact"]').click()
  page.get_by_role('link',name='Linked reconsideration R01 ↗').wait_for()
  page.get_by_role('link',name='Linked reconsideration R01 ↗').click()
  page.get_by_role('heading',name='The initiative realized $1.1 million in savings, confirmed by the finance head.').wait_for()
  if width==1280:page.locator('#decision-detail').screenshot(path=f'qa-results/screens/v2-{engine}-R01-detail.png')
  page.get_by_role('link',name='Inspect original H01').click()
  page.get_by_role('heading',name='Achieved $2.4 million in confirmed savings.').wait_for()
  page.locator('nav a[data-page="reports"]').click()
  page.get_by_text('H10 · UNRESOLVED',exact=True).wait_for()
  assert 'H10' in page.locator('#page').inner_text()
  with page.expect_download() as dl:page.locator('#download').click()
  d=json.load(open(dl.value.path()))
  assert len(d['decisions'])==32 and len(d['impacts'][0]['affected'])==27 and d['unresolved'][0]['id']=='H10'
  page.locator('nav a[data-page="sandbox"]').focus();page.keyboard.press('Enter')
  page.get_by_text('Local illustrative simulation',exact=True).wait_for()
  assert page.get_by_text('Local illustrative simulation',exact=True).is_visible()
  page.locator('#sim-change').click()
  assert 'Correction applied' in page.locator('#page').inner_text()
  assert not errors and not failed,(errors,failed)
  assert all('/api/' not in r for r in requests)
  results.append(dict(width=width,routes=7,decisions=32,impact=27,export=True,keyboard=True,overflow=False,errors=errors,failed=failed))
  context.close()
 browser.close()
print(json.dumps(results,indent=2));Path(f'qa-results/v2-{engine}.json').write_text(json.dumps(results,indent=2))
