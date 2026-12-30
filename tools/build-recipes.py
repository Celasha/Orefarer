#!/usr/bin/env python3
"""Copy print and fabrication recipes from the game's JavaScript bundle into the tracker.

The bundle is only read as text, never run.
Usage: python3 -I tools/build-recipes.py <downloaded index-*.js> orefarer-tracker.user.js [--allow-removed]

The bundle's own names for its helpers and tables are made up afresh each time the game is built, so everything here
is found by what it holds, never by name. Nothing is written if an item the tracker already has would go missing;
pass --allow-removed once you know the game really has dropped it.
"""
import ast
import json
import re
import sys

bundle = open(sys.argv[1], encoding='utf-8').read()
recipes = {}

ITEM = r'[a-z][a-z0-9_]*'
NUMBER = r'[0-9.]+'
NAME = r'(?<![A-Za-z0-9_$])[A-Za-z_$][A-Za-z0-9_$]*'  # Any name of the bundle's


def find(pattern, what):
    found = re.search(pattern, bundle)
    if not found:
        sys.exit(f'Could not find {what}, so the bundle has changed shape')
    return found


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


# Fabrication: helper("id", hours*3600, {input: amount})
for item, seconds, inputs in re.findall(
    rf'{NAME}\("({ITEM})",([0-9e*]+),\{{((?:{ITEM}:{NUMBER},?)+)\}}', bundle
):
    add('f', item, table(inputs), product(seconds))

# Printing written as objects: {id:"x", ..., inputs:[helper("copper",3)]}
literal = (
    rf'id:"({ITEM})",((?:(?:tier|contractEligible|durationSeconds|name):[^,\[\]{{}}]+,)*)'
    rf'inputs:\[((?:{NAME}\("{ITEM}",{NUMBER}\),?)+)\]((?:,durationSeconds:\d+)?)'
)
for item, extras, inputs, trailing in re.findall(literal, bundle):
    duration = re.search(r'durationSeconds:(\d+)', extras + trailing)
    parts = {key: float(value) for key, value in re.findall(rf'\("({ITEM})",({NUMBER})\)', inputs)}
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

# Written out one at a time under a name that is not a plain string: the power core, the delivery drone and the radars.
# A radar's id is held in a constant, two steps away.
def constant_id(name):
    held = find(rf'(?<![\w$]){re.escape(name)}=Object\.freeze\(\{{id:({NAME}),', f'the item {name}')[1]
    return find(rf'(?<![\w$]){re.escape(held)}="({ITEM})"', f'the id of {name}')[1]


for item, held, seconds, inputs in re.findall(
    rf'\{{id:(?:"({ITEM})"|({NAME})\.id),name:[^,{{}}]+,durationSeconds:([0-9e*]+),inputs:Object\.entries\(\{{([^{{}}]*)\}}', bundle
):
    add('f', item or constant_id(held), table(inputs), product(seconds))
if 'power_core' not in recipes:
    sys.exit('Could not find the power core, so the bundle has changed shape')

# Ore purifiers: one recipe shared between two tiers, choosing its figures by the tier
if 'ore_purifier_t${' in bundle:
    purifier = find(
        r'durationSeconds:\(([\w$])===3\?(\d+):(\d+)\)\*(\d+),inputs:Object\.entries\(\1===3\?\{([^{}]*)\}:\{([^{}]*)\}\)',
        'the ore purifier recipes',
    )
    for tier, days, inputs in ((3, purifier[2], purifier[5]), (4, purifier[3], purifier[6])):
        add('f', f'ore_purifier_t{tier}', table(inputs), int(days) * int(purifier[4]))


# The First Light event's drone, printed only while the event runs
drone = re.search(
    r'id:"celebration_drone",name:"Celebration Drone",durationSeconds:(\d+),[^\[\]]*'
    r'inputs:\["iron","copper","silicon"\]\.map\(([A-Za-z_$][\w$]*)=>\(\{itemId:\2,kind:"refined",amount:\2==="iron"\?(\d+):(\d+)\}\)\)',
    bundle,
)
if drone:
    add('p', 'celebration_drone', {'iron': float(drone[3]), 'copper': float(drone[4]), 'silicon': float(drone[4])}, int(drone[1]))

# Design packages, built from one table per family
def tiers(name):
    start = find(rf'[ ,;]{re.escape(name)}=\{{(?=[1-4]:\{{)', f'a design package table').end()
    return dict(re.findall(r'([1-4]):\{([^}]*)\},?', bundle[start:bundle.index('}}', start) + 2]))


families = find(
    r'Object\.freeze\(\[(\["station","Station",[^\[\]]+\](?:,\["[a-z_]+","[^"]+",[^\[\]]+\])*)\]', 'the design package list'
)
for family, variable in re.findall(r'\["([a-z_]+)","[^"]+",([A-Za-z_$][\w$]*)\]', families[1]):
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




def enclosed(start):
    """The bundle from an opening brace to the one that closes it"""
    depth = 0
    for brace in re.finditer(r'[{}]', bundle[start:]):
        depth += 1 if brace[0] == '{' else -1
        if not depth:
            return bundle[start:start + brace.end()]
    sys.exit('The ship table never closes, so the bundle has changed shape')


definitions = enclosed(find(rf'{NAME}=(?=\{{mining:\{{description:)', 'the ship table').end())
starts = [(m.start(), m[1]) for m in re.finditer(
    r'[{,](' + '|'.join([*HULL_TYPES, 'veinseeker']) + rf'):(?:\{{|{NAME}\()', definitions)]
# The mining ship's tiers are written apart from it: the first three, then the fourth, then the two joined
first = find(
    rf'const ({NAME})=(\{{1:\{{slots:\d+,buildSeconds:86400,.*?\}}),({NAME})=\{{slots:\d+,buildSeconds:([0-9e*]+),'
    r'costs:\{([^{}]*)\}',
    "the mining ship's tiers",
)
shared = hull_tiers(first[2])
shared[4] = (round(product(first[4])), amounts(first[5]))
joined = find(rf'({NAME})=\{{\.\.\.{re.escape(first[1])},4:{re.escape(first[3])}\}}', "the mining ship's joined tiers")[1]
hulls = {}
for index, (start, kind) in enumerate(starts):
    if kind not in HULL_TYPES:
        continue
    end = starts[index + 1][0] if index + 1 < len(starts) else len(definitions)
    text = definitions[start:end]
    prefix, name = HULL_TYPES[kind]
    for tier, (seconds, costs) in sorted((shared if re.search(rf'tiers:{re.escape(joined)}(?![\w$])', text) else hull_tiers(text)).items()):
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
current = re.search(r'// RECIPES START.*?// RECIPES END', tracker, flags=re.S)
if not current:
    sys.exit('The tracker has no RECIPES markers')
had = set(re.findall(rf'^        ({ITEM}): [\["]', current[0], flags=re.M))
missing = sorted(had - set(recipes) - set(hulls))
if missing and '--allow-removed' not in sys.argv[3:]:
    sys.exit(f'Nothing written: {len(missing)} items the tracker has were not found: {", ".join(missing)}')
body = ',\n'.join(
    f'        {item}: {json.dumps(recipe, separators=(",", ":"))}' for item, recipe in sorted(recipes.items())
)
names = ',\n'.join(f'        {hull}: {json.dumps(info, separators=(",", ":"))}' for hull, info in hulls.items())
block = (
    f'// RECIPES START (written by tools/build-recipes.py)\n    const RECIPES = {{\n{body},\n    }};\n'
    f'    // Ships: id -> [ship type, tier, name]\n    const HULLS = {{\n{names},\n    }};\n    // RECIPES END'
)
tracker = tracker.replace(current[0], block)
open(sys.argv[2], 'w', encoding='utf-8').write(tracker)
kinds = [recipe[0] for recipe in recipes.values()]
print(f'{len(recipes)} recipes: {kinds.count("p")} printed, {kinds.count("f")} fabricated, {kinds.count("s")} ships')
