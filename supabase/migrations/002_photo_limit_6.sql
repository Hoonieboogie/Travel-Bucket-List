-- Update photo limit trigger from 5 to 6
create or replace function public.check_photo_limit()
returns trigger as $$
begin
  if (select count(*) from public.photos where place_id = new.place_id) >= 6 then
    raise exception 'Maximum 6 photos per place';
  end if;
  return new;
end;
$$ language plpgsql;
