"""Create EU-27 GeoJSON matching eu_indicators.json. Standard library only."""
import argparse
import json
from pathlib import Path
from urllib.request import urlopen

URL = 'https://gisco-services.ec.europa.eu/distribution/v2/countries/geojson/CNTR_RG_20M_2024_4326.geojson'
EU = set('AT BE BG HR CY CZ DK EE FI FR DE GR HU IE IT LV LT LU MT NL PL PT RO SK SI ES SE'.split())

def normalize(code):
    return 'GR' if code == 'EL' else code

def prepare(source, rows):
    countries = {r['country_code']: r['country'] for r in rows}
    if set(countries) != EU:
        raise ValueError('Statistical file does not contain exactly the expected EU-27 codes.')
    if source.get('type') != 'FeatureCollection':
        raise ValueError('Expected a GeoJSON FeatureCollection.')
    selected = {}
    for feature in source['features']:
        props = feature['properties']
        code = normalize(props.get('CNTR_ID'))
        if code not in countries:
            continue
        if code in selected:
            raise ValueError(f'Duplicate geographic feature: {code}')
        geom = feature.get('geometry') or {}
        if geom.get('type') not in ('Polygon', 'MultiPolygon') or not geom.get('coordinates'):
            raise ValueError(f'Invalid geometry: {code}')
        selected[code] = {**feature, 'properties': {**props, 'country_code': code, 'country': countries[code]}}
    if set(selected) != EU:
        raise ValueError(f'Missing geographic features: {sorted(EU - set(selected))}')
    return {'type': 'FeatureCollection', 'features': [selected[c] for c in sorted(selected)]}

def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('--data', type=Path, default=Path('C:\\Users\\Uporabnik\\Documents\\FAKS MAG\\IOI\\Projekt\\data\\eu_indicators.json'))
    p.add_argument('--source', type=Path, help='Use a previously downloaded GISCO GeoJSON instead of downloading.')
    p.add_argument('--output', type=Path, default=Path('C:\\Users\\Uporabnik\\Documents\\FAKS MAG\\IOI\\Projekt\\data\\europe.geojson'))
    args = p.parse_args()
    rows = json.loads(args.data.read_text(encoding='utf-8-sig'))
    if args.source:
        source = json.loads(args.source.read_text(encoding='utf-8-sig'))
    else:
        with urlopen(URL, timeout=60) as response:
            source = json.load(response)
    output = prepare(source, rows)
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(output, ensure_ascii=False, separators=(',', ':'), allow_nan=False), encoding='utf-8')
    print(f'{args.output}: {len(output["features"])} countries; all EU-27 codes match.')
    print('Map attribution: © EuroGeographics for the administrative boundaries; source: Eurostat/GISCO.')

if __name__ == '__main__':
    main()
