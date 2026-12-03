# Training mit Ansage, Trainingsplan, Rekorde ueber 5 und 10 km, Vergleich mit dem letzten Lauf auf derselben Route.
# GPS und Uhr sind nachgestellt wie in test_aufzeichnung.py. Start: python3 tests/test_training.py
import http.server, threading, functools, json, math, os, uuid, datetime
from playwright.sync_api import sync_playwright
root=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT=os.path.join(root,"tests","out"); os.makedirs(OUT,exist_ok=True)
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a): pass
srv=http.server.ThreadingHTTPServer(("127.0.0.1",8773),functools.partial(Q,directory=root)); threading.Thread(target=srv.serve_forever,daemon=True).start()
URL="http://127.0.0.1:8773/"
SA=":root{--sat:59px!important;--sab:34px!important}"
INIT="""
window.__clock=+sessionStorage.getItem('clk')||Date.now(); window.__tnow=()=>window.__clock;
window.__said=[]; if(window.speechSynthesis){ speechSynthesis.speak=u=>window.__said.push(u.text); }
navigator.geolocation.watchPosition=(ok,err)=>{window.__geo=ok;window.__geoErr=err;return 1}; navigator.geolocation.clearWatch=()=>{};
window.__pos=null;
window.__feed=(lat,lng,dt,alt,acc)=>{window.__clock+=(dt||0)*1000; sessionStorage.setItem('clk',window.__clock); window.__pos=[lat,lng]; window.__geo({coords:{latitude:lat,longitude:lng,accuracy:acc||6,altitude:alt==null?null:alt,altitudeAccuracy:5,speed:null}});};
window.__walk=(brg,meters,speed)=>{const step=speed*3,n=Math.round(meters/step),b=brg*Math.PI/180;
  for(let i=1;i<=n;i++){const p=window.__pos,la=p[0]+step*Math.cos(b)/111195,lg=p[1]+step*Math.sin(b)/(111195*Math.cos(p[0]*Math.PI/180)); window.__feed(la,lg,3,null);}};
"""
ok=True
def check(name,cond,info=""):
    global ok
    if not cond: ok=False
    print(("  ok   " if cond else "  FEHLER ")+name+(" | "+str(info) if info!="" else ""))
def seed_route():
    la,lg=47.4245,9.3767; c=[]; pos=[la,lg]
    for brg in (0,90,180,270):
        for i in range(15):
            b=math.radians(brg); pos=[pos[0]+20*math.cos(b)/111195, pos[1]+20*math.sin(b)/(111195*math.cos(math.radians(pos[0])))]
            c.append([round(pos[0],6),round(pos[1],6),670])
    c.insert(0,[la,lg,670])
    return {"id":str(uuid.uuid4()),"kind":"route","created_at":"2026-11-20T10:00:00Z","data":{"name":"Testrunde 1,2 km","km":1.2,"ascent":0,"descent":0,"profile":"joggen","coords":c,"start":{"lat":la,"lng":lg}}}
def run(date,km,sec,**x):
    return {"id":str(uuid.uuid4()),"kind":"run","created_at":date+"T10:00:00Z","data":{"date":date,"km":km,"min":round(sec/60),"sec":sec,"type":"Joggen",**x}}
today=datetime.date.today(); day=lambda n:(today-datetime.timedelta(days=n)).isoformat()

with sync_playwright() as p:
    b=p.chromium.launch(); errs=[]
    def page(seed,tag=""):
        c=b.new_context(viewport={"width":393,"height":852},device_scale_factor=2); pg=c.new_page()
        pg.on("pageerror",lambda e:errs.append(tag+": "+str(e))); pg.on("console",lambda m:errs.append(tag+" console: "+m.text) if m.type=="error" and "Failed to load resource" not in m.text and "net::" not in m.text else None)
        pg.add_init_script(INIT)
        pg.add_init_script("if(!sessionStorage.getItem('seeded')){localStorage.setItem('thing-data',%s);sessionStorage.setItem('seeded','1')}"%json.dumps(json.dumps(seed)))
        pg.goto(URL); pg.add_style_tag(content=SA); pg.wait_for_timeout(1500)
        return pg
    J=lambda pg,e: pg.evaluate(e)
    def finish(pg):
        pg.get_by_role("button",name="Pause").click(); pg.wait_for_timeout(200); pg.locator(".tk").get_by_role("button",name="Beenden").click(); pg.wait_for_timeout(1500)
    def save(pg):
        pg.locator(".gp").get_by_role("button",name="Speichern").click(); pg.wait_for_timeout(1300); names=[]
        while pg.locator(".pcel .btn").count() and len(names)<12:
            names.append(pg.locator(".pcel-n").inner_text()); pg.locator(".pcel .btn").click(); pg.wait_for_timeout(600)
        return names

    # ---------- A) Intervalle 6 x 400 m ----------
    print("A) Training mit Ansage")
    pg=page([],tag="A")
    pg.locator("nav button").nth(1).click(); pg.wait_for_timeout(1200)
    pg.get_by_role("button",name="Auswählen").click(); pg.wait_for_timeout(900)
    check("Auswahl zeigt fuenf Trainings",pg.locator(".gp .card.item").count()==5 and "null" not in pg.locator(".gp").inner_text())
    pg.screenshot(path=os.path.join(OUT,"w1_auswahl.png"))
    pg.get_by_role("button",name="Intervalle 6 x 400 m starten").click(); pg.wait_for_timeout(1200)
    check("Aufnahme offen mit Programm",pg.locator(".tk.in").count()==1 and J(pg,"TR.wo.steps.length")==14 and pg.locator(".tk-wo").count()==1,pg.locator(".tk-wo").inner_text().replace("\n"," | ") if pg.locator(".tk-wo").count() else "")
    J(pg,"__feed(47.4245,9.3767,2,null,5)"); pg.wait_for_timeout(300)
    pg.get_by_role("button",name="Start").last.click(); pg.wait_for_timeout(300)
    check("Start sagt den ersten Schritt an",any("Einlaufen" in t for t in J(pg,"__said")),J(pg,"__said"))
    J(pg,"__walk(40,1770,3)"); pg.wait_for_timeout(300)                 # 590 s
    check("Einlaufen: Vorwarnung 10 Sekunden",J(pg,"TR.wo.i")==0 and any("Noch 10 Sekunden" in t for t in J(pg,"__said")),J(pg,"__said")[-2:])
    pg.screenshot(path=os.path.join(OUT,"w2_einlaufen.png"))
    J(pg,"__walk(40,36,3)"); pg.wait_for_timeout(300)
    check("erster schneller Abschnitt angesagt",J(pg,"TR.wo.i")==1 and "400" in J(pg,"__said")[-1] and "fast" in pg.locator(".tk-wo").get_attribute("class"),J(pg,"__said")[-1])
    pg.screenshot(path=os.path.join(OUT,"w3_schnell.png"))
    for i in range(6):
        J(pg,"__walk(40,408,4)"); J(pg,"__walk(40,%d,2)"%(90*2))
    pg.wait_for_timeout(300)
    r=J(pg,"({i:TR.wo.i,res:TR.wo.res,said:__said})")
    check("sechs Intervalle und Pausen durch, Auslaufen laeuft",r["i"]==13 and len([x for x in r["res"] if x["k"]=="fast"])==6,r["i"])
    check("Intervalle je rund 400 m in rund 1:40",all(395<=x["m"]<=425 and 96<=x["sec"]<=108 for x in r["res"] if x["k"]=="fast"),[(x["m"],x["sec"]) for x in r["res"] if x["k"]=="fast"])
    J(pg,"__walk(40,900,3)"); pg.wait_for_timeout(400)
    check("Programm geschafft angesagt",J(pg,"TR.wo.i")==14 and any("Programm geschafft" in t for t in J(pg,"__said")) and "Programm geschafft" in pg.locator(".tk-wo").inner_text())
    pg.screenshot(path=os.path.join(OUT,"w4_geschafft.png"))
    finish(pg)
    check("Zusammenfassung zeigt die Intervalle",pg.locator(".gp").get_by_text("Intervalle 6 x 400 m").count()>=1 and "null" not in pg.locator(".gp").inner_text() and "NaN" not in pg.locator(".gp").inner_text())
    pg.evaluate("document.querySelector('.gp').scrollTo(0,650)"); pg.wait_for_timeout(400); pg.screenshot(path=os.path.join(OUT,"w5_zusammenfassung.png"))
    save(pg); d=J(pg,"store.of('run')[0].data")
    check("gespeichert mit Training",d.get("wo") and d["wo"]["key"]=="i400" and d["wo"]["done"]==14 and d["wo"]["n"]==14 and len(d["wo"]["res"])==6,d.get("wo"))
    pg.locator(".card.gl").first.click(); pg.wait_for_timeout(1400)
    check("Eintrag wieder oeffnen: Intervalle da, kein 'null'",pg.locator(".gp").get_by_text("Intervalle 6 x 400 m").count()>=1 and "null" not in pg.locator(".gp").inner_text())
    pg.locator(".gp-x").click(); pg.wait_for_timeout(600)

    # ---------- B) Gegen dich selbst ----------
    print("B) Vergleich mit dem letzten Lauf")
    old=run(day(7),1.2,480,gps=1,at=day(7)+"T10:00:00Z",splits=[400],plan={"name":"Testrunde 1,2 km","km":1.2,"done":100})
    pg=page([seed_route(),old],tag="B")
    pg.get_by_role("button",name="Route starten").first.click(); pg.wait_for_timeout(1000)
    check("frueherer Lauf gefunden",J(pg,"TR.ghost&&TR.ghost.sec")==480 and "8:00" in pg.locator(".tk-plan").first.inner_text(),pg.locator(".tk-plan").first.inner_text().replace("\n"," | "))
    J(pg,"__feed(47.4245,9.3767,2,670,5)"); pg.wait_for_timeout(300); pg.get_by_role("button",name="Start").last.click(); pg.wait_for_timeout(200)
    J(pg,"__walk(0,300,3); __walk(90,300,3);"); pg.wait_for_timeout(1300)          # 600 m in 200 s, frueher 240 s
    t=pg.locator(".tk-plan").first.inner_text()
    check("unterwegs: 0:40 vor dem letzten Lauf","0:40 vor" in t or "0:39 vor" in t or "0:41 vor" in t,t.replace("\n"," | "))
    pg.screenshot(path=os.path.join(OUT,"w6_vor.png"))
    J(pg,"__walk(180,300,3); __walk(270,297,3);"); pg.wait_for_timeout(600)
    check("Kilometer-Ansage nennt den Vorsprung",any("Kilometer" in t and "vor deinem letzten Lauf" in t for t in J(pg,"__said")),[t for t in J(pg,"__said") if "Kilometer" in t])
    finish(pg)
    check("Zusammenfassung: schneller als beim letzten Mal","schneller als beim letzten Mal" in pg.locator(".gp").inner_text())
    pg.evaluate("document.querySelector('.gp').scrollTo(0,500)"); pg.wait_for_timeout(400); pg.screenshot(path=os.path.join(OUT,"w7_vergleich.png"))
    save(pg); d=J(pg,"store.of('run').find(r=>r.data.vs).data.vs")
    check("Vergleich gespeichert, rund 80 s schneller",-90<d["diff"]<-70,d)

    # ---------- C) Rekorde 5 und 10 km ----------
    print("C) Rekorde")
    sp=[330]*4+[300]*5+[330]*3      # 12 km, schnellste 5 km = 25:00, schnellste 10 km = 5*300+5*330 = 52:30
    pg=page([run(day(3),12,sum(sp),gps=1,at=day(3)+"T10:00:00Z",splits=sp),run(day(10),5,1900)],tag="C")
    rec=J(pg,"runRecords(store.of('run'))")
    check("schnellste 5 km 25:00, 10 km 52:30",abs(rec["k5"]-1500)<2 and abs(rec["k10"]-3150)<2,(rec.get("k5"),rec.get("k10")))
    pg.locator("nav button").nth(1).click(); pg.wait_for_timeout(1200)
    t=pg.locator(".card.rec").inner_text()
    check("Journal zeigt beide Bestzeiten","25:00" in t and "52:30" in t,t.replace("\n"," "))
    pg.evaluate("document.querySelector('.card.rec').scrollIntoView({block:'center'})"); pg.wait_for_timeout(700); pg.screenshot(path=os.path.join(OUT,"w8_rekorde.png"))
    bd=J(pg,"(s=>BADGES.filter(b=>['t5','t10'].includes(b[0])).map(b=>b[4](s)[0]))(pcalc())")
    check("Abzeichen Flotte Fuenf und Flotte Zehn",bd==[1,1],bd)

    # ---------- D) Trainingsplan ----------
    print("D) Trainingsplan")
    pg=page([run(day(5),4,1500)],tag="D")
    for g,w,n in [(5,4,2),(10,8,3),(21.1,12,4),(21.1,16,3),(15,6,4),(5,16,4)]:
        pl=J(pg,"planMake(%s,%d,%d,4)"%(g,w,n)); L=[max((s.get("km",0) for s in wk if s["t"]=="long"),default=0) for wk in pl["w"]]
        bad=[s for wk in pl["w"] for s in wk if s["t"]!="qual" and not (2<=s["km"]<=g*1.15)]
        check("Plan %s km, %d Wochen, %d pro Woche"%(g,w,n),len(pl["w"])==w and all(len(wk)==n for wk in pl["w"][:-1]) and pl["w"][-1][-1]["t"]=="goal" and pl["w"][-1][-1]["km"]==g and not bad and max(L)>=g*.8 and L[0]<=max(L),L)
    pg.locator("nav button").nth(3).click(); pg.wait_for_timeout(1200)
    check("Ziele: Karte Trainingsplan",pg.get_by_text("Trainingsplan").count()>=1 and pg.get_by_role("button",name="Plan erstellen").count()==1)
    pg.screenshot(path=os.path.join(OUT,"w9_plan_form.png"))
    pg.get_by_role("button",name="Plan erstellen").click(); pg.wait_for_timeout(1500)
    pl=J(pg,"store.of('plan')[0].data")
    check("Plan gespeichert: 10 km, 8 Wochen, 3 Laeufe",pl["goalKm"]==10 and pl["weeks"]==8 and len(pl["w"][0])==3,pl["w"][0])
    check("diese Woche: drei Einheiten mit Start",pg.locator("main .chk").count()>=3 and pg.locator("main .chk .icb").count()==3 and "Woche 1 von 8" in pg.locator("main").inner_text() and "null" not in pg.locator("main").inner_text())
    pg.screenshot(path=os.path.join(OUT,"w10_plan.png"))
    pg.get_by_role("button",name="Ganzer Plan").click(); pg.wait_for_timeout(1000)
    check("ganzer Plan: acht Wochen",pg.locator(".gp .card").count()==8 and "Ziellauf, 10 km" in pg.locator(".gp").inner_text())
    pg.evaluate("document.querySelector('.gp').scrollTo(0,99999)"); pg.wait_for_timeout(500); pg.screenshot(path=os.path.join(OUT,"w11_ganzer_plan.png"))
    pg.locator(".gp-x").click(); pg.wait_for_timeout(700)
    # lockeren Lauf aus dem Plan starten und laufen
    s0=pl["w"][0][0]; xp0=J(pg,"pcalc().xp")
    pg.locator("main .chk .icb").first.click(); pg.wait_for_timeout(1000)
    check("Planlauf oeffnet die Aufnahme mit Ziel",J(pg,"TR.wo.ps")==pl["key"]+":w0s0" and J(pg,"TR.wo.steps[0].m")==s0["km"]*1000,J(pg,"TR.wo.name"))
    J(pg,"__feed(47.4245,9.3767,2,null,5)"); pg.wait_for_timeout(300); pg.get_by_role("button",name="Start").last.click(); pg.wait_for_timeout(200)
    J(pg,"__walk(40,%d,3)"%(s0["km"]*1000+30)); pg.wait_for_timeout(400)
    check("Ziel erreicht angesagt",any("Ziel erreicht" in t for t in J(pg,"__said")),J(pg,"__said")[-2:])
    finish(pg); save(pg); pg.wait_for_timeout(600)
    wk=J(pg,"planWeek(store.of('plan')[0].data,0).map(s=>s.done)")
    check("Einheit im Plan abgehakt",wk==[True,False,False],wk)
    pg.locator("nav button").nth(3).click(); pg.wait_for_timeout(1000)
    check("Ziele zeigt 1 erledigt, noch 2 offen","Diese Woche noch 2 Einheiten" in pg.locator("main").inner_text() and pg.locator("main .chk .icb").count()==2)
    pg.screenshot(path=os.path.join(OUT,"w12_plan_abgehakt.png"))
    # Rest der Woche von Hand: langer Lauf als normaler Eintrag, Training als Eintrag mit wo
    lg=pl["w"][0][2]["km"]; q=pl["w"][0][1]["wo"]
    J(pg,"(async()=>{await store.add('run',{date:today(),km:%s,min:60,sec:3600,type:'Joggen'}); await store.add('run',{date:today(),km:5,min:30,sec:1800,type:'Joggen',gps:1,wo:{key:'%s',name:'x',n:18,done:18}});})()"%(lg,q)); pg.wait_for_timeout(500)
    wk=J(pg,"planWeek(store.of('plan')[0].data,0).map(s=>s.done)"); st=J(pg,"planStats()")
    check("Woche komplett, auch mit von Hand erfassten Laeufen",wk==[True,True,True] and len(st["weeks"])==1,(wk,st))
    runs=J(pg,"store.of('run').reduce((s,r)=>s+runPoints(r.data),0)"); xp=J(pg,"pcalc().xp")
    check("50 Punkte extra fuer die komplette Woche",xp==runs+50,(xp,runs))
    check("Abzeichen Planmaessig",J(pg,"(s=>BADGES.find(b=>b[0]==='pw1')[4](s)[0])(pcalc())")==1)
    J(pg,"rerender()"); pg.wait_for_timeout(1300); names=[]
    while pg.locator(".pcel .btn").count() and len(names)<12:
        names.append(pg.locator(".pcel-n").inner_text()); pg.locator(".pcel .btn").click(); pg.wait_for_timeout(600)
    check("Abzeichen Planmaessig wird gefeiert","Planmässig" in names,names)
    check("Ziele: Woche komplett","Diese Woche ist komplett" in pg.locator("main").inner_text())
    pg.once("dialog",lambda d:d.accept()); pg.get_by_role("button",name="Plan beenden").click(); pg.wait_for_timeout(1200)
    check("Plan beendet, Laeufe bleiben",J(pg,"store.of('plan').length")==0 and J(pg,"store.of('run').length")==4 and pg.get_by_role("button",name="Plan erstellen").count()==1)
    print("errors:",errs); check("keine Skriptfehler",not errs)
srv.shutdown()
print("ERGEBNIS:","alles in Ordnung" if ok else "es gibt Fehler")
