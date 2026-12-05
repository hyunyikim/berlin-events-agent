import { test } from "node:test";
import assert from "node:assert/strict";

import { generateDedupKey, normalizeLink } from "./dedup.js";

test("spellings of the same page give the same link", () => {
  const variants = [
    "https://www.berghain.berlin/en/event/12345/",
    "https://berghain.berlin/en/event/12345",
    "https://berghain.berlin/en/event/12345?utm_source=google",
    "https://berghain.berlin/en/event/12345#tickets",
    "http://Berghain.BERLIN/en/event/12345",
  ];
  for (const link of variants) {
    assert.equal(normalizeLink(link), "berghain.berlin/en/event/12345", link);
  }
});

test("keeps params that identify the event", () => {
  assert.notEqual(
    normalizeLink("https://example.com/event?id=1"),
    normalizeLink("https://example.com/event?id=2"),
  );
});

test("drops tracking params but keeps the rest, sorted", () => {
  assert.equal(
    normalizeLink("https://example.com/e?utm_medium=x&b=2&fbclid=abc&a=1"),
    "example.com/e?a=1&b=2",
  );
});

test("keeps path case", () => {
  assert.notEqual(
    normalizeLink("https://example.com/Event/ABC"),
    normalizeLink("https://example.com/event/abc"),
  );
});

test("root path doesn't crash or leave a stray slash", () => {
  assert.equal(normalizeLink("https://example.com/"), "example.com");
});

test("same link on two dates gives two keys", () => {
  const link = "https://example.com/event/1";
  assert.notEqual(
    generateDedupKey({ link, startDate: "2026-12-12" }),
    generateDedupKey({ link, startDate: "2026-12-13" }),
  );
});
