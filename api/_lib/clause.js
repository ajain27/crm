// Turns a term typed in plain words into an added section of the You Win
// Estates Purchase and Sale Agreement, drafted the way an attorney would:
// complete and workable (definitions, mechanics, what happens if the main
// route fails, releases and indemnities the term implies, survival), and
// fitted to the rest of the agreement, which is sent along so the section
// can name the sections it overrides by number.

import Anthropic from "@anthropic-ai/sdk";
import { API_TEXT } from "../../src/constants/strings.js";

const CLAUDE_MODEL = "claude-opus-5-5";
// Inside run-comps' 60-second limit; a seven-part section takes about 30
// seconds at low effort (medium took over 50).
const CLAUDE_TIMEOUT_MS = 55_000;
export const MAX_CLAUSE_LENGTH = 2000;
export const MAX_AGREEMENT_LENGTH = 60_000;

const CLAUSE_SCHEMA = {
  type: "object",
  properties: {
    title: { type: "string" },
    subsections: {
      type: "array",
      items: {
        type: "object",
        properties: {
          heading: { type: "string" },
          text: { type: "string" },
        },
        required: ["heading", "text"],
        additionalProperties: false,
      },
    },
  },
  required: ["title", "subsections"],
  additionalProperties: false,
};

function clausePrompt(sectionNumber) {
  const section = sectionNumber ? `Section ${sectionNumber}` : "a new section";
  return API_TEXT.youAreAnExperiencedRealEstate(section, sectionNumber || "N");
}

// `context` is { agreement, sectionNumber }: the agreement's text and the
// number the new section gets.
export async function draftClause(text, apiKey, context = {}) {
  const client = new Anthropic({
    apiKey,
    timeout: CLAUDE_TIMEOUT_MS,
    maxRetries: 0,
  });
  const agreement = String(context.agreement || "").trim();
  const sectionNumber = Number(context.sectionNumber) || null;
  const response = await client.beta.messages.create({
    model: CLAUDE_MODEL,
    max_tokens: 8000,
    // If Claude's safety checks decline the request, Anthropic re-runs it
    // on its recommended fallback model.
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    output_config: {
      effort: "low",
      // Guarantees the reply is JSON matching CLAUSE_SCHEMA.
      format: { type: "json_schema", schema: CLAUSE_SCHEMA },
    },
    system: clausePrompt(sectionNumber),
    messages: [
      {
        role: "user",
        content: [
          agreement && `<agreement>\n${agreement}\n</agreement>`,
          `<term>\n${text}\n</term>`,
        ]
          .filter(Boolean)
          .join("\n\n"),
      },
    ],
  });
  if (response.stop_reason === "refusal") {
    throw new Error(API_TEXT.claudeDeclinedToWriteThisClause);
  }
  const reply = response.content.find((block) => block.type === "text")?.text;
  if (!reply || response.stop_reason === "max_tokens") {
    throw new Error(API_TEXT.claudeReturnedNoClause);
  }
  const { title, subsections } = JSON.parse(reply);
  const parts = (subsections || [])
    .map((s) => ({
      heading: String(s.heading || "").trim(),
      text: String(s.text || "").trim(),
    }))
    .filter((s) => s.text);
  if (parts.length === 0) throw new Error(API_TEXT.claudeReturnedNoClause);
  return {
    title: String(title || "ADDITIONAL TERMS")
      .trim()
      .toUpperCase(),
    subsections: parts,
  };
}
