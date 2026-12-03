# Aktualisierung: Eine neue Version kommt trotz HTTP-Cache an (GitHub Pages sendet max-age=600), die App laedt sich selbst neu,
# aber nie waehrend einer Aufnahme oder Eingabe. Dazu: offline startet die App aus dem Cache. Start: python3 tests/test_update.py
import http.server, threading, functools, os, shutil, tempfile, re
from playwright.sync_api import sync_playwright
root=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT=os.path.join(root,"tests","out"); os.makedirs(OUT,exist_ok=True)
tmp=tempfile.mkdtemp(); site=os.path.join(tmp,"thing")
shutil.copytree(root,site,ignore=shutil.ignore_patterns(".git","out","__pycache__"))
class Q(http.server.SimpleHTTPRequestHandler):
    def end_headers(self): self.send_header("Cache-Control","max-age=600"); super().end_headers()   # wie GitHub Pages
    def log_message(self,*a): pass
srv=http.server.ThreadingHTTPServer(("127.0.0.1",8772),functools.partial(Q,directory=site)); threading.Thread(target=srv.serve_forever,daemon=True).start()
URL="http://127.0.0.1:8772/"
def bump(n):
    # neue Version "veroeffentlichen": Service Worker und app.js aendern, Aenderungszeit sichtbar vorstellen
    for f,pat,rep in [("sw.js",r'const CACHE = "[^"]+"','const CACHE = "thing-test%d"'%n),("app.js",r'"Frei loslaufen[^"]*"','"Frei loslaufen %d"'%n)]:
        p=os.path.join(site,f); s=open(p,encoding="utf-8").read(); s2=re.sub(pat,rep,s,count=1); assert s2!=s,f
        open(p,"w",encoding="utf-8").write(s2); t=os.path.getmtime(p)+60*n; os.utime(p,(t,t))
INIT="navigator.geolocation.watchPosition=()=>1; navigator.geolocation.clearWatch=()=>{};"
ok=True
def check(name,cond,info=""):
    global ok
    if not cond: ok=False
    print(("  ok   " if cond else "  FEHLER ")+name+(" | "+str(info) if info!="" else ""))
with sync_playwright() as p:
    b=p.chromium.launch(); errs=[]
    c=b.new_context(viewport={"width":393,"height":852}); pg=c.new_page(); pg.add_init_script(INIT)
    pg.on("pageerror",lambda e:errs.append(str(e)))
    front=lambda: pg.evaluate("document.dispatchEvent(new Event('visibilitychange'))")   # App kommt wieder in den Vordergrund
    has=lambda t: pg.evaluate("t=>document.querySelector('main').innerText.includes(t)",t)
    pg.goto(URL); pg.wait_for_function("navigator.serviceWorker.controller!==null",timeout=15000)
    pg.reload(); pg.wait_for_timeout(1500)
    check("Start: Service Worker steuert die Seite",pg.evaluate("!!navigator.serviceWorker.controller") and has("Frei loslaufen") and not has("Frei loslaufen 1"))

    print("1) neue Version, App wird nach vorn geholt")
    bump(1); pg.evaluate("window.__alt=1"); front()
    pg.wait_for_function("window.__alt===undefined && !!document.querySelector('main') && document.querySelector('main').innerText.includes('Frei loslaufen 1')",timeout=15000)
    pg.wait_for_timeout(400)
    check("von selbst neu geladen, neue app.js trotz max-age=600",has("Frei loslaufen 1"))
    check("Hinweis 'Neue Version geladen'",pg.locator(".toast.on").count()==1 and "Neue Version" in pg.locator(".toast").inner_text())
    pg.screenshot(path=os.path.join(OUT,"u1_neue_version.png"))

    print("2) Tab bleibt beim Neuladen erhalten")
    pg.locator("nav button").nth(1).click(); pg.wait_for_timeout(900)
    bump(2); pg.evaluate("window.__alt=1"); front()
    pg.wait_for_function("window.__alt===undefined && !!document.querySelector('nav button.on')",timeout=15000); pg.wait_for_timeout(900)
    check("nach dem Neuladen wieder im Journal",pg.locator("nav button.on").inner_text().strip()=="Journal" and has("Lauf aufzeichnen"))
    pg.locator("nav button").nth(0).click(); pg.wait_for_timeout(900)
    check("Version 2 ist da",has("Frei loslaufen 2"))

    print("3) waehrend einer Aufnahme wird nicht neu geladen")
    pg.get_by_role("button",name="Start").click(); pg.wait_for_timeout(900)
    bump(3); pg.evaluate("window.__alt=1"); front(); pg.wait_for_timeout(5000)
    check("Aufnahme offen: kein Neuladen",pg.evaluate("window.__alt")==1 and pg.locator(".tk.in").count()==1 and pg.evaluate("updWaiting")==True)
    pg.get_by_role("button",name="Schliessen").click(); pg.wait_for_timeout(800)
    check("nach dem Schliessen noch nicht (erst beim Tab-Wechsel)",pg.evaluate("window.__alt")==1)
    pg.locator("nav button").nth(3).click()
    pg.wait_for_function("window.__alt===undefined && !!document.querySelector('nav button.on')",timeout=15000); pg.wait_for_timeout(900)
    check("Tab-Wechsel laedt neu und landet im gewaehlten Tab",pg.locator("nav button.on").inner_text().strip()=="Ziele")
    pg.locator("nav button").nth(0).click(); pg.wait_for_timeout(900)
    check("Version 3 ist da",has("Frei loslaufen 3"))

    print("4) waehrend einer Eingabe wird nicht neu geladen")
    pg.locator("#km").click(); pg.locator("#km").fill("12")
    bump(4); pg.evaluate("window.__alt=1"); front(); pg.wait_for_timeout(5000)
    check("Feld hat den Fokus: kein Neuladen, Eingabe bleibt",pg.evaluate("window.__alt")==1 and pg.locator("#km").input_value()=="12")
    pg.evaluate("document.activeElement.blur()"); front(); pg.wait_for_timeout(3000)
    check("Fokus weg, aber Eingabe angefangen: weiter kein Neuladen",pg.evaluate("window.__alt")==1 and pg.locator("#km").input_value()=="12")
    pg.locator("nav button").nth(2).click()
    pg.wait_for_function("window.__alt===undefined && !!document.querySelector('nav button.on')",timeout=15000); pg.wait_for_timeout(900)
    pg.locator("nav button").nth(0).click(); pg.wait_for_timeout(900)
    check("nach dem Tab-Wechsel neu geladen, Version 4 ist da",has("Frei loslaufen 4"))

    print("5) offline")
    pg.wait_for_timeout(1500); c.set_offline(True); pg.reload(); pg.wait_for_timeout(2000)
    check("ohne Netz startet die App aus dem Cache",pg.locator("nav button").count()==5 and has("Frei loslaufen 4"))
    pg.locator("nav button").nth(4).click(); pg.wait_for_timeout(1200)
    check("ohne Netz: Growth laedt",pg.locator("main h1").inner_text().strip()!="" and not errs,pg.locator("main h1").inner_text())
    c.set_offline(False)
    print("errors:",errs); check("keine Skriptfehler",not errs)
srv.shutdown(); shutil.rmtree(tmp,ignore_errors=True)
print("ERGEBNIS:","alles in Ordnung" if ok else "es gibt Fehler")
