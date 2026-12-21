CREATE TABLE tracker.habits (
    id uuid PRIMARY KEY,
    user_id uuid NOT NULL REFERENCES tracker.users(id),
    name varchar(100) NOT NULL CHECK (btrim(name)<>''),
    frequency varchar(12) NOT NULL CHECK (frequency IN ('DAILY','WEEKLY','MONTHLY')),
    status varchar(12) NOT NULL CHECK (status IN ('ACTIVE','PAUSED','ARCHIVED')),
    started_on date NOT NULL,
    archived_on date,
    rule varchar(16) NOT NULL CHECK (rule IN ('MANUAL','EXPENSE','INCOME','TRANSFER')),
    destination_id uuid,
    minimum numeric(19,2),
    version bigint NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    FOREIGN KEY (user_id,destination_id) REFERENCES tracker.financial_accounts(user_id,id),
    CHECK ((rule='TRANSFER' AND destination_id IS NOT NULL AND minimum IS NOT NULL AND minimum>0)
        OR (rule<>'TRANSFER' AND destination_id IS NULL AND minimum IS NULL)),
    CHECK ((status='ARCHIVED')=(archived_on IS NOT NULL))
);
CREATE INDEX habits_by_owner ON tracker.habits(user_id,status,started_on);
CREATE UNIQUE INDEX habit_name ON tracker.habits(user_id,lower(name)) WHERE status<>'ARCHIVED';

CREATE TABLE tracker.habit_pauses (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    habit_id uuid NOT NULL REFERENCES tracker.habits(id),
    paused_on date NOT NULL,
    paused_at timestamptz NOT NULL DEFAULT clock_timestamp(),
    resumed_on date CHECK (resumed_on>=paused_on)
);
CREATE UNIQUE INDEX one_open_pause ON tracker.habit_pauses(habit_id) WHERE resumed_on IS NULL;
CREATE INDEX pause_history ON tracker.habit_pauses(habit_id,paused_on);

CREATE TABLE tracker.habit_completions (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    habit_id uuid NOT NULL REFERENCES tracker.habits(id),
    period_start date NOT NULL,
    completed_on date NOT NULL CHECK (completed_on>=period_start),
    created_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE(habit_id,period_start)
);
CREATE TABLE tracker.habit_reminders (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    habit_id uuid NOT NULL UNIQUE REFERENCES tracker.habits(id),
    remind_at time NOT NULL,
    due_period date
);
CREATE TABLE tracker.financial_challenges (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    habit_id uuid NOT NULL UNIQUE REFERENCES tracker.habits(id),
    target_periods integer NOT NULL CHECK (target_periods BETWEEN 2 AND 365),
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE FUNCTION tracker.period_start(freq varchar, day_value date) RETURNS date
LANGUAGE sql IMMUTABLE STRICT AS $$
    SELECT CASE freq WHEN 'WEEKLY' THEN date_trunc('week',day_value::timestamp)::date
        WHEN 'MONTHLY' THEN date_trunc('month',day_value::timestamp)::date ELSE day_value END
$$;

-- A manual row wins over any number of qualifying live ledger entries.
CREATE VIEW tracker.habit_events AS
    SELECT DISTINCT ON (user_id,habit_id,period_start)
        user_id,habit_id,period_start,completed_on,id,source
    FROM (
        SELECT h.user_id,h.id habit_id,c.period_start,c.completed_on,c.id,'MANUAL'::text AS source
        FROM tracker.habit_completions c JOIN tracker.habits h ON h.id=c.habit_id
        UNION ALL
        SELECT h.user_id,h.id,tracker.period_start(h.frequency,t.posted_on),t.posted_on,t.id,'TRANSACTION'
        FROM tracker.habits h JOIN tracker.transactions t
          ON t.user_id=h.user_id AND t.kind=h.rule AND t.deleted_at IS NULL
          AND t.posted_on>=h.started_on AND t.posted_on<=coalesce(h.archived_on,'infinity'::date)
          AND t.created_at>=h.created_at
          AND (h.archived_on IS NULL OR t.created_at<=h.updated_at)
          AND (h.rule<>'TRANSFER' OR (t.destination_id=h.destination_id AND t.amount>=h.minimum))
        WHERE h.rule<>'MANUAL' AND NOT EXISTS (
          SELECT 1 FROM tracker.habit_pauses p WHERE p.habit_id=h.id AND (t.posted_on>p.paused_on OR (t.posted_on=p.paused_on AND t.created_at>=p.paused_at))
            AND (p.resumed_on IS NULL OR t.posted_on<p.resumed_on))
    ) events
    ORDER BY user_id,habit_id,period_start,source,completed_on,id;
CREATE INDEX transactions_habit_lookup ON tracker.transactions(user_id,kind,posted_on) WHERE deleted_at IS NULL;

