# DBX Part B engineering audit

Baseline [5cbe7b4](https://github.com/mppreethamgowda10/dbx/tree/5cbe7b4da4d4a6e3d4f04eecfc45c61ceb3b9e99). The supplied workbench already had numeric B+ splits, leaf links, a skip list, chained hash buckets, a Bloom filter, a text trie, MVCC and WAL tests. The C planner already had Fibonacci heap flow optimization and one-coach bitmap allocation. The audit found no failing split case, but no in-place index deletion, no comparable three-way point benchmark, a booking displacement counterexample, and separate durable writes per result row.

## Architecture and scope

The browser runs the existing C17 WebAssembly database in a worker. A separate native C process behind /api/solve handles the planning algorithms. SQL materializes a visible set of rows and builds indexes for that snapshot. SQL DELETE uses row versions. The native build now compiles [mutable.c](../studio/c-only/mutable.c) in place of indexes.c, which it includes to share private node layouts. It validates numeric index builds and exposes dbx_index_remove for a caller retaining a snapshot. Keep the input row array alive and unchanged. This API removes a stable row offset from the indexes only. It does not rewrite stored records. The shipped WebAssembly binary still uses snapshot rebuilding. The deletion test exercises the native API directly.

## B+ algorithm

Order 8 means at most seven separators and eight child pointers. Every non-root leaf holds 4–7 entries. An internal node below the root has 4–8 children. A separator equals the minimum key in its right subtree.

```text
INSERT(key, row)
    descend right on equality, insert into sorted leaf
    on eight leaf keys split 4 + 4 and splice the leaf chain
    return the right minimum to the parent
    on internal overflow promote key 4 and split children 5 + 4
    if root splits, install a parent with two children

RANGE(lo, hi)
    descend left on equal separators to include duplicate keys
    follow leaf links, emit IDs between the bounds, stop above hi

REMOVE(key, row)
    locate the exact pair, checking adjacent equal-key subtrees
    erase the slot and return up the path
    if occupancy falls below four, pool with a neighbouring sibling
        if at least eight entries or children remain, redistribute evenly
        otherwise merge, bypass the freed leaf and remove its parent slot
    recompute separators, contract an empty internal root
    unlink skip-list or trie entry and hash chain entry
    retain shared Bloom bits to avoid false negatives
```

Validation checks occupancy, depth, key order, separators, next links, last-leaf termination and node, leaf and record counts. Tests intentionally corrupt a separator and a leaf link. A nine-record case forces redistribution followed by root contraction. Randomized comparisons check row identity as well as count.

| Operation | Time | Additional storage |
|---|---|---|
| B+ insert, exact, range with k outputs | O(log n), O(log n), O(log n + k) for fixed order | O(n) tree, O(k) output |
| B+ repair | O(log² n) for unique keys due to repeated minimum walks. With many equal keys locating the exact ID can scan O(n) | O(log n) stack |
| Index validation | O(n) | O(log n) stack |
| Skip traversal and unlink | Expected logarithmic with adequate levels. This implementation caps levels at eight, so worst case O(n) | O(n) |
| Trie insert / delete / prefix | O(L) for bounded byte alphabet, plus visited subtree and outputs for prefix, plus terminal duplicate scan for delete | O(total indexed bytes + IDs) |
| Hash and Bloom | Expected O(1) hash probe for fixed-width keys, O(n) collisions. Three Bloom probes | O(n) hash arrays, 8192 Bloom bits |
| LRU result cache | O(24) slot scan plus result copying | 24 cached result sets |
| Range lab | O(n) build, O(log n) point update and sum | O(n) |
| Fibonacci heap | Insert and decrease amortized O(1), extraction O(V) in this implementation because its consolidation array scans V slots | O(V) |
| Train planner | O(requests × total seats) for seven legs | O(seats + requests) |
| Exam recovery | Per augmentation O(V² + E) amortized with matrix scans and fixed-size bucket clearing | O(V²) |

The surrounding SQL snapshot build, full validation, storage and serialization are separate costs. The aggregate lab counts cell accesses rather than timing them.

## Reproducible native point benchmark

Run from the project root on Linux with a C17 compiler. Allow at least 300 MB of free memory.

```sh
sh audit/bench.sh > /tmp/dbx.csv
python3 -m pip install networkx
sh audit/check.sh
npm test
```

[Raw measurements](results.csv) from Linux x86-64, GCC 14.2.0, -O2. Each size uses a shuffled set of unique numeric keys and 512 deterministic probes, 75% hits. Verify every returned row ID against the known permutation, then take the median of seven monotonic-clock batch durations divided by 512. Timings include counters. The benchmark reads the actual C structures with instrumented unique-key probes. It skips SQL, result allocation, caches, index construction and Bloom rejection. At 100,000 rows it operates directly on materialized C rows, outside the 20,000-row SQL limit.

| Records | Scan ns/query | Hash ns/query | B+ ns/query |
|---:|---:|---:|---:|
|100|37.01|145.26|16.02|
|1,000|342.76|158.99|20.42|
|10,000|12520.03|162.18|24.29|
|100,000|163210.25|172.70|29.69|

Comparisons count numeric key tests. Visits count B+ nodes or hash chain entries. A scan visits zero index nodes, and an empty bucket has zero chain entries. Memory is allocated payload from actual bucket and link lengths or node counts times sizeof, excluding allocator overhead, metadata and unrelated indexes. The common 100,000-row allocation is 252,000,000 bytes. Scan adds zero bytes, hash adds 1,448,576 and B+ adds 5,153,760. The hash function formats the numeric value as text. Its cost and the repeated warm query set help explain why fewer comparisons did not guarantee lower latency. Times vary by host.

## Reliability and test evidence

[Sanitizer run](test-output.txt) includes 795 database assertions, 512 tree build prefixes, 9,216 deletions against a scan, trie duplicate and shared-prefix removal, 6,800 heap extractions including reinsertion, 136 ranges, two sets of 100 rail cases and 304 exam cases. Bloom admitted 334 of 10,000 absent keys with 1,024 present. Exact verification removed all false positives. Cache tests touch the oldest resident, force eviction and check which key survives. AddressSanitizer and UndefinedBehaviorSanitizer ran locally with ASAN_OPTIONS=detect_leaks=0 because the host tracer prevents LeakSanitizer startup. CI runs without this local override.

Railway cancellation reserves surviving confirmed intervals first, rejects overlapping reservations or groups crossing coaches, then scans each coach for the first contiguous compatible block for waiting groups in ID order. Global seat IDs are one-based, zero means waiting. The original rail command remains a stateless one-coach baseline. The integrated app uses coach mode and saves dimensions and seat starts with local plans.

Exam priority is maximum seated, then fewest moves, then minimum total walking distance. Step-free access is a hard compatibility constraint. No extra priority among equally eligible people is assumed. NetworkX independently checks the objective. Tests include zero demand, no accessible capacity, a remote compatible seat and all halls closed.

Browser plans now serialize CREATE and one multi-row INSERT, restore the previous C files on SQL failure and commit a single IndexedDB image. Active transactions block this operation. Standalone Node uses a separate schema operation and one atomic row statement, so an empty schema may remain after an insert failure. The Playwright suite injects a duplicate key, reloads and retries the same table name. It also exercises both plans, changing coach counts, saved state and replay. See [CI steps](../.github/workflows/verify.yml).

## Contribution record

The new code in this revision was prepared with Codex assistance. It adds native deletion and validation, measurements, regression tests, protected multi-coach allocation, heap reuse and browser write batching. The original workbench and existing solvers are separate contributions. For an individual report, document only edits, test runs and analysis you personally performed. Use the commit history and your own rerun CSV as evidence.
