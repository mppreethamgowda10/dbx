const http = require("node:http"),
  fs = require("node:fs"),
  solve = require("./api/solve");
http
  .createServer((req, res) => {
    res.status = (n) => {
      res.statusCode = n;
      return res;
    };
    const url = req.url.split("?")[0];
    if (url === "/api/solve") {
      if (req.method !== "POST") return solve(req, res);
      let body = "";
      req.on("data", (chunk) => {
        body += chunk;
        if (body.length > 8192) req.destroy();
      });
      req.on("end", () => {
        try {
          req.body = JSON.parse(body);
          solve(req, res);
        } catch {
          res.status(400).end();
        }
      });
      return;
    }
    let name = url === "/" ? "index.html" : url.slice(1);
    if (
      !/^(?:studio\/(?:assets\/|wasm\/)?)?[\w.-]+\.(css|html|js|mjs|wasm|woff2|svg|ttf|txt|json)$/.test(
        name,
      )
    )
      return res.status(404).end();
    fs.readFile("public/" + name, (err, data) => {
      if (err) return res.status(404).end();
      res.setHeader(
        "Content-Type",
        {
          html: "text/html; charset=utf-8",
          js: "text/javascript",
          css: "text/css",
          ttf: "font/ttf",
          wasm: "application/wasm",
          mjs: "text/javascript",
          svg: "image/svg+xml",
          woff2: "font/woff2",
          json: "application/json",
        }[name.split(".").pop()] || "text/plain",
      );
      res.end(data);
    });
  })
  .listen(3000, "127.0.0.1", () =>
    console.log("DBX running at http://127.0.0.1:3000"),
  );
