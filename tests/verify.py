"""Independent NetworkX network simplex reference."""
import random, subprocess, json, networkx as nx
random.seed(54)
def check(slot,mask,rows):
 data=[slot,mask]+sum(rows,[])
 out=json.loads(subprocess.check_output(['engine/dbx'],input=' '.join(map(str,data)).encode()))
 G=nx.DiGraph()
 x=[118,338,557,765]*2
 for i,r in enumerate(rows):
  d,a=r[2+2*slot:4+2*slot]
  for k in range(2):
   G.add_edge('s',(i,k),capacity=[d-a,a][k],weight=0)
   G.add_edge((i,k,1),'t',capacity=0 if mask>>i&1 else [r[0]-r[1],r[1]][k],weight=0)
   for j in range(8):
    for z in range(k,2):
     G.add_edge((i,k),(j,z,1),capacity=500,weight=2000000*(i!=j)+(abs(x[i]-x[j])+210*(i//4!=j//4))//2)
 f=nx.max_flow_min_cost(G,'s','t')
 assert out['flow']==sum(f['s'].values())
 assert nx.cost_of_flow(G,f)==out['moves']*2000000+out['walk']
 requests=set()
 seats=set()
 for u,start,v,pos,count in out['manifest']:
  assert count>0
  for offset in range(count):
   request=(u,start+offset)
   assert request not in requests
   requests.add(request)
   if v==-1:continue
   assert not (mask>>(v//2)&1)
   assert u%2<=v%2
   seat=(v,pos+offset)
   c,a=rows[v//2][:2]
   assert 1<=seat[1]<=[c-a,a][v%2]
   assert seat not in seats
   seats.add(seat)
 assert len(seats)==out['flow']
 expected=set()
 for i,row in enumerate(rows):
  d,a=row[2+2*slot:4+2*slot]
  for k,n in enumerate([d-a,a]):
   expected.update((2*i+k,num) for num in range(1,n+1))
 assert requests==expected
 for item in out["comparison"]:
  assert item["flow"]<=out["flow"] and item["moves"]<=item["flow"] and item["us"]>=0
  if item["flow"]==out["flow"]: assert (item["moves"],item["walk"]) >= (out["moves"],out["walk"])
 assert all(out[k]==out["comparison"][2][k] for k in ["flow","moves","walk"])
 assert out['flow']==sum(r[0] for r in out['rooms'])
 assert out['moves']==sum(r[2] for r in out['routes'])
 assert sum(p[0] for p in out["paths"])==out["flow"]==out["cut"]["bound"]
 assert out["cut"]["demand"]-out["cut"]["available"]==out["demand"]-out["flow"]
 assert out['events']==[sum(r[2+t*2] for r in rows) for t in range(3)]
 assert sum(out['miss'])+out['flow']==out['demand']
 assert out['versions'][1]==sum(r[0] for i,r in enumerate(rows) if not mask>>i&1)-out['flow']
for n in range(300):
 rows=[]
 for _ in range(8):
  row=[]
  for t in range(4):
   c=random.randint(0,500);row.extend([c,random.randint(0,c)])
  rows.append(row)
 check(n%3,n%256,rows)
print('300 cases passed')

# A room without compatible capacity cannot seat a step-free request.
# Opening a remote accessible room increases flow even at the cost of moves.
scenario=[[1,0,2,1,0,0,0,0]]+[[0]*8 for _ in range(7)]
check(0,0,scenario)
scenario[7][:2]=[1,1]
check(0,0,scenario)
check(0,255,scenario)
check(0,0,[[0]*8 for _ in range(8)])
print("Four capacity, accessibility and outage boundaries passed")
