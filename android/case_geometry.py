"""Cube case thumbnails and theoretical occurrence probabilities.
Geometry adapted from Khûbe packages/core/src/cube.ts (MIT).
The display frame is yellow up, green front. All calculations use sticker states.
"""
from itertools import product

FACES = "URFDLB"
NORMALS = dict(zip(FACES, [(0,1,0),(1,0,0),(0,0,1),(0,-1,0),(-1,0,0),(0,0,-1)]))
SPEC = {
    "U":(1,(1,),-1),"D":(1,(-1,),1),"R":(0,(1,),-1),"L":(0,(-1,),1),
    "F":(2,(1,),-1),"B":(2,(-1,),1),"M":(0,(0,),1),"E":(1,(0,),1),"S":(2,(0,),-1),
    "x":(0,(-1,0,1),-1),"y":(1,(-1,0,1),-1),"z":(2,(-1,0,1),-1),
    "Rw":(0,(0,1),-1),"Lw":(0,(-1,0),1),"Uw":(1,(0,1),-1),
    "Dw":(1,(-1,0),1),"Fw":(2,(0,1),-1),"Bw":(2,(-1,0),1)
}
def position(f,r,c):
    a,b=c-1,1-r
    return {"U":(a,1,-b),"D":(a,-1,b),"F":(a,b,1),"B":(-a,b,-1),
            "R":(1,b,-a),"L":(-1,b,a)}[f]
SOLVED = tuple((f,position(f,r,c),NORMALS[f]) for f,r,c in product(FACES,range(3),range(3)))
def rotate(v,a,d):
    x,y,z=v
    return [(x,-d*z,d*y),(d*z,y,-d*x),(-d*y,d*x,z)][a]
def move(state,m):
    b=m.rstrip("2'")
    if b in "urfdlb" and len(b)==1:
        b=b.upper()+"w"
    a,layers,d=SPEC[b]
    d*= -1 if m.endswith("'") else 1
    out=[]
    for color,p,n in state:
        if p[a] in layers:
            for _ in range(2 if m.endswith("2") else 1):
                p,n=rotate(p,a,d),rotate(n,a,d)
        out.append((color,p,n))
    return tuple(out)
def normalize_centers(state):
    by_normal={n:f for f,n in NORMALS.items()}
    mapping={c:by_normal[n] for c,p,n in state if sum(x!=0 for x in p)==1}
    return tuple((mapping[c],p,n) for c,p,n in state)
def physical_notation(alg):
    """Keep the original centre frame while converting rotations/wide/slice moves."""
    frame=SOLVED
    out=[]
    opposite=dict(zip("URFDLB","DLBURF"))
    by_normal={n:f for f,n in NORMALS.items()}
    for m in alg.replace("’","'").split():
        b=m.rstrip("2'")
        if b in "urfdlb" and len(b)==1:
            b=b.upper()+"w"
        suffix=m[len(m.rstrip("2'")):]
        neg="2" if suffix=="2" else "" if suffix=="'" else "'"
        centers={by_normal[n]:c for c,p,n in frame if sum(x!=0 for x in p)==1}
        def put(f,s=suffix):
            out.append(centers[f]+s)
        if b.endswith("w"): put(opposite[b[0]])
        elif b=="M": put("R"); put("L",neg)
        elif b=="E": put("U"); put("D",neg)
        elif b=="S": put("F",neg); put("B")
        elif b in FACES: put(b)
        frame=move(frame,m)
    return out

def inverse_moves(moves):
    return [m[:-1] if m.endswith("'") else m if m.endswith("2") else m+"'" for m in reversed(moves)]

def setup(alg):
    state=SOLVED
    for m in reversed(alg.replace("’","'").split()):
        m=m[:-1] if m.endswith("'") else m if m.endswith("2") else m+"'"
        state=move(state,m)
    return normalize_centers(state)
def signature(state,oll=False):
    return tuple(sorted((p,n,c) for c,p,n in state if not oll or c=="U"))
def orbit(state,oll):
    keys=set()
    for a in ("","U","U2","U'"):
        t=move(state,a) if a else state
        for b in (("",) if oll else ("","y","y2","y'")):
            u=normalize_centers(move(t,b)) if b else t
            keys.add(signature(u,oll))
    return keys
def facelets(state):
    index={(p,n):c for c,p,n in state}
    return "".join(index[position(f,r,c),NORMALS[f]] for f,r,c in product(FACES,range(3),range(3)))
def enrich(cases):
    seen={"OLL":set(),"PLL":set()}
    sums={"OLL":0,"PLL":0}
    for case in cases:
        state=setup(case["algorithm"])
        case["facelets"]=facelets(state)
        moves=inverse_moves(physical_notation(case["algorithm"]))
        physical=SOLVED
        for m in moves: physical=move(physical,m)
        if signature(physical)!=signature(state):
            raise ValueError("Setup frame mismatch: "+case["id"])
        case["setup"]=" ".join(moves)
        family=case["family"]
        if family in seen:
            keys=orbit(state,family=="OLL")
            if seen[family].intersection(keys):
                raise ValueError("Duplicate probability orbit: "+case["id"])
            seen[family].update(keys)
            sums[family]+=len(keys)
            case["probability"]=len(keys)/(216 if family=="OLL" else 288)
    # Skip OLL = 1/216; skip PLL = 4/288 (including AUF).
    if sums!={"OLL":215,"PLL":284}:
        raise ValueError("Incomplete last-layer coverage: "+str(sums))
    return cases
