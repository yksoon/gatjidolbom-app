-- 0009: 인앱결제(비소모성 평생 이용권) 거래 기록.
-- 쓰기는 Edge Function iap-verify(service_role)만 한다. 사용자는 본인 거래만 읽을 수 있다.
-- 전자상거래법상 대금결제 기록 5년 보관: 사용자·공간 FK 는 on delete set null 이라, 탈퇴(delete_my_account → auth.users 삭제)
-- 후에도 거래 ID·원 거래 ID·상품 ID·구매 일시는 개인 식별 없이 남는다. (revoked_at 은 환불 회수 표시용)
create table if not exists public.iap_transactions (
  transaction_id text primary key,
  original_transaction_id text not null,
  product_id text not null,
  purchased_at timestamptz not null,
  user_id uuid references auth.users(id) on delete set null,
  space_id uuid references public.care_spaces(id) on delete set null,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists iap_transactions_original_idx on public.iap_transactions (original_transaction_id);
create index if not exists iap_transactions_user_idx on public.iap_transactions (user_id);

alter table public.iap_transactions enable row level security;
drop policy if exists iap_transactions_select_own on public.iap_transactions;
create policy iap_transactions_select_own on public.iap_transactions for select to authenticated using (user_id = auth.uid());

revoke all on public.iap_transactions from public, anon, authenticated;
grant select on public.iap_transactions to authenticated;
grant all on public.iap_transactions to service_role;
