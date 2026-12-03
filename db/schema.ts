import { index, integer, real, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';

const timestamps = {
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
};

export const organizations = sqliteTable(
  'organizations',
  {
    id: text('id').primaryKey(),
    name: text('name').notNull(),
    slug: text('slug').notNull(),
    status: text('status', { enum: ['active', 'suspended'] }).notNull().default('active'),
    ...timestamps,
  },
  table => [uniqueIndex('organizations_slug_unique').on(table.slug)],
);

export const laboratories = sqliteTable(
  'laboratories',
  {
    id: text('id').primaryKey(),
    organizationId: text('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    code: text('code').notNull(),
    name: text('name').notNull(),
    location: text('location').notNull().default(''),
    timezone: text('timezone').notNull().default('America/Bogota'),
    status: text('status', { enum: ['active', 'inactive'] }).notNull().default('active'),
    ...timestamps,
  },
  table => [
    uniqueIndex('laboratories_organization_code_unique').on(table.organizationId, table.code),
    index('laboratories_organization_idx').on(table.organizationId),
  ],
);

export const users = sqliteTable(
  'users',
  {
    id: text('id').primaryKey(),
    externalIdentityId: text('external_identity_id'),
    email: text('email').notNull(),
    fullName: text('full_name').notNull(),
    status: text('status', { enum: ['active', 'inactive'] }).notNull().default('active'),
    ...timestamps,
  },
  table => [
    uniqueIndex('users_external_identity_unique').on(table.externalIdentityId),
    uniqueIndex('users_email_unique').on(table.email),
  ],
);

export const authAccounts = sqliteTable(
  'auth_accounts',
  {
    id: text('id').primaryKey(),
    email: text('email').notNull(),
    fullName: text('full_name').notNull(),
    passwordHash: text('password_hash').notNull(),
    passwordSalt: text('password_salt').notNull(),
    passwordIterations: integer('password_iterations').notNull(),
    emailVerified: integer('email_verified', { mode: 'boolean' }).notNull().default(false),
    status: text('status', { enum: ['active', 'blocked', 'disabled'] }).notNull().default('active'),
    ...timestamps,
  },
  table => [uniqueIndex('auth_accounts_email_unique').on(table.email)],
);

export const authSessions = sqliteTable(
  'auth_sessions',
  {
    id: text('id').primaryKey(),
    accountId: text('account_id')
      .notNull()
      .references(() => authAccounts.id, { onDelete: 'cascade' }),
    tokenHash: text('token_hash').notNull(),
    expiresAt: text('expires_at').notNull(),
    lastSeenAt: text('last_seen_at').notNull(),
    userAgent: text('user_agent').notNull().default(''),
    createdAt: text('created_at').notNull(),
  },
  table => [
    uniqueIndex('auth_sessions_token_hash_unique').on(table.tokenHash),
    index('auth_sessions_account_idx').on(table.accountId),
    index('auth_sessions_expires_idx').on(table.expiresAt),
  ],
);

export const authAttempts = sqliteTable('auth_attempts', {
  key: text('key').primaryKey(),
  attempts: integer('attempts').notNull().default(0),
  windowStartedAt: text('window_started_at').notNull(),
  blockedUntil: text('blocked_until'),
  updatedAt: text('updated_at').notNull(),
});

// Códigos de un solo uso para restablecer la contraseña (se guarda solo su huella, nunca el código).
export const passwordResets = sqliteTable(
  'password_resets',
  {
    id: text('id').primaryKey(),
    accountId: text('account_id')
      .notNull()
      .references(() => authAccounts.id, { onDelete: 'cascade' }),
    tokenHash: text('token_hash').notNull(),
    expiresAt: text('expires_at').notNull(),
    usedAt: text('used_at'),
    issuedBy: text('issued_by', { enum: ['self', 'manager'] }).notNull(),
    issuedByUserId: text('issued_by_user_id').references(() => users.id, { onDelete: 'set null' }),
    createdAt: text('created_at').notNull(),
  },
  table => [
    uniqueIndex('password_resets_token_hash_unique').on(table.tokenHash),
    index('password_resets_account_idx').on(table.accountId),
  ],
);

export const memberships = sqliteTable(
  'memberships',
  {
    id: text('id').primaryKey(),
    organizationId: text('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    laboratoryId: text('laboratory_id').references(() => laboratories.id, { onDelete: 'cascade' }),
    role: text('role', { enum: ['owner', 'manager', 'technician', 'viewer'] }).notNull(),
    // Preferencia personal: recibir avisos por correo (asignaciones y resumen de vencidos).
    notifyEmail: integer('notify_email', { mode: 'boolean' }).notNull().default(true),
    ...timestamps,
  },
  table => [
    uniqueIndex('memberships_scope_unique').on(table.organizationId, table.userId, table.laboratoryId),
    index('memberships_user_idx').on(table.userId),
  ],
);

export const assets = sqliteTable(
  'assets',
  {
    id: text('id').primaryKey(),
    laboratoryId: text('laboratory_id')
      .notNull()
      .references(() => laboratories.id, { onDelete: 'cascade' }),
    code: text('code').notNull(),
    name: text('name').notNull(),
    type: text('type').notNull(),
    manufacturer: text('manufacturer').notNull().default(''),
    model: text('model').notNull().default(''),
    serialNumber: text('serial_number').notNull().default(''),
    location: text('location').notNull().default(''),
    availability: text('availability').notNull().default('pending_review'),
    availabilityNote: text('availability_note').notNull().default(''),
    version: integer('version').notNull().default(0),
    status: text('status', { enum: ['active', 'inactive', 'retired'] }).notNull().default('active'),
    dataStatus: text('data_status', { enum: ['draft', 'pending_validation', 'validated'] })
      .notNull()
      .default('draft'),
    source: text('source').notNull().default(''),
    // El equipo necesita calibración o verificación metrológica (ISO/IEC 17025, 6.4 y 6.5).
    requiresCalibration: integer('requires_calibration', { mode: 'boolean' }).notNull().default(false),
    // Criticidad A/B/C con sus tres calificaciones (JSON) y la justificación; el historial queda en audit_events.
    criticality: text('criticality', { enum: ['A', 'B', 'C'] }),
    criticalityScores: text('criticality_scores').notNull().default('{}'),
    criticalityNote: text('criticality_note').notNull().default(''),
    criticalityAt: text('criticality_at'),
    ...timestamps,
  },
  table => [
    uniqueIndex('assets_laboratory_code_unique').on(table.laboratoryId, table.code),
    index('assets_laboratory_status_idx').on(table.laboratoryId, table.status),
  ],
);

export const meters = sqliteTable(
  'meters',
  {
    id: text('id').primaryKey(),
    assetId: text('asset_id')
      .notNull()
      .references(() => assets.id, { onDelete: 'cascade' }),
    type: text('type', { enum: ['hours', 'cycles', 'kilometers'] }).notNull().default('hours'),
    unit: text('unit').notNull().default('h'),
    currentValue: real('current_value').notNull().default(0),
    lastReadingAt: text('last_reading_at'),
    ...timestamps,
  },
  table => [uniqueIndex('meters_asset_type_unique').on(table.assetId, table.type)],
);

export const meterReadings = sqliteTable(
  'meter_readings',
  {
    id: text('id').primaryKey(),
    meterId: text('meter_id')
      .notNull()
      .references(() => meters.id, { onDelete: 'cascade' }),
    value: real('value').notNull(),
    recordedAt: text('recorded_at').notNull(),
    responsibleUserId: text('responsible_user_id').references(() => users.id, { onDelete: 'set null' }),
    source: text('source').notNull(),
    note: text('note').notNull().default(''),
    dataStatus: text('data_status', { enum: ['draft', 'pending_validation', 'validated'] })
      .notNull()
      .default('draft'),
    createdAt: text('created_at').notNull(),
  },
  table => [index('meter_readings_meter_recorded_idx').on(table.meterId, table.recordedAt)],
);

export const preventivePlans = sqliteTable(
  'preventive_plans',
  {
    id: text('id').primaryKey(),
    assetId: text('asset_id')
      .notNull()
      .references(() => assets.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    // Tipo de plan: mantenimiento, calibración externa o verificación intermedia. No cambia después de creado.
    kind: text('kind', { enum: ['maintenance', 'calibration', 'verification'] }).notNull().default('maintenance'),
    procedure: text('procedure').notNull().default(''),
    scheduleBasis: text('schedule_basis').notNull().default('completion'),
    readingMaxAgeDays: integer('reading_max_age_days').notNull().default(30),
    triggerType: text('trigger_type', { enum: ['usage', 'calendar', 'whichever_first'] }).notNull(),
    intervalUsage: real('interval_usage'),
    intervalDays: integer('interval_days'),
    lastCompletedUsage: real('last_completed_usage'),
    lastCompletedAt: text('last_completed_at'),
    nextDueUsage: real('next_due_usage'),
    nextDueAt: text('next_due_at'),
    leadUsage: real('lead_usage').notNull().default(0),
    leadDays: integer('lead_days').notNull().default(0),
    source: text('source').notNull().default(''),
    dataStatus: text('data_status', { enum: ['draft', 'pending_validation', 'validated'] })
      .notNull()
      .default('draft'),
    active: integer('active', { mode: 'boolean' }).notNull().default(true),
    currentVersion: integer('current_version').notNull().default(1),
    ...timestamps,
  },
  table => [
    index('preventive_plans_asset_active_idx').on(table.assetId, table.active),
    index('preventive_plans_due_usage_idx').on(table.nextDueUsage),
    index('preventive_plans_due_date_idx').on(table.nextDueAt),
  ],
);

// Cada edición de un plan crea una versión nueva; las versiones nunca se modifican.
export const planVersions = sqliteTable(
  'plan_versions',
  {
    id: text('id').primaryKey(),
    planId: text('plan_id')
      .notNull()
      .references(() => preventivePlans.id, { onDelete: 'cascade' }),
    version: integer('version').notNull(),
    title: text('title').notNull(),
    procedure: text('procedure').notNull().default(''),
    checklist: text('checklist').notNull().default('[]'),
    triggerType: text('trigger_type', { enum: ['usage', 'calendar', 'whichever_first'] }).notNull(),
    intervalUsage: real('interval_usage'),
    intervalDays: integer('interval_days'),
    scheduleBasis: text('schedule_basis').notNull().default('completion'),
    source: text('source').notNull().default(''),
    changeNote: text('change_note').notNull().default(''),
    createdByUserId: text('created_by_user_id').references(() => users.id, { onDelete: 'set null' }),
    createdAt: text('created_at').notNull(),
  },
  table => [uniqueIndex('plan_versions_plan_version_unique').on(table.planId, table.version)],
);

export const rcmCases = sqliteTable(
  'rcm_cases',
  {
    id: text('id').primaryKey(),
    organizationId: text('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    laboratoryId: text('laboratory_id')
      .notNull()
      .references(() => laboratories.id, { onDelete: 'cascade' }),
    assetId: text('asset_id')
      .notNull()
      .references(() => assets.id, { onDelete: 'cascade' }),
    code: text('code').notNull(),
    title: text('title').notNull(),
    functionStatement: text('function_statement').notNull(),
    functionalFailure: text('functional_failure').notNull(),
    failureMode: text('failure_mode').notNull(),
    failureEffect: text('failure_effect').notNull(),
    consequenceClass: text('consequence_class', {
      enum: ['hidden', 'safety_environmental', 'operational', 'non_operational'],
    }).notNull(),
    consequenceDetail: text('consequence_detail').notNull(),
    proposedTask: text('proposed_task').notNull(),
    taskType: text('task_type', {
      enum: ['condition_based', 'scheduled_restoration', 'scheduled_discard', 'failure_finding', 'run_to_failure', 'redesign'],
    }).notNull(),
    taskInterval: text('task_interval').notNull().default(''),
    acceptanceCriterion: text('acceptance_criterion').notNull(),
    source: text('source').notNull(),
    status: text('status', { enum: ['draft', 'in_review', 'approved'] }).notNull().default('draft'),
    createdByUserId: text('created_by_user_id').references(() => users.id, { onDelete: 'set null' }),
    approvedByUserId: text('approved_by_user_id').references(() => users.id, { onDelete: 'set null' }),
    approvedAt: text('approved_at'),
    ...timestamps,
  },
  table => [
    uniqueIndex('rcm_cases_organization_code_unique').on(table.organizationId, table.code),
    index('rcm_cases_laboratory_status_idx').on(table.laboratoryId, table.status),
    index('rcm_cases_asset_idx').on(table.assetId),
  ],
);

export const workOrders = sqliteTable(
  'work_orders',
  {
    id: text('id').primaryKey(),
    organizationId: text('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    laboratoryId: text('laboratory_id')
      .notNull()
      .references(() => laboratories.id, { onDelete: 'cascade' }),
    assetId: text('asset_id')
      .notNull()
      .references(() => assets.id, { onDelete: 'cascade' }),
    preventivePlanId: text('preventive_plan_id').references(() => preventivePlans.id, { onDelete: 'set null' }),
    code: text('code').notNull(),
    type: text('type', { enum: ['preventive', 'incident'] }).notNull().default('preventive'),
    procedure: text('procedure').notNull().default(''),
    blockReason: text('block_reason').notNull().default(''),
    version: integer('version').notNull().default(0),
    // Versión exacta del plan con la que nació la orden y copia de su lista de verificación.
    planVersion: integer('plan_version'),
    checklist: text('checklist').notNull().default('[]'),
    status: text('status', {
      enum: ['open', 'assigned', 'in_progress', 'blocked', 'completed', 'validated', 'cancelled'],
    })
      .notNull()
      .default('open'),
    priority: text('priority', { enum: ['low', 'medium', 'high', 'critical'] }).notNull().default('medium'),
    task: text('task').notNull(),
    dueAt: text('due_at'),
    dueMeterValue: real('due_meter_value'),
    assignedUserId: text('assigned_user_id').references(() => users.id, { onDelete: 'set null' }),
    requestedByUserId: text('requested_by_user_id').references(() => users.id, { onDelete: 'set null' }),
    ...timestamps,
  },
  table => [
    uniqueIndex('work_orders_organization_code_unique').on(table.organizationId, table.code),
    index('work_orders_laboratory_status_idx').on(table.laboratoryId, table.status),
    index('work_orders_asset_idx').on(table.assetId),
  ],
);

export const maintenanceExecutions = sqliteTable(
  'maintenance_executions',
  {
    id: text('id').primaryKey(),
    workOrderId: text('work_order_id')
      .notNull()
      .references(() => workOrders.id, { onDelete: 'cascade' }),
    performedAt: text('performed_at').notNull(),
    meterValue: real('meter_value'),
    technicianUserId: text('technician_user_id').references(() => users.id, { onDelete: 'set null' }),
    technicianName: text('technician_name').notNull(),
    workSummary: text('work_summary').notNull(),
    partsUsed: text('parts_used').notNull().default(''),
    observations: text('observations').notNull().default(''),
    source: text('source').notNull(),
    resetsPlan: integer('resets_plan', { mode: 'boolean' }).notNull().default(false),
    checklistResults: text('checklist_results').notNull().default('[]'),
    validationStatus: text('validation_status', { enum: ['pending', 'validated', 'rejected'] })
      .notNull()
      .default('pending'),
    validatedByUserId: text('validated_by_user_id').references(() => users.id, { onDelete: 'set null' }),
    validatedAt: text('validated_at'),
    ...timestamps,
  },
  table => [
    uniqueIndex('maintenance_executions_work_order_unique').on(table.workOrderId),
    index('maintenance_executions_performed_idx').on(table.performedAt),
  ],
);

export const evidence = sqliteTable(
  'evidence',
  {
    id: text('id').primaryKey(),
    organizationId: text('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    workOrderId: text('work_order_id').references(() => workOrders.id, { onDelete: 'cascade' }),
    assetId: text('asset_id').references(() => assets.id, { onDelete: 'cascade' }),
    objectKey: text('object_key'),
    fileName: text('file_name').notNull(),
    mediaType: text('media_type').notNull(),
    sizeBytes: integer('size_bytes'),
    checksum: text('checksum'),
    uploadedByUserId: text('uploaded_by_user_id').references(() => users.id, { onDelete: 'set null' }),
    createdAt: text('created_at').notNull(),
  },
  table => [
    index('evidence_work_order_idx').on(table.workOrderId),
    index('evidence_asset_idx').on(table.assetId),
  ],
);

// Resultado de una calibración o verificación: certificado, puntos medidos y decisión de conformidad.
// Una fila por orden; si la orden se devuelve y se corrige, la fila se reemplaza (el historial queda en audit_events).
export const calibrationRecords = sqliteTable(
  'calibration_records',
  {
    id: text('id').primaryKey(),
    organizationId: text('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    laboratoryId: text('laboratory_id')
      .notNull()
      .references(() => laboratories.id, { onDelete: 'cascade' }),
    assetId: text('asset_id')
      .notNull()
      .references(() => assets.id, { onDelete: 'cascade' }),
    workOrderId: text('work_order_id')
      .notNull()
      .references(() => workOrders.id, { onDelete: 'cascade' }),
    kind: text('kind', { enum: ['calibration', 'verification'] }).notNull(),
    provider: text('provider').notNull().default(''),
    providerAccreditation: text('provider_accreditation').notNull().default(''),
    certificateNumber: text('certificate_number').notNull().default(''),
    certificateDate: text('certificate_date'),
    points: text('points').notNull().default('[]'),
    decisionRule: text('decision_rule').notNull().default(''),
    result: text('result', { enum: ['conforming', 'non_conforming'] }).notNull(),
    adjusted: integer('adjusted', { mode: 'boolean' }).notNull().default(false),
    impactAssessment: text('impact_assessment').notNull().default(''),
    ...timestamps,
  },
  table => [
    uniqueIndex('calibration_records_work_order_unique').on(table.workOrderId),
    index('calibration_records_asset_idx').on(table.assetId, table.certificateDate),
  ],
);

// Falla registrada al cerrar una orden: modo, causa, tiempo parado y efecto en ensayos. Una fila por orden.
export const failureRecords = sqliteTable(
  'failure_records',
  {
    id: text('id').primaryKey(),
    organizationId: text('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    laboratoryId: text('laboratory_id')
      .notNull()
      .references(() => laboratories.id, { onDelete: 'cascade' }),
    assetId: text('asset_id')
      .notNull()
      .references(() => assets.id, { onDelete: 'cascade' }),
    workOrderId: text('work_order_id')
      .notNull()
      .references(() => workOrders.id, { onDelete: 'cascade' }),
    failureMode: text('failure_mode').notNull(),
    cause: text('cause').notNull(),
    description: text('description').notNull().default(''),
    downStart: text('down_start'),
    downEnd: text('down_end'),
    downtimeHours: real('downtime_hours'),
    affectedTests: integer('affected_tests', { mode: 'boolean' }).notNull().default(false),
    affectedDetail: text('affected_detail').notNull().default(''),
    ...timestamps,
  },
  table => [
    uniqueIndex('failure_records_work_order_unique').on(table.workOrderId),
    index('failure_records_asset_idx').on(table.assetId),
    index('failure_records_laboratory_idx').on(table.laboratoryId),
  ],
);

export const auditEvents = sqliteTable(
  'audit_events',
  {
    id: text('id').primaryKey(),
    organizationId: text('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    actorUserId: text('actor_user_id').references(() => users.id, { onDelete: 'set null' }),
    entityType: text('entity_type').notNull(),
    entityId: text('entity_id').notNull(),
    action: text('action').notNull(),
    occurredAt: text('occurred_at').notNull(),
    payload: text('payload', { mode: 'json' }).$type<Record<string, unknown> | null>(),
  },
  table => [
    index('audit_events_entity_idx').on(table.entityType, table.entityId),
    index('audit_events_organization_occurred_idx').on(table.organizationId, table.occurredAt),
  ],
);

// Bandeja de salida de avisos por correo. Cada aviso tiene una clave única para no repetirse.
export const notifications = sqliteTable(
  'notifications',
  {
    id: text('id').primaryKey(),
    organizationId: text('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    laboratoryId: text('laboratory_id')
      .notNull()
      .references(() => laboratories.id, { onDelete: 'cascade' }),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    kind: text('kind', { enum: ['assignment', 'overdue_digest'] }).notNull(),
    toEmail: text('to_email').notNull(),
    subject: text('subject').notNull(),
    body: text('body').notNull(),
    dedupeKey: text('dedupe_key').notNull(),
    status: text('status', { enum: ['pending', 'sent', 'failed'] }).notNull().default('pending'),
    attempts: integer('attempts').notNull().default(0),
    lastError: text('last_error').notNull().default(''),
    createdAt: text('created_at').notNull(),
    sentAt: text('sent_at'),
  },
  table => [
    uniqueIndex('notifications_dedupe_unique').on(table.dedupeKey),
    index('notifications_status_idx').on(table.status, table.createdAt),
    index('notifications_laboratory_idx').on(table.laboratoryId, table.createdAt),
  ],
);

export const invitations = sqliteTable('invitations', {
  id: text('id').primaryKey(),
  organizationId: text('organization_id').notNull().references(() => organizations.id),
  laboratoryId: text('laboratory_id').notNull().references(() => laboratories.id),
  tokenHash: text('token_hash').notNull().unique(),
  role: text('role').notNull(),
  expiresAt: text('expires_at').notNull(),
  usedBy: text('used_by'),
  createdAt: text('created_at').notNull(),
});
