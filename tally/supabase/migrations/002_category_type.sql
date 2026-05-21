-- Add type column to categories: 'income' | 'expense'
alter table categories
  add column type text not null default 'expense'
    check (type in ('income', 'expense'));

-- Backfill: the seeded "Income" category maps to income; everything else stays expense
update categories set type = 'income' where name = 'Income';

create index idx_categories_type on categories (user_id, type) where deleted_at is null;
