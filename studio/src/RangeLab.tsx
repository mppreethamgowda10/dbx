import { useState, useEffect } from "react";
import { Button, PageHeader } from "./ui";
import "./range.css";
const seed = [12, 6, 18, 9, 4, 21, 8, 13, 15, 3, 17, 10, 11, 7, 16, 5];
const names = ["Linear scan", "Prefix sums", "Segment tree"];
function pos(i: number) {
  const d = Math.floor(Math.log2(i)),
    n = 2 ** d;
  return [(960 * (i - n + 0.5)) / n, 25 + d * 62];
}
type Run = { tree: number[]; path: number[]; cost: number[]; sum: number };
export default function RangeLab() {
  const [lo, L] = useState(1),
    [hi, H] = useState(14),
    [w, W] = useState(25),
    [a, A] = useState(seed),
    [r, R] = useState<Run>(),
    [step, S] = useState(0),
    [play, P] = useState(false),
    [err, E] = useState(false);
  useEffect(() => {
    let current = true;
    E(false);
    R(undefined);
    P(false);
    const id = setTimeout(async () => {
      try {
        const res = await fetch("/api/solve", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ mode: "range", values: [lo, hi, w, ...a] }),
        });
        if (!res.ok) throw Error();
        const d: Run = await res.json();
        if (current) {
          R(d);
          S(d.path.length);
        }
      } catch {
        if (current) E(true);
      }
    }, 90);
    return () => {
      current = false;
      clearTimeout(id);
    };
  }, [lo, hi, w, a]);
  useEffect(() => {
    if (!play || !r) return;
    if (step >= r.path.length) {
      P(false);
      return;
    }
    const timer = setTimeout(() => S(step + 1), 800);
    return () => clearTimeout(timer);
  }, [play, step, r]);
  const used = r?.path.slice(0, step) || [];
  return (
    <section className="rangeLab">
      <PageHeader
        eyebrow="ENGINE LAB / C17"
        title="Index performance"
        description="Find the sum across a range of records. Change the workload and see when maintaining an index costs more than scanning."
        actions={
          <Button
            onClick={() => {
              L(1);
              H(14);
              W(25);
              A(seed);
              P(false);
              S(3);
            }}
          >
            Reset
          </Button>
        }
      />
      <div className="rlControls">
        {["First ID", "Last ID", "Updates per 100 operations"].map(
          (label, i) => (
            <label key={label}>
              {label} <b>{[lo, hi, w][i]}</b>
              <input
                type="range"
                min={[1, lo, 0][i]}
                max={[hi, 16, 100][i]}
                value={[lo, hi, w][i]}
                onChange={(e) => [L, H, W][i](+e.target.value)}
              />
            </label>
          ),
        )}
      </div>
      {err ? (
        <p role="alert">
          C engine unavailable. Start the integrated DBX server and retry.
        </p>
      ) : !r ? (
        <p>Running experiment…</p>
      ) : (
        <>
          <div className="rlBoard">
            <header>
              <strong>Segment tree</strong>
              <span>
                SUM · ID {lo}–{hi}
              </span>
              <Button
                onClick={() => {
                  S(0);
                  P(true);
                }}
              >
                Replay
              </Button>
              <Button disabled={!step} onClick={()=>{P(false);S(step-1)}}>Previous</Button>
              <Button
                disabled={step === r.path.length}
                onClick={() => {
                  P(false);
                  S(step + 1);
                }}
              >
                Next node
              </Button>
            </header>
            <div style={{ overflowX: "auto" }}>
              <svg
                viewBox="0 0 960 330"
                role="img"
                aria-label="Segment tree with the contributing sums highlighted"
              >
                {r.tree.map(
                  (_, i) =>
                    i > 1 && (
                      <path
                        key={i}
                        d={"M" + pos(i >> 1) + " L" + pos(i)}
                        stroke="#879e97"
                      />
                    ),
                )}
                {r.tree.map((v, i) => {
                  if (!i) return null;
                  const [x, y] = pos(i),
                    active = used.includes(i),
                    inside = i >= lo + 15 && i <= hi + 15;
                  return (
                    <g key={i} transform={"translate(" + x + "," + y + ")"}>
                      <rect
                        x="-23"
                        y="-16"
                        width="46"
                        height="32"
                        rx="5"
                        fill={active ? "#b45128" : "var(--surface-raised)"}
                        stroke={inside ? "var(--accent-text)" : "#879e97"}
                      />
                      <text y="5" fill={active ? "white" : "var(--text)"}>
                        {v}
                      </text>
                      {i >= 16 && (
                        <text y="45" fill={inside ? "var(--accent-text)" : "var(--muted)"}>
                          {i - 15}
                        </text>
                      )}
                    </g>
                  );
                })}
              </svg>
            </div>
            <footer>
              <span>
                {step} / {r.path.length} nodes
              </span>
              <strong>
                {used.map((i) => r.tree[i]).join(" + ") || "0"} ={" "}
                {used.reduce((s, i) => s + r.tree[i], 0)}
              </strong>
              <span>Scan total · {r.sum}</span>
            </footer>
          </div>
          <details>
            <summary>Edit the 16 sample values</summary>
            <div className="rlEdit">
              {a.map((v, i) => (
                <label key={i}>
                  ID {i + 1}
                  <input
                    type="number"
                    min="0"
                    max="999"
                    value={v}
                    onChange={(e) =>
                      A(
                        a.map((x, j) =>
                          i === j
                            ? Math.max(
                                0,
                                Math.min(999, Math.floor(+e.target.value)),
                              )
                            : x,
                        ),
                      )
                    }
                  />
                </label>
              ))}
            </div>
          </details>
          <div className="rlCompare">
            <header>
              <strong>Cell accesses</strong>
              <span>
                {100 - w} reads · {w} updates
              </span>
              {[0, 25, 90].map((q, i) => (
                <Button key={q} onClick={() => W(q)}>
                  {["Read only", "Mixed", "Write heavy"][i]}
                </Button>
              ))}
            </header>
            {names.map((n, i) => (
              <div key={n} className="rlRow">
                <span>{n}</span>
                <div>
                  <div
                    style={{
                      width: (r.cost[i] * 100) / Math.max(...r.cost) + "%",
                      background:
                        r.cost[i] === Math.min(...r.cost)
                          ? "var(--accent)"
                          : "#96ada6",
                    }}
                  />
                </div>
                <b>{r.cost[i]}</b>
              </div>
            ))}
            <p>
              Lowest cost ·{" "}
              {names
                .filter((_, i) => r.cost[i] === Math.min(...r.cost))
                .join(" / ")}
            </p>
            <div className="decision">
              {["A scan reads each selected value but updates only one record.", "Prefix sums need only two reads per range. Every update changes all following sums.", "The tree reads only the highlighted groups and updates five nodes per increment."][r.cost.indexOf(Math.min(...r.cost))]}
              {" "}Compared with the highest cost, this saves <b>{Math.max(...r.cost)-Math.min(...r.cost)} cell accesses</b>.
            </div>
            <small>
              Each cell read or write counts once. The C engine repeats the
              selected range and interleaves deterministic single-record
              increments on private copies. It checks every sum against a scan.
              Index construction and elapsed time are excluded.
            </small>
          </div>
        </>
      )}
    </section>
  );
}
