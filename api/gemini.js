const ALLOWED_MODELS = new Set([
  "gemini-2.5-flash",
  "gemini-2.5-flash-lite",
  "gemini-flash-latest",
]);

module.exports = async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: { message: "Method Not Allowed" } });
  }

  const apiKey = process.env.GEMINI_API_KEY || process.env.VITE_GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: { message: "Gemini API key is not configured on the server" } });
  }

  const sbUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const sbAnonKey = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY;

  if (sbUrl && sbAnonKey) {
    const authHeader = req.headers.authorization || "";
    const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
    if (!token) {
      return res.status(401).json({ error: { message: "Missing authorization token" } });
    }
    try {
      const authRes = await fetch(`${sbUrl.replace(/\/$/, "")}/auth/v1/user`, {
        method: "GET",
        headers: {
          apikey: sbAnonKey,
          Authorization: `Bearer ${token}`,
        },
      });
      if (!authRes.ok) {
        return res.status(401).json({ error: { message: "Unauthorized session" } });
      }
    } catch (err) {
      return res.status(401).json({ error: { message: "Session verification failed" } });
    }
  }

  let body = req.body;
  if (typeof body === "string") {
    try {
      body = JSON.parse(body);
    } catch {
      return res.status(400).json({ error: { message: "Invalid JSON body" } });
    }
  }

  const { model, payload } = body || {};
  if (!model || !ALLOWED_MODELS.has(model) || !payload || typeof payload !== "object") {
    return res.status(400).json({ error: { message: "Invalid model or payload" } });
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 25000);

  try {
    const upstream = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        signal: controller.signal,
      }
    );

    const data = await upstream.json();
    return res.status(upstream.status).json(data);
  } catch (err) {
    const status = err.name === "AbortError" ? 504 : 502;
    return res.status(status).json({ error: { message: err.message || "Upstream Gemini request failed" } });
  } finally {
    clearTimeout(timer);
  }
};
