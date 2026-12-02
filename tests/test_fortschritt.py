# Fortschritt: Punkte, Gipfel, Feier, Punktezuwachs. Start: python3 tests/test_fortschritt.py (braucht: pip install playwright && playwright install chromium)
import http.server, threading, functools, json, datetime, uuid
from playwright.sync_api import sync_playwright
import os
root=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT=os.path.join(root,"tests","out"); os.makedirs(OUT,exist_ok=True)
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a): pass
srv=http.server.ThreadingHTTPServer(("127.0.0.1",8769),functools.partial(Q,directory=root)); threading.Thread(target=srv.serve_forever,daemon=True).start()
T=datetime.date.today()
def d(n): return (T-datetime.timedelta(days=n)).isoformat()
rows=[]
def add(kind,data): rows.append({"id":str(uuid.uuid4()),"kind":kind,"data":data,"created_at":"2026-11-20T10:00:00Z"})
for n,km in [(0,6.2),(2,10.4),(5,5),(8,8.1),(12,7.5),(15,12)]: add("run",{"date":d(n),"type":"Joggen","km":km,"min":km*6,"feel":"4","note":""})
for n in [1,3,4,6,9,11]: add("gsess",{"date":d(n),"name":"Ganzkörper","mins":36,"mode":"kraft","n":15,"up":1 if n==4 else 0})
for n in [1,2,7]: add("gsess",{"date":d(n),"name":"Morgen-Flow","mins":7,"mode":"mob","n":6})
add("habit",{"name":"10 Minuten dehnen"}); hid=rows[-1]["id"]
for n in range(0,9): add("habitlog",{"habitId":hid,"date":d(n)})
for n in range(0,4): add("meal",{"date":d(n),"name":"Hafer","kind":"Frühstück","kcal":400,"p":20})
add("goal",{"weeklyKm":25,"dailyKcal":2400})
add("reward",{"peak":0,"text":"Neue Laufsocken","claimed":False})
add("reward",{"peak":1,"text":"Kinoabend","claimed":False})
seed_new=json.dumps(rows)
rows2=list(rows); 
SA=":root{--sat:59px!important;--sab:34px!important}"
with sync_playwright() as p:
    b=p.chromium.launch(); errs=[]
    def run(seed,tag,pstate=None):
        c=b.new_context(viewport={"width":393,"height":852},device_scale_factor=2)
        pg=c.new_page(); pg.on("pageerror",lambda e:errs.append(tag+": "+str(e)))
        data=json.loads(seed)
        if pstate is not None: data.append({"id":"ps","kind":"pstate","data":pstate,"created_at":"x"})
        pg.add_init_script("localStorage.setItem('thing-data',%s)"%json.dumps(json.dumps(data)))
        pg.goto("http://127.0.0.1:8769/"); pg.add_style_tag(content=SA); pg.wait_for_timeout(1800)
        return pg
    pg=run(seed_new,"a")   # kein pstate: stille Initialisierung
    pg.locator("nav button").nth(1).click(); pg.wait_for_timeout(1800)
    pg.screenshot(path=os.path.join(OUT,"p1.png"))
    print("chip:",pg.locator(".pchip").inner_text().replace("\n"," "), "| cel:",pg.locator(".pcel").count())
    pg.locator(".pchip").click(); pg.wait_for_timeout(2600)
    pg.screenshot(path=os.path.join(OUT,"p2.png"))
    for i,y in enumerate([700,1500,2300,3100]):
        pg.evaluate("y=>document.querySelector('.gp').scrollTo(0,y)",y); pg.wait_for_timeout(500); pg.screenshot(path=os.path.join(OUT,f"p{3+i}.png"))
    print("stats:",pg.evaluate("JSON.stringify((s=>({xp:s.xp,wxp:s.wxp,streak:s.streak,best:s.best,cur:s.cur,into:s.into,need:s.need}))(pcalc()))"))
    # Feier: pstate ohne Abzeichen und Gipfel
    pg=run(seed_new,"b",{"badges":[],"peaks":0})
    pg.wait_for_timeout(700); pg.screenshot(path=os.path.join(OUT,"p7.png"))
    n=0
    while pg.locator(".pcel .btn").count() and n<30:
        pg.locator(".pcel .btn").click(); pg.wait_for_timeout(600); n+=1
    print("feiern:",n)
    # neuer Eintrag -> Punktezuwachs
    pg.locator("nav button").nth(1).click(); pg.wait_for_timeout(900)
    pg.locator("input[inputmode=decimal]").fill("5"); pg.get_by_text("Eintrag speichern").click(); pg.wait_for_timeout(700)
    pg.screenshot(path=os.path.join(OUT,"p8.png")); print("plus:",pg.locator(".pplus").count())
    # leer
    pg=run("[]","c"); pg.locator(".pchip").click(); pg.wait_for_timeout(2000); pg.screenshot(path=os.path.join(OUT,"p9.png"))
    print("errors:",errs)
