-- BtoD 방명록 테이블. Supabase 대시보드 → SQL Editor 에 붙여 넣고 실행하세요.
-- 누구나 읽고 쓸 수 있지만, 고치거나 지우는 건 대시보드(관리자)에서만 됩니다.

create table if not exists public.guestbook (
  id bigint generated always as identity primary key,
  nick text not null check (char_length(nick) between 1 and 12),
  text text not null check (char_length(text) between 1 and 80),
  life text check (life is null or char_length(life) <= 40),
  created_at timestamptz not null default now()
);

alter table public.guestbook enable row level security;

-- 읽기: 누구나
drop policy if exists "guestbook read" on public.guestbook;
create policy "guestbook read" on public.guestbook for select to anon, authenticated using (true);

-- 쓰기: 누구나, 길이 제한 안에서만. id·created_at 은 서버가 정합니다.
drop policy if exists "guestbook write" on public.guestbook;
create policy "guestbook write" on public.guestbook for insert to anon, authenticated
  with check (char_length(nick) between 1 and 12 and char_length(text) between 1 and 80);

-- 수정·삭제 정책은 만들지 않습니다 → anon 은 고치거나 지울 수 없습니다.

-- 도배 막기: 1분에 전체 20개가 넘으면 거절합니다.
create or replace function public.guestbook_flood_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from public.guestbook where created_at > now() - interval '1 minute') >= 20 then
    raise exception 'too many posts' using errcode = 'P0001';
  end if;
  new.created_at := now();
  return new;
end $$;

drop trigger if exists guestbook_flood_guard on public.guestbook;
create trigger guestbook_flood_guard before insert on public.guestbook
  for each row execute function public.guestbook_flood_guard();
