import subprocess,json,time,statistics
rows=[[60,6,55,4],[60,6,60,6],[80,8,65,6],[100,10,70,7],[60,6,50,3],[60,6,60,3],[60,6,60,4],[60,6,60,4]]
for mask in [0,2,6,255]:
 data=' '.join(map(str,[0,mask]+sum([r+[0]*4 for r in rows],[]))).encode()
 elapsed=[]
 for _ in range(101):
  start=time.perf_counter_ns()
  s=subprocess.check_output(['engine/dbx'],input=data)
  elapsed.append((time.perf_counter_ns()-start)/1000)
 print(mask,s.decode(),statistics.median(elapsed[1:]),sorted(elapsed[1:])[94])
