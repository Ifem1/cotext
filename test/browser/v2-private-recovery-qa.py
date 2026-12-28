"""Controlled browser regression: simulates uncertain provider results. Genuine hosted smoke is a separate artifact."""
from playwright.sync_api import sync_playwright
import json
from pathlib import Path
calls=[];state={'stage':0,'requestId':None,'recoverAudit':0}
def respond(route):
 b=route.request.post_data_json;a=b['action'];calls.append(a)
 if a=='inspect':r={'status':'complete','fixtures':[{'id':'P01','label':'Synthetic live fixture'}],'evidence':{'label':'Mocked recovery regression only','policies':[],'decisions':[],'impacts':[]}}
 else:
  if a=='prepare':
   assert state['stage']==0;state.update(stage=1,requestId=b['requestId']);r={'confirmed':False,'stage':'source','requestId':b['requestId']}
  elif a=='complete':
   assert state['stage']==1 and b['requestId']==state['requestId'];state['stage']=2;r={'confirmed':False,'stage':'verify','requestId':b['requestId']}
  elif a=='audit':
   assert state['stage']==2 and b['requestId']==state['requestId'];state['stage']=3;r={'confirmed':False,'stage':'audit','requestId':b['requestId']}
  elif a=='recover':
   assert b['requestId']==state['requestId']
   if state['stage']==1:r={'confirmed':True,'stage':'source','requestId':b['requestId'],'record':{}}
   elif state['stage']==2:r={'confirmed':True,'stage':'verify','requestId':b['requestId'],'record':{}}
   elif state['stage']==3:
    state['recoverAudit']+=1
    r={'confirmed':True,'stage':'verify','requestId':b['requestId'],'record':{}} if state['recoverAudit']==1 else {'confirmed':True,'causalIntegrity':True,'requestId':b['requestId'],'disposition':'UNSUPPORTED'}
   else:raise AssertionError('unexpected recovery')
  else:raise AssertionError(a)
 route.fulfill(status=200 if r.get('confirmed') or a=='inspect' else 202,content_type='application/json',body=json.dumps(r))
with sync_playwright() as p:
 browser=p.chromium.launch(headless=True);context=browser.new_context(viewport={'width':390,'height':844})
 page=context.new_page();page.route('**/api/workflow',respond)
 page.goto('http://127.0.0.1:8001/v2/#sandbox');page.get_by_text('Live native records loaded.',exact=False).wait_for()
 page.locator('#run').click();page.get_by_text('Request saved.',exact=False).wait_for();assert not page.locator('#run').is_enabled()
 request=state['requestId'];page.reload();page.get_by_text(request,exact=True).wait_for();page.get_by_text('Request saved.',exact=False).wait_for()
 page.locator('#recover').click();page.get_by_text('Previous stage confirmed.',exact=False).wait_for();page.locator('#advance').click();page.get_by_text('Request saved.',exact=False).wait_for()
 page.locator('#recover').click();page.get_by_role('button',name='Record separate audit').wait_for();page.locator('#advance').click();page.get_by_text('Request saved.',exact=False).wait_for()
 page.locator('#recover').click();page.get_by_text('Request saved.',exact=False).wait_for();assert not page.locator('#advance').is_enabled() and not page.locator('#run').is_enabled()
 page.locator('#recover').click();page.get_by_text('Audit confirmed.',exact=False).wait_for();assert page.locator('#run').is_enabled()
 assert calls.count('prepare')==calls.count('complete')==calls.count('audit')==1,calls
 print('PASS: simulated 202/late readback, reload, distinct stages, duplicate protection',calls)
 context.close();browser.close()
