import { useState } from "react";
import { api } from "./api";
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
  input: number[][];
  output: number[][];
  map: number[];
  detail: string;
  stats: (string | number)[];
  plan: string;
  seatCount: number;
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
  await sql(
    "CREATE TABLE " +
      name +
      " (ID INT PRIMARY KEY, " +
      cols
        .slice(1)
        .map((col) => col + " INT")
        .join(", ") +
      ");",
  );
  for (const row of records)
    await sql("INSERT INTO " + name + " VALUES (" + row.join(", ") + ");");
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
  const [count, setCount] = useState(8);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState("");
  async function run() {
    setBusy(true);
    setError("");
    setResult(null);
    setSaved("");
    try {
      if (!exists) await create(source, cols, exam ? rooms : journeys);
      const read = await sql(query);
      const rows = read.rows as number[][];
      if (
        !rows?.length ||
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
            (exam ? "exactly eight" : "one to 32") +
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
        (count < 1 ||
          count > 24 ||
          !Number.isInteger(count) ||
          rows.some(
            ([, a, b, g]) => a < 1 || a >= b || b > 8 || g < 1 || g > 24,
          ))
      )
        throw Error(
          "Choose 1–24 seats and party sizes. Each trip needs a departure before its arrival, within stations 1–8.",
        );
      const mask = rows.reduce((m, row, i) => m | (row[5] << i), 0);
      const payload = exam
        ? [
            0,
            mask,
            ...rows.flatMap(([, c, a, d, s]) => [c, a, d, s, 0, 0, 0, 0]),
          ]
        : {
            mode: "rail",
            values: [
              count,
              rows.length,
              ...rows.flatMap((row) => row.slice(1)),
            ],
          };
      const resp = await fetch("/api/solve", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!resp.ok)
        throw Error("The native C solver did not accept this request.");
      const data = await resp.json();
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
      setResult({
        input: rows,
        output,
        map: data.map || [],
        seatCount: count,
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
          : [data.filled, output.filter((row) => !row[4]).length, count],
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
      setError(String(e) + " · Inspect " + name + " for partial rows.");
    } finally {
      await refresh();
      setBusy(false);
    }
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
      <Panel
        title={exam ? "Room allocation" : "Journey requests"}
        sub={
          exists
            ? "Records are processed in ascending ID order."
            : "Create the example table once, then edit its records in Tables."
        }
        action={
          <Button variant="primary" disabled={busy} onClick={run}>
            {busy
              ? "Working…"
              : exists
                ? "Run from table"
                : "Create sample & run"}
          </Button>
        }
      >
        <div className="padded">
          <details className="query-source"><summary>Source table · {source}</summary><code>{query}</code></details>
          <div className="row use-actions">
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
                Coach seats{" "}
                <input
                  type="number"
                  min={1}
                  max={24}
                  value={count || ""}
                  onChange={(e) => {
                    setCount(+e.target.value);
                    setResult(null);
                    setSaved("");
                  }}
                  disabled={busy}
                />
              </label>
            )}
          </div>
          {exam ? <details className="query-source"><summary>Room and accessibility fields</summary>
            <p className="muted">Set Closed to 1 to exclude a room. StepFree counts accessible seats. NeedsAccess counts students who require one. Unplaced students are listed against their original room.</p></details> :
            <ol className="station-line" aria-label="Station sequence">{stations.map((name,i)=><li key={name}><b>{i+1}</b>{name}</li>)}</ol>}

        </div>
      </Panel>
      {error && <ErrorBox message={error} />}
      {result && (
        <>
          <div className="use-stats">
            {(exam
              ? ["Seated", "Moved", "Unplaced"]
              : ["Passengers seated", "Groups waiting", "Seats in coach"]
            ).map((title, i) => (
              <div className="metric-card" key={title}>
                <span className="muted">{title}</span>
                <h2>{result.stats[i]}</h2>
              </div>
            ))}
          </div>
          {!exam && (
            <Panel
              title="Coach occupancy"
              sub="Select a journey segment to inspect seat availability."
            >
              <div className="journey-detail">
                <label>Journey segment <select value={leg} onChange={e=>setLeg(Number(e.target.value))}>{stations.slice(1).map((name,i)=><option key={name} value={i}>{stations[i]} → {name}</option>)}</select></label>
                <strong>{result.map.filter(mask=>!(mask & (1<<leg))).length} of {result.seatCount} seats available</strong>
              </div>
              <div className="table-scroll">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Seat</th>
                      {stations.slice(1).map((n, i) => (
                        <th className={leg===i?"segment-focus":""} key={n}>
                          {i + 1} → {i + 2}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {result.map.map((mask, i) => (
                      <tr key={i}>
                        <td>{i + 1}</td>
                        {stations.slice(1).map((n, j) => (
                          <td className={leg===j?"segment-focus":""} key={n}>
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
            <div className="table-scroll">
              <table className="data-table">
                <thead>
                  <tr>
                    {out.map((n, i) => (
                      <th className={leg===i?"segment-focus":""} key={n}>{exam ? n : ["Request","From","To","Group size","Seats"][i]}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {result.output.map((row) => (
                    <tr key={row[0]}>
                      {row.map((n, j) => (
                        <td key={j}>
                          {!exam && (j===1||j===2) ? stations[n-1] : !exam && j === 4
                            ? n
                              ? row[3]===1 ? n : n + "–" + (n + row[3] - 1)
                              : "Waitlisted"
                            : n}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="padded muted">
              {exam
                ? "This is a simulation. Check unplaced requests before assigning rooms."
                : "A saved FirstSeat of 0 indicates a waitlisted group. This is a simulated coach."}{" "}
              Saving creates a separate snapshot and leaves inputs unchanged.
            </p>
          </Panel>
        </>
      )}
    </div>
  );
}
