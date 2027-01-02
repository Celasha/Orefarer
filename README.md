# Orefarer Tracker

A userscript for [Orefarer](https://play.orefarer.space/). It adds a movable panel that shows what you have in
production and what your asteroids hold, and helps plan mining, hauling and crafting.

- **Production:** jobs at each station and the time left. Jobs at player stations update when you open their panel.
- **Asteroids:** deposits you have seen, sortable, with a map outline for the one you click. ∞ marks those your drones
  can keep up with nonstop (≈∞ if they nearly can, with how long it lasts; dim if you do not own the laser for it).
  C/min is what one hold of a deposit earns for each minute of flying and mining, at the best buy order, less drone fuel, flying
  straight. Flight shows the slingshot time under the straight one where that is clearly quicker. At and Dist sort
  nearest or farthest. ◎ marks a deposit inside a hotspot for its own material (within an estimated 5 tiles). Alloy deposits are listed too, with their quality, without needing the alloy laser.
- **Map:** an overview of what you have seen, which zooms out further than the game.
- **Stations:** services and storage.
- **Drones:** how far out drones can haul nonstop, and what Methane or Liquid Hydrogen would cost an hour at each station's
  market you have opened.
- **Prices from:** each station has its own market. Choose the best of all markets (the default), where you are, or
  one station. The tracker reads the markets you open and the game's own market search, which also gives how much each
  order is for. Hover a price for its station, distance and age.
- **Craft:** materials, parts, refining and total build time for an item you search for, and where to mine what you are short of,
  counting your lasers, hold and drones (only where your hold cannot take it all). Trips are reckoned flying straight, with what a slingshot would save shown
  beside them (Settings can plan by slingshot instead); hover one for its departure and arrival slingshots. Where your hold fills first, it shows how long all of it takes:
  by unloading and coming back, or by finishing somewhere that does not stop, whichever is quicker.
  Click a material to compare spots side by side, always including the one nearest a station and the richest one: time until
  it is all refined and at your home station (refining near the spot and carrying the metal home, or carrying the ore home,
  whichever is quicker, by your hold size), refining (how much, how long, and where, started each time you unload so it
  runs while you mine), holds to unload, and slingshot coins.
  Ore you hold counts as what it refines into, shown apart under Have, with a line for refining it and the time that takes.
  For a ship whose blueprint you do not have, it adds the design packages and fee for making one, with the steps.
- **Laser warning:** when you set off for something your fitted laser cannot mine, with where your spare is. Not for
  asteroids last seen over 12 hours ago.
- **Craft log:** the same for everything you have added, counting your stock once, modules fitted to your ships included.
  Each entry is how many to have: ones you hold or are making count toward it and show as done, so to make more of
  something you own, enter the total you want.
  ⚙ Settings chooses whether market goods ready to collect or listed for sale count as yours.
- **Inventory:** everything it has seen that is yours, your home equipment, crystal and blueprint holds included, where it is, and what it would sell for.
- **Now:** what has stopped or is about to, what is ready to collect, open daily tasks, and idle machines if you turn them on in Settings. For a
  task to post sell orders, how much yield to list and where, and the ore that takes.
- **New project notices:** what it pays, how much is still open to you, how that compares with the market, and the
  flight there.
- **Recipe cards:** for something made of parts, the total of each refined material it takes from scratch.
- **Projects:** under each payment on a project's needed tiles, manufacturing commissions included, what delivering
  one gains over selling its materials, and per hour of making it. Hovering a requirement adds the same profit to the
  card.
- **Contracts:** beside each station contract's refresh time, the profit on delivering all it asks for, and per hour of
  making them. A reward of goods is valued at the market price, and where a contract offers a choice, the best one
  counts, with the others in the tooltip.
- **Buy orders:** under each one for ore or refined material, the credits per minute of flying out and mining it at
  the best spot seen. ⚠ marks a spot not seen for over 12 hours.
- **Market:** the game's product list shows how many of each you have at the station you are at and in your cargo.
  The heading of the item you pick shows what the materials to make one cost, if it is made from a recipe.
- **Profit:** what is worth making and selling, and whether to refine ore. Recipe tiles in a station's Printing and
  Fabricating pages show it too, with the time it takes to make one.
  Anything nobody is bidding on is marked "no bids", and quantities at the best price show for items whose order
  book you have opened.
  XP and C/XP columns show what each Printer or Fabricator XP costs to make, cheapest first, optionally only recipes
  your level allows.
- **Settings:** among other things, asking prices or buy orders for every credit figure, which finished station jobs
  pop up a notice, and whether level-ups, talent points and commission notices show.
- **Map tooltips:** the flying time to the tile under your cursor, and by slingshot where that is quicker.
- **Map:** a glow on where you are flying, hotspot names and an outline of how far one flight can go. While sharing, a dashed ring on asteroids other members reported that the game is not showing you, hidden when zoomed out as the game hides its own.
- **Ships:** the ships you own, where they are and what is fitted. The Craft tab can plan building one.
- **Skills:** Printer and Fabricator level, XP to the next, and XP per minute of job time measured from the jobs you
  collect. Captain XP to your target level, measured from your own flights in the same type and tier of ship, and where to fly next to cross the most new space.
- While mining, it shows when mining will stop and why, and fill times on your cargo. While your drones are
  carrying, the game's mining box also shows what will stop you first. Daily tasks for
  the ore you are mining show how long they will take, and refine and ore-selling tasks show how much more you need. The mining box also estimates how much you have mined on
  this spot.

## Install

1. Install [Tampermonkey](https://www.tampermonkey.net/).
2. Install [Orefarer Tracker from Greasy Fork](https://greasyfork.org/en/scripts/613291-orefarer-tracker).

The tracker only knows what the game has shown it, so open stations and look around to fill it in.

## What it does to the game

It reads the messages the game receives and sends nothing to the game server. One optional setting,
**Fill in amounts in the refine, print and fabricate dialogs** (under ⚙ Settings), is off by default. Turning it on lets
the script fill in the refine dialog when it opens, adds buttons there that type in enough ore for a job of 30 minutes
to 8 hours, and adds a button that fills in the print or fabricate quantity when you press it. **Lanes to use** splits
what you can make across your lanes that have no job yet, instead of filling in all of it. It never queues or submits,
but it does operate the game, so use it at your own risk.

## Sending data elsewhere

Nothing leaves your browser unless you turn on **Shared asteroid map** under ⚙ Settings and enter your member key (ask
Celasha for one). Then, every 30 seconds, it sends the asteroids you have seen (the tile, its deposits, and when) to
the [shared map](https://orefarer-map.orefasha-map.workers.dev) and fetches the ones others have seen. It also sends the
game's list of stations (name, tile, type, faction, specialty) and hotspots (tile, material), which every player gets
alike, and the player stations your game shows (name, tile, owner, services, and whether the owner made it public), for
the map page. It never sends your position, route, cargo, credits, storage or anything else.

Anyone can look at the map. Finds show there 12 hours after they are made, without who made them; a member key or a
daily trial code shows them live. Player stations their owner has not made public are shown to members only.

## Credits

Thanks to **Bromancing_Llama**, creator of the
[Orefarer Tools community wiki and calculators](https://bromancing.github.io/Orefarer-Tools-wiki/). His
"infinite mining / sustainable drone hauling" calculator was the basis for the Drones tab.

Written by Celasha and Claude.

## License

[CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/)
