import { DatabaseSync } from 'node:sqlite';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { Plugin, ViteDevServer, PreviewServer } from 'vite';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { OPPORTUNITIES_CATALOGUE } from '../src/data/opportunities.ts';
import { getTodayIstIso } from '../src/lib/lifecycle/opportunityLifecycle.ts';
import {
  VALID_DEADLINE_CONFIDENCES,
  VALID_RECURRENCE_PATTERNS,
  inspectOpportunityCompleteness,
  sanitizeAndValidateOpportunity,
} from '../src/lib/validation/opportunityValidation.ts';
import type {
  AdminAuditAction,
  AdminAuditLogEntry,
  DeadlineConfidence,
  EligibilityCriterion,
  Opportunity,
  RecurrenceConfig,
  RecurrencePattern,
} from '../src/types/opportunity.ts';
import type { EducationStage } from '../src/types/student.ts';

const LOCAL_PROFILE_ID = 'local-student-default';
const ADMIN_COOKIE_NAME = 'opportune_admin_session';
const SESSION_TTL_MS = 8 * 60 * 60 * 1000;

interface AdminSessionRecord {
  token: string;
  role: 'admin';
  actor: string;
  authMode: 'env-key-session' | 'dev-local-session-only';
  expiresAt: number;
}

interface ApiStatePayload {
  profile: Record<string, unknown> | null;
  savedIds: string[];
  applications: Array<{
    opportunityId: string;
    status: string;
    checklistItems: Array<{ id: string; label: string; completed: boolean }>;
    personalNotes: string;
    updatedAt: string;
  }>;
  completedReadinessStepIds: string[];
  opportunities: Opportunity[];
}

function readJsonBody(req: IncomingMessage): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let totalBytes = 0;
    req.on('data', (chunk: Buffer) => {
      totalBytes += chunk.length;
      if (totalBytes > 512 * 1024) {
        reject(new Error('Payload too large'));
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        const raw = Buffer.concat(chunks).toString('utf-8');
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        reject(new Error('Invalid JSON body'));
      }
    });
    req.on('error', reject);
  });
}

function sendJson(res: ServerResponse, statusCode: number, data: unknown) {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(data));
}

function safeParseJson<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function clampString(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

function clampStringArray(val: unknown, maxItems = 25, maxLen = 80): string[] {
  if (!Array.isArray(val)) return [];
  return val
    .filter((item): item is string => typeof item === 'string')
    .map((item) => item.trim().slice(0, maxLen))
    .filter(Boolean)
    .slice(0, maxItems);
}

function parseCookies(req: IncomingMessage): Record<string, string> {
  const header = req.headers.cookie || '';
  const result: Record<string, string> = {};
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    try {
      result[key] = decodeURIComponent(val);
    } catch {
      result[key] = val;
    }
  }
  return result;
}

function timingSafeMatch(submitted: string, expected: string): boolean {
  const h1 = crypto.createHash('sha256').update(submitted).digest();
  const h2 = crypto.createHash('sha256').update(expected).digest();
  return crypto.timingSafeEqual(h1, h2);
}

function isLoopbackRequest(req: IncomingMessage): boolean {
  const remote = req.socket?.remoteAddress || '';
  const host = (req.headers.host || '').split(':')[0].toLowerCase();
  const allowedHosts = new Set(['127.0.0.1', 'localhost', '::1']);
  const allowedRemote =
    remote === '127.0.0.1' ||
    remote === '::1' ||
    remote === '::ffff:127.0.0.1' ||
    remote === '';
  return allowedHosts.has(host) && allowedRemote;
}

function mapRowToOpportunity(row: Record<string, unknown>): Opportunity {
  return {
    id: String(row.id),
    title: String(row.title),
    organization: String(row.organization),
    category: String(row.category) as Opportunity['category'],
    summary: String(row.summary),
    description: String(row.description),
    educationStages: safeParseJson<EducationStage[]>(
      String(row.education_stages_json),
      ['Undergraduate']
    ),
    eligibilityCriteria: safeParseJson<EligibilityCriterion[]>(
      String(row.eligibility_criteria_json),
      []
    ),
    skills: safeParseJson<string[]>(String(row.required_skills_json), []),
    experienceRecommended: Boolean(row.experience_recommended),
    benefits: safeParseJson<string[]>(String(row.benefits_json), []),
    deadline: row.deadline ? String(row.deadline) : null,
    deadlineNote: row.deadline_note ? String(row.deadline_note) : undefined,
    location: row.location ? String(row.location) : null,
    mode: (row.mode ? String(row.mode) : null) as Opportunity['mode'],
    officialUrl: row.official_url ? String(row.official_url) : null,
    sourceName: String(row.source_name || 'Not specified'),
    sourceUrl: row.source_url ? String(row.source_url) : null,
    verificationStatus: String(
      row.verification_status
    ) as Opportunity['verificationStatus'],
    lastCheckedAt: row.last_checked_at ? String(row.last_checked_at) : null,
    isDemo: Boolean(row.is_demo),
    fundingType: String(
      row.funding_type || 'Not specified'
    ) as Opportunity['fundingType'],
    recommendedForDemo: Boolean(row.recommended_for_demo),
    readinessTags: safeParseJson<string[]>(String(row.readiness_tags_json), []),
    interestTags: safeParseJson<string[]>(String(row.interest_tags_json), []),
    isArchived: Boolean(row.is_archived),
    archivedAt: row.archived_at ? String(row.archived_at) : null,
    cycleOpenDate: row.cycle_open_date ? String(row.cycle_open_date) : null,
    cycleLabel: typeof row.cycle_label === 'string' ? row.cycle_label : '',
    isRecurring: Boolean(row.is_recurring),
    recurrencePattern: VALID_RECURRENCE_PATTERNS.includes(
      String(row.recurrence_pattern ?? '') as RecurrencePattern
    )
      ? (String(row.recurrence_pattern) as RecurrencePattern)
      : 'none',
    recurrenceConfig: (() => {
      const parsed = safeParseJson<Record<string, unknown> | null>(
        typeof row.recurrence_config_json === 'string'
          ? row.recurrence_config_json
          : null,
        null
      );
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        return {};
      }
      const cfg: RecurrenceConfig = {};
      if (
        typeof parsed.openDay === 'number' &&
        Number.isInteger(parsed.openDay) &&
        parsed.openDay >= 1 &&
        parsed.openDay <= 31
      ) {
        cfg.openDay = parsed.openDay;
      }
      if (
        typeof parsed.closeDay === 'number' &&
        Number.isInteger(parsed.closeDay) &&
        parsed.closeDay >= 1 &&
        parsed.closeDay <= 31
      ) {
        cfg.closeDay = parsed.closeDay;
      }
      return cfg;
    })(),
    deadlineConfidence: VALID_DEADLINE_CONFIDENCES.includes(
      String(row.deadline_confidence ?? '') as DeadlineConfidence
    )
      ? (String(row.deadline_confidence) as DeadlineConfidence)
      : 'unknown',
    verificationNotes:
      typeof row.verification_notes === 'string' ? row.verification_notes : '',
    createdAt: row.created_at ? String(row.created_at) : undefined,
    updatedAt: row.updated_at ? String(row.updated_at) : undefined,
  };
}

function upsertOpportunityRow(db: DatabaseSync, opp: Opportunity) {
  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO opportunities (
      id, title, organization, category, summary, description,
      education_stages_json, eligibility_criteria_json, required_skills_json,
      experience_recommended, benefits_json, deadline, deadline_note,
      location, mode, official_url, source_name, source_url,
      verification_status, last_checked_at, is_demo, funding_type,
      recommended_for_demo, readiness_tags_json, interest_tags_json,
      is_archived, archived_at,
      cycle_open_date, cycle_label, is_recurring, recurrence_pattern,
      recurrence_config_json, deadline_confidence, verification_notes,
      created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      title = excluded.title,
      organization = excluded.organization,
      category = excluded.category,
      summary = excluded.summary,
      description = excluded.description,
      education_stages_json = excluded.education_stages_json,
      eligibility_criteria_json = excluded.eligibility_criteria_json,
      required_skills_json = excluded.required_skills_json,
      experience_recommended = excluded.experience_recommended,
      benefits_json = excluded.benefits_json,
      deadline = excluded.deadline,
      deadline_note = excluded.deadline_note,
      location = excluded.location,
      mode = excluded.mode,
      official_url = excluded.official_url,
      source_name = excluded.source_name,
      source_url = excluded.source_url,
      verification_status = excluded.verification_status,
      last_checked_at = excluded.last_checked_at,
      is_demo = excluded.is_demo,
      funding_type = excluded.funding_type,
      recommended_for_demo = excluded.recommended_for_demo,
      readiness_tags_json = excluded.readiness_tags_json,
      interest_tags_json = excluded.interest_tags_json,
      is_archived = excluded.is_archived,
      archived_at = excluded.archived_at,
      cycle_open_date = excluded.cycle_open_date,
      cycle_label = excluded.cycle_label,
      is_recurring = excluded.is_recurring,
      recurrence_pattern = excluded.recurrence_pattern,
      recurrence_config_json = excluded.recurrence_config_json,
      deadline_confidence = excluded.deadline_confidence,
      verification_notes = excluded.verification_notes,
      updated_at = excluded.updated_at
  `).run(
    opp.id,
    opp.title,
    opp.organization,
    opp.category,
    opp.summary,
    opp.description,
    JSON.stringify(opp.educationStages),
    JSON.stringify(opp.eligibilityCriteria),
    JSON.stringify(opp.skills),
    opp.experienceRecommended ? 1 : 0,
    JSON.stringify(opp.benefits),
    opp.deadline,
    opp.deadlineNote ?? '',
    opp.location,
    opp.mode,
    opp.officialUrl,
    opp.sourceName,
    opp.sourceUrl,
    opp.verificationStatus,
    opp.lastCheckedAt,
    opp.isDemo ? 1 : 0,
    opp.fundingType,
    opp.recommendedForDemo ? 1 : 0,
    JSON.stringify(opp.readinessTags),
    JSON.stringify(opp.interestTags),
    opp.isArchived ? 1 : 0,
    opp.archivedAt ?? null,
    opp.cycleOpenDate ?? null,
    opp.cycleLabel ?? '',
    opp.isRecurring ? 1 : 0,
    opp.recurrencePattern ?? 'none',
    JSON.stringify(opp.recurrenceConfig ?? {}),
    opp.deadlineConfidence ?? 'unknown',
    opp.verificationNotes ?? '',
    opp.createdAt || now,
    opp.updatedAt || now
  );
}

function recordAuditLog(
  db: DatabaseSync,
  entry: {
    opportunityId: string;
    opportunityTitle: string;
    action: AdminAuditAction;
    actor: string;
    details: string;
  }
) {
  const id = `audit-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;
  const createdAt = new Date().toISOString();
  db.prepare(`
    INSERT INTO admin_audit_logs (
      id, opportunity_id, opportunity_title, action, actor, details, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    entry.opportunityId,
    entry.opportunityTitle,
    entry.action,
    entry.actor,
    entry.details.slice(0, 400),
    createdAt
  );
}

function ensureOpportunityColumns(db: DatabaseSync) {
  const cols = db
    .prepare('PRAGMA table_info(opportunities)')
    .all() as Array<{ name: string }>;
  const existing = new Set(cols.map((c) => c.name));
  const migrations: Array<[string, string]> = [
    ['eligibility_criteria_json', "TEXT NOT NULL DEFAULT '[]'"],
    ['experience_recommended', 'INTEGER NOT NULL DEFAULT 0'],
    ['deadline_note', "TEXT NOT NULL DEFAULT ''"],
    ['recommended_for_demo', 'INTEGER NOT NULL DEFAULT 0'],
    ['readiness_tags_json', "TEXT NOT NULL DEFAULT '[]'"],
    ['interest_tags_json', "TEXT NOT NULL DEFAULT '[]'"],
    ['is_archived', 'INTEGER NOT NULL DEFAULT 0'],
    ['archived_at', 'TEXT'],
    ['cycle_open_date', 'TEXT'],
    ['cycle_label', "TEXT NOT NULL DEFAULT ''"],
    ['is_recurring', 'INTEGER NOT NULL DEFAULT 0'],
    ['recurrence_pattern', "TEXT NOT NULL DEFAULT 'none'"],
    ['recurrence_config_json', "TEXT NOT NULL DEFAULT '{}'"],
    ['deadline_confidence', "TEXT NOT NULL DEFAULT 'unknown'"],
    ['verification_notes', "TEXT NOT NULL DEFAULT ''"],
    ['created_at', "TEXT NOT NULL DEFAULT ''"],
    ['updated_at', "TEXT NOT NULL DEFAULT ''"],
  ];

  for (const [col, def] of migrations) {
    if (!existing.has(col)) {
      db.exec(`ALTER TABLE opportunities ADD COLUMN ${col} ${def};`);
    }
  }
}

function initDatabase(rootDir: string, schemaDir = rootDir): DatabaseSync {
  const dbPath = path.resolve(rootDir, 'opportune.local.db');
  const schemaPath = path.resolve(schemaDir, 'db', 'schema.sql');
  const db = new DatabaseSync(dbPath);
  if (fs.existsSync(schemaPath)) {
    const schemaSql = fs.readFileSync(schemaPath, 'utf-8');
    db.exec(schemaSql);
  }
  ensureOpportunityColumns(db);

  const countRow = db
    .prepare('SELECT COUNT(*) AS count FROM opportunities')
    .get() as { count: number };
  if (countRow.count === 0) {
    for (const seedOpp of OPPORTUNITIES_CATALOGUE) {
      upsertOpportunityRow(db, seedOpp);
    }
  }

  // This exact record was confirmed as test data. Keep it visibly classified as
  // demo data and remove only its saved bookmark; leave associated application
  // records and all other opportunity data untouched.
  db.prepare(`
    UPDATE opportunities
    SET is_demo = 1, verification_status = 'demo_data'
    WHERE id = ? AND title = ? AND organization = ?
  `).run(
    'opp-opportune-test-hackathon-cdj1h',
    'Opportune Test',
    'Opportune Demo'
  );
  db.prepare('DELETE FROM saved_opportunities WHERE opportunity_id = ?').run(
    'opp-opportune-test-hackathon-cdj1h'
  );
  return db;
}

function listOpportunitiesFromDb(
  db: DatabaseSync,
  includeArchived = false
): Opportunity[] {
  const rows = (
    includeArchived
      ? db.prepare('SELECT * FROM opportunities ORDER BY updated_at DESC, id ASC').all()
      : db
          .prepare(
            'SELECT * FROM opportunities WHERE is_archived = 0 ORDER BY updated_at DESC, id ASC'
          )
          .all()
  ) as Array<Record<string, unknown>>;

  return rows.map(mapRowToOpportunity);
}

function buildAdminDashboardStats(opps: Opportunity[]) {
  const todayIso = getTodayIstIso();
  const nonArchived = opps.filter((o) => !o.isArchived);
  let incompleteCount = 0;
  let linkFlaggedCount = 0;

  for (const opp of nonArchived) {
    const report = inspectOpportunityCompleteness(opp, todayIso);
    if (report.isIncomplete) incompleteCount += 1;
    if (report.linkFlags.length > 0) linkFlaggedCount += 1;
  }

  return {
    total: opps.length,
    active: nonArchived.filter(
      (o) =>
        o.verificationStatus !== 'expired' &&
        (!o.deadline || o.deadline >= todayIso)
    ).length,
    expired: nonArchived.filter(
      (o) =>
        o.verificationStatus === 'expired' ||
        Boolean(o.deadline && o.deadline < todayIso)
    ).length,
    pendingVerification: nonArchived.filter(
      (o) => o.verificationStatus === 'curated_pending'
    ).length,
    verified: nonArchived.filter(
      (o) => o.verificationStatus === 'official_source_checked' && !o.isDemo
    ).length,
    demoCount: nonArchived.filter((o) => o.isDemo || o.verificationStatus === 'demo_data').length,
    archived: opps.filter((o) => Boolean(o.isArchived)).length,
    upcomingDeadlines: nonArchived.filter(
      (o) =>
        o.deadline &&
        o.deadline >= todayIso &&
        o.verificationStatus !== 'expired'
    ).length,
    incompleteCount,
    linkFlaggedCount,
  };
}

export function createOpportuneApiHandler(
  rootDir: string,
  schemaDir = rootDir
): {
  handler: (
    req: IncomingMessage,
    res: ServerResponse,
    next: () => void
  ) => Promise<void>;
  close: () => void;
} {
  const db = initDatabase(rootDir, schemaDir);
  const adminSessions = new Map<string, AdminSessionRecord>();

  function getConfiguredAdminKey(): string | null {
    const key = process.env.OPPORTUNE_ADMIN_KEY;
    return key && key.trim().length > 0 ? key.trim() : null;
  }

  function extractAdminSession(req: IncomingMessage): AdminSessionRecord | null {
    const cookies = parseCookies(req);
    const cookieToken = cookies[ADMIN_COOKIE_NAME];
    const authHeader = req.headers.authorization || '';
    const bearerToken = authHeader.startsWith('Bearer ')
      ? authHeader.slice(7).trim()
      : '';
    const token = bearerToken || cookieToken;
    if (!token) return null;
    const session = adminSessions.get(token);
    if (!session) return null;
    if (session.expiresAt < Date.now()) {
      adminSessions.delete(token);
      return null;
    }
    return session;
  }

  function requireAdminSession(
    req: IncomingMessage,
    res: ServerResponse
  ): AdminSessionRecord | null {
    const claimedRole = clampString(req.headers['x-opportune-role'], 20).toLowerCase();
    if (claimedRole === 'student') {
      sendJson(res, 403, {
        ok: false,
        error: 'Forbidden: student role cannot access admin operations.',
      });
      return null;
    }

    const session = extractAdminSession(req);
    if (!session || session.role !== 'admin') {
      sendJson(res, 401, {
        ok: false,
        error: 'Unauthorized: active administrator session required.',
      });
      return null;
    }
    return session;
  }

  const handler = async (
    req: IncomingMessage,
    res: ServerResponse,
    next: () => void
  ) => {
    const urlPath = (req.url || '/').split('?')[0];
    const method = (req.method || 'GET').toUpperCase();
    const envAdminKey = getConfiguredAdminKey();

    try {
      if (urlPath === '/health' && method === 'GET') {
        sendJson(res, 200, {
          ok: true,
          storage: 'node:sqlite',
          authConfigured: Boolean(envAdminKey),
          adminAuthMode: envAdminKey ? 'env-key-session' : 'dev-local-session-only',
          isProductionAuth: false,
          note: envAdminKey
            ? 'Local SQLite dev database with server-side env key admin gate (not full multi-user SSO).'
            : 'Local single-user SQLite dev database & dev-only admin session gate (not production multi-user auth).',
        });
        return;
      }

      // Public catalogue read endpoint (excludes archived records)
      if (urlPath === '/opportunities' && method === 'GET') {
        const opportunities = listOpportunitiesFromDb(db, false);
        sendJson(res, 200, { ok: true, opportunities });
        return;
      }

      if (urlPath === '/state' && method === 'GET') {
        const profRow = db
          .prepare('SELECT * FROM student_profiles WHERE id = ?')
          .get(LOCAL_PROFILE_ID) as Record<string, unknown> | undefined;

        const savedRows = db
          .prepare(
            'SELECT opportunity_id FROM saved_opportunities WHERE profile_id = ? ORDER BY created_at DESC'
          )
          .all(LOCAL_PROFILE_ID) as Array<{ opportunity_id: string }>;

        const appRows = db
          .prepare('SELECT * FROM applications WHERE profile_id = ? ORDER BY updated_at DESC')
          .all(LOCAL_PROFILE_ID) as Array<{
            opportunity_id: string;
            status: string;
            checklist_items_json: string;
            personal_notes: string;
            updated_at: string;
          }>;

        const readyRows = db
          .prepare(
            'SELECT step_id FROM readiness_progress WHERE profile_id = ? AND completed = 1'
          )
          .all(LOCAL_PROFILE_ID) as Array<{ step_id: string }>;

        const profile = profRow
          ? {
              displayName: profRow.display_name,
              email: profRow.email,
              educationStage: profRow.education_stage,
              classOrCourse: profRow.class_or_course,
              specialization: profRow.specialization,
              yearOfStudy: profRow.graduation_year,
              institution: profRow.institution,
              graduationYear: profRow.graduation_year,
              fieldOfStudy: profRow.specialization,
              academicScoreType: profRow.academic_score_type,
              academicScoreValue: profRow.academic_score_value,
              skills: safeParseJson<string[]>(String(profRow.skills_json), []),
              experienceAndProjects: safeParseJson<string[]>(
                String(profRow.experience_projects_json),
                []
              ),
              interests: safeParseJson<string[]>(String(profRow.interests_json), []),
              goals: safeParseJson<string[]>(String(profRow.career_goals_json), []),
              preferredCategories: safeParseJson<string[]>(
                String(profRow.preferred_categories_json),
                []
              ),
              location: profRow.location,
              preferences: {
                mode: profRow.preferred_mode,
                fundingFocus: profRow.funding_focus,
                availability: profRow.availability,
              },
              onboarded: Boolean(profRow.onboarded),
            }
          : null;

        const payload: ApiStatePayload = {
          profile,
          savedIds: savedRows.map((r) => r.opportunity_id),
          applications: appRows.map((r) => ({
            opportunityId: r.opportunity_id,
            status: r.status,
            checklistItems: safeParseJson(r.checklist_items_json, []),
            personalNotes: r.personal_notes || '',
            updatedAt: r.updated_at,
          })),
          completedReadinessStepIds: readyRows.map((r) => r.step_id),
          opportunities: listOpportunitiesFromDb(db, false),
        };

        sendJson(res, 200, payload);
        return;
      }

      if (urlPath === '/profile' && method === 'PUT') {
        const body = (await readJsonBody(req)) as Record<string, unknown>;
        const now = new Date().toISOString();

        const stage = clampString(body.educationStage, 40) || 'Undergraduate';
        const prefs = (body.preferences as Record<string, unknown> | undefined) ?? {};
        const scoreVal =
          typeof body.academicScoreValue === 'number' &&
          Number.isFinite(body.academicScoreValue)
            ? body.academicScoreValue
            : null;

        db.prepare(`
          INSERT INTO student_profiles (
            id, display_name, email, education_stage, class_or_course,
            specialization, institution, graduation_year, academic_score_type,
            academic_score_value, skills_json, experience_projects_json,
            interests_json, career_goals_json, preferred_categories_json,
            location, preferred_mode, funding_focus, availability,
            onboarded, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT(id) DO UPDATE SET
            display_name = excluded.display_name,
            email = excluded.email,
            education_stage = excluded.education_stage,
            class_or_course = excluded.class_or_course,
            specialization = excluded.specialization,
            institution = excluded.institution,
            graduation_year = excluded.graduation_year,
            academic_score_type = excluded.academic_score_type,
            academic_score_value = excluded.academic_score_value,
            skills_json = excluded.skills_json,
            experience_projects_json = excluded.experience_projects_json,
            interests_json = excluded.interests_json,
            career_goals_json = excluded.career_goals_json,
            preferred_categories_json = excluded.preferred_categories_json,
            location = excluded.location,
            preferred_mode = excluded.preferred_mode,
            funding_focus = excluded.funding_focus,
            availability = excluded.availability,
            onboarded = excluded.onboarded,
            updated_at = excluded.updated_at
        `).run(
          LOCAL_PROFILE_ID,
          clampString(body.displayName, 80),
          clampString(body.email, 120),
          stage,
          clampString(body.classOrCourse, 100),
          clampString(body.specialization || body.fieldOfStudy, 100),
          clampString(body.institution, 120),
          clampString(body.graduationYear || body.yearOfStudy, 40),
          clampString(body.academicScoreType, 20) || 'none',
          scoreVal,
          JSON.stringify(clampStringArray(body.skills)),
          JSON.stringify(clampStringArray(body.experienceAndProjects, 20, 140)),
          JSON.stringify(clampStringArray(body.interests)),
          JSON.stringify(clampStringArray(body.goals)),
          JSON.stringify(clampStringArray(body.preferredCategories)),
          clampString(body.location, 80),
          clampString(prefs.mode, 30) || 'Any',
          clampString(prefs.fundingFocus, 40) || 'Any',
          clampString(prefs.availability, 100),
          body.onboarded ? 1 : 0,
          now
        );

        sendJson(res, 200, { ok: true, updatedAt: now });
        return;
      }

      if (urlPath === '/saved' && method === 'PUT') {
        const body = (await readJsonBody(req)) as { savedIds?: unknown };
        const ids = clampStringArray(body.savedIds, 100, 80);
        const now = new Date().toISOString();

        db.prepare('DELETE FROM saved_opportunities WHERE profile_id = ?').run(
          LOCAL_PROFILE_ID
        );
        const insertStmt = db.prepare(
          'INSERT OR IGNORE INTO saved_opportunities (profile_id, opportunity_id, created_at) VALUES (?, ?, ?)'
        );
        for (const oppId of ids) {
          insertStmt.run(LOCAL_PROFILE_ID, oppId, now);
        }
        sendJson(res, 200, { ok: true, count: ids.length });
        return;
      }

      if (urlPath === '/applications' && method === 'PUT') {
        const body = (await readJsonBody(req)) as {
          applications?: Array<{
            opportunityId?: unknown;
            status?: unknown;
            checklistItems?: unknown;
            personalNotes?: unknown;
            updatedAt?: unknown;
          }>;
        };

        const allowedStatuses = new Set([
          'Interested',
          'Preparing',
          'Applied',
          'Selected',
          'Rejected',
        ]);

        const list = Array.isArray(body.applications) ? body.applications.slice(0, 100) : [];
        db.prepare('DELETE FROM applications WHERE profile_id = ?').run(
          LOCAL_PROFILE_ID
        );

        const stmt = db.prepare(`
          INSERT INTO applications (
            profile_id, opportunity_id, status, checklist_items_json, personal_notes, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?)
        `);

        for (const app of list) {
          const oppId = clampString(app.opportunityId, 80);
          const status = clampString(app.status, 30);
          if (!oppId || !allowedStatuses.has(status)) continue;
          const checklist = Array.isArray(app.checklistItems)
            ? app.checklistItems.slice(0, 30).map((item: unknown, idx: number) => {
                const obj = (item as Record<string, unknown>) || {};
                return {
                  id: clampString(obj.id, 60) || `chk-${idx}`,
                  label: clampString(obj.label, 180),
                  completed: Boolean(obj.completed),
                };
              })
            : [];
          stmt.run(
            LOCAL_PROFILE_ID,
            oppId,
            status,
            JSON.stringify(checklist),
            clampString(app.personalNotes, 1000),
            clampString(app.updatedAt, 40) || new Date().toISOString().slice(0, 10)
          );
        }

        sendJson(res, 200, { ok: true });
        return;
      }

      if (urlPath === '/readiness' && method === 'PUT') {
        const body = (await readJsonBody(req)) as { completedStepIds?: unknown };
        const stepIds = clampStringArray(body.completedStepIds, 100, 60);
        const now = new Date().toISOString();

        db.prepare('DELETE FROM readiness_progress WHERE profile_id = ?').run(
          LOCAL_PROFILE_ID
        );
        const stmt = db.prepare(
          'INSERT INTO readiness_progress (profile_id, step_id, completed, updated_at) VALUES (?, ?, 1, ?)'
        );
        for (const stepId of stepIds) {
          stmt.run(LOCAL_PROFILE_ID, stepId, now);
        }

        sendJson(res, 200, { ok: true });
        return;
      }

      if (urlPath === '/reset' && method === 'POST') {
        db.prepare('DELETE FROM student_profiles WHERE id = ?').run(LOCAL_PROFILE_ID);
        db.prepare('DELETE FROM saved_opportunities WHERE profile_id = ?').run(
          LOCAL_PROFILE_ID
        );
        db.prepare('DELETE FROM applications WHERE profile_id = ?').run(
          LOCAL_PROFILE_ID
        );
        db.prepare('DELETE FROM readiness_progress WHERE profile_id = ?').run(
          LOCAL_PROFILE_ID
        );
        sendJson(res, 200, { ok: true });
        return;
      }

      // ------------------------------------------------------------------
      // MODULE 8 — ADMIN AUTHENTICATION SESSION & PROTECTED CATALOGUE API
      // ------------------------------------------------------------------

      if (urlPath === '/admin/session' && method === 'GET') {
        const session = extractAdminSession(req);
        sendJson(res, 200, {
          authenticated: Boolean(session),
          role: session ? session.role : null,
          actor: session ? session.actor : null,
          adminAuthMode: envAdminKey ? 'env-key-session' : 'dev-local-session-only',
          requiresPasscode: Boolean(envAdminKey),
          isProductionAuth: false,
        });
        return;
      }

      if (urlPath === '/admin/session' && method === 'POST') {
        const body = (await readJsonBody(req)) as {
          passcode?: unknown;
          actorLabel?: unknown;
          role?: unknown;
          action?: unknown;
        };

        const claimedRole = clampString(
          req.headers['x-opportune-role'] || body.role,
          20
        ).toLowerCase();
        if (claimedRole === 'student') {
          sendJson(res, 403, {
            ok: false,
            error: 'Student accounts are not permitted to elevate to administrator.',
          });
          return;
        }

        const actorLabel =
          clampString(body.actorLabel, 60) || 'local-dev-curator';

        if (envAdminKey) {
          const submitted = typeof body.passcode === 'string' ? body.passcode : '';
          if (!submitted || !timingSafeMatch(submitted, envAdminKey)) {
            sendJson(res, 403, {
              ok: false,
              error: 'Invalid server administrator key.',
            });
            return;
          }
        } else {
          if (!isLoopbackRequest(req)) {
            sendJson(res, 403, {
              ok: false,
              error:
                'Dev admin session cannot be activated from non-localhost origins without OPPORTUNE_ADMIN_KEY configured.',
            });
            return;
          }
          if (body.action !== 'enable_dev_admin') {
            sendJson(res, 400, {
              ok: false,
              error: 'Explicit enable_dev_admin action is required.',
            });
            return;
          }
        }

        const token = crypto.randomBytes(24).toString('hex');
        const session: AdminSessionRecord = {
          token,
          role: 'admin',
          actor: actorLabel,
          authMode: envAdminKey ? 'env-key-session' : 'dev-local-session-only',
          expiresAt: Date.now() + SESSION_TTL_MS,
        };
        adminSessions.set(token, session);

        res.setHeader(
          'Set-Cookie',
          `${ADMIN_COOKIE_NAME}=${token}; HttpOnly; SameSite=Strict; Path=/api; Max-Age=${Math.floor(
            SESSION_TTL_MS / 1000
          )}`
        );
        sendJson(res, 200, {
          ok: true,
          authenticated: true,
          role: session.role,
          actor: session.actor,
          adminAuthMode: session.authMode,
          isProductionAuth: false,
        });
        return;
      }

      if (urlPath === '/admin/session' && method === 'DELETE') {
        const session = extractAdminSession(req);
        if (session) {
          adminSessions.delete(session.token);
        }
        res.setHeader(
          'Set-Cookie',
          `${ADMIN_COOKIE_NAME}=; HttpOnly; SameSite=Strict; Path=/api; Max-Age=0`
        );
        sendJson(res, 200, { ok: true, authenticated: false });
        return;
      }

      if (urlPath === '/admin/catalogue' && method === 'GET') {
        const admin = requireAdminSession(req, res);
        if (!admin) return;

        const allOpps = listOpportunitiesFromDb(db, true);
        const stats = buildAdminDashboardStats(allOpps);
        const logRows = db
          .prepare('SELECT * FROM admin_audit_logs ORDER BY created_at DESC LIMIT 100')
          .all() as Array<Record<string, unknown>>;

        const auditLogs: AdminAuditLogEntry[] = logRows.map((row) => ({
          id: String(row.id),
          opportunityId: String(row.opportunity_id),
          opportunityTitle: String(row.opportunity_title),
          action: String(row.action) as AdminAuditAction,
          actor: String(row.actor),
          details: String(row.details),
          createdAt: String(row.created_at),
        }));

        sendJson(res, 200, {
          ok: true,
          opportunities: allOpps,
          stats,
          auditLogs,
        });
        return;
      }

      if (urlPath === '/admin/opportunities' && method === 'POST') {
        const admin = requireAdminSession(req, res);
        if (!admin) return;

        const body = (await readJsonBody(req)) as Record<string, unknown>;
        const validation = sanitizeAndValidateOpportunity(body, {
          isNew: true,
          sourceCheckConfirmed: Boolean(body.sourceCheckConfirmed),
        });

        if (!validation.valid) {
          sendJson(res, 400, {
            ok: false,
            error: 'Opportunity validation failed.',
            errors: validation.errors,
          });
          return;
        }

        const existing = db
          .prepare('SELECT id FROM opportunities WHERE id = ?')
          .get(validation.sanitized.id) as { id: string } | undefined;
        if (existing) {
          sendJson(res, 409, {
            ok: false,
            error: `Opportunity ID "${validation.sanitized.id}" already exists.`,
          });
          return;
        }

        upsertOpportunityRow(db, validation.sanitized);
        recordAuditLog(db, {
          opportunityId: validation.sanitized.id,
          opportunityTitle: validation.sanitized.title,
          action: 'created',
          actor: admin.actor,
          details: `Created (${validation.sanitized.verificationStatus})`,
        });

        sendJson(res, 201, {
          ok: true,
          opportunity: validation.sanitized,
        });
        return;
      }

      const oppMatch = urlPath.match(
        /^\/admin\/opportunities\/([a-zA-Z0-9_-]+)(?:\/(archive|restore))?$/
      );
      if (oppMatch) {
        const admin = requireAdminSession(req, res);
        if (!admin) return;

        const oppId = oppMatch[1];
        const subAction = oppMatch[2];
        const existingRow = db
          .prepare('SELECT * FROM opportunities WHERE id = ?')
          .get(oppId) as Record<string, unknown> | undefined;

        if (!existingRow) {
          sendJson(res, 404, { ok: false, error: 'Opportunity not found.' });
          return;
        }
        const existingOpp = mapRowToOpportunity(existingRow);

        if (method === 'PUT' && !subAction) {
          const body = (await readJsonBody(req)) as Record<string, unknown>;
          const merged = {
            ...existingOpp,
            ...body,
            id: existingOpp.id,
            createdAt: existingOpp.createdAt,
          };
          const validation = sanitizeAndValidateOpportunity(merged, {
            isNew: false,
            sourceCheckConfirmed: Boolean(body.sourceCheckConfirmed),
          });

          if (!validation.valid) {
            sendJson(res, 400, {
              ok: false,
              error: 'Opportunity validation failed.',
              errors: validation.errors,
            });
            return;
          }

          upsertOpportunityRow(db, validation.sanitized);

          const statusChanged =
            existingOpp.verificationStatus !==
            validation.sanitized.verificationStatus;
          const deadlineChanged =
            (existingOpp.deadline ?? null) !==
            (validation.sanitized.deadline ?? null);

          if (statusChanged) {
            recordAuditLog(db, {
              opportunityId: existingOpp.id,
              opportunityTitle: validation.sanitized.title,
              action: 'verification_changed',
              actor: admin.actor,
              details: `${existingOpp.verificationStatus} -> ${validation.sanitized.verificationStatus}`,
            });
          }
          if (deadlineChanged) {
            recordAuditLog(db, {
              opportunityId: existingOpp.id,
              opportunityTitle: validation.sanitized.title,
              action: 'deadline_updated',
              actor: admin.actor,
              details: `${existingOpp.deadline ?? 'Unknown'} -> ${validation.sanitized.deadline ?? 'Unknown'}`,
            });
          }
          if (!statusChanged && !deadlineChanged) {
            recordAuditLog(db, {
              opportunityId: existingOpp.id,
              opportunityTitle: validation.sanitized.title,
              action: 'edited',
              actor: admin.actor,
              details: 'Updated listing details/requirements',
            });
          }

          sendJson(res, 200, {
            ok: true,
            opportunity: validation.sanitized,
          });
          return;
        }

        if (method === 'POST' && subAction === 'archive') {
          const now = new Date().toISOString();
          db.prepare(
            'UPDATE opportunities SET is_archived = 1, archived_at = ?, updated_at = ? WHERE id = ?'
          ).run(now, now, oppId);
          recordAuditLog(db, {
            opportunityId: existingOpp.id,
            opportunityTitle: existingOpp.title,
            action: 'archived',
            actor: admin.actor,
            details: 'Archived from student-facing catalogue',
          });
          sendJson(res, 200, { ok: true, id: oppId, isArchived: true });
          return;
        }

        if (method === 'POST' && subAction === 'restore') {
          const now = new Date().toISOString();
          db.prepare(
            'UPDATE opportunities SET is_archived = 0, archived_at = NULL, updated_at = ? WHERE id = ?'
          ).run(now, oppId);
          recordAuditLog(db, {
            opportunityId: existingOpp.id,
            opportunityTitle: existingOpp.title,
            action: 'restored',
            actor: admin.actor,
            details: 'Restored to active catalogue',
          });
          sendJson(res, 200, { ok: true, id: oppId, isArchived: false });
          return;
        }

        if (method === 'DELETE' && !subAction) {
          db.prepare('DELETE FROM opportunities WHERE id = ?').run(oppId);
          recordAuditLog(db, {
            opportunityId: existingOpp.id,
            opportunityTitle: existingOpp.title,
            action: 'deleted',
            actor: admin.actor,
            details: 'Deleted opportunity record',
          });
          sendJson(res, 200, { ok: true, deletedId: oppId });
          return;
        }
      }

      next();
    } catch (err) {
      sendJson(res, 400, {
        ok: false,
        error: err instanceof Error ? err.message : 'Request failed',
      });
    }
  };

  return {
    handler,
    close: () => {
      db.close();
    },
  };
}

function attachMiddleware(server: ViteDevServer | PreviewServer, rootDir: string) {
  try {
    const { handler } = createOpportuneApiHandler(rootDir, rootDir);
    server.middlewares.use('/api', handler);
  } catch (err) {
    console.warn('[opportune-api] SQLite init skipped:', err);
  }
}

export function opportuneSqliteApiPlugin(): Plugin {
  return {
    name: 'opportune-sqlite-api',
    configureServer(server) {
      attachMiddleware(server, server.config.root);
    },
  };
}
