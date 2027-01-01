const $ = (id) => document.getElementById(id);
const names = [
  "Ashoka",
  "Banyan",
  "Cedar",
  "Deodar",
  "Elm",
  "Fig",
  "Gulmohar",
  "Honge",
];
const methods = ["First fit", "Nearest room", "DBX optimal"];
const desc = [
  "Keep local assignments, then use the first eligible room in ID order.",
  "Keep local assignments, then choose the closest eligible destination for each remaining group.",
  "Revisit earlier decisions using residual edges. Maximize seating, then minimize moves, then distance.",
];
const tabs = ["Workspace", "Compare", "Engine", "History", "Seat plan"];
const base = [
  [60, 6, 55, 4],
  [60, 6, 60, 6],
  [80, 8, 65, 6],
  [100, 10, 70, 7],
  [60, 6, 50, 3],
  [60, 6, 60, 3],
  [60, 6, 60, 4],
  [60, 6, 60, 4],
].map(([c, a, d, s], i) => [c, a, d, s, c - 12, i % 4, c - 22, 3]);
const presets = [
  "Single closure",
  "Two closures",
  "Distance test",
  "Seat swap",
  "No closures",
  "Full shutdown",
];
let rows = structuredClone(base),
  slot = 0,
  mask = 2,
  page = location.hash === "#compare" ? 1 : 0,
  r,
  seq = 0,
  saved = readHistory(),
  selected = [true, true, true];
const closed = (i) => Boolean(mask & (1 << i)),
  id = (i) => "R" + (i + 1),
  fmt = (n) => n.toLocaleString("en-US"),
  time = () => $("slot").selectedOptions[0].text.split(" ·")[0];
const stat = (label, n, u = "") =>
  `<div class="stat"><small>${label}</small><div class="num">${n} <span>${u}</span></div></div>`;
function preset(k) {
  graphOrigin = -1;
  rows = structuredClone(base);
  slot = 0;
  mask = [2, 6, 8, 0, 0, 255][k];
  if (k === 2) {
    rows[3][2] = 15;
    rows[3][3] = 0;
    rows[0][2] = 30;
  }
  if (k === 3)
    rows = rows.map((_, i) => [
      i < 2 ? 1 : 0,
      i === 0 ? 1 : 0,
      i < 2 ? 1 : 0,
      i === 1 ? 1 : 0,
      0,
      0,
      0,
      0,
    ]);
  solve();
}
async function solve() {
  const ticket = ++seq;
  $("slot").value = slot;
  $("nav").inert = true;
  $("view").inert = true;
  $("export").disabled = true;
  $("status").textContent = "";
  try {
    const res = await fetch("/api/solve", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify([slot, mask, ...rows.flat()]),
    });
    if (!res.ok) throw Error();
    const answer = await res.json();
    if (seq !== ticket) return;
    r = answer;
    $("export").disabled = false;
    $("nav").inert = false;
    $("view").inert = false;
    render();
  } catch (e) {
    if (seq === ticket) {
      $("nav").inert = false;
      $("view").inert = false;
      $("view").innerHTML =
        '<button onclick="solve()">Retry calculation</button>';
      $("status").textContent =
        "Could not run the C engine. Check the server and retry.";
      console.error(e);
    }
  }
}
function render() {
  $("nav").innerHTML = tabs
    .map(
      (t, i) =>
        `<button class="${page === i ? "active" : ""}" onclick="go(${i})">${t}</button>`,
    )
    .join("");
  $("title").textContent = [
    "Recovery workspace",
    "Compare strategies",
    "Inside the C engine",
    "Saved scenarios",
    "Seat plan",
  ][page];
  $("view").innerHTML = [workspace, compare, engine, historyView, seatPlan][
    page
  ]();
  if (page === 1) drawAllocation();
  if (page === 2) stepPath(0);
}
function go(i) {
  page = i;
  $("status").textContent = "";
  render();
  window.scrollTo(0, 0);
}
function toggle(i) {
  mask ^= 1 << i;
  solve();
}
const point = (i) => [[118, 338, 557, 765][i % 4], i < 4 ? 104 : 314];
function campus() {
  let trees = "";
  for (let x = 22; x < 880; x += 28)
    for (let y of [13, 183, 235, 407]) {
      if ([228, 448, 659].some((v) => Math.abs(v - x) < 25) || x % 5 === 0)
        continue;
      let rad = 4 + ((x * y) % 6);
      trees += `<circle cx="${x}" cy="${y}" r="${rad}" fill="#d4ddc6" stroke="#bbc8ac"/><circle cx="${x - 2}" cy="${y - 2}" r="${rad * 0.6}" fill="#c4d1b6"/>`;
    }
  let paths = [...new Set(r.routes.map(([i, j]) => i * 8 + j))]
    .map((n) => {
      let [x, y] = point(n >> 3),
        [a, b] = point(n % 8),
        h = y < 200 ? 1 : -1,
        z = b < 200 ? 1 : -1;
      return `<path class="outline" d="M${x} ${y + 56 * h} V209 H${a} V${b + 62 * z}" fill="none" stroke="#ba4224" stroke-width="3" marker-end="url(#arrow)"/>`;
    })
    .join("");
  return `<svg viewBox="0 0 886 418" aria-label="Interactive diagram of eight rooms"><defs>
 <pattern id="grid" width="14" height="14" patternUnits="userSpaceOnUse"><path d="M14 0H0V14" fill="none" stroke="#dfddd2"/></pattern>
 <pattern id="hatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(35)"><rect width="8" height="8" fill="#ffded0"/><path d="M0 0V8" stroke="#ffcbb6" stroke-width="3"/></pattern>
 <marker id="arrow" markerWidth="5" markerHeight="5" refX="4" refY="2.5" orient="auto"><path d="M0 0L5 2.5 0 5Z" fill="#ba4224"/></marker></defs>
 <rect width="100%" height="100%" fill="url(#grid)"/>
 <path d="M0 209H886M226 0V418M448 0V418M659 0V418" stroke="#fffdf7" stroke-width="24"/>
 <path d="M0 209H886M226 0V418M448 0V418M659 0V418" stroke="#d7d3c3" stroke-width="1.5" stroke-dasharray="8 8"/>
 ${trees}${paths}
 ${rows
   .map(([c], i) => {
     let [x, y] = point(i),
       off = closed(i),
       inbound = r.routes.some((t) => t[1] === i),
       color = off ? "#bb4225" : inbound ? "#647c53" : "#9b9686",
       shape = "M-81 -54 H43 V-42 H81 V54 H-50 V42 H-81 Z";
     return `<g class="room" role="button" aria-label="Toggle ${names[i]}" aria-pressed="${off}" tabindex="0" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();toggle(${i})}" onclick="toggle(${i})" transform="translate(${x} ${y})"><title>${off ? "Reopen" : "Close"} ${names[i]}</title>
 <path d="${shape}" transform="translate(3 6)" fill="${color}" opacity=".45"/><path class="face" d="${shape}" fill="${off ? "url(#hatch)" : inbound ? "#e0e9d5" : "#fffdf7"}" stroke="${color}" stroke-width="2"/>
 <text x="-61" y="-26" font-family="Mono" font-size="13" fill="${off ? "#a23e21" : "#605a4d"}">${id(i)} / ${names[i].toUpperCase()}</text>
 <text x="-61" y="8" font-family="DM" font-weight="bold" font-size="23" fill="${off ? "#ae351c" : "#352d2a"}">${off ? "Closed" : r.rooms[i][0] + " / " + c}</text>
 <rect x="-60" y="23" width="120" height="6" rx="2" fill="#ded9ca"/><rect x="-60" y="23" width="${off ? 120 : (120 * r.rooms[i][0]) / (c || 1)}" height="6" rx="2" fill="${color}"/></g>`;
   })
   .join("")}</svg>`;
}
function selector() {
  return `<select aria-label="Load example" onchange="if(this.value!=='')preset(+this.value)"><option value="">Load example…</option>${presets.map((p, i) => `<option value="${i}">${p}</option>`).join("")}</select>`;
}
function workspace() {
  const routes = {};
  for (let [i, j, n] of r.routes) {
    let k = id(i) + " → " + id(j);
    routes[k] = (routes[k] || 0) + n;
  }
  return `<div class="metrics">${stat("SEATED", fmt(r.flow), "/ " + fmt(r.demand))}${stat("REASSIGNED", fmt(r.moves), "students")}${stat("UNPLACED", r.demand - r.flow)}${stat("ADDED WALK", fmt(r.walk), "m total")}</div>
 <div class="layout"><section class="panel map"><div class="head"><h2>Campus plan</h2>${selector()}</div><div class="canvas">${campus()}</div><div class="legend"><span class="key" style="--c:#ba4224">Closed</span><span class="key" style="--c:#708659">Receiving</span><span class="key" style="--c:#bdb6a5">Other rooms</span><span class="note">Select a room to close or reopen it</span></div></section>
 <section class="panel plan"><div class="head"><h2>Recovery plan</h2><span class="pill ${r.flow < r.demand ? "bad" : ""}">${r.flow < r.demand ? "Shortfall" : "Feasible"}</span></div><div class="pad"><small>DBX &nbsp;/&nbsp; MINIMUM-COST FLOW</small>
 <p>${r.flow < r.demand ? `${explanation()} Unplaced demand includes ${r.miss[0]} standard and ${r.miss[1]} step-free requests.` : r.moves ? `All ${r.demand} seats secured. ${r.flow - r.moves} students stay in their original room.` : "No relocation required."}</p>
 <div class="scroll">${Object.entries(routes)
   .map(
     ([key, n]) =>
       `<div class="row route">${key}<b>${n} <span>students</span></b></div>`,
   )
   .join("")}</div>
 <div class="end"><button class="wide primary" onclick="go(1)">Compare strategies &nbsp; →</button><button class="wide" onclick="save()">Save scenario</button></div></div></section></div>
 <section class="panel"><div class="head"><h2>Room register</h2><input id="find" aria-label="Search rooms" maxlength="32" placeholder="Search ID or name" oninput="filterRooms(this)"><button onclick="openFiles()">Data files</button><button onclick="edit()">Edit inputs</button></div><div id="matches" role="status"></div><div class="wrap"><table><thead><tr><th>ROOM</th><th>ORIGINAL</th><th>STEP-FREE DEMAND</th><th>FINAL LOAD</th><th>UNPLACED FROM HERE</th><th>AVAILABILITY</th></tr></thead><tbody>
 ${rows.map(([c], i) => `<tr class="register"><td><b>${id(i)} · ${names[i]}</b></td><td>${rows[i][2 + slot * 2]}</td><td>${rows[i][3 + slot * 2]}</td><td><span class="meter"><i style="width:${(100 * r.rooms[i][0]) / (c || 1)}%"></i></span>${r.rooms[i][0]} / ${closed(i) ? 0 : c}</td><td>${r.rooms[i][2]}</td><td><button class="link" onclick="toggle(${i})">${closed(i) ? "Reopen" : "Close room"}</button></td></tr>`).join("")}</tbody></table></div></section>`;
}
function edit() {
  $("view").innerHTML =
    `<form class="panel" id="form"><div class="head"><h2>Edit ${time().toLowerCase()} session</h2><button type="button" onclick="render()">Cancel</button></div><div class="pad">Room capacity applies across all sessions. Step-free numbers are included in totals. Use whole numbers from 0 to 500.</div><div class="wrap"><table><tr><th>ROOM</th><th>CAPACITY</th><th>STEP-FREE SEATS</th><th>DEMAND</th><th>STEP-FREE DEMAND</th></tr>${rows.map((row, i) => `<tr><td>${names[i]}</td>${[0, 1, 2 + slot * 2, 3 + slot * 2].map((j) => `<td><input aria-label="${names[i]} field ${j}" type="number" required min="0" max="500" value="${row[j]}"></td>`).join("")}</tr>`).join("")}</table></div><div class="pad"><button class="primary">Calculate plan</button></div></form>`;
  $("form").onsubmit = (e) => {
    e.preventDefault();
    let values = [...e.target.querySelectorAll("input")].map((x) => +x.value);
    let next = structuredClone(rows);
    for (let i = 0; i < 8; i++) {
      let [c, a, d, b] = values.slice(4 * i, 4 * i + 4);
      if (a > c || b > d) {
        $("status").textContent =
          names[i] + ": step-free counts cannot exceed totals.";
        return;
      }
      next[i][0] = c;
      next[i][1] = a;
      next[i][2 + 2 * slot] = d;
      next[i][3 + 2 * slot] = b;
    }
    rows = next;
    solve();
  };
}
function comparisonRows() {
  return r.comparison.map((m, i) => ({ i, ...m })).filter((m) => selected[m.i]);
}
function compare() {
  const data = comparisonRows();
  const best = [...data].sort(
    (a, b) => b.flow - a.flow || a.moves - b.moves || a.walk - b.walk,
  )[0];
  const tied = data.filter(
    (m) =>
      m.flow === best.flow && m.moves === best.moves && m.walk === best.walk,
  );
  const max = Math.max(1, ...data.map((m) => m.walk));
  return `<section class="panel"><div class="head"><h2>${time()} · ${r.demand} requests · ${rows.filter((_, i) => closed(i)).length} closed</h2>${selector()}</div>
 <div class="pad"><div class="choices">${methods.map((m, i) => `<label><input type="checkbox" ${selected[i] ? "checked" : ""} ${selected[i] && data.length === 2 ? "disabled" : ""} onchange="selected[${i}]=this.checked;render()"> ${m}</label>`).join("")}</div>
 <p>Select two or three strategies. Try <b>Seat swap</b> to test eligibility or <b>Distance test</b> to compare travel.</p>
 <div class="verdict"><small>ALLOCATION RESULT</small><h2>${tied.length === data.length ? "Same allocation score" : tied.map((m) => methods[m.i]).join(" and ") + " · best allocation"}</h2>${best.flow} seated · ${best.moves} moved · ${fmt(best.walk)} m total. Ranked by seating, then fewer moves, then shorter travel.</div></div>
 <div class="wrap"><table><tr><th>METHOD</th><th>SEATED</th><th>UNPLACED</th><th>OF WHICH STEP-FREE</th><th>MOVED</th><th>TOTAL WALK</th><th>MEDIAN TIME</th></tr>
 ${data.map((m) => `<tr><td><b>${methods[m.i]}</b></td><td>${m.flow} / ${r.demand}</td><td>${r.demand - m.flow}</td><td>${m.excluded}</td><td>${m.moves}</td><td>${fmt(m.walk)} m</td><td class="mono">${m.us ? m.us.toFixed(2) : "< 0.01"} µs</td></tr>`).join("")}</table></div>
 <div class="pad"><p>Each C method runs 21 times on a fresh copy of the same graph. Timings exclude graph construction and HTTP. Small differences can vary between runs.</p><button onclick="solve()">Run again</button> <button onclick="go(0)">Change rooms</button></div></section>
 ${graphPanel(data)}
 <div class="grid lower">${[
   ["Seats filled", "flow", r.demand || 1],
   ["Estimated walk · m", "walk", max],
 ]
   .map(
     ([name, key, limit]) =>
       `<section class="panel pad"><h2>${name}</h2>${data.map((m) => `<div class="row lower">${methods[m.i]} <b>${fmt(m[key])}</b></div><div class="track"><div style="background:${["#82716b", "#cc8736", "#476446"][m.i]};width:${(100 * m[key]) / limit}%"></div></div>`).join("")}</section>`,
   )
   .join("")}</div>
 <section class="panel pad lower"><h2>How the methods differ</h2>${data.map((m) => `<p><b>${methods[m.i]}.</b> ${desc[m.i]}</p>`).join("")}<p>Both greedy methods process step-free demand first within each pass. DBX enforces seat compatibility but has no priority rule between groups during a shortage. Review unplaced requests before using any plan.</p></section>`;
}
function engine() {
  const blocks = [
    [
      "01",
      "Skip list",
      r.events.join(" / "),
      "Demand across the three sessions. Five levels index 24 records by session, then by room.",
    ],
    [
      "02",
      "Red-black interval tree",
      r.visits + " visits",
      r.rotations +
        " rotations while indexing closures. The engine checks each room’s session against half-open intervals.",
    ],
    [
      "03",
      "Persistent segment tree",
      r.versions.join(" → "),
      "Net spare capacity before closures and after allocation. " +
        r.nodes +
        " nodes allocated across both roots. A negative initial value means excess demand.",
    ],
    [
      "04",
      "Residual graph",
      r.rounds + " paths",
      r.relax +
        " distance improvements. Each reverse edge allows the solver to reconsider an earlier choice.",
    ],
    [
      "05",
      "Fibonacci heap",
      r.pops + " extractions",
      r.links +
        " links and " +
        r.cuts +
        " cuts while computing shortest paths using reduced costs.",
    ],
    [
      "06",
      "Allocation cost",
      fmt(r.moves * 2000000 + r.walk),
      "Each room change costs 2,000,000 plus estimated metres. Within this eight-room model that makes one move more expensive than all possible walking savings.",
    ],
  ];
  return `${traceView()}<div class="grid">${blocks.map(([i, h, n, d]) => `<section class="panel pad"><small>${i} &nbsp; / &nbsp; C17</small><h2>${h}</h2><div class="num">${n}</div><p>${d}</p></section>`).join("")}</div>
 <section class="panel lower"><div class="head"><h2>Final transfer edges</h2><button onclick="go(0)">Back to plan</button></div><div class="wrap"><table><tr><th>FROM</th><th>TO</th><th>STUDENTS</th><th>REQUIREMENT</th><th>DISTANCE EACH</th></tr>${r.routes.map(([i, j, n, a, m]) => `<tr><td>${names[i]}</td><td>${names[j]}</td><td>${n}</td><td>${a ? "Step-free" : "Standard"}</td><td>${m} m</td></tr>`).join("") || '<tr><td colspan="5">No transfers</td></tr>'}</table></div><p class="pad">Separate edges may use different seat classes in the same room. Counters describe the final DBX run. Distance uses half the Manhattan difference between synthetic map coordinates, rounded down.</p></section>`;
}
function save() {
  saved.unshift({
    rows: structuredClone(rows),
    slot,
    mask,
    date: Date.now(),
    flow: r.flow,
    demand: r.demand,
    moves: r.moves,
  });
  saved = saved.slice(0, 30);
  try {
    localStorage.setItem("dbx1", JSON.stringify(saved));
  } catch {
    saved.shift();
    $("status").textContent =
      "Browser storage unavailable. Download the input CSV to keep this scenario.";
    return;
  }
  go(3);
}
function restore(i) {
  ({ slot, mask, rows } = structuredClone(saved[i]));
  page = 0;
  solve();
}
function historyView() {
  return `<section class="panel"><div class="head"><h2>Saved in this browser</h2><button onclick="go(0)">Workspace</button></div><div class="pad">The last 30 saved inputs stay on this device. Restoring a scenario recalculates its results.</div>
 ${saved.map((s, i) => `<div class="head"><div><b>${new Date(s.date).toLocaleString()}</b><p>${s.flow} / ${s.demand} seated · ${s.moves} moved · Session ${s.slot + 1}</p></div><button onclick="restore(${i})">Restore</button></div>`).join("") || '<div class="pad">No saved scenarios yet. Choose Save scenario on the recovery plan.</div>'}</section>`;
}
$("slot").onchange = (e) => {
  slot = +e.target.value;
  solve();
};
$("export").onclick = () => {
  const contents = [
    ["Session", time()],
    ["Closed rooms", names.filter((_, i) => closed(i)).join(" ")],
    [
      "Method",
      "Demand",
      "Seated",
      "Unplaced",
      "Step-free unplaced",
      "Moved",
      "Walk m",
      "Median us",
    ],
    ...r.comparison.map((m, i) => [
      methods[i],
      r.demand,
      m.flow,
      r.demand - m.flow,
      m.excluded,
      m.moves,
      m.walk,
      m.us,
    ]),
    [],
    [
      "DBX room",
      "Capacity",
      "Step-free seats",
      "Demand",
      "Step-free demand",
      "Final occupancy",
      "Unplaced from room",
    ],
    ...rows.map((row, i) => [
      names[i],
      row[0],
      row[1],
      row[2 + slot * 2],
      row[3 + slot * 2],
      r.rooms[i][0],
      r.rooms[i][2],
    ]),
    [],
    ["From", "To", "Students", "Step-free required", "Metres each"],
    ...r.routes.map(([i, j, ...rest]) => [names[i], names[j], ...rest]),
  ];
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([contents.map((line) => line.join(",")).join("\r\n")], {
      type: "text/csv",
    }),
  );
  a.download = "DBX-" + time() + ".csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
};
if(location.search==="?from=dbx"){try{const imported=JSON.parse(sessionStorage.getItem("dbx.rooms"));if(imported.rows.length===8){rows=imported.rows;mask=imported.mask}}catch{}}
solve();

function traceView() {
  return `<section class="panel" style="margin-bottom:18px"><div class="head"><h2>Residual graph replay</h2><span class="mono">34 VERTICES</span></div><div class="pad">
 ${r.paths.length ? `<div class="row"><button id="backward" onclick="stepPath(-1)">←</button><input aria-label="Augmenting path" id="iteration" type="range" min="1" max="${r.paths.length}" value="1" style="flex:1;min-width:30px;accent-color:#a83e25" oninput="stepPath(0)"><button id="forward" onclick="stepPath(1)">→</button></div><div id="trace" aria-live="polite"></div>` : "No feasible path from demand to a seat."}
 <div class="verdict lower"><small>MINIMUM CUT</small><h2>${r.cut.bound} of ${r.demand} can be seated</h2>${explanation()}</div></div></section>`;
}
function explanation() {
  if (r.flow === r.demand) return "Every request has a compatible seat.";
  return `The residual graph identifies ${r.cut.demand} requests competing for ${r.cut.available} compatible seats. At least ${r.demand - r.flow} requests must remain unplaced under these constraints.`;
}
function stepPath(delta) {
  const slider = $("iteration");
  if (!slider) return;
  slider.value = Number(slider.value) + delta;
  const n = +slider.value;
  $("backward").disabled = n === 1;
  $("forward").disabled = n === r.paths.length;
  const [count, ...path] = r.paths[n - 1];
  const label = (u) =>
    u === 32
      ? "Source"
      : u === 33
        ? "Sink"
        : id(Math.floor((u % 16) / 2)) +
          " · " +
          (u % 2 ? "Step-free" : "Standard") +
          (u < 16 ? " demand" : " seat");
  const reverse = path.length > 4;
  $("trace").innerHTML =
    `<p>Path ${n} of ${r.paths.length} · +${count} seated · ${r.paths.slice(0, n).reduce((sum, p) => sum + p[0], 0)} total</p><div class="choices">${path.map((u, i) => `<span class="pill ${i && path[i - 1] >= 16 && path[i - 1] < 32 && u < 16 ? "bad" : ""}">${i ? "→ " : ""}${label(u)}</span>`).join("")}</div><p>${reverse ? "A reverse edge cancels an earlier assignment to free a compatible seat." : "The solver uses remaining capacity on this path."}</p>`;
}
async function filterRooms(input) {
  const raw = input.value;
  const report = $("matches");
  const query = raw.trim().toLowerCase();
  try {
    if (!/^[a-z0-9 ]*$/.test(query))
      throw Error("Use letters, numbers and spaces.");
    const response = await fetch("/api/solve", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ search: query }),
    });
    const result = await response.json();
    if (input.value !== raw || !input.isConnected) return;
    let count = 0;
    document.querySelectorAll(".register").forEach((row, i) => {
      row.hidden = !(result.mask & (1 << i));
      if (!row.hidden) count++;
    });
    report.textContent = query
      ? `${count} rooms · C suffix tree · ${result.nodes} nodes · ${result.edges} edges followed`
      : "";
  } catch {
    report.textContent = "Search unavailable. Use letters, digits and spaces.";
  }
}

function readHistory() {
  try {
    const saved = JSON.parse(localStorage.getItem("dbx1") || "[]");
    return saved
      .filter(
        (s) =>
          validSnapshot(s) &&
          [s.date, s.flow, s.moves, s.demand].every(Number.isSafeInteger),
      )
      .slice(0, 30);
  } catch {
    return [];
  }
}
function validSnapshot(s) {
  return (
    s &&
    Number.isInteger(s.mask) &&
    s.mask >= 0 &&
    s.mask < 256 &&
    [0, 1, 2].includes(s.slot) &&
    Array.isArray(s.rows) &&
    s.rows.length === 8 &&
    s.rows.every(
      (row) =>
        Array.isArray(row) &&
        row.length === 8 &&
        row.every(
          (n, k) =>
            Number.isInteger(n) &&
            n >= 0 &&
            n <= 500 &&
            (!(k % 2) || n <= row[k - 1]),
        ),
    )
  );
}
function openFiles() {
  $("source").value = "";
  $("problem").textContent = "";
  $("files").showModal();
}
function downloadRows(name, lines) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([lines.map((row) => row.join(",")).join("\r\n")], {
      type: "text/csv;charset=utf-8",
    }),
  );
  a.download = "DBX-" + name + ".csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
const fields = [
  "room",
  "capacity",
  "step_free_seats",
  "morning",
  "morning_step_free",
  "midday",
  "midday_step_free",
  "afternoon",
  "afternoon_step_free",
  "closed",
  "session",
];
function exportInputs() {
  downloadRows("inputs", [
    fields,
    ...rows.map((row, i) => [id(i), ...row, Number(closed(i)), slot + 1]),
  ]);
}
async function importInputs() {
  try {
    const file = $("source").files[0];
    if (!file || file.size > 16384)
      throw Error("Choose an inputs CSV up to 16 KB.");
    const [header, ...data] = (await file.text()).trim().split(/\r?\n/);
    if (header !== fields.join(",") || data.length !== 8)
      throw Error("Use the downloaded inputs header and exactly eight rows.");
    const next = { rows: Array(8).fill(null), mask: 0 };
    for (const line of data) {
      const [room, ...cells] = line.split(",").map((t) => t.trim());
      if (
        !/^R[1-8]$/.test(room) ||
        cells.length !== 10 ||
        !cells.every((v) => /^\d{1,3}$/.test(v))
      )
        throw Error("Use IDs R1–R8 and whole numbers in all other columns.");
      const i = Number(room[1]) - 1,
        values = cells.map(Number),
        session = values.pop() - 1,
        off = values.pop();
      if (
        next.rows[i] ||
        off > 1 ||
        (next.slot !== undefined && next.slot !== session)
      )
        throw Error(
          "Use distinct IDs, closed 0 or 1, and the same session on all rows.",
        );
      next.rows[i] = values;
      next.mask |= off << i;
      next.slot = session;
    }
    if (!validSnapshot(next))
      throw Error(
        "Session must be 1–3, counts 0–500 and step-free counts no larger than totals.",
      );
    ({ rows, slot, mask } = next);
    $("files").close();
    solve();
  } catch (e) {
    $("problem").textContent = e.message;
  }
}
function seatLabel(code, n) {
  return (
    id(code >> 1) + "-" + (code % 2 ? "F" : "S") + String(n).padStart(3, "0")
  );
}
function spanLabel(code, start, count) {
  return (
    seatLabel(code, start) +
    (count > 1 ? " – " + String(start + count - 1).padStart(3, "0") : "")
  );
}
function seatPlan() {
  return `<section class="panel"><div class="head"><h2>${time()} · ${r.flow} of ${r.demand} assigned</h2><div class="actions"><button onclick="window.print()">Print</button><button class="primary" onclick="downloadSeats()">Download seat list</button></div></div>
 <div class="pad"><small>ANONYMOUS REQUESTS &nbsp; / &nbsp; ROOM – CLASS – NUMBER</small><p>F means step-free and S means standard. Numbers restart within each room and class. These labels represent aggregate requests, not student identities or actual desk numbers.</p>
 ${r.miss[0] + r.miss[1] ? `<div class="verdict">${explanation()} Review the unplaced groups before using this plan.</div>` : ""}
 </div><div class="wrap"><table><tr><th>REQUEST RANGE</th><th>SEAT RANGE</th><th>COUNT</th><th>DECISION</th></tr>
 ${
   [...r.manifest]
     .sort((a, b) => a[2] - b[2])
     .map(
       ([u, start, v, pos, count]) =>
         `<tr><td class="mono">${spanLabel(u, start, count)}</td><td class="mono">${v < 0 ? "—" : spanLabel(v, pos, count)}</td><td>${count}</td><td><span class="pill ${v < 0 ? "bad" : ""}">${v < 0 ? "Unplaced" : u >> 1 === v >> 1 ? "Stay" : "Move"}</span></td></tr>`,
     )
     .join("") || '<tr><td colspan="4">No demand in this session.</td></tr>'
 }</table></div></section>`;
}
function downloadSeats() {
  const lines = [["Session", "Request", "Seat", "Decision"]];
  for (const [u, start, v, pos, count] of r.manifest)
    for (let i = 0; i < count; i++)
      lines.push([
        time(),
        seatLabel(u, start + i),
        v < 0 ? "" : seatLabel(v, pos + i),
        v < 0 ? "Unplaced" : u >> 1 === v >> 1 ? "Stay" : "Move",
      ]);
  downloadRows("seats-" + time(), lines);
}

// Each column retains the native graph's class IDs. Hide zero-capacity nodes.
let graphMode = 0, graphOrigin = -1;
function graphPanel(data) {
  if (!selected[graphMode]) graphMode = data[0].i;
  return `<section class="panel lower">
    <div class="head" style="flex-wrap:wrap"><h2>Exam recovery graph</h2>
      <div class="actions" style="flex-wrap:wrap"><select aria-label="Graph strategy" onchange="graphMode=+this.value;drawAllocation()">
        ${data.map(m => `<option value="${m.i}" ${graphMode===m.i?"selected":""}>${methods[m.i]}</option>`).join("")}
      </select>
      <select aria-label="Original room" onchange="graphOrigin=+this.value;drawAllocation()">
        <option value="-1">All origins</option>
        ${names.map((name,i)=>`<option value="${i}" ${graphOrigin===i?"selected":""}>${name}</option>`).join("")}
      </select></div>
    </div><div class="pad" id="allocation" aria-live="polite"></div></section>`;
}
function drawAllocation() {
  const m = r.comparison[graphMode];
  const room = i => Math.floor(i / 2);
  const label = i => names[room(i)] + (i%2 ? " · SF" : " · Std");
  const visible = i => graphOrigin < 0 || room(i) === graphOrigin;
  const edges = m.assignments.filter(([a]) => visible(a));
  const nodes = Array.from({length:16}, (_,i) => i);
  const demand = [], seats = [], sent = nodes.map(()=>0), used = nodes.map(()=>0);
  for (const i of nodes) {
    const row = rows[room(i)], d = 2 + slot * 2;
    demand[i] = i%2 ? row[d+1] : row[d]-row[d+1];
    seats[i] = closed(room(i)) ? 0 : i%2 ? row[1] : row[0]-row[1];
  }
  for (const [a,b,n] of m.assignments) {
    sent[a] += n;
    used[b] += n;
  }
  const left = nodes.filter(i => visible(i) && demand[i]);
  const right = nodes.filter(i => seats[i] && (graphOrigin<0 || edges.some(e=>e[1]===i)));
  const total = left.reduce((s,i)=>s+demand[i],0);
  const filled = left.reduce((s,i)=>s+sent[i],0);
  const height = 48 * Math.max(left.length,right.length,2);
  const y = (list,i) => 32 + height*(list.indexOf(i)+0.5)/list.length;
  const curve = (x,u,z,v,color,w=1) =>
    `<path d="M${x},${u} C${(x+z)/2},${u} ${(x+z)/2},${v} ${z},${v}" fill="none" stroke="${color}" stroke-width="${w}" opacity=".8"/>`;
  function column(list,x,values,limits) {
    return list.map(i=>{
      const cy=y(list,i), short=list===left && values[i]<limits[i];
      return `<rect x="${x}" y="${cy-18}" width="200" height="36" rx="7" fill="${short?"#fce7dc":"#f6f5f0"}" stroke="${short?"#b43d23":"#dedad1"}"/>
        <text x="${x+10}" y="${cy+5}">${label(i)}</text>
        <text x="${x+190}" y="${cy+5}" text-anchor="end" font-weight="bold">${values[i]}/${limits[i]}</text>`;
    }).join("");
  }
  const mid = height/2+32;
  const svg = `<div class="wrap"><svg viewBox="0 0 880 ${height+36}" style="display:block;width:100%;min-width:720px;max-width:980px;margin:auto" role="img" aria-label="Assigned paths from source through demand and seat groups to sink. Details below." fill="#302827" font-size="15">
    <text x="85" y="18">Origin · seated / requested</text>
    <text x="595" y="18">Room · used / capacity</text>
    ${left.map(i=>curve(32,mid,85,y(left,i),"#b5aea3")).join("")}
    ${right.map(i=>curve(795,y(right,i),848,mid,"#b5aea3")).join("")}
    ${edges.map(([a,b,n,d])=>`<g><title>${label(a)} → ${label(b)} · ${n} students · ${d} m each</title>${curve(285,y(left,a),595,y(right,b),d?"#b43d23":"#42664c",Math.min(12,2+Math.sqrt(n)))}</g>`).join("")}
    ${column(left,85,sent,demand)}${column(right,595,used,seats)}
    ${[32,848].map((x,i)=>`<circle cx="${x}" cy="${mid}" r="21" fill="#302827"/><text x="${x}" y="${mid+5}" text-anchor="middle" fill="white">${i?"T":"S"}</text>`).join("")}
  </svg></div>`;
  $("allocation").innerHTML = `<b>${methods[graphMode]} · ${filled} of ${total} seated · ${total-filled} unplaced · ${fmt(edges.reduce((s,[,,n,d])=>s+n*d,0))} person-metres</b>
    <p>${desc[graphMode]} Read left to right from source (S) to sink (T). <b style="color:#42664c">Green stays local</b> and <b style="color:#b43d23">red moves rooms</b>. Thicker lines carry more students.</p>
    ${total ? svg : "<p>No requests for this selection.</p>"}
    <p>Std = standard · SF = step-free. Room totals include all origins. Only assigned routes are drawn. ${left.filter(i=>sent[i]<demand[i]).map(i=>`<b style="color:#b43d23">${label(i)} · ${demand[i]-sent[i]} unplaced</b>`).join(" / ")}</p>
    ${edges.length ? `<details ${edges.length<=4?"open":""}><summary>Route details (${edges.length})</summary><div class="wrap"><table><tr><th>Origin</th><th>Seat group</th><th>Students</th><th>Walk each</th><th>Person-metres</th></tr>
    ${edges.map(([a,b,n,d])=>`<tr><td>${label(a)}</td><td>${label(b)}</td><td>${n}</td><td>${d} m</td><td>${fmt(n*d)}</td></tr>`).join("")}</table></div></details>` : ""}`;
}
