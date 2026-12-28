"""Browser-only mocked 202/recovery test, separate from genuine Meko actions."""
from playwright.sync_api import sync_playwright
import json
calls=[]
def reply(route):
 b=route.request.post_data_json;calls.append(b)
 if b['action']=='review-action': route.fulfill(status=202,content_type='application/json',body=json.dumps({'confirmed':False,'status':'UNRESOLVED','requestId':b['requestId']}))
 elif b['action']=='recover-review': route.fulfill(status=200,content_type='application/json',body=json.dumps({'confirmed':True,'actorKind':'SCRIPTED_TEST','independentHumanValidation':False,'requestId':b['requestId']}))
 else: raise AssertionError(b)
with sync_playwright() as p:
 browser=p.chromium.launch(headless=True);context=browser.new_context(viewport={'width':390,'height':844});page=context.new_page();page.route('**/api/workflow',reply)
 page.goto('http://127.0.0.1:8001/v2/experiment.html');page.locator('#review-target').fill('504c4866-2ab9-476f-8d4d-6ea3d4923784');page.locator('#review-action').select_option('REQUEST_EVIDENCE');page.locator('#review-reason').fill('Synthetic test requires evidence.');page.locator('#review-prepare').click();req=json.loads(page.locator('#request').input_value());assert req['reviewAction']=='REQUEST_EVIDENCE';page.locator('#consent').check();page.locator('#send').click();page.get_by_text('Batch completed. Inspect any unresolved responses before continuing.').wait_for();assert len(calls)==1;page.reload();page.get_by_text('1 review reference(s) awaiting confirmation.',exact=False).wait_for();page.locator('#request').fill(json.dumps(req));page.locator('#consent').check();page.locator('#send').click();page.get_by_text('A review action with that reference is pending.',exact=False).wait_for();assert len(calls)==1;page.locator('#review-recover').click();recover=json.loads(page.locator('#request').input_value());assert recover==[{'action':'recover-review','requestId':req['requestId']}];page.locator('#consent').check();page.locator('#send').click();page.get_by_text('No pending review references.',exact=True).wait_for();assert len(calls)==2 and calls[1]['requestId']==req['requestId'];assert not page.evaluate('document.documentElement.scrollWidth>innerWidth+1')
 print('PASS: scripted review control, persistent UUID, duplicate blocked, explicit recover, confirmed readback',len(calls));context.close();browser.close()
