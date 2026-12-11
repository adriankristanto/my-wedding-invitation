alter table wedding.rsvps
add constraint rsvps_dietary_restrictions_length_check
check (dietary_restrictions is null or char_length(dietary_restrictions) <= 500);