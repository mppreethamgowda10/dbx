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
