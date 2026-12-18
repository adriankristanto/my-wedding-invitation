alter table wedding.wishes
  add column revision integer not null default 1 check (revision > 0);
