// © 2026-01-01 Example Ltd
// Copyright 2026-01-01 Example Ltd, owner of this code
// Licensed to the owner on 2026-01-01 under MIT
export const header = 1

/** @since 2026-10-01 */
export const since = 2

/**
 * Sends the report.
 * @deprecated 2026-10-01, decided by the owner: use sendSummary
 * @param id the report id
 */
export function sendReport(_id: string): void {}

// API version 2026-10
// Pins API version 2026-10-01 for the payments client
// see https://example.org/2026-12-10/notes
// see www.example.org/2026-12-10/outage-report
// Matches log lines such as "2026-03-02 CI failed"
// The production build reads its config at start-up
// Build 2026-03-02-1 is the CI image tag
export const apiVersion = "2026-10-01"

/**
 * Formats a date.
 * @example
 * // CI, 2026-03-02: the cache test flaked
 * format("2026-03-02")
 */
export function format(_value: string): void {}
