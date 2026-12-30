"""Local HTTP contract tests. Run from repository root with a compiled C engine."""
import json
import subprocess
import time
from urllib.request import Request, urlopen
from urllib.error import HTTPError, URLError

def request(payload, expected=200):
    req = Request("http://127.0.0.1:3000/api/solve",
                  headers={"Content-Type": "application/json"},
                  data=json.dumps(payload).encode() if payload is not None else None)
    try:
        with urlopen(req, timeout=5) as response:
            assert response.status == expected
            return json.load(response)
    except HTTPError as err:
        assert err.code == expected, err

server = subprocess.Popen(["node", "server.js"])
try:
    for attempt in range(50):
        try:
            request(None, 405)
            break
        except URLError:
            time.sleep(0.1)
    assert server.poll() is None
    for invalid in [[], {}, [0]*65, [3,0]+[0]*64, [0,256]+[0]*64,
                    [0,0,3,4]+[0]*62, [0,0,5,1,1,2]+[0]*60, [0.5]*66]:
        request(invalid, 400)
    assert request({"search":"ar"})["mask"] == 76
    assert request({"search":"zz"})["mask"] == 0
    swap = request([0,0,1,1,1,0,0,0,0,0,1,0,1,1,0,0,0,0]+[0]*48)
    assert [m["flow"] for m in swap["comparison"]] == [1,1,2]
    assert swap["moves"] == 2
    assert any(len(p)>5 for p in swap["paths"])
    demand = [500,500]*32
    assert request([0,0]+demand)["flow"] == 4000
    assert request([0,255]+demand)["miss"] == [0,4000]
    assert request([0,0]+[0]*64)["manifest"] == []
    print("HTTP contract and boundary tests passed")
finally:
    server.terminate()
    server.wait()
