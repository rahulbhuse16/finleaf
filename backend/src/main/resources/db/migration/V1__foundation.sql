-- Keep application objects separate from public and Flyway's history table.
CREATE SCHEMA tracker;
REVOKE ALL ON SCHEMA tracker FROM PUBLIC;
COMMENT ON SCHEMA tracker IS 'Financial Habit Builder and Wealth Growth Tracker';
