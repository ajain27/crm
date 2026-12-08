// Creates (or updates) the ElevenLabs side of the You Win Estates voice
// agent: the 12 CRM webhook tools, the post-call webhook, and the "Alex"
// agent itself. Safe to re-run after editing the prompt or tools.
//
//   node scripts/setup-voice-agent.mjs
//
// Reads from .env.local:
//   ELEVENLABS_API_KEY            required
//   VOICE_TOOL_SECRET             required (any long random string; also set in Vercel)
//   VOICE_PUBLIC_BASE_URL         required, e.g. https://your-app.vercel.app
//   ACQUISITIONS_TRANSFER_NUMBER  optional, E.164 number for live transfers
//   ELEVENLABS_VOICE_ID           optional, a voice from your ElevenLabs voice library
//   ELEVENLABS_LLM                optional (default gemini-2.5-flash)
//
// IDs it creates are kept in scripts/voice-agent.ids.json so a re-run
// updates them instead of creating duplicates.

import dotenv from "dotenv";
import { existsSync, readFileSync, writeFileSync } from "fs";
import { dirname, join } from "path";
import { fileURLToPath } from "url";
import {
  AGENT_NAME,
  DATA_COLLECTION,
  FIRST_MESSAGE,
  SYSTEM_PROMPT,
} from "../api/_lib/voice/prompt.js";
import { TOOL_DEFS, toolConfig } from "../api/_lib/voice/toolDefs.js";
import { elevenLabsRequest } from "../api/_lib/voice/elevenlabs.js";

dotenv.config({ path: ".env.local" });

const here = dirname(fileURLToPath(import.meta.url));
const ID_FILE = join(here, "voice-agent.ids.json");

const apiKey = process.env.ELEVENLABS_API_KEY;
const secret = process.env.VOICE_TOOL_SECRET;
const baseUrl = process.env.VOICE_PUBLIC_BASE_URL;
const transferNumber = process.env.ACQUISITIONS_TRANSFER_NUMBER || "";
const voiceId = process.env.ELEVENLABS_VOICE_ID || "";
const llm = process.env.ELEVENLABS_LLM || "gemini-2.5-flash";

const missing = [
  ["ELEVENLABS_API_KEY", apiKey],
  ["VOICE_TOOL_SECRET", secret],
  ["VOICE_PUBLIC_BASE_URL", baseUrl],
].filter(([, v]) => !v);
if (missing.length) {
  console.error(`Missing in .env.local: ${missing.map(([k]) => k).join(", ")}`);
  process.exit(1);
}
if (/localhost|127\.0\.0\.1/.test(baseUrl)) {
  console.error("VOICE_PUBLIC_BASE_URL must be reachable from the internet (your Vercel URL, or an ngrok/cloudflared tunnel for local testing).");
  process.exit(1);
}

const api = (method, path, body) => elevenLabsRequest(apiKey, method, path, body);
const ids = existsSync(ID_FILE) ? JSON.parse(readFileSync(ID_FILE, "utf8")) : {};
ids.tools ||= {};
const save = () => writeFileSync(ID_FILE, JSON.stringify(ids, null, 2) + "\n");

// 1. Webhook tools.
for (const def of TOOL_DEFS) {
  const body = { tool_config: toolConfig(def, { baseUrl, secret }) };
  if (ids.tools[def.name]) {
    await api("PATCH", `/v1/convai/tools/${ids.tools[def.name]}`, body);
    console.log(`✓ updated tool ${def.name}`);
  } else {
    const created = await api("POST", "/v1/convai/tools", body);
    ids.tools[def.name] = created.id;
    save();
    console.log(`✓ created tool ${def.name}`);
  }
}

// 2. Post-call webhook (HMAC-signed).
let newWebhookSecret = "";
if (!ids.postCallWebhookId) {
  const created = await api("POST", "/v1/workspace/webhooks", {
    settings: {
      auth_type: "hmac",
      name: "You Win Estates CRM – post-call",
      webhook_url: `${baseUrl.replace(/\/$/, "")}/api/voice?action=webhook`,
    },
  });
  ids.postCallWebhookId = created.webhook_id;
  newWebhookSecret = created.webhook_secret || "";
  save();
  console.log("✓ created post-call webhook");
}

// 3. The agent.
const builtInTools = {
  end_call: {
    type: "system",
    name: "end_call",
    description: "End the call after the closing line, or when the seller asks to end it.",
    params: { system_tool_type: "end_call" },
  },
  voicemail_detection: {
    type: "system",
    name: "voicemail_detection",
    description: "Detect voicemail or an answering machine.",
    // No message is left: hang up on voicemail.
    params: { system_tool_type: "voicemail_detection" },
  },
};
if (transferNumber) {
  builtInTools.transfer_to_number = {
    type: "system",
    name: "transfer_to_number",
    description: "Transfer the call to an acquisitions specialist.",
    params: {
      system_tool_type: "transfer_to_number",
      transfers: [
        {
          transfer_destination: { type: "phone", phone_number: transferNumber },
          condition: "Only after transfer_to_human returned available: true and the seller agreed to be transferred.",
          transfer_type: "conference",
        },
      ],
    },
  };
}

const agentBody = {
  name: AGENT_NAME,
  conversation_config: {
    agent: {
      first_message: FIRST_MESSAGE,
      language: "en",
      prompt: {
        prompt: SYSTEM_PROMPT,
        llm,
        temperature: 0.3,
        tool_ids: TOOL_DEFS.map((d) => ids.tools[d.name]),
        built_in_tools: builtInTools,
        timezone: process.env.VOICE_BUSINESS_TIMEZONE || "America/Los_Angeles",
      },
    },
    ...(voiceId ? { tts: { voice_id: voiceId } } : {}),
    conversation: { max_duration_seconds: 900 },
  },
  platform_settings: {
    data_collection: DATA_COLLECTION,
    overrides: { enable_conversation_initiation_client_data_from_webhook: true },
    workspace_overrides: {
      conversation_initiation_client_data_webhook: {
        url: `${baseUrl.replace(/\/$/, "")}/api/voice?action=inbound`,
        request_headers: { "X-Agent-Secret": secret },
      },
      webhooks: {
        post_call_webhook_id: ids.postCallWebhookId,
        events: ["transcript", "call_initiation_failure", "answering_machine_detection"],
      },
    },
  },
};

if (ids.agentId) {
  await api("PATCH", `/v1/convai/agents/${ids.agentId}`, agentBody);
  console.log(`✓ updated agent ${ids.agentId}`);
} else {
  const created = await api("POST", "/v1/convai/agents/create", agentBody);
  ids.agentId = created.agent_id;
  save();
  console.log(`✓ created agent ${ids.agentId}`);
}

console.log("\nAdd these to Vercel (and .env.local):");
console.log(`  ELEVENLABS_AGENT_ID=${ids.agentId}`);
if (newWebhookSecret) {
  console.log(`  ELEVENLABS_WEBHOOK_SECRET=${newWebhookSecret}`);
  console.log("  (shown once — store it now)");
}
console.log("\nThen in ElevenLabs → Agents → Phone Numbers: import your Twilio number,");
console.log("assign it to this agent (for inbound calls), and copy its ID into ELEVENLABS_PHONE_NUMBER_ID.");
