CREATE TABLE tracker.savings_goals (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id uuid NOT NULL,
    currency varchar(3) NOT NULL,
    name varchar(100) NOT NULL CHECK (btrim(name)<>''),
    target_amount numeric(19,2) NOT NULL CHECK (target_amount>0),
    target_date date NOT NULL,
    version bigint NOT NULL DEFAULT 0,
    request_id uuid NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    archived_at timestamptz,
    UNIQUE (user_id,id),
    UNIQUE (user_id,request_id),
    FOREIGN KEY (user_id,currency) REFERENCES tracker.user_profiles(user_id,currency)
);
CREATE UNIQUE INDEX live_goal_name ON tracker.savings_goals(user_id,lower(name)) WHERE archived_at IS NULL;
CREATE INDEX goal_deadlines ON tracker.savings_goals(user_id,target_date) WHERE archived_at IS NULL;

CREATE TABLE tracker.goal_contributions (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id uuid NOT NULL,
    goal_id uuid NOT NULL,
    account_id uuid NOT NULL,
    kind varchar(12) NOT NULL CHECK (kind IN ('CONTRIBUTION','WITHDRAWAL')),
    amount numeric(19,2) NOT NULL CHECK (amount>0),
    request_id uuid NOT NULL,
    posted_on date NOT NULL,
    created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
    UNIQUE (user_id,request_id),
    FOREIGN KEY (user_id,goal_id) REFERENCES tracker.savings_goals(user_id,id),
    FOREIGN KEY (user_id,account_id) REFERENCES tracker.financial_accounts(user_id,id)
);
CREATE INDEX goal_history ON tracker.goal_contributions(user_id,goal_id,created_at DESC,id);
CREATE INDEX goal_backing ON tracker.goal_contributions(user_id,account_id,goal_id);
CREATE INDEX goal_habit_dates ON tracker.goal_contributions(user_id,posted_on) WHERE kind='CONTRIBUTION';

-- Archive releases reservations without changing the record of what was saved.
CREATE VIEW tracker.goal_allocations AS
    SELECT user_id,goal_id,account_id,
        sum(CASE kind WHEN 'CONTRIBUTION' THEN amount ELSE -amount END) AS allocated
    FROM tracker.goal_contributions GROUP BY user_id,goal_id,account_id;

CREATE VIEW tracker.account_funds AS
    SELECT a.*, a.balance-a.reserved AS available
    FROM (
        SELECT f.user_id,f.id,f.name,f.currency,f.kind,f.version,f.opening_balance,
               f.opening_balance+coalesce(p.movement,0) AS balance,coalesce(r.reserved,0) AS reserved
        FROM tracker.financial_accounts f
        LEFT JOIN (SELECT user_id,account_id,sum(delta) movement FROM tracker.postings
                   GROUP BY user_id,account_id) p ON p.user_id=f.user_id AND p.account_id=f.id
        LEFT JOIN (SELECT g.user_id,x.account_id,sum(x.allocated) reserved
                   FROM tracker.savings_goals g JOIN tracker.goal_allocations x
                     ON x.goal_id=g.id AND x.user_id=g.user_id
                   WHERE g.archived_at IS NULL GROUP BY g.user_id,x.account_id) r
          ON r.user_id=f.user_id AND r.account_id=f.id
    ) a;

ALTER TABLE tracker.habits DROP CONSTRAINT habits_rule_check, DROP CONSTRAINT habits_check;
ALTER TABLE tracker.habits ADD CONSTRAINT habits_rule_check
    CHECK (rule IN ('MANUAL','EXPENSE','INCOME','TRANSFER','GOAL')),
    ADD CONSTRAINT habits_link_fields CHECK (
        (rule='TRANSFER' AND destination_id IS NOT NULL AND minimum IS NOT NULL AND minimum>0)
        OR (rule='GOAL' AND destination_id IS NULL AND minimum IS NOT NULL AND minimum>0)
        OR (rule NOT IN ('GOAL','TRANSFER') AND destination_id IS NULL AND minimum IS NULL));

ALTER VIEW tracker.habit_events RENAME TO ledger_habit_events;
CREATE VIEW tracker.habit_events AS
    SELECT DISTINCT ON (user_id,habit_id,period_start)
        user_id,habit_id,period_start,completed_on,id,source
    FROM (
        SELECT * FROM tracker.ledger_habit_events
        UNION ALL
        SELECT h.user_id,h.id,tracker.period_start(h.frequency,c.posted_on),c.posted_on,c.id,'GOAL'
        FROM tracker.habits h JOIN tracker.goal_contributions c
          ON c.user_id=h.user_id AND c.kind='CONTRIBUTION' AND c.amount>=h.minimum
          AND c.created_at>=h.created_at AND c.posted_on>=h.started_on
          AND (h.archived_on IS NULL OR c.created_at<=h.updated_at)
        WHERE h.rule='GOAL' AND NOT EXISTS (
          SELECT 1 FROM tracker.habit_pauses p WHERE p.habit_id=h.id
            AND (c.posted_on>p.paused_on OR (c.posted_on=p.paused_on AND c.created_at>=p.paused_at))
            AND (p.resumed_on IS NULL OR c.posted_on<p.resumed_on))
    ) e ORDER BY user_id,habit_id,period_start,(source='MANUAL') DESC,completed_on,id;
