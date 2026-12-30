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
 s.goto("http://127.0.0.1:3000/")
 try:
  s.wait_for_selector("text=Database overview")
  s.wait_for_selector(".metric-card")
  s.screenshot(path='/tmp/overview.png')
  for app in ['Train reservations','Exam recovery']:
   nav(app)
   nav('Create sample & run')
   s.wait_for_selector('text=Save result table')
   s.screenshot(path='/tmp/'+app.split()[0]+'.png',full_page=True)
   nav('Save result table')
   s.wait_for_selector('text=View saved table')
   nav('Open SQL')
   s.wait_for_selector('.cm-editor')
   s.click("text=Run query")
   s.wait_for_selector(".editor-workspace table tbody tr")
   s.reload()
   s.wait_for_selector('.cm-editor')
   nav(app)
   nav('Run from table')
   s.wait_for_selector('text=Save result table')
  nav('Compare & replay')
  s.wait_for_selector('.room')
  assert '480' in s.locator('.metrics').inner_text()
  assert not errors,errors
  print('SQL, persistence, both applications and replay passed')
 except:
  print(errors,s.locator('body').inner_text()[-1000:]);raise
