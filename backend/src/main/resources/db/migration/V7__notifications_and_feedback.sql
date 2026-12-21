ALTER TABLE tracker.user_profiles ADD spending_limit numeric(19,2) NOT NULL DEFAULT 0 CHECK(spending_limit>=0);

CREATE TABLE tracker.notifications (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id uuid NOT NULL REFERENCES tracker.users(id),
    event_key text NOT NULL,
    kind text NOT NULL CHECK(kind IN ('HABIT','MILESTONE','GOAL_COMPLETE','DEADLINE','MONTHLY','CHALLENGE','SPENDING','ACCOUNT')),
    title text NOT NULL,
    message text NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    read_at timestamptz,
    UNIQUE(user_id,event_key)
);
CREATE INDEX notification_history ON tracker.notifications(user_id,created_at DESC,id);
CREATE INDEX notification_unread ON tracker.notifications(user_id) WHERE read_at IS NULL;

CREATE TABLE tracker.user_feedback (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id uuid NOT NULL REFERENCES tracker.users(id),
    request_id uuid NOT NULL,
    kind text NOT NULL CHECK(kind IN ('FEEDBACK','COMPLAINT')),
    subject varchar(120) NOT NULL CHECK(btrim(subject)<>''),
    message varchar(2000) NOT NULL CHECK(btrim(message)<>''),
    status text NOT NULL DEFAULT 'PENDING' CHECK(status IN ('PENDING','IN_PROGRESS','RESOLVED')),
    version bigint NOT NULL DEFAULT 0,
    updated_by uuid REFERENCES tracker.users(id),
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE(user_id,request_id)
);
CREATE INDEX feedback_owner ON tracker.user_feedback(user_id,created_at DESC,id);
CREATE INDEX feedback_queue ON tracker.user_feedback(status,created_at DESC,id);
CREATE INDEX feedback_recent ON tracker.user_feedback(created_at DESC,id);

-- Account events are recorded in the same transaction as the change.
CREATE FUNCTION tracker.account_notice() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    INSERT INTO tracker.notifications(user_id,event_key,kind,title,message)
    SELECT NEW.user_id,'account:'||NEW.id,'ACCOUNT','Account update',
        CASE NEW.event WHEN 'REGISTER' THEN 'Welcome to Finleaf. Review your currency and preferences in Settings.'
            WHEN 'CHANGE_PASSWORD' THEN 'Your password changed. All previous sessions were signed out.'
            WHEN 'STATUS_ACTIVE' THEN 'Your account was activated.'
            ELSE 'Your account was suspended.' END
    FROM tracker.user_profiles WHERE user_id=NEW.user_id AND notifications;
    RETURN NEW;
END $$;
CREATE TRIGGER account_alert AFTER INSERT ON tracker.user_activity_logs
    FOR EACH ROW WHEN (NEW.event IN ('REGISTER','CHANGE_PASSWORD','STATUS_ACTIVE','STATUS_SUSPENDED'))
    EXECUTE FUNCTION tracker.account_notice();

CREATE VIEW tracker.active_habit_periods AS
WITH dates AS (
    SELECT h.user_id,h.id AS habit_id,h.frequency,h.started_on,(now() AT TIME ZONE p.timezone)::date AS today
    FROM tracker.habits h JOIN tracker.user_profiles p ON p.user_id=h.user_id
    WHERE h.status='ACTIVE'
), eligible AS (
    SELECT d.user_id,d.habit_id,tracker.period_start(d.frequency,d.started_on+n) AS period_start,
        bool_or(NOT EXISTS(SELECT FROM tracker.habit_pauses p WHERE p.habit_id=d.habit_id
          AND d.started_on+n>=p.paused_on AND (p.resumed_on IS NULL OR d.started_on+n<p.resumed_on))) AS scheduled,
        d.today
    FROM dates d CROSS JOIN LATERAL generate_series(0,d.today-d.started_on) n
    GROUP BY 1,2,3,d.today
)
SELECT e.user_id,e.habit_id,e.period_start,ev.id IS NOT NULL AS completed
FROM eligible e LEFT JOIN tracker.habit_events ev ON ev.user_id=e.user_id AND ev.habit_id=e.habit_id
    AND ev.period_start=e.period_start AND ev.completed_on<=e.today
WHERE e.scheduled OR ev.id IS NOT NULL;

CREATE VIEW tracker.goal_progress AS
SELECT g.user_id,g.id,g.name,g.target_date,g.target_amount,coalesce(sum(a.allocated),0) AS saved
FROM tracker.savings_goals g LEFT JOIN tracker.goal_allocations a ON g.user_id=a.user_id AND g.id=a.goal_id
WHERE g.archived_at IS NULL GROUP BY g.id;

CREATE VIEW tracker.alert_profiles AS
SELECT p.user_id,p.reminders,p.currency,p.spending_limit,(now() AT TIME ZONE p.timezone)::date AS today,
    date_trunc('month',now() AT TIME ZONE p.timezone)::date AS month_start
FROM tracker.user_profiles p JOIN tracker.users u ON u.id=p.user_id
WHERE u.status='ACTIVE' AND p.notifications;

CREATE VIEW tracker.pending_alerts AS
WITH amounts AS (
    SELECT p.user_id,p.currency,p.month_start,p.spending_limit,
      coalesce(sum(t.amount) FILTER(WHERE t.kind='EXPENSE' AND t.posted_on>=p.month_start),0) AS spent,
      coalesce(sum(t.amount) FILTER(WHERE t.kind='EXPENSE' AND t.posted_on<p.month_start),0) AS prior_spent,
      coalesce(sum(t.amount) FILTER(WHERE t.kind='INCOME' AND t.posted_on<p.month_start),0) AS prior_income
    FROM tracker.alert_profiles p JOIN tracker.transactions t ON t.user_id=p.user_id AND t.deleted_at IS NULL
      AND t.kind IN ('INCOME','EXPENSE') AND t.posted_on BETWEEN p.month_start-interval '1 month' AND p.today
    GROUP BY 1,2,3,4
), runs AS (
    SELECT a.habit_id,a.completed,c.id,c.target_periods,
        count(*) FILTER (WHERE NOT a.completed) OVER(PARTITION BY a.habit_id ORDER BY a.period_start) AS misses
    FROM tracker.active_habit_periods a JOIN tracker.financial_challenges c ON c.habit_id=a.habit_id
    JOIN tracker.alert_profiles p ON p.user_id=a.user_id
), achieved AS (
    SELECT DISTINCT habit_id,id,target_periods FROM runs WHERE completed
    GROUP BY habit_id,id,target_periods,misses HAVING count(*)>=target_periods
)
SELECT p.user_id,'habit:'||h.id||':'||r.due_period AS event_key,'HABIT' AS kind,'Habit reminder' AS title,
    h.name||' is due for this period.' AS message
FROM tracker.alert_profiles p JOIN tracker.habits h ON h.user_id=p.user_id
JOIN tracker.habit_reminders r ON r.habit_id=h.id
WHERE p.reminders AND h.status='ACTIVE' AND r.due_period=tracker.period_start(h.frequency,p.today)
AND NOT EXISTS(SELECT FROM tracker.habit_events e WHERE e.user_id=p.user_id AND e.habit_id=h.id AND e.period_start=r.due_period)
UNION ALL
SELECT h.user_id,'challenge:'||a.id||':'||a.target_periods,'CHALLENGE','Challenge complete',
    h.name||' reached a streak of '||a.target_periods||' periods.'
FROM achieved a JOIN tracker.habits h ON h.id=a.habit_id
UNION ALL
SELECT g.user_id,'goal:'||g.id||':'||n,'MILESTONE','Savings milestone',g.name||' reached '||n||'% of its target.'
FROM tracker.goal_progress g JOIN tracker.alert_profiles p ON p.user_id=g.user_id
CROSS JOIN (VALUES(25),(50),(75)) levels(n)
WHERE g.saved*100>=g.target_amount*n AND g.saved*100<g.target_amount*(n+25)
UNION ALL
SELECT g.user_id,'complete:'||g.id,'GOAL_COMPLETE','Goal reached',g.name||' is fully funded.'
FROM tracker.goal_progress g JOIN tracker.alert_profiles p ON p.user_id=g.user_id WHERE g.saved>=g.target_amount
UNION ALL
SELECT g.user_id,'deadline:'||g.id||':'||g.target_date,'DEADLINE','Upcoming deadline',
    g.name||' is due on '||g.target_date||'.'
FROM tracker.goal_progress g JOIN tracker.alert_profiles p ON p.user_id=g.user_id
WHERE p.reminders AND g.saved<g.target_amount AND g.target_date BETWEEN p.today AND p.today+7
UNION ALL
SELECT user_id,'summary:'||month_start,'MONTHLY','Monthly summary',
    to_char(month_start-1,'FMMonth YYYY')||' · Income '||currency||' '||prior_income||' · Expenses '||currency||' '||prior_spent
FROM amounts WHERE prior_income+prior_spent>0
UNION ALL
SELECT user_id,'spending:'||month_start,'SPENDING','Spending alert',
    CASE WHEN spending_limit>0 THEN 'Expenses exceeded your monthly spending limit.'
    ELSE 'Expenses exceeded 125% of last month’s spending.' END
FROM amounts WHERE (spending_limit>0 AND spent>spending_limit)
    OR (spending_limit=0 AND prior_spent>0 AND spent>prior_spent*1.25);

