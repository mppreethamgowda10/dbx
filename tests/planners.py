"""Compare each native planner with a direct reference model."""

import random, json, subprocess

rng = random.Random(624)


def run(mode, values):
    return json.loads(
        subprocess.check_output(
            ["engine/dbx", mode], input=" ".join(map(str, values)).encode()
        )
    )


for _ in range(100):
    m = rng.randint(1, 16)
    sizes = [rng.randint(1, 999) for _ in range(rng.randint(1, 32))]
    trips = [[*sorted(rng.sample(range(1, 9), 2)), rng.randint(1, 8)] for j in sizes]
    rail = run("rail", [m, len(trips), *sum(trips, [])])
    busy = set()
    for (a, b, g), row in zip(trips, rail["rows"]):
        assigned = 0
        for pos in range(1, m - g + 2):
            span = {(seat, leg) for seat in range(pos, pos + g) for leg in range(a, b)}
            if not span & busy:
                busy.update(span)
                assigned = pos
                break
        assert row == [a, b, g, assigned]
print("100 rail cases passed")

import subprocess, json
for first in range(1,17):
    for last in range(first,17):
        args = [first,last,(first*last)%101,*range(1,17)]
        trace = json.loads(subprocess.check_output(
            ['engine/dbx','range'],input=' '.join(map(str,args)),text=True))
        assert trace['sum']==sum(range(first,last+1))
        assert sum(trace['tree'][i] for i in trace['path'])==trace['sum']
print('136 range traces passed')

# The first passenger leaves at station 4. The seat is reusable from 4,
# but not from 3. Removing the earlier booking promotes the blocked group.
def allocate(trips):
    return [r[-1] for r in run("rail", [2,len(trips),*sum(trips,[])])["rows"]]

trips = [[1,4,2],[3,6,2],[4,8,2]]
assert allocate(trips)==[1,0,1]
assert allocate(trips[1:])==[1,0]  # later assignment changes under ID priority
assert allocate([[1,8,3]])==[0]
assert allocate([[1,2,1],[2,3,1],[1,3,1]])==[1,1,2]
print("Rail cancellation, overlap and reuse passed")

# Protected cancellation: the surviving confirmed passenger keeps seats 1-2.
assert run("coach",[2,2,1,3,6,2,0,4,8,2,1])["rows"]==[[3,6,2,0],[4,8,2,1]]
assert run("coach",[2,1,1,3,6,2,0])["rows"][0][-1]==1
# The middle two seats are free, but they belong to different coaches.
assert run("coach",[2,3,2,1,8,1,1,1,8,1,4,1,8,2,0])["rows"][-1][-1]==0
for invalid in [[2,2,1,1,8,1,1,2,5,1,1],[2,1,2,1,8,2,2]]:
    assert subprocess.run(["engine/dbx","coach"],input=" ".join(map(str,invalid)),text=True).returncode==2
for _ in range(100):
    width=rng.randint(1,24)
    coaches=rng.randint(1,4)
    trips=[[*sorted(rng.sample(range(1,9),2)),rng.randint(1,width),0] for _ in range(32)]
    def plan(records):
        return run("coach",[width,len(records),coaches,*sum(records,[])])["rows"]
    original=plan(trips)
    del original[rng.randrange(len(original))]
    busy=set()
    for a,b,g,k in original:
        if k: busy.update((s,l) for s in range(k,k+g) for l in range(a,b))
    for (a,b,g,k),actual in zip(original,plan(original)):
        if not k:
            for s in range(1,width*coaches-g+2):
                if (s-1)%width+g>width: continue
                span={(u,l) for u in range(s,s+g) for l in range(a,b)}
                if not span&busy:
                    k=s
                    busy.update(span)
                    break
        assert actual==[a,b,g,k]
print("100 protected multi-coach cancellations and conflict boundaries passed")
