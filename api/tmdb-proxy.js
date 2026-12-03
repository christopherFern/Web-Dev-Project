export default async function handler(req, res) {
  if (req.method !== "GET") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const token = process.env.TMDB_READ_TOKEN;
  if (!token) {
    return res.status(500).json({ error: "TMDB_READ_TOKEN is not configured" });
  }

  const rawPath = req.query.path;
  const path = Array.isArray(rawPath) ? rawPath.join("/") : rawPath || "";
  const pathSegments = path
    .split("/")
    .filter(Boolean)
    .map((segment) => encodeURIComponent(segment));

  if (pathSegments.length === 0) {
    return res.status(400).json({ error: "A TMDB endpoint path is required" });
  }

  const url = new URL(
    `https://api.themoviedb.org/3/${pathSegments.join("/")}`,
  );

  for (const [key, value] of Object.entries(req.query)) {
    if (key === "path") continue;

    for (const item of Array.isArray(value) ? value : [value]) {
      if (typeof item === "string") {
        url.searchParams.append(key, item);
      }
    }
  }

  const response = await fetch(url, {
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/json",
    },
  });
  const body = await response.text();

  res.status(response.status);
  res.setHeader(
    "Content-Type",
    response.headers.get("content-type") || "application/json",
  );
  return res.send(body);
}
