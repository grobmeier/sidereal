"""Compute the independent reference values used in test/sky.test.js with PyEphem 4.2.1."""
import math

import ephem


for city, lat, lon in [
    ('Munich', '48.13743', '11.57549'),
    ('Sydney', '-33.86785', '151.20732'),
]:
    observer = ephem.Observer()
    observer.lat, observer.lon = lat, lon
    observer.date = '2026/12/20 21:00:00'  # UTC
    observer.pressure = 0  # Geometric positions without atmospheric refraction.
    observer.elevation = 0
    print(city, 'altitude and azimuth in degrees')
    for name in ['Betelgeuse', 'Sirius', 'Polaris', 'Acrux', 'Moon', 'Jupiter']:
        obj = getattr(ephem, name)() if name in ('Moon', 'Jupiter') else ephem.star(name)
        obj.compute(observer)
        print(f'{name:12} {math.degrees(obj.alt):10.5f} {math.degrees(obj.az):10.5f}')
    print('Sirius rise UTC', observer.next_rising(ephem.star('Sirius')))
    print('Sirius set UTC', observer.next_setting(ephem.star('Sirius')))
    observer.horizon = '-0:34'  # Standard refraction for the upper limb of the Sun.
    print('Previous sunset UTC', observer.previous_setting(ephem.Sun()))
    print('Next sunrise UTC', observer.next_rising(ephem.Sun()))
