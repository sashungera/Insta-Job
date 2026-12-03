-- =====================================================================
-- instajob-bg: database setup (Supabase / PostgreSQL)
--
-- This file DESCRIBES the database as it is now (after the December
-- 2026 security fixes). It is a record and a rebuild script.
--
-- DO NOT run it on the live project: the tables already exist and it
-- would fail. Use it only to:
--   * see how the database is set up,
--   * rebuild everything in a NEW, empty Supabase project.
--
-- Employer accounts are created by hand (see EMPLOYER_ONBOARDING).
-- Sign-up on the site always creates a normal job seeker (role 'user').
-- =====================================================================


-- ---------------------------------------------------------------------
-- 1. TABLES
-- ---------------------------------------------------------------------

-- One row per account (teens and companies). Created automatically
-- by the trigger handle_new_user when someone signs up.
create table public.profiles (
  id           uuid primary key references auth.users (id) on delete cascade,
  role         text not null default 'user',
  full_name    text,
  company_name text,
  city         text,
  verified     boolean not null default false,
  created_at   timestamptz not null default now(),
  school       text,
  skills       text,
  experience   text,
  about        text,
  constraint profiles_role_check         check (role = any (array['user', 'employer'])),
  constraint profiles_full_name_check    check (char_length(full_name) <= 80),
  constraint profiles_city_check         check (char_length(city) <= 40),
  constraint profiles_company_name_check check (char_length(company_name) <= 100),
  constraint profiles_school_check       check (char_length(school) <= 100),
  constraint profiles_skills_check       check (char_length(skills) <= 200),
  constraint profiles_experience_check   check (char_length(experience) <= 300),
  constraint profiles_about_check        check (char_length(about) <= 300)
);

-- Public details of a verified company (shown on job pages).
create table public.companies (
  id      uuid primary key references public.profiles (id) on delete cascade,
  about   text,
  address text,
  website text,
  phone   text,
  constraint companies_about_check   check (char_length(about) <= 600),
  constraint companies_address_check check (char_length(address) <= 120),
  constraint companies_phone_check   check (
    char_length(phone) >= 5 and char_length(phone) <= 30 and phone ~ '^[0-9+() -]+$'
  ),
  constraint companies_website_check check (
    char_length(website) <= 100 and website ~* '^https?://'
  )
);

create table public.jobs (
  id           uuid primary key default gen_random_uuid(),
  employer_id  uuid not null references public.profiles (id) on delete cascade,
  company_name text not null,
  title        text not null,
  role         text not null,
  city         text not null,
  type         text not null,
  days         text[] not null,
  start_hour   integer not null,
  end_hour     integer not null,
  pay          text not null,
  hours        text,
  description  text,
  active       boolean not null default true,
  created_at   timestamptz not null default now(),
  constraint jobs_title_check       check (char_length(title) >= 3 and char_length(title) <= 80),
  constraint jobs_role_check        check (role = any (array['waiter', 'cook', 'loader', 'barista', 'shop', 'other'])),
  constraint jobs_city_check        check (city = any (array['Sofia', 'Plovdiv', 'Varna', 'Burgas'])),
  constraint jobs_type_check        check (type = any (array['part-time', 'one-day', 'seasonal'])),
  constraint jobs_days_check        check (
    cardinality(days) >= 1 and cardinality(days) <= 7
    and days <@ array['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun']
  ),
  constraint jobs_start_hour_check  check (start_hour >= 6 and start_hour <= 21),
  constraint jobs_end_hour_check    check (end_hour >= 7 and end_hour <= 22),
  constraint jobs_check             check (end_hour > start_hour),
  constraint jobs_pay_check         check (char_length(pay) >= 1 and char_length(pay) <= 40),
  constraint jobs_hours_check       check (char_length(hours) <= 40),
  constraint jobs_description_check check (char_length(description) <= 500)
);

create table public.applications (
  id           uuid primary key default gen_random_uuid(),
  job_id       uuid not null references public.jobs (id) on delete cascade,
  applicant_id uuid not null references public.profiles (id) on delete cascade,
  message      text,
  contact      text,
  status       text not null default 'new',
  created_at   timestamptz not null default now(),
  constraint applications_job_id_applicant_id_key unique (job_id, applicant_id),
  constraint applications_message_check check (char_length(message) <= 300),
  constraint applications_contact_check check (char_length(contact) <= 80),
  constraint applications_status_check  check (status = any (array['new', 'seen', 'accepted', 'rejected']))
);

-- Indexes (the primary keys and the unique constraint above have their own)
create index jobs_employer_id_idx         on public.jobs (employer_id);
create index jobs_active_created_idx      on public.jobs (created_at desc) where active;
create index applications_applicant_id_idx on public.applications (applicant_id);


-- ---------------------------------------------------------------------
-- 2. ROW LEVEL SECURITY (rules for who can see / change which row)
-- ---------------------------------------------------------------------
alter table public.profiles     enable row level security;
alter table public.companies    enable row level security;
alter table public.jobs         enable row level security;
alter table public.applications enable row level security;


-- ---------------------------------------------------------------------
-- 3. HELPER FUNCTIONS (used by the rules below)
--    All are SECURITY DEFINER with an empty search_path on purpose.
--    Always write table names with the "public." prefix inside them.
-- ---------------------------------------------------------------------

-- Is this user an approved company?
create or replace function public.is_verified_employer(uid uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = uid and role = 'employer' and verified = true
  );
$$;

-- Is this user a normal job seeker (teen)?
create or replace function public.is_job_seeker(uid uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles where id = uid and role = 'user'
  );
$$;

-- Is this job open for applications? (active, and its company is verified)
create or replace function public.job_is_active(jid uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.jobs j
    join public.profiles p on p.id = j.employer_id
    where j.id = jid
      and j.active = true
      and p.role = 'employer'
      and p.verified = true
  );
$$;

-- Does the logged-in user own this job?
create or replace function public.owns_job(jid uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.jobs where id = jid and employer_id = auth.uid()
  );
$$;

-- Did this teen apply to one of the logged-in company's jobs?
create or replace function public.employer_can_see_applicant(pid uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.applications a
    join public.jobs j on j.id = a.job_id
    where a.applicant_id = pid and j.employer_id = auth.uid()
  );
$$;


-- ---------------------------------------------------------------------
-- 4. TRIGGERS
-- ---------------------------------------------------------------------

-- On every new sign-up: create the profile. The role is ALWAYS 'user'.
-- (Companies are made by hand: see EMPLOYER_ONBOARDING.)
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, role, full_name, city)
  values (
    new.id,
    'user',
    nullif(left(new.raw_user_meta_data->>'full_name', 80), ''),
    nullif(left(new.raw_user_meta_data->>'city', 40), '')
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- When a company posts a job: the server (not the browser) decides
-- who owns it and which company name is shown.
create or replace function public.set_job_owner()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.employer_id := auth.uid();
  select coalesce(company_name, 'Company') into new.company_name
  from public.profiles where id = auth.uid();
  return new;
end;
$$;

create trigger set_job_owner_trg
  before insert on public.jobs
  for each row execute function public.set_job_owner();


-- ---------------------------------------------------------------------
-- 5. POLICIES (the actual rules)
-- ---------------------------------------------------------------------

-- profiles ------------------------------------------------------------
create policy "read own profile" on public.profiles
  for select to public
  using (auth.uid() = id);

create policy "employer reads applicant profiles" on public.profiles
  for select to authenticated
  using (public.employer_can_see_applicant(id));

create policy "update own profile" on public.profiles
  for update to public
  using (auth.uid() = id)
  with check (auth.uid() = id);
-- Which columns may be changed is limited in section 6 (role and
-- verified can NOT be changed by users).

-- companies -----------------------------------------------------------
create policy "read company info" on public.companies
  for select to anon, authenticated
  using (public.is_verified_employer(id));

create policy "employer inserts own company" on public.companies
  for insert to authenticated
  with check (id = auth.uid() and public.is_verified_employer(auth.uid()));

create policy "employer updates own company" on public.companies
  for update to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

-- jobs ----------------------------------------------------------------
-- Visitors see only active jobs of verified companies.
create policy "read active jobs" on public.jobs
  for select to anon, authenticated
  using (active = true and public.is_verified_employer(employer_id));

create policy "employer reads own jobs" on public.jobs
  for select to authenticated
  using (employer_id = auth.uid());

create policy "verified employers insert jobs" on public.jobs
  for insert to authenticated
  with check (employer_id = auth.uid() and public.is_verified_employer(auth.uid()));

create policy "employer updates own jobs" on public.jobs
  for update to authenticated
  using (employer_id = auth.uid() and public.is_verified_employer(auth.uid()))
  with check (employer_id = auth.uid() and public.is_verified_employer(auth.uid()));

create policy "employer deletes own jobs" on public.jobs
  for delete to authenticated
  using (employer_id = auth.uid());

-- applications --------------------------------------------------------
create policy "teen applies" on public.applications
  for insert to authenticated
  with check (
    applicant_id = auth.uid()
    and public.is_job_seeker(auth.uid())
    and public.job_is_active(job_id)
  );

create policy "teen reads own applications" on public.applications
  for select to authenticated
  using (applicant_id = auth.uid());

create policy "teen withdraws" on public.applications
  for delete to authenticated
  using (applicant_id = auth.uid());

create policy "employer reads applications to own jobs" on public.applications
  for select to authenticated
  using (public.owns_job(job_id));

create policy "employer sets status" on public.applications
  for update to authenticated
  using (public.owns_job(job_id))
  with check (public.owns_job(job_id));


-- ---------------------------------------------------------------------
-- 6. PERMISSIONS (what each kind of visitor may do at all)
--    anon          = visitors who are not logged in
--    authenticated = logged-in users
--    Changes are limited to specific columns on purpose.
-- ---------------------------------------------------------------------
revoke all on public.profiles, public.companies, public.jobs, public.applications
  from anon, authenticated;

-- Reading
grant select on public.jobs, public.companies to anon;
grant select on public.profiles, public.companies, public.jobs, public.applications to authenticated;

-- profiles: users may change only these columns (NOT role / verified / company_name)
grant update (full_name, city, school, skills, experience, about)
  on public.profiles to authenticated;

-- companies
grant insert (id, about, address, website, phone) on public.companies to authenticated;
grant update (about, address, website, phone)     on public.companies to authenticated;

-- jobs (employer_id and company_name are set by the trigger; they cannot be edited)
grant insert, delete on public.jobs to authenticated;
grant update (title, role, city, type, days, start_hour, end_hour, pay, hours, description, active)
  on public.jobs to authenticated;

-- applications
grant insert (job_id, applicant_id, message, contact) on public.applications to authenticated;
grant update (status)                                 on public.applications to authenticated;
grant delete on public.applications to authenticated;