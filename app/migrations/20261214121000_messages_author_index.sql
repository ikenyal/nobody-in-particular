-- db lint の unindexed_foreign_keys への対応（担当者を消したときの on delete set null を速くする）
create index messages_author_idx on public.messages (author_id);
