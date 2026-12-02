# Stellt die iPhone-Geometrie nach (Layout-Viewport kuerzer als Bildschirm, navigator.standalone) und prueft Navigation und Datumsfelder. Start: python3 tests/test_iphone_layout.py
import http.server, threading, functools
from playwright.sync_api import sync_playwright
import os
root=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT=os.path.join(root,"tests","out"); os.makedirs(OUT,exist_ok=True)
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a): pass
srv=http.server.ThreadingHTTPServer(("127.0.0.1",8770),functools.partial(Q,directory=root)); threading.Thread(target=srv.serve_forever,daemon=True).start()
SA=":root{--sat:59px!important;--sab:34px!important}"
with sync_playwright() as p:
    b=p.chromium.launch(); errs=[]
    # 1) wie iPhone-App mit dem iOS-Fehler: sichtbarer Bereich 852 hoch, Layout-Viewport nur 798
    c=b.new_context(viewport={"width":393,"height":798},screen={"width":393,"height":852},device_scale_factor=2)
    pg=c.new_page(); pg.on("pageerror",lambda e:errs.append(str(e)))
    pg.add_init_script("Object.defineProperty(navigator,'standalone',{get:()=>true})")
    pg.goto("http://127.0.0.1:8770/"); pg.add_style_tag(content=SA); pg.wait_for_timeout(1500)
    pg.locator("nav button").nth(1).click(); pg.wait_for_timeout(1600)
    print("iphone-app:",pg.evaluate("""()=>{const r=e=>{const x=document.querySelector(e).getBoundingClientRect();return [Math.round(x.top),Math.round(x.bottom),Math.round(x.left),Math.round(x.right)]};
      const d=document.querySelector('input[type=date]').getBoundingClientRect(), s=document.querySelector('select').getBoundingClientRect();
      return {H:getComputedStyle(document.documentElement).getPropertyValue('--H'),body:document.body.offsetHeight,app:r('#app'),nav:r('nav'),date:[Math.round(d.left),Math.round(d.right),Math.round(d.height)],select:[Math.round(s.left),Math.round(s.right),Math.round(s.height)],docW:document.documentElement.scrollWidth}}"""))
    pg.screenshot(path=os.path.join(OUT,"s1.png"),full_page=True)
    pg.locator(".pchip").click(); pg.wait_for_timeout(2200)
    print("overlay:",pg.evaluate("(()=>{const x=document.querySelector('.gp').getBoundingClientRect();return [x.top,x.bottom]})()"))
    pg.locator(".gp-x").click(); pg.wait_for_timeout(600)
    pg.locator("nav button").nth(2).click(); pg.wait_for_timeout(1500); pg.screenshot(path=os.path.join(OUT,"s2.png"),full_page=True)
    pg.locator("nav button").nth(3).click(); pg.wait_for_timeout(1500); pg.screenshot(path=os.path.join(OUT,"s3.png"),full_page=True)
    # 2) normaler Browser am Handy und am PC
    for tag,vp in [("safari",{"width":393,"height":740}),("pc",{"width":1400,"height":850})]:
        c=b.new_context(viewport=vp,device_scale_factor=1); pg=c.new_page(); pg.on("pageerror",lambda e:errs.append(str(e)))
        pg.goto("http://127.0.0.1:8770/"); pg.wait_for_timeout(1500); pg.locator("nav button").nth(1).click(); pg.wait_for_timeout(1500)
        print(tag,pg.evaluate("(()=>{const n=document.querySelector('nav').getBoundingClientRect();return {body:document.body.offsetHeight,inner:innerHeight,navBottom:Math.round(n.bottom),scrollH:document.documentElement.scrollHeight}})()"))
        pg.screenshot(path=os.path.join(OUT,f"s_{tag}.png"))
    print("errors:",errs)
