import http from "node:http";

const PORT = process.env.PORT || 8787;
const OPENAI_API_KEY = process.env.OPENAI_API_KEY;

if (!OPENAI_API_KEY) {
  console.error("Missing OPENAI_API_KEY env var.");
  process.exit(1);
}

const setCors = (res) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
};

const server = http.createServer(async (req, res) => {
  setCors(res);
  if (req.method === "OPTIONS") {
    res.writeHead(204);
    res.end();
    return;
  }

  if (req.method !== "POST") {
    res.writeHead(405);
    res.end("Method Not Allowed");
    return;
  }

  const url = new URL(req.url, `http://${req.headers.host}`);
  if (!url.pathname.startsWith("/v1/")) {
    res.writeHead(404);
    res.end("Not Found");
    return;
  }

  let body = "";
  req.on("data", (chunk) => {
    body += chunk;
  });

  req.on("end", async () => {
    try {
      const response = await fetch(`https://api.openai.com${url.pathname}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${OPENAI_API_KEY}`
        },
        body
      });
      const data = await response.text();
      res.writeHead(response.status, {
        "Content-Type": response.headers.get("content-type") || "application/json"
      });
      res.end(data);
    } catch (error) {
      res.writeHead(500);
      res.end("Proxy error");
    }
  });
});

server.listen(PORT, () => {
  console.log(`S.P.R.O.U.T. proxy listening on http://localhost:${PORT}`);
});
