from playwright.sync_api import sync_playwright
import json,os,time
from urllib.parse import urlsplit
url=os.environ.get("COTEXT_JUDGE_URL","http://127.0.0.1:8000/history/")
results=[]
os.makedirs("qa-results/screens",exist_ok=True)
with sync_playwright() as p:
 engine=os.environ.get('COTEXT_BROWSER','chromium')
 options={'headless':True}
 if os.environ.get('COTEXT_CHROMIUM_EXECUTABLE') and engine=='chromium':options.update(executable_path=os.environ['COTEXT_CHROMIUM_EXECUTABLE'],args=['--no-sandbox'])
 browser=getattr(p,engine).launch(**options)
 for width,height in [(360,800),(390,844),(768,1024),(1280,900)]:
  context=browser.new_context(viewport={"width":width,"height":height},accept_downloads=True)
  page=context.new_page();errors=[];failed=[];requests=[]
  page.on("pageerror",lambda e:errors.append(str(e)))
  page.on("requestfailed",lambda r:failed.append(r.url))
  page.on("request",lambda r:requests.append(r.url))
  response=page.goto(url,wait_until="networkidle",timeout=30000)
  assert response.status==200; assert page.get_by_role("heading",name="Correct once. Carry it forward.").is_visible()
  for nav,name in [("start","Start here"),("trace","Explain a decision"),("sandbox","Try policy changes"),("evidence","Evidence ledger")]:
   page.locator("nav [data-page='"+nav+"']").click()
   page.locator("#"+nav).wait_for(state="visible",timeout=5000)
   overflow=page.evaluate("document.documentElement.scrollWidth>innerWidth+1")
   assert not overflow,(width,nav,"horizontal overflow")
  page.locator("nav [data-page='trace']").click()
  page.locator("#trace").wait_for(state="visible")
  page.locator("#caseButtons button").first.wait_for()
  assert page.locator("#caseButtons button").count()==4
  decisions=[]
  for cid,want in [("I1","USE GUIDANCE"),("I2","USE GUIDANCE"),("I3","HOLD"),("I4","HOLD")]:
   page.locator(f"#caseButtons button[data-id='{cid}']").click()
   assert page.locator("#decisionBadge").inner_text()==want
   assert "Native context readback confirmed" in page.locator("#traceResult").inner_text()
   decisions.append(want)
   if width==1280: page.screenshot(path=f"qa-results/screens/trace-{cid}.png",full_page=True)
  with page.expect_download() as dl:
   page.locator("#downloadTrace").click()
  assert dl.value.suggested_filename=="cotext-audit-I4.json"
  page.locator("nav [data-page='sandbox']").click()
  page.locator("#sandbox").wait_for(state="visible")
  page.locator("#simApprove").click();page.locator("#simRun").click();assert "USE GUIDANCE" in page.locator("#simResult").inner_text()
  if width==1280: page.screenshot(path="qa-results/screens/sandbox-approved.png",full_page=True)
  page.locator("#simCaseProject").select_option("ARCHIVE");page.locator("#simRun").click();assert "Different project" in page.locator("#simResult").inner_text()
  page.locator("#simCaseProject").select_option("CIVIC");page.locator("#simCategory").select_option("pending-naturalization");page.locator("#simRun").click();assert "explicit exception" in page.locator("#simResult").inner_text()
  page.locator("#simCategory").select_option("explicit-current");page.locator("#simRevoke").click();page.locator("#simRun").click();assert "revoked" in page.locator("#simResult").inner_text()
  if width==1280: page.screenshot(path="qa-results/screens/sandbox-revoked.png",full_page=True)
  page.locator("#simApprove").click();page.locator("#simRun").click();assert "USE GUIDANCE" in page.locator("#simResult").inner_text()
  page.locator("#simReset").click();assert "Reset complete" in page.locator("#simResult").inner_text()
  assert not errors,errors
  assert not failed,failed
  assert all((urlsplit(r).scheme,urlsplit(r).netloc)==(urlsplit(url).scheme,urlsplit(url).netloc) for r in requests),requests
  page.locator("nav [data-page='start']").click();page.locator("#start").wait_for(state="visible");page.screenshot(path=f"qa-results/screens/judge-{width}.png",full_page=True)
  if width==1280:
   page.locator("nav [data-page='trace']").click();page.locator("#trace").wait_for(state="visible");page.screenshot(path="qa-results/screens/trace-desktop.png",full_page=True)
   page.locator("nav [data-page='evidence']").click();page.locator("#evidence").wait_for(state="visible");page.screenshot(path="qa-results/screens/evidence-desktop.png",full_page=True)
  page.locator("nav [data-page='trace']").focus();page.keyboard.press("Enter");page.locator("#trace").wait_for(state="visible")
  results.append({"viewport":width,"routes":4,"recorded_cases":4,"sandbox_paths":6,"download":"pass","keyboard":"pass","overflow":False,"errors":errors,"failed_requests":failed,"remote_calls":False})
  context.close()
 browser.close()
print(json.dumps(results,indent=2))
open("qa-results/judge-browser-results.json","w").write(json.dumps(results,indent=2))
