const GDELT_URL = "https://api.gdeltproject.org/api/v2/doc/doc";
const TITLE_STOP_WORDS = new Set([
  "a",
  "an",
  "and",
  "are",
  "as",
  "at",
  "be",
  "by",
  "for",
  "from",
  "in",
  "is",
  "of",
  "on",
  "or",
  "the",
  "to",
  "was",
  "were",
  "with",
]);

function getTitleWords(title) {
  return title
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .split(/\s+/)
    .filter((word) => word && !TITLE_STOP_WORDS.has(word));
}

function hasMatchingHeadline(title, otherTitle) {
  const words = new Set(getTitleWords(title));
  const otherWords = new Set(getTitleWords(otherTitle));

  if ([...words].every((word) => otherWords.has(word)) &&
      [...otherWords].every((word) => words.has(word))) {
    return true;
  }

  if (words.size < 4 || otherWords.size < 4) {
    return false;
  }

  let sharedWords = 0;
  for (const word of words) {
    if (otherWords.has(word)) {
      sharedWords += 1;
    }
  }

  return sharedWords / Math.min(words.size, otherWords.size) >= 0.85;
}

export async function fetchMovieArticles(signal) {
  const params = new URLSearchParams({
    query: 'sourcelang:english sourcecountry:unitedstates ("film industry" OR "movie industry" OR "box office" OR "film festival" OR "movie star" OR "film star" OR "film director" OR "film actor" OR "movie actor" OR "film actress" OR "movie actress" OR "casting director")',
    mode: "ArtList",
    format: "json",
    maxrecords: "10",
    timespan: "1d",
    sort: "datedesc",
  });

  const response = await fetch(`${GDELT_URL}?${params}`, { signal });

  if (!response.ok) {
    throw new Error(`GDELT request failed (${response.status})`);
  }

  const responseBody = await response.text();
  let data;

  try {
    data = JSON.parse(responseBody);
  } catch {
    throw new Error(
      `GDELT returned a non-JSON response: ${responseBody.slice(0, 200)}`,
    );
  }

  if (!Array.isArray(data.articles)) {
    throw new Error("GDELT returned an unexpected response.");
  }

  const uniqueArticles = [];

  for (const article of data.articles) {
    if (
      typeof article.title !== "string" ||
      !article.title.trim() ||
      typeof article.url !== "string" ||
      !article.url.trim()
    ) {
      continue;
    }

    const isDuplicate = uniqueArticles.some(
      (existingArticle) =>
        existingArticle.url === article.url ||
        hasMatchingHeadline(article.title, existingArticle.title),
    );

    if (!isDuplicate) {
      uniqueArticles.push(article);
    }
  }

  return uniqueArticles;
}