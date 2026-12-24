import { z } from 'zod/v3';

// ==================== User & Profile ====================
export const UserProfileSchema = z.object({
  education: z.string().max(100).optional(),
  institution: z.string().max(150).optional(),
  department: z.string().max(100).optional(),
  academicYear: z.string().max(50).optional(),
  bloodGroup: z.enum(['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', '']).optional(),
  contactNumber: z.string().max(20).optional(),
  emergencyContact: z.string().max(20).optional(),
  address: z.string().max(300).optional(),
  bio: z.string().max(500).optional(),
});

export const UpdateProfileInputSchema = z.object({
  name: z.string().min(2).max(100),
  photoUrl: z.string().url().optional().or(z.literal('')),
  profile: UserProfileSchema.optional(),
});

// ==================== Daily Reporting ====================
export const DateKeySchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Invalid date format (YYYY-MM-DD)')
  .refine((key) => {
    const parsed = new Date(`${key}T00:00:00Z`);
    return !isNaN(parsed.getTime()) && parsed.toISOString().startsWith(key);
  }, 'This date does not exist');
export const MonthKeySchema = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Invalid month format (YYYY-MM)');

// Metric ids become MongoDB field names, so operators and paths are refused
const MetricKeySchema = z.string().regex(/^[A-Za-z0-9_-]{1,64}$/, 'Invalid metric id');
const MetricTextSchema = z.string().max(500);
const MAX_METRICS = 200;
const withinMetricLimit = (values: Record<string, unknown>) => Object.keys(values).length <= MAX_METRICS;
const METRIC_LIMIT_MESSAGE = `No more than ${MAX_METRICS} metrics are allowed`;

export const SaveDailyReportInputSchema = z
  .object({
    dateKey: DateKeySchema,
    templateVersionId: z.string().max(64).optional(),
    values: z
      .record(MetricKeySchema, z.union([z.number(), z.boolean(), MetricTextSchema, z.null()]))
      .refine(withinMetricLimit, METRIC_LIMIT_MESSAGE),
    revision: z.number().int().nonnegative().optional(),
    reason: z.string().max(300).optional(), // Reason for correction if editing prior saved date
  })
  .superRefine((data, ctx) => {
    for (const [key, val] of Object.entries(data.values)) {
      if (typeof val === 'number') {
        if (isNaN(val) || !isFinite(val)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: `Field '${key}' must be a valid number.`,
            path: ['values', key],
          });
        } else if (val < 0) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: `Negative values are not permitted for '${key}'. Received: ${val}`,
            path: ['values', key],
          });
        }
      } else if (typeof val === 'string') {
        const parsed = Number(val);
        if (!isNaN(parsed) && parsed < 0) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: `Negative values are not permitted for '${key}'. Received: ${val}`,
            path: ['values', key],
          });
        }
      }
    }

    // Card 5: Attended classes cannot exceed total classes held
    const totalClasses = data.values['class_total_count'];
    const attendedClasses = data.values['class_attended_count'];
    if (
      typeof totalClasses === 'number' &&
      typeof attendedClasses === 'number' &&
      !isNaN(totalClasses) &&
      !isNaN(attendedClasses) &&
      attendedClasses > totalClasses
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'উপস্থিত ক্লাসের সংখ্যা মোট ক্লাসের সংখ্যার চেয়ে বেশি হতে পারে না',
        path: ['values', 'class_attended_count'],
      });
    }
  });

// ==================== Monthly Plan ====================
export const SaveMonthlyPlanInputSchema = z.object({
  monthKey: MonthKeySchema,
  targets: z.record(MetricKeySchema, z.union([z.number(), MetricTextSchema])).refine(withinMetricLimit, METRIC_LIMIT_MESSAGE),
  notes: z.string().max(1000).optional(),
  revision: z.number().int().nonnegative().optional(),
});

// ==================== Monthly Outcome ====================
export const SaveMonthlyOutcomeInputSchema = z.object({
  monthKey: MonthKeySchema,
  manualValues: z
    .record(MetricKeySchema, z.union([z.number(), MetricTextSchema, z.null()]))
    .refine(withinMetricLimit, METRIC_LIMIT_MESSAGE)
    .optional()
    .default({}),
  reflections: z.object({
    achievements: z.string().max(2000).optional(),
    challenges: z.string().max(2000).optional(),
    nextMonthPriorities: z.string().max(2000).optional(),
  }).optional(),
  revision: z.number().int().nonnegative().optional(),
});

export const SubmitMonthlyOutcomeInputSchema = z.object({
  monthKey: MonthKeySchema,
  revision: z.number().int().nonnegative(),
});

// ==================== Supervisor Review & Advice ====================
export const ReviewOutcomeInputSchema = z.object({
  outcomeId: z.string(),
  action: z.enum(['acknowledge', 'return']),
  feedback: z.string().max(2000).optional(),
  revision: z.number().int().nonnegative().optional(),
});

export const CreateAdviceInputSchema = z.object({
  studentId: z.string(),
  targetType: z.enum(['plan', 'outcome', 'general']),
  targetId: z.string().optional(),
  monthKey: MonthKeySchema.optional(),
  body: z.string().min(5).max(3000),
});

export const ReplyAdviceInputSchema = z.object({
  body: z.string().min(2).max(2000),
});

export const AdviceQuerySchema = z.object({
  studentId: z.string().max(64).optional(),
  monthKey: MonthKeySchema.optional(),
});

export const SupervisorQueueQuerySchema = z.object({
  monthKey: MonthKeySchema.optional(),
  status: z.enum(['all', 'submitted', 'in_review', 'acknowledged', 'returned']).optional().default('submitted'),
  studentId: z.string().optional(),
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(50).optional().default(20),
});

// ==================== Organization Admin ====================
export const CreateInvitationInputSchema = z.object({
  email: z.string().email(),
  role: z.enum(['student', 'supervisor', 'org_admin']),
  branchId: z.string().optional(),
  membershipLevelId: z.string().optional(),
  expiresInDays: z.number().int().min(1).max(30).default(7),
});

export const UpdateMemberInputSchema = z
  .object({
    roles: z.array(z.enum(['student', 'supervisor', 'org_admin'])).min(1).optional(),
    status: z.enum(['active', 'suspended']).optional(),
  })
  .refine((v) => v.roles !== undefined || v.status !== undefined, 'Nothing to update');

export const AssignSupervisorInputSchema = z.object({
  studentId: z.string().min(1).max(64),
  supervisorId: z.string().min(1).max(64),
  startAt: z.string().optional(),
});

export const AuditEventsQuerySchema = z.object({
  from: z.string().optional(),
  to: z.string().optional(),
  actorId: z.string().optional(),
  action: z.string().optional(),
  entityType: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(100).optional().default(50),
  offset: z.coerce.number().int().min(0).optional().default(0),
});
