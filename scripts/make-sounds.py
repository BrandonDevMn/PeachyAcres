# The game's sounds and music, docs/ux/misc.md (MISC-12 to MISC-16). Every sample is computed here: nothing is recorded or
# borrowed, so they share the game's license. Run it from anywhere (needs numpy, scipy and ffmpeg):
#   python3 scripts/make-sounds.py
# It writes frontend/public/sounds/. The numbers are random but seeded, so the same script makes the same sounds.
import re, subprocess
from pathlib import Path
import numpy as np
from scipy.signal import lfilter, butter, sosfilt
OUT=Path(__file__).resolve().parent.parent/'frontend/public/sounds'
R=44100; rng=np.random.default_rng(7)
def t(s): return np.arange(int(R*s))/R
def noise(s): return rng.uniform(-1,1,int(R*s))
def band(x,lo,hi): return sosfilt(butter(2,[lo,hi],'band',fs=R,output='sos'),x)
def low(x,hi): return sosfilt(butter(2,hi,'low',fs=R,output='sos'),x)
def mix(n,*parts):
    out=np.zeros(int(R*n))
    for at,x in parts:
        i=int(R*at); m=min(len(x),len(out)-i); out[i:i+m]+=x[:m]
    return out
def save(name,x,peak=.8,rate='128k'):
    x=x/np.abs(x).max()*peak
    pcm=(np.clip(x,-1,1)*32767).astype('<i2').tobytes()
    ch='2' if x.ndim==2 else '1'
    subprocess.run(['ffmpeg','-v','error','-y','-f','s16le','-ar',str(R),'-ac',ch,'-i','-','-b:a',rate,str(OUT/f'{name}.mp3')],input=pcm,check=True)
    print(name,round(len(x)/R,2),'s rms',round(float(np.sqrt((x**2).mean())),3))
def fade(x,a=.003,r=.02):
    n,m=int(R*a),int(R*r); x=x.copy(); x[:n]*=np.linspace(0,1,n); x[-m:]*=np.linspace(1,0,m); return x
# --- actions
def fish():
    s=t(.16); whip=band(noise(.16),900,4200)*np.sin(np.pi*s/.16)**2*.35
    def plop(f,d,a):
        u=t(d); return a*np.sin(2*np.pi*np.cumsum(f*(1+1.6*u/d))/R)*np.exp(-u*16)
    u=t(.4); spray=band(noise(.4),1200,6500)*np.exp(-u*11)*.4
    return fade(mix(.75,(0,whip),(.2,spray),(.2,plop(260,.22,.9)),(.31,plop(420,.14,.45)),(.41,plop(560,.1,.25))))
def mine():
    u=t(.5); ring=sum(a*np.sin(2*np.pi*f*u)*np.exp(-u*d) for f,a,d in[(1870,.5,13),(2810,.35,17),(4230,.2,26),(5470,.1,34)])
    thud=np.sin(2*np.pi*np.cumsum(150-60*np.minimum(u/.1,1))/R)*np.exp(-u*32)*.8
    chip=lambda a:band(noise(.05),2000,7000)*np.exp(-t(.05)*90)*a
    return fade(mix(.6,(0,ring),(0,thud),(0,chip(.7)),(.13,chip(.25)),(.2,chip(.18)),(.25,chip(.1))))
def forage():
    parts=[(at,band(noise(d),1500,8000)*np.sin(np.pi*t(d)/d)**1.5*a) for at,d,a in[(0,.12,.55),(.09,.1,.8),(.2,.15,.6),(.33,.09,.35)]]
    u=t(.12); snap=np.sin(2*np.pi*(700-1500*u)*u)*np.exp(-u*45)*.5
    return fade(mix(.55,*parts,(.27,snap)))
def sword():
    n=int(R*.3); u=np.arange(n)/n; x=noise(.3); out=np.zeros(n)
    # a moving band: three bands crossfaded low, high, low
    for c,w in((700,(1-u)**2),(2200,4*u*(1-u)),(1100,u**2)): out+=band(x,c*.6,c*1.6)*w
    out*=np.sin(np.pi*u)**1.6
    v=t(.25); shing=sum(a*np.sin(2*np.pi*f*v) for f,a in((3150,.1),(4720,.06)))*np.exp(-v*18)
    return fade(mix(.45,(0,out),(.13,shing)))
def dice():
    # a rattle of five knocks, then the die lands at .47, as its tumble ends (MISC-19); its own numbers, so the others stay as they are
    own=np.random.default_rng(153)
    def clack(a,f,d=.07):
        u=t(d); body=sum(g*np.sin(2*np.pi*f*r*u+p) for r,g,p in((1,.7,0),(1.63,.4,1),(2.41,.25,2)))*np.exp(-u*75)
        return a*fade(body+band(own.uniform(-1,1,int(R*d)),1800,7000)*np.exp(-u*170)*.75,.0005,.01)
    u=t(.12); thud=.9*np.sin(2*np.pi*185*u)*np.exp(-u*38)
    hits=((0,.35,1500),(.06,.45,1250),(.115,.35,1650),(.18,.5,1350),(.25,.4,1550),(.47,1,980))
    return fade(mix(.8,*[(at,clack(a,f)) for at,a,f in hits],(.47,thud),(.56,clack(.4,1120)),(.62,clack(.2,1200))),.0005)
for name,f in(('fishing',fish),('mining',mine),('foraging',forage),('sword',sword),('dice',dice)): save(name,f(),.7)
# --- music
N={'C':0,'D':2,'E':4,'F':5,'G':7,'A':9,'B':11}
def hz(n):
    m=re.match(r'([A-G])([#b]?)(\d)',n); return 440*2**((N[m[1]]+{'#':1,'b':-1,'':0}[m[2]]+12*(int(m[3])+1)-69)/12)
def pluck(f,d,bright=.5):
    P=R/f-.5; n=int(P); x=np.zeros(int(R*d)); x[:n]=low(rng.uniform(-1,1,n+400),1500+4500*bright)[400:]
    a=np.zeros(n+2); a[0]=1; g=.9965; a[n]=-g*(1-(P-n))*.5-g*.25; a[n+1]=-g*(P-n)*.5-g*.25
    return fade(lfilter([1],a,x),.002,.06)
def flute(f,d):
    u=t(d); vib=1+.004*np.sin(2*np.pi*5*u)*np.minimum(u/.35,1); p=2*np.pi*np.cumsum(f*vib)/R
    env=np.minimum(u/.05,1)*np.minimum((d-u)/.09,1)*(.8+.2*np.exp(-u*3))
    return (np.sin(p)+.22*np.sin(2*p)+.06*np.sin(3*p)+.02*low(noise(d),3000))*env
CH={'G':'G2 D3 G3 B3 D4','D':'D3 A3 D4 F#4 A4','Em':'E2 B2 E3 G3 B3','C':'C3 G3 C4 E4 G4','Am':'A2 E3 A3 C4 E4','F':'F2 C3 F3 A3 C4','Dm':'D3 A3 D4 F4 A4','Bb':'Bb2 F3 Bb3 D4 F4','C7':'C3 G3 Bb3 E4 G4'}
def song(name,bpm,beats,bars,tune,lead,backing,level):
    b=60/bpm; L=int(R*b*beats*len(bars)); out=np.zeros((L+3*R,2))
    def put(at,x,g,pan):
        i=int(R*at); m=min(len(x),len(out)-i); out[i:i+m,0]+=x[:m]*g*(1-pan)**.5; out[i:i+m,1]+=x[:m]*g*pan**.5
    for k,c in enumerate(bars): backing(put,k*beats*b,b,CH[c].split(),k)
    at=0
    for tok in tune.split():
        n,d=tok.split(':'); d=float(d)
        if n!='-': put(at*b,lead(hz(n),d*b*.96),level,.56)
        at+=d
    assert abs(at-beats*len(bars))<1e-6,(name,at,beats*len(bars))
    # a small warm echo, then the tail wraps to the start so it loops with no gap
    e=int(R*b*.75); w=out.copy(); w[e:]+=.18*out[:-e,::-1]; w[2*e:]+=.07*out[:-2*e]
    loop=w[:L].copy(); loop[:3*R]+=w[L:L+3*R]
    music=np.stack([low(loop[:,0],9000),low(loop[:,1],9000)],1)
    # An mp3 begins and ends with a little silence. Half a second of the loop goes on before and after it, and the game loops
    # exactly one length from inside (MUSIC in src/sound.ts), so where the silence falls doesn't matter.
    pad=R//2; save(name,np.concatenate([music[-pad:],music,music[:pad]]),.6,'96k'); print('loop',L/R)
A='B4:1 D5:1 B4:.5 A4:.5 G4:1  A4:1.5 B4:.5 A4:1 F#4:1  G4:1 B4:1 E5:1 D5:1  C5:1 B4:.5 A4:.5 G4:2  B4:1 D5:1 G5:1.5 F#5:.5  E5:1 D5:.5 C5:.5 E5:2  D5:1 C5:.5 B4:.5 A4:1 F#4:1  G4:3 -:1 '
B='E5:1.5 D5:.5 B4:2  C5:1 E5:1 D5:1 C5:1  B4:1.5 A4:.5 G4:2  A4:1 B4:1 A4:2  G4:.5 A4:.5 B4:1 E5:2  E5:1 D5:1 C5:1 E5:1  C5:1 B4:.5 A4:.5 E4:2  F#4:1 A4:1 D5:2 '
rest='-:4 '*8
def pick(put,at,b,n,k):
    for i,j in enumerate([0,2,3,1,4,2,3,1]): put(at+i*b/2+rng.uniform(0,.008),pluck(hz(n[j]),1.6,.35),.34 if i else .5,.36+.05*(i%3))
a=['G','D','Em','C','G','C','D','G']; bb=['Em','C','G','D','Em','C','Am','D']
song('peach-porch',88,4,a+a+bb+a+a,A+A+B+rest+A,flute,pick,.2)
