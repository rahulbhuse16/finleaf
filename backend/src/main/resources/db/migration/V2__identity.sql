CREATE TABLE tracker.users (
    id uuid PRIMARY KEY,
    email varchar(254) NOT NULL UNIQUE CHECK (email = lower(email)),
    password_hash varchar(100) NOT NULL,
    role varchar(16) NOT NULL DEFAULT 'USER' CHECK (role IN ('USER','ADMIN')),
    status varchar(16) NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE','SUSPENDED')),
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX users_registered ON tracker.users(created_at);

CREATE TABLE tracker.user_profiles (
    user_id uuid PRIMARY KEY REFERENCES tracker.users(id),
    display_name varchar(80) NOT NULL CHECK (length(trim(display_name)) > 0),
    currency varchar(3) NOT NULL DEFAULT 'INR',
    timezone varchar(64) NOT NULL DEFAULT 'Asia/Kolkata',
    monthly_target numeric(19,2) NOT NULL DEFAULT 0 CHECK (monthly_target >= 0),
    reminders boolean NOT NULL DEFAULT true,
    notifications boolean NOT NULL DEFAULT true,
    updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE tracker.refresh_tokens (
    id uuid PRIMARY KEY,
    user_id uuid NOT NULL REFERENCES tracker.users(id),
    token_hash varchar(64) UNIQUE NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    expires_at timestamptz NOT NULL,
    rotated_at timestamptz,
    revoked_at timestamptz
);
CREATE INDEX refresh_owner ON tracker.refresh_tokens(user_id) WHERE revoked_at IS NULL;
CREATE INDEX refresh_expiry ON tracker.refresh_tokens(expires_at);

CREATE TABLE tracker.user_activity_logs (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id uuid NOT NULL REFERENCES tracker.users(id),
    event varchar(40) NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX activity_by_user ON tracker.user_activity_logs(user_id,created_at DESC);
CREATE INDEX activity_by_date ON tracker.user_activity_logs(created_at,event);
