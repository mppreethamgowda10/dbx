import os
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv("CHROME"),args=['--no-sandbox'])
 s=b.new_page(viewport={'width':1420,'height':1020})
 s.set_default_timeout(5000)
 errors=[]
 s.on('pageerror',lambda e:errors.append(str(e)))
 s.on('response',lambda r:print(r.status,r.url) if r.status>=400 else None)
 def nav(name):s.get_by_role("button",name=name,exact=True).first.click()
 s.add_init_script("""
 const send = Worker.prototype.postMessage;
 Worker.prototype.postMessage = function(message, ...args) {
   if(window.failPlan && message.path === 'plan/create') {
     window.failPlan=false;
     message.input.insert = 'INSERT INTO TrainRequests VALUES (1,1,4,3),(1,2,6,2);';
   }
   return send.call(this, message,...args);
 };
 """)
 s.goto("http://127.0.0.1:3000/")
 try:
  s.wait_for_selector("text=Database overview")
  s.wait_for_selector(".metric-card")
  s.screenshot(path='/tmp/overview.png')
  nav("Start demonstration")
  s.locator(".guided").wait_for()
  for section in ["Data Structures","Train reservations","Exam recovery"]:
   s.locator(".guided").get_by_text("Next →").click()
   s.get_by_role("button",name=section,exact=True).first.wait_for()
  nav("Finish")
  nav("Index lab")
  for label,winner in [("Mixed","Segment tree"),("Read only","Prefix sums"),("Write heavy","Linear scan")]:
   nav(label)
   s.get_by_text("Lowest cost · "+winner,exact=True).wait_for()
  nav("Mixed")
  s.get_by_text("Lowest cost · Segment tree",exact=True).wait_for()
  nav("Replay")
  s.get_by_text("0 / 3 nodes",exact=True).wait_for()
  nav("Next node")
  s.get_by_text("1 / 3 nodes",exact=True).wait_for()
  nav("Reset")
  s.screenshot(path="/tmp/indexlab.png")
  nav("Applications")
  for app in ['Train reservations','Exam recovery']:
   if not s.get_by_role("button", name=app, exact=True).count():nav("Applications")
   nav(app)
   if app=="Train reservations":
    s.evaluate("window.failPlan=true")
    nav("Create sample & run")
    s.get_by_text("Duplicate primary key",exact=False).first.wait_for()
    s.get_by_role("button", name="Create sample & run",exact=True).wait_for()
    s.reload()
    s.locator(".local-card").get_by_text("Engine connected").wait_for()
   nav('Create sample & run')
   s.wait_for_selector('text=Save result table')
   if app=="Train reservations":
    s.locator(".journey-detail select").select_option("6")
    assert s.locator("th.segment-focus").inner_text()=="7 → 8"
    s.get_by_label("Coaches",exact=True).select_option("2")
    s.get_by_text("B-8",exact=True).first.wait_for()
    s.get_by_label("Coaches",exact=True).select_option("1")
    s.get_by_text("B-8",exact=True).first.wait_for(state="detached")
    nav("New request")
    nav("Apply changes")
    s.get_by_text("Edit #7", exact=True).wait_for()
    s.once("dialog",lambda d:d.accept())
    nav("Cancel #7")
    s.get_by_text("Edit #7",exact=True).wait_for(state="detached")
    nav("Undo change")
    s.get_by_text("Edit #7",exact=True).wait_for()
    nav("Undo change")
    s.get_by_text("Edit #7",exact=True).wait_for(state="detached")
   else:
    nav("Reopen Banyan")
    s.get_by_text("Close Banyan",exact=True).wait_for()
    nav("Edit Ashoka")
    s.get_by_label("Capacity",exact=True).fill("40")
    nav("Apply changes")
    s.locator("dialog").wait_for(state="detached")
    nav("Undo change")
    nav("Undo change")
    s.get_by_text("Reopen Banyan",exact=True).wait_for()
   nav("Save plan")
   s.get_by_text("Plan saved in this browser.",exact=True).wait_for()
   with s.expect_download() as item:nav("Export CSV")
   assert item.value.suggested_filename.endswith(".csv")
   s.set_viewport_size({"width":390,"height":844})
   s.wait_for_timeout(350)
   assert s.evaluate("document.documentElement.scrollWidth") <= 390
   s.screenshot(path="/tmp/m"+app.split()[0]+".png")
   s.set_viewport_size({"width":1420,"height":1020})
   s.screenshot(path='/tmp/'+app.split()[0]+'.png',full_page=True)
   nav('Save result table')
   s.wait_for_selector('text=View saved table')
   nav('Open SQL')
   s.wait_for_selector('.cm-editor')
   s.click("text=Run query")
   s.wait_for_selector(".editor-workspace table tbody tr")
   s.reload()
   s.wait_for_selector('.cm-editor')
   if not s.get_by_role("button", name=app, exact=True).count():nav("Applications")
   nav(app)
   s.get_by_text("Saved plans (1)",exact=True).click()
   s.locator(".plan-strip details button").first.click()
   s.wait_for_selector("text=Save result table")
   if app=="Train reservations":
    s.once("dialog",lambda d:d.accept())
    nav("Start empty coach")
    s.get_by_text("0 of 32 requests",exact=False).wait_for()
   nav('Run from table')
   s.wait_for_selector('text=Save result table')
  nav('Compare & replay')
  s.wait_for_selector('.room')
  assert '480' in s.locator('.metrics').inner_text()
  assert not errors,errors
  print('SQL, persistence, both applications and replay passed')
 except:
  print(errors,s.locator('body').inner_text()[-1000:]);raise
