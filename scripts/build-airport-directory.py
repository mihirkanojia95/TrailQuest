"""Build the bundled search index from public-domain OurAirports CSV downloads.
Usage: python3 scripts/build-airport-directory.py airports.csv countries.csv
Sources: https://ourairports.com/data/
"""
import csv, json, re, sys
from pathlib import Path
known = {'DEL':'Delhi','BOM':'Mumbai','BLR':'Bengaluru','GOI':'Goa','JAI':'Jaipur','KUU':'Kullu–Manali','SFO':'San Francisco','ORD':'Chicago','JFK':'New York','LAX':'Los Angeles','LHR':'London','LGW':'London','LCY':'London','STN':'London','LTN':'London','CDG':'Paris','ORY':'Paris','DXB':'Dubai','SIN':'Singapore','BKK':'Bangkok','DMK':'Bangkok','NRT':'Tokyo','HND':'Tokyo','HAN':'Hanoi','SGN':'Ho Chi Minh City','DAD':'Da Nang','CXR':'Nha Trang / Cam Ranh','PQC':'Phu Quoc','HPH':'Hai Phong','HUI':'Hue','EWR':'Newark / New York','ICN':'Seoul','GMP':'Seoul','KIX':'Osaka','ITM':'Osaka','PEK':'Beijing','PKX':'Beijing','PVG':'Shanghai','SHA':'Shanghai'}
with open(sys.argv[2],encoding='utf-8-sig',newline='') as f:
 countries={r['code']:[r['name'],r['keywords']] for r in csv.DictReader(f)}
with open(sys.argv[1],encoding='utf-8-sig',newline='') as f:
 rows=[]
 for r in csv.DictReader(f):
  code=r['iata_code']
  if not re.fullmatch(r'[A-Z]{3}',code or '') or r['type']=='closed':continue
  city=known.get(code) or r['municipality'] or r['name']
  # Keep alternate municipality and keywords searchable (e.g. Saigon, Bangalore).
  rows.append([code,city,r['name'],r['iso_country'],r['scheduled_service']=='yes',{'large_airport':3,'medium_airport':2,'small_airport':1}.get(r['type'],0),r['municipality'],r['keywords']])
rows.sort(key=lambda r:r[0])
assert len({r[0] for r in rows})==len(rows)
out=Path('public/airport-directory.json')
out.write_text(json.dumps({'source':'OurAirports public domain','countries':countries,'airports':rows},ensure_ascii=False,separators=(',',':')),encoding='utf-8')
print(len(rows),'airport records;',len(countries),'countries/territories;',out.stat().st_size,'bytes')
