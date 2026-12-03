import { afterEach, expect, test, vi } from "vitest";
import { fetchMovieArticles } from "./gdelt.js";

afterEach(() => {
  vi.unstubAllGlobals();
});

test("filters to English US film coverage and removes duplicate headlines", async () => {
  const articles = [
    {
      title: "Studio confirms sequel release date for popular sci-fi film",
      url: "https://news.example/first-story",
    },
    {
      title: "Popular sci-fi film sequel release date confirmed by studio",
      url: "https://other.example/syndicated-story",
    },
    {
      title: "Director announces a new film project after festival",
      url: "https://news.example/another-story",
    },
  ];
  const fetchMock = vi.fn().mockResolvedValue({
    ok: true,
    text: async () => JSON.stringify({ articles }),
  });
  vi.stubGlobal("fetch", fetchMock);

  const result = await fetchMovieArticles();
  const requestUrl = new URL(fetchMock.mock.calls[0][0]);

  const query = requestUrl.searchParams.get("query");
  expect(query).toContain("sourcelang:english");
  expect(query).toContain("sourcecountry:unitedstates");
  expect(query).toContain('"movie star"');
  expect(query.match(/\bOR\b/g)).toHaveLength(11);
  expect(result).toHaveLength(2);
  expect(result.map((article) => article.url)).toEqual([
    articles[0].url,
    articles[2].url,
  ]);
});

test("surfaces GDELT plain-text query errors", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue({
      ok: true,
      text: async () => "Your query is invalid",
    }),
  );

  await expect(fetchMovieArticles()).rejects.toThrow(
    "GDELT returned a non-JSON response: Your query is invalid",
  );
});
