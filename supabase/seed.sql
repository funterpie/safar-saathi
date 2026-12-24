-- Demo seed: real Karachi route/stop NAMES from Think Transportation's Karachi Bus Route Map (KHI-MAP-08, credit them).
-- COORDINATES ARE APPROXIMATE. Check each stop on a real map before the demo and fix any that are off.
-- Demo buses have capacity 10 so the 90% dispatch alert triggers after 9 riders.

insert into public.routes (code, name, color) values
  ('R10', 'Numaish - Ibrahim Hyderi', '#eab308'),
  ('GL',  'BRT Green Line (Power House - Nazimabad)', '#16a34a');

with r as (select id from public.routes where code = 'R10')
insert into public.stops (route_id, name, lat, lng, seq)
select r.id, s.name, s.lat, s.lng, s.seq from r, (values
  ('Numaish Chowrangi',     24.8727, 67.0336, 1),
  ('Metropole',             24.8523, 67.0213, 2),
  ('Frere Hall',            24.8446, 67.0330, 3),
  ('Teen Talwar',           24.8272, 67.0338, 4),
  ('Do Talwar',             24.8215, 67.0360, 5),
  ('Abdullah Shah Ghazi',   24.8128, 67.0345, 6),
  ('Dolmen Mall Clifton',   24.8099, 67.0295, 7),
  ('Masjid-e-Ayesha',       24.8290, 67.0620, 8)
) as s(name, lat, lng, seq);

with r as (select id from public.routes where code = 'GL')
insert into public.stops (route_id, name, lat, lng, seq)
select r.id, s.name, s.lat, s.lng, s.seq from r, (values
  ('Power House Chowrangi', 24.9710, 67.0526, 1),
  ('Sakhi Hasan Chowrangi', 24.9423, 67.0416, 2),
  ('Five Star Chowrangi',   24.9326, 67.0378, 3),
  ('Hyderi Market',         24.9385, 67.0300, 4),
  ('KDA Chowrangi',         24.9290, 67.0340, 5),
  ('Board Office',          24.9203, 67.0386, 6),
  ('Nazimabad No. 7',       24.9150, 67.0290, 7),
  ('Nazimabad No. 6',       24.9120, 67.0300, 8),
  ('Annu Bhai Park',        24.9100, 67.0320, 9),
  ('Nazimabad No. 1',       24.9105, 67.0309, 10),
  ('Guru Mandir',           24.8780, 67.0270, 11)
) as s(name, lat, lng, seq);

insert into public.buses (number, route_id, capacity, status)
select b.number, r.id, b.capacity, 'idle' from public.routes r join (values
  ('R10', 'PBS-1001', 10),
  ('R10', 'PBS-1002', 40),
  ('GL',  'GL-2001',  10),
  ('GL',  'GL-2002',  40)
) as b(code, number, capacity) on b.code = r.code;

-- planned stop times: first stop 08:00, then +6 minutes per stop
insert into public.bus_stop_times (bus_id, stop_id, planned_time)
select b.id, s.id, time '08:00' + (s.seq - 1) * interval '6 minutes'
from public.buses b join public.stops s on s.route_id = b.route_id;

-- ------------------------------------------------------------------
-- AFTER creating demo users in Supabase Auth (Dashboard > Authentication > Users), set their roles.
-- Roles are never taken from client metadata. Replace the emails with yours.
--
-- update public.profiles set role = 'manager'   where id = (select id from auth.users where email = 'manager@demo.test');
-- update public.profiles set role = 'conductor' where id = (select id from auth.users where email = 'conductor@demo.test');
-- update public.profiles set role = 'driver'    where id = (select id from auth.users where email = 'driver@demo.test');
-- update public.profiles set points = 10        where id = (select id from auth.users where email = 'passenger@demo.test');
-- ------------------------------------------------------------------
