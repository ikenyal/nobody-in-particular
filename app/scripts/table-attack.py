# 人数の表から、伏せた組（5人未満）の人数を割り出せるかを、線形計画で攻撃して確かめる。
# python3 scripts/table-attack.py（scipy が要る）。攻撃する側は、表・全体の人数・「5人未満は伏せる」規則を知っているとする。
# pinned：1つの値に決まった組の数（0 であるべき）。known>=1：少なくとも1人いると分かる組の数。
# 組織図は migrations/20261214170000 と同じ規則。入れ替えたら R を変えて、もう一度流す。
import itertools,numpy as np
from scipy.optimize import linprog
D,I,H,T=range(4),range(3),range(2),range(2)
R=[(g%4,(g//4)%3,0 if g//12<2 else 1,0 if g//12 in(1,2,3) else 1) for g in range(120)]
base=list(itertools.product(D,I,H,T))
Q=list(itertools.product([None,*D],[None,*I],[None,*H],[None,*T]))
m=lambda q,r:all(a is None or a==b for a,b in zip(q,r))
n={q:sum(m(q,r) for r in R) for q in Q}
row={q:np.array([1. if m(q,b) else 0. for b in base]) for q in Q}
def attack(name,pub):
    A=[];b=[]
    for q in Q:
        lo,hi=pub(q,n[q]); A+= [row[q],-row[q]]; b+=[hi,-lo]
    A=np.array(A);b=np.array(b)
    small=[q for q in Q if n[q]<5]; pinned=0; under={} ; one=0
    for q in small:
        lo=linprog(row[q],A_ub=A,b_ub=b,bounds=(0,None),method='highs').fun; hi=-linprog(-row[q],A_ub=A,b_ub=b,bounds=(0,None),method='highs').fun
        lo=int(np.ceil(lo-1e-6));hi=int(np.floor(hi+1e-6)); pinned+=lo==hi; one+= lo>=1; under[(lo,hi)]=under.get((lo,hi),0)+1
    print(name,'hidden',len(small),'pinned',pinned,'known>=1',one,under)
def band(edges,zero):
    def f(q,x):
        if x==120:return 120,120
        if x<5:return (0,4) if zero or x==0 else (1,4)
        i=max(i for i,e in enumerate(edges) if x>=e); return edges[i],(edges[i+1]-1 if i+1<len(edges) else 120)
    return f
attack('before (exact, null under 5)', lambda q, x: (x, x) if x >= 5 or x == 0 else (1, 4))
attack('exact, rows under 5 omitted', lambda q, x: (x, x) if x >= 5 else (0, 4))
attack('now (bands 5/20/60, rows under 5 omitted)', band([5, 20, 60], True))
