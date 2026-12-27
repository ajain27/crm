// Local dev server that mirrors Vercel API functions for npm run dev
import express from "express";
import cors from "cors";
import dotenv from "dotenv";

dotenv.config({ path: ".env.local" });

const app = express();
app.use(cors());
// rawBody keeps the exact bytes for webhook signature checks (api/voice.js).
app.use(
  express.json({
    limit: "10mb",
    verify: (req, _res, buf) => {
      req.rawBody = buf;
    },
  }),
);

// Dynamically import the Vercel handler and adapt it to Express
app.post("/api/send-invoice", async (req, res) => {
  const { default: handler } = await import("./api/send-invoice.js");
  await handler(req, res);
});

app.post("/api/send-email", async (req, res) => {
  const { default: handler } = await import("./api/send-email.js");
  await handler(req, res);
});

app.get(["/api/wp-leads", "/api/fetch-wp-leads"], async (req, res) => {
  const { default: handler } = await import("./api/wp-leads.js");
  await handler(req, res);
});

app.post(["/api/wp-leads", "/api/delete-wp-lead"], async (req, res) => {
  const { default: handler } = await import("./api/wp-leads.js");
  await handler(req, res);
});

app.get("/api/send-scheduled-invoices", async (req, res) => {
  const { default: handler } = await import("./api/send-scheduled-invoices.js");
  await handler(req, res);
});

app.get("/api/send-scheduled-lead-emails", async (req, res) => {
  const { default: handler } =
    await import("./api/send-scheduled-lead-emails.js");
  await handler(req, res);
});

app.all("/api/lead-webhook", async (req, res) => {
  const { default: handler } = await import("./api/lead-webhook.js");
  await handler(req, res);
});

app.post("/api/run-comps", async (req, res) => {
  const { default: handler } = await import("./api/run-comps.js");
  await handler(req, res);
});

app.post("/api/market-listings", async (req, res) => {
  const { default: handler } = await import("./api/market-listings.js");
  await handler(req, res);
});

app.all("/api/public-records", async (req, res) => {
  const { handlePublicRecordsRequest } =
    await import("./api/_lib/publicRecords/handler.js");
  await handlePublicRecordsRequest(req, res);
});

app.all("/api/voice", async (req, res) => {
  const { default: handler } = await import("./api/voice.js");
  await handler(req, res);
});

const PORT = 3001;
app.listen(PORT, () =>
  console.log(`Dev API server running at http://localhost:${PORT}`),
);
