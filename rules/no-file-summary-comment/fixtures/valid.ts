#!/usr/bin/env bun
// Copyright 2026 Example Corp. Licensed under the MIT license.

// eslint-disable no-console

// Reports go to stderr because the CI log parser reads stdout.

// Checks run in order. The first failure stops the rest.

// Builds one client, so every request shares one connection pool.

// Exports the parser; do not import the lexer directly.

/* Reads the config once at startup. */

// Biome keeps comments as token trivia, so each comment belongs to one token.

// Loads the "Reports the totals." text from the "Checks" table
// and needs network access for the rate lookup.
import { readFileSync } from "node:fs"

// Reads the file at startup.
export function load(): string {
  return readFileSync("config.json", "utf8")
}
