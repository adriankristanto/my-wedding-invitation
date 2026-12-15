drop index if exists wedding.idx_wishes_created_at;
create index idx_wishes_updated_at_id on wedding.wishes (updated_at desc, id desc);
