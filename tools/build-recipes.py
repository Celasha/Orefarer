#!/usr/bin/env python3
"""Copy print and fabrication recipes from the game's JavaScript bundle into the tracker.

The bundle is only read as text, never run.
Usage: python3 -I tools/build-recipes.py <downloaded index-*.js> orefarer-tracker.user.js
"""
import ast
import json
import re
import sys

bundle = open(sys.argv[1], encoding='utf-8').read()
recipes = {}

ITEM = r'[a-z][a-z0-9_]*'
NUMBER = r'[0-9.]+'


def add(kind, item, inputs, seconds=None, per_unit=None):
    """Printing without its own duration takes per_unit (default 60) seconds per unit of input"""
    if seconds is None:
        seconds = sum(inputs.values()) * (per_unit or 60)
    recipes[item] = [kind, round(seconds), inputs]


def table(text):
    """{iron:2,copper:.5} -> dict"""
    return {key: float(value) for key, value in re.findall(rf'({ITEM}):({NUMBER})', text)}


def product(text):
    result = 1
    for part in text.split('*'):
        result *= ast.literal_eval(part)
    return result


# Fabrication: ye("id", hours*3600, {input: amount})
for item, seconds, inputs in re.findall(rf'ye\("({ITEM})",([0-9e*]+),\{{([^}}]*)\}}', bundle):
    add('f', item, table(inputs), product(seconds))

# Printing written as objects: {id:"x", ..., inputs:[Oe("copper",3)]}
literal = (
    rf'id:"({ITEM})",((?:(?:tier|contractEligible|durationSeconds|name):[^,\[\]{{}}]+,)*)'
    rf'inputs:\[((?:Oe\("{ITEM}",{NUMBER}\),?)+)\]((?:,durationSeconds:\d+)?)'
)
for item, extras, inputs, trailing in re.findall(literal, bundle):
    duration = re.search(r'durationSeconds:(\d+)', extras + trailing)
    parts = {key: float(value) for key, value in re.findall(rf'Oe\("({ITEM})",({NUMBER})\)', inputs)}
    add('p', item, parts, int(duration[1]) if duration else None)

# Printing written as lists: ["id", name, [["carbon",4],["iron",2]]]
for item, inputs in re.findall(rf'\["({ITEM})",[^,\[\]]+,\[((?:\["{ITEM}",{NUMBER}\],?)+)\]\]', bundle):
    add('p', item, {key: float(value) for key, value in re.findall(rf'\["({ITEM})",({NUMBER})\]', inputs)})

# Printing written as lists: ["id", "Name", {silicarb:6}]
for item, inputs in re.findall(rf'\["({ITEM})","[^"]+",\{{((?:{ITEM}:{NUMBER},?)+)\}}\]', bundle):
    add('p', item, table(inputs))

# Radar and station parts: id:{name:..., durationSeconds:1800, inputs:{...}}
parts = rf'({ITEM}):\{{name:[^,{{}}]+,(?:threshold:[0-9e*]+,)?durationSeconds:([0-9e*]+),inputs:\{{([^{{}}]*)\}}'
for item, seconds, inputs in re.findall(parts, bundle):
    add('f', item, table(inputs), product(seconds))

# The power core
core = re.search(r'id:"power_core",name:"Power Core",durationSeconds:(\d+),inputs:Object\.entries\(\{([^}]*)\}', bundle)
add('f', 'power_core', table(core[2]), int(core[1]))


# The First Light event's drone, printed only while the event runs
drone = re.search(
    r'id:"celebration_drone",name:"Celebration Drone",durationSeconds:(\d+),[^\[\]]*'
    r'inputs:\["iron","copper","silicon"\]\.map\(e=>\(\{itemId:e,kind:"refined",amount:e==="iron"\?(\d+):(\d+)\}\)\)',
    bundle,
)
if drone:
    add('p', 'celebration_drone', {'iron': float(drone[2]), 'copper': float(drone[3]), 'silicon': float(drone[3])}, int(drone[1]))

# Design packages, built from one table per family
def tiers(name):
    start = re.search(rf'[ ,;]{name}=\{{(?=[1-4]:\{{)', bundle).end()
    return dict(re.findall(r'([1-4]):\{([^}]*)\},?', bundle[start:bundle.index('}}', start) + 2]))


families = re.search(r'K0=Object\.freeze\(\[((?:\["[a-z_]+","[^"]+",\w+\],?)+)\]', bundle)
for family, variable in re.findall(r'\["([a-z_]+)","[^"]+",(\w+)\]', families[1]):
    for tier, inputs in tiers(variable).items():
        seconds = 900 if family == 'station' else None
        add('p', f'{family}_design_package_t{tier}', table(inputs), seconds, 30 if family == 'fueled_engine' else None)

# Ship hulls, built at a shipyard from refined materials (kind 's'). Each also needs its blueprint.
# type: (id prefix, name). Swarmkeeper, Pioneer and Tender have one tier and a fixed id. Veinseeker is not in the game.
HULL_TYPES = {
    'mining': ('ship', 'Delver'), 'buscador': ('buscador', 'Buscador'), 'hauling': ('hauling_ship', 'Atlas'),
    'narwal': ('narwal', 'Narwhal'), 'personnel': ('wayfarer', 'Wayfarer'), 'dart': ('dart', 'Dart'),
    'porter': ('porter', 'Porter'), 'boomerang': ('boomerang', 'Boomerang'),
    'swarmkeeper': ('swarmkeeper_1', 'Swarmkeeper I'), 'pioneer': ('pioneer_1', 'Pioneer I'),
    'tender': ('tender_1', 'Tender I'),
}
SINGLE = {'swarmkeeper', 'pioneer', 'tender'}
PLAIN_FIRST = {'personnel', 'porter', 'boomerang'}  # Their first tier has no number
TIER_BLOCK = r'(?<![0-9])([1-4]):\{([^{}]*?)costs:\{([^{}]*)\}([^{}]*)\}'


def amounts(text):
    return {key: float(value) for key, value in re.findall(rf'({ITEM}):([0-9.e]+)', text)}


def hull_tiers(text):
    found = {}
    for tier, before, costs, after in re.findall(TIER_BLOCK, text):
        seconds = re.search(r'buildSeconds:([0-9e*]+)', before + after)
        found[int(tier)] = (round(product(seconds[1])), amounts(costs))
    return found


definitions = bundle[bundle.index('Jw={mining:'):bundle.index('function xO(')]
starts = [(m.start(), m[1]) for m in re.finditer(r'[{,](' + '|'.join([*HULL_TYPES, 'veinseeker']) + r'):(?:\{|H2\()', definitions)]
# The mining ship's tiers are written apart from it
shared = hull_tiers(re.search(r'const gO=\{.*?\},yO=', bundle)[0])
last = re.search(r'yO=\{slots:\d+,buildSeconds:([0-9e*]+),costs:\{([^{}]*)\}', bundle)
shared[4] = (round(product(last[1])), amounts(last[2]))
hulls = {}
for index, (start, kind) in enumerate(starts):
    if kind not in HULL_TYPES:
        continue
    end = starts[index + 1][0] if index + 1 < len(starts) else len(definitions)
    text = definitions[start:end]
    prefix, name = HULL_TYPES[kind]
    for tier, (seconds, costs) in sorted((shared if 'tiers:vO' in text else hull_tiers(text)).items()):
        if kind in SINGLE:
            hull, label = prefix, name
        elif kind in PLAIN_FIRST and tier == 1:
            hull, label = prefix, name
        else:
            hull, label = f'{prefix}_t{tier}', f'{name} {["", "I", "II", "III", "IV"][tier]}'
        hulls[hull] = [kind, tier, label]
        recipes[hull] = ['s', seconds, costs]
if len(hulls) < 30:
    sys.exit(f'Only {len(hulls)} ship hulls found, so the bundle has probably changed')

tracker = open(sys.argv[2], encoding='utf-8').read()
body = ',\n'.join(
    f'        {item}: {json.dumps(recipe, separators=(",", ":"))}' for item, recipe in sorted(recipes.items())
)
names = ',\n'.join(f'        {hull}: {json.dumps(info, separators=(",", ":"))}' for hull, info in hulls.items())
block = (
    f'// RECIPES START (written by tools/build-recipes.py)\n    const RECIPES = {{\n{body},\n    }};\n'
    f'    // Ships: id -> [ship type, tier, name]\n    const HULLS = {{\n{names},\n    }};\n    // RECIPES END'
)
tracker, count = re.subn(r'// RECIPES START.*?// RECIPES END', lambda _: block, tracker, flags=re.S)
if count != 1:
    sys.exit('The tracker has no RECIPES markers')
open(sys.argv[2], 'w', encoding='utf-8').write(tracker)
kinds = [recipe[0] for recipe in recipes.values()]
print(f'{len(recipes)} recipes: {kinds.count("p")} printed, {kinds.count("f")} fabricated, {kinds.count("s")} ships')
