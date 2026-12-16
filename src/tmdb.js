export async function fetchTmdb(path, signal) {
  const response = await fetch(`/api/tmdb${path}`, { signal });

  if (!response.ok) {
    throw new Error(`TMDB request failed (${response.status})`);
  }

  return response.json();
}

const metadataCache = new Map();
const metadataInFlight = new Map();

export function getCachedMovieMetadata(movieId) {
  return metadataCache.get(Number(movieId)) || null;
}

export async function fetchMovieMetadata(movieId) {
  const id = Number(movieId);
  if (!id) return null;

  if (metadataCache.has(id)) {
    return metadataCache.get(id);
  }

  if (metadataInFlight.has(id)) {
    return metadataInFlight.get(id);
  }

  const request = fetchTmdb(
      `/movie/${id}?append_to_response=watch/providers,release_dates`,
  )
      .then((data) => {
        metadataCache.set(id, data);
        metadataInFlight.delete(id);
        return data;
      })
      .catch((err) => {
        metadataInFlight.delete(id);
        throw err;
      });

  metadataInFlight.set(id, request);
  return request;
}

export function getMovieCertification(movieDetail, region = "CA") {
  const results = movieDetail?.release_dates?.results;
  if (!Array.isArray(results)) return null;

  const pickCert = (countryCode) => {
    const entry = results.find((r) => r.iso_3166_1 === countryCode);
    const match = entry?.release_dates?.find(
        (d) => typeof d.certification === "string" && d.certification.trim(),
    );
    return match ? match.certification.trim() : null;
  };

  const preferred = pickCert("US") || pickCert(region);
  if (preferred) return preferred;

  for (const country of results) {
    const match = country.release_dates?.find(
        (d) => typeof d.certification === "string" && d.certification.trim(),
    );
    if (match) return match.certification.trim();
  }

  return "NR";
}

export function getGoldGlowStyle(voteAverage) {
  if (typeof voteAverage !== "number" || voteAverage < 7.5) {
    return undefined;
  }

  const intensity = Math.min(1, Math.max(0, (voteAverage - 7.5) / 2.5));

  const innerBlur = (10 + intensity * 14).toFixed(1);
  const outerBlur = (20 + intensity * 32).toFixed(1);
  const spread = (1 + intensity * 5).toFixed(1);
  const innerAlpha = (0.35 + intensity * 0.55).toFixed(2);
  const outerAlpha = (0.2 + intensity * 0.45).toFixed(2);
  const borderAlpha = (0.45 + intensity * 0.55).toFixed(2);

  return {
    borderColor: `rgba(212, 175, 55, ${borderAlpha})`,
    boxShadow: [
      "0 12px 26px rgba(0, 0, 0, 0.25)",
      `0 0 ${innerBlur}px ${spread}px rgba(212, 175, 55, ${innerAlpha})`,
      `0 0 ${outerBlur}px ${spread}px rgba(255, 215, 0, ${outerAlpha})`,
    ].join(", "),
  };
}