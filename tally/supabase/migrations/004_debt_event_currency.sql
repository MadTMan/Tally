alter table debt_events
  add column if not exists currency text not null default 'BDT';
