DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_type t
        JOIN pg_namespace n ON n.oid = t.typnamespace
        WHERE t.typname = 'OfficeExpenseCategory' AND n.nspname = current_schema()
    ) THEN
        CREATE TYPE "OfficeExpenseCategory" AS ENUM (
            'RENT', 'UTILITIES', 'SALARIES_PAYROLL', 'OFFICE_SUPPLIES',
            'EQUIPMENT_HARDWARE', 'SOFTWARE_SUBSCRIPTIONS', 'MAINTENANCE_REPAIRS',
            'TRAVEL_TRANSPORT', 'MARKETING_ADVERTISING', 'LEGAL_PROFESSIONAL',
            'COMMUNICATION_INTERNET', 'TAXES_GOVERNMENT_FEES', 'BANK_FEES',
            'MEALS_ENTERTAINMENT', 'OTHER'
        );
    END IF;
    IF NOT EXISTS (
        SELECT 1 FROM pg_type t
        JOIN pg_namespace n ON n.oid = t.typnamespace
        WHERE t.typname = 'ExpensePaymentStatus' AND n.nspname = current_schema()
    ) THEN
        CREATE TYPE "ExpensePaymentStatus" AS ENUM ('PAID', 'PENDING', 'CANCELLED');
    END IF;
    IF NOT EXISTS (
        SELECT 1 FROM pg_type t
        JOIN pg_namespace n ON n.oid = t.typnamespace
        WHERE t.typname = 'RecurringFrequency' AND n.nspname = current_schema()
    ) THEN
        CREATE TYPE "RecurringFrequency" AS ENUM ('MONTHLY', 'QUARTERLY', 'YEARLY', 'WEEKLY', 'BIWEEKLY');
    END IF;
    IF NOT EXISTS (
        SELECT 1 FROM pg_type t
        JOIN pg_namespace n ON n.oid = t.typnamespace
        WHERE t.typname = 'LedgerTransferType' AND n.nspname = current_schema()
    ) THEN
        CREATE TYPE "LedgerTransferType" AS ENUM ('USER_TO_USER', 'USER_TO_COMPANY', 'COMPANY_TO_USER', 'COMPANY_TO_COMPANY');
    END IF;
    IF NOT EXISTS (
        SELECT 1 FROM pg_type t
        JOIN pg_namespace n ON n.oid = t.typnamespace
        WHERE t.typname = 'LedgerPartyType' AND n.nspname = current_schema()
    ) THEN
        CREATE TYPE "LedgerPartyType" AS ENUM ('USER', 'COMPANY');
    END IF;
    IF NOT EXISTS (
        SELECT 1 FROM pg_type t
        JOIN pg_namespace n ON n.oid = t.typnamespace
        WHERE t.typname = 'LedgerTransferStatus' AND n.nspname = current_schema()
    ) THEN
        CREATE TYPE "LedgerTransferStatus" AS ENUM ('COMPLETED', 'CANCELLED');
    END IF;
END $$;

DO $$
DECLARE
    incompatible_columns TEXT;
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.tables
        WHERE table_schema = current_schema() AND table_name = 'OfficeExpense'
    ) THEN
        SELECT string_agg(expected.column_name, ', ' ORDER BY expected.column_name)
        INTO incompatible_columns
        FROM (VALUES
            ('id', 'text', true),
            ('title', 'text', true),
            ('category', 'OfficeExpenseCategory', true),
            ('amount', 'float8', true),
            ('currency', 'text', true),
            ('expenseDate', 'timestamp', true),
            ('paymentMethod', 'text', true),
            ('vendor', 'text', true),
            ('referenceNumber', 'text', true),
            ('receiptUrl', 'text', true),
            ('receiptName', 'text', true),
            ('notes', 'text', true),
            ('status', 'ExpensePaymentStatus', true),
            ('recurringExpenseId', 'text', false),
            ('recordedById', 'text', true),
            ('createdAt', 'timestamp', true),
            ('updatedAt', 'timestamp', true)
        ) AS expected(column_name, udt_name, required)
        LEFT JOIN information_schema.columns actual
          ON actual.table_schema = current_schema()
         AND actual.table_name = 'OfficeExpense'
         AND actual.column_name = expected.column_name
        WHERE (expected.required AND actual.column_name IS NULL)
           OR (actual.column_name IS NOT NULL AND actual.udt_name <> expected.udt_name);

        IF incompatible_columns IS NOT NULL THEN
            RAISE EXCEPTION 'Unsupported OfficeExpense schema variant; missing or incompatible columns: %', incompatible_columns
                USING ERRCODE = '55000';
        END IF;
    END IF;
END $$;

DO $$
DECLARE
    missing_labels TEXT;
BEGIN
    SELECT string_agg(expected.enum_name || '.' || expected.enum_label, ', ' ORDER BY expected.enum_name, expected.enum_label)
    INTO missing_labels
    FROM (VALUES
        ('OfficeExpenseCategory', 'RENT'), ('OfficeExpenseCategory', 'UTILITIES'),
        ('OfficeExpenseCategory', 'SALARIES_PAYROLL'), ('OfficeExpenseCategory', 'OFFICE_SUPPLIES'),
        ('OfficeExpenseCategory', 'EQUIPMENT_HARDWARE'), ('OfficeExpenseCategory', 'SOFTWARE_SUBSCRIPTIONS'),
        ('OfficeExpenseCategory', 'MAINTENANCE_REPAIRS'), ('OfficeExpenseCategory', 'TRAVEL_TRANSPORT'),
        ('OfficeExpenseCategory', 'MARKETING_ADVERTISING'), ('OfficeExpenseCategory', 'LEGAL_PROFESSIONAL'),
        ('OfficeExpenseCategory', 'COMMUNICATION_INTERNET'), ('OfficeExpenseCategory', 'TAXES_GOVERNMENT_FEES'),
        ('OfficeExpenseCategory', 'BANK_FEES'), ('OfficeExpenseCategory', 'MEALS_ENTERTAINMENT'),
        ('OfficeExpenseCategory', 'OTHER'),
        ('ExpensePaymentStatus', 'PAID'), ('ExpensePaymentStatus', 'PENDING'), ('ExpensePaymentStatus', 'CANCELLED'),
        ('RecurringFrequency', 'MONTHLY'), ('RecurringFrequency', 'QUARTERLY'), ('RecurringFrequency', 'YEARLY'),
        ('RecurringFrequency', 'WEEKLY'), ('RecurringFrequency', 'BIWEEKLY'),
        ('LedgerTransferType', 'USER_TO_USER'), ('LedgerTransferType', 'USER_TO_COMPANY'),
        ('LedgerTransferType', 'COMPANY_TO_USER'), ('LedgerTransferType', 'COMPANY_TO_COMPANY'),
        ('LedgerPartyType', 'USER'), ('LedgerPartyType', 'COMPANY'),
        ('LedgerTransferStatus', 'COMPLETED'), ('LedgerTransferStatus', 'CANCELLED')
    ) AS expected(enum_name, enum_label)
    LEFT JOIN pg_type t ON t.typname = expected.enum_name
        AND t.typnamespace = (SELECT oid FROM pg_namespace WHERE nspname = current_schema())
    LEFT JOIN pg_namespace n ON n.oid = t.typnamespace
    LEFT JOIN pg_enum e ON e.enumtypid = t.oid AND e.enumlabel = expected.enum_label
    WHERE n.oid IS NULL OR e.oid IS NULL;

    IF missing_labels IS NOT NULL THEN
        RAISE EXCEPTION 'Unsupported existing finance enum values; missing labels: %', missing_labels
            USING ERRCODE = '55000';
    END IF;
END $$;

DO $$
DECLARE
    incompatible_columns TEXT;
BEGIN
    SELECT string_agg(expected.table_name || '.' || expected.column_name, ', ' ORDER BY expected.table_name, expected.column_name)
    INTO incompatible_columns
    FROM (VALUES
        ('RecurringExpense', 'id', 'text', true),
        ('RecurringExpense', 'title', 'text', true),
        ('RecurringExpense', 'category', 'OfficeExpenseCategory', true),
        ('RecurringExpense', 'amount', 'float8', true),
        ('RecurringExpense', 'currency', 'text', true),
        ('RecurringExpense', 'frequency', 'RecurringFrequency', true),
        ('RecurringExpense', 'dayOfMonth', 'int4', true),
        ('RecurringExpense', 'startDate', 'timestamp', true),
        ('RecurringExpense', 'endDate', 'timestamp', false),
        ('RecurringExpense', 'paymentMethod', 'text', true),
        ('RecurringExpense', 'vendor', 'text', false),
        ('RecurringExpense', 'referencePrefix', 'text', false),
        ('RecurringExpense', 'notes', 'text', false),
        ('RecurringExpense', 'isActive', 'bool', true),
        ('RecurringExpense', 'autoCreatePaid', 'bool', true),
        ('RecurringExpense', 'lastGeneratedDate', 'timestamp', false),
        ('RecurringExpense', 'nextDueDate', 'timestamp', true),
        ('RecurringExpense', 'createdById', 'text', false),
        ('RecurringExpense', 'createdAt', 'timestamp', true),
        ('RecurringExpense', 'updatedAt', 'timestamp', true),
        ('ExpenseBudget', 'id', 'text', true),
        ('ExpenseBudget', 'name', 'text', true),
        ('ExpenseBudget', 'category', 'OfficeExpenseCategory', false),
        ('ExpenseBudget', 'amount', 'float8', true),
        ('ExpenseBudget', 'currency', 'text', true),
        ('ExpenseBudget', 'month', 'int4', false),
        ('ExpenseBudget', 'year', 'int4', false),
        ('ExpenseBudget', 'warningThreshold', 'float8', true),
        ('ExpenseBudget', 'notifyOnWarning', 'bool', true),
        ('ExpenseBudget', 'notifyOnExceeded', 'bool', true),
        ('ExpenseBudget', 'notes', 'text', false),
        ('ExpenseBudget', 'createdById', 'text', false),
        ('ExpenseBudget', 'createdAt', 'timestamp', true),
        ('ExpenseBudget', 'updatedAt', 'timestamp', true),
        ('LedgerTransfer', 'id', 'text', true),
        ('LedgerTransfer', 'transferNumber', 'text', true),
        ('LedgerTransfer', 'transferType', 'LedgerTransferType', true),
        ('LedgerTransfer', 'amount', 'float8', true),
        ('LedgerTransfer', 'currency', 'text', true),
        ('LedgerTransfer', 'transferDate', 'timestamp', true),
        ('LedgerTransfer', 'sourceType', 'LedgerPartyType', true),
        ('LedgerTransfer', 'sourceUserId', 'text', false),
        ('LedgerTransfer', 'sourceCompanyId', 'text', false),
        ('LedgerTransfer', 'sourceLedgerEntryId', 'text', false),
        ('LedgerTransfer', 'sourceCompanyLedgerEntryId', 'text', false),
        ('LedgerTransfer', 'destType', 'LedgerPartyType', true),
        ('LedgerTransfer', 'destUserId', 'text', false),
        ('LedgerTransfer', 'destCompanyId', 'text', false),
        ('LedgerTransfer', 'destLedgerEntryId', 'text', false),
        ('LedgerTransfer', 'destCompanyLedgerEntryId', 'text', false),
        ('LedgerTransfer', 'reference', 'text', false),
        ('LedgerTransfer', 'notes', 'text', false),
        ('LedgerTransfer', 'status', 'LedgerTransferStatus', true),
        ('LedgerTransfer', 'createdById', 'text', false),
        ('LedgerTransfer', 'createdAt', 'timestamp', true),
        ('LedgerTransfer', 'updatedAt', 'timestamp', true)
    ) AS expected(table_name, column_name, udt_name, required)
    LEFT JOIN information_schema.tables tab
      ON tab.table_schema = current_schema() AND tab.table_name = expected.table_name
    LEFT JOIN information_schema.columns actual
      ON actual.table_schema = current_schema()
     AND actual.table_name = expected.table_name
     AND actual.column_name = expected.column_name
    WHERE tab.table_name IS NOT NULL
      AND ((expected.required AND actual.column_name IS NULL)
        OR (actual.column_name IS NOT NULL AND actual.udt_name <> expected.udt_name));

    IF incompatible_columns IS NOT NULL THEN
        RAISE EXCEPTION 'Unsupported existing finance table variants; missing or incompatible columns: %', incompatible_columns
            USING ERRCODE = '55000';
    END IF;
END $$;

CREATE TABLE IF NOT EXISTS "RecurringExpense" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "category" "OfficeExpenseCategory" NOT NULL DEFAULT 'OTHER',
    "amount" DOUBLE PRECISION NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'USD',
    "frequency" "RecurringFrequency" NOT NULL DEFAULT 'MONTHLY',
    "dayOfMonth" INTEGER NOT NULL DEFAULT 1,
    "startDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "endDate" TIMESTAMP(3),
    "paymentMethod" TEXT NOT NULL DEFAULT 'BANK_TRANSFER',
    "vendor" TEXT,
    "referencePrefix" TEXT,
    "notes" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "autoCreatePaid" BOOLEAN NOT NULL DEFAULT true,
    "lastGeneratedDate" TIMESTAMP(3),
    "nextDueDate" TIMESTAMP(3) NOT NULL,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "RecurringExpense_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "ExpenseBudget" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "category" "OfficeExpenseCategory",
    "amount" DOUBLE PRECISION NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'USD',
    "month" INTEGER,
    "year" INTEGER,
    "warningThreshold" DOUBLE PRECISION NOT NULL DEFAULT 80.0,
    "notifyOnWarning" BOOLEAN NOT NULL DEFAULT true,
    "notifyOnExceeded" BOOLEAN NOT NULL DEFAULT true,
    "notes" TEXT,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "ExpenseBudget_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "LedgerTransfer" (
    "id" TEXT NOT NULL,
    "transferNumber" TEXT NOT NULL,
    "transferType" "LedgerTransferType" NOT NULL,
    "amount" DOUBLE PRECISION NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'USD',
    "transferDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "sourceType" "LedgerPartyType" NOT NULL,
    "sourceUserId" TEXT,
    "sourceCompanyId" TEXT,
    "sourceLedgerEntryId" TEXT,
    "sourceCompanyLedgerEntryId" TEXT,
    "destType" "LedgerPartyType" NOT NULL,
    "destUserId" TEXT,
    "destCompanyId" TEXT,
    "destLedgerEntryId" TEXT,
    "destCompanyLedgerEntryId" TEXT,
    "reference" TEXT,
    "notes" TEXT,
    "status" "LedgerTransferStatus" NOT NULL DEFAULT 'COMPLETED',
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "LedgerTransfer_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "OfficeExpense" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "category" "OfficeExpenseCategory" NOT NULL DEFAULT 'OTHER',
    "amount" DOUBLE PRECISION NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'USD',
    "expenseDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "paymentMethod" TEXT NOT NULL DEFAULT 'CASH',
    "vendor" TEXT,
    "referenceNumber" TEXT,
    "receiptUrl" TEXT,
    "receiptName" TEXT,
    "notes" TEXT,
    "status" "ExpensePaymentStatus" NOT NULL DEFAULT 'PAID',
    "recurringExpenseId" TEXT,
    "recordedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "OfficeExpense_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "OfficeExpense" ADD COLUMN IF NOT EXISTS "recurringExpenseId" TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS "LedgerTransfer_transferNumber_key" ON "LedgerTransfer"("transferNumber");

CREATE INDEX IF NOT EXISTS "OfficeExpense_category_idx" ON "OfficeExpense"("category");
CREATE INDEX IF NOT EXISTS "OfficeExpense_expenseDate_idx" ON "OfficeExpense"("expenseDate");
CREATE INDEX IF NOT EXISTS "OfficeExpense_status_idx" ON "OfficeExpense"("status");
CREATE INDEX IF NOT EXISTS "OfficeExpense_recurringExpenseId_idx" ON "OfficeExpense"("recurringExpenseId");
CREATE INDEX IF NOT EXISTS "OfficeExpense_recordedById_idx" ON "OfficeExpense"("recordedById");
CREATE INDEX IF NOT EXISTS "OfficeExpense_createdAt_idx" ON "OfficeExpense"("createdAt");

CREATE INDEX IF NOT EXISTS "RecurringExpense_isActive_idx" ON "RecurringExpense"("isActive");
CREATE INDEX IF NOT EXISTS "RecurringExpense_nextDueDate_idx" ON "RecurringExpense"("nextDueDate");
CREATE INDEX IF NOT EXISTS "RecurringExpense_category_idx" ON "RecurringExpense"("category");
CREATE INDEX IF NOT EXISTS "RecurringExpense_frequency_idx" ON "RecurringExpense"("frequency");
CREATE INDEX IF NOT EXISTS "RecurringExpense_createdById_idx" ON "RecurringExpense"("createdById");

CREATE INDEX IF NOT EXISTS "ExpenseBudget_category_idx" ON "ExpenseBudget"("category");
CREATE INDEX IF NOT EXISTS "ExpenseBudget_year_month_idx" ON "ExpenseBudget"("year", "month");
CREATE INDEX IF NOT EXISTS "ExpenseBudget_createdById_idx" ON "ExpenseBudget"("createdById");

CREATE INDEX IF NOT EXISTS "LedgerTransfer_transferType_idx" ON "LedgerTransfer"("transferType");
CREATE INDEX IF NOT EXISTS "LedgerTransfer_transferDate_idx" ON "LedgerTransfer"("transferDate");
CREATE INDEX IF NOT EXISTS "LedgerTransfer_sourceUserId_idx" ON "LedgerTransfer"("sourceUserId");
CREATE INDEX IF NOT EXISTS "LedgerTransfer_sourceCompanyId_idx" ON "LedgerTransfer"("sourceCompanyId");
CREATE INDEX IF NOT EXISTS "LedgerTransfer_destUserId_idx" ON "LedgerTransfer"("destUserId");
CREATE INDEX IF NOT EXISTS "LedgerTransfer_destCompanyId_idx" ON "LedgerTransfer"("destCompanyId");
CREATE INDEX IF NOT EXISTS "LedgerTransfer_createdById_idx" ON "LedgerTransfer"("createdById");
CREATE INDEX IF NOT EXISTS "LedgerTransfer_status_idx" ON "LedgerTransfer"("status");

DO $$
DECLARE
    orphan_count BIGINT;
BEGIN
    SELECT COUNT(*) INTO orphan_count
    FROM "OfficeExpense" e
    LEFT JOIN "User" u ON u."id" = e."recordedById"
    WHERE e."recordedById" IS NOT NULL AND u."id" IS NULL;
    IF orphan_count > 0 THEN
        RAISE EXCEPTION 'OfficeExpense has % orphaned recordedById values; repair requires reviewed historical data', orphan_count
            USING ERRCODE = '23503';
    END IF;

    SELECT COUNT(*) INTO orphan_count
    FROM "OfficeExpense" e
    LEFT JOIN "RecurringExpense" r ON r."id" = e."recurringExpenseId"
    WHERE e."recurringExpenseId" IS NOT NULL AND r."id" IS NULL;
    IF orphan_count > 0 THEN
        RAISE EXCEPTION 'OfficeExpense has % orphaned recurringExpenseId values; repair requires reviewed historical data', orphan_count
            USING ERRCODE = '23503';
    END IF;

    SELECT COUNT(*) INTO orphan_count
    FROM "RecurringExpense" r
    LEFT JOIN "User" u ON u."id" = r."createdById"
    WHERE r."createdById" IS NOT NULL AND u."id" IS NULL;
    IF orphan_count > 0 THEN
        RAISE EXCEPTION 'RecurringExpense has % orphaned createdById values; repair requires reviewed historical data', orphan_count
            USING ERRCODE = '23503';
    END IF;

    SELECT COUNT(*) INTO orphan_count
    FROM "ExpenseBudget" b
    LEFT JOIN "User" u ON u."id" = b."createdById"
    WHERE b."createdById" IS NOT NULL AND u."id" IS NULL;
    IF orphan_count > 0 THEN
        RAISE EXCEPTION 'ExpenseBudget has % orphaned createdById values; repair requires reviewed historical data', orphan_count
            USING ERRCODE = '23503';
    END IF;

    SELECT COUNT(*) INTO orphan_count
    FROM "LedgerTransfer" t
    LEFT JOIN "User" su ON su."id" = t."sourceUserId"
    LEFT JOIN "Company" sc ON sc."id" = t."sourceCompanyId"
    LEFT JOIN "User" du ON du."id" = t."destUserId"
    LEFT JOIN "Company" dc ON dc."id" = t."destCompanyId"
    LEFT JOIN "User" creator ON creator."id" = t."createdById"
    WHERE (t."sourceUserId" IS NOT NULL AND su."id" IS NULL)
       OR (t."sourceCompanyId" IS NOT NULL AND sc."id" IS NULL)
       OR (t."destUserId" IS NOT NULL AND du."id" IS NULL)
       OR (t."destCompanyId" IS NOT NULL AND dc."id" IS NULL)
       OR (t."createdById" IS NOT NULL AND creator."id" IS NULL);
    IF orphan_count > 0 THEN
        RAISE EXCEPTION 'LedgerTransfer has % orphaned party/creator references; repair requires reviewed historical data', orphan_count
            USING ERRCODE = '23503';
    END IF;
END $$;

DO $$
DECLARE
    expected RECORD;
BEGIN
    FOR expected IN
        SELECT * FROM (VALUES
            ('OfficeExpense_recordedById_fkey', 'OfficeExpense', 'recordedById', 'User', 'id'),
            ('OfficeExpense_recurringExpenseId_fkey', 'OfficeExpense', 'recurringExpenseId', 'RecurringExpense', 'id'),
            ('RecurringExpense_createdById_fkey', 'RecurringExpense', 'createdById', 'User', 'id'),
            ('ExpenseBudget_createdById_fkey', 'ExpenseBudget', 'createdById', 'User', 'id'),
            ('LedgerTransfer_sourceUserId_fkey', 'LedgerTransfer', 'sourceUserId', 'User', 'id'),
            ('LedgerTransfer_sourceCompanyId_fkey', 'LedgerTransfer', 'sourceCompanyId', 'Company', 'id'),
            ('LedgerTransfer_destUserId_fkey', 'LedgerTransfer', 'destUserId', 'User', 'id'),
            ('LedgerTransfer_destCompanyId_fkey', 'LedgerTransfer', 'destCompanyId', 'Company', 'id'),
            ('LedgerTransfer_createdById_fkey', 'LedgerTransfer', 'createdById', 'User', 'id')
        ) AS relations(constraint_name, table_name, column_name, referenced_table, referenced_column)
    LOOP
        IF EXISTS (
            SELECT 1 FROM pg_constraint c
            WHERE c.conname = expected.constraint_name
              AND c.conrelid = format('%I.%I', current_schema(), expected.table_name)::regclass
        ) AND NOT EXISTS (
            SELECT 1 FROM pg_constraint c
            WHERE c.conname = expected.constraint_name
              AND c.conrelid = format('%I.%I', current_schema(), expected.table_name)::regclass
              AND c.confrelid = format('%I.%I', current_schema(), expected.referenced_table)::regclass
              AND c.contype = 'f'
              AND c.confdeltype = 'n'
              AND c.confupdtype = 'c'
              AND c.conkey = ARRAY[(SELECT a.attnum FROM pg_attribute a WHERE a.attrelid = c.conrelid AND a.attname = expected.column_name AND NOT a.attisdropped)]::smallint[]
              AND c.confkey = ARRAY[(SELECT a.attnum FROM pg_attribute a WHERE a.attrelid = c.confrelid AND a.attname = expected.referenced_column AND NOT a.attisdropped)]::smallint[]
        ) THEN
            RAISE EXCEPTION 'Existing constraint % has incompatible definition', expected.constraint_name
                USING ERRCODE = '55000';
        END IF;
    END LOOP;
END $$;

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'OfficeExpense_recordedById_fkey' AND conrelid = '"OfficeExpense"'::regclass) THEN
        ALTER TABLE "OfficeExpense" ADD CONSTRAINT "OfficeExpense_recordedById_fkey"
            FOREIGN KEY ("recordedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'OfficeExpense_recurringExpenseId_fkey' AND conrelid = '"OfficeExpense"'::regclass) THEN
        ALTER TABLE "OfficeExpense" ADD CONSTRAINT "OfficeExpense_recurringExpenseId_fkey"
            FOREIGN KEY ("recurringExpenseId") REFERENCES "RecurringExpense"("id") ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'RecurringExpense_createdById_fkey' AND conrelid = '"RecurringExpense"'::regclass) THEN
        ALTER TABLE "RecurringExpense" ADD CONSTRAINT "RecurringExpense_createdById_fkey"
            FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ExpenseBudget_createdById_fkey' AND conrelid = '"ExpenseBudget"'::regclass) THEN
        ALTER TABLE "ExpenseBudget" ADD CONSTRAINT "ExpenseBudget_createdById_fkey"
            FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'LedgerTransfer_sourceUserId_fkey' AND conrelid = '"LedgerTransfer"'::regclass) THEN
        ALTER TABLE "LedgerTransfer" ADD CONSTRAINT "LedgerTransfer_sourceUserId_fkey"
            FOREIGN KEY ("sourceUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'LedgerTransfer_sourceCompanyId_fkey' AND conrelid = '"LedgerTransfer"'::regclass) THEN
        ALTER TABLE "LedgerTransfer" ADD CONSTRAINT "LedgerTransfer_sourceCompanyId_fkey"
            FOREIGN KEY ("sourceCompanyId") REFERENCES "Company"("id") ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'LedgerTransfer_destUserId_fkey' AND conrelid = '"LedgerTransfer"'::regclass) THEN
        ALTER TABLE "LedgerTransfer" ADD CONSTRAINT "LedgerTransfer_destUserId_fkey"
            FOREIGN KEY ("destUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'LedgerTransfer_destCompanyId_fkey' AND conrelid = '"LedgerTransfer"'::regclass) THEN
        ALTER TABLE "LedgerTransfer" ADD CONSTRAINT "LedgerTransfer_destCompanyId_fkey"
            FOREIGN KEY ("destCompanyId") REFERENCES "Company"("id") ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'LedgerTransfer_createdById_fkey' AND conrelid = '"LedgerTransfer"'::regclass) THEN
        ALTER TABLE "LedgerTransfer" ADD CONSTRAINT "LedgerTransfer_createdById_fkey"
            FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;
END $$;
