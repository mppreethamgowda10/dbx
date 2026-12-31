# DBX · C17 database workbench

See the [Part B audit, pseudocode and measurements](audit/README.md) for implementation evidence.

DBX opens on **Database overview**. Use the SQL editor, table browser, index visualizations, Advanced Lab, history, performance measurements and storage inspector independently. The **Applications** section has two separate tools. Neither creates sample records until you choose to run it.

![Database overview](screenshots/overview.png)

## Run the integrated project

Use Linux or WSL with Node.js 22.12+, npm and a C17 compiler with static libc. From the repository root run

```sh
sh hosted.sh
node server.js
```

Open http://127.0.0.1:3000/ in your browser. The build installs locked frontend dependencies and builds the native solver and browser UI. On x86-64 Linux a checksum-verified binary is available if static linking fails. For Vercel use the repository root, Other preset, build command `sh hosted.sh` and output directory `public`. The root vercel.json includes the solver with the API function.

## Database architecture

The supplied DBX project lives in [studio](studio/). The [original archive](originals/DBX-master.zip) retains the exact source before integration. All 77 file paths are present under studio. The workbench uses the supplied C17 engine compiled to WebAssembly in a worker. IndexedDB persists each browser's workspace. Use Data Structures to inspect B+ trees, hash chains, tries, skip lists, Bloom filters, LRU and top-K heaps. Advanced Lab covers join planning, transaction visibility and page recovery.

The original standalone server, C-only program, historical C++ sources, tests, reports and deployment notes remain in studio. Those notes refer to the standalone version. Use the root commands above to include both applications.

## Applications

Both tools query their own table in ID order. The browser submits numeric planning inputs to /api/solve. Node validates and transports requests to a native C process. Saving creates a separate timestamped SQL table. Rerun after editing input data. Saved snapshots do not track later edits. The integrated browser uses one IndexedDB write for schema and all rows. The standalone server inserts all rows in one statement after creating the schema.

### Train reservations

Choose **Create sample & run**. TrainRequests holds ID, BoardAt, LeaveAt and PartySize. Stations 1–8 run from KSR Bengaluru to Mysuru. Change the coach size or edit a trip in Tables, then run again. The C allocator checks occupancy bitmaps across each leg and picks the first available contiguous seat block. A seat can be reused at the stop where a passenger leaves. Inspect the occupancy grid and save the result to Tickets followed by a timestamp. FirstSeat 0 represents a waitlisted group. This simulation supports 1–32 requests and 1–24 seats per coach. It does not issue real tickets or guarantee globally maximal occupancy.

![Train reservations](screenshots/Train.png)

### Exam recovery

ExamRooms holds eight room IDs from 1 to 8, capacity, step-free capacity, demand, accessible seating demand and a closure flag. Change Closed between 0 and 1 to simulate room loss. The native min-cost flow solver uses a Fibonacci heap to find reassignment paths. Compare first fit, nearest room and optimized placement in **Compare & replay**. Save a Seating snapshot to inspect results in SQL. Demand and capacity are limited to 500 per room.

![Exam recovery](screenshots/Exam.png)

## Verification

Install Python 3, networkx and Playwright with Chromium. Run npm test from the root for solver and HTTP checks. With the built site running, run python3 tests/browser.py and python3 tests/suite.py. In studio run npm run test:wasm and npm run test:ui for the supplied engine and interface tests.

## Live demonstration · Which index wins?

Open Index lab from Overview. Ask the audience which method wins for IDs 1–14. Replay the C trace to see the three disjoint sums 18 + 45 + 91 = 154. Switch from Read only to Mixed to Write heavy. Prefix sums, the segment tree and the scan win respectively. Ask someone to narrow the interval to one record and explain the new outcome.

The lab runs on 16 editable sample values, separate from saved SQL data. Each trial compares 100 operations on prebuilt structures using aggregate cell accesses. A point increment reads and writes every affected cell. A scan has one cell to update, a tree has five and prefix sums must update the whole affected suffix. These counts do not predict elapsed time. Use Performance for timed benchmarks.

## Working with application plans

Both applications are planning simulations. Choose a session or service label and date. Run from the DBX table or create the sample on first use. Changes in the planner are independent of the input table. Save a named plan before navigating away. Saved plans use localStorage for the current browser and origin. Restoring them reruns the solver. Clearing site data removes them. Save result table writes the numeric output to DBX, while Export CSV includes the input and results. Print report prints the displayed view, including any active filters.

Railway planning supports one to four equal-sized coaches per plan. Start empty or use sample requests, add or edit a group, inspect station segments and filter the waiting list. Cancellation keeps confirmed seats and refills gaps in request order. Changing coach dimensions or reloading the source replans all requests. The waiting list shows whether insufficient through seats or fragmentation prevents an assignment. No transport provider is connected.

Examination planning uses eight fixed sites. Edit capacity, demand and access requirements or close and reopen halls. Transfers show group counts, step-free requirements and distances. Unplaced counts refer to the original room. These are group allocations, not individual student assignments. Compare & replay opens the detailed recovery view.

Undo retains up to 20 changes in the open plan. Opening another plan or reloading from the source starts a fresh undo history.
