# Orefarer Tracker

A userscript for [Orefarer](https://play.orefarer.space/). It adds a movable panel that shows what you have in
production and what your asteroids hold, and helps plan mining, hauling and crafting.

- **Production:** jobs at each station and the time left.
- **Asteroids:** deposits you have seen, sortable, with a map outline for the one you click.
- **Stations:** services and storage.
- **Drones:** how far out drones can haul nonstop.
- **Craft:** materials, parts and total build time for an item.
- While mining, it shows when mining will stop and why, and fill times on your cargo.

## Install

1. Install [Tampermonkey](https://www.tampermonkey.net/).
2. Install [the script](https://raw.githubusercontent.com/Celasha/Orefarer/main/orefarer-tracker.user.js).

The tracker only knows what the game has shown it, so open stations and look around to fill it in.

## What it does to the game

It reads the messages the game receives and sends nothing to the game server. One optional setting,
**Press max in the refine dialog** (on the Production tab), is off by default. Turning it on lets the script
press that button for you. It never queues or submits, but it does operate the game, so use it at your own risk.

## Credits

Thanks to **Bromancing_Llama**, creator of the
[Orefarer Tools community wiki and calculators](https://bromancing.github.io/Orefarer-Tools-wiki/). His
"infinite mining / sustainable drone hauling" calculator was the basis for the Drones tab.

Written by Celasha and Claude.

## License

[CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/)
