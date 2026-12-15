import json, urllib.request, http.cookiejar
BASE="http://localhost:3111"
res=[]
def check(n,ok,d=""): res.append(ok); print(("PASS " if ok else "FAIL ")+n+(("  -> "+str(d)) if d!="" else ""),flush=True)
def client():
    cj=http.cookiejar.CookieJar(); op=urllib.request.build_opener(urllib.request.HTTPCookieProcessor(cj)); 
    def call(path,body=None,method=None):
        r=urllib.request.Request(BASE+path,data=json.dumps(body).encode() if body is not None else None,headers={"Content-Type":"application/json"},method=method or ("POST" if body is not None else "GET"))
        try:
            with op.open(r) as f: return f.status,json.loads(f.read() or b"{}")
        except urllib.error.HTTPError as e: return e.code,json.loads(e.read() or b"{}")
    return call
anon=client(); fan=client(); admin=client()
print(fan("/api/auth/login",{"email":"fan@navbahor.uz","password":"NavbahorFan2026!"})[0], admin("/api/auth/login",{"email":"admin@navbahor.uz","password":"NavbahorAdmin2026!"})[0])
matches=anon("/api/matches")[1]['matches']; A,B=matches[0]['id'],matches[1]['id']
def stad(m): return anon("/api/stadium?matchId="+m)[1]
sa,sb=stad(A),stad(B)
cnt=lambda s,k: sum(1 for x in s['seats'] if x[k])
check("match A: spectators == confirmed tickets only", cnt(sa,'hasSpectator')==7, f"spectators={cnt(sa,'hasSpectator')} booked={sum(1 for x in sa['seats'] if x['matchStatus']=='BOOKED')}")
check("match A: unpaid holds block seats but have NO spectator", sum(1 for x in sa['seats'] if x['ticketState']=='PENDING')>=0 and all(not x['hasSpectator'] for x in sa['seats'] if x['ticketState']=='PENDING'), f"pending={sum(1 for x in sa['seats'] if x['ticketState']=='PENDING')}")
check("match B shows its own spectators (not A's)", cnt(sb,'hasSpectator')==4, f"spectators={cnt(sb,'hasSpectator')}")
ids_a={x['id'] for x in sa['seats'] if x['hasSpectator']}; ids_b={x['id'] for x in sb['seats'] if x['hasSpectator']}
check("spectator seat sets differ between matches", ids_a!=ids_b and not (ids_a&ids_b), f"overlap={len(ids_a&ids_b)}")
bs={x['id']:x for x in sb['seats']}
free=[x for x in sa['seats'] if x['matchStatus']=='AVAILABLE' and bs[x['id']]['matchStatus']=='AVAILABLE'][0]
# 1. book for A -> pending, no spectator
st,bk=fan("/api/bookings",{"matchId":A,"seatIds":[free['id']],"paymentProvider":"BANK_TRANSFER"}); 
check("booking created", st in (200,201), f"http {st}")
bid=(bk.get('booking') or bk).get('id'); 
sa=stad(A); x=[q for q in sa['seats'] if q['id']==free['id']][0]
check("unpaid booking: seat BOOKED, no spectator", x['matchStatus']=='BOOKED' and x['ticketState']=='PENDING' and not x['hasSpectator'], x['ticketState'])
# 2. admin approves -> spectator appears on A only
st,_=admin(f"/api/admin/bookings/{bid}/verify",{"action":"APPROVE"}); sa=stad(A); sb=stad(B)
x=[q for q in sa['seats'] if q['id']==free['id']][0]; y=[q for q in sb['seats'] if q['id']==free['id']][0]
check("confirmed booking: spectator appears in that seat for match A", st==200 and x['hasSpectator'] and x['ticketState']=='CONFIRMED', f"http {st} {x['ticketState']}")
check("same seat in match B stays empty and bookable", (not y['hasSpectator']) and y['matchStatus']=='AVAILABLE')
check("match A spectator total is now 8", cnt(sa,'hasSpectator')==8, cnt(sa,'hasSpectator'))
# 3. double booking prevention
st2,_=fan("/api/bookings",{"matchId":A,"seatIds":[free['id']],"paymentProvider":"CLICK"}); check("same seat/same match cannot be booked twice", st2>=400, f"http {st2}")
# 4. book same seat for B (independent), then cancel A booking
st3,bk3=fan("/api/bookings",{"matchId":B,"seatIds":[free['id']],"paymentProvider":"BANK_TRANSFER"}); check("same seat CAN be booked for the other match", st3 in (200,201), f"http {st3}")
bid3=(bk3.get('booking') or bk3).get('id')
st,_=admin(f"/api/admin/bookings/{bid}/verify",{"action":"REJECT"}); sa=stad(A); x=[q for q in sa['seats'] if q['id']==free['id']][0]
check("cancelled booking removes spectator and frees the seat", st==200 and not x['hasSpectator'] and x['matchStatus']=='AVAILABLE', f"http {st} {x['matchStatus']}")
check("match A back to 7 spectators", cnt(sa,'hasSpectator')==7, cnt(sa,'hasSpectator'))
fan(f"/api/bookings/{bid3}/cancel",{})  # clean up
print(f"\n{sum(res)}/{len(res)} passed")
