import argparse
from ctypes import CDLL, POINTER, Structure, byref, c_double, c_int, c_ulong, sizeof
from ctypes.util import find_library
from functools import partial
from pathlib import Path
from xml.sax.saxutils import escape
import os

import numpy as np
from PIL import Image
from scipy import ndimage as ndi


class Point(Structure):
    _fields_ = [('x', c_double), ('y', c_double)]


class Curve(Structure):
    _fields_ = [('n', c_int), ('tag', POINTER(c_int)), ('c', POINTER(Point * 3))]


class PathNode(Structure):
    pass


PathNode._fields_ = [('area', c_int), ('sign', c_int), ('curve', Curve), ('next', POINTER(PathNode))]


class TraceState(Structure):
    _fields_ = [('status', c_int), ('plist', POINTER(PathNode))]


class Bitmap(Structure):
    _fields_ = [('w', c_int), ('h', c_int), ('dy', c_int), ('map', POINTER(c_ulong))]


class Params(Structure):
    _fields_ = [('turdsize', c_int), ('turnpolicy', c_int), ('alphamax', c_double),
                ('opticurve', c_int), ('opttolerance', c_double)]


def load_potrace(library):
    if library is None:
        library = find_library('potrace')
    else:
        library = library.resolve()
    if not library:
        raise ValueError('Potrace-Bibliothek fehlt. Pfad mit --potrace angeben.')
    if os.name == 'nt' and isinstance(library, Path):
        with os.add_dll_directory(str(library.parent)):
            potrace = CDLL(str(library))
    else:
        potrace = CDLL(str(library))
    potrace.potrace_param_default.restype = POINTER(Params)
    potrace.potrace_trace.argtypes = [POINTER(Params), POINTER(Bitmap)]
    potrace.potrace_trace.restype = POINTER(TraceState)
    potrace.potrace_state_free.argtypes = [POINTER(TraceState)]
    potrace.potrace_state_free.restype = None
    potrace.potrace_param_free.argtypes = [POINTER(Params)]
    potrace.potrace_param_free.restype = None
    return potrace


def xy(point):
    return ' '.join(f'{n:.1f}'.removesuffix('.0') for n in (point.x, point.y))


def trace_mask(potrace, mask, speck=2, corner=1.0, tolerance=0.25):
    height, width = mask.shape
    word_bytes = sizeof(c_ulong)
    word_bits = word_bytes * 8
    row_words = (width + word_bits - 1) // word_bits
    padded = np.pad(mask, ((0, 0), (0, row_words * word_bits - width)))
    words = np.packbits(padded, axis=1).view(f'>u{word_bytes}').astype(f'u{word_bytes}')
    bitmap = Bitmap(width, height, row_words, words.ctypes.data_as(POINTER(c_ulong)))
    params = potrace.potrace_param_default()
    if not params:
        raise RuntimeError('Potrace konnte keine Parameter anlegen.')
    try:
        params.contents.turdsize = speck
        params.contents.alphamax = corner
        params.contents.opttolerance = tolerance
        state = potrace.potrace_trace(params, byref(bitmap))
        if not state:
            raise RuntimeError('Potrace konnte die Maske nicht verarbeiten.')
        try:
            if state.contents.status != 0:
                raise RuntimeError('Potrace hat die Vektorisierung nicht abgeschlossen.')
            current = state.contents.plist
            outlines = []
            while current:
                curve = current.contents.curve
                parts = ['M' + xy(curve.c[curve.n - 1][2])]
                for i in range(curve.n):
                    control, first, second = curve.c[i]
                    if curve.tag[i] == 1:
                        parts.append('C' + xy(control) + ' ' + xy(first) + ' ' + xy(second))
                    else:
                        parts.append('L' + xy(first) + ' ' + xy(second))
                outlines.append(''.join(parts) + 'Z')
                current = current.contents.next
            return outlines
        finally:
            potrace.potrace_state_free(state)
    finally:
        potrace.potrace_param_free(params)


def svgpath(outlines, attrs=''):
    if not outlines:
        return ''
    return f'    <path {attrs} fill-rule="evenodd" d="\n' + '\n'.join('      ' + p for p in outlines) + '"/>\n'


def group(parts, attrs):
    return f'  <g {attrs}>\n' + ''.join(parts) + '  </g>\n'


def text(x, y, label, size, attrs=''):
    # A separate foreground is understood even by SVG renderers without
    # paint-order support.
    position = f'x="{x}" y="{y}"'
    return (f'    <g font-size="{size}" {attrs}><text {position} aria-hidden="true">{escape(label)}</text>'
            f'<text {position} stroke="none">{escape(label)}</text></g>\n')


def retained(mask, minimum, connectivity=1):
    labels, _ = ndi.label(mask, structure=ndi.generate_binary_structure(2, connectivity))
    counts = np.bincount(labels.ravel())
    counts[0] = 0
    return counts[labels] >= minimum


def vectorize(input_path, output_path, potrace):
    trace = partial(trace_mask, potrace)
    with Image.open(input_path) as image:
        if image.format != 'PNG' or image.size != (2500, 1900):
            raise ValueError('Erwartet wird die Delkareth-PNG-Vorlage mit 2500 × 1900 Pixeln.')
        source = image.convert('RGB')
    pixels = np.asarray(source, dtype=np.int16)
    r, g, b = pixels.transpose(2, 0, 1)
    y, x = np.ogrid[:source.height, :source.width]

    base = dict([
        ('ocean', ((190, 200, 189), '#bec8bd', np.ones(r.shape, dtype=bool))),
        ('shore-islands', ((210, 197, 164), '#d3c5a5', np.ones(r.shape, dtype=bool))),
        ('lysanthia', ((139, 154, 116), '#8b9a74', (x < 1040) & (y < 1600))),
        ('eldarion', ((225, 221, 208), '#e2ded1', (x >= 640) & (x < 1600) & (y < 965))),
        ('graumark', ((183, 175, 153), '#b6af99', (x >= 1570) & (y < 765))),
        ('tyras-alar', ((219, 202, 158), '#dccc9f', (x >= 1420) & (y >= 560) & (y < 1300))),
        ('valryndor', ((201, 213, 177), '#c8d5b2', (x >= 960) & (x < 1450) & (y >= 900) & (y < 1530))),
        ('shal-kaar', ((140, 130, 132), '#8c8284', (x >= 1470) & (y >= 1230))),
        ('azmaran', ((223, 190, 129), '#dfbd83', (x >= 600) & (x < 1180) & (y >= 1530) & (y < 1715))),
    ])

    classified = np.zeros_like(r, dtype=np.uint8)
    best = np.full(r.shape, np.inf, dtype=np.float32)
    for i, ((R, G, B), _, zone) in enumerate(base.values()):
        score = (0.12 * ((r + g + b) / 3 - (R + G + B) / 3) ** 2 +
                 1.6 * ((r - g) - (R - G)) ** 2 + ((g - b) - (G - B)) ** 2)
        better = zone & (score < best)
        classified[better] = i
        best[better] = score[better]

    label_boxes = [(35, 40, 730, 158), (958, 490, 1311, 548), (1819, 551, 2221, 610),
                   (262, 1234, 641, 1291), (998, 978, 1404, 1032), (1826, 984, 2233, 1040),
                   (1709, 1505, 2093, 1557), (733, 1708, 984, 1756), (1609, 1175, 1772, 1208),
                   (875, 1101, 994, 1134), (902, 1171, 1012, 1200), (1013, 1152, 1106, 1177),
                   (1065, 1197, 1160, 1223), (1194, 1185, 1315, 1220), (1209, 1274, 1311, 1298),
                   (1267, 1343, 1356, 1370), (1328, 1406, 1414, 1435), (110, 1540, 273, 1740),
                   (1223, 1805, 1721, 1857)]
    masked_labels = np.zeros_like(r, dtype=bool)
    for left, top, right, bottom in label_boxes:
        masked_labels[top:bottom, left:right] = True

    # Determine contiguous ground from confident color samples. The nearest ground
    # color fills mountains, forest symbols, surface labels and coast pixels.
    anchors = np.zeros_like(r, dtype=bool)
    for i in range(len(base)):
        candidate = (classified == i) & (best < (140 if i else 95)) & ~masked_labels
        candidate &= (x >= 24) & (x < 2476) & (y >= 24) & (y < 1875)
        anchors |= retained(candidate, 28 if i else 35)

    if not anchors.any():
        raise ValueError('In der Vorlage wurden keine Farbanker der Delkareth-Karte erkannt.')

    indices = ndi.distance_transform_edt(~anchors, return_distances=False, return_indices=True)
    regions = classified[tuple(indices)]
    regions = ndi.median_filter(regions, size=3)
    land = regions != 0
    land = retained(land, 38, 2)
    regions[~land] = 0

    coast_distance = ndi.distance_transform_edt(~land)
    part = ['<?xml version="1.0" encoding="UTF-8"?>\n',
            '<svg xmlns="http://www.w3.org/2000/svg" id="delkareth" width="2500" height="1900" viewBox="0 0 2500 1900">\n',
            '  <title>Delkareth</title>\n',
            '  <rect width="2500" height="1900" fill="#bec8bd"/>\n']

    coasts = []
    for distance, stroke in [(50, '#aab6ac'), (39, '#a7b3aa'), (30, '#a2b0a8'), (22, '#9fac9f'),
                             (15, '#98a79e'), (9, '#91a39b'), (5, '#8c9d95')]:
        coasts.append(svgpath(trace(coast_distance <= distance, 20, .3, .55), f'stroke="{stroke}"'))
    part.append(group(coasts, 'id="delkareth-coastal-contours" fill="none" stroke-width=".65"'))
    part.append(svgpath(trace(land), 'fill="#d3c5a5" stroke="#675a49" stroke-width="1.7"'))

    region_shapes = []
    for i, (name, (_, fill, _)) in enumerate(base.items()):
        if i < 2:
            continue
        area = (regions == i)
        # Overlap neighboring ground fills by less than a pixel so no unpainted
        # seams appear between independently simplified contours.
        area = ndi.binary_dilation(area) & land
        region_shapes.append(svgpath(trace(area), f'id="{name}" fill="{fill}"'))
    part.append(group(region_shapes, 'id="delkareth-regions"'))
    part.append(svgpath(trace(land), 'fill="none" stroke="#675a49" stroke-width="1.1"'))

    inner_land = ndi.binary_erosion(land, iterations=2)
    terrain = []


    def detail(name, mask, color, speck=2, corner=1.0):
        outlines = trace(mask & inner_land & ~masked_labels, speck, corner)
        print(name, len(outlines), sum(map(len, outlines)), flush=True)
        terrain.append(svgpath(outlines, f'id="delkareth-{name}" fill="{color}"'))


    forest = regions == 2
    snow = regions == 3
    moor = regions == 4
    dry = regions == 5
    valley = regions == 6
    waste = regions == 7
    detail('forest-outlines', forest & (g < 140) & (g - r >= 14) & (g - b >= 15), '#2c4229', 6)
    detail('forest-canopies', forest & (r >= 56) & (g < 140) & (g - r >= 14) & (g - b >= 15), '#445d39', 6)
    detail('forest-highlights', forest & (g >= 112) & (g < 142) & (g - r >= 19) & (g - b >= 30), '#658253', 4)
    detail('mountain-shadows', snow & (r >= 105) & (r < 182) & (g < 173) & (r - g >= 6), '#968c80', 4, .38)
    detail('mountain-ridges', snow & (r < 120) & (r - g >= 6), '#463a30', 2, .35)
    detail('moor-hills', moor & (r < 148) & (r - g >= 9) & (g - b >= 13), '#6e644e', 2)
    detail('moor-pines', moor & (r < 135) & (g - r >= 12), '#435738', 2, .42)
    detail('dryland-marks', dry & (r < 182) & (r - g > 8) & (g - b > 11), '#826c4b', 2, .6)
    detail('valley-pines', valley & (g < 120) & (g - r >= 8) & (g - b > 12), '#344e30', 2, .35)
    detail('wasteland-pools', waste & (r > 125) & (b > g + 10) & (r - g < 13), '#a296a3', 2)
    detail('wasteland-trees', waste & (r < 95) & (g < 90) & (b >= g), '#352e3a', 2, .35)
    part.append(group(terrain, 'id="delkareth-terrain"'))

    river_pixels = (b > r + 22) & (g > r + 14) & (x > 1125) & (x < 1250) & (y > 760) & (y < 1530)
    river_pixels = ndi.binary_closing(river_pixels, iterations=1)
    part.append(svgpath(trace(river_pixels, 4), 'id="delkareth-valryndor-river" fill="#4c7187"'))
    part.append('  <path d="M1197 983 C1195 994 1192 1000 1190 1011 S1189 1022 1193 1028" fill="none" stroke="#4c7187" stroke-width="3.5" stroke-linecap="round"/>\n')

    part.extend([
        '  <g id="delkareth-routes" fill="none" stroke="#765439" stroke-width="2.7" stroke-dasharray="8 7" stroke-linejoin="round">\n',
        '    <path id="route-tannwacht-aurelion" d="M1021 1185 L1039 1180 L1053 1178 L1067 1186 L1081 1193 L1095 1195 L1112 1189 L1130 1196 L1150 1201 L1180 1200"/>\n',
        '    <path id="delkareth-other-routes" d="M1180 1200 C1178 1230 1181 1257 1195 1276 L1204 1284 L1240 1305 L1250 1333 L1260 1356 L1260 1377 L1289 1404 L1320 1420"/>\n',
        '  </g>\n',
        '  <g id="delkareth-settlements" fill="#4f3021" stroke="#f7ebce" stroke-width="2">\n',
        '    <circle class="atlas-symbol-duplicate" cx="1021" cy="1185" r="5.8"/>\n',
        '    <circle cx="1058" cy="1181" r="4"/><circle cx="1112" cy="1190" r="4"/>\n',
        '    <circle cx="1204" cy="1284" r="4"/><circle cx="1260" cy="1356" r="4"/><circle cx="1320" cy="1420" r="6"/>\n',
        '    <path class="atlas-symbol-duplicate" d="M1180 1187l3.4 8.5 9.2.7-7.1 6 2.3 9-7.8-4.9-7.8 4.9 2.3-9-7.1-6 9.2-.7z" fill="#a3322a" stroke="#56261c" stroke-width="1.4"/>\n',
        '  </g>\n',
    ])

    regions_labels = [('Eldarion', 1129, 536), ('Graumark', 2018, 593), ('Lysanthia', 452, 1281),
                      ('Valryndor', 1202, 1020), ('Tyras Alar', 2025, 1027), ("Shal’kaar", 1902, 1547),
                      ('Azmaran', 860, 1746)]
    region_labels = []
    for name, X, Y in regions_labels:
        colors = {'Lysanthia': 'fill="#f7f1dd" stroke="#263824"', 'Shal’kaar': 'fill="#f3e7ed" stroke="#302731"'}
        region_labels.append(text(X, Y, name.upper(), 49 if name != 'Azmaran' else 41,
                                  colors.get(name, 'fill="#453724" stroke="#f2e8ce"')))
    part.append(group(region_labels, 'id="delkareth-region-labels" class="atlas-region-label-duplicate" font-family="Georgia,serif" font-weight="bold" letter-spacing="5" text-anchor="middle" stroke-width="8" stroke-linejoin="round" paint-order="stroke"'))

    labels = [text(49, 105, 'Delkareth', 76, 'font-weight="bold" stroke-width="12"'),
              text(1618, 1200, 'Binnenmeer', 31, 'fill="#365764" stroke="#bcd0cb"')]
    places = [('Fichtenwall', 891, 1125), ('Tannwacht', 907, 1192), ('Hirschruh', 1018, 1173),
              ('Weidenfurt', 1068, 1217), ('Aurelion', 1197, 1212), ('Sonnenfurt', 1215, 1291),
              ('Bruchfeld', 1271, 1364), ('Lyskilde', 1332, 1428)]
    for name, X, Y in places:
        attrs = {'Hirschruh': 'class="atlas-note-near-route"', 'Weidenfurt': 'class="atlas-note-near-route"'}.get(name, '')
        if name in ['Fichtenwall', 'Tannwacht', 'Aurelion']:
            attrs = 'class="atlas-place-label-duplicate"'
        if name == 'Aurelion':
            attrs += ' font-style="normal" font-weight="bold"'
        labels.append(text(X, Y, name, 31 if name == 'Aurelion' else 23, attrs))
    part.append(group(labels, 'id="delkareth-place-labels" font-family="Georgia,serif" font-style="italic" fill="#4d3424" stroke="#f0e5cb" stroke-width="5" stroke-linejoin="round" paint-order="stroke"'))

    part.extend([
        '  <g id="delkareth-compass" transform="translate(190 1660)" fill="#432e24" stroke="#432e24" stroke-width="1">\n',
        '    <circle r="24" fill="none"/><path d="M0-75 8-12 28-28 12-8 75 0 12 8 28 28 8 12 0 75-8 12-28 28-12 8-75 0-12-8-28-28-8-12Z"/>\n',
        '    <path d="M0 0V-75L8-12ZM0 0H75L12 8ZM0 0V75L-8 12ZM0 0H-75L-12-8Z" fill="#c5a176"/>\n',
        text(0, -84, 'N', 31, 'font-family="Georgia,serif" text-anchor="middle" stroke="#f2e6cb" stroke-width="6" paint-order="stroke"'),
        '  </g>\n',
        '  <g id="delkareth-scale" transform="translate(1240 1835)" fill="#4d3424" stroke="#4d3424">\n',
        '    <path d="M0 0h400v14H0z" fill="#f0e5cb"/><path d="M0 0h100v14H0zm200 0h100v14H200z"/>\n',
        '    <g font-family="Georgia,serif" text-anchor="middle" stroke="#f3e9d0" stroke-width="4" paint-order="stroke">\n',
        text(0, -6, '0', 23), text(200, -6, '100', 23), text(400, -6, '200', 23),
        text(413, 15, 'Meilen', 23, 'font-style="italic" text-anchor="start"'),
        '    </g>\n',
        '  </g>\n',
        '  <g fill="none" stroke="#544029"><rect x="9" y="9" width="2482" height="1882" stroke-width="6"/><rect x="19" y="19" width="2462" height="1862" stroke-width="2"/></g>\n',
        '</svg>\n',
    ])

    output_path.write_text(''.join(part), encoding='utf-8', newline='\n')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description='Die Delkareth-PNG-Vorlage vektorisieren.')
    parser.add_argument('input', type=Path, metavar='PNG')
    parser.add_argument('output', type=Path, metavar='SVG')
    parser.add_argument('--potrace', type=Path, metavar='BIBLIOTHEK')
    args = parser.parse_args()
    try:
        if args.input.resolve() == args.output.resolve():
            raise ValueError('Eingabe und Ausgabe brauchen unterschiedliche Pfade.')
        vectorize(args.input, args.output, load_potrace(args.potrace))
    except (OSError, RuntimeError, ValueError) as error:
        parser.exit(1, f'{error}\n')
