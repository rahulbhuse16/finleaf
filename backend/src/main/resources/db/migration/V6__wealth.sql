CREATE TABLE tracker.assets (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id uuid NOT NULL,
    currency varchar(3) NOT NULL,
    name varchar(100) NOT NULL CHECK (btrim(name)<>''),
    category text NOT NULL CHECK (category IN ('FIXED_DEPOSITS','MUTUAL_FUNDS','STOCKS','GOLD','REAL_ESTATE','OTHER_ASSETS')),
    amount numeric(19,2) NOT NULL CHECK (amount>=0),
    archived boolean NOT NULL DEFAULT false,
    version bigint NOT NULL DEFAULT 0,
    UNIQUE(user_id,id),
    FOREIGN KEY(user_id,currency) REFERENCES tracker.user_profiles(user_id,currency)
);
CREATE UNIQUE INDEX assets_name ON tracker.assets(user_id,lower(name)) WHERE NOT archived;
CREATE TABLE tracker.asset_valuations (
    user_id uuid NOT NULL,
    item_id uuid NOT NULL,
    version bigint NOT NULL,
    amount numeric(19,2) NOT NULL CHECK (amount>=0),
    recorded_at timestamptz NOT NULL DEFAULT clock_timestamp(),
    PRIMARY KEY(user_id,item_id,version),
    FOREIGN KEY(user_id,item_id) REFERENCES tracker.assets(user_id,id)
);
CREATE TABLE tracker.liabilities (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id uuid NOT NULL,
    currency varchar(3) NOT NULL,
    name varchar(100) NOT NULL CHECK (btrim(name)<>''),
    category text NOT NULL CHECK (category IN ('PERSONAL_LOAN','EDUCATION_LOAN','CREDIT_CARD_DEBT','HOME_LOAN','OTHER_LIABILITIES')),
    amount numeric(19,2) NOT NULL CHECK (amount>=0),
    archived boolean NOT NULL DEFAULT false,
    version bigint NOT NULL DEFAULT 0,
    UNIQUE(user_id,id),
    FOREIGN KEY(user_id,currency) REFERENCES tracker.user_profiles(user_id,currency)
);
CREATE UNIQUE INDEX liabilities_name ON tracker.liabilities(user_id,lower(name)) WHERE NOT archived;
CREATE TABLE tracker.liability_valuations (
    user_id uuid NOT NULL,
    item_id uuid NOT NULL,
    version bigint NOT NULL,
    amount numeric(19,2) NOT NULL CHECK (amount>=0),
    recorded_at timestamptz NOT NULL DEFAULT clock_timestamp(),
    PRIMARY KEY(user_id,item_id,version),
    FOREIGN KEY(user_id,item_id) REFERENCES tracker.liabilities(user_id,id)
);
CREATE TABLE tracker.wealth_snapshots (
    user_id uuid NOT NULL REFERENCES tracker.users(id),
    day date NOT NULL,
    total_assets numeric NOT NULL,
    total_liabilities numeric NOT NULL,
    net_worth numeric GENERATED ALWAYS AS (total_assets-total_liabilities) STORED,
    PRIMARY KEY(user_id,day)
);

CREATE VIEW tracker.wealth_items AS
    SELECT user_id,id,name,kind::text category,balance amount,'ACCOUNT' source FROM tracker.account_funds
    UNION ALL SELECT user_id,id,name,category,amount,'ASSET' FROM tracker.assets WHERE NOT archived
    UNION ALL SELECT user_id,id,name,category,amount,'LIABILITY' FROM tracker.liabilities WHERE NOT archived;

CREATE VIEW tracker.wealth_totals AS
    SELECT user_id,coalesce(sum(amount) FILTER (WHERE source<>'LIABILITY'),0.00) total_assets,
        coalesce(sum(amount) FILTER (WHERE source='LIABILITY'),0.00) total_liabilities
    FROM tracker.wealth_items GROUP BY user_id;

-- Call under the same user lock as the corresponding write.
CREATE FUNCTION tracker.capture_wealth(owner_id uuid, local_day date) RETURNS void LANGUAGE sql AS $$
    INSERT INTO tracker.wealth_snapshots(user_id,day,total_assets,total_liabilities)
    SELECT owner_id,local_day,coalesce(t.total_assets,0.00),coalesce(t.total_liabilities,0.00)
    FROM (SELECT owner_id AS id) u LEFT JOIN tracker.wealth_totals t ON t.user_id=u.id
    ON CONFLICT(user_id,day) DO UPDATE SET total_assets=excluded.total_assets,
        total_liabilities=excluded.total_liabilities
$$;
