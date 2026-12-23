import argparse
from collections import defaultdict
from math import hypot
from pathlib import Path
import re
import xml.etree.ElementTree as ET

token = re.compile(r'[MCLZ]|-?\d+(?:\.\d+)?')
path_re = re.compile(r'<path\b[^>]*?/\s*>', re.S)


def points_from(parts):
    numbers = iter(map(float, parts))
    return list(zip(numbers, numbers))


def flatten(outline):
    pts = []
    for command, numbers in re.findall(r'([MCLZ])([^MCLZ]*)', outline):
        controls = points_from(token.findall(numbers))
        if command in 'ML':
            pts.extend(controls)
        if command == 'C':
            for i in range(0, len(controls), 3):
                p0 = pts[-1]
                p1, p2, p3 = controls[i:i + 3]
                steps = max(3, min(12, round(sum(hypot(a[0] - b[0], a[1] - b[1]) for a, b in zip((p0, p1, p2), (p1, p2, p3))) / 3)))
                for step in range(1, steps + 1):
                    t = step / steps
                    u = 1 - t
                    pts.append(tuple(u**3*a + 3*u*u*t*b + 3*u*t*t*c + t**3*d for a, b, c, d in zip(p0, p1, p2, p3)))
    return pts


def reduce_line(pts, tolerance):
    if len(pts) <= 2:
        return pts
    x, y = pts[0]
    dx = pts[-1][0] - x
    dy = pts[-1][1] - y
    norm = dx*dx + dy*dy

    def distance(point):
        a, b = point[0] - x, point[1] - y
        t = min(1, max(0, (a*dx + b*dy) / norm)) if norm else 0
        return (a - t*dx)**2 + (b - t*dy)**2

    index = max(range(1, len(pts) - 1), key=lambda i: distance(pts[i]))
    if distance(pts[index]) <= tolerance*tolerance:
        return [pts[0], pts[-1]]
    return reduce_line(pts[:index + 1], tolerance)[:-1] + reduce_line(pts[index:], tolerance)


def point(pt, precision=0):
    return ' '.join(f'{v:.{precision}f}'.removesuffix('.0') for v in pt)


def simplified(d, tolerance, precision):
    result = []
    for outline in re.findall(r'M[^MZ]*Z', d):
        pts = flatten(outline)
        if len(pts) < 4:
            result.append(outline)
            continue
        if pts[-1] != pts[0]:
            pts.append(pts[0])
        reduced = reduce_line(pts, tolerance)[:-1]
        if len(reduced) < 3:
            result.append(outline)
            continue
        rounded = [point(p, precision) for p in reduced]
        # SVG implicitly treats subsequent coordinate pairs as line segments.
        output = 'M' + ' '.join(x for i, x in enumerate(rounded) if i == 0 or rounded[i-1] != x) + 'Z'
        result.append(min((outline, output), key=len))
    return '\n' + '\n'.join('      ' + d for d in result)


def geometry(tag):
    return re.search(r'\bd="([^"]+)"', tag, re.S)


def composed(parts):
    lines = [''.join(parts[i:i+12]) for i in range(0, len(parts), 12)]
    return '\n' + '\n'.join('      ' + p for p in lines)


band_tolerance = {'#aab6ac': 1.9, '#a2b0a8': 1.5, '#98a79e': 1.25, '#8c9d95': 0.95}
remove_bands = ['#a7b3aa', '#9fac9f', '#91a39b']
details = {'mountain-shadows': .85, 'mountain-ridges': .7, 'moor-hills': .7, 'moor-pines': .75, 'dryland-marks': .7, 'valley-pines': .72, 'wasteland-pools': .7, 'wasteland-trees': .68}


def optimize_path(m):
    tag = m.group()
    if any(f'stroke="{color}"' in tag for color in remove_bands):
        return ''
    for name, tolerance in band_tolerance.items():
        if f'stroke="{name}"' in tag:
            d = geometry(tag)
            return tag[:d.start(1)] + simplified(d[1], tolerance, 0) + tag[d.end(1):]
    for name, tolerance in details.items():
        if f'id="delkareth-{name}"' in tag:
            d = geometry(tag)
            return tag[:d.start(1)] + simplified(d[1], tolerance, 1) + tag[d.end(1):]
    return tag


def optimize(input_path, output_path):
    baseline = input_path.read_text(encoding='utf-8')
    root = ET.fromstring(baseline)
    highlight = root.find('.//*[@id="delkareth-forest-highlights"]')
    if highlight is None:
        raise ValueError('Erwartet wird die unoptimierte SVG aus trace-delkareth.py.')
    forest_highlight = highlight.get('d')
    crowns = defaultdict(list)
    highlights = []
    for outline in re.findall(r'M[^MZ]*Z', forest_highlight):
        samples = flatten(outline)
        left, top = map(min, zip(*samples))
        right, bottom = map(max, zip(*samples))
        x = (left + right)/2
        y = (top + bottom)/2
        w = max(right - left, bottom - top)
        if w < 2.3:
            continue
        diameter = 10 if w < 4.7 else 12 if w < 6.7 else 14
        crowns[diameter].append(f'M{point((x+1,y+1.5))}h1')
        highlights.append(f'M{point((x-1,y-1))}h1')


    new_forest = '\n    <g id="delkareth-forest" fill="none" stroke-linecap="round">\n'
    for diameter, trees in sorted(crowns.items()):
        new_forest += f'      <path stroke="#445d39" stroke-width="{diameter}" d="{composed(trees)}"/>\n'
    new_forest += f'      <path stroke="#658253" stroke-width="4" d="{composed(highlights)}"/>\n    </g>'

    candidate = re.sub(r'\n    <path id="delkareth-forest-outlines"[\s\S]+?<path id="delkareth-forest-highlights"[^>]+?/>', new_forest, baseline, count=1)
    candidate = re.sub(r'\n  <g id="delkareth-compass"[\s\S]+?\n  </g>', '', candidate, count=1)
    candidate = re.sub(r'\n    <g font-size="76"[^\n]+>Delkareth</text></g>', '', candidate, count=1)

    coast_positions = [m for m in path_re.finditer(candidate) if 'stroke="#675a49"' in m.group()]
    assert len(coast_positions) == 2
    assert geometry(coast_positions[0].group())[1] == geometry(coast_positions[1].group())[1]
    coast_outline = geometry(coast_positions[0].group())[1]
    candidate = candidate.replace(coast_positions[1].group(), '<use href="#delkareth-coastline" xlink:href="#delkareth-coastline" fill="none" stroke="#675a49" stroke-width="1.1"/>', 1)
    candidate = candidate.replace(coast_positions[0].group(), '<use href="#delkareth-coastline" xlink:href="#delkareth-coastline" fill="#d3c5a5" stroke="#675a49" stroke-width="1.7"/>', 1)
    candidate = candidate.replace('xmlns="http://www.w3.org/2000/svg"', 'xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink"', 1)
    candidate = candidate.replace('  <title>Delkareth</title>\n', f'  <title>Delkareth</title>\n  <defs>\n    <path id="delkareth-coastline" fill-rule="evenodd" d="{coast_outline}"/>\n  </defs>\n', 1)

    candidate = path_re.sub(optimize_path, candidate)
    candidate = re.sub(r'(?m)^ +\n', '', candidate)
    parsed = ET.fromstring(candidate)
    assert not any(t.text == 'Delkareth' for t in parsed.iter('{http://www.w3.org/2000/svg}text'))
    assert parsed.find('.//*[@id="delkareth-compass"]') is None
    assert root.find('.//*[@id="route-tannwacht-aurelion"]').attrib == parsed.find('.//*[@id="route-tannwacht-aurelion"]').attrib
    for region in root.find('.//*[@id="delkareth-regions"]'):
        assert region.attrib == parsed.find(f'.//*[@id="{region.get("id")}"]').attrib
    output_path.write_text(candidate, encoding='utf-8', newline='\n')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description='Die vektorisierte Delkareth-Karte vereinfachen.')
    parser.add_argument('input', type=Path, metavar='EINGABE-SVG')
    parser.add_argument('output', type=Path, metavar='AUSGABE-SVG')
    args = parser.parse_args()
    try:
        if args.input.resolve() == args.output.resolve():
            raise ValueError('Eingabe und Ausgabe brauchen unterschiedliche Pfade.')
        optimize(args.input, args.output)
    except (OSError, ET.ParseError, ValueError) as error:
        parser.exit(1, f'{error}\n')
