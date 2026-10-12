-- =====================================================================
--  DIU CertChain — Blockchain-Based Academic Certificate Verification
--  Supabase (PostgreSQL) schema  — version 2
--
--  HOW TO RUN: Supabase Dashboard → SQL Editor → New query → paste this
--  whole file → Run.  Safe to re-run.
--
--  This version REPLACES the first schema. Section 0 removes the old
--  tables (institutions, profiles, certificates, …) if they exist.
--
--  Security model
--   * Row Level Security is ON for every table and NO policy is created
--     for the `anon` or `authenticated` roles. The browser therefore can
--     NOT read or write any table directly — only the Node.js backend,
--     which uses the service-role key, can. Supabase is used by the
--     browser for authentication only.
--   * A trigger on auth.users rejects sign-ups whose e-mail is not on an
--     allowed university domain (default: diu.edu.bd).
-- =====================================================================

-- ------------------------------------------------ 0. remove old schema
drop trigger if exists on_auth_user_created on auth.users;
drop trigger if exists on_auth_user_validate on auth.users;
drop table if exists public.verification_logs  cascade;
drop table if exists public.notifications      cascade;
drop table if exists public.audit_logs         cascade;
drop table if exists public.certificate_requests cascade;
drop table if exists public.certificates       cascade;
drop table if exists public.profiles           cascade;
drop table if exists public.institutions       cascade;
drop table if exists public.departments        cascade;
drop table if exists public.app_settings       cascade;
drop function if exists public.handle_new_user() cascade;
drop function if exists public.validate_new_user() cascade;
drop function if exists public.app_role() cascade;
drop function if exists public.app_institution() cascade;
drop function if exists public.app_email() cascade;
drop function if exists public.protect_profile_fields() cascade;
drop function if exists public.protect_certificate_fields() cascade;
drop function if exists public.notify_student() cascade;
drop function if exists public.public_certificate_info(bigint) cascade;
drop function if exists public.institution_for_wallet(text) cascade;
drop function if exists public.touch_updated_at() cascade;
drop type if exists public.user_role cascade;
drop type if exists public.cert_status cascade;
drop type if exists public.audit_event cascade;
drop type if exists public.verify_method cascade;
drop type if exists public.verify_result cascade;

create extension if not exists pgcrypto;

-- ------------------------------------------------------- 1. settings
create table public.app_settings (
  key    text primary key,
  value  text not null
);
-- Comma-separated list of e-mail domains allowed to register.
insert into public.app_settings (key, value) values ('allowed_email_domains', 'diu.edu.bd');

-- ----------------------------------------------------- 2. departments
-- Daffodil International University — faculties and departments
-- (source: daffodilvarsity.edu.bd "Faculties and Departments").
-- `degree` is printed on the certificate; edit it here if your
-- department's official degree title differs.
-- `majors` is the list of major areas offered (empty = free text).
create table public.departments (
  code     text primary key,
  name     text not null unique,
  faculty  text not null,
  degree   text not null,
  majors   text[] not null default '{}',
  active   boolean not null default true,
  sort     int not null default 100
);

insert into public.departments (code, name, faculty, degree, majors, sort) values
-- Faculty of Engineering
('EEE',  'Electrical & Electronic Engineering',         'Faculty of Engineering', 'Bachelor of Science in Electrical and Electronic Engineering', '{}', 10),
('CE',   'Civil Engineering',                           'Faculty of Engineering', 'Bachelor of Science in Civil Engineering', '{}', 11),
('ICE',  'Information and Communication Engineering',   'Faculty of Engineering', 'Bachelor of Science in Information and Communication Engineering', '{}', 12),
('TE',   'Textile Engineering',                         'Faculty of Engineering', 'Bachelor of Science in Textile Engineering', '{}', 13),
('ARCH', 'Architecture',                                'Faculty of Engineering', 'Bachelor of Architecture', '{}', 14),
-- Faculty of Science and Information Technology
('CSE',  'Computer Science & Engineering',              'Faculty of Science and Information Technology', 'Bachelor of Science in Computer Science and Engineering', '{}', 20),
('SWE',  'Software Engineering',                        'Faculty of Science and Information Technology', 'Bachelor of Science in Software Engineering', '{"Cyber Security","Data Science","Robotics and Embedded Systems"}', 21),
('CIS',  'Computing & Information System',              'Faculty of Science and Information Technology', 'Bachelor of Science in Computing and Information System', '{}', 22),
('MCT',  'Multimedia & Creative Technology',            'Faculty of Science and Information Technology', 'Bachelor of Science in Multimedia and Creative Technology', '{}', 23),
('ITM',  'Information Technology and Management',       'Faculty of Science and Information Technology', 'Bachelor of Science in Information Technology and Management', '{}', 24),
('ESDM', 'Environmental Science and Disaster Management','Faculty of Science and Information Technology', 'Bachelor of Science in Environmental Science and Disaster Management', '{}', 25),
('PESS', 'Physical Education & Sports Science',         'Faculty of Science and Information Technology', 'Bachelor of Science in Physical Education and Sports Science', '{}', 26),
-- Faculty of Business and Entrepreneurship
('BBA',  'Business Administration',                     'Faculty of Business and Entrepreneurship', 'Bachelor of Business Administration', '{}', 30),
('MGT',  'Management',                                  'Faculty of Business and Entrepreneurship', 'Bachelor''s Degree in Management', '{}', 31),
('RE',   'Real Estate',                                 'Faculty of Business and Entrepreneurship', 'Bachelor''s Degree in Real Estate', '{}', 32),
('THM',  'Tourism & Hospitality Management',            'Faculty of Business and Entrepreneurship', 'Bachelor''s Degree in Tourism and Hospitality Management', '{}', 33),
('IE',   'Innovation & Entrepreneurship',               'Faculty of Business and Entrepreneurship', 'Bachelor''s Degree in Innovation and Entrepreneurship', '{}', 34),
('FB',   'Finance and Banking',                         'Faculty of Business and Entrepreneurship', 'Bachelor''s Degree in Finance and Banking', '{}', 35),
('ACC',  'Accounting',                                  'Faculty of Business and Entrepreneurship', 'Bachelor''s Degree in Accounting', '{}', 36),
('MKT',  'Marketing',                                   'Faculty of Business and Entrepreneurship', 'Bachelor''s Degree in Marketing', '{}', 37),
-- Faculty of Health and Life Sciences
('PHARM','Pharmacy',                                    'Faculty of Health and Life Sciences', 'Bachelor of Pharmacy', '{}', 40),
('PH',   'Public Health',                               'Faculty of Health and Life Sciences', 'Bachelor''s Degree in Public Health', '{}', 41),
('NFE',  'Nutrition & Food Engineering',                'Faculty of Health and Life Sciences', 'Bachelor of Science in Nutrition and Food Engineering', '{}', 42),
('AGS',  'Agricultural Science',                        'Faculty of Health and Life Sciences', 'Bachelor of Science in Agricultural Science', '{}', 43),
('GEB',  'Genetic Engineering and Biotechnology',       'Faculty of Health and Life Sciences', 'Bachelor of Science in Genetic Engineering and Biotechnology', '{}', 44),
-- Faculty of Humanities and Social Sciences
('ENG',  'English',                                     'Faculty of Humanities and Social Sciences', 'Bachelor of Arts (Honours) in English', '{}', 50),
('LAW',  'Law',                                         'Faculty of Humanities and Social Sciences', 'Bachelor of Laws (Honours)', '{}', 51),
('JMC',  'Journalism & Mass Communication',             'Faculty of Humanities and Social Sciences', 'Bachelor''s Degree in Journalism and Mass Communication', '{}', 52),
('DS',   'Development Studies',                         'Faculty of Humanities and Social Sciences', 'Bachelor''s Degree in Development Studies', '{}', 53),
('ISLM', 'Information Science and Library Management',  'Faculty of Humanities and Social Sciences', 'Bachelor''s Degree in Information Science and Library Management', '{}', 54);

-- --------------------------------------------------------- 3. profiles
create table public.profiles (
  id               uuid primary key references auth.users(id) on delete cascade,
  email            text not null unique,
  full_name        text not null default '',
  student_id       text,
  department_code  text references public.departments(code),
  major_type       text check (major_type in ('MAJOR', 'NON_MAJOR')),
  major_area       text,
  role             text not null default 'student' check (role in ('student', 'admin')),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
create unique index profiles_student_id_uq on public.profiles (lower(student_id)) where student_id is not null;

-- ----------------------------------------------- 4. certificate requests
--  NEW    = first application for a certificate ("Apply")
--  MODIFY = correction of an issued certificate ("Issue / Report")
create table public.certificate_requests (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references public.profiles(id) on delete cascade,
  type            text not null check (type in ('NEW', 'MODIFY')),
  status          text not null default 'PENDING' check (status in ('PENDING', 'APPROVED', 'REJECTED')),
  data            jsonb not null,          -- requested values
  previous        jsonb,                   -- values on the current certificate (MODIFY)
  fields          text[] not null default '{}',  -- fields being changed (MODIFY)
  reason          text,                    -- student's explanation
  admin_note      text,
  certificate_id  uuid,                    -- certificate produced on approval
  reviewed_by     uuid references public.profiles(id),
  reviewed_at     timestamptz,
  created_at      timestamptz not null default now()
);
-- At most one pending request of each type per student
create unique index requests_one_pending_uq on public.certificate_requests (user_id, type) where status = 'PENDING';
create index requests_status_idx on public.certificate_requests (type, status, created_at desc);

-- ------------------------------------------------------- 5. certificates
create table public.certificates (
  id                uuid primary key default gen_random_uuid(),
  cert_no           bigint not null unique,      -- ID on the blockchain
  user_id           uuid not null references public.profiles(id) on delete restrict,
  request_id        uuid references public.certificate_requests(id),
  full_name         text not null,
  student_id        text not null,
  department_code   text not null references public.departments(code),
  department_name   text not null,
  faculty           text not null,
  degree            text not null,
  major_type        text not null check (major_type in ('MAJOR', 'NON_MAJOR')),
  major_area        text,
  cgpa              numeric(3, 2) not null check (cgpa >= 0 and cgpa <= 4),
  ipfs_cid          text not null,
  file_hash         text not null unique,
  file_size         int,
  tx_hash           text not null,
  block_number      bigint,
  gas_used          bigint,
  chain_id          bigint,
  status            text not null default 'VALID' check (status in ('VALID', 'REVOKED', 'SUPERSEDED')),
  previous_cert_no  bigint references public.certificates(cert_no),
  next_cert_no      bigint,
  visible           boolean not null default true,   -- "Resolution" status ON / OFF
  issued_at         timestamptz not null default now(),
  revoked_at        timestamptz,
  revoke_reason     text,
  created_at        timestamptz not null default now()
);
create index certificates_user_idx on public.certificates (user_id, status);
alter table public.certificate_requests
  add constraint requests_certificate_fk foreign key (certificate_id) references public.certificates(id);

-- ------------------------------------------------------ 6. notifications
create table public.notifications (
  id          bigserial primary key,
  user_id     uuid not null references public.profiles(id) on delete cascade,
  title       text not null,
  message     text not null,
  link        text,
  is_read     boolean not null default false,
  created_at  timestamptz not null default now()
);
create index notifications_user_idx on public.notifications (user_id, created_at desc);

-- ----------------------------------------------------- 7. audit & logs
create table public.audit_logs (
  id          bigserial primary key,
  actor_id    uuid references public.profiles(id) on delete set null,
  action      text not null,
  entity      text not null,
  entity_id   text,
  details     jsonb not null default '{}'::jsonb,
  ip          text,
  created_at  timestamptz not null default now()
);
create index audit_logs_created_idx on public.audit_logs (created_at desc);

create table public.verification_logs (
  id          bigserial primary key,
  cert_no     bigint,
  method      text not null check (method in ('ID', 'QR', 'FILE')),
  result      text not null,
  ip_hash     text,
  created_at  timestamptz not null default now()
);

-- -------------------------------------------------------- 8. functions
create function public.touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at := now(); return new; end $$;
create trigger profiles_touch before update on public.profiles
  for each row execute function public.touch_updated_at();

-- Reject sign-ups that do not use a university e-mail address.
-- Accounts created by the backend with app_metadata.role = 'admin' are allowed.
create function public.validate_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  domains text[];
  dom text := lower(split_part(coalesce(new.email, ''), '@', 2));
begin
  if coalesce(new.raw_app_meta_data ->> 'role', '') = 'admin' then
    return new;
  end if;
  select string_to_array(replace(lower(value), ' ', ''), ',') into domains
    from public.app_settings where key = 'allowed_email_domains';
  if domains is null or not (dom = any (domains)) then
    raise exception 'Registration is only allowed with a university e-mail address (%).', array_to_string(domains, ', ')
      using errcode = 'P0001';
  end if;
  return new;
end $$;

create trigger on_auth_user_validate
  before insert on auth.users
  for each row execute function public.validate_new_user();

-- Create the profile from sign-up metadata (values are re-validated by the backend).
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  dept text := upper(left(coalesce(meta ->> 'department_code', ''), 10));
  mt   text := upper(coalesce(meta ->> 'major_type', ''));
begin
  insert into public.profiles (id, email, full_name, student_id, department_code, major_type, major_area, role)
  values (
    new.id,
    lower(new.email),
    left(trim(coalesce(meta ->> 'full_name', '')), 120),
    nullif(left(trim(coalesce(meta ->> 'student_id', '')), 20), ''),
    case when exists (select 1 from public.departments d where d.code = dept) then dept end,
    case when mt in ('MAJOR', 'NON_MAJOR') then mt end,
    case when mt = 'MAJOR' then nullif(left(trim(coalesce(meta ->> 'major_area', '')), 80), '') end,
    case when coalesce(new.raw_app_meta_data ->> 'role', '') = 'admin' then 'admin' else 'student' end
  )
  on conflict (id) do nothing;
  return new;
exception when unique_violation then
  -- duplicate student ID: create the profile without it; the student can fix it later
  insert into public.profiles (id, email, full_name, role)
  values (new.id, lower(new.email), left(trim(coalesce(meta ->> 'full_name', '')), 120), 'student')
  on conflict (id) do nothing;
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------- 9. row level security
alter table public.app_settings         enable row level security;
alter table public.departments          enable row level security;
alter table public.profiles             enable row level security;
alter table public.certificate_requests enable row level security;
alter table public.certificates         enable row level security;
alter table public.notifications        enable row level security;
alter table public.audit_logs           enable row level security;
alter table public.verification_logs    enable row level security;

-- No policies on purpose: anon / authenticated get nothing.
revoke all on all tables    in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
revoke all on all functions in schema public from anon, authenticated;
grant usage on schema public to service_role;
grant all on all tables    in schema public to service_role;
grant all on all sequences in schema public to service_role;

-- =====================================================================
--  Create the first administrator from the backend folder:
--      npm run create-admin -- admin@example.com "StrongPassword123!"
-- =====================================================================
