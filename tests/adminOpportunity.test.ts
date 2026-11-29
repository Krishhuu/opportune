import { describe, it, after } from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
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
});
