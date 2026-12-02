# Growth: Detailansicht, komplette Einheit im Timer durchklicken, Mobilitaets-Flow. Start: python3 tests/test_growth.py
import http.server, threading, functools
from playwright.sync_api import sync_playwright
import os
root=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT=os.path.join(root,"tests","out"); os.makedirs(OUT,exist_ok=True)
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a): pass
srv=http.server.ThreadingHTTPServer(("127.0.0.1",8767),functools.partial(Q,directory=root)); threading.Thread(target=srv.serve_forever,daemon=True).start()
with sync_playwright() as p:
    b=p.chromium.launch(); c=b.new_context(viewport={"width":390,"height":844},device_scale_factor=2)
    pg=c.new_page(); errs=[]
    pg.on("pageerror",lambda e:errs.append(str(e))); pg.on("console",lambda m: errs.append(m.text) if m.type=="error" else None)
    pg.goto("http://127.0.0.1:8767/"); pg.wait_for_timeout(1500)
    pg.locator("nav button").nth(4).click(); pg.wait_for_timeout(2200)
    pg.screenshot(path=os.path.join(OUT,"g1.png"))
    pg.evaluate("document.querySelector('main').scrollTo(0,600)"); pg.wait_for_timeout(1500)
    pg.screenshot(path=os.path.join(OUT,"g2.png"))
    pg.evaluate("document.querySelector('main').scrollTo(0,0)")
    pg.locator(".gl").first.click(); pg.wait_for_timeout(1200)
    pg.screenshot(path=os.path.join(OUT,"g3.png"))
    pg.locator(".gp-x").click(); pg.wait_for_timeout(700)
    pg.locator(".btn:has-text(\"Start\")").first.click(); pg.wait_for_timeout(1000)
    pg.screenshot(path=os.path.join(OUT,"g4.png"))
    pg.get_by_text("Los geht").click(); pg.wait_for_timeout(2500)
    pg.screenshot(path=os.path.join(OUT,"g5.png"))
    # alle Schritte schnell durchspielen: Zeit vorspulen durch Fertig-Klicks
    n=0
    while pg.locator(".gp-in.play").count() and n<200:
        n+=1
        btn=pg.locator(".pbtn button").last
        btn.click(); pg.wait_for_timeout(60)
    pg.wait_for_timeout(800)
    pg.screenshot(path=os.path.join(OUT,"g6.png"))
    print("steps",n,"errors",errs)
    pg.get_by_text("Fertig").first.click(); pg.wait_for_timeout(900)
    while pg.locator(".pcel .btn").count():
        pg.locator(".pcel .btn").click(); pg.wait_for_timeout(700)
    pg.locator("nav button").nth(4).click(); pg.get_by_text("Mobilität").click(); pg.wait_for_timeout(1500)
    pg.screenshot(path=os.path.join(OUT,"g7.png"))
    pg.locator(".btn:has-text(\"Start\")").first.click(); pg.wait_for_timeout(600); pg.get_by_text("Los geht").click(); pg.wait_for_timeout(5600)
    pg.screenshot(path=os.path.join(OUT,"g8.png"))
    print(errs)
