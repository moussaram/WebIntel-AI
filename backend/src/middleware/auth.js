import jwt from "jsonwebtoken";
export function requireAuth(req, res, next) {
  const header = req.get("authorization") || "";
  const match = header.match(/^Bearer\s+(.+)$/i);
  if (!match) return res.status(401).json({ error: "auth_required" });
  try {
    const claims = jwt.verify(match[1], process.env.JWT_SECRET);
    if (!claims.sub) return res.status(401).json({ error: "invalid_token" });
    req.user = { id: claims.sub, plan: claims.plan || "free" };
    next();
  } catch { return res.status(401).json({ error: "invalid_token" }); }
}
