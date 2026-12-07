function tokenize(text) {
  return new Set((text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []).filter((token) => token.length > 1));
}
function scoreRecord(queryTokens, record) {
  const recordTokens = tokenize([...(record.keywords ?? []), ...(record.aliases ?? []), record.title ?? ""].join(" "));
  const matched = [...queryTokens].filter((token) => recordTokens.has(token));
  const overlap = queryTokens.size && recordTokens.size ? matched.length / Math.min(queryTokens.size, recordTokens.size) : 0;
  return { score: Math.min(1, overlap * (0.75 + (record.weight ?? 0.5) * 0.25)), matched_keywords: matched };
}

export function rankImpressions(entries, query) {
  const tokens = tokenize(query);
  return entries.filter(({record}) => !record.status || record.status === "active")
    .map(({record}) => ({ id: record.id, title: record.title, record_path: record.record_path, ...scoreRecord(tokens, record) }))
    .filter((match) => match.score > 0)
    .map((match) => ({...match, score: Number(match.score.toFixed(4))}))
    .sort((a, b) => b.score - a.score);
}
