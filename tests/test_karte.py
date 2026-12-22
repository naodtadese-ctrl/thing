# Karte: OpenFreeMap ueber MapLibre, Ersatzkarte bei Ausfall, Funkloch, verlorener Grafik-Kontext, viele Karten nacheinander, Doppelklick-Start.
# Der Kartendienst ist nachgestellt (leere Kacheln), es braucht kein Netz. Start: python3 tests/test_karte.py
# Die Teile laufen gleichzeitig (rund 30 Sekunden). Nur einen Teil: python3 tests/test_karte.py 1   (1 bis 5)
import http.server, threading, functools, json, os, re, subprocess, sys
from playwright.sync_api import sync_playwright
root=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if len(sys.argv)<2:
    ps=[subprocess.Popen([sys.executable,os.path.abspath(__file__),str(i)],stdout=subprocess.PIPE,stderr=subprocess.STDOUT,text=True) for i in (1,2,3,4,5)]
    outs=[p.communicate()[0] for p in ps]; print("".join(outs)); bad=any(p.returncode for p in ps)
    print("GESAMT:","es gibt Fehler" if bad else "alles in Ordnung"); sys.exit(1 if bad else 0)
PART=int(sys.argv[1]); PORT=8773+PART
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a): pass
srv=http.server.ThreadingHTTPServer(("127.0.0.1",PORT),functools.partial(Q,directory=root)); threading.Thread(target=srv.serve_forever,daemon=True).start()
URL="http://127.0.0.1:%d/"%PORT; H={"Access-Control-Allow-Origin":"*"}
PNG=bytes.fromhex("89504e470d0a1a0a0000000d4948445200000001000000010806000000 1f15c4890000000d49444154789c6360606060000000050001a5f645400000000049454e44ae426082".replace(" ",""))
INIT="window.__gl=0; const gc=HTMLCanvasElement.prototype.getContext; navigator.geolocation.watchPosition=(ok)=>{window.__geo=ok;return 1}; navigator.geolocation.clearWatch=()=>{};"
GL="(()=>{let g=null; map.eachLayer(l=>{if(l.getMaplibreMap)g=l.getMaplibreMap()}); return g})()"
ok=True
def check(name,cond,info=""):
    global ok
    if not cond: ok=False
    print(("  ok   " if cond else "  FEHLER ")+name+(" | "+str(info) if info!="" else ""),flush=True)
with sync_playwright() as p:
    b=p.chromium.launch(); errs=[]; held=[]
    def page(state,url=URL,tag=""):
        c=b.new_context(viewport={"width":393,"height":852},service_workers="block"); pg=c.new_page(); hits=[]
        pg.on("pageerror",lambda e:errs.append(tag+": "+str(e))); pg.on("console",lambda m:errs.append(tag+" "+m.text[:200]) if "Too many active WebGL" in m.text or (m.type=="error" and "Failed to load" not in m.text and "net::" not in m.text and "AJAXError" not in m.text and "Failed to fetch" not in m.text) else None)
        def ofm(r):
            u=r.request.url; hits.append(u)
            if state.get("hang"): held.append(r); return
            if state.get("down") or (state.get("tiles_down") and u.endswith(".pbf") and "/fonts/" not in u): return r.abort()
            if u.endswith("/planet"): return r.fulfill(status=200,headers=H,content_type="application/json",body=json.dumps({"tilejson":"3.0.0","tiles":["https://tiles.openfreemap.org/planet/test/{z}/{x}/{y}.pbf"],"minzoom":0,"maxzoom":14}))
            if "/styles/" in u: return r.fulfill(status=200,headers=H,content_type="application/json",body=json.dumps({"version":8,"sources":{"openmaptiles":{"type":"vector","url":"https://tiles.openfreemap.org/planet"}},"layers":[{"id":"background","type":"background","paint":{"background-color":"#eeeeee"}},{"id":"x","type":"line","source":"openmaptiles","source-layer":"y"}]}))
            return r.fulfill(status=200,headers=H,content_type="application/x-protobuf",body=b"")
        pg.route("**/tiles.openfreemap.org/**",ofm)
        def topo(r): hits.append(r.request.url); first=state.pop("topo_eine_kaputt",False); r.abort() if state.get("topo_down") or first else r.fulfill(status=200,headers=H,content_type="image/png",body=PNG)
        pg.route("**/*.tile.opentopomap.org/**",topo)
        pg.route(re.compile(r"arcgisonline|cartocdn"),lambda r:(hits.append("ALT "+r.request.url),r.abort()))
        pg.add_init_script(INIT); pg.goto(url); pg.hits=hits; pg.ctx=c; return pg
    attr=lambda pg: pg.locator("#map .leaflet-control-attribution").inner_text()
    def until(pg,js,ms=12000):
        try: pg.wait_for_function(js,timeout=ms); return True
        except Exception: return False

    if PART==1:
        print("A) neue Karte")
        st={}; pg=page(st,tag="A")
        check("Karte kommt von OpenFreeMap",until(pg,GL+"?.loaded()") and "OpenFreeMap" in attr(pg) and "OpenStreetMap" in attr(pg),attr(pg))
        check("alte Anbieter werden nicht mehr gefragt",not any(h.startswith("ALT") for h in pg.hits))
        check("Bild deckt den ganzen Ausschnitt",pg.evaluate("(()=>{const c=document.querySelector('#map .maplibregl-canvas').getBoundingClientRect(),m=document.querySelector('#map').getBoundingClientRect();return c.left<=m.left&&c.top<=m.top&&c.right>=m.right&&c.bottom>=m.bottom})()"))
        # Karte waehrend des Flugs zum Standort anfassen
        pg.evaluate("map.setView([47.3,9.4],12,{animate:false}); map.flyTo([47.4,9.5],15,{duration:1.2})"); pg.wait_for_timeout(450)
        pg.evaluate("document.querySelector('#map').scrollIntoView({block:'center'})"); q=pg.locator("#map").bounding_box(); x,y=q["x"]+q["width"]/2,q["y"]+q["height"]/2
        for k in range(2): pg.mouse.move(x,y); pg.mouse.down(); pg.mouse.move(x-60,y-40,steps=5); pg.mouse.up(); pg.wait_for_timeout(150)
        pg.wait_for_timeout(500)
        check("Flug abgebrochen: Kartenbild folgt weiter",pg.evaluate("(()=>{const g="+GL+",c=g.getCenter(),m=map.getCenter();return map.distance([c.lat,c.lng],m)})()")<5)
        pg.evaluate("map.setView([47.3,9.4],15,{animate:false})"); pg.wait_for_timeout(300)
        check("Mitte und Zoom stimmen mit Leaflet ueberein",pg.evaluate("(()=>{const g="+GL+",c=g.getCenter(),m=map.getCenter();return Math.abs(c.lat-m.lat)<1e-6&&Math.abs(c.lng-m.lng)<1e-6&&Math.abs(g.getZoom()+1-map.getZoom())<1e-6})()"))
        pg.evaluate("map.setZoom(16)"); pg.wait_for_timeout(900)
        check("auch nach animiertem Zoom",pg.evaluate("(()=>{const g="+GL+",a=map.latLngToContainerPoint([47.301,9.402]),q=g.project([9.402,47.301]),r=g.getCanvas().getBoundingClientRect(),m=map.getContainer().getBoundingClientRect();return Math.hypot(r.left+q.x-m.left-a.x,r.top+q.y-m.top-a.y)})()")<3)
        pg.locator(".mapsw button",has_text="Strassen").click(); check("Strassen",until(pg,GL+"?.getStyle()?.layers.some(l=>l.id==='background')"))
        pg.locator(".mapsw button",has_text="Gelände").click(); check("Gelände mit Lizenzangabe",until(pg,"!"+GL) and "CC-BY-SA" in attr(pg) and "OpenFreeMap" not in attr(pg),attr(pg))
        for t in ("Strassen","Dunkel","Gelände","Strassen","Dunkel"): pg.locator(".mapsw button",has_text=t).click()       # schnell hintereinander
        pg.wait_for_timeout(900)
        check("schnelles Umschalten: am Schluss genau eine Ebene, die letzte",pg.evaluate("(()=>{let n=0;map.eachLayer(l=>{if(l.getMaplibreMap||l instanceof L.TileLayer)n++});return n})()")==1 and pg.evaluate(GL+".getStyle().layers[0].id")=="bg")
        print("B) Grafik-Kontext geht verloren (iPhone im Hintergrund)")
        pg.evaluate("(()=>{const g="+GL+",x=g.painter.context.gl.getExtension('WEBGL_lose_context');window.__r=0;g.on('webglcontextrestored',()=>window.__r=1);x.loseContext();setTimeout(()=>x.restoreContext(),300)})()")
        check("Karte zeichnet sich danach neu",until(pg,"window.__r===1&&"+GL+".loaded()&&"+GL+".getStyle().layers.length>20"))
        pg.evaluate("(()=>{const g="+GL+";window.__alt=g;g.painter.context.gl.getExtension('WEBGL_lose_context').loseContext()})()")
        check("kommt der Kontext nicht zurueck, wird die Karte neu aufgebaut",until(pg,"(()=>{const g="+GL+";return g&&g!==window.__alt&&g.loaded()})()",14000))
        check("sehr kurzer Lauf: Zoom bleibt endlich",pg.evaluate("(()=>{map.fitBounds([[47.4,9.37],[47.4,9.37]],{animate:false});return map.getZoom()})()")==19)
        st["down"]=True; pg.evaluate("(()=>{const g="+GL+",x=g.painter.context.gl.getExtension('WEBGL_lose_context');x.loseContext();setTimeout(()=>x.restoreContext(),300)})()"); pg.wait_for_timeout(1500); st["down"]=False
        check("Grafik kommt im Funkloch zurueck: Karte erholt sich",until(pg,GL+"?.loaded()&&"+GL+".style.tileManagers.openmaptiles._inViewTiles.getAllIds().length>0",25000))
        print("C) Funkloch: fehlende Kacheln werden nachgeholt")
        st["tiles_down"]=True; pg.evaluate("map.setView([46.9,7.4],14,{animate:false})"); pg.wait_for_timeout(1200)
        n0=len(pg.hits); st["tiles_down"]=False
        check("nach dem Funkloch von selbst nachgeladen",until(pg,"(()=>{const g="+GL+",t=g.style.tileManagers.openmaptiles._inViewTiles;const a=t.getAllIds().map(i=>t.getTileById(i).state);return a.length>0&&a.every(s=>s==='loaded')})()",14000) and any("/14/" in h or "/13/" in h for h in pg.hits[n0:]))
        check("Karte ist dabei geblieben","OpenFreeMap" in attr(pg)); pg.ctx.close()
    if PART==2:
        print("D) viele Karten nacheinander")
        pg=page({},tag="D"); until(pg,GL+"?.loaded()")
        for i in range(9):
            pg.evaluate("trackOpen(null)"); pg.wait_for_timeout(330)
            pg.evaluate("document.querySelector('.tk button[aria-label=\"Schliessen\"], .tk-x')?.click()"); pg.wait_for_timeout(120)
            if pg.evaluate("!!T"): pg.get_by_role("button",name="Schliessen").first.click(); pg.wait_for_timeout(150)
        pg.wait_for_timeout(700)
        check("Aufnahme neunmal auf und zu: keine Reste",pg.evaluate("document.querySelectorAll('.maplibregl-canvas').length")==1 and pg.evaluate(GL+".loaded()"))
        pg.locator("nav button").nth(1).click(); pg.wait_for_timeout(700); pg.locator("nav button").nth(0).click()
        check("zurueck auf Routen: Karte da",until(pg,GL+"?.loaded()")); pg.ctx.close()

    if PART==3:
        print("E) Dienst nicht erreichbar")
        st={"down":True}; pg=page(st,tag="E")
        check("Ersatzkarte OpenTopoMap",until(pg,"document.querySelector('#map .leaflet-control-attribution')?.innerText.includes('OpenTopoMap')") and until(pg,"document.querySelectorAll('#map .leaflet-tile-loaded').length>0")); pg.ctx.close()
        st={"down":True,"topo_down":True}; pg=page(st,tag="E2"); until(pg,"document.querySelector('#map .leaflet-control-attribution')?.innerText.includes('OpenTopoMap')"); pg.wait_for_timeout(500)
        st["down"]=False; st["topo_down"]=False
        pg.evaluate("map.panBy([260,0],{animate:false})")                                   # eine Ersatzkachel laedt, die alten bleiben leer
        check("ganz ohne Netz: nach dem Funkloch kommt die normale Karte",until(pg,GL+"?.loaded()",20000)); pg.ctx.close()
    if PART==4:
        # Grafik laesst sich mitten in der Nutzung nicht mehr starten: Die Aufzeichnung muss trotzdem zaehlen
        old=INIT; INIT=old+"HTMLCanvasElement.prototype.getContext=function(t,...a){return window.__nogl&&/webgl/.test(t)?null:gc.call(this,t,...a)};"
        pg=page({},tag="G"); INIT=old; until(pg,GL+"?.loaded()"); pg.evaluate("window.__nogl=true; window.__clock=Date.now(); window.__tnow=()=>window.__clock; trackOpen(null)"); pg.wait_for_timeout(700)
        pg.evaluate("window.__f=i=>{window.__clock+=3000;window.__geo({coords:{latitude:47.42+i*9/111195,longitude:9.37,accuracy:6,altitude:600,altitudeAccuracy:5,speed:null}})};__f(0)"); pg.wait_for_timeout(200)
        pg.locator(".tk").get_by_role("button",name="Start").click(); pg.wait_for_timeout(300); pg.evaluate("for(let i=1;i<=20;i++)__f(i)"); pg.wait_for_timeout(300)
        check("Karte startet nicht: Aufzeichnung zaehlt weiter",pg.evaluate("TR.dist")>120,pg.evaluate("TR.dist")); check("dort liegt nur die Ersatzkarte",pg.evaluate("(()=>{let n=[];T.map.eachLayer(l=>{if(l.getMaplibreMap)n.push('gl');else if(l instanceof L.TileLayer)n.push('topo')});return n.join()})()")=="topo"); pg.ctx.close()
        st={"hang":True}; pg=page(st,tag="E3"); check("Dienst haengt: nach kurzer Zeit Ersatzkarte",until(pg,"document.querySelectorAll('#map .leaflet-tile-loaded').length>0",25000)); [r.abort() for r in held]; pg.ctx.close()
        st={"tiles_down":True}; pg=page(st,tag="E4"); check("nur die Kacheln fehlen: Ersatzkarte",until(pg,"document.querySelectorAll('#map .leaflet-tile-loaded').length>0",25000)); pg.ctx.close()
    if PART==2:
        print("F) kein WebGL, Bibliothek fehlt, Doppelklick")
        old=INIT; INIT=old+"HTMLCanvasElement.prototype.getContext=function(t,...a){return /webgl/.test(t)?null:gc.call(this,t,...a)};"
        pg=page({},tag="F"); check("ohne WebGL: OpenTopoMap",until(pg,"document.querySelectorAll('#map .leaflet-tile-loaded').length>0") and "OpenTopoMap" in attr(pg)); pg.ctx.close(); INIT=old
        pg=page({},url="file://"+os.path.join(root,"index.html"),tag="file"); check("Start per Doppelklick: neue Karte da",until(pg,GL+"?.loaded()") and "OpenFreeMap" in attr(pg)); pg.ctx.close()
    if PART==5:
        print("H) halber Ausfall und geplante Route")
        # Die 15 Sekunden bis zur Nachfrage sind hier auf 2 verkuerzt
        old=INIT; INIT=old+"const si=window.setInterval;window.setInterval=(f,ms,...a)=>si(f,ms===15000?2000:ms,...a);"
        st={"tiles_down":True,"topo_eine_kaputt":True}; pg=page(st,tag="H"); INIT=old
        pg.evaluate("window.__w=[];map.on('layeradd',e=>{if(e.layer.getMaplibreMap)window.__w.push(Date.now())})")
        for k in range(30): pg.wait_for_timeout(500); st["topo_eine_kaputt"]=True                 # jede Runde scheitert genau eine Ersatzkachel
        n=pg.evaluate("window.__w.length"); pg.wait_for_timeout(6000)
        check("wechselt hoechstens zweimal, dann bleibt die Ersatzkarte",pg.evaluate("window.__w.length")==n and n<=3 and "OpenTopoMap" in attr(pg),n); pg.ctx.close()
        plan="trackOpen({name:'Runde',km:3,coords:[[47.4245,9.3767,600],[47.4275,9.3790,600],[47.4270,9.3850,600]]})"; col="getComputedStyle(document.querySelector('.tk-map .plan-line')).stroke"
        pg=page({"down":True,"topo_down":True},tag="H2"); pg.evaluate(plan); pg.wait_for_timeout(1500); check("ohne Netz: geplante Route hell auf leerer dunkler Karte",pg.evaluate(col)=="rgb(207, 224, 255)",pg.evaluate(col)); pg.ctx.close()
        pg=page({"down":True},tag="H3"); pg.evaluate(plan); check("auf heller Ersatzkarte: geplante Route dunkel",until(pg,col+"==='rgb(29, 47, 102)'")); pg.ctx.close()
    print("errors:",errs); check("keine Skriptfehler",not errs)
print("ERGEBNIS:","alles in Ordnung" if ok else "es gibt Fehler"); sys.exit(0 if ok else 1)
