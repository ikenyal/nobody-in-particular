-- セキュリティレビューへの対応（2026-12-14）
-- 1. 担当者を消すと author_id が null になる（on delete set null）が、元の check が「staff なら author_id あり」を
--    求めていたため、担当者の削除そのものが失敗していた。なりすまし防止は列の権限と policy で足りているので、
--    check は「報告者なら author_id は無し」だけにする（消えた担当者の書いたものは、書いた人が null の staff として残る）
alter table public.messages drop constraint messages_check;
alter table public.messages add constraint messages_reporter_no_author check (sender = 'staff' or author_id is null);

-- 2. 暗号文の中の世代（v1.<gen>.…）と gen の列を一致させる（列だけ今の世代で、中身は古い鍵、を止める）
alter table public.messages add constraint messages_gen_matches_ct check (split_part(body_ct, '.', 2)::int = gen);
