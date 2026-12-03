import { describe, it, after } from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type { IncomingMessage, ServerResponse } from 'node:http';
import {
  sanitizeAndValidateOpportunity,
  inspectOpportunityCompleteness,
} from '../src/lib/validation/opportunityValidation.ts';
import { createOpportuneApiHandler } from '../server/sqliteApiPlugin.ts';

async function invokeHandler(
  handler: (
    req: IncomingMessage,
    res: ServerResponse,
    next: () => void
  ) => Promise<void>,
  opts: {
    method: string;
    url: string;
    headers?: Record<string, string>;
    body?: unknown;
  }
): Promise<{
  status: number;
  headers: Record<string, string | string[]>;
  json: Record<string, unknown>;
}> {
  const reqEmitter = new EventEmitter() as EventEmitter & {
    method: string;
    url: string;
    headers: Record<string, string>;
    socket: { remoteAddress: string };
  };
  reqEmitter.method = opts.method;
  reqEmitter.url = opts.url.replace(/^\/api/, '') || '/';
  reqEmitter.headers = { host: '127.0.0.1:5173', ...(opts.headers ?? {}) };
  reqEmitter.socket = { remoteAddress: '127.0.0.1' };

  const respHeaders: Record<string, string | string[]> = {};
  const chunks: Buffer[] = [];
  let statusCode = 200;

  let resolveDone!: () => void;
  const donePromise = new Promise<void>((resolve) => {
    resolveDone = resolve;
  });

  const mockRes = {
    get statusCode() {
      return statusCode;
    },
    set statusCode(code: number) {
      statusCode = code;
    },
    setHeader(name: string, value: string | string[]) {
      respHeaders[name.toLowerCase()] = value;
    },
    end(chunk?: string | Buffer) {
      if (chunk) {
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
      }
      resolveDone();
    },
  };

  const handlerPromise = handler(
    reqEmitter as unknown as IncomingMessage,
    mockRes as unknown as ServerResponse,
    () => {
      statusCode = 404;
      resolveDone();
    }
  );

  // Deliver body chunks after handler registers listeners
  queueMicrotask(() => {
    if (opts.body !== undefined) {
      reqEmitter.emit('data', Buffer.from(JSON.stringify(opts.body)));
    }
    reqEmitter.emit('end');
  });

  await Promise.all([handlerPromise, donePromise]);
  const rawBody = Buffer.concat(chunks).toString('utf-8');
  return {
    status: statusCode,
    headers: respHeaders,
    json: rawBody ? (JSON.parse(rawBody) as Record<string, unknown>) : {},
  };
}

describe('Module 8 — Opportunity Validation & Completeness', () => {
  it('rejects unsafe URLs, malformed deadlines, and verification without source check', () => {
    const invalid = sanitizeAndValidateOpportunity({
      title: 'Ab',
      organization: '',
      category: 'Scholarship',
      summary: 'Short',
      educationStages: ['Undergraduate'],
      officialUrl: 'javascript:alert(1)',
      sourceUrl: 'http://insecure.example.com',
      deadline: '2026-02-30',
      verificationStatus: 'official_source_checked',
      eligibilityCriteria: [
        {
          id: 'c1',
          label: 'Test',
          field: 'educationStage',
          operator: 'in',
          expectedValue: 'Undergraduate',
          sourceReference: 'Test',
          required: true,
        },
      ],
    });

    assert.equal(invalid.valid, false);
    assert.ok(invalid.errors.title);
    assert.ok(invalid.errors.organization);
    assert.ok(invalid.errors.summary);
    assert.ok(invalid.errors.officialUrl);
    assert.ok(invalid.errors.sourceUrl);
    assert.ok(invalid.errors.deadline);
    assert.ok(invalid.errors.lastCheckedAt);
  });

  it('does not auto-verify newly created admin opportunities without explicit source check confirmation', () => {
    const res = sanitizeAndValidateOpportunity(
      {
        title: 'National Science Innovation Grant',
        organization: 'Indian Innovation Council',
        category: 'Research',
        summary: 'Research support fellowship for undergraduate students across India.',
        educationStages: ['Undergraduate'],
        location: 'Pan-India',
        mode: 'Hybrid',
        sourceName: 'Official Portal',
        sourceUrl: 'https://example.org/grant',
        lastCheckedAt: '2026-11-29',
        verificationStatus: 'official_source_checked',
        eligibilityCriteria: [
          {
            id: 'c1',
            label: 'Enrolled UG student',
            field: 'educationStage',
            operator: 'in',
            expectedValue: 'Undergraduate',
            sourceReference: 'Official Portal',
            required: true,
          },
        ],
      },
      { isNew: true, sourceCheckConfirmed: false }
    );

    assert.equal(res.valid, true);
    assert.equal(res.sanitized.verificationStatus, 'curated_pending');
  });

  it('validates minPercentage bounds and preserves stream keyword filters', () => {
    const badPct = sanitizeAndValidateOpportunity({
      title: 'Percentage Validation Check',
      organization: 'Test Org',
      category: 'Scholarship',
      summary: 'Summary with sufficient length for criterion rule check.',
      educationStages: ['Undergraduate'],
      mode: 'Remote',
      verificationStatus: 'curated_pending',
      eligibilityCriteria: [
        {
          id: 'c-pct',
          label: 'Minimum marks',
          field: 'academicPercentage',
          operator: 'gte',
          expectedValue: '150%',
          minPercentage: 150,
          sourceReference: 'Test',
          required: true,
        },
      ],
    });
    assert.equal(badPct.valid, false);
    assert.ok(badPct.errors.eligibilityCriteria);

    const goodStream = sanitizeAndValidateOpportunity({
      title: 'Stream Rule Check',
      organization: 'Test Org',
      category: 'Scholarship',
      summary: 'Summary with sufficient length for stream keyword preservation.',
      educationStages: ['Undergraduate'],
      mode: 'Remote',
      verificationStatus: 'curated_pending',
      eligibilityCriteria: [
        {
          id: 'c-stream',
          label: 'Basic Sciences stream',
          field: 'streamOrCourse',
          operator: 'contains_any',
          expectedValue: 'B.Sc Physics',
          allowedStreamKeywords: ['physics', 'b.sc'],
          excludedStreamKeywords: ['engineering', 'b.tech'],
          sourceReference: 'Test',
          required: true,
        },
      ],
    });
    assert.equal(goodStream.valid, true);
    assert.deepEqual(
      goodStream.sanitized.eligibilityCriteria[0].allowedStreamKeywords,
      ['physics', 'b.sc']
    );
    assert.deepEqual(
      goodStream.sanitized.eligibilityCriteria[0].excludedStreamKeywords,
      ['engineering', 'b.tech']
    );
  });

  it('flags missing fields, cross-domain apply links, and past deadlines on non-expired records', () => {
    const res = sanitizeAndValidateOpportunity({
      title: 'Test Grant',
      organization: 'Test Org',
      category: 'Scholarship',
      summary: 'A valid summary with sufficient length for testing.',
      educationStages: ['Undergraduate'],
      mode: 'Remote',
      sourceName: 'Official Source',
      sourceUrl: 'https://official.example.gov.in/program',
      officialUrl: 'https://thirdparty-form.example.com/apply',
      deadline: '2025-10-01',
      verificationStatus: 'curated_pending',
      eligibilityCriteria: [
        {
          id: 'c1',
          label: 'UG student',
          field: 'educationStage',
          operator: 'in',
          expectedValue: 'Undergraduate',
          sourceReference: 'Official Source',
          required: true,
        },
      ],
    });

    const report = inspectOpportunityCompleteness(res.sanitized, '2026-11-29');
    assert.equal(report.isIncomplete, true);
    assert.ok(report.missingFields.includes('Sourced benefits'));
    assert.equal(report.isExpiredByDate, true);
    assert.ok(report.linkFlags.some((f) => f.includes('Cross-domain')));
    assert.ok(report.linkFlags.some((f) => f.includes('Deadline passed')));
  });
});

describe('Module 8 — Backend Admin Authorization & CRUD API', () => {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'opportune-m8-'));
  const schemaRoot = process.cwd();
  const prevKey = process.env.OPPORTUNE_ADMIN_KEY;
  process.env.OPPORTUNE_ADMIN_KEY = 'test-server-admin-secret-2026';

  const api = createOpportuneApiHandler(tempDir, schemaRoot);

  after(() => {
    api.close();
    if (prevKey === undefined) {
      delete process.env.OPPORTUNE_ADMIN_KEY;
    } else {
      process.env.OPPORTUNE_ADMIN_KEY = prevKey;
    }
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it('rejects unauthenticated and student-role admin requests on the backend', async () => {
    const noAuth = await invokeHandler(api.handler, {
      method: 'GET',
      url: '/api/admin/catalogue',
    });
    assert.equal(noAuth.status, 401);

    const noAuthPost = await invokeHandler(api.handler, {
      method: 'POST',
      url: '/api/admin/opportunities',
      body: { title: 'Bypass Attempt' },
    });
    assert.equal(noAuthPost.status, 401);

    const studentAttempt = await invokeHandler(api.handler, {
      method: 'POST',
      url: '/api/admin/opportunities',
      headers: { 'x-opportune-role': 'student' },
      body: { title: 'Student Elevation Attempt' },
    });
    assert.equal(studentAttempt.status, 403);

    const badPass = await invokeHandler(api.handler, {
      method: 'POST',
      url: '/api/admin/session',
      body: { passcode: 'wrong-key' },
    });
    assert.equal(badPass.status, 403);
  });

  it('creates, updates, verifies, archives, restores, deletes, and logs audit events', async () => {
    const loginRes = await invokeHandler(api.handler, {
      method: 'POST',
      url: '/api/admin/session',
      body: {
        passcode: 'test-server-admin-secret-2026',
        actorLabel: 'qa-admin-auditor',
      },
    });
    assert.equal(loginRes.status, 200);
    const rawCookie = loginRes.headers['set-cookie'];
    const setCookieStr = Array.isArray(rawCookie)
      ? rawCookie[0]
      : String(rawCookie || '');
    const cookieHeader = setCookieStr.split(';')[0];
    assert.ok(cookieHeader.startsWith('opportune_admin_session='));

    // Reject invalid opportunity submission
    const badCreate = await invokeHandler(api.handler, {
      method: 'POST',
      url: '/api/admin/opportunities',
      headers: { cookie: cookieHeader },
      body: {
        title: 'Bad URL Opportunity',
        organization: 'Test Org',
        category: 'Scholarship',
        summary: 'Valid length summary for negative validation test.',
        educationStages: ['Undergraduate'],
        mode: 'Remote',
        officialUrl: 'javascript:alert(1)',
        verificationStatus: 'curated_pending',
        eligibilityCriteria: [
          {
            id: 'c1',
            label: 'Test',
            field: 'educationStage',
            operator: 'in',
            expectedValue: 'Undergraduate',
            sourceReference: 'Test',
            required: true,
          },
        ],
      },
    });
    assert.equal(badCreate.status, 400);

    // Valid creation (never auto-verified)
    const createRes = await invokeHandler(api.handler, {
      method: 'POST',
      url: '/api/admin/opportunities',
      headers: { cookie: cookieHeader },
      body: {
        title: 'India STEM Merit Fellowship Test',
        organization: 'National STEM Foundation',
        category: 'Fellowship',
        summary: 'Test fellowship for undergraduate STEM students across India.',
        educationStages: ['Undergraduate'],
        skills: ['Python', 'Research'],
        benefits: ['Monthly stipend per official notice'],
        deadline: '2026-12-25',
        location: 'Bengaluru',
        mode: 'Hybrid',
        sourceName: 'National STEM Foundation',
        sourceUrl: 'https://stem.example.gov.in',
        officialUrl: 'https://stem.example.gov.in/apply',
        verificationStatus: 'curated_pending',
        eligibilityCriteria: [
          {
            id: 'c1',
            label: 'UG enrolled',
            field: 'educationStage',
            operator: 'in',
            expectedValue: 'Undergraduate',
            sourceReference: 'National STEM Foundation',
            required: true,
          },
        ],
      },
    });
    assert.equal(createRes.status, 201);
    const createdOpp = createRes.json.opportunity as {
      id: string;
      verificationStatus: string;
    };
    const newId = createdOpp.id;
    assert.equal(createdOpp.verificationStatus, 'curated_pending');

    // Verify status + deadline update reflected in public /api/opportunities
    const verifyRes = await invokeHandler(api.handler, {
      method: 'PUT',
      url: `/api/admin/opportunities/${newId}`,
      headers: { cookie: cookieHeader },
      body: {
        verificationStatus: 'official_source_checked',
        lastCheckedAt: '2026-11-29',
        deadline: '2026-12-30',
        sourceCheckConfirmed: true,
      },
    });
    assert.equal(verifyRes.status, 200);

    const publicAfterVerify = await invokeHandler(api.handler, {
      method: 'GET',
      url: '/api/opportunities',
    });
    const pubList = publicAfterVerify.json.opportunities as Array<{
      id: string;
      deadline: string;
      verificationStatus: string;
    }>;
    const foundPublic = pubList.find((o) => o.id === newId);
    assert.ok(foundPublic);
    assert.equal(foundPublic.verificationStatus, 'official_source_checked');
    assert.equal(foundPublic.deadline, '2026-12-30');

    // Archive hides from public catalogue
    const archiveRes = await invokeHandler(api.handler, {
      method: 'POST',
      url: `/api/admin/opportunities/${newId}/archive`,
      headers: { cookie: cookieHeader },
    });
    assert.equal(archiveRes.status, 200);

    const publicAfterArchive = await invokeHandler(api.handler, {
      method: 'GET',
      url: '/api/opportunities',
    });
    const archivedList = publicAfterArchive.json.opportunities as Array<{
      id: string;
    }>;
    assert.equal(
      archivedList.some((o) => o.id === newId),
      false
    );

    // Restore brings back
    const restoreRes = await invokeHandler(api.handler, {
      method: 'POST',
      url: `/api/admin/opportunities/${newId}/restore`,
      headers: { cookie: cookieHeader },
    });
    assert.equal(restoreRes.status, 200);

    // Check admin catalogue stats, audit trail, and absence of student PII
    const adminCat = await invokeHandler(api.handler, {
      method: 'GET',
      url: '/api/admin/catalogue',
      headers: { cookie: cookieHeader },
    });
    assert.equal(adminCat.status, 200);
    const stats = adminCat.json.stats as { total: number };
    const auditLogs = adminCat.json.auditLogs as Array<{
      action: string;
      actor: string;
    }>;
    assert.equal(stats.total, 18);
    assert.equal(adminCat.json.profile, undefined);
    assert.ok(
      auditLogs.some(
        (l) => l.action === 'verification_changed' && l.actor === 'qa-admin-auditor'
      )
    );
    assert.ok(auditLogs.some((l) => l.action === 'archived'));
    assert.ok(auditLogs.some((l) => l.action === 'restored'));

    // Delete cleans up record
    const delRes = await invokeHandler(api.handler, {
      method: 'DELETE',
      url: `/api/admin/opportunities/${newId}`,
      headers: { cookie: cookieHeader },
    });
    assert.equal(delRes.status, 200);
  });

  it('validates all 7 lifecycle fields, IST completeness, and verification guards', () => {
    const validBase = {
      title: 'Monthly Policy Fellowship',
      organization: 'Policy Institute',
      category: 'Fellowship',
      summary: 'Monthly fellowship with verified lifecycle configuration.',
      educationStages: ['Undergraduate'],
      mode: 'Remote',
      sourceName: 'Policy Institute',
      sourceUrl: 'https://policy.example.gov.in/notice',
      officialUrl: 'https://policy.example.gov.in/apply',
      verificationStatus: 'curated_pending',
      eligibilityCriteria: [
        {
          id: 'c1',
          label: 'UG student',
          field: 'educationStage',
          operator: 'in',
          expectedValue: 'Undergraduate',
          sourceReference: 'Official portal',
          required: true,
        },
      ],
    };

    const badCycleOrder = sanitizeAndValidateOpportunity({
      ...validBase,
      cycleOpenDate: '2027-03-10',
      deadline: '2027-03-01',
    });
    assert.equal(badCycleOrder.valid, false);
    assert.ok(badCycleOrder.errors.cycleOpenDate);

    const badMonthly = sanitizeAndValidateOpportunity({
      ...validBase,
      isRecurring: false,
      recurrencePattern: 'monthly_window',
      recurrenceConfig: { openDay: 20, closeDay: 10 },
    });
    assert.equal(badMonthly.valid, false);
    assert.ok(badMonthly.errors.isRecurring);
    assert.ok(badMonthly.errors.recurrenceConfig);

    const fixedWithoutDeadline = sanitizeAndValidateOpportunity({
      ...validBase,
      deadline: null,
      deadlineConfidence: 'verified_fixed_date',
    });
    assert.equal(fixedWithoutDeadline.valid, false);
    assert.ok(fixedWithoutDeadline.errors.deadlineConfidence);

    const nonMonthlyCleaned = sanitizeAndValidateOpportunity({
      ...validBase,
      isRecurring: false,
      recurrencePattern: 'rolling',
      recurrenceConfig: { openDay: 1, closeDay: 10 },
      deadlineConfidence: 'rolling',
      cycleLabel: '  Rolling 2027  ',
      verificationNotes: '  Checked rolling portal  ',
    });
    assert.equal(nonMonthlyCleaned.valid, true);
    assert.deepEqual(nonMonthlyCleaned.sanitized.recurrenceConfig, {});
    assert.equal(nonMonthlyCleaned.sanitized.cycleLabel, 'Rolling 2027');
    assert.equal(
      nonMonthlyCleaned.sanitized.verificationNotes,
      'Checked rolling portal',
    );

    // Lifecycle-aware completeness & IST boundary
    const rollingReport = inspectOpportunityCompleteness(
      nonMonthlyCleaned.sanitized,
      '2026-12-03',
    );
    assert.equal(rollingReport.missingFields.includes('Confirmed deadline'), false);
    assert.equal(rollingReport.isExpiredByDate, false);

    const monthlyReport = inspectOpportunityCompleteness(
      {
        ...nonMonthlyCleaned.sanitized,
        deadline: '2026-12-10',
        isRecurring: true,
        recurrencePattern: 'monthly_window',
        recurrenceConfig: { openDay: 1, closeDay: 10 },
        deadlineConfidence: 'recurring_window',
      },
      new Date('2026-12-10T18:30:01Z'), // 2026-12-11 IST
    );
    assert.equal(monthlyReport.isExpiredByDate, false);

    const annualClosedReport = inspectOpportunityCompleteness(
      {
        ...nonMonthlyCleaned.sanitized,
        deadline: '2026-11-30',
        isRecurring: true,
        recurrencePattern: 'annual',
        deadlineConfidence: 'cycle_closed_awaiting_next',
      },
      '2026-12-03',
    );
    assert.equal(annualClosedReport.isExpiredByDate, false);
  });

  it('upgrades legacy SQLite DB without data loss and round-trips all 7 lifecycle fields', async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'opportune-sqlite-lifecycle-'));
    const dbPath = path.join(tmpDir, 'opportune.local.db');
    const legacyDb = new DatabaseSync(dbPath);
    legacyDb.exec(`
      CREATE TABLE opportunities (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        organization TEXT NOT NULL,
        category TEXT NOT NULL,
        summary TEXT NOT NULL,
        description TEXT NOT NULL,
        education_stages_json TEXT NOT NULL,
        eligibility_criteria_json TEXT NOT NULL DEFAULT '[]',
        required_skills_json TEXT NOT NULL,
        experience_recommended INTEGER NOT NULL DEFAULT 0,
        benefits_json TEXT NOT NULL,
        deadline TEXT,
        deadline_note TEXT NOT NULL DEFAULT '',
        location TEXT,
        mode TEXT,
        official_url TEXT,
        source_name TEXT NOT NULL,
        source_url TEXT,
        verification_status TEXT NOT NULL,
        last_checked_at TEXT,
        is_demo INTEGER NOT NULL DEFAULT 0,
        funding_type TEXT NOT NULL DEFAULT 'Not specified',
        recommended_for_demo INTEGER NOT NULL DEFAULT 0,
        readiness_tags_json TEXT NOT NULL DEFAULT '[]',
        interest_tags_json TEXT NOT NULL DEFAULT '[]',
        is_archived INTEGER NOT NULL DEFAULT 0,
        archived_at TEXT,
        created_at TEXT NOT NULL DEFAULT '',
        updated_at TEXT NOT NULL DEFAULT ''
      );
      INSERT INTO opportunities (
        id, title, organization, category, summary, description,
        education_stages_json, required_skills_json, benefits_json,
        source_name, verification_status
      ) VALUES (
        'legacy-pre-lifecycle', 'Legacy Opportunity', 'Legacy Org', 'Scholarship',
        'Legacy summary text.', 'Legacy description text.',
        '["Undergraduate"]', '[]', '[]',
        'Legacy Org', 'curated_pending'
      );
    `);
    legacyDb.close();

    const api = createOpportuneApiHandler(tmpDir, process.cwd());
    try {
      const loginRes = await invokeHandler(api.handler, {
        method: 'POST',
        url: '/api/admin/session',
        body: {
          passcode: 'test-server-admin-secret-2026',
          actorLabel: 'lifecycle-tester',
        },
      });
      assert.equal(loginRes.status, 200);
      const rawCookie = loginRes.headers['set-cookie'];
      const cookieHeader = (Array.isArray(rawCookie) ? rawCookie[0] : String(rawCookie || '')).split(';')[0];

      // Existing legacy row survived with safe defaults
      const beforeList = await invokeHandler(api.handler, {
        method: 'GET',
        url: '/api/opportunities',
      });
      const legacyRow = (beforeList.json.opportunities as Array<Record<string, unknown>>).find(
        (o) => o.id === 'legacy-pre-lifecycle',
      );
      assert.ok(legacyRow);
      assert.equal(legacyRow.recurrencePattern, 'none');
      assert.equal(legacyRow.deadlineConfidence, 'unknown');
      assert.deepEqual(legacyRow.recurrenceConfig, {});

      // POST with all 7 lifecycle fields
      const postRes = await invokeHandler(api.handler, {
        method: 'POST',
        url: '/api/admin/opportunities',
        headers: { cookie: cookieHeader },
        body: {
          title: 'Monthly Lifecycle Roundtrip',
          organization: 'Cycle Org',
          category: 'Internship',
          summary: 'Testing full SQLite lifecycle roundtrip persistence.',
          educationStages: ['Undergraduate'],
          mode: 'Remote',
          deadline: '2026-12-10',
          cycleOpenDate: '2026-12-01',
          cycleLabel: 'Monthly Window (1st–10th)',
          isRecurring: true,
          recurrencePattern: 'monthly_window',
          recurrenceConfig: { openDay: 1, closeDay: 10 },
          deadlineConfidence: 'recurring_window',
          verificationNotes: 'Initial lifecycle note',
          verificationStatus: 'curated_pending',
          eligibilityCriteria: [
            {
              id: 'c1',
              label: 'UG',
              field: 'educationStage',
              operator: 'in',
              expectedValue: 'Undergraduate',
              sourceReference: 'Cycle Org',
              required: true,
            },
          ],
        },
      });
      assert.equal(postRes.status, 201);
      const created = postRes.json.opportunity as Record<string, unknown>;
      assert.equal(created.cycleOpenDate, '2026-12-01');
      assert.equal(created.cycleLabel, 'Monthly Window (1st–10th)');
      assert.equal(created.isRecurring, true);
      assert.equal(created.recurrencePattern, 'monthly_window');
      assert.deepEqual(created.recurrenceConfig, { openDay: 1, closeDay: 10 });
      assert.equal(created.deadlineConfidence, 'recurring_window');
      assert.equal(created.verificationNotes, 'Initial lifecycle note');

      // PUT updates lifecycle fields
      const putRes = await invokeHandler(api.handler, {
        method: 'PUT',
        url: `/api/admin/opportunities/${String(created.id)}`,
        headers: { cookie: cookieHeader },
        body: {
          cycleLabel: 'Updated Monthly Window',
          verificationNotes: 'Updated note after check',
        },
      });
      assert.equal(putRes.status, 200);

      // GET verifies persistence
      const getRes = await invokeHandler(api.handler, {
        method: 'GET',
        url: '/api/admin/catalogue',
        headers: { cookie: cookieHeader },
      });
      const fetched = (getRes.json.opportunities as Array<Record<string, unknown>>).find(
        (o) => o.id === created.id,
      );
      assert.ok(fetched);
      assert.equal(fetched.cycleLabel, 'Updated Monthly Window');
      assert.equal(fetched.verificationNotes, 'Updated note after check');
      assert.deepEqual(fetched.recurrenceConfig, { openDay: 1, closeDay: 10 });
    } finally {
      api.close();
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});
