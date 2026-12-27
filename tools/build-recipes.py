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


# Design packages, built from one table per family
def tiers(name):
    start = re.search(rf'[ ,;]{name}=\{{(?=[1-4]:\{{)', bundle).end()
    return dict(re.findall(r'([1-4]):\{([^}]*)\},?', bundle[start:bundle.index('}}', start) + 2]))


families = re.search(r'K0=Object\.freeze\(\[((?:\["[a-z_]+","[^"]+",\w+\],?)+)\]', bundle)
for family, variable in re.findall(r'\["([a-z_]+)","[^"]+",(\w+)\]', families[1]):
    for tier, inputs in tiers(variable).items():
        seconds = 900 if family == 'station' else None
        add('p', f'{family}_design_package_t{tier}', table(inputs), seconds, 30 if family == 'fueled_engine' else None)

tracker = open(sys.argv[2], encoding='utf-8').read()
body = ',\n'.join(
    f'        {item}: {json.dumps(recipe, separators=(",", ":"))}' for item, recipe in sorted(recipes.items())
)
block = f'// RECIPES START (written by tools/build-recipes.py)\n    const RECIPES = {{\n{body},\n    }};\n    // RECIPES END'
tracker, count = re.subn(r'// RECIPES START.*?// RECIPES END', lambda _: block, tracker, flags=re.S)
if count != 1:
    sys.exit('The tracker has no RECIPES markers')
open(sys.argv[2], 'w', encoding='utf-8').write(tracker)
kinds = [recipe[0] for recipe in recipes.values()]
print(f'{len(recipes)} recipes: {kinds.count("p")} printed, {kinds.count("f")} fabricated')
