// WordPress leads, in one function (Vercel's Hobby plan allows 12):
// GET lists the site's leads, POST deletes one. The old addresses
// /api/fetch-wp-leads and /api/delete-wp-lead are rewritten here
// (vercel.json).
import fetchLeads from "./_lib/wpLeads/fetchLeads.js";
import deleteLead from "./_lib/wpLeads/deleteLead.js";
import { API_TEXT } from "../src/constants/strings.js";

export default async function handler(req, res) {
  if (req.method === "OPTIONS") {
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type");
    return res.status(200).end();
  }
  if (req.method === "GET") return fetchLeads(req, res);
  if (req.method === "POST") return deleteLead(req, res);
  return res.status(405).json({ error: API_TEXT.methodNotAllowed });
}
