-- Add budget_id to transactions
ALTER TABLE transactions ADD COLUMN IF NOT EXISTS budget_id uuid REFERENCES budgets(id);
ALTER TABLE transactions ADD COLUMN IF NOT EXISTS is_settlement boolean DEFAULT false;

-- Add note to debt_events
ALTER TABLE debt_events ADD COLUMN IF NOT EXISTS note text;

-- Create audit_log table
CREATE TABLE IF NOT EXISTS audit_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id),
  entity text NOT NULL,
  entity_id text NOT NULL,
  action text NOT NULL,
  before_snapshot jsonb,
  after_snapshot jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE audit_log ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own_logs" ON audit_log FOR ALL USING (auth.uid() = user_id);
