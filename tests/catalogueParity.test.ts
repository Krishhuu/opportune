import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { OPPORTUNITIES_CATALOGUE } from '../src/data/opportunities.ts';
import { isSafeExternalUrl } from '../src/lib/security/url.ts';

interface ParsedSeedRow {
  id: string;
  title: string;
  organization: string;
  category: string;
  deadline: string | null;
  deadline_note: string;
  mode: string | null;
  official_url: string | null;
  source_url: string | null;
  verification_status: string;
  is_demo: boolean;
  funding_type: string;
  interest_tags: string[];
  cycle_open_date?: string | null;
  cycle_label?: string;
  is_recurring?: boolean;
  recurrence_pattern?: string;
  recurrence_config?: string;
  deadline_confidence?: string;
  verification_notes?: string;
}

function splitTopLevelSqlArgs(body: string): string[] {
  const args: string[] = [];
  let current = '';
  let inString = false;
  let bracketDepth = 0;
  let parenDepth = 0;

  for (let i = 0; i < body.length; i++) {
    const ch = body[i];
    if (inString) {
      current += ch;
      if (ch === "'") {
        if (body[i + 1] === "'") {
          current += "'";
          i++;
        } else {
          inString = false;
        }
      }
      continue;
    }

    if (ch === "'") {
      inString = true;
      current += ch;
    } else if (ch === '[') {
      bracketDepth++;
      current += ch;
    } else if (ch === ']') {
      bracketDepth = Math.max(0, bracketDepth - 1);
      current += ch;
    } else if (ch === '(') {
      parenDepth++;
      current += ch;
    } else if (ch === ')') {
      parenDepth = Math.max(0, parenDepth - 1);
      current += ch;
    } else if (ch === ',' && bracketDepth === 0 && parenDepth === 0) {
      args.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  if (current.trim()) args.push(current.trim());
  return args;
}

function unquoteSqlString(expr: string): string {
  const stripped = expr.replace(/::[a-z0-9_\[\]]+$/i, '').trim();
  if (!stripped.startsWith("'") || !stripped.endsWith("'")) {
    throw new Error(`Expected SQL string literal, got: ${expr}`);
  }
  return stripped.slice(1, -1).replace(/''/g, "'");
}

function parseSqlValue(expr: string): unknown {
  const trimmed = expr.trim();
  if (/^NULL$/i.test(trimmed)) return null;
  if (/^true$/i.test(trimmed)) return true;
  if (/^false$/i.test(trimmed)) return false;

  if (/^ARRAY\[/i.test(trimmed)) {
    const startIdx = trimmed.indexOf('[');
    const castIdx = trimmed.lastIndexOf(']::');
    const endIdx = castIdx !== -1 ? castIdx : trimmed.lastIndexOf(']');
    if (startIdx === -1 || endIdx <= startIdx) return [];
    const inner = trimmed.slice(startIdx + 1, endIdx).trim();
    if (!inner) return [];
    return splitTopLevelSqlArgs(inner).map((item) => unquoteSqlString(item));
  }

  return unquoteSqlString(trimmed);
}

function parseSeedOpportunitiesSql(sqlText: string): ParsedSeedRow[] {
  const rows: ParsedSeedRow[] = [];
  const stmtRegex =
    /INSERT\s+INTO\s+public\.opportunities\s*\(([\s\S]*?)\)\s*VALUES\s*\(([\s\S]*?)\)\s*ON\s+CONFLICT/gi;

  let match: RegExpExecArray | null;
  while ((match = stmtRegex.exec(sqlText)) !== null) {
    const columns = match[1]
      .split(',')
      .map((c) => c.trim())
      .filter(Boolean);
    const rawValues = splitTopLevelSqlArgs(match[2]);
    assert.equal(
      rawValues.length,
      columns.length,
      `Column/value count mismatch in seed SQL (${columns.length} cols vs ${rawValues.length} vals)`,
    );

    const record: Record<string, unknown> = {};
    columns.forEach((col, idx) => {
      record[col] = parseSqlValue(rawValues[idx]);
    });
    rows.push(record as unknown as ParsedSeedRow);
  }

  return rows;
}

describe('Phase 2F.2 — Catalogue Integrity & Staging Seed Parity', () => {
  const seedSql = fs.readFileSync(
    new URL('../supabase/seed_opportunities_staging.sql', import.meta.url),
    'utf8',
  );
  const seedRows = parseSeedOpportunitiesSql(seedSql);

  it('enforces unique slug IDs, HTTPS URLs on real listings, and clean demo separation', () => {
    const seen = new Set<string>();
    for (const opp of OPPORTUNITIES_CATALOGUE) {
      assert.match(opp.id, /^[a-z0-9-]{3,80}$/, `Invalid slug ID: ${opp.id}`);
      assert.equal(seen.has(opp.id), false, `Duplicate ID: ${opp.id}`);
      seen.add(opp.id);

      if (opp.isDemo) {
        assert.equal(opp.verificationStatus, 'demo_data');
      } else {
        assert.equal(
          isSafeExternalUrl(opp.officialUrl),
          true,
          `Real listing ${opp.id} must have a valid HTTPS officialUrl`,
        );
        if (opp.sourceUrl) {
          assert.equal(
            isSafeExternalUrl(opp.sourceUrl),
            true,
            `Real listing ${opp.id} must have a valid HTTPS sourceUrl`,
          );
        }
      }
    }

    assert.equal(
      seedRows.some((r) => r.is_demo === true),
      false,
      'Staging seed must not contain demo records',
    );
  });

  it('keeps local non-demo catalogue and staging seed SQL in exact parity', () => {
    const localReal = OPPORTUNITIES_CATALOGUE.filter((o) => !o.isDemo);
    assert.equal(seedRows.length, localReal.length);

    const seedById = new Map(seedRows.map((r) => [r.id, r]));
    for (const opp of localReal) {
      const seeded = seedById.get(opp.id);
      assert.ok(seeded, `Missing from staging seed SQL: ${opp.id}`);
      assert.equal(seeded.title, opp.title, `Title mismatch for ${opp.id}`);
      assert.equal(seeded.organization, opp.organization, `Organization mismatch for ${opp.id}`);
      assert.equal(seeded.category, opp.category, `Category mismatch for ${opp.id}`);
      assert.equal(seeded.deadline, opp.deadline, `Deadline mismatch for ${opp.id}`);
      assert.equal(
        seeded.deadline_note,
        opp.deadlineNote ?? '',
        `Deadline note mismatch for ${opp.id}`,
      );
      assert.equal(
        seeded.verification_status,
        opp.verificationStatus,
        `Verification status mismatch for ${opp.id}`,
      );
      assert.equal(seeded.official_url, opp.officialUrl, `officialUrl mismatch for ${opp.id}`);
      assert.equal(seeded.source_url, opp.sourceUrl, `sourceUrl mismatch for ${opp.id}`);
      assert.equal(seeded.mode, opp.mode, `mode mismatch for ${opp.id}`);
      assert.equal(seeded.funding_type, opp.fundingType, `fundingType mismatch for ${opp.id}`);
      assert.deepEqual(
        seeded.interest_tags,
        opp.interestTags,
        `interestTags mismatch for ${opp.id}`,
      );
      assert.equal(
        seeded.cycle_open_date ?? null,
        opp.cycleOpenDate ?? null,
        `cycleOpenDate mismatch for ${opp.id}`,
      );
      assert.equal(
        seeded.cycle_label ?? '',
        opp.cycleLabel ?? '',
        `cycleLabel mismatch for ${opp.id}`,
      );
      assert.equal(
        seeded.is_recurring ?? false,
        opp.isRecurring ?? false,
        `isRecurring mismatch for ${opp.id}`,
      );
      assert.equal(
        seeded.recurrence_pattern ?? 'none',
        opp.recurrencePattern ?? 'none',
        `recurrencePattern mismatch for ${opp.id}`,
      );
      assert.deepEqual(
        seeded.recurrence_config ? JSON.parse(seeded.recurrence_config) : {},
        opp.recurrenceConfig ?? {},
        `recurrenceConfig mismatch for ${opp.id}`,
      );
      assert.equal(
        seeded.deadline_confidence ?? 'unknown',
        opp.deadlineConfidence ?? 'unknown',
        `deadlineConfidence mismatch for ${opp.id}`,
      );
      assert.equal(
        seeded.verification_notes ?? '',
        opp.verificationNotes ?? '',
        `verificationNotes mismatch for ${opp.id}`,
      );
    }
  });

  it('preserves expired, recurring, and domain-accurate interest tag records', () => {
    const closed = OPPORTUNITIES_CATALOGUE.find((o) => o.id === 'iasc-srfp-2026-closed');
    assert.ok(closed);
    assert.equal(closed.verificationStatus, 'expired');
    assert.equal(closed.isDemo, false);
    assert.equal(closed.isRecurring, true);
    assert.equal(closed.recurrencePattern, 'annual');
    assert.equal(closed.deadlineConfidence, 'cycle_closed_awaiting_next');
    assert.equal(closed.cycleLabel, '2026 Cycle (Closed)');

    const srfp2027 = OPPORTUNITIES_CATALOGUE.find((o) => o.id === 'iasc-insa-nasi-srfp-2027');
    assert.ok(srfp2027);
    assert.equal(srfp2027.isRecurring, true);
    assert.equal(srfp2027.recurrencePattern, 'annual');
    assert.equal(srfp2027.deadlineConfidence, 'cycle_closed_awaiting_next');
    assert.equal(srfp2027.cycleLabel, '2027 Cycle (Closed)');

    const niti = OPPORTUNITIES_CATALOGUE.find((o) => o.id === 'niti-aayog-internship');
    assert.ok(niti);
    assert.equal(niti.verificationStatus, 'official_source_checked');
    assert.equal(niti.isRecurring, true);
    assert.equal(niti.recurrencePattern, 'monthly_window');
    assert.deepEqual(niti.recurrenceConfig, { openDay: 1, closeDay: 10 });
    assert.equal(niti.deadlineConfidence, 'recurring_window');
    assert.equal(niti.cycleLabel, 'Monthly Window (1st–10th)');

    const pragati = OPPORTUNITIES_CATALOGUE.find((o) => o.id === 'aicte-pragati-scholarship');
    assert.ok(pragati);
    assert.ok(!pragati.interestTags.includes('Web Development'));
    assert.ok(pragati.interestTags.includes('Engineering'));

    const badgeSrc = fs.readFileSync(
      new URL('../src/components/badges/VerificationBadge.tsx', import.meta.url),
      'utf8',
    );
    assert.equal(badgeSrc.includes('Expired · Demo data'), false);
  });
});
