# Live-Aufzeichnung mit nachgestelltem GPS: freie Tour, geplante Route, Wiederherstellen, Sperre, iPhone-Geometrie.
# Die Uhr von track.js laeuft ueber window.__tnow, die Punkte werden direkt eingespeist. Start: python3 tests/test_aufzeichnung.py
import http.server, threading, functools, json, math, os, uuid, datetime
from playwright.sync_api import sync_playwright
root=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT=os.path.join(root,"tests","out"); os.makedirs(OUT,exist_ok=True)
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a): pass
srv=http.server.ThreadingHTTPServer(("127.0.0.1",8771),functools.partial(Q,directory=root)); threading.Thread(target=srv.serve_forever,daemon=True).start()
URL="http://127.0.0.1:8771/"
SA=":root{--sat:59px!important;--sab:34px!important}"
INIT="""
window.__clock=+sessionStorage.getItem('clk')||Date.now(); window.__tnow=()=>window.__clock;
window.__said=[]; if(window.speechSynthesis){ speechSynthesis.speak=u=>window.__said.push(u.text); }
navigator.geolocation.watchPosition=(ok,err)=>{window.__geo=ok;window.__geoErr=err;return 1}; navigator.geolocation.clearWatch=()=>{};
window.__pos=null;
window.__feed=(lat,lng,dt,alt,acc)=>{window.__clock+=(dt||0)*1000; sessionStorage.setItem('clk',window.__clock); window.__pos=[lat,lng]; window.__geo({coords:{latitude:lat,longitude:lng,accuracy:acc||6,altitude:alt==null?null:alt,altitudeAccuracy:5,speed:null}});};
// geht von der letzten Position 'meters' in Richtung 'brg', alle 3 Sekunden ein Punkt
window.__walk=(brg,meters,speed,alt0,alt1)=>{const step=speed*3,n=Math.round(meters/step),b=brg*Math.PI/180;
  for(let i=1;i<=n;i++){const p=window.__pos,la=p[0]+step*Math.cos(b)/111195,lg=p[1]+step*Math.sin(b)/(111195*Math.cos(p[0]*Math.PI/180));
    window.__feed(la,lg,3,alt0==null?null:alt0+(alt1-alt0)*i/n);}};
"""
ok=True
def check(name,cond,info=""):
    global ok
    if not cond: ok=False
    print(("  ok   " if cond else "  FEHLER ")+name+(" | "+str(info) if info!="" else ""))

def seed_route():
    # Quadrat mit 300 m Kantenlaenge ab Start, 1,2 km
    la,lg=47.4245,9.3767; c=[]; pos=[la,lg]
    for brg in (0,90,180,270):
        for i in range(15):
            b=math.radians(brg); pos=[pos[0]+20*math.cos(b)/111195, pos[1]+20*math.sin(b)/(111195*math.cos(math.radians(pos[0])))]
            c.append([round(pos[0],6),round(pos[1],6),670])
    c.insert(0,[la,lg,670])
    return {"id":str(uuid.uuid4()),"kind":"route","created_at":"2026-11-20T10:00:00Z","data":{"name":"Testrunde 1,2 km","km":1.2,"ascent":0,"descent":0,"profile":"joggen","coords":c,"start":{"lat":la,"lng":lg}}}

with sync_playwright() as p:
    b=p.chromium.launch(); errs=[]
    def page(seed,vp=None,screen=None,standalone=False,tag=""):
        kw={"viewport":vp or {"width":393,"height":852},"device_scale_factor":2}
        if screen: kw["screen"]=screen
        c=b.new_context(**kw); pg=c.new_page()
        pg.on("pageerror",lambda e:errs.append(tag+": "+str(e))); pg.on("console",lambda m:errs.append(tag+" console: "+m.text) if m.type=="error" and "Failed to load resource" not in m.text and "net::" not in m.text else None)
        pg.add_init_script(INIT)
        if standalone: pg.add_init_script("Object.defineProperty(navigator,'standalone',{get:()=>true})")
        pg.add_init_script("if(!sessionStorage.getItem('seeded')){localStorage.setItem('thing-data',%s);sessionStorage.setItem('seeded','1')}"%json.dumps(json.dumps(seed)))
        pg.goto(URL); pg.add_style_tag(content=SA); pg.wait_for_timeout(1500)
        return pg
    J=lambda pg,e: pg.evaluate(e)

    # ---------- A) freie Tour ----------
    print("A) freie Tour")
    pg=page([],tag="A")
    pg.locator("nav button").nth(1).click(); pg.wait_for_timeout(1200)
    pg.screenshot(path=os.path.join(OUT,"t0_journal_leer.png"))
    pg.get_by_role("button",name="Start").last.click(); pg.wait_for_timeout(900)
    check("Ebene offen, Status bereit",J(pg,"TR.status")=="ready" and pg.locator(".tk.in").count()==1)
    check("Hinweis: wartet auf GPS","Warte auf das GPS" in pg.locator(".tk-hint").inner_text())
    J(pg,"__feed(47.4245,9.3767,0,400,55)"); pg.wait_for_timeout(200)
    check("ungenaues Signal wird angezeigt","schwach" in pg.locator(".tk-gps").inner_text(),pg.locator(".tk-gps").inner_text())
    J(pg,"__feed(47.4245,9.3767,2,400,6)"); pg.wait_for_timeout(700)
    check("gutes Signal","GPS gut" in pg.locator(".tk-gps").inner_text(),pg.locator(".tk-gps").inner_text())
    pg.screenshot(path=os.path.join(OUT,"t1_bereit.png"))
    pg.get_by_role("button",name="Start").last.click(); pg.wait_for_timeout(300)
    check("laeuft, erster Punkt gesetzt",J(pg,"TR.status==='rec'&&TR.pts.length===1"))
    J(pg,"__walk(40,1600,3,400,470)")
    d1=J(pg,"TR.dist")
    # Zittern (2 m) und unmoeglicher Sprung (600 m in 3 s) duerfen nichts zaehlen
    J(pg,"(()=>{const p=__pos.slice(); __feed(p[0]+2/111195,p[1],3,470); __feed(p[0]+600/111195,p[1],3,470); __feed(p[0],p[1],3,470);})()")
    check("Zittern und Sprung gefiltert",abs(J(pg,"TR.dist")-d1)<0.5,round(J(pg,"TR.dist")-d1,2))
    pg.wait_for_timeout(700); pg.screenshot(path=os.path.join(OUT,"t2_laeuft.png"))
    # Pause: 60 s und 150 m zaehlen nicht
    pg.get_by_role("button",name="Pause").click(); pg.wait_for_timeout(200)
    s1=J(pg,"tsecs()"); J(pg,"__walk(130,150,2.5,470,470)")
    check("Pause: Zeit und Distanz stehen",abs(J(pg,"tsecs()")-s1)<0.01 and abs(J(pg,"TR.dist")-d1)<0.5)
    pg.wait_for_timeout(600); pg.screenshot(path=os.path.join(OUT,"t3_pause.png"))
    pg.get_by_role("button",name="Weiter").click(); pg.wait_for_timeout(200)
    J(pg,"__walk(130,1650,3,470,520)")
    r=J(pg,"({dist:TR.dist,secs:tsecs(),splits:TR.splits,gain:TR.gain,segs:tsegs().length,pts:TR.pts.length,said:__said})")
    check("Distanz rund 3,25 km",3200<r["dist"]<3290,round(r["dist"]))
    check("Zeit ohne Pause rund 18:10",1075<r["secs"]<1105,round(r["secs"]))
    # Kilometer 2 enthaelt 9 s Stillstand (Zittern, Sprung) und 3 s bis zum ersten Punkt nach der Pause
    check("drei Kilometerzeiten: 5:33, 5:45, 5:33",len(r["splits"])==3 and abs(r["splits"][0]-333)<3 and abs(r["splits"][1]-345)<3 and abs(r["splits"][2]-333)<3,r["splits"])
    check("Aufstieg rund 120 m",100<r["gain"]<125,round(r["gain"]))
    check("zwei Streckenstuecke (Pause)",r["segs"]==2,r["segs"])
    check("Ansage pro Kilometer",sum("Kilometer" in t for t in r["said"])>=3,r["said"][:2])
    # Sperre
    pg.get_by_role("button",name="Sperren").click(); pg.wait_for_timeout(700)
    pg.screenshot(path=os.path.join(OUT,"t4_sperre.png"))
    bb=pg.locator(".lk-b").bounding_box(); pg.mouse.move(bb["x"]+bb["width"]/2,bb["y"]+bb["height"]/2); pg.mouse.down(); pg.wait_for_timeout(300); pg.mouse.up(); pg.wait_for_timeout(200)
    check("kurzes Tippen entsperrt nicht",pg.locator(".tk-lock").count()==1)
    pg.mouse.down(); pg.wait_for_timeout(1100); pg.mouse.up(); pg.wait_for_timeout(100)
    check("Sperre bleibt bis kurz nach dem Loslassen",pg.locator(".tk-lock").count()==1 and J(pg,"TR.status")=="rec"); pg.wait_for_timeout(600)
    check("Halten entsperrt",pg.locator(".tk-lock").count()==0)
    # Beenden
    pg.get_by_role("button",name="Pause").click(); pg.wait_for_timeout(200)
    pg.get_by_role("button",name="Beenden").click(); pg.wait_for_timeout(1500)
    check("Doppeltipp auf Beenden oeffnet nur eine Zusammenfassung",(J(pg,"tfinish()") or True) and pg.locator(".gp").count()==1)
    check("Zusammenfassung offen",pg.locator(".gp h1").inner_text()=="Geschafft")
    check("kein verirrter Text 'null'","null" not in pg.locator(".gp").inner_text())
    pg.screenshot(path=os.path.join(OUT,"t5_zusammenfassung.png"))
    for i,y in enumerate([520,1100]):
        pg.evaluate("y=>document.querySelector('.gp').scrollTo(0,y)",y); pg.wait_for_timeout(400); pg.screenshot(path=os.path.join(OUT,f"t5{'bc'[i]}_zusammenfassung.png"))
    check("Kilometerzeilen: 3 volle und der Rest",pg.locator(".spl > div").count()==4,pg.locator(".spl").inner_text().replace("\n"," "))
    # doch noch nicht fertig -> zurueck in die Aufnahme, dann wieder beenden
    pg.get_by_text("weiter aufzeichnen").click(); pg.wait_for_timeout(1200)
    check("zurueck in der Aufnahme (pausiert)",pg.locator(".tk.in").count()==1 and J(pg,"TR.status")=="paused" and abs(J(pg,"TR.dist")-r["dist"])<0.5)
    pg.get_by_role("button",name="Beenden").click(); pg.wait_for_timeout(1500)
    pg.locator(".gp textarea").fill("Testlauf am Hang")
    pg.locator(".gp").get_by_role("button",name="Speichern").click(); pg.wait_for_timeout(1500)
    run=J(pg,"store.of('run')[0].data")
    check("gespeichert mit GPS-Feldern",run.get("gps")==1 and 3.2<run["km"]<3.29 and len(run["splits"])==3 and len(run["track"])>20 and len(run["alt"])==60 and run["note"]=="Testlauf am Hang",{k:run[k] for k in("km","min","sec","gain","splits","last","gaps")})
    check("Aufnahme im Speicher geloescht",J(pg,"localStorage.getItem('thing-rec')") is None)
    pts=J(pg,"(d=>runPoints(d))(store.of('run')[0].data)"); xp=J(pg,"pcalc().xp")
    check("Punkte: 20 + 15/km + 1/10 Hm",pts==20+round(run["km"]*15)+round(run["gain"]/10) and xp==pts,(pts,xp))
    n=0; names=[]
    while pg.locator(".pcel .btn").count() and n<10:
        names.append(pg.locator(".pcel-n").inner_text());
        if n==0: pg.screenshot(path=os.path.join(OUT,"t6_feier.png"))
        pg.locator(".pcel .btn").click(); pg.wait_for_timeout(600); n+=1
    check("Abzeichen gefeiert","Aufgezeichnet" in names and "Erster Schritt" in names,names)
    pg.wait_for_timeout(1200); pg.screenshot(path=os.path.join(OUT,"t7_journal.png"),full_page=False)
    check("Journal ohne verirrten Text 'null'","null" not in pg.locator("main").inner_text())
    check("Journal: Vorschau, Entwicklung, Bestwerte",pg.locator(".rth polyline").count()==2 and pg.locator(".wkb > div").count()==8 and pg.locator(".card.rec").count()==1)
    pg.evaluate("document.querySelector('main').scrollTo(0,600)"); pg.wait_for_timeout(700); pg.screenshot(path=os.path.join(OUT,"t7b_journal.png"))
    pg.locator(".card.gl").click(); pg.wait_for_timeout(1400)
    check("Eintrag oeffnet die Zusammenfassung",pg.locator(".gp h1").inner_text()=="Joggen" and pg.locator(".sum-map").count()==1)
    pg.screenshot(path=os.path.join(OUT,"t8_eintrag.png"))
    pg.locator(".gp-x").click(); pg.wait_for_timeout(600)

    # ---------- B) geplante Route ----------
    print("B) geplante Route")
    pg=page([seed_route()],tag="B")
    pg.screenshot(path=os.path.join(OUT,"t9_routen.png"))
    check("Routen: Frei loslaufen und Start-Symbol",pg.get_by_text("Frei loslaufen").count()==1 and pg.get_by_role("button",name="Route starten").count()==1)
    pg.get_by_role("button",name="Ansehen").click(); pg.wait_for_timeout(1500)
    check("angesehene Route hat Knopf 'Route starten'",pg.get_by_role("button",name="Route starten").count()==2)
    pg.evaluate("document.querySelector('main').scrollTo(0,500)"); pg.wait_for_timeout(500); pg.screenshot(path=os.path.join(OUT,"t9b_route_starten.png"))
    pg.get_by_role("button",name="Route starten").first.click(); pg.wait_for_timeout(1000)
    check("Plan geladen",J(pg,"TR.plan&&TR.plan.coords.length")==61 and pg.locator(".tk-plan").count()==1)
    J(pg,"__feed(47.4245,9.3767,2,670,5)"); pg.wait_for_timeout(300)
    pg.get_by_role("button",name="Start").last.click(); pg.wait_for_timeout(200)
    J(pg,"__walk(0,300,3,670,670); __walk(90,150,3,670,670);")
    check("auf der Route: keine Warnung",J(pg,"T.offWarned")==False and J(pg,"T.offD")<15,round(J(pg,"T.offD"),1))
    J(pg,"__walk(0,99,3,670,670)"); pg.wait_for_timeout(700)
    check("neben der Route: Warnung",J(pg,"T.offWarned")==True and "neben der Route" in pg.locator(".tk-hint.warn").inner_text(),pg.locator(".tk-hint").inner_text())
    pg.screenshot(path=os.path.join(OUT,"t10_neben_route.png"))
    J(pg,"__walk(180,99,3,670,670)"); pg.wait_for_timeout(700)
    check("zurueck: Warnung weg",J(pg,"T.offWarned")==False and pg.locator(".tk-hint.warn").count()==0)
    J(pg,"__walk(90,150,3,670,670); __walk(180,300,3,670,670); __walk(270,297,3,670,670);")
    pg.wait_for_timeout(700); pg.screenshot(path=os.path.join(OUT,"t11_route_fertig.png"))
    r=J(pg,"({seen:T.seenN/T.dense.length,done:T.doneSaid,rest:T.els.rest.textContent,said:__said})")
    check("Route abgelaufen, Ziel angesagt",r["seen"]>.95 and r["done"] and any("geschafft" in t for t in r["said"]),(round(r["seen"],2),r["rest"]))
    pg.get_by_role("button",name="Pause").click(); pg.wait_for_timeout(200); pg.get_by_role("button",name="Beenden").click(); pg.wait_for_timeout(1500)
    pg.evaluate("document.querySelector('.gp').scrollTo(0,300)"); pg.wait_for_timeout(400); pg.screenshot(path=os.path.join(OUT,"t12_route_zusammenfassung.png"))
    pg.locator(".gp").get_by_role("button",name="Speichern").click(); pg.wait_for_timeout(1200)
    run=J(pg,"store.of('run')[0].data")
    check("Eintrag mit Plan",run["plan"] and run["plan"]["done"]>=95 and run["plan"]["name"]=="Testrunde 1,2 km",run["plan"])
    names=[]
    while pg.locator(".pcel .btn").count() and len(names)<10:
        names.append(pg.locator(".pcel-n").inner_text()); pg.locator(".pcel .btn").click(); pg.wait_for_timeout(600)
    check("Abzeichen Routentreu","Routentreu" in names,names)

    # ---------- C) Wiederherstellen nach Schliessen, Luecke ----------
    print("C) Wiederherstellen")
    pg=page([],tag="C")
    pg.get_by_role("button",name="Start").last.click(); pg.wait_for_timeout(700)
    J(pg,"__feed(47.4245,9.3767,2,null,5)"); pg.get_by_role("button",name="Start").last.click(); pg.wait_for_timeout(200)
    J(pg,"__walk(60,700,3)"); pg.wait_for_timeout(1200)          # Timer sichert (alle 8 s der Lauf-Uhr)
    before=J(pg,"({dist:TR.dist,secs:tsecs(),n:TR.pts.length})")
    saved=json.loads(J(pg,"localStorage.getItem('thing-rec')"))
    check("laufend gesichert",saved["status"]=="rec" and abs(saved["dist"]-before["dist"])<30,round(saved["dist"]))
    pg.reload(); pg.add_style_tag(content=SA); pg.wait_for_timeout(1800)
    r=J(pg,"({st:TR&&TR.status,dist:TR&&TR.dist,secs:tsecs(),open:!!T})")
    check("nach Neustart wieder offen, pausiert",r["open"] and r["st"]=="paused" and abs(r["dist"]-saved["dist"])<1 and pg.locator(".tk.in").count()==1,r)
    pg.screenshot(path=os.path.join(OUT,"t13_wiederhergestellt.png"))
    # 5 Minuten spaeter und 400 m weiter geht es weiter: neues Streckenstueck, keine Distanz dazwischen
    J(pg,"__clock+=300000"); pg.get_by_role("button",name="Weiter").click(); pg.wait_for_timeout(200)
    J(pg,"(()=>{const p=[47.4245+700*Math.cos(Math.PI/3)/111195+400/111195,9.3767+700*Math.sin(Math.PI/3)/(111195*Math.cos(47.4245*Math.PI/180))]; __feed(p[0],p[1],3,null,5); __walk(60,300,3);})()")
    r2=J(pg,"({dist:TR.dist,secs:tsecs(),segs:tsegs().length})")
    check("weiter nach Neustart",abs(r2["dist"]-(r["dist"]+300))<12 and r2["segs"]==2 and abs(r2["secs"]-(r["secs"]+103))<8,(round(r2["dist"]),round(r2["secs"]),r2["segs"]))
    # Luecke mitten in der Aufnahme (App im Hintergrund): 2 Minuten, 350 m
    J(pg,"(()=>{const p=__pos; __feed(p[0]+350/111195,p[1],120,null,5);})()")
    check("Luecke gezaehlt",J(pg,"TR.gaps")==1)
    pg.wait_for_timeout(700)
    pg.get_by_role("button",name="Pause").click(); pg.wait_for_timeout(200); pg.get_by_role("button",name="Beenden").click(); pg.wait_for_timeout(1300)
    check("Hinweis auf Luecke","1 Lücke" in pg.locator(".gp").inner_text())
    pg.once("dialog",lambda d:d.accept()); pg.get_by_role("button",name="Verwerfen").click(); pg.wait_for_timeout(700)
    check("verworfen: nichts gespeichert",J(pg,"store.of('run').length")==0 and J(pg,"localStorage.getItem('thing-rec')") is None and pg.locator(".gp").count()==0)

    # Standort verboten: klare Meldung, Schliessen raeumt auf
    pg.get_by_role("button",name="Start").last.click(); pg.wait_for_timeout(700)
    J(pg,"__geoErr({code:1})"); pg.wait_for_timeout(200)
    check("Standort verboten wird erklaert","nicht erlaubt" in pg.locator(".tk-gps").inner_text() and "Ortungsdiensten" in pg.locator(".tk-hint").inner_text())
    pg.screenshot(path=os.path.join(OUT,"t13b_verboten.png"))
    pg.get_by_role("button",name="Schliessen").click(); pg.wait_for_timeout(700)
    check("Schliessen vor dem Start raeumt auf",pg.locator(".tk").count()==0 and J(pg,"TR===null&&T===null") and J(pg,"localStorage.getItem('thing-rec')") is None)

    # ---------- D) iPhone als Home-Bildschirm-App: Ebene fuellt den ganzen Bildschirm ----------
    print("D) iPhone-Geometrie")
    pg=page([seed_route()],vp={"width":393,"height":798},screen={"width":393,"height":852},standalone=True,tag="D")
    pg.get_by_role("button",name="Route starten").click(); pg.wait_for_timeout(1000)
    J(pg,"__feed(47.4245,9.3767,2,670,5)"); pg.get_by_role("button",name="Start").last.click(); pg.wait_for_timeout(200)
    J(pg,"__clock+=3600000; __walk(0,280,3,670,690)"); pg.wait_for_timeout(700)
    g=J(pg,"""(()=>{const r=e=>{const x=document.querySelector(e).getBoundingClientRect();return [Math.round(x.top),Math.round(x.bottom),Math.round(x.left),Math.round(x.right)]};
      const big=[...document.querySelectorAll('.tk-big b')].map(b=>b.scrollWidth<=b.parentElement.clientWidth+1);
      return {tk:r('.tk'),panel:r('.tk-panel'),top:r('.tk-top'),btn:r('.tk-btns'),big,fixed:[...document.querySelectorAll('.tk,.tk *')].filter(e=>getComputedStyle(e).position==='fixed').length,docW:document.documentElement.scrollWidth}})()""")
    check("Ebene 0 bis 852, nichts fixed",g["tk"][:2]==[0,852] and g["fixed"]==0 and g["docW"]==393,g)
    check("Knoepfe ueber dem Home-Balken, Leiste unter der Statusleiste",g["btn"][1]<=852-34 and g["top"][0]>=59,(g["btn"],g["top"]))
    check("grosse Zahlen passen in ihre Spalte (Zeit ueber 1 Stunde)",all(g["big"]),pg.locator(".tk-big").inner_text().replace("\n"," "))
    pg.screenshot(path=os.path.join(OUT,"t14_iphone_app.png"),full_page=True)
    pg.get_by_role("button",name="Sperren").click(); pg.wait_for_timeout(600); pg.screenshot(path=os.path.join(OUT,"t15_iphone_sperre.png"),full_page=True)

    # ---------- E) PC und Doppelklick (file://) ----------
    print("E) PC und file://")
    pg=page([],vp={"width":1400,"height":850},tag="E")
    pg.locator("nav button").nth(1).click(); pg.wait_for_timeout(900)
    pg.get_by_role("button",name="Start").last.click(); pg.wait_for_timeout(900)
    J(pg,"__feed(47.4245,9.3767,2,400,6)"); pg.get_by_role("button",name="Start").last.click(); J(pg,"__walk(40,1200,3,400,410)"); pg.wait_for_timeout(700)
    pg.screenshot(path=os.path.join(OUT,"t16_pc.png"))
    c=b.new_context(viewport={"width":393,"height":852}); pg=c.new_page(); pg.on("pageerror",lambda e:errs.append("file: "+str(e)))
    pg.goto("file://"+os.path.join(root,"index.html")); pg.wait_for_timeout(1500)
    check("file://: App startet, Journal zeigt Aufzeichnen",pg.locator("nav button").count()==5 and (pg.locator("nav button").nth(1).click() or True) and pg.get_by_text("Lauf aufzeichnen").count()==1)

    # ---------- F) Luecke wird entlang des Wegs gefuellt ----------
    print("F) Luecke fuellen")
    pg=page([seed_route()],tag="F")
    pg.get_by_role("button",name="Route starten").first.click(); pg.wait_for_timeout(1000)
    J(pg,"__feed(47.4245,9.3767,2,670,5)"); pg.wait_for_timeout(300); pg.get_by_role("button",name="Start").last.click(); pg.wait_for_timeout(200)
    J(pg,"__walk(0,150,3,670,670)"); n0=J(pg,"TR.pts.length"); d0=J(pg,"TR.dist")
    # Handy 3 Minuten gesperrt: naechster Punkt liegt nach der ersten Ecke (150 m hoch, 300 m rueber), Luftlinie rund 335 m, Weg 450 m
    J(pg,"(()=>{const la=47.4245+300/111195,lg=9.3767+300/(111195*Math.cos(47.4245*Math.PI/180)); __feed(la,lg,180,670,5);})()"); pg.wait_for_timeout(600)
    r=J(pg,"({n:TR.pts.length,dist:TR.dist,fill:TR.fill,gaps:TR.gaps,segs:tsegs().length,mono:TR.pts.every((p,i)=>!i||(p[2]>=TR.pts[i-1][2]&&p[4]>=TR.pts[i-1][4])),corner:Math.min(...TR.pts.map(p=>tdist(p,[47.4245+300/111195,9.3767])))})")
    check("mit Route: Luecke folgt der geplanten Strecke",r["gaps"]==1 and r["n"]>n0+2 and abs(r["dist"]-(d0+450))<25 and abs(r["fill"]-450)<25 and r["corner"]<15 and r["segs"]==1 and r["mono"],r)
    pg.screenshot(path=os.path.join(OUT,"t17_luecke_route.png"))
    J(pg,"__walk(90,3,3,670,670)"); pg.get_by_role("button",name="Pause").click(); pg.wait_for_timeout(200); pg.locator(".tk").get_by_role("button",name="Beenden").click(); pg.wait_for_timeout(1300)
    check("Hinweis nennt die ergaenzte Strecke","entlang der Wege ergänzt" in pg.locator(".gp").inner_text() and "geschätzt" in pg.locator(".gp").inner_text())
    # ohne Route: der Routing-Dienst liefert den Weg (hier nachgestellt: ein Knick 200 m nach Osten)
    pg=page([],tag="F2")
    def brouter(route):
        q=route.request.url.split("lonlats=")[1].split("&")[0].split("|"); a=[float(x) for x in q[0].split(",")]; z=[float(x) for x in q[1].split(",")]
        mid=[[a[0]+200/(111195*math.cos(math.radians(a[1]))),a[1]+k*(z[1]-a[1])/4,0] for k in range(5)]
        route.fulfill(status=200,content_type="application/json",headers={"Access-Control-Allow-Origin":"*"},body=json.dumps({"features":[{"geometry":{"coordinates":[a+[0]]+mid+[z+[0]]}}]}))
    pg.route("**/brouter.de/**",brouter)
    pg.locator("nav button").nth(1).click(); pg.wait_for_timeout(900); pg.get_by_role("button",name="Start").last.click(); pg.wait_for_timeout(700)
    J(pg,"__feed(47.4245,9.3767,2,null,5)"); pg.wait_for_timeout(300); pg.get_by_role("button",name="Start").last.click(); pg.wait_for_timeout(200)
    J(pg,"__walk(0,900,3)"); d0=J(pg,"TR.dist"); s0=J(pg,"TR.splits.length")
    J(pg,"(()=>{const p=__pos; __feed(p[0]+400/111195,p[1],200,null,5);})()"); pg.wait_for_timeout(900)
    r=J(pg,"({dist:TR.dist,fill:TR.fill,splits:TR.splits,east:Math.max(...TR.pts.map(p=>p[1]))-9.3767,last:TR.pts[TR.pts.length-1][4]})")
    check("ohne Route: Luecke folgt dem gefundenen Weg (400 m Luftlinie, 800 m Weg)",abs(r["dist"]-(d0+800))<25 and abs(r["fill"]-800)<25 and r["east"]>0.002 and abs(r["last"]-r["dist"])<1 and len(r["splits"])==1,r)
    check("Kilometerzeit neu gerechnet: Kilometer 1 endet in der Luecke",300<r["splits"][0]<330,r["splits"])
    pg.screenshot(path=os.path.join(OUT,"t18_luecke_weg.png"))
    J(pg,"__walk(0,300,3)"); pg.wait_for_timeout(300)
    check("danach laeuft die Aufnahme normal weiter",abs(J(pg,"TR.dist")-(d0+1100))<30)
    # unglaubwuerdiger Umweg wird verworfen: 100 m Luftlinie in 30 s, Dienst meldet 500 m
    J(pg,"(()=>{const p=__pos; __feed(p[0]+100/111195,p[1],30,null,5);})()"); pg.wait_for_timeout(900); d1=J(pg,"TR.dist")
    check("Umweg, der in der Zeit nicht geht, bleibt gerade",abs(d1-(d0+1200))<30,round(d1-d0))
    pg.get_by_role("button",name="Schliessen").count()

    print("errors:",errs)
    check("keine Skriptfehler",not errs)
print("ERGEBNIS:","alles in Ordnung" if ok else "es gibt Fehler")
