// HTTP transport only. No scheduling logic runs in JavaScript.
const { execFileSync } = require("node:child_process");
module.exports = function (req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") return res.status(405).end();
  const data = req.body;
  if (data?.mode === "coach" || data?.mode === "rail" || data?.mode === "range" || data?.mode === "demo") {
    if (
      !Array.isArray(data.values) ||
      (data.mode === "demo" && data.values.length !== 3) ||
      data.values.length > (data.mode === "coach" ? 131 : 98) ||
      !data.values.every((v) => Number.isInteger(v) && v >= 0 && v <= 999)
    )
      return res.status(400).end();
    try {
      res.setHeader("Content-Type", "application/json");
      return res.end(
        execFileSync(process.cwd() + "/engine/dbx", [data.mode], {
          input: data.values.join(" "),
          timeout: 3000,
        }),
      );
    } catch (e) {
      return res.status(e.status === 2 ? 400 : 500).end();
    }
  }
  if (
    typeof data?.search === "string" &&
    /^[a-z0-9 ]{0,32}$/.test(data.search)
  ) {
    res.setHeader("Content-Type", "application/json");
    try {
      return res.end(
        execFileSync(process.cwd() + "/engine/dbx", ["search"], {
          input: data.search,
          timeout: 3000,
        }),
      );
    } catch {
      return res.status(500).end();
    }
  }
  if (
    !Array.isArray(data) ||
    data.length !== 66 ||
    !data.every((n) => Number.isInteger(n) && n >= 0 && n <= 500)
  )
    return res.status(400).end();
  try {
    res.setHeader("Content-Type", "application/json");
    res.end(
      execFileSync(process.cwd() + "/engine/dbx", {
        input: data.join(" "),
        timeout: 3000,
      }),
    );
  } catch (e) {
    res.status(e.status === 2 ? 400 : 500).end();
  }
};
