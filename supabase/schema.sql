-- لمحة (Lamha) — Arabic real-time university carpool
-- Supabase schema. Safe to paste into the SQL editor and run more than once.
-- Arabic notes are comments only; identifiers stay ASCII for portability.

-- ---------------------------------------------------------------------------
-- 0. Extensions
-- ---------------------------------------------------------------------------
create extension if not exists postgis;
create extension if not exists pgcrypto;

-- Supabase يثبّت PostGIS غالباً في مخطط extensions؛ نضيفه إلى مسار البحث.
set search_path = public, extensions;

-- ---------------------------------------------------------------------------
-- 1. Enums (idempotent creation)
-- ---------------------------------------------------------------------------
do $$
begin
  if not exists (select 1 from pg_type t join pg_namespace n on n.oid = t.typnamespace
                 where n.nspname = 'public' and t.typname = 'user_role') then
    create type public.user_role as enum ('student', 'driver', 'admin');
  end if;
  if not exists (select 1 from pg_type t join pg_namespace n on n.oid = t.typnamespace
                 where n.nspname = 'public' and t.typname = 'verification_status') then
    create type public.verification_status as enum ('unverified', 'pending', 'verified', 'rejected');
  end if;
  if not exists (select 1 from pg_type t join pg_namespace n on n.oid = t.typnamespace
                 where n.nspname = 'public' and t.typname = 'driver_status') then
    create type public.driver_status as enum ('pending', 'approved', 'rejected', 'suspended');
  end if;
  if not exists (select 1 from pg_type t join pg_namespace n on n.oid = t.typnamespace
                 where n.nspname = 'public' and t.typname = 'trip_status') then
    create type public.trip_status as enum ('scheduled', 'in_progress', 'completed', 'cancelled');
  end if;
  if not exists (select 1 from pg_type t join pg_namespace n on n.oid = t.typnamespace
                 where n.nspname = 'public' and t.typname = 'booking_status') then
    create type public.booking_status as enum ('pending_approval', 'accepted', 'rejected', 'cancelled', 'completed');
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- 2. Tables
-- ---------------------------------------------------------------------------

-- المستخدمون: مرتبطون حسابَ مصادقة Supabase؛ حذف المستخدم يحذف بياناته.
create table if not exists public.users (
  id                        uuid primary key references auth.users(id) on delete cascade,
  full_name                 text,
  email                     text unique,
  phone                     text unique,
  role                      public.user_role not null default 'student',
  institution_email_domain  text,
  email_verified_at         timestamptz,
  phone_verified_at         timestamptz,
  phone_otp_hash            text,
  phone_otp_expires_at      timestamptz,
  created_at                timestamptz not null default now(),
  updated_at                timestamptz not null default now(),
  constraint users_phone_format_check check (
    phone is null or phone ~ '^\+?[0-9][0-9 -]{7,19}$'
  ),
  constraint users_role_check check (
    role in ('student'::public.user_role, 'driver'::public.user_role, 'admin'::public.user_role)
  )
);

-- بيانات الطالب: رقم جامعي من خمسة أرقام + بطاقة جامعية في مجلد خاص.
alter table public.users add column if not exists student_number text;
alter table public.users add column if not exists student_card_path text;
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'users_student_number_check') then
    alter table public.users
      add constraint users_student_number_check
      check (student_number is null or student_number ~ '^[0-9]{5}$');
  end if;
end $$;

create table if not exists public.driver_profiles (
  user_id                    uuid primary key references public.users(id) on delete cascade,
  vehicle_type               text,
  vehicle_model              text,
  plate_number               text unique,
  total_seats                integer not null default 4,
  available_seats            integer not null default 4,
  id_document_path           text,
  license_document_path      text,
  vehicle_registration_path  text,
  vehicle_photo_path         text,
  status                     public.driver_status not null default 'pending',
  rejection_reason           text,
  rating_sum                 numeric not null default 0,
  rating_count               integer not null default 0,
  -- عمود محسوب: لا يشير إلى أعمدة محسوبة أخرى (قاعدة PostgreSQL).
  rating_average             numeric generated always as (
    case when rating_count = 0 then 0 else round(rating_sum / rating_count, 2) end
  ) stored,
  reviewed_by                uuid references public.users(id) on delete set null,
  reviewed_at                timestamptz,
  created_at                 timestamptz not null default now(),
  updated_at                 timestamptz not null default now(),
  constraint driver_total_seats_check check (total_seats between 1 and 8),
  constraint driver_available_seats_check check (available_seats >= 0 and available_seats <= total_seats)
);

-- اشتراك السائق: يديره المشرف في لوحة الإشراف فقط (الخطة والمدة والحالة والمبلغ).
alter table public.driver_profiles add column if not exists subscription_plan text not null default 'free';
alter table public.driver_profiles add column if not exists subscription_status text not null default 'trial';
alter table public.driver_profiles add column if not exists subscription_start timestamptz;
alter table public.driver_profiles add column if not exists subscription_end timestamptz;
alter table public.driver_profiles add column if not exists subscription_amount numeric(10, 2) not null default 0;
alter table public.driver_profiles add column if not exists subscription_auto_renew boolean not null default false;
alter table public.driver_profiles add column if not exists subscription_note text;
do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.driver_profiles'::regclass and conname = 'driver_subscription_plan_check'
  ) then
    alter table public.driver_profiles
      add constraint driver_subscription_plan_check
      check (subscription_plan in ('free', 'weekly', 'monthly', 'quarterly', 'yearly'));
  end if;
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.driver_profiles'::regclass and conname = 'driver_subscription_status_check'
  ) then
    alter table public.driver_profiles
      add constraint driver_subscription_status_check
      check (subscription_status in ('trial', 'active', 'expired', 'suspended'));
  end if;
end $$;

create table if not exists public.driver_locations (
  driver_id   uuid primary key references public.driver_profiles(user_id) on delete cascade,
  location    geography(Point, 4326) not null,
  is_online   boolean not null default false,
  accuracy    double precision,
  heading     double precision,
  updated_at  timestamptz not null default now()
);

create table if not exists public.trips (
  id               uuid primary key default gen_random_uuid(),
  driver_id        uuid not null references public.driver_profiles(user_id) on delete cascade,
  status           public.trip_status not null default 'scheduled',
  pickup_location  geography(Point, 4326),
  dropoff_location geography(Point, 4326),
  started_at       timestamptz,
  completed_at     timestamptz,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

create table if not exists public.bookings (
  id               uuid primary key default gen_random_uuid(),
  trip_id          uuid references public.trips(id) on delete set null,
  driver_id        uuid not null references public.driver_profiles(user_id) on delete cascade,
  student_id       uuid not null references public.users(id) on delete cascade,
  pickup_location  geography(Point, 4326) not null,
  dropoff_location geography(Point, 4326) not null,
  status           public.booking_status not null default 'pending_approval',
  created_at       timestamptz not null default now(),
  responded_at     timestamptz,
  completed_at     timestamptz
);

-- تفاصيل الرحلة التي يراها الطالب عند التأكيد، وصلاحية الاطلاع على المحادثة.
alter table public.bookings add column if not exists pickup_label text;
alter table public.bookings add column if not exists destination_label text;
alter table public.bookings add column if not exists distance_meters double precision not null default 0;
alter table public.bookings add column if not exists fare numeric(10, 2) not null default 0;
alter table public.bookings add column if not exists proposed_fare numeric(10, 2);
alter table public.bookings add column if not exists admin_access_granted boolean not null default false;
-- السائق يحدّد السعر والموعد، ولحظة صعود الطالب توقف تتبّع موقعه المباشر.
alter table public.bookings add column if not exists scheduled_at timestamptz;
alter table public.bookings add column if not exists boarded_at timestamptz;
update public.bookings set proposed_fare = fare where proposed_fare is null;

create table if not exists public.booking_conditions (
  id            uuid primary key default gen_random_uuid(),
  booking_id    uuid not null references public.bookings(id) on delete cascade,
  condition_key text not null,
  custom_note   text,
  created_at    timestamptz not null default now(),
  constraint booking_condition_key_check check (
    condition_key in ('ac_on', 'radio_off', 'no_smoking', 'quiet_ride', 'custom')
  )
);

create table if not exists public.ratings (
  id         uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings(id) on delete cascade,
  driver_id  uuid not null references public.driver_profiles(user_id) on delete cascade,
  student_id uuid not null references public.users(id) on delete cascade,
  score      integer not null,
  comment    text,
  created_at timestamptz not null default now(),
  constraint rating_score_check check (score between 1 and 5),
  constraint rating_one_per_booking unique (booking_id, student_id)
);

-- تحذير يصل إلى السائق تلقائياً عندما يقل متوسط تقييمه عن نجمتين.
create table if not exists public.driver_warnings (
  id               uuid primary key default gen_random_uuid(),
  driver_id        uuid not null references public.driver_profiles(user_id) on delete cascade,
  rating_id        uuid references public.ratings(id) on delete set null,
  message          text not null,
  created_at       timestamptz not null default now(),
  acknowledged_at  timestamptz
);

-- الإبلاغات والشكاوى المسجّلة ضد كل سائق، يراها السائق والمشرف.
create table if not exists public.driver_reports (
  id            uuid primary key default gen_random_uuid(),
  driver_id     uuid not null references public.driver_profiles(user_id) on delete cascade,
  reporter_id   uuid references public.users(id) on delete set null,
  reporter_name text,
  category      text not null
    check (category in ('late', 'unsafe', 'behavior', 'cleanliness', 'other')),
  details       text not null
    check (char_length(btrim(details)) between 3 and 2000),
  status        text not null default 'open'
    check (status in ('open', 'reviewing', 'resolved', 'dismissed')),
  admin_note    text,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  resolved_at   timestamptz
);

-- الرسائل الخاصة بين الطالب والسائق: إدراج فقط، بلا تعديل أو حذف.
create table if not exists public.messages (
  id           uuid primary key default gen_random_uuid(),
  booking_id   uuid not null references public.bookings(id) on delete cascade,
  sender_id    uuid not null references public.users(id) on delete cascade,
  recipient_id uuid not null references public.users(id) on delete cascade,
  body         text not null,
  created_at   timestamptz not null default now(),
  constraint messages_body_check check (char_length(btrim(body)) between 1 and 4000)
);

-- ---------------------------------------------------------------------------
-- 3. Indexes
-- ---------------------------------------------------------------------------
create index if not exists driver_profiles_status_idx on public.driver_profiles (status);
create index if not exists driver_locations_location_gix on public.driver_locations using gist (location);
create index if not exists driver_locations_is_online_idx on public.driver_locations (is_online);
create index if not exists trips_driver_status_idx on public.trips (driver_id, status);
create index if not exists trips_created_at_idx on public.trips (created_at desc);

-- منع حجزين نشطين للطالب نفسه مع السائق نفسه.
create unique index if not exists bookings_one_active_per_student_driver_idx
  on public.bookings (student_id, driver_id)
  where status in ('pending_approval'::public.booking_status, 'accepted'::public.booking_status);

create index if not exists bookings_driver_status_idx on public.bookings (driver_id, status);
create index if not exists bookings_student_status_idx on public.bookings (student_id, status);
create index if not exists bookings_trip_id_idx on public.bookings (trip_id);
create index if not exists booking_conditions_booking_idx on public.booking_conditions (booking_id);
create index if not exists ratings_driver_idx on public.ratings (driver_id);
create index if not exists ratings_booking_idx on public.ratings (booking_id);
create index if not exists driver_warnings_driver_idx on public.driver_warnings (driver_id, created_at desc);
create unique index if not exists driver_warnings_rating_unique
  on public.driver_warnings (rating_id) where rating_id is not null;
create index if not exists driver_reports_driver_idx on public.driver_reports (driver_id, created_at desc);
create index if not exists driver_reports_status_idx on public.driver_reports (status);
create index if not exists messages_booking_created_idx on public.messages (booking_id, created_at);
create index if not exists bookings_admin_access_idx on public.bookings (admin_access_granted) where admin_access_granted;

-- ---------------------------------------------------------------------------
-- 4. Triggers
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = public, extensions, pg_temp
as $$
begin
  new.updated_at = now();
  return new;
end $$;

drop trigger if exists users_set_updated_at on public.users;
create trigger users_set_updated_at before update on public.users
  for each row execute function public.set_updated_at();

drop trigger if exists driver_profiles_set_updated_at on public.driver_profiles;
create trigger driver_profiles_set_updated_at before update on public.driver_profiles
  for each row execute function public.set_updated_at();

drop trigger if exists driver_locations_set_updated_at on public.driver_locations;
create trigger driver_locations_set_updated_at before update on public.driver_locations
  for each row execute function public.set_updated_at();

drop trigger if exists trips_set_updated_at on public.trips;
create trigger trips_set_updated_at before update on public.trips
  for each row execute function public.set_updated_at();

drop trigger if exists driver_reports_set_updated_at on public.driver_reports;
create trigger driver_reports_set_updated_at before update on public.driver_reports
  for each row execute function public.set_updated_at();

-- إعادة حساب تقييم السائق بعد إدراج/حذف/تعديل تقييم.
create or replace function public.recalc_driver_rating(p_driver_id uuid)
returns void
language plpgsql
security definer
set search_path = public, extensions, pg_temp
as $$
begin
  update public.driver_profiles dp
     set rating_sum   = coalesce((select sum(r.score)::numeric from public.ratings r where r.driver_id = p_driver_id), 0),
         rating_count = (select count(*)::integer from public.ratings r where r.driver_id = p_driver_id)
   where dp.user_id = p_driver_id;
end $$;

create or replace function public.ratings_recalc_trigger()
returns trigger
language plpgsql
security definer
set search_path = public, extensions, pg_temp
as $$
declare
  v_average numeric;
  v_count   integer;
begin
  -- UPDATE قد يغيّر السائق: نحدّث القديم والجديد.
  if tg_op = 'UPDATE' and old.driver_id is distinct from new.driver_id then
    perform public.recalc_driver_rating(old.driver_id);
  end if;

  if tg_op = 'DELETE' then
    perform public.recalc_driver_rating(old.driver_id);
    return old;
  end if;

  perform public.recalc_driver_rating(new.driver_id);

  -- متوسط أقل من نجمتين: رسالة تحذير واحدة غير مقروءة لكل سائق.
  select rating_average, rating_count
    into v_average, v_count
    from public.driver_profiles
   where user_id = new.driver_id;

  if tg_op in ('INSERT', 'UPDATE')
     and v_count > 0
     and v_average < 2
     and not exists (
       select 1 from public.driver_warnings dw
        where dw.driver_id = new.driver_id and dw.acknowledged_at is null
     )
  then
    insert into public.driver_warnings (driver_id, rating_id, message)
    values (
      new.driver_id,
      new.id,
      'انخفض متوسط تقييمك إلى أقل من نجمتين من ٥. راجع ملاحظات الطلاب وحسّن جودة الرحلة.'
    )
    on conflict (rating_id) where rating_id is not null do nothing;
  end if;

  return new;
end $$;

drop trigger if exists ratings_recalc on public.ratings;
create trigger ratings_recalc
  after insert or delete or update of score, driver_id on public.ratings
  for each row execute function public.ratings_recalc_trigger();

-- الرسائل غير قابلة للتعديل أو الحذف حتى من service_role.
create or replace function public.messages_immutable()
returns trigger
language plpgsql
set search_path = public, extensions, pg_temp
as $$
begin
  raise exception 'Messages are immutable and cannot be deleted' using errcode = '42501';
end $$;

drop trigger if exists messages_immutable on public.messages;
create trigger messages_immutable
  before update or delete on public.messages
  for each row execute function public.messages_immutable();

-- لا يمكن إرسال رسالة إلا بين طرفي الحجز نفسه.
create or replace function public.messages_validate_participants()
returns trigger
language plpgsql
set search_path = public, extensions, pg_temp
as $$
declare
  v_student uuid;
  v_driver  uuid;
begin
  select b.student_id, b.driver_id into v_student, v_driver
    from public.bookings b where b.id = new.booking_id;
  if not found then
    raise exception 'Booking not found' using errcode = 'P0002';
  end if;
  if new.sender_id = new.recipient_id
     or not (new.sender_id in (v_student, v_driver) and new.recipient_id in (v_student, v_driver)) then
    raise exception 'Only booking participants can exchange messages' using errcode = '42501';
  end if;
  return new;
end $$;

drop trigger if exists messages_validate_participants on public.messages;
create trigger messages_validate_participants
  before insert on public.messages
  for each row execute function public.messages_validate_participants();

-- ---------------------------------------------------------------------------
-- 5. Helper + RPC functions (SECURITY DEFINER, fixed search_path)
-- ---------------------------------------------------------------------------
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public, extensions, pg_temp
as $$
  select exists (
    select 1 from public.users u
     where u.id = auth.uid() and u.role = 'admin'::public.user_role
  );
$$;

-- قبول الحجز: السائق فقط، مع أقفال صفوف صحيحة وتحديث المقاعد والرحلة.
create or replace function public.accept_booking(p_booking_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions, pg_temp
as $$
declare
  v_uid        uuid := auth.uid();
  v_driver_id  uuid;
  v_booking    public.bookings%rowtype;
  v_profile    public.driver_profiles%rowtype;
  v_trip_id    uuid;
  v_new_seats  integer;
begin
  if v_uid is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  -- تحقّق سريع من الملكية قبل القفل.
  select b.driver_id into v_driver_id from public.bookings b where b.id = p_booking_id;
  if not found then
    raise exception 'Booking % not found', p_booking_id using errcode = 'P0002';
  end if;
  if not exists (select 1 from public.driver_profiles dp
                  where dp.user_id = v_uid and dp.user_id = v_driver_id) then
    raise exception 'You do not own this booking' using errcode = '42501';
  end if;

  select * into v_booking from public.bookings b where b.id = p_booking_id for update;
  select * into v_profile from public.driver_profiles dp where dp.user_id = v_uid for update;
  if not found then
    raise exception 'Driver profile not found' using errcode = 'P0002';
  end if;

  -- إعادة التحقق بعد القفل لتجنّب تغيّر الحجز بين القراءة والقفل.
  if v_booking.driver_id <> v_uid then
    raise exception 'You do not own this booking' using errcode = '42501';
  end if;
  if v_booking.status <> 'pending_approval'::public.booking_status then
    raise exception 'Booking is not pending approval' using errcode = '23514';
  end if;
  if v_profile.available_seats <= 0 then
    raise exception 'No available seats' using errcode = '23514';
  end if;

  v_new_seats := v_profile.available_seats - 1;

  -- رحلة موجودة أو إنشاء واحدة جديدة لهذا السائق.
  select t.id into v_trip_id
    from public.trips t
   where t.driver_id = v_uid
     and t.status in ('scheduled'::public.trip_status, 'in_progress'::public.trip_status)
   order by t.created_at desc
   limit 1;

  if v_trip_id is null then
    insert into public.trips (driver_id, status, pickup_location, dropoff_location)
    values (v_uid, 'scheduled'::public.trip_status, v_booking.pickup_location, v_booking.dropoff_location)
    returning id into v_trip_id;
  end if;

  update public.driver_profiles dp
     set available_seats = v_new_seats
   where dp.user_id = v_uid;

  update public.bookings b
     set status       = 'accepted'::public.booking_status,
         trip_id      = v_trip_id,
         responded_at = now()
   where b.id = p_booking_id;

  return jsonb_build_object(
    'booking_id', p_booking_id,
    'trip_id', v_trip_id,
    'available_seats', v_new_seats
  );
end $$;

-- تحديث السعر والموعد من السائق مالك الحجز، قبل القبول أو بعده.
create or replace function public.update_booking_trip(
  p_booking_id uuid,
  p_fare numeric default null,
  p_scheduled_at timestamptz default null
)
returns boolean
language plpgsql
security definer
set search_path = public, extensions, pg_temp
as $$
declare v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  if p_fare is not null and p_fare < 0 then
    raise exception 'Invalid fare' using errcode = '23514';
  end if;
  update public.bookings b
     set fare         = coalesce(p_fare, b.fare),
         scheduled_at = coalesce(p_scheduled_at, b.scheduled_at)
   where b.id = p_booking_id
     and b.driver_id = v_uid
     and b.status in (
       'pending_approval'::public.booking_status,
       'accepted'::public.booking_status
     );
  if not found then
    raise exception 'You do not own this booking' using errcode = '42501';
  end if;
  return true;
end $$;

-- تسجيل صعود الطالب: يتوقف عندها عرض موقعه المباشر للسائق.
create or replace function public.mark_booking_boarded(p_booking_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public, extensions, pg_temp
as $$
declare v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  update public.bookings b
     set boarded_at = now()
   where b.id = p_booking_id
     and b.driver_id = v_uid
     and b.status = 'accepted'::public.booking_status
     and b.boarded_at is null;
  if not found then
    raise exception 'Booking not found or already boarded' using errcode = '42501';
  end if;
  return true;
end $$;

create or replace function public.reject_booking(p_booking_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions, pg_temp
as $$
declare
  v_uid       uuid := auth.uid();
  v_booking   public.bookings%rowtype;
begin
  if v_uid is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  select * into v_booking from public.bookings b where b.id = p_booking_id for update;
  if not found then
    raise exception 'Booking % not found', p_booking_id using errcode = 'P0002';
  end if;
  if not exists (select 1 from public.driver_profiles dp
                  where dp.user_id = v_uid and dp.user_id = v_booking.driver_id) then
    raise exception 'You do not own this booking' using errcode = '42501';
  end if;
  if v_booking.status <> 'pending_approval'::public.booking_status then
    raise exception 'Booking is not pending approval' using errcode = '23514';
  end if;

  update public.bookings b
     set status = 'rejected'::public.booking_status, responded_at = now()
   where b.id = p_booking_id;

  return jsonb_build_object('booking_id', p_booking_id, 'status', 'rejected');
end $$;

create or replace function public.cancel_booking(p_booking_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions, pg_temp
as $$
declare
  v_uid       uuid := auth.uid();
  v_booking   public.bookings%rowtype;
  v_seats     integer;
begin
  if v_uid is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  select * into v_booking from public.bookings b where b.id = p_booking_id for update;
  if not found then
    raise exception 'Booking % not found', p_booking_id using errcode = 'P0002';
  end if;
  if v_booking.student_id <> v_uid then
    raise exception 'You do not own this booking' using errcode = '42501';
  end if;
  if v_booking.status not in ('pending_approval'::public.booking_status,
                              'accepted'::public.booking_status) then
    raise exception 'Booking cannot be cancelled' using errcode = '23514';
  end if;

  -- المقعد يُعاد فقط إذا كان الحجز مقبولاً أصلاً.
  if v_booking.status = 'accepted'::public.booking_status then
    update public.driver_profiles dp
       set available_seats = least(dp.total_seats, dp.available_seats + 1)
     where dp.user_id = v_booking.driver_id
    returning dp.available_seats into v_seats;
  else
    select dp.available_seats into v_seats
      from public.driver_profiles dp where dp.user_id = v_booking.driver_id;
  end if;

  update public.bookings b
     set status = 'cancelled'::public.booking_status, responded_at = now()
   where b.id = p_booking_id;

  return jsonb_build_object(
    'booking_id', p_booking_id,
    'status', 'cancelled',
    'available_seats', v_seats
  );
end $$;

create or replace function public.complete_trip(p_trip_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions, pg_temp
as $$
declare
  v_uid        uuid := auth.uid();
  v_trip       public.trips%rowtype;
  v_completed  integer;
begin
  if v_uid is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  select * into v_trip from public.trips t where t.id = p_trip_id for update;
  if not found then
    raise exception 'Trip % not found', p_trip_id using errcode = 'P0002';
  end if;
  if v_trip.driver_id <> v_uid then
    raise exception 'You do not own this trip' using errcode = '42501';
  end if;
  if v_trip.status = 'completed'::public.trip_status then
    raise exception 'Trip is already completed' using errcode = '23514';
  end if;

  update public.trips t
     set status = 'completed'::public.trip_status, completed_at = now()
   where t.id = p_trip_id;

  update public.bookings b
     set status = 'completed'::public.booking_status, completed_at = now()
   where b.trip_id = p_trip_id
     and b.status = 'accepted'::public.booking_status;
  get diagnostics v_completed = row_count;

  return jsonb_build_object(
    'trip_id', p_trip_id,
    'status', 'completed',
    'completed_bookings', v_completed
  );
end $$;

-- السائقون القريبون: بحث جغرافي بـ PostGIS. الإحداثيات (lat, lng) بدرجات WGS84.
create or replace function public.nearby_drivers(
  p_lat double precision,
  p_lng double precision,
  p_radius_meters double precision default 8000
)
returns table (
  driver_id         uuid,
  full_name         text,
  vehicle_photo_path text,
  vehicle_type      text,
  vehicle_model     text,
  plate_number      text,
  rating_average    numeric,
  rating_count      integer,
  available_seats   integer,
  total_seats       integer,
  distance_meters   double precision,
  location_lat      double precision,
  location_lng      double precision
)
language plpgsql
stable
security definer
set search_path = public, extensions, pg_temp
as $$
declare
  v_point geography(Point, 4326) := st_setsrid(st_makepoint(p_lng, p_lat), 4326)::geography;
begin
  return query
    select dp.user_id,
           u.full_name,
           dp.vehicle_photo_path,
           dp.vehicle_type,
           dp.vehicle_model,
           dp.plate_number,
           dp.rating_average,
           dp.rating_count,
           dp.available_seats,
           dp.total_seats,
           st_distance(dl.location, v_point),
           st_y(dl.location::geometry),
           st_x(dl.location::geometry)
      from public.driver_locations dl
      join public.driver_profiles dp on dp.user_id = dl.driver_id
      join public.users u on u.id = dp.user_id
     where dp.status = 'approved'::public.driver_status
       and dl.is_online
       and dp.available_seats > 0
       and st_dwithin(dl.location, v_point, p_radius_meters)
     order by st_distance(dl.location, v_point) asc;
end $$;

-- التحقق من رمز الهاتف: pgcrypto crypt()، وتنظيف الرمز بعد النجاح.
create or replace function public.verify_phone_otp(p_phone text, p_code text)
returns boolean
language plpgsql
security definer
set search_path = public, extensions, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_ok  boolean := false;
begin
  if v_uid is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  select (
    u.phone_otp_hash is not null
    and u.phone_otp_expires_at is not null
    and u.phone_otp_expires_at > now()
    and crypt(p_code, u.phone_otp_hash) = u.phone_otp_hash
  ) into v_ok
    from public.users u
   where u.id = v_uid and u.phone = p_phone;

  if coalesce(v_ok, false) then
    update public.users u
       set phone_verified_at    = now(),
           phone_otp_hash       = null,
           phone_otp_expires_at = null
     where u.id = v_uid;
    return true;
  end if;

  return false;
end $$;

-- إصدار رمز تحقق للجوال. في الإنتاج يُرسل الرمز عبر مزوّد SMS من Edge Function؛
-- هنا نخزّن التجزئة فقط ولا نُعيد الرمز للعميل أبداً.
create or replace function public.issue_phone_otp(p_phone text)
returns boolean
language plpgsql
security definer
set search_path = public, extensions, pg_temp
as $$
declare
  v_code text;
begin
  if auth.uid() is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  v_code := lpad(floor(random() * 1000000)::text, 6, '0');
  update public.users u
     set phone_otp_hash       = crypt(v_code, gen_salt('bf')),
         phone_otp_expires_at = now() + interval '5 minutes'
   where u.id = auth.uid() and u.phone = p_phone;
  return found;
end $$;

-- الطالب وحده يمنح المشرف صلاحية قراءة محادثة واحدة. تُنفَّذ عبر RPC حتى لا
-- نمنح العملاء صلاحية تعديل العمود مباشرة (RLS لا يفرّق بين الأعمدة).
create or replace function public.grant_admin_message_access(p_booking_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public, extensions, pg_temp
as $$
begin
  if auth.uid() is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  update public.bookings b
     set admin_access_granted = true
   where b.id = p_booking_id and b.student_id = auth.uid();
  return found;
end $$;

-- بيانات الطلاب المرتبطين برحلات سائق معيّن (الاسم والجوال ورقم الطالب فقط بعد القبول).
-- البطاقة الجامعية لا تُرسل إلى السائق؛ للإشراف فقط عبر مجلد private-docs.
drop function if exists public.driver_booking_students(uuid);
create function public.driver_booking_students(p_driver_id uuid)
returns table (
  student_id         uuid,
  full_name          text,
  phone              text,
  college            text,
  student_number     text,
  pickup_lat         double precision,
  pickup_lng         double precision
)
language plpgsql
stable
security definer
set search_path = public, extensions, pg_temp
as $$
begin
  if auth.uid() is null or auth.uid() <> p_driver_id then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  return query
    select distinct on (u.id)
           u.id, u.full_name, u.phone, u.institution_email_domain,
           u.student_number,
           st_y(b.pickup_location::geometry), st_x(b.pickup_location::geometry)
      from public.bookings b
      join public.users u on u.id = b.student_id
     where b.driver_id = p_driver_id
       and b.status in ('accepted', 'completed')
     order by u.id, b.created_at desc;
end $$;

-- إدارة حسابات السائقين والاشتراكات: المشرف فقط (public.is_admin()).
create or replace function public.admin_set_driver_status(
  p_driver_id uuid,
  p_status text
)
returns boolean
language plpgsql
security definer
set search_path = public, extensions, pg_temp
as $$
begin
  if not public.is_admin() then
    raise exception 'Admin only' using errcode = '42501';
  end if;
  if p_status not in ('pending', 'approved', 'rejected', 'suspended') then
    raise exception 'Invalid driver status' using errcode = '23514';
  end if;
  update public.driver_profiles dp
     set status = p_status::public.driver_status,
         reviewed_at = now(),
         reviewed_by = auth.uid(),
         updated_at = now()
   where dp.user_id = p_driver_id;
  if not found then
    raise exception 'Driver not found' using errcode = 'P0002';
  end if;
  if p_status = 'suspended' then
    update public.driver_locations dl set is_online = false where dl.driver_id = p_driver_id;
  end if;
  return true;
end $$;

create or replace function public.admin_set_driver_subscription(
  p_driver_id uuid,
  p_plan text,
  p_status text,
  p_start_date timestamptz,
  p_end_date timestamptz,
  p_amount numeric,
  p_auto_renew boolean,
  p_note text default null
)
returns boolean
language plpgsql
security definer
set search_path = public, extensions, pg_temp
as $$
begin
  if not public.is_admin() then
    raise exception 'Admin only' using errcode = '42501';
  end if;
  if p_plan not in ('free', 'weekly', 'monthly', 'quarterly', 'yearly')
     or p_status not in ('trial', 'active', 'expired', 'suspended') then
    raise exception 'Invalid subscription values' using errcode = '23514';
  end if;
  update public.driver_profiles dp
     set subscription_plan = p_plan,
         subscription_status = p_status,
         subscription_start = p_start_date,
         subscription_end = p_end_date,
         subscription_amount = p_amount,
         subscription_auto_renew = p_auto_renew,
         subscription_note = p_note,
         updated_at = now()
   where dp.user_id = p_driver_id;
  if not found then
    raise exception 'Driver not found' using errcode = 'P0002';
  end if;
  return true;
end $$;

-- كل السائقين للوحة الإشراف، بخلاف nearby_drivers الذي يعرض المتاحين فقط.
create or replace function public.admin_driver_accounts()
returns table (
  driver_id                uuid,
  full_name                text,
  email                    text,
  phone                    text,
  vehicle_model            text,
  plate_number             text,
  status                   text,
  registered_at            timestamptz,
  is_online                boolean,
  total_seats              integer,
  available_seats          integer,
  rating_average           numeric,
  rating_count             integer,
  subscription_plan        text,
  subscription_status      text,
  subscription_start       timestamptz,
  subscription_end         timestamptz,
  subscription_amount      numeric,
  subscription_auto_renew  boolean,
  subscription_note        text
)
language plpgsql
stable
security definer
set search_path = public, extensions, pg_temp
as $$
begin
  if not public.is_admin() then
    raise exception 'Admin only' using errcode = '42501';
  end if;
  return query
    select dp.user_id,
           u.full_name,
           u.email,
           u.phone,
           dp.vehicle_model,
           dp.plate_number,
           dp.status::text,
           dp.created_at,
           coalesce(dl.is_online, false),
           dp.total_seats,
           dp.available_seats,
           dp.rating_average,
           dp.rating_count,
           dp.subscription_plan,
           dp.subscription_status,
           dp.subscription_start,
           dp.subscription_end,
           dp.subscription_amount,
           dp.subscription_auto_renew,
           dp.subscription_note
      from public.driver_profiles dp
      join public.users u on u.id = dp.user_id
      left join public.driver_locations dl on dl.driver_id = dp.user_id
     order by dp.created_at desc;
end $$;

-- الإبلاغات والشكاوى: المشرف وحده يسجّلها ويحدّث حالتها.
create or replace function public.admin_add_driver_report(
  p_driver_id uuid,
  p_category text,
  p_details text,
  p_reporter_name text default null
)
returns uuid
language plpgsql
security definer
set search_path = public, extensions, pg_temp
as $$
declare
  v_report_id uuid;
begin
  if not public.is_admin() then
    raise exception 'Admin only' using errcode = '42501';
  end if;
  if p_category not in ('late', 'unsafe', 'behavior', 'cleanliness', 'other')
     or char_length(btrim(coalesce(p_details, ''))) not between 3 and 2000 then
    raise exception 'Invalid driver report' using errcode = '23514';
  end if;
  insert into public.driver_reports (driver_id, reporter_id, reporter_name, category, details)
  values (p_driver_id, auth.uid(), nullif(btrim(coalesce(p_reporter_name, '')), ''), p_category, btrim(p_details))
  returning id into v_report_id;
  return v_report_id;
end $$;

create or replace function public.admin_set_driver_report_status(
  p_report_id uuid,
  p_status text,
  p_admin_note text default null
)
returns boolean
language plpgsql
security definer
set search_path = public, extensions, pg_temp
as $$
begin
  if not public.is_admin() then
    raise exception 'Admin only' using errcode = '42501';
  end if;
  if p_status not in ('open', 'reviewing', 'resolved', 'dismissed') then
    raise exception 'Invalid report status' using errcode = '23514';
  end if;
  update public.driver_reports
     set status = p_status,
         admin_note = nullif(btrim(coalesce(p_admin_note, '')), ''),
         resolved_at = case when p_status in ('resolved', 'dismissed') then now() else null end,
         updated_at = now()
   where id = p_report_id;
  if not found then
    raise exception 'Report not found' using errcode = 'P0002';
  end if;
  return true;
end $$;

-- السائق يقرأ تحذيره ويعلّمه مقروءاً؛ لا يستطيع حذفه أو تعديل نصّه.
create or replace function public.acknowledge_driver_warning(p_warning_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public, extensions, pg_temp
as $$
begin
  update public.driver_warnings
     set acknowledged_at = now()
   where id = p_warning_id
     and driver_id = auth.uid()
     and acknowledged_at is null;
  return found;
end $$;

-- صلاحيات التنفيذ: المكالمات من العملاء عبر authenticated فقط.
revoke all on function public.is_admin() from public;
revoke all on function public.accept_booking(uuid) from public;
revoke all on function public.reject_booking(uuid) from public;
revoke all on function public.cancel_booking(uuid) from public;
revoke all on function public.complete_trip(uuid) from public;
revoke all on function public.nearby_drivers(double precision, double precision, double precision) from public;
revoke all on function public.verify_phone_otp(text, text) from public;
revoke all on function public.driver_booking_students(uuid) from public;
revoke all on function public.issue_phone_otp(text) from public;
revoke all on function public.grant_admin_message_access(uuid) from public;
revoke all on function public.update_booking_trip(uuid, numeric, timestamptz) from public;
revoke all on function public.mark_booking_boarded(uuid) from public;
revoke all on function public.admin_set_driver_status(uuid, text) from public;
revoke all on function public.admin_set_driver_subscription(uuid, text, text, timestamptz, timestamptz, numeric, boolean, text) from public;
revoke all on function public.admin_driver_accounts() from public;
revoke all on function public.admin_add_driver_report(uuid, text, text, text) from public;
revoke all on function public.admin_set_driver_report_status(uuid, text, text) from public;
revoke all on function public.acknowledge_driver_warning(uuid) from public;

grant execute on function public.is_admin() to authenticated;
grant execute on function public.accept_booking(uuid) to authenticated;
grant execute on function public.reject_booking(uuid) to authenticated;
grant execute on function public.cancel_booking(uuid) to authenticated;
grant execute on function public.complete_trip(uuid) to authenticated;
grant execute on function public.nearby_drivers(double precision, double precision, double precision) to authenticated;
grant execute on function public.verify_phone_otp(text, text) to authenticated;
grant execute on function public.driver_booking_students(uuid) to authenticated;
grant execute on function public.issue_phone_otp(text) to authenticated;
grant execute on function public.grant_admin_message_access(uuid) to authenticated;
grant execute on function public.update_booking_trip(uuid, numeric, timestamptz) to authenticated;
grant execute on function public.mark_booking_boarded(uuid) to authenticated;
grant execute on function public.admin_set_driver_status(uuid, text) to authenticated;
grant execute on function public.admin_set_driver_subscription(uuid, text, text, timestamptz, timestamptz, numeric, boolean, text) to authenticated;
grant execute on function public.admin_driver_accounts() to authenticated;
grant execute on function public.admin_add_driver_report(uuid, text, text, text) to authenticated;
grant execute on function public.admin_set_driver_report_status(uuid, text, text) to authenticated;
grant execute on function public.acknowledge_driver_warning(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- 6. Column privileges that enforce "cannot change this column" rules
--    RLS cannot inspect NEW/OLD, so we narrow UPDATE grants instead.
--    Restricted columns remain writable by the SECURITY DEFINER RPCs and by
--    the service role (server-side admin tooling).
-- ---------------------------------------------------------------------------
revoke update on public.users from anon, authenticated;
grant update (full_name, phone, phone_otp_hash, phone_otp_expires_at, institution_email_domain)
  on public.users to authenticated;

revoke update on public.bookings from anon, authenticated;
grant update (status) on public.bookings to authenticated;
-- admin_access_granted لا يُمنح للعملاء؛ يُحدَّث فقط عبر grant_admin_message_access().

-- التحذيرات والبلاغات: القراءة للسائق المعني وللمشرف، والإدراج عبر RPC/محفّز فقط.
revoke all on public.driver_warnings from anon, authenticated;
grant select on public.driver_warnings to authenticated;
grant update (acknowledged_at) on public.driver_warnings to authenticated;
revoke all on public.driver_reports from anon, authenticated;
grant select on public.driver_reports to authenticated;

-- ---------------------------------------------------------------------------
-- 7. Row Level Security
-- ---------------------------------------------------------------------------
alter table public.users enable row level security;
alter table public.driver_profiles enable row level security;
alter table public.driver_locations enable row level security;
alter table public.trips enable row level security;
alter table public.bookings enable row level security;
alter table public.booking_conditions enable row level security;
alter table public.ratings enable row level security;
alter table public.messages enable row level security;
alter table public.driver_warnings enable row level security;
alter table public.driver_reports enable row level security;

-- users ---------------------------------------------------------------------
drop policy if exists users_select_self_or_admin on public.users;
create policy users_select_self_or_admin on public.users
  for select to authenticated
  using (id = auth.uid() or public.is_admin());

drop policy if exists users_insert_self on public.users;
create policy users_insert_self on public.users
  for insert to authenticated
  with check (id = auth.uid() and role in ('student'::public.user_role, 'driver'::public.user_role));

drop policy if exists users_update_own on public.users;
create policy users_update_own on public.users
  for update to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());
-- ملاحظة: أوضاع الإدارة (تغيير الدور/التحقق) تتم من service_role أو RPC مخصّص؛
-- منح update(role) للعملاء خطير حتى مع سياسة RLS.

drop policy if exists users_admin_all on public.users;
create policy users_admin_all on public.users
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- driver_profiles -----------------------------------------------------------
drop policy if exists driver_profiles_public_select_approved on public.driver_profiles;
create policy driver_profiles_public_select_approved on public.driver_profiles
  for select to anon, authenticated
  using (status = 'approved'::public.driver_status);

drop policy if exists driver_profiles_owner_select on public.driver_profiles;
create policy driver_profiles_owner_select on public.driver_profiles
  for select to authenticated
  using (user_id = auth.uid());

drop policy if exists driver_profiles_owner_update on public.driver_profiles;
create policy driver_profiles_owner_update on public.driver_profiles
  for update to authenticated
  using (user_id = auth.uid())
  -- لا يستطيع السائق الموافقة على نفسه: حالة الملف تبقى كما هي.
  with check (
    user_id = auth.uid()
    and status = (select d.status from public.driver_profiles d where d.user_id = auth.uid())
  );

drop policy if exists driver_profiles_owner_insert on public.driver_profiles;
create policy driver_profiles_owner_insert on public.driver_profiles
  for insert to authenticated
  with check (user_id = auth.uid() and status = 'pending'::public.driver_status);

drop policy if exists driver_profiles_admin_all on public.driver_profiles;
create policy driver_profiles_admin_all on public.driver_profiles
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- driver_locations ----------------------------------------------------------
drop policy if exists driver_locations_public_select_online_approved on public.driver_locations;
create policy driver_locations_public_select_online_approved on public.driver_locations
  for select to anon, authenticated
  using (
    is_online
    and exists (
      select 1 from public.driver_profiles dp
       where dp.user_id = driver_locations.driver_id
         and dp.status = 'approved'::public.driver_status
    )
  );

drop policy if exists driver_locations_owner_select on public.driver_locations;
create policy driver_locations_owner_select on public.driver_locations
  for select to authenticated
  using (driver_id = auth.uid());

drop policy if exists driver_locations_owner_insert on public.driver_locations;
create policy driver_locations_owner_insert on public.driver_locations
  for insert to authenticated
  with check (driver_id = auth.uid());

drop policy if exists driver_locations_owner_update on public.driver_locations;
create policy driver_locations_owner_update on public.driver_locations
  for update to authenticated
  using (driver_id = auth.uid())
  with check (driver_id = auth.uid());

drop policy if exists driver_locations_admin_all on public.driver_locations;
create policy driver_locations_admin_all on public.driver_locations
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- trips ---------------------------------------------------------------------
drop policy if exists trips_participants_select on public.trips;
create policy trips_participants_select on public.trips
  for select to authenticated
  using (
    trips.driver_id = auth.uid()
    or exists (
      select 1 from public.bookings b
       where b.trip_id = trips.id
         and b.student_id = auth.uid()
         and b.status in ('accepted'::public.booking_status, 'completed'::public.booking_status)
    )
  );

drop policy if exists trips_driver_insert on public.trips;
create policy trips_driver_insert on public.trips
  for insert to authenticated
  with check (driver_id = auth.uid());

drop policy if exists trips_driver_update on public.trips;
create policy trips_driver_update on public.trips
  for update to authenticated
  using (driver_id = auth.uid())
  with check (driver_id = auth.uid());

drop policy if exists trips_admin_all on public.trips;
create policy trips_admin_all on public.trips
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- bookings ------------------------------------------------------------------
drop policy if exists bookings_student_select_own on public.bookings;
create policy bookings_student_select_own on public.bookings
  for select to authenticated
  using (student_id = auth.uid());

drop policy if exists bookings_driver_select_own on public.bookings;
create policy bookings_driver_select_own on public.bookings
  for select to authenticated
  using (driver_id = auth.uid());

drop policy if exists bookings_student_insert_pending on public.bookings;
create policy bookings_student_insert_pending on public.bookings
  for insert to authenticated
  with check (
    student_id = auth.uid()
    and status = 'pending_approval'::public.booking_status
  );

-- تحديث مباشر للحالة (الرفض فقط). القبول/الإلغاء عبر RPC للحفاظ على المقاعد والرحلة.
drop policy if exists bookings_driver_update_status on public.bookings;
create policy bookings_driver_update_status on public.bookings
  for update to authenticated
  using (driver_id = auth.uid() and status = 'pending_approval'::public.booking_status)
  with check (driver_id = auth.uid() and status = 'rejected'::public.booking_status);

drop policy if exists bookings_admin_all on public.bookings;
create policy bookings_admin_all on public.bookings
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());
-- تذكير: منح UPDATE(status) فقط يعني أن الإدارة تعدّل الحالة ضمن الصلاحية الممنوحة،
-- وأن باقي الأعمدة تُحدَّث من RPC / service_role.

-- booking_conditions --------------------------------------------------------
drop policy if exists booking_conditions_participants_select on public.booking_conditions;
create policy booking_conditions_participants_select on public.booking_conditions
  for select to authenticated
  using (
    exists (
      select 1 from public.bookings b
       where b.id = booking_conditions.booking_id
         and (b.student_id = auth.uid() or b.driver_id = auth.uid())
    )
  );

drop policy if exists booking_conditions_student_insert_pending on public.booking_conditions;
create policy booking_conditions_student_insert_pending on public.booking_conditions
  for insert to authenticated
  with check (
    exists (
      select 1 from public.bookings b
       where b.id = booking_conditions.booking_id
         and b.student_id = auth.uid()
         and b.status = 'pending_approval'::public.booking_status
    )
  );

drop policy if exists booking_conditions_admin_all on public.booking_conditions;
create policy booking_conditions_admin_all on public.booking_conditions
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- ratings -------------------------------------------------------------------
drop policy if exists ratings_public_select on public.ratings;
create policy ratings_public_select on public.ratings
  for select to anon, authenticated
  using (true);

drop policy if exists ratings_student_insert_completed on public.ratings;
create policy ratings_student_insert_completed on public.ratings
  for insert to authenticated
  with check (
    student_id = auth.uid()
    and exists (
      select 1 from public.bookings b
       where b.id = ratings.booking_id
         and b.student_id = auth.uid()
         and b.driver_id = ratings.driver_id
         and b.status = 'completed'::public.booking_status
    )
  );
-- unique (booking_id, student_id) يمنع التقييم المزدوج.

drop policy if exists ratings_admin_all on public.ratings;
create policy ratings_admin_all on public.ratings
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- messages ------------------------------------------------------------------
-- لا توجد سياسات UPDATE أو DELETE: المحادثات محفوظة وغير قابلة للحذف.
drop policy if exists messages_participants_select on public.messages;
create policy messages_participants_select on public.messages
  for select to authenticated
  using (
    auth.uid() in (sender_id, recipient_id)
    or (
      public.is_admin()
      and exists (
        select 1 from public.bookings b
         where b.id = messages.booking_id and b.admin_access_granted
      )
    )
  );

drop policy if exists messages_participant_insert on public.messages;
create policy messages_participant_insert on public.messages
  for insert to authenticated
  with check (
    auth.uid() = sender_id
    and exists (
      select 1 from public.bookings b
       where b.id = messages.booking_id
         and (b.student_id = auth.uid() or b.driver_id = auth.uid())
    )
  );

revoke all on public.messages from anon, authenticated;
grant select, insert on public.messages to authenticated;

-- منح صلاحية المشرف يتم عبر RPC مقفول بـ student_id = auth.uid()، لا عبر UPDATE مباشر.

-- driver_warnings ------------------------------------------------------------
drop policy if exists driver_warnings_owner_or_admin_select on public.driver_warnings;
create policy driver_warnings_owner_or_admin_select on public.driver_warnings
  for select to authenticated
  using (driver_id = auth.uid() or public.is_admin());

drop policy if exists driver_warnings_owner_acknowledge on public.driver_warnings;
create policy driver_warnings_owner_acknowledge on public.driver_warnings
  for update to authenticated
  using (driver_id = auth.uid())
  with check (driver_id = auth.uid());

-- driver_reports -------------------------------------------------------------
drop policy if exists driver_reports_owner_or_admin_select on public.driver_reports;
create policy driver_reports_owner_or_admin_select on public.driver_reports
  for select to authenticated
  using (driver_id = auth.uid() or public.is_admin());

-- ---------------------------------------------------------------------------
-- 8. Storage buckets + policies
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'private-docs', 'private-docs', false, 8388608,
  array['image/jpeg', 'image/png', 'image/webp', 'application/pdf']::text[]
)
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'vehicle-photos', 'vehicle-photos', true, 8388608,
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif']::text[]
)
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- private-docs: المجلد الأول في المسار هو معرّف المالك (auth.uid()).
drop policy if exists private_docs_owner_select on storage.objects;
create policy private_docs_owner_select on storage.objects
  for select to authenticated
  using (
    bucket_id = 'private-docs'
    and split_part(name, '/', 1) = auth.uid()::text
  );

drop policy if exists private_docs_admin_select on storage.objects;
create policy private_docs_admin_select on storage.objects
  for select to authenticated
  using (bucket_id = 'private-docs' and public.is_admin());

drop policy if exists private_docs_owner_insert on storage.objects;
create policy private_docs_owner_insert on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'private-docs'
    and split_part(name, '/', 1) = auth.uid()::text
  );

-- vehicle-photos: قراءة عامة، كتابة للمالك فقط.
drop policy if exists vehicle_photos_public_select on storage.objects;
create policy vehicle_photos_public_select on storage.objects
  for select to anon, authenticated
  using (bucket_id = 'vehicle-photos');

drop policy if exists vehicle_photos_owner_insert on storage.objects;
create policy vehicle_photos_owner_insert on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'vehicle-photos'
    and split_part(name, '/', 1) = auth.uid()::text
  );

drop policy if exists vehicle_photos_owner_update on storage.objects;
create policy vehicle_photos_owner_update on storage.objects
  for update to authenticated
  using (
    bucket_id = 'vehicle-photos'
    and split_part(name, '/', 1) = auth.uid()::text
  )
  with check (
    bucket_id = 'vehicle-photos'
    and split_part(name, '/', 1) = auth.uid()::text
  );

drop policy if exists vehicle_photos_owner_delete on storage.objects;
create policy vehicle_photos_owner_delete on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'vehicle-photos'
    and split_part(name, '/', 1) = auth.uid()::text
  );

-- معاينة المستندات الخاصة من قِبل الإدارة: أنشئ رابطاً موقّعاً قصير الأمد من الخادم
-- باستخدام storage.createSignedUrl مع service_role. لا تجعل الجرة عامة.

-- ---------------------------------------------------------------------------
-- 9. Realtime publication (idempotent)
-- ---------------------------------------------------------------------------
do $$
declare
  v_table text;
begin
  foreach v_table in array array[
    'driver_locations', 'bookings', 'trips', 'driver_profiles', 'messages',
    'ratings', 'driver_warnings', 'driver_reports'
  ] loop
    if not exists (
      select 1 from pg_publication_tables
       where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = v_table
    ) then
      execute format('alter publication supabase_realtime add table public.%I', v_table);
    end if;
  end loop;
end $$;

-- نهاية المخطط.
