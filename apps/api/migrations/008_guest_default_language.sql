alter table wedding.guests
  add column default_language text not null default 'en'
  check (default_language in ('en', 'id', 'zh-Hant'));
