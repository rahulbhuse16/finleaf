-- One account currency per owner. The FK also prevents relabelling existing money.
ALTER TABLE tracker.user_profiles ADD UNIQUE (user_id,currency);

CREATE TABLE tracker.financial_accounts (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id uuid NOT NULL,
    currency varchar(3) NOT NULL,
    name varchar(60) NOT NULL CHECK (btrim(name)<>''),
    kind varchar(10) NOT NULL CHECK (kind IN ('BANK','CASH')),
    opening_balance numeric(19,2) NOT NULL CHECK (opening_balance>=0),
    version bigint NOT NULL DEFAULT 0,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (user_id,id),
    FOREIGN KEY (user_id,currency) REFERENCES tracker.user_profiles(user_id,currency)
);
CREATE UNIQUE INDEX account_name ON tracker.financial_accounts(user_id,lower(name));

CREATE TABLE tracker.transaction_categories (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id uuid NOT NULL REFERENCES tracker.users(id),
    name varchar(60) NOT NULL CHECK (btrim(name)<>''),
    kind varchar(10) NOT NULL CHECK (kind IN ('INCOME','EXPENSE')),
    archived boolean NOT NULL DEFAULT false,
    version bigint NOT NULL DEFAULT 0,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (user_id,id,kind)
);
CREATE UNIQUE INDEX category_name ON tracker.transaction_categories(user_id,kind,lower(name)) WHERE NOT archived;

CREATE FUNCTION tracker.seed_categories(owner_id uuid) RETURNS void LANGUAGE sql AS $$
    INSERT INTO tracker.transaction_categories(user_id,kind,name)
    SELECT owner_id,kind,name FROM (VALUES
        ('INCOME','Salary'),('INCOME','Freelancing'),('INCOME','Business'),
        ('INCOME','Interest'),('INCOME','Other Income'),
        ('EXPENSE','Food and Dining'),('EXPENSE','Transportation'),('EXPENSE','Rent'),
        ('EXPENSE','Shopping'),('EXPENSE','Healthcare'),('EXPENSE','Education'),
        ('EXPENSE','Entertainment'),('EXPENSE','Utilities'),('EXPENSE','Subscriptions'),
        ('EXPENSE','Other Expenses')
    ) AS defaults(kind,name);
$$;
SELECT tracker.seed_categories(id) FROM tracker.users;
CREATE FUNCTION tracker.on_signup_categories() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    PERFORM tracker.seed_categories(NEW.id);
    RETURN NEW;
END
$$;
CREATE TRIGGER default_categories AFTER INSERT ON tracker.users
FOR EACH ROW EXECUTE FUNCTION tracker.on_signup_categories();

CREATE TABLE tracker.transactions (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id uuid NOT NULL REFERENCES tracker.users(id),
    request_id uuid NOT NULL,
    kind varchar(10) NOT NULL CHECK (kind IN ('INCOME','EXPENSE','TRANSFER')),
    account_id uuid NOT NULL,
    destination_id uuid,
    category_id uuid,
    amount numeric(19,2) NOT NULL CHECK (amount>0),
    posted_on date NOT NULL,
    note varchar(240) NOT NULL DEFAULT '',
    version bigint NOT NULL DEFAULT 0,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    deleted_at timestamptz,
    UNIQUE(user_id,request_id),
    FOREIGN KEY(user_id,account_id) REFERENCES tracker.financial_accounts(user_id,id),
    FOREIGN KEY(user_id,destination_id) REFERENCES tracker.financial_accounts(user_id,id),
    FOREIGN KEY(user_id,category_id,kind) REFERENCES tracker.transaction_categories(user_id,id,kind),
    CHECK ((kind='TRANSFER' AND destination_id IS NOT NULL AND account_id<>destination_id AND category_id IS NULL)
        OR (kind<>'TRANSFER' AND destination_id IS NULL AND category_id IS NOT NULL))
);
CREATE INDEX ledger_dates ON tracker.transactions(user_id,posted_on DESC,created_at DESC) WHERE deleted_at IS NULL;
CREATE INDEX ledger_source ON tracker.transactions(user_id,account_id,posted_on) WHERE deleted_at IS NULL;
CREATE INDEX ledger_destination ON tracker.transactions(user_id,destination_id,posted_on) WHERE deleted_at IS NULL AND destination_id IS NOT NULL;
CREATE INDEX ledger_category ON tracker.transactions(user_id,category_id,posted_on) WHERE deleted_at IS NULL;

CREATE VIEW tracker.postings AS
    SELECT user_id,account_id,posted_on,CASE WHEN kind='INCOME' THEN amount ELSE -amount END AS delta
    FROM tracker.transactions WHERE deleted_at IS NULL
    UNION ALL
    SELECT user_id,destination_id,posted_on,amount FROM tracker.transactions
    WHERE destination_id IS NOT NULL AND deleted_at IS NULL;

CREATE VIEW tracker.ledger AS
    SELECT t.*,a.name AS account_name,d.name AS destination_name,c.name AS category_name,a.currency
    FROM tracker.transactions t
    JOIN tracker.financial_accounts a ON a.id=t.account_id
    LEFT JOIN tracker.financial_accounts d ON d.id=t.destination_id
    LEFT JOIN tracker.transaction_categories c ON c.id=t.category_id
    WHERE t.deleted_at IS NULL;
