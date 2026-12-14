-- 期限の時計（deadlines）
--
-- 窓口が守る日本の法律の期限を、案件ごとにサーバーで計算して出す。起点はサーバーの時刻（cases.created_at）か、
-- 担当者が入れた「知った日」だけで、ブラウザの時計は使わない。
--
-- 1. 通報：調査を行う旨の通知（公益通報者保護法 第3条第3号ホ、令和7年法律第62号による改正後の現行の条文を e-Gov の API で確認）
--    「書面により第一号に定める公益通報をした日から二十日を経過しても、…調査を行う旨の通知がない場合」は、外部への通報が保護される。
--    受け付けた日は数えない（民法140条の初日不算入）ので、期限は「受け付けた日（日本時間）＋20日」の終わり。
--    この画面の送信を「書面」と同じに扱う（安全側）。
-- 2. 個人情報の漏えい等（個人情報保護委員会 ガイドライン（通則編）3-5-3-3・3-5-3-4、令和8年6月一部改正版で確認）
--    速報：「知った時点から概ね3～5日以内」。数え方の定めは無いので、知った日を1日目として3日目に注意、5日目を期限とする（安全側）。
--    確報：「当該事態を知った日から30日以内」（不正の目的のおそれがある事態は60日以内）。「その時点を1日目とする」「土日・祝日も含める」
--          「30日目又は60日目が土日、祝日又は年末年始閉庁日（12月29日～1月3日）の場合は、その翌日を報告期限とする」。
--    「知った」時点は、会社のいずれかの部署が知った時点。受付より前に知っていれば、担当者が日付を入れる（既定は受け付けた日）。
--
-- 漏えいの時計は、担当者が「個人情報の漏えいのおそれあり」と印を付けた案件だけで動く。
-- 期限を済ませた印（通知した・速報した・確報した）は、足すだけで消せない。印を付けた・日付を変えたことは閲覧の記録に残す。

-- ---------- 祝日（内閣府「国民の祝日」の一覧 syukujitsu.csv から 2026〜2027年。毎年足す） ----------
create table private.jp_holidays (
  day  date primary key,
  name text not null
);
revoke all on private.jp_holidays from public, anon, authenticated;
insert into private.jp_holidays (day, name) values
  ('2026-01-01', '元日'),
  ('2026-01-12', '成人の日'),
  ('2026-02-11', '建国記念の日'),
  ('2026-02-23', '天皇誕生日'),
  ('2026-03-20', '春分の日'),
  ('2026-04-29', '昭和の日'),
  ('2026-05-03', '憲法記念日'),
  ('2026-05-04', 'みどりの日'),
  ('2026-05-05', 'こどもの日'),
  ('2026-05-06', '休日'),
  ('2026-07-20', '海の日'),
  ('2026-08-11', '山の日'),
  ('2026-09-21', '敬老の日'),
  ('2026-09-22', '休日'),
  ('2026-09-23', '秋分の日'),
  ('2026-10-12', 'スポーツの日'),
  ('2026-11-03', '文化の日'),
  ('2026-11-23', '勤労感謝の日'),
  ('2027-01-01', '元日'),
  ('2027-01-11', '成人の日'),
  ('2027-02-11', '建国記念の日'),
  ('2027-02-23', '天皇誕生日'),
  ('2027-03-21', '春分の日'),
  ('2027-03-22', '休日'),
  ('2027-04-29', '昭和の日'),
  ('2027-05-03', '憲法記念日'),
  ('2027-05-04', 'みどりの日'),
  ('2027-05-05', 'こどもの日'),
  ('2027-07-19', '海の日'),
  ('2027-08-11', '山の日'),
  ('2027-09-20', '敬老の日'),
  ('2027-09-23', '秋分の日'),
  ('2027-10-11', 'スポーツの日'),
  ('2027-11-03', '文化の日'),
  ('2027-11-23', '勤労感謝の日');

-- 土日・祝日・年末年始（12/29〜1/3）なら翌日へ送る
create function private.jp_next_open(d date) returns date
  language plpgsql stable set search_path = ''
  as $$
begin
  while extract(isodow from d) in (6, 7)
        or exists (select 1 from private.jp_holidays h where h.day = d)
        or (extract(month from d) = 12 and extract(day from d) >= 29)
        or (extract(month from d) = 1 and extract(day from d) <= 3) loop
    d := d + 1;
  end loop;
  return d;
end
$$;
revoke execute on function private.jp_next_open(date) from public;

-- ---------- 案件ごとの印 ----------
create table private.case_pi_leak (
  case_id   uuid primary key references public.cases (id) on delete cascade,
  malicious boolean not null default false,
  aware_on  date not null,
  set_at    timestamptz not null default now()
);
create table private.case_milestones (
  case_id   uuid not null references public.cases (id) on delete cascade,
  milestone text not null check (milestone in ('notice', 'pi_prelim', 'pi_final')),
  done_at   timestamptz not null default now(),
  done_by   text not null,
  primary key (case_id, milestone)
);
alter table private.case_pi_leak enable row level security;
alter table private.case_milestones enable row level security;
revoke all on private.case_pi_leak, private.case_milestones from public, anon, authenticated;

alter table private.access_log drop constraint access_log_action_check;
alter table private.access_log add constraint access_log_action_check
  check (action in ('open', 'messages', 'member_add', 'member_remove', 'deadline'));

-- ---------- 期限の計算（案件1件） ----------
create function private.case_deadlines_of(p_case_id uuid)
  returns table (milestone text, due_on date, warn_on date, done_at timestamptz)
  language sql stable set search_path = ''
  as $$
    with c as (
      select c.id, (c.created_at at time zone 'Asia/Tokyo')::date as received_on
      from public.cases c where c.id = p_case_id
    ), pi as (
      select p.aware_on, p.malicious from private.case_pi_leak p where p.case_id = p_case_id
    )
    select 'notice', c.received_on + 20, c.received_on + 15,
           (select m.done_at from private.case_milestones m where m.case_id = c.id and m.milestone = 'notice')
    from c
    union all
    select 'pi_prelim', pi.aware_on + 4, pi.aware_on + 2,
           (select m.done_at from private.case_milestones m where m.case_id = p_case_id and m.milestone = 'pi_prelim')
    from pi
    union all
    select 'pi_final', private.jp_next_open(pi.aware_on + case when pi.malicious then 59 else 29 end),
           private.jp_next_open(pi.aware_on + case when pi.malicious then 59 else 29 end) - 7,
           (select m.done_at from private.case_milestones m where m.case_id = p_case_id and m.milestone = 'pi_final')
    from pi
  $$;
revoke execute on function private.case_deadlines_of(uuid) from public;

-- ---------- 担当者：自分の案件の期限の一覧（一覧に出す） ----------
create function public.my_case_deadlines()
  returns table (case_id uuid, milestone text, due_on date, warn_on date, done_at timestamptz,
                 today date, pi_malicious boolean, pi_aware_on date)
  language sql stable security definer set search_path = ''
  as $$
    select ids.id, d.milestone, d.due_on, d.warn_on, d.done_at,
           (now() at time zone 'Asia/Tokyo')::date,
           p.malicious, p.aware_on
    from private.my_case_ids() as ids(id)
    cross join lateral private.case_deadlines_of(ids.id) d
    left join private.case_pi_leak p on p.case_id = ids.id
    order by ids.id, d.due_on
  $$;
revoke execute on function public.my_case_deadlines() from public;
grant execute on function public.my_case_deadlines() to authenticated;

-- 全文を見るメンバー（案件を任された人）だけが印を付けられる
create function private.full_member_name(p_case_id uuid) returns text
  language sql stable set search_path = ''
  as $$
    select coalesce(s.display_name, '?')
    from public.case_members m left join public.staff s on s.user_id = m.user_id
    where m.case_id = p_case_id and m.user_id = (select auth.uid()) and m.scope = 'full'
  $$;
revoke execute on function private.full_member_name(uuid) from public;

-- ---------- 期限を済ませた印（足すだけ） ----------
create function public.mark_case_milestone(p_case_id uuid, p_milestone text) returns timestamptz
  language plpgsql security definer set search_path = ''
  as $$
declare
  who text := private.full_member_name(p_case_id);
  t timestamptz;
begin
  if who is null then
    raise exception 'not a full member of this case' using errcode = '42501';
  end if;
  if p_milestone not in ('notice', 'pi_prelim', 'pi_final') then
    raise exception 'unknown milestone' using errcode = '22023';
  end if;
  if p_milestone <> 'notice' and not exists (select 1 from private.case_pi_leak p where p.case_id = p_case_id) then
    raise exception 'no personal data leak on this case' using errcode = '22023';
  end if;
  insert into private.case_milestones (case_id, milestone, done_by) values (p_case_id, p_milestone, who)
    on conflict (case_id, milestone) do nothing
    returning done_at into t;
  if t is null then   -- もう付いている（消すことも付け直すこともできない）
    return (select m.done_at from private.case_milestones m where m.case_id = p_case_id and m.milestone = p_milestone);
  end if;
  insert into private.access_log (case_id, user_id, display_name, action, detail)
  values (p_case_id, (select auth.uid()), who, 'deadline', 'done:' || p_milestone);
  return t;
end
$$;
revoke execute on function public.mark_case_milestone(uuid, text) from public;
grant execute on function public.mark_case_milestone(uuid, text) to authenticated;

-- ---------- 個人情報の漏えいのおそれ（印と「知った日」。変えたら記録に残す。漏えいの印そのものは外せない） ----------
create function public.set_case_pi_leak(p_case_id uuid, p_malicious boolean, p_aware_on date) returns void
  language plpgsql security definer set search_path = ''
  as $$
declare
  who text := private.full_member_name(p_case_id);
  received date := (select (c.created_at at time zone 'Asia/Tokyo')::date from public.cases c where c.id = p_case_id);
  today date := (now() at time zone 'Asia/Tokyo')::date;
  d date := coalesce(p_aware_on, received);
begin
  if who is null then
    raise exception 'not a full member of this case' using errcode = '42501';
  end if;
  -- 知った日は、受け付けた日より後にはできない（遅らせると期限が延びる）。未来の日も入れられない
  if d > received or d > today or d < received - 365 then
    raise exception 'aware_on must be on or before the day the case was received' using errcode = '22023';
  end if;
  insert into private.case_pi_leak (case_id, malicious, aware_on) values (p_case_id, coalesce(p_malicious, false), d)
    on conflict (case_id) do update
      -- 知った日は早めることだけ（遅らせると期限が延びる）。「不正の目的」は法律の区分なので付け外しできる
      -- （付けると確報の期限が60日になる）。どちらも変えるたびに閲覧の記録に残る
      set aware_on = least(private.case_pi_leak.aware_on, excluded.aware_on),
          malicious = excluded.malicious,
          set_at = now();
  insert into private.access_log (case_id, user_id, display_name, action, detail)
  values (p_case_id, (select auth.uid()), who, 'deadline',
          'pi:' || to_char(d, 'YYYY-MM-DD') || case when coalesce(p_malicious, false) then ':malicious' else '' end);
end
$$;
revoke execute on function public.set_case_pi_leak(uuid, boolean, date) from public;
grant execute on function public.set_case_pi_leak(uuid, boolean, date) to authenticated;
