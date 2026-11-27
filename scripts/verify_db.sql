select
  (select count(*) from brands) as brands,
  (select count(*) from regions) as regions,
  (select count(*) from provinces) as provinces,
  (select count(*) from cities) as cities,
  (select name from cities where code = '137606000') as pateros,
  (select display_name from regions where code = '130000000') as ncr,
  (select count(*) from cities where region_code = '130000000') as ncr_cities,
  (select id from storage.buckets where id = 'listing-photos') as bucket;
