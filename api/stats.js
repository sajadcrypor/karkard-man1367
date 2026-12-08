export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store, max-age=0");
  if (req.method !== "GET") return res.status(405).json({ error: "Method not allowed" });
  const expected = process.env.DASHBOARD_PASSWORD;
  const token = process.env.GOATCOUNTER_API_KEY;
  if (!expected || !token) return res.status(503).json({ error: "تنظیمات محرمانه داشبورد هنوز کامل نشده است." });
  const auth = req.headers.authorization || "";
  if (!auth.startsWith("Basic ")) return res.status(401).json({ error: "Unauthorized" });
  let supplied = "";
  try { supplied = Buffer.from(auth.slice(6), "base64").toString("utf8").split(":").slice(1).join(":"); } catch {}
  if (supplied !== expected) return res.status(401).json({ error: "Unauthorized" });
  const base = "https://karkard-man.goatcounter.com/api/v0";
  const end = new Date(); end.setUTCMinutes(0, 0, 0);
  const start30 = new Date(end); start30.setUTCDate(start30.getUTCDate() - 30);
  const start7 = new Date(end); start7.setUTCDate(start7.getUTCDate() - 7);
  const startToday = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), end.getUTCDate()));
  const iso = d => d.toISOString();
  const get = async (path, start) => {
    const u = new URL(base + path); u.searchParams.set("start", iso(start)); u.searchParams.set("end", iso(end));
    const r = await fetch(u, { headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" } });
    if (!r.ok) throw new Error("GoatCounter API returned " + r.status);
    return r.json();
  };
  try {
    const [month, week, today, paths, browsers, locations] = await Promise.all([
      get("/stats/total", start30), get("/stats/total", start7), get("/stats/total", startToday),
      get("/stats/hits", start30), get("/stats/browsers", start30), get("/stats/locations", start30)
    ]);
    const daily = month.stats || [];
    const sumDaily = arr => (arr || []).reduce((s, x) => s + Number(x.daily || 0), 0);
    return res.status(200).json({
      monthVisitors: Number(month.total || 0), todayViews: sumDaily(today.stats),
      weekViews: sumDaily(week.stats), allViews: Number(month.total || 0),
      daily, paths: paths.hits || paths.stats || [], browsers: browsers.stats || [],
      locations: locations.stats || []
    });
  } catch (e) {
    return res.status(502).json({ error: "آمار از GoatCounter دریافت نشد؛ دسترسی کلید API را بررسی کن." });
  }
}