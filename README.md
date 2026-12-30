# DBX | Examination recovery

A classroom allocation simulator with three C17 solvers. Uses synthetic locations, aggregate demand and two seat classes. No individual student data or accounts are required.

## Start locally
On Linux or Windows 11 with Ubuntu in WSL, install GCC, libc development files and Node.js 20 or newer. Open a terminal in the extracted DBX folder.

    sh build.sh
    node server.js

Open http://127.0.0.1:3000 in your browser. Stop with Ctrl+C. No npm dependencies are needed.

## Demonstrate
1. Start with R2 closed. All 480 requests fit after 60 moves. Click another room to simulate a shortage.
2. Open Compare. Leave all three methods on or uncheck one. Load Seat swap. A standard student starts in the only step-free seat. Both greedy methods keep that assignment. DBX can swap both students to seat everyone.
3. Load Distance test. First fit picks R1 for 15 students from R4. Nearest and DBX use R3. Compare the estimated total metres. Runtime is the median of 21 fresh runs per strategy using the monotonic clock, excluding graph construction. Fixed order and system noise limit microbenchmark precision.
4. Inspect Engine for final DBX counters. Export CSV includes all methods, inputs for the active session and final DBX transfers. Save scenario retains the last 30 input sets locally in this browser. Restoring reruns the solvers.

## Architecture
- public/ contains the map, comparison charts, input form, browser storage and CSV export.
- server.js serves the local site. api/solve.js validates POST requests and passes only integers to the compiled C executable. vercel.json is a proposed Linux build configuration, pending hosted verification.
- engine/main.c builds a 34-vertex residual network and uses shortest augmenting paths with vertex potentials. It maximizes seated count, minimizes moves, then minimizes aggregate estimated distance. The move penalty exceeds 4000 times the largest distance per person.
- engine/heap.h implements Fibonacci heap consolidation and cascading cuts. engine/schedule.h implements a left-leaning red-black interval tree for closures, a five-level skip list for session counts and persistent capacity sums. engine/compare.h resets the same graph for each method.
- POST /api/solve accepts a JSON integer array of length 66. Start with session 0..2 and closure mask 0..255 (bit zero closes R1), then eight groups of capacity, step-free capacity and three pairs of total demand and step-free demand. Values are 0..500. Subcounts cannot exceed totals. Output includes comparison, rooms and routes. Room indices start at zero.

## Verification
Run from the project root after compiling. Install Python 3.12 and NetworkX 3.7 for reference checks.

    python3 tests/verify.py
    python3 tests/demo.py

For browser smoke tests install Python Playwright and its Chromium browser. Run python3 tests/browser.py while the local server is active. CHROME optionally points to a local Chromium executable.

## Boundaries
The three methods are implementations inside DBX. They are not benchmarks of third-party products. Greedy methods preserve local assignments and process step-free requests first within each pass. DBX enforces compatibility but does not prioritize a group during shortages. Require human review before any operational use. Distances use synthetic Manhattan coordinates, not verified accessible routes. Capacity snapshots last one request. This is a single-session prototype, without a shared database, authentication or multi-user edits.

## Search and recovery diagnostics
Type 'ar' in the room register to find Cedar, Deodar and Gulmohar. The C generalized suffix tree indexes room IDs and names with naive insertion and compressed edges. In Engine, step through augmenting paths. The final unreachable sink certifies a minimum cut. The verifier checks its capacity against the independent maximum flow in all 300 cases.

## Vercel
Use the repository root with the Other preset and the checked-in vercel.json. The hosted build tries GCC, then checks the source and fallback binary hashes before using the included static x86-64 Linux build. To refresh it after source changes, run:

    sh build.sh
    cp engine/dbx release/dbx-linux-x64
    strip release/dbx-linux-x64
    sha256sum engine/*.[ch] build.sh release/dbx-linux-x64 > release/sources.sha256

Test the hosted API by loading Seat swap and confirming DBX seats both students. No database or credentials are needed for local simulation.

## Windows 11
With Ubuntu on WSL and Node.js 20+ installed inside Ubuntu, launch Start-DBX.cmd from the extracted folder. GCC is preferred. A verified Linux x86-64 fallback is included. Open the local URL printed in the terminal. Stop with Ctrl+C. The Windows launcher has not been tested on Windows.

## Use your own aggregate data
Under Room register, choose Data files. Download the current inputs or start with [examples/closure.csv](examples/closure.csv). Keep the header, plain numeric fields and one row per room R1–R8. Session is 1, 2 or 3 on every row. Closed is 0 or 1 and applies to every session. All counts are whole numbers from 0 to 500. Step-free seats and requests are included in their respective totals. Import replaces the current inputs. Save a scenario first to restore it later.

Seat plan expands the final C flow into distinct anonymous request and seat ranges. Download seat list emits one row per request including those unplaced. These IDs are synthetic within a session. They do not identify a student or a physical desk. A different input can change the IDs. Export CSV in the header produces an analysis report, not an input file.

## Release checks
Run npm test with Python 3.12 and networkx==3.7 installed. The randomized suite independently checks assignment costs, conservation, step-free eligibility, minimum cut, uniqueness and capacity. The HTTP suite checks malformed requests and boundaries. The browser suite also tests search, comparison, scenario restore, CSV round-trip, seat export and narrow layout. The workflow runs these checks on pushes and pull requests.

## Screens
![Workspace](screenshots/main.png)
![Comparison](screenshots/compare.png)
![Engine replay](screenshots/engine.png)
![Seat plan](screenshots/seats.png)
