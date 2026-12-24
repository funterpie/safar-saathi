-- stops placed by interpolation between reliable neighbours (the geocoder could not find them) are flagged. Already applied.
alter table public.stops add column estimated boolean not null default false;
-- admin_import_routes now reads "estimated" per stop (see 0011 for the rest of the function)
