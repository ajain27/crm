import axios from "axios";
import { API_TEXT } from "../src/constants/strings.js";

export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Credentials", "true");
  res.setHeader("Access-Control-Allow-Origin", req.headers.origin || "*");
  res.setHeader(
    "Access-Control-Allow-Methods",
    "GET,OPTIONS,PATCH,DELETE,POST,PUT"
  );
  res.setHeader(
    "Access-Control-Allow-Headers",
    "X-CSRF-Token, X-Requested-With, Accept, Accept-Version, Content-Length, Content-MD5, Content-Type, Date, X-Api-Version"
  );

  if (req.method === "OPTIONS") {
    res.status(200).end();
    return;
  }

  if (req.method !== "POST") {
    return res.status(405).json({ error: API_TEXT.methodNotAllowed });
  }

  try {
    const { code, redirectUri } = req.body;

    if (!code || !redirectUri) {
      return res
        .status(400)
        .json({ error: API_TEXT.missingCodeOrRedirecturi });
    }

    const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID;
    const GOOGLE_CLIENT_SECRET = process.env.GOOGLE_CLIENT_SECRET;

    if (!GOOGLE_CLIENT_ID || !GOOGLE_CLIENT_SECRET) {
      console.error("Google credentials not configured");
      return res.status(500).json({
        error: API_TEXT.serverNotConfigured,
        details: "Google credentials missing",
      });
    }

    const response = await axios.post("https://oauth2.googleapis.com/token", {
      client_id: GOOGLE_CLIENT_ID,
      client_secret: GOOGLE_CLIENT_SECRET,
      code: code,
      grant_type: "authorization_code",
      redirect_uri: redirectUri,
    });

    const { access_token, refresh_token, id_token, expires_in } =
      response.data;

    return res.status(200).json({
      success: true,
      accessToken: access_token,
      refreshToken: refresh_token,
      idToken: id_token,
      expiresIn: expires_in,
    });
  } catch (error) {
    console.error(
      "Token exchange error:",
      error.response?.data || error.message
    );
    return res.status(500).json({
      error: API_TEXT.failedToExchangeCodeForToken,
      details: error.response?.data?.error_description || error.message,
    });
  }
}
