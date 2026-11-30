#!/usr/bin/env python3
"""Prenos letnih podatkov Eurostat za EU-27. Python 3.8+, brez dodatnih paketov.
Uporaba: python pridobi_eurostat.py [--start 2013 --end 2024 --out data]
"""
import argparse
import csv
import itertools
import json
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import urlencode
from urllib.request import urlopen

EU = 'AT BE BG HR CY CZ DK EE FI FR DE EL HU IE IT LV LT LU MT NL PL PT RO SK SI ES SE'.split()
BASE = 'https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/'
SOURCES = {
    'tps00014': {},
    'yth_demo_030': {'unit': 'AVG'},
    'ilc_lvho07a': {'unit': 'PC', 'age': 'Y15-29', 'sex': 'T', 'rskpovth': 'TOTAL'},
    'tipsho60': {'unit': 'PTIR_LT_AVG'},
}
FIELDS = {
    'marriage_age_male': ('tps00014', {'indic_de': 'MAGEMAR1'}),
    'marriage_age_female': ('tps00014', {'indic_de': 'FAGEMAR1'}),
    'leaving_home_age': ('yth_demo_030', {'sex': 'T'}),
    'leaving_home_age_male': ('yth_demo_030', {'sex': 'M'}),
    'leaving_home_age_female': ('yth_demo_030', {'sex': 'F'}),
    'housing_overburden_youth_pct': ('ilc_lvho07a', {}),
    'house_price_income_relative_index': ('tipsho60', {}),
}

def codes(dim):
    index = dim['category']['index']
    return sorted(index, key=index.get) if isinstance(index, dict) else index


def get_at(obj, i):
    if isinstance(obj, dict):
        return obj.get(str(i))
    return obj[i] if isinstance(obj, list) and i < len(obj) else None


def decode(payload):
    """JSON-stat: zadnja dimenzija se spreminja najhitreje."""
    dims = payload['id']
    categories = [codes(payload['dimension'][d]) for d in dims]
    if [len(c) for c in categories] != payload['size']:
        raise ValueError('Neskladne velikosti dimenzij.')
    for i, combo in enumerate(itertools.product(*categories)):
        yield (dict(zip(dims, combo)), get_at(payload['value'], i),
               get_at(payload.get('status', {}), i))


def fetch(dataset, filters, start, end):
    params = [('lang', 'EN'), ('freq', 'A'), ('sinceTimePeriod', start),
              ('untilTimePeriod', end)] + list(filters.items())
    params += [('geo', country) for country in EU]
    url = BASE + dataset + '?' + urlencode(params)
    with urlopen(url, timeout=90) as response:
        data = json.load(response)
    if 'value' not in data or 'id' not in data:
        raise RuntimeError(f'{dataset}: API ni vrnil podatkov JSON-stat: {str(data)[:500]}')
    return data, url


def select(payload, selectors, field):
    for dim, code in selectors.items():
        if dim not in payload['dimension'] or code not in codes(payload['dimension'][dim]):
            raise ValueError(f'{field}: manjkajoč filter {dim}={code}')
    out = {}
    for dims, value, flag in decode(payload):
        if any(dims.get(d) != c for d, c in selectors.items()):
            continue
        key = (dims['geo'], int(dims['time']))
        if key in out:
            raise ValueError(f'{field}: več vrednosti za {key}; preveri filtre.')
        out[key] = (value, flag)
    return out


def dump_json(path, data):
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2, allow_nan=False) + '\n', encoding='utf-8')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--start', type=int, default=2013)
    parser.add_argument('--end', type=int, default=2024)
    parser.add_argument('--out', type=Path, default=Path('data'))
    args = parser.parse_args()
    if args.start > args.end:
        parser.error('--start mora biti <= --end')
    out = args.out
    raw = out / 'raw'
    raw.mkdir(parents=True, exist_ok=True)
    payloads, sources = {}, {}
    for dataset, filters in SOURCES.items():
        print('Prenašam', dataset, flush=True)
        payload, url = fetch(dataset, filters, args.start, args.end)
        payloads[dataset] = payload
        dump_json(raw / (dataset + '.json'), payload)
        sources[dataset] = {'url': url, 'updated': payload.get('updated'), 'filters': filters}
    series = {field: select(payloads[dataset], selectors, field)
              for field, (dataset, selectors) in FIELDS.items()}
    names = payloads['yth_demo_030']['dimension']['geo']['category'].get('label', {})
    records = []
    for geo in sorted(EU):
        for year in range(args.start, args.end + 1):
            row = {'country_code': 'GR' if geo == 'EL' else geo,
                   'eurostat_geo': geo, 'country': names.get(geo, geo), 'year': year}
            for field, values in series.items():
                value, flag = values.get((geo, year), (None, None))
                row[field] = value
                row[field + '_flag'] = flag
            a, b = row['marriage_age_male'], row['marriage_age_female']
            row['marriage_age_sex_mean'] = round((a + b) / 2, 2) if a is not None and b is not None else None
            records.append(row)
    dump_json(out / 'eu_indicators.json', records)
    with (out / 'eu_indicators.csv').open('w', encoding='utf-8', newline='') as f:
        writer = csv.DictWriter(f, fieldnames=list(records[0]))
        writer.writeheader()
        writer.writerows(records)
    metrics = list(FIELDS) + ['marriage_age_sex_mean']
    coverage = {str(year): {field: sum(r[field] is not None for r in records if r['year'] == year)
                            for field in metrics} for year in range(args.start, args.end + 1)}
    dump_json(out / 'metadata.json', {
        'retrieved_utc': datetime.now(timezone.utc).isoformat(), 'sources': sources,
        'field_selectors': FIELDS, 'coverage_countries_per_year': coverage,
        'missing_values': 'JSON null / CSV empty; not zero',
        'flags': 'Original Eurostat observation status; null if no status',
        'marriage_age_sex_mean': 'Unweighted mean of male and female indicators, not official pooled mean.',
        'house_price_income_relative_index': '100 = long-term average price-to-income ratio for that country.',
        'country_codes': 'ISO alpha-2; eurostat_geo preserves EL for Greece.'})
    with (out / 'coverage.csv').open('w', encoding='utf-8', newline='') as f:
        writer = csv.DictWriter(f, fieldnames=['year'] + metrics)
        writer.writeheader()
        writer.writerows(dict(year=y, **v) for y, v in coverage.items())
    print(f'Končano: {len(records)} vrstic v {out.resolve()}')
    print('Preveri coverage.csv za število razpoložljivih držav (od 27) po letih.')

if __name__ == '__main__':
    main()
