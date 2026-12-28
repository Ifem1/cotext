"""Browser fault-injection test; simulated backend, no Meko traffic."""
from playwright.sync_api import sync_playwright,expect
import json,os
url=os.environ.get("COTEXT_PRIVATE_FIXTURE","http://127.0.0.1:8001/")
calls=[]; run_mode="abort"; recovery_mode="confirmed"
def fake_api(route):
 body=route.request.post_data_json; action=body["action"];calls.append(body)
 if action=="run" and run_mode=="abort":route.abort("failed");return
 if action=="recover" and recovery_mode=="unknown":route.fulfill(status=202,json={"confirmed":False,"decision":"UNRESOLVED","trace":"f"*32,"agent":body["agent"],"reason":"Simulated lost receipt"});return
 route.fulfill(status=200,json={"confirmed":True,"decision":"USE_GUIDANCE","applied":True,"trace":"f"*32,"agent":body.get("agent") or body["case"]["agent"],"reason":"Simulated source readback","rule":"Require explicit citizenship.","artifact":"a"*64,"currentStatus":"approved","version":1,"currentVersion":1,"historical":action=="recover","superseded":False})
def consent(page):page.locator("#runConsent").check()
with sync_playwright() as p:
 browser=p.chromium.launch(headless=True);context=browser.new_context(viewport={"width":390,"height":844})
 page=context.new_page();page.route("**/api/lab",fake_api);page.on("dialog",lambda dialog:dialog.accept())
 page.goto(url+"#run");consent(page);page.locator("#runCheck").click()
 page.locator("#resultBody").get_by_text("Decision not confirmed").wait_for()
 request=calls[-1]["requestId"];assert page.evaluate("JSON.parse(localStorage.getItem('cotext-pending-request')).requestId")==request
 assert page.locator("#runCheck").is_disabled()
 page.reload();assert page.locator("#runCheck").is_disabled();assert len(calls)==1
 assert page.locator("#recoverPending").is_enabled()
 consent(page);page.locator("#recoverPending").click()
 expect(page.locator("#resultBadge")).to_have_text("HISTORICAL · USE")
 assert calls[-1]["action"]=="recover" and calls[-1]["requestId"]==request
 assert len([c for c in calls if c["action"]=="run"])==1
 assert page.evaluate("localStorage.getItem('cotext-pending-request')") is None
 assert page.locator("#runCheck").is_enabled()
 # A genuinely unknown receipt must not be represented as success or silently retried.
 page.locator("#runCheck").click();page.locator("#resultBody").get_by_text("Decision not confirmed").wait_for()
 second=calls[-1]["requestId"];recovery_mode="unknown"
 page.locator("#recoverPending").click();expect(page.locator("#resultBadge")).to_have_text("UNRESOLVED")
 assert page.locator("#runCheck").is_disabled()
 page.locator("#setAsidePending").click()
 assert page.locator("#runCheck").is_enabled()
 page.locator("#parkedRequests").select_option(second);page.locator("#restoreParked").click()
 assert page.locator("#runCheck").is_disabled()
 assert page.evaluate("JSON.parse(localStorage.getItem('cotext-pending-request')).requestId")==second
 recovery_mode="confirmed";page.locator("#recoverPending").click();expect(page.locator("#resultBadge")).to_have_text("HISTORICAL · USE")
 assert len([c for c in calls if c["action"]=="run"])==2
 assert page.evaluate("localStorage.getItem('cotext-pending-request')") is None
 # If durable storage is unavailable, no outbound decision is sent.
 page.evaluate("() => { Storage.prototype.setItem=()=>{throw new Error('storage denied')}; }")
 before=len(calls);page.locator("#runCheck").click();page.locator("#resultBody").get_by_text("Decision not confirmed").wait_for()
 assert len(calls)==before
 print(json.dumps({"fixture":"simulated network outage; no Meko calls","reload_recovery":True,"same_id":True,"duplicate_run":False,"unknown_retained":True,"set_aside_resume":True,"storage_failure_no_write":True,"requests":[c["action"] for c in calls]},indent=2))
 browser.close()
