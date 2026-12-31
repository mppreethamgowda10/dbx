import { useState } from "react";
import { api, browserMode } from "./api";
import { Button, ErrorBox, PageHeader, Panel } from "./ui";
import type { QueryResult, Table } from "./types";
import "./applications.css";

const rooms = [
  [1, 60, 6, 55, 4, 0],
  [2, 60, 6, 60, 6, 1],
  [3, 80, 8, 65, 6, 0],
  [4, 100, 10, 70, 7, 0],
  [5, 60, 6, 50, 3, 0],
  [6, 60, 6, 60, 3, 0],
  [7, 60, 6, 60, 4, 0],
  [8, 60, 6, 60, 4, 0],
];
const journeys = [
  [1, 1, 4, 3],
  [2, 2, 6, 2],
  [3, 4, 8, 3],
  [4, 1, 3, 4],
  [5, 6, 8, 2],
  [6, 3, 5, 2],
];
const halls = [
  "Ashoka",
  "Banyan",
  "Cedar",
  "Deodar",
  "Elm",
  "Fig",
  "Gulmohar",
  "Honge",
];
const stations = [
  "KSR Bengaluru",
  "Kengeri",
  "Bidadi",
  "Ramanagara",
  "Channapatna",
  "Maddur",
  "Mandya",
  "Mysuru",
];
type Result = {
  routes: number[][];
  walk: number;
  missing: number;
  accessible: number[];
  input: number[][];
  output: number[][];
  map: number[];
  detail: string;
  stats: (string | number)[];
  plan: string;
  seatCount: number;
  coaches: number;
};
async function sql(query: string) {
  const response = await api<QueryResult>("query", {
    sql: query,
    strategy: "auto",
  });
  if (!response.ok) throw Error(response.error || "DBX query failed");
  return response;
}
async function create(name: string, cols: string[], records: number[][]) {
  const schema =
    "CREATE TABLE " +
    name +
    " (ID INT PRIMARY KEY, " +
    cols
      .slice(1)
      .map((col) => col + " INT")
      .join(", ") +
    ");";
  const insert = records.length
    ? "INSERT INTO " +
      name +
      " VALUES " +
      records.map((row) => "(" + row.join(", ") + ")").join(", ") +
      ";"
    : "";
  if (browserMode) {
    await api("plan/create", { schema, insert });
    return;
  }
  await sql(schema);
  if (insert) await sql(insert);
}
export default function Applications({
  exam,
  tables,
  refresh,
  view,
  editor,
}: {
  exam: boolean;
  tables: Table[];
  refresh: () => Promise<void>;
  view: (name: string) => void;
  editor: (q: string) => void;
}) {
  const source = exam ? "ExamRooms" : "TrainRequests";
  const cols = exam
    ? ["ID", "Capacity", "StepFree", "Demand", "NeedsAccess", "Closed"]
    : ["ID", "BoardAt", "LeaveAt", "PartySize"];
  const out = exam
    ? ["ID", "Capacity", "Demand", "Seated", "Unplaced"]
    : ["ID", "BoardAt", "LeaveAt", "PartySize", "FirstSeat"];
  const exists = tables.some(
    (t) => t.name.toLowerCase() === source.toLowerCase(),
  );
  const query =
    "SELECT " + cols.join(", ") + " FROM " + source + " ORDER BY ID;";
  const [result, setResult] = useState<Result | null>(null);
  const [leg, setLeg] = useState(0);
  const [coaches, setCoaches] = useState(1);
  const [count, setCount] = useState(8);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState("");
  const key = "dbx.plans." + source;
  type Plan = {
    name: string;
    date: string;
    rows: number[][];
    seats: number;
    coaches?: number;
    starts?: number[];
    time: string;
  };
  const [plans, storePlans] = useState<Plan[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(key) || "[]");
    } catch {
      return [];
    }
  });
  const [name, label] = useState(
    exam ? "Morning examination" : "Bengaluru – Mysuru",
  );
  const [date, day] = useState("");
  const [notice, message] = useState("");
  const [undo, remember] = useState<Result[]>([]);
  const [filter, search] = useState("");
  const [wait, waiting] = useState(false);
  const [edit, editing] = useState<number[] | null>(null);
  const [next, serial] = useState(1);
  function keep(items: Plan[]) {
    try {
      localStorage.setItem(key, JSON.stringify(items));
      storePlans(items);
      return true;
    } catch {
      setError("Browser storage is full. Export this plan instead.");
      return false;
    }
  }
  function exportPlan(r: Result) {
    const lines: (string | number)[][] = [
      cols,
      ...r.input,
      [],
      out,
      ...r.output,
    ];
    if (exam)
      lines.push(
        [],
        ["From", "To", "Students", "StepFreeRequired", "Metres"],
        ...r.routes.map(([a, b, ...rest]) => [halls[a], halls[b], ...rest]),
      );
    else
      lines.push(
        [],
        ["Station ID", "Name"],
        ...stations.map((n, i) => [i + 1, n]),
        [],
        ["Coaches", "Seats per coach"],
        [r.coaches, r.seatCount],
      );
    const link = document.createElement("a");
    link.href = URL.createObjectURL(
      new Blob([lines.map((row) => row.join(",")).join("\r\n")], {
        type: "text/csv",
      }),
    );
    link.download = source + "-" + (date || "plan") + ".csv";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }
  async function run(
    draft?: number[][],
    seats = count,
    restored?: Plan,
    num = restored?.coaches ?? (restored ? 1 : coaches),
  ) {
    setBusy(true);
    setError("");
    message("");
    try {
      if (!draft && !exists)
        await create(source, cols, exam ? rooms : journeys);
      const read = draft
        ? { rows: draft, truncated: false, accessPath: "Scenario" }
        : await sql(query);
      const rows = read.rows as number[][];
      if (
        (!rows?.length && exam) ||
        read.truncated ||
        rows.length > (exam ? 8 : 32) ||
        rows.some(
          (row) =>
            row.length !== cols.length ||
            row.some(
              (n) => !Number.isSafeInteger(n) || n < 0 || n > 2147483647,
            ),
        )
      )
        throw Error(
          "Check the input table. Use nonnegative integers and " +
            (exam ? "exactly eight" : "up to 32") +
            " rows.",
        );
      if (
        exam &&
        (rows.length !== 8 ||
          rows.some(
            ([id, c, a, d, s, f], i) =>
              id !== i + 1 || a > c || s > d || c > 500 || d > 500 || f > 1,
          ))
      )
        throw Error(
          "Use IDs 1–8, counts up to 500 and Closed 0 or 1. Step-free counts cannot exceed totals.",
        );
      if (
        !exam &&
        (seats < 1 ||
          seats > 24 ||
          !Number.isInteger(seats) ||
          rows.some(
            ([, a, b, g]) => a < 1 || a >= b || b > 8 || g < 1 || g > 24,
          ))
      )
        throw Error(
          "Choose 1–24 seats and party sizes. Each trip needs a departure before its arrival, within stations 1–8.",
        );
      if (!Number.isInteger(num) || num < 1 || num > 4)
        throw Error("Use one to four coaches.");
      const mask = rows.reduce((m, row, i) => m | (row[5] << i), 0);
      const payload = exam
        ? [
            0,
            mask,
            ...rows.flatMap(([, c, a, d, s]) => [c, a, d, s, 0, 0, 0, 0]),
          ]
        : {
            mode: "coach",
            values: [
              seats,
              rows.length,
              num,
              ...rows.flatMap((row, i) => {
                const prior =
                  draft &&
                  !restored &&
                  result &&
                  result.coaches === num &&
                  result.seatCount === seats
                    ? result.output.find((old) =>
                        row.every((val, k) => old[k] === val),
                      )
                    : undefined;
                return [
                  ...row.slice(1),
                  restored?.starts?.[i] ?? prior?.[4] ?? 0,
                ];
              }),
            ],
          };
      const data = !rows.length
        ? { rows: [], map: Array(seats * num).fill(0), filled: 0, checks: 0 }
        : await (async () => {
            const resp = await fetch("/api/solve", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(payload),
            });
            if (!resp.ok)
              throw Error("The native C solver did not accept this request.");
            return resp.json();
          })();
      const output = rows.map((row, i) =>
        exam
          ? [
              row[0],
              row[5] ? 0 : row[1],
              row[3],
              data.rooms[i][0],
              data.rooms[i][2],
            ]
          : [...row, data.rows[i][3]],
      );
      if (restored) {
        label(restored.name);
        day(restored.date);
      }
      if (result && draft && !restored) {
        remember((prev) => [result, ...prev].slice(0, 20));
        const changes = output.filter((r, i) =>
          result.output.some(
            (old) => old[0] === r[0] && old[exam ? 3 : 4] !== r[exam ? 3 : 4],
          ),
        );
        const displaced = changes.filter((r) => !r[4]);
        const promoted = changes.filter(
          (r) =>
            r[4] && result.output.find((old) => old[0] === r[0])?.[4] === 0,
        );
        message(
          exam
            ? changes.length +
                " room occupancy changes · " +
                (data.moves - Number(result.stats[1])) +
                " change in students moved"
            : "Plan updated. " +
                changes.length +
                " existing seat assignments changed." +
                (displaced.length
                  ? " Moved to waiting list: " +
                    displaced.map((r) => "#" + r[0]).join(", ")
                  : "") +
                (promoted.length
                  ? " Promoted from waiting list: " +
                    promoted.map((x) => "#" + x[0]).join(", ")
                  : ""),
        );
      } else remember([]);
      setCount(seats);
      setCoaches(num);
      editing(null);
      setSaved("");
      search("");
      waiting(false);
      serial((n) => Math.max(n, ...rows.map((r) => r[0] + 1)));
      setResult({
        routes: data.routes || [],
        walk: data.walk || 0,
        missing: data.miss?.[1] || 0,
        accessible: data.rooms?.map((r: number[]) => r[1]) || [],
        input: rows,
        output,
        map: data.map || [],
        seatCount: seats,
        coaches: num,
        plan: read.accessPath,
        detail: exam
          ? data.rounds +
            " augmenting paths · " +
            data.cuts +
            " Fibonacci heap cuts"
          : data.checks + " seat checks · first contiguous block by request ID",
        stats: exam
          ? [
              data.flow + " / " + data.demand,
              data.moves,
              data.demand - data.flow,
            ]
          : [data.filled, output.filter((row) => !row[4]).length, seats * num],
      });
    } catch (e) {
      setError(String(e));
    } finally {
      await refresh();
      setBusy(false);
    }
  }
  async function save() {
    if (!result) return;
    setBusy(true);
    setError("");
    const name = (exam ? "Seating" : "Tickets") + Date.now();
    try {
      await create(name, out, result.output);
      setSaved(name);
    } catch (e) {
      setError(String(e));
    } finally {
      await refresh();
      setBusy(false);
    }
  }
  function seat(n: number) {
    return (
      String.fromCharCode(65 + Math.floor((n - 1) / count)) +
      "-" +
      (((n - 1) % count) + 1)
    );
  }
  function matches(row: number[]) {
    return (
      (!wait || !row[4]) &&
      (!filter.trim() ||
        String(row[0]) === filter.trim().replace("#", "") ||
        [stations[row[1] - 1], stations[row[2] - 1]].some((s) =>
          s?.toLowerCase().includes(filter.trim().toLowerCase()),
        ))
    );
  }
  function inspect() {
    if (!result) return;
    const rows = result.input.map(([, c, a, d, s]) => [c, a, d, s, 0, 0, 0, 0]);
    const mask = result.input.reduce((m, row, i) => m | (row[5] << i), 0);
    sessionStorage.setItem("dbx.rooms", JSON.stringify({ rows, mask }));
    location.href = "/exam.html?from=dbx";
  }
  return (
    <div className="page-enter dbx-use">
      <PageHeader
        eyebrow="APPLICATIONS / SIMULATION"
        title={exam ? "Exam recovery" : "Train reservations"}
        description={
          exam
            ? "Reassign seats after a room closure using minimum-cost flow."
            : "Allocate adjacent seats and check availability between stations."
        }
      />
      <div className="print-title">
        {name} · {date || "Undated simulation"}
      </div>
      <div className="plan-strip">
        <label>
          {exam ? "Exam session" : "Service"}
          <input
            maxLength={64}
            value={name}
            onChange={(e) => label(e.target.value)}
          />
        </label>
        <label>
          Date
          <input
            type="date"
            value={date}
            onChange={(e) => day(e.target.value)}
          />
        </label>
        <details>
          <summary>Saved plans ({plans.length})</summary>
          <p>
            Private to this browser. Opening a plan recalculates its inputs.
          </p>
          {plans.map((p, i) => (
            <div key={p.time} className="row">
              <Button disabled={busy} onClick={() => run(p.rows, p.seats, p)}>
                {p.name} {p.date} · {new Date(p.time).toLocaleString()}
              </Button>
              <Button
                disabled={busy}
                onClick={() => {
                  if (confirm("Remove this saved plan?"))
                    keep(plans.filter((_, j) => i !== j));
                }}
              >
                Remove
              </Button>
            </div>
          ))}
        </details>
      </div>
      <Panel
        title={exam ? "Room allocation" : "Journey requests"}
        sub={
          exists
            ? "Records are processed in ascending ID order."
            : "Create the example table once, then edit its records in Tables."
        }
        action={
          <Button variant="primary" disabled={busy} onClick={() => run()}>
            {busy
              ? "Working…"
              : exists
                ? "Run from table"
                : "Create sample & run"}
          </Button>
        }
      >
        <div className="padded">
          <details className="query-source">
            <summary>Source table · {source}</summary>
            <code>{query}</code>
          </details>
          <div className="row use-actions">
            {!exam && (
              <Button
                disabled={busy}
                onClick={() => {
                  if (
                    !result ||
                    confirm(
                      "Start an empty coach? Save any plan you need before continuing.",
                    )
                  )
                    run([], count, {
                      rows: [],
                      seats: count,
                      coaches,
                      time: "",
                      name,
                      date,
                    });
                }}
              >
                Start empty coach
              </Button>
            )}
            {exists && (
              <>
                <Button disabled={busy} onClick={() => view(source)}>
                  Edit table
                </Button>
                <Button onClick={() => editor(query)}>Open SQL</Button>
              </>
            )}
            {!exam && (
              <label>
                Coaches{" "}
                <select
                  aria-label="Coaches"
                  value={coaches}
                  disabled={busy}
                  onChange={(e) =>
                    result
                      ? run(result.input, count, undefined, +e.target.value)
                      : setCoaches(+e.target.value)
                  }
                >
                  {[1, 2, 3, 4].map((n) => (
                    <option key={n}>{n}</option>
                  ))}
                </select>{" "}
                · Seats per coach{" "}
                <select
                  aria-label="Coach seats"
                  value={count}
                  disabled={busy}
                  onChange={(e) =>
                    result
                      ? run(result.input, +e.target.value)
                      : setCount(+e.target.value)
                  }
                >
                  {Array.from({ length: 24 }, (_, i) => (
                    <option key={i} value={i + 1}>
                      {i + 1}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>
          {exam ? (
            <details className="query-source">
              <summary>Room and accessibility fields</summary>
              <p className="muted">
                Set Closed to 1 to exclude a room. StepFree counts accessible
                seats. NeedsAccess counts students who require one. Unplaced
                students are listed against their original room.
              </p>
            </details>
          ) : (
            <ol className="station-line" aria-label="Station sequence">
              {stations.map((name, i) => (
                <li key={name}>
                  <b>{i + 1}</b>
                  {name}
                </li>
              ))}
            </ol>
          )}
        </div>
      </Panel>
      {error && <ErrorBox message={error} />}
      {result && (
        <>
          <div className="row actionbar">
            <Button
              onClick={() =>
                document
                  .getElementById("decisions")
                  ?.scrollIntoView({ block: "start" })
              }
            >
              {exam ? "View room totals" : "Find a booking"}
            </Button>
            <Button
              onClick={() =>
                document
                  .getElementById("allocation")
                  ?.scrollIntoView({ block: "start" })
              }
            >
              {exam ? "View transfers" : "View coach"}
            </Button>
            <Button
              disabled={busy || !undo.length}
              onClick={() => {
                setResult(undo[0]);
                setCount(undo[0].seatCount);
                setCoaches(undo[0].coaches);
                remember(undo.slice(1));
                editing(null);
                setSaved("");
                message("Previous allocation restored.");
                setError("");
                search("");
                waiting(false);
              }}
            >
              Undo change
            </Button>
            <Button
              disabled={busy || !name.trim()}
              onClick={() => {
                if (
                  keep([
                    {
                      name: name.trim(),
                      date,
                      rows: result.input,
                      seats: result.seatCount,
                      coaches: result.coaches,
                      starts: exam
                        ? undefined
                        : result.output.map((row) => row[4]),
                      time: new Date().toISOString(),
                    },
                    ...plans,
                  ])
                )
                  message("Plan saved in this browser.");
              }}
            >
              Save plan
            </Button>
            <Button onClick={() => exportPlan(result)}>Export CSV</Button>
            <Button onClick={() => window.print()}>Print report</Button>
          </div>
          <div className="plan-note" role="status">
            {notice ||
              "Changes apply to this simulation. Save a plan before leaving or reloading the SQL table."}
          </div>
          <div className="use-stats">
            {(exam
              ? ["Seated", "Moved", "Unplaced"]
              : ["Passengers seated", "Groups waiting", "Total seats"]
            ).map((title, i) => (
              <div className="metric-card" key={title}>
                <span className="muted">{title}</span>
                <h2>{result.stats[i]}</h2>
              </div>
            ))}
          </div>
          {exam ? (
            <>
              <Panel
                title="Hall availability"
                sub="Select a hall to change its capacity or demand. Closing a hall keeps its students in the allocation."
              >
                <div className="hall-list">
                  {result.input.map((row, i) => (
                    <div key={i}>
                      <strong>
                        {row[0]} · {halls[i]}
                      </strong>
                      <p>
                        {row[5]
                          ? "Closed"
                          : result.output[i][3] +
                            " / " +
                            row[1] +
                            " seats occupied"}
                      </p>
                      <progress value={result.output[i][3]} max={row[1] || 1} />
                      <p>{result.accessible[i]} seated with access needs</p>
                      <div className="row">
                        <Button disabled={busy} onClick={() => editing(row)}>
                          Edit {halls[i]}
                        </Button>
                        <Button
                          disabled={busy}
                          onClick={() =>
                            run(
                              result.input.map((x) =>
                                x === row ? [...x.slice(0, 5), 1 - x[5]] : x,
                              ),
                            )
                          }
                        >
                          {row[5] ? "Reopen" : "Close"} {halls[i]}
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              </Panel>
              <div id="allocation" />
              <Panel
                title="Transfer instructions"
                sub={
                  result.walk +
                  " total person-metres · " +
                  result.missing +
                  " unplaced with step-free requirements"
                }
              >
                {Number(result.stats[2]) > 0 && (
                  <p role="alert" className="plan-note">
                    Insufficient compatible seats. Reopen a hall or increase
                    capacity before using this plan.
                  </p>
                )}
                {result.routes.length ? (
                  <div className="table-scroll">
                    <table className="data-table">
                      <thead>
                        <tr>
                          {[
                            "From",
                            "To",
                            "Students",
                            "Seat requirement",
                            "Distance",
                          ].map((n) => (
                            <th key={n}>{n}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {result.routes.map(([a, b, n, k, m], i) => (
                          <tr key={i}>
                            <td>{halls[a]}</td>
                            <td>{halls[b]}</td>
                            <td>{n}</td>
                            <td>{k ? "Step-free" : "Standard"}</td>
                            <td>{m} m</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p className="padded">No transfers in this allocation.</p>
                )}
              </Panel>
            </>
          ) : (
            <Panel
              title="Reservation desk"
              sub="Cancellation preserves confirmed seats. Waiting groups are reconsidered in ID order. Resizing or reloading the table recalculates all seats."
              action={
                <Button
                  variant="primary"
                  disabled={
                    busy || result.input.length >= 32 || next > 2147483647
                  }
                  onClick={() => editing([next, 1, 8, 1])}
                >
                  New request
                </Button>
              }
            >
              <div className="padded">
                {result.input.length} of 32 requests ·{" "}
                {result.map.reduce(
                  (n, m) => n + m.toString(2).replaceAll("0", "").length,
                  0,
                )}{" "}
                of {7 * count * coaches} seat segments occupied
                {result.output.some((x) => !x[4]) && (
                  <details>
                    <summary>Waiting list analysis</summary>
                    {result.output
                      .filter((x) => !x[4])
                      .map(([id, a, b, g]) => {
                        const legs = ((1 << (b - a)) - 1) << (a - 1);
                        let best = 0,
                          run = 0,
                          free = 0;
                        for (const [idx, mask] of result.map.entries()) {
                          if (idx % count === 0) run = 0;
                          if (mask & legs) run = 0;
                          else {
                            free++;
                            best = Math.max(best, ++run);
                          }
                        }
                        return (
                          <p key={id}>
                            #{id} · {stations[a - 1]} → {stations[b - 1]} · {g}{" "}
                            requested. {free} available throughout, largest
                            adjacent block {best}.{" "}
                            {free >= g
                              ? "Seats are fragmented."
                              : "Insufficient through seats."}
                          </p>
                        );
                      })}
                  </details>
                )}
              </div>
            </Panel>
          )}
          {edit && (
            <dialog
              open
              className="plan-dialog"
              ref={(node) => {
                if (node && !node.matches(":modal")) {
                  node.close();
                  node.showModal();
                }
              }}
              onCancel={() => editing(null)}
            >
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const found = result.input.some((x) => x[0] === edit[0]);
                  run(
                    found
                      ? result.input.map((x) => (x[0] === edit[0] ? edit : x))
                      : [...result.input, edit],
                  );
                }}
              >
                <h2>{exam ? halls[edit[0] - 1] : "Request #" + edit[0]}</h2>
                {(exam
                  ? [
                      "Capacity",
                      "Step-free seats",
                      "Students",
                      "Students requiring step-free access",
                    ]
                  : ["Board at", "Leave at", "Group size"]
                ).map((title, i) => {
                  const update = (v: number) =>
                    editing(edit.map((x, j) => (j === i + 1 ? v : x)));
                  return (
                    <label key={title}>
                      {title}
                      {!exam && i < 2 ? (
                        <select
                          value={edit[i + 1]}
                          onChange={(e) => update(+e.target.value)}
                        >
                          {stations.map((name, j) => (
                            <option
                              value={j + 1}
                              key={name}
                              disabled={i === 0 ? j === 7 : j + 1 <= edit[1]}
                            >
                              {name}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <input
                          required
                          type="number"
                          min={exam ? 0 : 1}
                          max={exam ? (i % 2 ? edit[i] : 500) : count}
                          value={Number.isNaN(edit[i + 1]) ? "" : edit[i + 1]}
                          onChange={(e) => update(e.target.valueAsNumber)}
                        />
                      )}
                    </label>
                  );
                })}
                {!exam && edit[1] >= edit[2] && (
                  <p>Select an arrival after the departure station.</p>
                )}
                <div className="row">
                  <Button disabled={busy} onClick={() => editing(null)}>
                    Discard
                  </Button>
                  <Button
                    type="submit"
                    variant="primary"
                    disabled={busy || (!exam && edit[1] >= edit[2])}
                  >
                    Apply changes
                  </Button>
                </div>
                {error && <p role="alert">{error}</p>}
              </form>
            </dialog>
          )}
          {!exam && (
            <Panel
              title="Coach occupancy"
              sub="Select a journey segment to inspect seat availability."
            >
              <div id="allocation" className="journey-detail">
                <label>
                  Journey segment{" "}
                  <select
                    value={leg}
                    onChange={(e) => setLeg(Number(e.target.value))}
                  >
                    {stations.slice(1).map((name, i) => (
                      <option key={name} value={i}>
                        {stations[i]} → {name}
                      </option>
                    ))}
                  </select>
                </label>
                <strong>
                  {result.map.filter((mask) => !(mask & (1 << leg))).length} of{" "}
                  {result.map.length} seats available
                </strong>
              </div>
              <div className="table-scroll">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Seat</th>
                      {stations.slice(1).map((n, i) => (
                        <th
                          className={leg === i ? "segment-focus" : ""}
                          key={n}
                        >
                          {i + 1} → {i + 2}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {result.map.map((mask, i) => (
                      <tr key={i}>
                        <td>{seat(i + 1)}</td>
                        {stations.slice(1).map((n, j) => (
                          <td
                            className={leg === j ? "segment-focus" : ""}
                            key={n}
                          >
                            {mask & (1 << j) ? (
                              <span className="reserved">Booked</span>
                            ) : (
                              "Free"
                            )}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Panel>
          )}
          <div id="decisions" className="jump-anchor" />
          <Panel
            title={exam ? "Room occupancy" : "Booking decisions"}
            sub={result.plan + " · " + result.detail}
            action={
              <div className="row">
                {exam && <Button onClick={inspect}>Compare & replay</Button>}
                {saved ? (
                  <Button onClick={() => view(saved)}>View saved table</Button>
                ) : (
                  <Button disabled={busy} onClick={save}>
                    Save result table
                  </Button>
                )}
              </div>
            }
          >
            {!exam && (
              <div className="journey-detail">
                <input
                  type="search"
                  placeholder="Request ID or station"
                  aria-label="Find request"
                  value={filter}
                  onChange={(e) => search(e.target.value)}
                />
                <label>
                  <input
                    type="checkbox"
                    checked={wait}
                    onChange={(e) => waiting(e.target.checked)}
                  />{" "}
                  Waiting list only
                </label>
                <span>{result.output.filter(matches).length} matching</span>
              </div>
            )}
            <div className="table-scroll">
              <table className="data-table">
                <thead>
                  <tr>
                    {out.map((n, i) => (
                      <th className={leg === i ? "segment-focus" : ""} key={n}>
                        {exam
                          ? i === 0
                            ? "Hall"
                            : n
                          : ["Request", "From", "To", "Group size", "Seats"][i]}
                      </th>
                    ))}
                    {!exam && <th>Actions</th>}
                  </tr>
                </thead>
                <tbody>
                  {result.output
                    .filter((row) => exam || matches(row))
                    .map((row) => (
                      <tr key={row[0]}>
                        {row.map((n, j) => (
                          <td key={j}>
                            {!exam && (j === 1 || j === 2)
                              ? stations[n - 1]
                              : exam && j === 0
                                ? halls[n - 1]
                                : !exam && j === 4
                                  ? n
                                    ? row[3] === 1
                                      ? seat(n)
                                      : seat(n) + " – " + seat(n + row[3] - 1)
                                    : "Waitlisted"
                                  : n}
                          </td>
                        ))}
                        {!exam && (
                          <td>
                            <div className="row">
                              <Button
                                disabled={busy}
                                onClick={() => editing(row.slice(0, 4))}
                              >
                                Edit #{row[0]}
                              </Button>
                              <Button
                                disabled={busy}
                                onClick={() => {
                                  if (
                                    confirm(
                                      "Cancel request #" +
                                        row[0] +
                                        " and reconsider the waiting list?",
                                    )
                                  )
                                    run(
                                      result.input.filter(
                                        (x) => x[0] !== row[0],
                                      ),
                                    );
                                }}
                              >
                                Cancel #{row[0]}
                              </Button>
                            </div>
                          </td>
                        )}
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
            <p className="padded muted">
              {exam
                ? "This is a simulation. Check unplaced requests before assigning rooms."
                : "FirstSeat is numbered across coaches starting at 1. Zero indicates a waitlisted group. Save a plan to retain coach dimensions."}{" "}
              Saving creates a separate snapshot and leaves inputs unchanged.
            </p>
          </Panel>
        </>
      )}
    </div>
  );
}
