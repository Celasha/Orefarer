// ==UserScript==
// @name         Orefarer Tracker
// @namespace    orefarer-tools
// @version      1.28.0
// @description  Tracks your production jobs and asteroid deposits, and plans drone hauling. Sends nothing to the game. Optionally presses max in the refine dialog, and shares asteroid sightings (and the station, hotspot and player station lists the game shows) on a shared map (both off by default).
// @author       Celasha and Claude, thank you to Bromancing_Llama, creator of the Orefarer Tools wiki and calculators
// @license      CC-BY-NC-SA-4.0
// @match        https://play.orefarer.space/*
// @run-at       document-start
// @grant        none
// ==/UserScript==

/*
 * Thanks
 *
 * Bromancing_Llama created the Orefarer Tools community wiki and its calculators:
 * https://bromancing.github.io/Orefarer-Tools-wiki/
 * His "infinite mining / sustainable drone hauling" calculator was the basis for the Drones tab.
 */

(function () {
    'use strict';

    const VERSION = '1.28.0'; // Shown under Settings. Keep the same as @version above
    const DATA_KEY = 'orefarerTracker.data';
    const UI_KEY = 'orefarerTracker.ui';
    const SERVICES = { refiners: 'Refine', '3d_printers': 'Print', factories: 'Fabricate' };
    // Refined materials made from other refined materials: m³ of each input for one m³ of output
    const REFINED_FROM = {
        steel: { iron: 2.5, carbon: 0.5 },
        titanium_steel: { iron: 2.5, carbon: 0.75, titanium: 0.75 },
        fuel: { water: 5 },
    };
    // Alloys that can only be mined, with an alloy laser, and then refined
    const MINED_ALLOYS = {
        bronze: 'copper and tin',
        cupronickel: 'copper and nickel',
        invar: 'iron and nickel',
        silicarb: 'silicon and carbon',
    };
    // RECIPES START (written by tools/build-recipes.py)
    const RECIPES = {
        actuator: ["p",240,{"iron":2.0,"copper":1.0,"carbon":1.0}],
        airlock: ["f",1800,{"hull_panel":2.0,"pressure_vessel":2.0,"actuator":2.0,"circuit_board":1.0,"wiring_bundle":1.0}],
        asteroid_survey_radar: ["f",86400,{"titanium_steel_frame":5.0,"ceramic_liner":6.0,"sensor_array":8.0,"radiation_shield":5.0,"fuel_cartridge":1.0,"wiring_bundle":6.0,"circuit_board":6.0,"heat_sink":3.0}],
        auxiliary_fuel_tank_t1: ["f",86400,{"hull_panel":10.0,"structural_frame":10.0,"titanium_brace":10.0,"composite_panel":5.0,"actuator":5.0}],
        auxiliary_fuel_tank_t2: ["f",172800,{"hull_panel":20.0,"steel_frame":20.0,"titanium_brace":20.0,"composite_panel":10.0,"actuator":10.0}],
        auxiliary_fuel_tank_t3: ["f",259200,{"hull_panel":30.0,"titanium_steel_frame":30.0,"titanium_brace":30.0,"composite_panel":15.0,"actuator":15.0}],
        auxiliary_fuel_tank_t4: ["f",345600,{"silicarb_casing":40.0,"titanium_steel_frame":40.0,"pressure_vessel":40.0,"ceramic_liner":20.0,"heat_sink":10.0,"wiring_bundle":20.0}],
        boomerang: ["s",21600,{"iron":100.0,"copper":20.0,"titanium":50.0,"silicon":25.0,"carbon":100.0}],
        boomerang_t2: ["s",43200,{"iron":200.0,"copper":40.0,"titanium":100.0,"silicon":50.0,"carbon":200.0,"tin":10.0,"nickel":20.0}],
        boomerang_t3: ["s",86400,{"iron":400.0,"copper":80.0,"titanium":200.0,"silicon":100.0,"carbon":400.0,"tin":20.0,"nickel":40.0}],
        boomerang_t4: ["s",86400,{"silicarb":200.0,"titanium_steel":160.0,"steel":120.0,"bronze":60.0,"cupronickel":40.0,"invar":40.0,"gold":40.0,"silver":40.0,"tin":40.0,"nickel":80.0}],
        bronze_bee: ["f",28800,{"silicarb_casing":4.0,"titanium_steel_frame":4.0,"precision_servo":4.0,"drone_drive_assembly":2.0,"wiring_bundle":4.0,"gold_plated_circuit_board":4.0,"heat_sink":2.0,"sensor_array":2.0,"veyran_bronze_laser":1.0}],
        buscador_t1: ["s",86400,{"iron":80.0,"copper":40.0,"silicon":20.0,"carbon":40.0}],
        buscador_t2: ["s",259200,{"iron":720.0,"copper":360.0,"silicon":270.0,"carbon":270.0,"titanium":180.0,"gold":50.0}],
        buscador_t3: ["s",604800,{"iron":2160.0,"copper":1080.0,"silicon":810.0,"carbon":810.0,"titanium":540.0,"gold":150.0}],
        buscador_t4: ["s",604800,{"silicarb":1000.0,"titanium_steel":800.0,"steel":600.0,"bronze":300.0,"cupronickel":200.0,"invar":200.0,"gold":200.0,"silver":200.0}],
        carbon_bee: ["f",28800,{"silicarb_casing":4.0,"titanium_steel_frame":4.0,"precision_servo":4.0,"drone_drive_assembly":2.0,"wiring_bundle":4.0,"gold_plated_circuit_board":4.0,"heat_sink":2.0,"sensor_array":2.0,"carbon_mining_laser_t3":1.0}],
        carbon_fiber_hull_frame: ["p",600,{"titanium":4.0,"carbon":6.0}],
        carbon_laser_head: ["p",900,{"carbon":10.0,"iron":5.0}],
        carbon_mining_laser: ["f",5400,{"structural_frame":2.0,"wiring_bundle":2.0,"circuit_board":2.0,"heat_sink":2.0,"carbon_laser_head":2.0}],
        carbon_mining_laser_t2: ["f",21600,{"steel_frame":3.0,"wiring_bundle":3.0,"silver_plated_circuit_board":3.0,"heat_sink":3.0,"carbon_laser_head":3.0,"carbon_mining_laser":1.0}],
        carbon_mining_laser_t3: ["f",43200,{"titanium_steel_frame":5.0,"wiring_bundle":5.0,"gold_plated_circuit_board":5.0,"heat_sink":5.0,"carbon_laser_head":5.0,"carbon_mining_laser_t2":1.0}],
        carbon_mining_laser_t4: ["f",54000,{"titanium_steel_frame":5.0,"wiring_bundle":5.0,"gold_plated_circuit_board":5.0,"heat_sink":5.0,"carbon_laser_head":5.0,"silicarb_casing":1.0,"precision_servo":1.0,"carbon_mining_laser_t3":1.0}],
        cargo_expansion_t1: ["f",300,{"structural_frame":3.0,"hull_panel":2.0}],
        cargo_expansion_t2: ["f",43200,{"hull_panel":20.0,"titanium_brace":20.0,"composite_panel":10.0,"actuator":10.0}],
        cargo_expansion_t3: ["f",259200,{"hull_panel":30.0,"titanium_steel_frame":30.0,"titanium_brace":30.0,"composite_panel":15.0,"actuator":15.0}],
        cargo_expansion_t4: ["f",345600,{"silicarb_casing":50.0,"titanium_steel_frame":50.0,"precision_servo":40.0,"wiring_bundle":20.0}],
        celebration_drone: ["p",300,{"iron":2.0,"copper":1.0,"silicon":1.0}],
        ceramic_liner: ["p",300,{"silicon":3.0,"carbon":2.0}],
        chemical_fuel_cartridge: ["p",330,{"fuel":10.0,"carbon":1.0}],
        circuit_board: ["p",180,{"silicon":2.0,"copper":1.0}],
        composite_panel: ["p",360,{"carbon":4.0,"iron":2.0}],
        copper_bee: ["f",28800,{"silicarb_casing":4.0,"titanium_steel_frame":4.0,"precision_servo":4.0,"drone_drive_assembly":2.0,"wiring_bundle":4.0,"gold_plated_circuit_board":4.0,"heat_sink":2.0,"sensor_array":2.0,"copper_mining_laser_t3":1.0}],
        copper_laser_head: ["p",900,{"copper":11.0,"iron":4.0}],
        copper_mining_laser: ["f",4500,{"structural_frame":2.0,"wiring_bundle":2.0,"circuit_board":2.0,"heat_sink":2.0,"copper_laser_head":2.0}],
        copper_mining_laser_t2: ["f",18000,{"steel_frame":3.0,"wiring_bundle":3.0,"silver_plated_circuit_board":3.0,"heat_sink":3.0,"copper_laser_head":3.0,"copper_mining_laser":1.0}],
        copper_mining_laser_t3: ["f",36000,{"titanium_steel_frame":4.0,"wiring_bundle":4.0,"gold_plated_circuit_board":4.0,"heat_sink":4.0,"copper_laser_head":4.0,"copper_mining_laser_t2":1.0}],
        copper_mining_laser_t4: ["f",45000,{"titanium_steel_frame":4.0,"wiring_bundle":4.0,"gold_plated_circuit_board":4.0,"heat_sink":4.0,"copper_laser_head":4.0,"silicarb_casing":1.0,"precision_servo":1.0,"copper_mining_laser_t3":1.0}],
        cupronickel_bee: ["f",28800,{"silicarb_casing":4.0,"titanium_steel_frame":4.0,"precision_servo":4.0,"drone_drive_assembly":2.0,"wiring_bundle":4.0,"gold_plated_circuit_board":4.0,"heat_sink":2.0,"sensor_array":2.0,"veyran_cupronickel_laser":1.0}],
        dart_t1: ["s",32400,{"iron":150.0,"copper":30.0,"titanium":75.0,"silicon":37.5,"carbon":150.0}],
        dart_t2: ["s",64800,{"iron":300.0,"copper":60.0,"titanium":150.0,"silicon":75.0,"carbon":300.0}],
        dart_t3: ["s",129600,{"iron":600.0,"copper":120.0,"titanium":300.0,"silicon":150.0,"carbon":600.0}],
        dart_t4: ["s",129600,{"silicarb":300.0,"titanium_steel":240.0,"steel":180.0,"bronze":90.0,"cupronickel":60.0,"invar":60.0,"gold":60.0,"silver":60.0}],
        delivery_drone: ["f",1800,{"hull_panel":1.0,"circuit_board":1.0,"actuator":1.0,"heat_sink":1.0}],
        drone_bay_t1_1: ["f",21600,{"structural_frame":1.0,"wiring_bundle":1.0,"circuit_board":1.0,"actuator":1.0}],
        drone_bay_t1_2: ["f",21600,{"structural_frame":3.0,"wiring_bundle":3.0,"circuit_board":3.0,"actuator":3.0,"drone_bay_t1_1":1.0}],
        drone_bay_t2_1: ["f",21600,{"steel_frame":2.0,"wiring_bundle":2.0,"silver_plated_circuit_board":2.0,"actuator":2.0,"titanium_brace":2.0,"sensor_array":2.0,"drone_bay_t1_2":1.0}],
        drone_bay_t2_2: ["f",21600,{"steel_frame":6.0,"wiring_bundle":6.0,"silver_plated_circuit_board":6.0,"actuator":6.0,"titanium_brace":6.0,"sensor_array":6.0,"drone_bay_t2_1":1.0}],
        drone_bay_t3_1: ["f",21600,{"titanium_steel_frame":3.0,"wiring_bundle":3.0,"gold_plated_circuit_board":3.0,"actuator":3.0,"titanium_brace":3.0,"sensor_array":3.0,"radiation_shield":3.0,"composite_panel":3.0,"drone_bay_t2_2":1.0}],
        drone_bay_t3_2: ["f",21600,{"titanium_steel_frame":9.0,"wiring_bundle":9.0,"gold_plated_circuit_board":9.0,"actuator":9.0,"titanium_brace":9.0,"sensor_array":9.0,"radiation_shield":9.0,"composite_panel":9.0,"drone_bay_t3_1":1.0}],
        drone_bay_t4_1: ["f",27000,{"titanium_steel_frame":3.0,"wiring_bundle":3.0,"gold_plated_circuit_board":3.0,"actuator":3.0,"titanium_brace":3.0,"sensor_array":3.0,"radiation_shield":3.0,"composite_panel":3.0,"silicarb_casing":1.0,"precision_servo":1.0,"drone_bay_t3_2":1.0}],
        drone_bay_t4_2: ["f",27000,{"titanium_steel_frame":9.0,"wiring_bundle":9.0,"gold_plated_circuit_board":9.0,"actuator":9.0,"titanium_brace":9.0,"sensor_array":9.0,"radiation_shield":9.0,"composite_panel":9.0,"silicarb_casing":1.0,"precision_servo":1.0,"drone_bay_t4_1":1.0}],
        drone_design_package_t1: ["p",120,{"copper":1.0,"silicon":1.0}],
        drone_design_package_t2: ["p",360,{"steel":1.0,"copper":2.0,"silicon":2.0,"silver":1.0}],
        drone_design_package_t3: ["p",1440,{"titanium_steel":6.0,"copper":6.0,"silicon":8.0,"gold":4.0}],
        drone_design_package_t4: ["p",3600,{"titanium_steel":15.0,"silicarb":15.0,"bronze":10.0,"invar":6.0,"cupronickel":6.0,"silicon":6.0,"gold":2.0}],
        drone_drive_assembly: ["p",420,{"cupronickel":3.0,"titanium":2.0,"silicon":1.0,"carbon":1.0}],
        dust_collector: ["f",60,{"structural_frame":1.0,"wiring_bundle":1.0}],
        dust_collector_t2: ["f",900,{"steel_frame":3.0,"wiring_bundle":3.0,"circuit_board":2.0,"dust_collector":1.0}],
        dust_collector_t3: ["f",3600,{"titanium_steel_frame":5.0,"wiring_bundle":6.0,"silver_plated_circuit_board":3.0,"precision_servo":2.0,"dust_collector_t2":1.0}],
        dust_collector_t4: ["f",14400,{"titanium_steel_frame":10.0,"wiring_bundle":12.0,"gold_plated_circuit_board":5.0,"precision_servo":6.0,"sensor_array":4.0,"dust_collector_t3":1.0}],
        engine_t1_2: ["f",21600,{"structural_frame":3.0,"wiring_bundle":3.0,"circuit_board":3.0,"pressure_vessel":3.0,"heat_sink":3.0}],
        engine_t2_2: ["f",43200,{"steel_frame":6.0,"wiring_bundle":6.0,"silver_plated_circuit_board":6.0,"pressure_vessel":6.0,"heat_sink":6.0,"titanium_brace":6.0,"sensor_array":6.0,"engine_t1_2":1.0}],
        engine_t3_2: ["f",86400,{"titanium_steel_frame":9.0,"wiring_bundle":9.0,"gold_plated_circuit_board":9.0,"pressure_vessel":9.0,"heat_sink":9.0,"titanium_brace":9.0,"sensor_array":9.0,"radiation_shield":9.0,"composite_panel":9.0,"engine_t2_2":1.0}],
        engine_t4_2: ["f",108000,{"titanium_steel_frame":9.0,"wiring_bundle":9.0,"gold_plated_circuit_board":9.0,"pressure_vessel":9.0,"heat_sink":9.0,"titanium_brace":9.0,"sensor_array":9.0,"radiation_shield":9.0,"composite_panel":9.0,"silicarb_casing":1.0,"precision_servo":1.0,"engine_t3_2":1.0}],
        fabrication_arm: ["f",1800,{"structural_frame":2.0,"actuator":4.0,"circuit_board":2.0,"wiring_bundle":1.0,"titanium_brace":1.0,"gold_plated_circuit_board":1.0}],
        fuel_cartridge: ["p",360,{"uranium":1.0,"carbon":1.0}],
        fueled_engine_design_package_t1: ["p",660,{"copper":11.0,"silicon":11.0}],
        fueled_engine_design_package_t2: ["p",2280,{"tin":5.0,"nickel":5.0,"steel":11.0,"copper":22.0,"silicon":22.0,"silver":11.0}],
        fueled_engine_design_package_t3: ["p",6690,{"tin":10.0,"nickel":10.0,"titanium_steel":51.0,"copper":51.0,"silicon":67.0,"gold":34.0}],
        fueled_engine_design_package_t4: ["p",14100,{"tin":20.0,"nickel":20.0,"titanium_steel":107.0,"silicarb":107.0,"bronze":72.0,"invar":43.0,"cupronickel":43.0,"silicon":43.0,"gold":15.0}],
        fueled_laser_design_package_t1: ["p",120,{"copper":1.0,"silicon":1.0}],
        fueled_laser_design_package_t2: ["p",960,{"tin":5.0,"nickel":5.0,"steel":1.0,"copper":2.0,"silicon":2.0,"silver":1.0}],
        fueled_laser_design_package_t3: ["p",2640,{"tin":10.0,"nickel":10.0,"titanium_steel":6.0,"copper":6.0,"silicon":8.0,"gold":4.0}],
        fueled_laser_design_package_t4: ["p",6000,{"tin":20.0,"nickel":20.0,"titanium_steel":15.0,"silicarb":15.0,"bronze":10.0,"invar":6.0,"cupronickel":6.0,"silicon":6.0,"gold":2.0}],
        gold_bee: ["f",28800,{"silicarb_casing":4.0,"titanium_steel_frame":4.0,"precision_servo":4.0,"drone_drive_assembly":2.0,"wiring_bundle":4.0,"gold_plated_circuit_board":4.0,"heat_sink":2.0,"sensor_array":2.0,"gold_mining_laser_t3":1.0}],
        gold_laser_head: ["p",900,{"gold":7.0,"copper":5.0,"silicon":3.0}],
        gold_mining_laser: ["f",9000,{"structural_frame":3.0,"wiring_bundle":3.0,"circuit_board":3.0,"heat_sink":3.0,"gold_laser_head":3.0}],
        gold_mining_laser_t2: ["f",36000,{"steel_frame":5.0,"wiring_bundle":5.0,"silver_plated_circuit_board":5.0,"heat_sink":5.0,"gold_laser_head":5.0,"gold_mining_laser":1.0}],
        gold_mining_laser_t3: ["f",72000,{"titanium_steel_frame":8.0,"wiring_bundle":8.0,"gold_plated_circuit_board":8.0,"heat_sink":8.0,"gold_laser_head":8.0,"gold_mining_laser_t2":1.0}],
        gold_mining_laser_t4: ["f",90000,{"titanium_steel_frame":8.0,"wiring_bundle":8.0,"gold_plated_circuit_board":8.0,"heat_sink":8.0,"gold_laser_head":8.0,"silicarb_casing":1.0,"precision_servo":1.0,"gold_mining_laser_t3":1.0}],
        gold_plated_circuit_board: ["p",480,{"silicon":4.0,"copper":2.0,"gold":2.0}],
        habitat_module: ["f",1800,{"hull_panel":3.0,"steel_frame":2.0,"composite_panel":2.0,"pressure_vessel":2.0,"wiring_bundle":1.0,"silver_plated_circuit_board":1.0}],
        hauling_drone_t1_capacity: ["f",7200,{"structural_frame":1.0,"wiring_bundle":1.0,"circuit_board":1.0,"actuator":1.0}],
        hauling_drone_t1_speed: ["f",7200,{"structural_frame":1.0,"wiring_bundle":1.0,"circuit_board":1.0,"actuator":1.0}],
        hauling_drone_t2_capacity: ["f",14400,{"steel_frame":2.0,"wiring_bundle":2.0,"silver_plated_circuit_board":2.0,"actuator":2.0,"titanium_brace":2.0,"sensor_array":2.0,"hauling_drone_t1_capacity":1.0}],
        hauling_drone_t2_speed: ["f",14400,{"steel_frame":2.0,"wiring_bundle":2.0,"silver_plated_circuit_board":2.0,"actuator":2.0,"titanium_brace":2.0,"sensor_array":2.0,"hauling_drone_t1_speed":1.0}],
        hauling_drone_t3_capacity: ["f",28800,{"titanium_steel_frame":3.0,"wiring_bundle":3.0,"gold_plated_circuit_board":3.0,"actuator":3.0,"titanium_brace":3.0,"sensor_array":3.0,"radiation_shield":3.0,"composite_panel":3.0,"hauling_drone_t2_capacity":1.0}],
        hauling_drone_t3_speed: ["f",28800,{"titanium_steel_frame":3.0,"wiring_bundle":3.0,"gold_plated_circuit_board":3.0,"actuator":3.0,"titanium_brace":3.0,"sensor_array":3.0,"radiation_shield":3.0,"composite_panel":3.0,"hauling_drone_t2_speed":1.0}],
        hauling_ship_t1: ["s",86400,{"iron":80.0,"copper":40.0,"silicon":20.0,"carbon":40.0}],
        hauling_ship_t2: ["s",259200,{"iron":720.0,"copper":360.0,"silicon":270.0,"carbon":270.0,"titanium":180.0,"gold":100.0}],
        hauling_ship_t3: ["s",604800,{"iron":2160.0,"copper":1080.0,"silicon":810.0,"carbon":810.0,"titanium":540.0,"gold":300.0}],
        hauling_ship_t4: ["s",604800,{"silicarb":1000.0,"titanium_steel":800.0,"steel":600.0,"bronze":300.0,"cupronickel":200.0,"invar":200.0,"gold":400.0,"silver":200.0}],
        heat_exchanger: ["p",480,{"cupronickel":4.0,"copper":2.0,"titanium":2.0}],
        heat_sink: ["p",240,{"iron":2.0,"copper":2.0}],
        hull_panel: ["p",600,{"iron":8.0,"carbon":2.0}],
        invar_bee: ["f",28800,{"silicarb_casing":4.0,"titanium_steel_frame":4.0,"precision_servo":4.0,"drone_drive_assembly":2.0,"wiring_bundle":4.0,"gold_plated_circuit_board":4.0,"heat_sink":2.0,"sensor_array":2.0,"veyran_invar_laser":1.0}],
        iron_bee: ["f",28800,{"silicarb_casing":4.0,"titanium_steel_frame":4.0,"precision_servo":4.0,"drone_drive_assembly":2.0,"wiring_bundle":4.0,"gold_plated_circuit_board":4.0,"heat_sink":2.0,"sensor_array":2.0,"iron_mining_laser_t3":1.0}],
        iron_laser_head: ["p",900,{"iron":12.0,"copper":3.0}],
        iron_mining_laser: ["f",3600,{"structural_frame":1.0,"wiring_bundle":1.0,"circuit_board":1.0,"heat_sink":1.0,"iron_laser_head":1.0}],
        iron_mining_laser_t2: ["f",14400,{"steel_frame":2.0,"wiring_bundle":2.0,"silver_plated_circuit_board":2.0,"heat_sink":2.0,"iron_laser_head":2.0,"iron_mining_laser":1.0}],
        iron_mining_laser_t3: ["f",28800,{"titanium_steel_frame":3.0,"wiring_bundle":3.0,"gold_plated_circuit_board":3.0,"heat_sink":3.0,"iron_laser_head":3.0,"iron_mining_laser_t2":1.0}],
        iron_mining_laser_t4: ["f",36000,{"titanium_steel_frame":3.0,"wiring_bundle":3.0,"gold_plated_circuit_board":3.0,"heat_sink":3.0,"iron_laser_head":3.0,"silicarb_casing":1.0,"precision_servo":1.0,"iron_mining_laser_t3":1.0}],
        magnetic_pulse_coil: ["p",540,{"copper":4.0,"titanium":3.0,"silicon":2.0}],
        mobile_radar: ["f",86400,{"titanium_steel_frame":6.0,"ceramic_liner":8.0,"sensor_array":10.0,"radiation_shield":6.0,"fuel_cartridge":1.0,"wiring_bundle":8.0,"circuit_board":8.0,"heat_sink":4.0}],
        narwal_t1: ["s",86400,{"iron":80.0,"copper":40.0,"silicon":20.0,"carbon":40.0}],
        narwal_t2: ["s",259200,{"iron":720.0,"copper":360.0,"silicon":270.0,"carbon":270.0,"titanium":180.0,"gold":50.0}],
        narwal_t3: ["s",604800,{"iron":2160.0,"copper":1080.0,"silicon":810.0,"carbon":810.0,"titanium":540.0,"gold":150.0}],
        narwal_t4: ["s",604800,{"silicarb":1000.0,"titanium_steel":800.0,"steel":600.0,"bronze":300.0,"cupronickel":200.0,"invar":200.0,"gold":200.0,"silver":200.0}],
        nickel_bee: ["f",28800,{"silicarb_casing":4.0,"titanium_steel_frame":4.0,"precision_servo":4.0,"drone_drive_assembly":2.0,"wiring_bundle":4.0,"gold_plated_circuit_board":4.0,"heat_sink":2.0,"sensor_array":2.0,"nickel_mining_laser_t3":1.0}],
        nickel_laser_head: ["p",900,{"copper":4.0,"silicon":3.0,"iron":7.5,"uranium":0.5}],
        nickel_mining_laser_t2: ["f",28800,{"steel_frame":4.0,"wiring_bundle":4.0,"silver_plated_circuit_board":4.0,"heat_sink":4.0,"nickel_laser_head":4.0,"iron_mining_laser":1.0}],
        nickel_mining_laser_t3: ["f",57600,{"titanium_steel_frame":6.0,"wiring_bundle":6.0,"gold_plated_circuit_board":6.0,"heat_sink":6.0,"nickel_laser_head":6.0,"nickel_mining_laser_t2":1.0}],
        nickel_mining_laser_t4: ["f",72000,{"titanium_steel_frame":6.0,"wiring_bundle":6.0,"gold_plated_circuit_board":6.0,"heat_sink":6.0,"nickel_laser_head":6.0,"silicarb_casing":1.0,"precision_servo":1.0,"nickel_mining_laser_t3":1.0}],
        orbital_camera_assembly: ["f",1800,{"structural_frame":2.0,"sensor_array":3.0,"circuit_board":2.0,"wiring_bundle":1.0,"composite_panel":1.0,"actuator":2.0,"gold_plated_circuit_board":1.0}],
        ore_purifier_t3: ["f",432000,{"dust_collector_t2":3.0,"titanium_steel_frame":60.0,"precision_servo":60.0,"magnetic_pulse_coil":40.0,"silver_plated_circuit_board":40.0,"heat_sink":25.0}],
        ore_purifier_t4: ["f",604800,{"titanium_steel_frame":80.0,"precision_servo":60.0,"silicarb_casing":80.0,"gold_plated_circuit_board":40.0,"heat_sink":50.0,"ore_purifier_t3":1.0}],
        pioneer_1: ["s",604800,{"titanium_steel":2000.0,"silicarb":1500.0,"steel":1000.0,"invar":600.0,"bronze":400.0,"cupronickel":300.0,"gold":200.0,"silver":200.0}],
        porter: ["s",21600,{"iron":100.0,"copper":20.0,"titanium":50.0,"silicon":25.0,"carbon":100.0}],
        porter_t2: ["s",43200,{"iron":200.0,"copper":40.0,"titanium":100.0,"silicon":50.0,"carbon":200.0,"tin":10.0,"nickel":20.0}],
        porter_t3: ["s",86400,{"iron":400.0,"copper":80.0,"titanium":200.0,"silicon":100.0,"carbon":400.0,"tin":20.0,"nickel":40.0}],
        porter_t4: ["s",86400,{"silicarb":200.0,"titanium_steel":160.0,"steel":120.0,"bronze":60.0,"cupronickel":40.0,"invar":40.0,"gold":40.0,"silver":40.0,"tin":40.0,"nickel":80.0}],
        power_core: ["f",1800,{"silicarb_casing":2.0,"pressure_vessel":2.0,"radiation_shield":2.0,"heat_exchanger":2.0,"power_regulator":1.0,"precision_servo":1.0,"wiring_bundle":2.0,"gold_plated_circuit_board":1.0}],
        power_regulator: ["p",420,{"invar":3.0,"copper":2.0,"silicon":2.0}],
        precision_servo: ["p",360,{"bronze":3.0,"invar":2.0,"copper":1.0}],
        pressure_vessel: ["p",360,{"iron":4.0,"titanium":2.0}],
        printing_assembly: ["f",1800,{"structural_frame":2.0,"actuator":3.0,"circuit_board":2.0,"wiring_bundle":2.0,"heat_sink":1.0,"gold_plated_circuit_board":1.0}],
        radar_assembly: ["f",1800,{"structural_frame":2.0,"sensor_array":3.0,"circuit_board":2.0,"wiring_bundle":2.0,"radiation_shield":1.0,"heat_sink":1.0,"silver_plated_circuit_board":1.0}],
        radiation_shield: ["p",480,{"iron":3.0,"titanium":2.0,"carbon":3.0}],
        radio_receiver: ["f",1800,{"gold_plated_circuit_board":2.0,"structural_frame":2.0,"composite_panel":2.0,"sensor_array":3.0,"actuator":1.0,"wiring_bundle":2.0}],
        radio_transmitter: ["f",1800,{"gold_plated_circuit_board":2.0,"structural_frame":2.0,"composite_panel":1.0,"magnetic_pulse_coil":3.0,"wiring_bundle":2.0,"heat_sink":2.0}],
        refinery_core: ["f",1800,{"pressure_vessel":3.0,"ceramic_liner":3.0,"heat_sink":2.0,"structural_frame":1.0,"circuit_board":1.0,"gold_plated_circuit_board":1.0}],
        sensor_array: ["p",150,{"silicon":1.0,"copper":1.0,"gold":0.5}],
        ship_design_package_t1: ["p",360,{"iron":2.0,"copper":1.0,"silicon":2.0,"carbon":1.0}],
        ship_design_package_t2: ["p",1440,{"steel":6.0,"copper":6.0,"silicon":8.0,"silver":4.0}],
        ship_design_package_t3: ["p",5760,{"titanium_steel":24.0,"copper":24.0,"silicon":32.0,"gold":16.0}],
        ship_design_package_t4: ["p",14400,{"titanium_steel":60.0,"silicarb":60.0,"bronze":40.0,"invar":24.0,"cupronickel":24.0,"silicon":24.0,"gold":8.0}],
        ship_t1: ["s",86400,{"iron":80.0,"copper":40.0,"silicon":20.0,"carbon":40.0}],
        ship_t2: ["s",259200,{"iron":720.0,"copper":360.0,"silicon":270.0,"carbon":270.0,"titanium":180.0,"gold":50.0}],
        ship_t3: ["s",604800,{"iron":2160.0,"copper":1080.0,"silicon":810.0,"carbon":810.0,"titanium":540.0,"gold":150.0}],
        ship_t4: ["s",604800,{"silicarb":1000.0,"titanium_steel":800.0,"steel":600.0,"bronze":300.0,"cupronickel":200.0,"invar":200.0,"gold":200.0,"silver":200.0}],
        silicarb_bee: ["f",28800,{"silicarb_casing":4.0,"titanium_steel_frame":4.0,"precision_servo":4.0,"drone_drive_assembly":2.0,"wiring_bundle":4.0,"gold_plated_circuit_board":4.0,"heat_sink":2.0,"sensor_array":2.0,"veyran_silicarb_laser":1.0}],
        silicarb_casing: ["p",480,{"silicarb":6.0,"titanium":2.0}],
        silicon_bee: ["f",28800,{"silicarb_casing":4.0,"titanium_steel_frame":4.0,"precision_servo":4.0,"drone_drive_assembly":2.0,"wiring_bundle":4.0,"gold_plated_circuit_board":4.0,"heat_sink":2.0,"sensor_array":2.0,"silicon_mining_laser_t3":1.0}],
        silicon_laser_head: ["p",900,{"silicon":10.0,"copper":5.0}],
        silicon_mining_laser: ["f",5400,{"structural_frame":2.0,"wiring_bundle":2.0,"circuit_board":2.0,"heat_sink":2.0,"silicon_laser_head":2.0}],
        silicon_mining_laser_t2: ["f",21600,{"steel_frame":3.0,"wiring_bundle":3.0,"silver_plated_circuit_board":3.0,"heat_sink":3.0,"silicon_laser_head":3.0,"silicon_mining_laser":1.0}],
        silicon_mining_laser_t3: ["f",43200,{"titanium_steel_frame":5.0,"wiring_bundle":5.0,"gold_plated_circuit_board":5.0,"heat_sink":5.0,"silicon_laser_head":5.0,"silicon_mining_laser_t2":1.0}],
        silicon_mining_laser_t4: ["f",54000,{"titanium_steel_frame":5.0,"wiring_bundle":5.0,"gold_plated_circuit_board":5.0,"heat_sink":5.0,"silicon_laser_head":5.0,"silicarb_casing":1.0,"precision_servo":1.0,"silicon_mining_laser_t3":1.0}],
        silver_bee: ["f",28800,{"silicarb_casing":4.0,"titanium_steel_frame":4.0,"precision_servo":4.0,"drone_drive_assembly":2.0,"wiring_bundle":4.0,"gold_plated_circuit_board":4.0,"heat_sink":2.0,"sensor_array":2.0,"silver_mining_laser_t3":1.0}],
        silver_coin: ["p",300,{"silver":5.0}],
        silver_laser_head: ["p",900,{"silver":7.0,"copper":5.0,"silicon":3.0}],
        silver_mining_laser: ["f",9000,{"structural_frame":3.0,"wiring_bundle":3.0,"circuit_board":3.0,"heat_sink":3.0,"silver_laser_head":3.0}],
        silver_mining_laser_t2: ["f",36000,{"steel_frame":5.0,"wiring_bundle":5.0,"silver_plated_circuit_board":5.0,"heat_sink":5.0,"silver_laser_head":5.0,"silver_mining_laser":1.0}],
        silver_mining_laser_t3: ["f",72000,{"titanium_steel_frame":8.0,"wiring_bundle":8.0,"gold_plated_circuit_board":8.0,"heat_sink":8.0,"silver_laser_head":8.0,"silver_mining_laser_t2":1.0}],
        silver_mining_laser_t4: ["f",90000,{"titanium_steel_frame":8.0,"wiring_bundle":8.0,"gold_plated_circuit_board":8.0,"heat_sink":8.0,"silver_laser_head":8.0,"silicarb_casing":1.0,"precision_servo":1.0,"silver_mining_laser_t3":1.0}],
        silver_plated_circuit_board: ["p",480,{"silicon":4.0,"copper":2.0,"silver":2.0}],
        station_design_package_t4: ["p",900,{"iron":13.75,"copper":7.5,"silicon":5.75,"silicarb":5.5,"titanium":5.5,"carbon":4.5,"cupronickel":2.25,"invar":1.5,"gold":1.25,"bronze":1.0,"titanium_steel":0.75,"steel":0.5,"silver":0.25}],
        steel_bee: ["f",28800,{"silicarb_casing":4.0,"titanium_steel_frame":4.0,"precision_servo":4.0,"drone_drive_assembly":2.0,"wiring_bundle":4.0,"gold_plated_circuit_board":4.0,"heat_sink":2.0,"sensor_array":2.0,"veyran_steel_laser":1.0}],
        steel_frame: ["p",360,{"steel":6.0}],
        storage_container: ["f",1800,{"hull_panel":4.0,"structural_frame":3.0,"composite_panel":2.0,"actuator":1.0}],
        structural_frame: ["p",360,{"iron":6.0}],
        swarmkeeper_1: ["s",604800,{"silicarb":1500.0,"titanium_steel":1200.0,"steel":800.0,"bronze":400.0,"cupronickel":300.0,"invar":300.0,"gold":500.0,"silver":500.0}],
        tender_1: ["s",172800,{"silicarb":250.0,"titanium_steel":200.0,"cupronickel":150.0,"titanium":100.0,"silicon":100.0,"copper":100.0,"gold":50.0,"silver":50.0}],
        tin_bee: ["f",28800,{"silicarb_casing":4.0,"titanium_steel_frame":4.0,"precision_servo":4.0,"drone_drive_assembly":2.0,"wiring_bundle":4.0,"gold_plated_circuit_board":4.0,"heat_sink":2.0,"sensor_array":2.0,"tin_mining_laser_t3":1.0}],
        tin_laser_head: ["p",900,{"copper":9.5,"silicon":5.0,"uranium":0.5}],
        tin_mining_laser_t2: ["f",25200,{"steel_frame":4.0,"wiring_bundle":4.0,"silver_plated_circuit_board":4.0,"heat_sink":4.0,"tin_laser_head":4.0,"iron_mining_laser":1.0}],
        tin_mining_laser_t3: ["f",50400,{"titanium_steel_frame":6.0,"wiring_bundle":6.0,"gold_plated_circuit_board":6.0,"heat_sink":6.0,"tin_laser_head":6.0,"tin_mining_laser_t2":1.0}],
        tin_mining_laser_t4: ["f",63000,{"titanium_steel_frame":6.0,"wiring_bundle":6.0,"gold_plated_circuit_board":6.0,"heat_sink":6.0,"tin_laser_head":6.0,"silicarb_casing":1.0,"precision_servo":1.0,"tin_mining_laser_t3":1.0}],
        titanium_bee: ["f",28800,{"silicarb_casing":4.0,"titanium_steel_frame":4.0,"precision_servo":4.0,"drone_drive_assembly":2.0,"wiring_bundle":4.0,"gold_plated_circuit_board":4.0,"heat_sink":2.0,"sensor_array":2.0,"titanium_mining_laser_t3":1.0}],
        titanium_brace: ["p",240,{"titanium":3.0,"iron":1.0}],
        titanium_laser_head: ["p",900,{"titanium":8.0,"iron":4.0,"copper":3.0}],
        titanium_mining_laser: ["f",7200,{"structural_frame":2.0,"wiring_bundle":2.0,"circuit_board":2.0,"heat_sink":2.0,"titanium_laser_head":2.0}],
        titanium_mining_laser_t2: ["f",28800,{"steel_frame":4.0,"wiring_bundle":4.0,"silver_plated_circuit_board":4.0,"heat_sink":4.0,"titanium_laser_head":4.0,"titanium_mining_laser":1.0}],
        titanium_mining_laser_t3: ["f",57600,{"titanium_steel_frame":6.0,"wiring_bundle":6.0,"gold_plated_circuit_board":6.0,"heat_sink":6.0,"titanium_laser_head":6.0,"titanium_mining_laser_t2":1.0}],
        titanium_mining_laser_t4: ["f",72000,{"titanium_steel_frame":6.0,"wiring_bundle":6.0,"gold_plated_circuit_board":6.0,"heat_sink":6.0,"titanium_laser_head":6.0,"silicarb_casing":1.0,"precision_servo":1.0,"titanium_mining_laser_t3":1.0}],
        titanium_steel_bee: ["f",28800,{"silicarb_casing":4.0,"titanium_steel_frame":4.0,"precision_servo":4.0,"drone_drive_assembly":2.0,"wiring_bundle":4.0,"gold_plated_circuit_board":4.0,"heat_sink":2.0,"sensor_array":2.0,"veyran_titanium_steel_laser":1.0}],
        titanium_steel_frame: ["p",360,{"titanium_steel":6.0}],
        uranium_bee: ["f",28800,{"silicarb_casing":4.0,"titanium_steel_frame":4.0,"precision_servo":4.0,"drone_drive_assembly":2.0,"wiring_bundle":4.0,"gold_plated_circuit_board":4.0,"heat_sink":2.0,"sensor_array":2.0,"uranium_mining_laser_t3":1.0}],
        uranium_laser_head: ["p",900,{"uranium":6.0,"silicon":5.0,"copper":4.0}],
        uranium_mining_laser: ["f",10800,{"structural_frame":3.0,"wiring_bundle":3.0,"circuit_board":3.0,"heat_sink":3.0,"uranium_laser_head":3.0}],
        uranium_mining_laser_t2: ["f",43200,{"steel_frame":6.0,"wiring_bundle":6.0,"silver_plated_circuit_board":6.0,"heat_sink":6.0,"uranium_laser_head":6.0,"uranium_mining_laser":1.0}],
        uranium_mining_laser_t3: ["f",86400,{"titanium_steel_frame":9.0,"wiring_bundle":9.0,"gold_plated_circuit_board":9.0,"heat_sink":9.0,"uranium_laser_head":9.0,"uranium_mining_laser_t2":1.0}],
        uranium_mining_laser_t4: ["f",108000,{"titanium_steel_frame":9.0,"wiring_bundle":9.0,"gold_plated_circuit_board":9.0,"heat_sink":9.0,"uranium_laser_head":9.0,"silicarb_casing":1.0,"precision_servo":1.0,"uranium_mining_laser_t3":1.0}],
        veyran_bronze_laser: ["f",57600,{"titanium_steel_frame":6.0,"wiring_bundle":6.0,"gold_plated_circuit_board":6.0,"heat_sink":6.0,"copper_laser_head":3.0,"tin_laser_head":3.0,"copper_mining_laser_t2":1.0}],
        veyran_bronze_laser_t4: ["f",72000,{"titanium_steel_frame":6.0,"wiring_bundle":6.0,"gold_plated_circuit_board":6.0,"heat_sink":6.0,"copper_laser_head":3.0,"tin_laser_head":3.0,"silicarb_casing":1.0,"precision_servo":1.0,"veyran_bronze_laser":1.0}],
        veyran_cupronickel_laser: ["f",57600,{"titanium_steel_frame":6.0,"wiring_bundle":6.0,"gold_plated_circuit_board":6.0,"heat_sink":6.0,"copper_laser_head":3.0,"nickel_laser_head":3.0,"copper_mining_laser_t2":1.0}],
        veyran_cupronickel_laser_t4: ["f",72000,{"titanium_steel_frame":6.0,"wiring_bundle":6.0,"gold_plated_circuit_board":6.0,"heat_sink":6.0,"copper_laser_head":3.0,"nickel_laser_head":3.0,"silicarb_casing":1.0,"precision_servo":1.0,"veyran_cupronickel_laser":1.0}],
        veyran_invar_laser: ["f",86400,{"titanium_steel_frame":8.0,"wiring_bundle":8.0,"gold_plated_circuit_board":8.0,"heat_sink":8.0,"iron_laser_head":3.0,"nickel_laser_head":3.0,"iron_mining_laser_t2":1.0}],
        veyran_invar_laser_t4: ["f",108000,{"titanium_steel_frame":8.0,"wiring_bundle":8.0,"gold_plated_circuit_board":8.0,"heat_sink":8.0,"iron_laser_head":3.0,"nickel_laser_head":3.0,"silicarb_casing":1.0,"precision_servo":1.0,"veyran_invar_laser":1.0}],
        veyran_silicarb_laser: ["f",57600,{"titanium_steel_frame":6.0,"wiring_bundle":6.0,"gold_plated_circuit_board":6.0,"heat_sink":6.0,"silicon_laser_head":3.0,"carbon_laser_head":3.0,"silicon_mining_laser_t2":1.0}],
        veyran_silicarb_laser_t4: ["f",72000,{"titanium_steel_frame":6.0,"wiring_bundle":6.0,"gold_plated_circuit_board":6.0,"heat_sink":6.0,"silicon_laser_head":3.0,"carbon_laser_head":3.0,"silicarb_casing":1.0,"precision_servo":1.0,"veyran_silicarb_laser":1.0}],
        veyran_steel_laser: ["f",57600,{"titanium_steel_frame":6.0,"wiring_bundle":6.0,"gold_plated_circuit_board":6.0,"heat_sink":6.0,"iron_laser_head":3.0,"carbon_laser_head":3.0,"iron_mining_laser_t2":1.0}],
        veyran_steel_laser_t4: ["f",72000,{"titanium_steel_frame":6.0,"wiring_bundle":6.0,"gold_plated_circuit_board":6.0,"heat_sink":6.0,"iron_laser_head":3.0,"carbon_laser_head":3.0,"silicarb_casing":1.0,"precision_servo":1.0,"veyran_steel_laser":1.0}],
        veyran_titanium_steel_laser: ["f",86400,{"titanium_steel_frame":8.0,"wiring_bundle":8.0,"gold_plated_circuit_board":8.0,"heat_sink":8.0,"iron_laser_head":3.0,"titanium_laser_head":3.0,"iron_mining_laser_t2":1.0}],
        veyran_titanium_steel_laser_t4: ["f",108000,{"titanium_steel_frame":8.0,"wiring_bundle":8.0,"gold_plated_circuit_board":8.0,"heat_sink":8.0,"iron_laser_head":3.0,"titanium_laser_head":3.0,"silicarb_casing":1.0,"precision_servo":1.0,"veyran_titanium_steel_laser":1.0}],
        wayfarer: ["s",21600,{"iron":100.0,"copper":20.0,"titanium":50.0,"silicon":25.0,"carbon":100.0}],
        wayfarer_bay_t1: ["f",86400,{"hull_panel":20.0,"structural_frame":20.0,"titanium_brace":20.0,"composite_panel":10.0,"actuator":10.0}],
        wayfarer_bay_t2: ["f",172800,{"hull_panel":40.0,"steel_frame":40.0,"titanium_brace":40.0,"composite_panel":20.0,"actuator":20.0,"wayfarer_bay_t1":1.0}],
        wayfarer_bay_t3: ["f",259200,{"hull_panel":60.0,"titanium_steel_frame":60.0,"titanium_brace":60.0,"composite_panel":30.0,"actuator":30.0,"wayfarer_bay_t2":1.0}],
        wayfarer_bay_t4: ["f",345600,{"silicarb_casing":100.0,"titanium_steel_frame":100.0,"precision_servo":80.0,"wiring_bundle":40.0,"wayfarer_bay_t3":1.0}],
        wayfarer_t2: ["s",43200,{"iron":200.0,"copper":40.0,"titanium":100.0,"silicon":50.0,"carbon":200.0}],
        wayfarer_t3: ["s",86400,{"iron":400.0,"copper":80.0,"titanium":200.0,"silicon":100.0,"carbon":400.0}],
        wayfarer_t4: ["s",86400,{"silicarb":200.0,"titanium_steel":160.0,"steel":120.0,"bronze":60.0,"cupronickel":40.0,"invar":40.0,"gold":40.0,"silver":40.0}],
        wiring_bundle: ["p",180,{"copper":3.0}],
    };
    // Ships: id -> [ship type, tier, name]
    const HULLS = {
        ship_t1: ["mining",1,"Delver I"],
        ship_t2: ["mining",2,"Delver II"],
        ship_t3: ["mining",3,"Delver III"],
        ship_t4: ["mining",4,"Delver IV"],
        buscador_t1: ["buscador",1,"Buscador I"],
        buscador_t2: ["buscador",2,"Buscador II"],
        buscador_t3: ["buscador",3,"Buscador III"],
        buscador_t4: ["buscador",4,"Buscador IV"],
        hauling_ship_t1: ["hauling",1,"Atlas I"],
        hauling_ship_t2: ["hauling",2,"Atlas II"],
        hauling_ship_t3: ["hauling",3,"Atlas III"],
        hauling_ship_t4: ["hauling",4,"Atlas IV"],
        swarmkeeper_1: ["swarmkeeper",4,"Swarmkeeper I"],
        pioneer_1: ["pioneer",4,"Pioneer I"],
        tender_1: ["tender",4,"Tender I"],
        wayfarer: ["personnel",1,"Wayfarer"],
        wayfarer_t2: ["personnel",2,"Wayfarer II"],
        wayfarer_t3: ["personnel",3,"Wayfarer III"],
        wayfarer_t4: ["personnel",4,"Wayfarer IV"],
        dart_t1: ["dart",1,"Dart I"],
        dart_t2: ["dart",2,"Dart II"],
        dart_t3: ["dart",3,"Dart III"],
        dart_t4: ["dart",4,"Dart IV"],
        porter: ["porter",1,"Porter"],
        porter_t2: ["porter",2,"Porter II"],
        porter_t3: ["porter",3,"Porter III"],
        porter_t4: ["porter",4,"Porter IV"],
        boomerang: ["boomerang",1,"Boomerang"],
        boomerang_t2: ["boomerang",2,"Boomerang II"],
        boomerang_t3: ["boomerang",3,"Boomerang III"],
        boomerang_t4: ["boomerang",4,"Boomerang IV"],
        narwal_t1: ["narwal",1,"Narwhal I"],
        narwal_t2: ["narwal",2,"Narwhal II"],
        narwal_t3: ["narwal",3,"Narwhal III"],
        narwal_t4: ["narwal",4,"Narwhal IV"],
    };
    // RECIPES END
    const MIN_MASS = 1; // Deposits smaller than this are treated as mined out
    const MAX_ROWS = 300;
    // The game's names that differ from the item id in title case
    const NAMES = {
        fuel: 'Liquid Hydrogen',
        chemical_fuel_cartridge: 'Liquid Hydrogen Cartridge',
        fuel_cartridge: 'Nuclear Fuel Cartridge',
        silver_plated_circuit_board: 'Silver-plated Circuit Board',
        gold_plated_circuit_board: 'Gold-plated Circuit Board',
        printer_manual_v2: 'Printer Manual',
        fabricator_manual_v2: 'Fabricator Manual',
    };
    // Hauling drones as the game defines them: m³ carried, seconds per distance, tank m³, fuel m³ per distance
    const DRONES = Object.fromEntries(
        [
            [1, 'capacity', 35, 120],
            [1, 'speed', 20, 90],
            [2, 'capacity', 45, 100],
            [2, 'speed', 25, 75],
            [3, 'capacity', 55, 86],
            [3, 'speed', 30, 50],
        ].map(([tier, type, cargo, seconds]) => [
            `hauling_drone_t${tier}_${type}`,
            {
                name: `T${tier} ${type === 'speed' ? 'Speed' : 'Capacity'} Drone`,
                tier,
                cargo,
                seconds,
                tank: tier * 2,
                burn: (tier * (type === 'capacity' ? 10 : 5)) / 100,
            },
        ])
    );

    // data.jobs: job id -> job. data.stations: id -> { name, x, y, checkedAt }.
    // data.asteroids: "x,y" -> { x, y, seenAt, deposits }. Times are epoch seconds.
    const data = load(DATA_KEY, {
        selfId: null,
        position: null,
        clockOffset: 0,
        jobs: {},
        stations: {},
        asteroids: {},
        mining: null, // Your laser, talent multipliers and ship limits
    });
    const ui = load(UI_KEY, {
        x: 12,
        y: 80,
        tab: 'production',
        collapsed: false,
        width: null, // Panel width and content height in pixels, once you have resized it
        height: null,
        search: '',
        sort: 'distance',
        sortReverse: false,
        sorts: null, // Asteroid sorting, first level first: [{ key, reverse }]
        fleet: null, // [{ id, qty }] once you change it
        distance: '',
        stationSearch: '',
        invSearch: '',
        invSort: 'name',
        invReverse: false,
        invGroup: 'category', // category, tier, place or none
        invClosed: [], // Inventory groups you have folded away
        stationSort: 'distance',
        craftItem: '',
        craftQty: 1,
        craftList: null, // Your craft log: [{ id, qty }]
        makeBlueprint: true, // Plan the design packages for a ship blueprint you do not have
        skillTarget: null, // Captain level you are aiming for
        autoMax: false, // Fill in amounts in the game's dialogs. Off unless you turn it on
        lanes: 1, // How many lanes to split what you can make across. 1 fills in all of it
        countReady: true, // Count market goods waiting to be collected as yours
        countListed: true, // Count goods you have listed for sale as yours
        showAlloys: true, // Alloy deposits on the Asteroids tab
        profitAt: 'sell', // Which price profit is worked out at: asking prices, or the best buy orders
        market: 'all', // Whose prices: 'all' (the best of every market seen), 'here', or a station's 'x,y'
        nowIdle: false, // List idle facilities on the Now tab, under Could be doing
        planSlingshots: false, // Plan trips by slingshot where one is clearly quicker. Off: fly straight, slingshots shown beside
        mapShare: false, // Share asteroid sightings with the shared map. Off unless you turn it on, with a key
        mapKey: '', // Your key for it
        profitSort: 'hour',
        profitReverse: false,
        profitSearch: '',
        profitFromStock: false,
        xpSkill: 'printer', // Whose XP the Profit tab's XP columns count
        xpLevelOnly: false, // On the Profit tab, only recipes your level of that skill allows
        hiddenNotices: [], // Kinds of pop-up notice you have hidden
        hideTimeUntilFull: false, // Hide the game's own figure while drones keep up
        showHotspots: true, // Name each hotspot on the game's map
        showShared: true, // Ring asteroids others found on the game's map, while sharing
        showRange: true, // Outline how far one flight can go
        showDestination: true, // Glow on the tile you are flying to
        warnLaser: true, // Say so when you set off for something your fitted laser cannot mine
        mapZoom: 6, // The Map tab: pixels for one tile, where it is centred (null follows your ship), and one material
        mapCentre: null,
        mapMaterial: '',
        lastTab: 'production', // Where the cogwheel goes back to
    });
    const openItems = new Set(); // Inventory rows showing where the item is
    const openStations = new Set(); // Station ids whose storage is showing
    const openDeposits = new Set(); // "x,y,material" of nonstop deposits showing their figures

    function load(key, fallback) {
        try {
            return { ...fallback, ...JSON.parse(localStorage.getItem(key)) };
        } catch {
            return fallback;
        }
    }

    function save(key, value) {
        try {
            localStorage.setItem(key, JSON.stringify(value));
        } catch (error) {
            console.warn('[OrefarerTracker] Could not save:', error);
        }
    }

    const serverNow = () => Date.now() / 1000 + data.clockOffset;
    // Your own record as the game sent it, for the same purpose as the locations below. Not saved.
    let ownState = null;
    // Locations as the game sent them, which later patches apply to. Not saved.
    const locations = new Map();

    // ---------------------------------------------------------------- Reading messages

    function noteStation(station) {
        if (!station?.id) return null;
        const known = (data.stations[station.id] ??= { checkedAt: null });
        known.name = station.name ?? known.name;
        known.x = station.x ?? known.x;
        known.y = station.y ?? known.y;
        for (const key of ['faction', 'specialty', 'machines', 'phase', 'jobCount', 'stationType']) {
            if (station[key] !== undefined) known[key] = station[key];
        }
        return known;
    }

    function saveJob(job, stationId) {
        if (!job?.id || !data.selfId || job.guestId !== data.selfId) return;
        if (data.stations[stationId]) data.stations[stationId].used = true; // You have had a job here
        data.jobs[job.id] = {
            id: job.id,
            stationId,
            kind: job.kind,
            itemId: job.itemId ?? job.materialId,
            amount: job.outputAmount,
            input: job.inputAmount ?? null, // Ore put into a refine job
            completesAt: job.completesAt ?? null,
        };
    }

    /**
     * The item a tuned module is. Tuning renames it, with the rank and how much of the bonus is used:
     * veyran_invar_laser__t2_4710630000 is a Veyran Invar Laser. Matches the game's own pattern
     */
    const untuned = (id) => (typeof id === 'string' ? id.replace(/__t[1-5](?:_[1-9]\d{0,10})?$/, '') : id);

    const storedItem = ({ materialId, itemId, kind, quality, amount }) => ({
        id: untuned(materialId ?? itemId),
        kind,
        quality,
        amount: Number(amount),
    });

    /** Moving things in or out of a station sends just its new storage list, not the whole station */
    function readStoragePatch(operations) {
        for (const { op, path, value } of operations) {
            const field = path?.at(-1);
            if (op !== 'set' || (field !== 'inventory' && field !== 'usedSlots')) continue;
            let stationId = null;
            if (path[0] === 'playerStations') stationId = path.at(-2) === 'origin' ? data.originId : path.at(-2);
            else if (path[0] === 'station') stationId = data.dockedId;
            const known = data.stations[stationId];
            if (!known) continue;
            if (field === 'usedSlots') {
                if (known.slotVolume > 0 && Number.isFinite(value)) {
                    known.room = Math.max(0, known.slotCapacity - value) * known.slotVolume;
                    known.roomAt = serverNow();
                }
                continue;
            }
            // As with jobs, closing a panel may send an empty list. Believe one only if no slots are in use
            const emptied = operations.some(
                (other) => other.path?.join('/') === [...path.slice(0, -1), 'usedSlots'].join('/') && other.value === 0
            );
            if (!Array.isArray(value) || (!value.length && !emptied && stationId !== data.originId)) continue;
            known.storage = value.map(storedItem);
            known.storageAt = serverNow();
        }
    }

    /**
     * A station's own job list replaces what was saved for it, so collected jobs drop out.
     * An empty list with a non-zero jobCount only means the details were not sent.
     */
    function readStation(station, viewed = false, full = false, exact = false) {
        const known = noteStation(station);
        if (known && station.slotVolume > 0) {
            // Kept for working out the room again when only the used slots change
            Object.assign(known, { slotVolume: station.slotVolume, slotCapacity: station.slotCapacity });
            data.slotVolume = station.slotVolume; // A slot is the same size at every station: it goes by you
        }
        if (known && station.slotVolume > 0 && Number.isFinite(station.usedSlots)) {
            known.room = Math.max(0, station.slotCapacity - station.usedSlots) * station.slotVolume; // m³ in empty slots
            known.roomAt = serverNow();
        }
        // The station in view has just been read in full, so its shorter listing leaves it as it is
        if (known && !exact && Array.isArray(station.inventory)) {
            // A full snapshot lists every station's storage, empty ones too. Elsewhere an empty list may only mean a
            // panel was closed
            if (station.inventory.length || viewed || full || station.id === data.originId) {
                known.storage = station.inventory.map(storedItem);
                known.storageAt = serverNow();
                // Other stations come without their used slots: one a stack, as the game counts them
                const slots = station.capacity?.slots ?? station.slotCount;
                if (!(station.slotVolume > 0) && slots > 0 && data.slotVolume > 0) {
                    known.room = Math.max(0, slots - station.inventory.length) * data.slotVolume;
                    known.roomAt = serverNow();
                }
            }
        }
        if (known && data.selfId && station.market) readMarket(known, station.market);
        if (!known || !data.selfId || !Array.isArray(station.jobs)) return;
        if (station.jobs.length === 0 && station.jobCount !== 0) return;
        const still = new Set(station.jobs.map((job) => job.id));
        for (const job of Object.values(data.jobs)) {
            if (job.stationId !== station.id) continue;
            if (!still.has(job.id)) noteCollected(job);
            delete data.jobs[job.id];
        }
        for (const job of station.jobs) saveJob(job, station.id);
        known.checkedAt = serverNow();
    }

    // Player stations (the game's player bases) as the map lists them: id -> the name the game shows. Not saved
    const baseNames = new Map();
    // And what the game shows of each, for the shared map: id -> { name, x, y, owner, services, public }. Not saved
    const baseSites = new Map();
    const baseName = (site) => site.customName || (site.ownerName ? `${site.ownerName}’s Player Station` : null);

    function readBaseList(sites) {
        if (!Array.isArray(sites)) return;
        for (const site of sites) {
            const name = site?.id && baseName(site);
            if (!name) continue;
            baseNames.set(site.id, name);
            if (Number.isInteger(site.x) && Number.isInteger(site.y)) {
                baseSites.set(site.id, {
                    name,
                    x: site.x,
                    y: site.y,
                    owner: typeof site.ownerName === 'string' ? site.ownerName : null,
                    services: Array.isArray(site.services) ? site.services.filter((one) => typeof one === 'string') : [],
                    // The owner's choice. One not public only reaches members of the shared map
                    public: site.publiclyVisible === true,
                });
            }
            if (data.stations[site.id]?.playerBase) data.stations[site.id].name = name; // Renamed since
        }
    }

    /**
     * A player station's panel, as the game fetches it on opening: your jobs there and your rented storage. Nothing
     * live says when they change, so this is as of the last time the panel was opened. Times go as the game's own:
     * from when it was fetched, or from a queued job's planned start
     */
    function readBase(answer) {
        const base = answer?.base;
        if (!base?.id || !Array.isArray(base.jobs) || !data.selfId) return false;
        const at = Number.isFinite(answer.updatedAt) ? answer.updatedAt : serverNow();
        const jobs = base.jobs.map((job) => {
            let completesAt = job.completesAt ?? null;
            if (job.paused || job.reservationBlocked || job.waitingForLane) completesAt = null;
            else if (job.remaining > 0) completesAt = (job.scheduledStartAt ?? at) + job.remaining;
            else if (job.remaining === 0) completesAt ??= at;
            return {
                ...job,
                itemId: job.outputId ?? job.itemId,
                // Part may have been collected already
                outputAmount: job.remainingOutputAmount ?? job.outputAmount,
                completesAt,
            };
        });
        const station = {
            id: base.id,
            name: base.customName || baseNames.get(base.id) || `Player station at ${base.x}, ${base.y}`,
            x: base.x,
            y: base.y,
            jobs,
            jobCount: jobs.filter((job) => job.guestId === data.selfId).length,
        };
        if (Array.isArray(base.inventory)) station.inventory = base.inventory;
        readStation(station, true);
        const known = data.stations[base.id];
        known.playerBase = true;
        known.lanes = (base.lanes ?? []).map((lane) => lane.lane).filter(Boolean);
        return true;
    }

    const marketItem = (entry, quantity) => ({
        key: entry.id,
        id: untuned(entry.itemId ?? entry.materialId),
        kind: entry.kind,
        quality: entry.quality,
        amount: Number(quantity),
    });
    const isListing = (order) => order?.guestId === data.selfId && order.side === 'sell';
    const listing = (order) => marketItem(order, order.remaining ?? order.quantity);
    const delivery = (entry) => marketItem(entry, entry.quantity ?? entry.amount);

    // The order book of the item you have open comes as one entry for each price, which is the only place quantities
    // are sent. It is remembered by item, for showing how much the best price is good for.
    const isLevel = (order) => String(order?.id).startsWith('level:');
    const level = ({ side, price, remaining, quantity }) => [side, price, remaining ?? quantity];

    function readBook(market) {
        const product = market.bookProduct;
        if (!product?.itemId || !Array.isArray(market.orders)) return;
        const own = market.orders.filter(
            (order) => isLevel(order) && order.kind === product.kind && order.itemId === product.itemId
        );
        data.books ??= {};
        data.books[`${product.kind}:${product.itemId}`] = {
            at: serverNow(),
            levels: Object.fromEntries(own.map((order) => [order.id, level(order)])),
        };
    }

    /** A change to one price of a book already seen */
    function patchBook(op, id, value) {
        const [, kind, itemId] = String(id).split(':');
        const book = data.books?.[`${kind}:${itemId}`];
        if (!book) return;
        if (op === 'set') book.levels[id] = level(value);
        else delete book.levels[id];
        book.at = serverNow();
    }

    /** How many the best price is good for, if its book has been seen and still agrees with that price */
    function topOrder(key, side) {
        const from = data.priceFrom?.[key]?.[side];
        if (from?.quantity != null) return { quantity: from.quantity, age: serverNow() - from.at };
        const book = data.books?.[key];
        const price = priceOf(key, side);
        // The book is of the market you have open, which may not be where the price is from
        if (from?.where && data.position && from.where !== `${Math.round(data.position.x)},${Math.round(data.position.y)}`) {
            return null;
        }
        if (!book || price === null) return null;
        const orders = Object.values(book.levels).filter((entry) => entry[0] === side);
        const prices = orders.map((entry) => entry[1]);
        if (!prices.length || (side === 'buy' ? Math.max(...prices) : Math.min(...prices)) !== price) return null;
        const quantity = orders.filter((entry) => entry[1] === price).reduce((sum, entry) => sum + entry[2], 0);
        return { quantity, age: serverNow() - book.at };
    }

    /** "×12" after a price, or "×?" until that item's book has been opened */
    function orderSize(key, side) {
        const top = topOrder(key, side);
        const word = side === 'buy' ? 'bid for' : 'asked for';
        return element('span', {
            className: 'explained muted',
            textContent: top ? `×${amount(top.quantity)}` : '×?',
            title: top
                ? `${amount(top.quantity)} ${word} at this price, as of ${duration(top.age)} ago.`
                : "How many at this price is not known. Search for the item in the game's market to see it.",
        });
    }

    /** What a station's market holds for you: goods listed for sale, and goods waiting to be collected */
    function readMarket(known, market) {
        if (Array.isArray(market.orders)) known.listed = market.orders.filter(isListing).map(listing);
        if (Array.isArray(market.deliveries)) known.ready = market.deliveries.map(delivery);
        readBook(market);
        known.marketAt = serverNow();
    }

    /** Changes to single orders and deliveries after the market has been sent */
    function readMarketPatch(operations) {
        // As with jobs, closing a panel can remove everything and then empty the list
        const emptied = new Set(
            operations.filter((op) => op.op === 'order' && op.ids?.length === 0).map((op) => op.path?.join('/'))
        );
        for (const { op, path, value } of operations) {
            if (!Array.isArray(path) || path.at(-3) !== 'market') continue;
            const list = path.at(-2);
            if (list !== 'orders' && list !== 'deliveries') continue;
            // Closing the panel empties the list; that does not mean the orders have gone
            const closing = op === 'remove' && emptied.has(path.slice(0, -1).join('/'));
            if (list === 'orders' && (op === 'set' || op === 'remove') && !closing && isLevel({ id: path.at(-1) })) {
                patchBook(op, path.at(-1), value);
                continue;
            }
            let stationId = null;
            if (path[0] === 'playerStations') stationId = path.at(-4) === 'origin' ? data.originId : path.at(-4);
            else if (path[0] === 'station') stationId = data.dockedId;
            const known = data.stations[stationId];
            if (!known || (op !== 'set' && op !== 'remove')) continue;
            if (op === 'remove' && emptied.has(path.slice(0, -1).join('/'))) continue;
            const field = list === 'orders' ? 'listed' : 'ready';
            const rest = (known[field] ?? []).filter((item) => item.key !== path.at(-1));
            if (op === 'set' && (list === 'deliveries' || isListing(value))) {
                rest.push(list === 'orders' ? listing(value) : delivery(value));
            }
            known[field] = rest;
            known.marketAt = serverNow();
        }
    }

    function readLocation(location) {
        if (!Number.isFinite(location?.x) || !Number.isFinite(location?.y) || location.asteroid === undefined) return;
        const key = `${location.x},${location.y}`;
        locations.set(key, location);
        if (!location.asteroid) {
            // An empty tile is only news to the shared map where an asteroid was
            if (data.asteroids[key]) queueSighting(key, null);
            delete data.asteroids[key];
            return;
        }
        // The game sends a tile again when you pick it or fly to it, so what you knew before that is kept too
        const before = data.asteroids[key];
        const now = serverNow();
        data.asteroids[key] = {
            x: location.x,
            y: location.y,
            id: location.asteroid.id,
            seenAt: now,
            seenBefore: before ? (now - before.seenAt > 600 ? before.seenAt : before.seenBefore) : undefined,
            sampledAt: location.asteroid.massSimulation?.sampledAt ?? null,
            deposits: (location.asteroid.deposits ?? []).map((deposit) => ({
                material: deposit.name ?? deposit.id,
                mass: Number(deposit.mass),
                quality: Number(deposit.quality),
                // m³ per second everyone together was taking when this was sent
                drain: Number(location.asteroid.massSimulation?.rates?.[deposit.id] ?? 0),
            })),
        };
        queueSighting(key, data.asteroids[key]);
    }

    // ---------------------------------------------------------------- Shared asteroid map
    // Off unless you give it a server and key in Settings. Only asteroids you see yourself are sent: the tile, what is
    // in it and when. Also the game's station and hotspot lists, the same for every player. Never your position,
    // route, cargo or anything else. What comes back is checked before use.

    const SYNC_EVERY = 30; // Seconds between visits to the map server
    const RESEND_AFTER = 1800; // An unchanged asteroid is sent again after this long, so the map knows it is still there
    const PLACES_EVERY = 3600; // Stations and hotspots go when they change, and at least this often
    let placesSent = { look: null, at: 0 };
    const outbox = new Map(); // 'x,y' -> { sighting, look }, your sightings waiting to go
    const sent = new Map(); // 'x,y' -> { at, look } of the last one sent
    let syncing = false;
    const mapStatus = { at: null, error: null, sent: 0, received: 0 };
    const MAP_SERVER = 'https://orefarer-map.orefasha-map.workers.dev'; // The shared map, run by the script's author
    const mapBase = () => MAP_SERVER;
    const sharing = () => Boolean(ui.mapShare && /^https:\/\/[^\s/]+$/.test(mapBase()) && ui.mapKey?.trim());
    const materialId = (name) => String(name).toLowerCase().replace(/ /g, '_');

    /** What a sighting says, rounded so that a deposit being mined does not count as news every second */
    const lookOf = (deposits) => JSON.stringify(deposits.map((d) => [d.material, d.quality, Math.round(d.mass / 100)]));

    /** Your own sighting of a tile, to be sent when it says something new. null: the tile is empty */
    function queueSighting(key, asteroid, seenAt = serverNow()) {
        if (!sharing() || asteroid?.seenBy) return;
        const deposits = (asteroid?.deposits ?? []).map((d) => ({
            material: materialId(d.material),
            mass: Math.round(d.mass * 100) / 100,
            quality: d.quality,
        }));
        const look = lookOf(deposits);
        const last = sent.get(key);
        if (last && last.look === look && seenAt - last.at < RESEND_AFTER) return;
        const [x, y] = key.split(',').map(Number);
        outbox.set(key, { sighting: { x, y, id: asteroid?.id ?? null, seenAt, deposits }, look });
    }

    /** Sightings from the map: kept where newer than what you have, and an empty one removes the asteroid */
    function mergeShared(rows) {
        let changed = 0;
        for (const row of Array.isArray(rows) ? rows : []) {
            const [x, y, seenAt, updatedAt] = [row?.x, row?.y, row?.seenAt, row?.updatedAt].map(Number);
            if (!Number.isInteger(x) || !Number.isInteger(y) || !Number.isFinite(seenAt)) continue;
            if (Number.isFinite(updatedAt)) data.mapSince = Math.max(data.mapSince ?? 0, updatedAt);
            const key = `${x},${y}`;
            const known = data.asteroids[key];
            if (known && !(seenAt > known.seenAt)) continue;
            const deposits = (Array.isArray(row.deposits) ? row.deposits : []).flatMap((d) => {
                const material = typeof d?.material === 'string' && /^[a-z_]{1,40}$/.test(d.material) ? d.material : null;
                const [mass, quality] = [d?.mass, d?.quality].map(Number);
                return material && mass >= 0 && quality >= 0 && quality <= 1 ? [{ material, mass, quality, drain: 0 }] : [];
            });
            if (!deposits.length) {
                if (known) {
                    delete data.asteroids[key];
                    changed++;
                }
                continue;
            }
            const by = typeof row.seenBy === 'string' ? row.seenBy.replace(/[^\w -]/g, '').slice(0, 40) : '';
            data.asteroids[key] = {
                x,
                y,
                id: typeof row.id === 'string' ? row.id.slice(0, 64) : `shared:${key}`,
                seenAt,
                seenBefore: known?.seenAt,
                sampledAt: seenAt,
                deposits,
                seenBy: by || 'another player',
            };
            changed++;
        }
        return changed;
    }

    /**
     * The game's public lists, the same for every player: each station's name, tile, type, faction, specialty and
     * phase, and each hotspot's tile and material. Nothing of yours: not your storage, jobs, or which you use.
     * Also the player stations your game shows (name, tile, owner, services, whether public); the map gives the ones
     * not public to members only (asked for by the script's author on 2027-01-02)
     */
    function publicPlaces() {
        const stations = Object.values(data.stations)
            // Player stations are only known from your own visits to them, so they are not the public list
            .filter((station) => !station.playerBase)
            .filter((station) => station.name && Number.isInteger(station.x) && Number.isInteger(station.y))
            .map(({ name, x, y, stationType, faction, specialty, phase }) => ({
                name,
                x,
                y,
                type: stationType ?? null,
                faction: faction ?? null,
                specialty: specialty ?? null,
                phase: phase ?? null,
            }))
            .sort((a, b) => a.x - b.x || a.y - b.y);
        const hotspots = (data.hotspots ?? []).map(({ x, y, materialId }) => ({ x, y, material: materialId }));
        const bases = [...baseSites.values()].sort((a, b) => a.x - b.x || a.y - b.y);
        return { stations, hotspots, bases };
    }

    /** Sends your new sightings, then fetches everyone's since last time */
    async function syncMap() {
        if (!sharing() || syncing) return;
        syncing = true;
        const base = mapBase();
        const headers = { Authorization: `Bearer ${ui.mapKey.trim()}`, 'Content-Type': 'application/json' };
        const failed = (answer) =>
            new Error(answer.status === 401 ? 'the map server does not know your key' : `the map server answered ${answer.status}`);
        try {
            // A new server starts from nothing: everything you know goes to it, and all of it comes back
            if (data.mapFor !== base) {
                Object.assign(data, { mapFor: base, mapSince: 0 });
                sent.clear();
                placesSent = { look: null, at: 0 };
                for (const [key, asteroid] of Object.entries(data.asteroids)) queueSighting(key, asteroid, asteroid.seenAt);
            }
            const batch = [...outbox.entries()].slice(0, 500);
            if (batch.length) {
                const answer = await fetch(`${base}/sightings`, {
                    method: 'POST',
                    headers,
                    body: JSON.stringify({ asteroids: batch.map(([, entry]) => entry.sighting) }),
                });
                if (!answer.ok) throw failed(answer);
                for (const [key, entry] of batch) {
                    if (outbox.get(key) === entry) outbox.delete(key);
                    sent.set(key, { at: entry.sighting.seenAt, look: entry.look });
                }
                mapStatus.sent += batch.length;
            }
            const places = publicPlaces();
            const look = JSON.stringify(places);
            const due = look !== placesSent.look || serverNow() - placesSent.at >= PLACES_EVERY;
            if ((places.stations.length || places.hotspots.length) && due) {
                const sentPlaces = await fetch(`${base}/places`, { method: 'POST', headers, body: look });
                // A server from before stations and hotspots answers 404: asteroids still work with it
                if (sentPlaces.status === 401) throw failed(sentPlaces);
                placesSent = { look, at: serverNow() };
            }
            const answer = await fetch(`${base}/asteroids?since=${data.mapSince ?? 0}`, { headers });
            if (!answer.ok) throw failed(answer);
            const body = await answer.json();
            mapStatus.received += mergeShared(body?.asteroids);
            Object.assign(mapStatus, { at: serverNow(), error: null });
            save(DATA_KEY, data);
            renderIfChanged();
        } catch (error) {
            mapStatus.error = error?.message ?? String(error);
        } finally {
            syncing = false;
        }
    }
    setInterval(syncMap, SYNC_EVERY * 1000);
    setTimeout(syncMap, 5000);

    /**
     * Apply the game's patch operations to a copy of an object. Lists are addressed by item id.
     * @returns {object|null} The patched copy, or null if the patch does not fit what is held
     */
    function patched(target, operations) {
        const copy = structuredClone(target);
        const child = (node, key) => (Array.isArray(node) ? node.find((item) => item.id === key) : node?.[key]);
        for (const { op, path, value, ids } of operations) {
            if (!path?.length || path.some((key) => ['__proto__', 'constructor', 'prototype'].includes(key))) return null;
            const parent = path.slice(0, -1).reduce(child, copy);
            const key = path.at(-1);
            if (!parent || typeof parent !== 'object') return null;
            if (op === 'order') {
                parent[key] = ids.map((id) => child(parent[key], id)).filter(Boolean);
            } else if (Array.isArray(parent)) {
                const index = parent.findIndex((item) => item.id === key);
                if (op === 'set') parent[index < 0 ? parent.length : index] = value;
                else if (index >= 0) parent.splice(index, 1);
            } else if (op === 'set') {
                parent[key] = value;
            } else {
                delete parent[key];
            }
        }
        return copy;
    }

    // Projects as the game lists them, keeping only what pay and need are worked out from
    const PROJECT_FIELDS = [
        'id', 'x', 'y', 'type', 'status', 'createdAt', 'stationName', 'requirements', 'remaining', 'delivered',
        'incoming', 'inputKinds', 'referencePrices', 'payoutMultiplier', 'payoutMultipliers', 'objectives',
        'uraniumPilotLimit', 'pilotUraniumDelivered',
    ];
    const keptProject = (project) =>
        Object.fromEntries(PROJECT_FIELDS.filter((key) => project?.[key] !== undefined).map((key) => [key, project[key]]));

    /** Projects arrive whole in a list, and afterwards as changes to it */
    function readProjects(list, operations) {
        if (Array.isArray(list)) data.projects = list.map(keptProject);
        for (const operation of operations ?? []) {
            if (operation.path?.[0] !== 'communalProjects') continue;
            const whole = operation.op === 'set' && operation.path.length === 2;
            const change = whole ? { ...operation, value: keptProject(operation.value) } : operation;
            // One at a time: a change to something not kept does not fit, and must not lose the rest
            data.projects = patched({ communalProjects: data.projects ?? [] }, [change])?.communalProjects ?? data.projects;
        }
    }

    function readJobPatch(operations) {
        // Closing a station panel removes every job and then empties the list. That is not collection.
        const emptied = new Set(
            operations.filter((op) => op.op === 'order' && op.ids?.length === 0).map((op) => op.path?.join('/'))
        );
        for (const { op, path, value } of operations) {
            if (!Array.isArray(path) || path.at(-2) !== 'jobs') continue;
            // HQ is ['playerStations', 'origin', 'jobs', id]; others are ['playerStations', 'stations', stationId, ...]
            let stationId = null;
            if (path[0] === 'playerStations') stationId = path.at(-3) === 'origin' ? data.originId : path.at(-3);
            else if (path[0] === 'station') stationId = data.dockedId;
            else continue;
            if (op === 'set' && stationId) saveJob(value, stationId);
            if (op === 'remove' && !emptied.has(path.slice(0, -1).join('/'))) {
                noteCollected(data.jobs[path.at(-1)]);
                delete data.jobs[path.at(-1)];
            }
        }
    }

    /** Asteroids that leave the view are kept: the panel is meant to remember them */
    function readLocationPatch(patch) {
        for (const location of patch.upsert ?? []) readLocation(location);
        for (const { key, ops } of patch.update ?? []) {
            const known = locations.get(key);
            const next = known && patched(known, ops);
            if (next) readLocation(next);
        }
    }

    function readSelf(self) {
        const position = self.position ?? self.square;
        if (Number.isFinite(position?.x) && Number.isFinite(position?.y)) {
            data.position = { x: position.x, y: position.y };
        }
        if (Array.isArray(self.dailyTasks?.tasks)) {
            data.daily = {
                resetsAt: self.dailyTasks.resetsAt,
                tasks: self.dailyTasks.tasks.map(({ type, target, progress, materialId }) => ({
                    type,
                    target,
                    progress,
                    materialId,
                })),
            };
        }
        if (!self.talentMultipliers || !Array.isArray(self.laser)) return;
        const { mining, droneSpeed, droneCapacity, droneFuel, printingSpeed, fabricationSpeed, shipyardSpeed, refiningSpeed } =
            self.talentMultipliers;
        const owned = {};
        for (const drone of self.drones ?? []) {
            if (DRONES[drone.itemId]) owned[drone.itemId] = (owned[drone.itemId] ?? 0) + 1;
        }
        const bay = /drone_bay_t(\d)_(\d)/.exec(JSON.stringify(self.droneBay ?? ''));
        const engine = [self.engine].flat().find(Boolean);
        data.mining = {
            coins: self.wallet?.available ?? 0, // Silver coins you can spend
            // Slingshots go by your engine's speed without tuning
            slingSeconds: engine?.baseUnfueledTimePerDistance ?? engine?.timePerDistance ?? null,
            lasers: self.laser.filter(Boolean).map(({ name, rate, materials, power }) => ({ name, rate, materials, power })),
            material: self.mining?.materialId ?? null,
            asteroidId: self.mining?.asteroidId ?? null,
            multipliers: { mining, droneSpeed, droneCapacity, droneFuel, printingSpeed, fabricationSpeed, shipyardSpeed, refiningSpeed },
            shipTier: self.shipTier,
            miningLevel: self.experience?.levels?.mining ?? 1,
            // Lasers fitted to your other ships
            stowed: (self.ships ?? [])
                .filter((ship) => !ship.active)
                .flatMap((ship) =>
                    [ship.equipment?.laser]
                        .flat()
                        .filter(Boolean)
                        .map(({ id }) => ({ id: untuned(id), ship: ship.customName || ship.name || 'another ship' }))
                ),
            cargo: self.cargo?.capacity ?? null,
            flightSeconds: [self.engine].flat().find(Boolean)?.timePerDistance ?? null, // Per unit of distance
            operatorLevel: self.experience?.levels?.drone_operator ?? 1,
            bayCapacity: bay ? (bay[1] - 1) * 2 + Number(bay[2]) : 0,
            owned,
            credits: Number(self.credits),
            route: self.route
                ? {
                      from: { x: self.route.from.x, y: self.route.from.y },
                      to: { x: self.route.to.x, y: self.route.to.y },
                      startedAt: self.route.startedAt,
                      arrivesAt: self.route.arrivesAt,
                  }
                : null,
            flying: Boolean(self.route),
            ships: (self.ships ?? []).map((ship) => ({
                id: ship.id,
                name: ship.customName || ship.name || null,
                type: ship.shipType,
                tier: ship.tier,
                active: Boolean(ship.active),
                x: ship.x,
                y: ship.y,
                parked: Boolean(ship.parked),
                packaged: Boolean(ship.packaged),
                build: ship.construction
                    ? {
                          status: ship.construction.status,
                          startedAt: ship.construction.startedAt ?? null,
                          completesAt: ship.construction.completesAt ?? null,
                          delivered: ship.construction.delivered ?? {},
                          requirements: ship.construction.requirements ?? null,
                      }
                    : null,
                parts: Object.values(ship.equipment ?? {})
                    .flat()
                    .filter((part) => part?.id)
                    .map((part) => part.id),
            })),
            // Blueprints kept in your home station's blueprint hold
            blueprints: (self.home?.blueprintHold ?? []).map((entry) => ({
                kind: entry.kind ?? 'printed',
                id: entry.itemId ?? entry.materialId,
                amount: Number(entry.amount) || 1,
            })),
            // Crystals kept in your home station's crystal hold
            crystals: (self.home?.crystalHold ?? []).map((entry) => ({
                kind: entry.kind ?? 'printed',
                id: entry.itemId ?? entry.materialId,
                amount: Number(entry.amount) || 0,
            })),
            // Modules kept in your home station's equipment hold
            equipment: (self.home?.equipmentHold ?? []).map((entry) => ({
                kind: entry.kind ?? 'printed',
                id: untuned(entry.itemId ?? entry.materialId),
                amount: entry.amount ?? 1,
            })),
            // Everything fitted to your ships, the one you are flying included
            fitted: (self.ships ?? []).flatMap((ship) =>
                Object.values(ship.equipment ?? {})
                    .flat()
                    .filter((part) => part?.id)
                    .map(({ id }) => ({ id: untuned(id), ship: ship.customName || ship.name || 'a ship' }))
            ),
            drones: (self.drones ?? []).map(({ itemId, enabled, enabledAt, state, waitReason, fuel }) => ({
                itemId,
                enabled,
                enabledAt,
                state,
                waitReason,
                fuel,
            })),
            fuelType: self.droneFuelType ?? 'fuel',
            slots: (self.cargo?.slots ?? []).map(({ itemId, kind, quality, amount }) => ({
                itemId: untuned(itemId),
                kind,
                quality,
                amount: Number(amount),
            })),
            slotCapacity: self.cargo?.slotCapacity ?? null,
            slotVolume: self.cargo?.slotVolume ?? null,
            usedSlots: self.cargo?.usedSlots ?? null,
            // The cargo above is as of this moment. The game plays the next seconds forward itself, as far as the
            // simulation it was sent goes, until the next update
            cargoFrom: Number.isFinite(self.mining?.cargoSimulation?.startedAt) ? self.mining.cargoSimulation.startedAt : null,
            cargoFor: Array.isArray(self.mining?.cargoSimulation?.amounts) ? self.mining.cargoSimulation.amounts.length : 0,
            unload: self.droneStation ? { id: self.droneStation.id, x: self.droneStation.x, y: self.droneStation.y } : null,
            haulOre: self.droneStation?.oreId ?? null, // The one ore drones are set to carry, or 'all'
            paused: Boolean(self.mining?.paused),
            lasersMining: self.mining?.orders?.length ?? 1,
            home: self.home ? { x: self.home.x, y: self.home.y } : null,
        };
        trackRun();
        trackFlight(self);
        trackCraftXp(self);
    }

    // ---------------------------------------------------------------- How much you have mined on this spot
    // The game keeps no running total, so it is your laser's rate over the time spent mining.

    let watched = false; // Whether this page has already seen what you were doing

    function trackRun() {
        const { material, asteroidId, paused, lasersMining } = data.mining;
        const rate = material && !(lasersMining > 1) ? miningRate(material) : null;
        const now = serverNow();
        if (!(rate > 0)) {
            data.run = null;
        } else if (data.run?.key !== `${asteroidId}:${material}`) {
            // Seen to start, or found already under way
            data.run = { key: `${asteroidId}:${material}`, mined: 0, seconds: 0, at: now, paused, whole: watched };
        } else {
            const run = data.run;
            // Mining never resumes by itself, so if it is still going it has not stopped since it was last seen. If it
            // has stopped while the game was closed, there is no telling when
            if (!run.paused && (watched || !paused)) {
                run.seconds += Math.max(0, now - run.at);
                run.mined += rate * Math.max(0, now - run.at);
            } else if (!run.paused) {
                run.whole = false;
            }
            Object.assign(run, { at: now, paused });
        }
        watched = true;
    }

    /** m³ of ore dug on this spot and the seconds it took, or null if you are not mining */
    function minedSoFar() {
        const run = data.run;
        const material = data.mining?.material;
        const rate = material ? miningRate(material) : null;
        if (!run || !(rate > 0)) return null;
        const extra = run.paused ? 0 : Math.max(0, serverNow() - run.at);
        const asteroid = Object.values(data.asteroids).find((entry) => entry.id === data.mining.asteroidId);
        const quality = asteroid?.deposits.find((deposit) => deposit.material.replace(/ /g, '_') === material)?.quality;
        const ore = run.mined + rate * extra;
        return { ore, refined: quality > 0 ? ore * quality : null, seconds: run.seconds + extra, whole: run.whole };
    }

    function minedText({ ore, refined, seconds, whole }) {
        const made = refined === null ? '' : ` → ${Math.round(refined).toLocaleString()} m³ refined`;
        return `${whole ? '~' : 'at least '}${Math.round(ore).toLocaleString()} m³ ore${made} · ${duration(seconds)}`;
    }

    const MINED_SO_FAR =
        'Reckoned from your laser\'s rate and how long you have been mining this spot, counting what drones have carried ' +
        'off and leaving out time paused. "At least" means mining was already under way when the tracker began watching, ' +
        'or stopped while it was not.';

    // ---------------------------------------------------------------- Captain XP from flying
    // The server decides how much XP a flight gives, so it is measured: the XP before and after each flight.

    const SETTLE = 30; // Seconds after landing before reading the XP, as it can arrive late

    const gap = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

    /** Records the flight that was open, if it ran from its start towards where it was headed */
    function closeFlight(end) {
        const flight = data.flight;
        data.flight = null;
        if (!flight || !end) return;
        const distance = gap(flight.from, end);
        // Off the line means other flights happened while the tracker was not watching
        if (distance <= 0 || Math.abs(distance + gap(end, flight.to) - gap(flight.from, flight.to)) > 0.05) return;
        data.flights = [
            ...(data.flights ?? []),
            {
                from: flight.from,
                to: end,
                distance,
                captain: data.skills.captain - flight.captain,
                explorer: data.skills.explorer - flight.explorer,
                ship: flight.ship,
                pace: flight.pace,
            },
        ].slice(-100);
    }

    function closeSettledFlight() {
        if (!data.flight?.endedAt || serverNow() - data.flight.endedAt < SETTLE) return;
        closeFlight(data.flight.end);
        save(DATA_KEY, data);
    }

    function trackFlight(self) {
        const { captain, explorer } = self.experience?.skills ?? {};
        if (!Number.isFinite(captain)) return;
        closeSettledFlight();
        const route = self.route ?? null;
        // Captain XP depends on the ship, so flights are told apart by its type and tier
        const flown = self.shipType ?? (self.ships ?? []).find((entry) => entry.active)?.shipType;
        const ship = flown && self.shipTier ? `${flown}:${self.shipTier}` : null;
        // A finished or abandoned flight leaves every tile it passed over visited
        if (data.underway && route?.startedAt !== data.underway.startedAt) {
            const end = route ? route.from : data.position;
            if (end) markVisited(tilesAlong(data.underway.from, end));
            data.underway = null;
        }
        if (route) {
            data.underway = {
                from: { x: route.from.x, y: route.from.y },
                to: { x: route.to.x, y: route.to.y },
                startedAt: route.startedAt,
            };
        }
        data.skills = {
            captain,
            explorer: explorer ?? 0,
            ship,
            to: route ? { x: route.to.x, y: route.to.y } : null,
            at: route || !data.position ? null : { ...data.position },
        };
        if (data.flight) {
            if (route?.startedAt === data.flight.startedAt) return;
            if (route) closeFlight(route.from);
            else if (!data.flight.endedAt) Object.assign(data.flight, { endedAt: serverNow(), end: { ...data.position } });
        }
        // Only flights seen from the start, or the XP already gained on the way would be missed
        if (route && (!data.flight || data.flight.startedAt !== route.startedAt) && serverNow() - route.startedAt < SETTLE) {
            data.flight = {
                from: { x: route.from.x, y: route.from.y },
                to: { x: route.to.x, y: route.to.y },
                startedAt: route.startedAt,
                captain,
                explorer: explorer ?? 0,
                ship,
                pace: [self.engine].flat().find(Boolean)?.timePerDistance ?? null,
            };
        }
    }

    // ---------------------------------------------------------------- Printer and Fabricator XP
    // XP is given when you collect a job. Each collection is matched with the rise in that skill's XP that comes with
    // it, to measure XP per minute of the job's base time (before talents).

    const CRAFT_SKILLS = { print: 'printer', fabricate: 'fabricator' };
    // Until measured: printing from one log of yours (16 minutes of prints, +16 XP), fabrication from the wiki
    const ASSUMED_XP = { printer: 1, fabricator: 0.5 }; // XP per base minute
    const collected = []; // { skill, minutes, at } waiting for their XP; minutes null when it cannot be priced
    const xpRises = []; // { skill, xp, at } waiting for the collection that caused them
    const lastXp = {};

    /** A job that has gone from its station's list after it was done: collected */
    function noteCollected(job) {
        const skill = CRAFT_SKILLS[job?.kind];
        if (!skill || job.completesAt === null || job.completesAt > serverNow() + 5) return;
        const recipe = RECIPES[job.itemId];
        const minutes = recipe && Number(job.amount) > 0 ? (recipe[1] * Number(job.amount)) / 60 : null;
        collected.push({ skill, minutes, at: serverNow() });
        matchXp();
    }

    function trackCraftXp(self) {
        const skills = self.experience?.skills ?? {};
        const levels = self.experience?.levels ?? {};
        data.craftSkills ??= {};
        for (const skill of Object.values(CRAFT_SKILLS)) {
            const xp = Number(skills[skill]);
            if (!Number.isFinite(xp)) continue;
            if (lastXp[skill] !== undefined && xp > lastXp[skill]) xpRises.push({ skill, xp: xp - lastXp[skill], at: serverNow() });
            lastXp[skill] = xp;
            data.craftSkills[skill] = { xp, level: Number(levels[skill]) || levelForXp(xp) };
        }
        matchXp();
    }

    /** Pairs collections with XP rises seen within half a minute of each other. Anything left unpaired is dropped */
    function matchXp() {
        const now = serverNow();
        for (const list of [collected, xpRises]) {
            for (let i = list.length - 1; i >= 0; i--) if (now - list[i].at > 30) list.splice(i, 1);
        }
        for (const skill of Object.values(CRAFT_SKILLS)) {
            const jobs = collected.filter((entry) => entry.skill === skill);
            const rises = xpRises.filter((entry) => entry.skill === skill);
            if (!jobs.length || !rises.length) continue;
            // XP can be sent a moment before or after the job goes, and a rise covers every job collected with it
            const unknown = jobs.some((entry) => entry.minutes === null);
            if (!unknown) {
                const record = ((data.craftXp ??= {})[skill] ??= { xp: 0, minutes: 0, jobs: 0 });
                record.xp += rises.reduce((sum, entry) => sum + entry.xp, 0);
                record.minutes += jobs.reduce((sum, entry) => sum + entry.minutes, 0);
                record.jobs += jobs.length;
            }
            for (const list of [collected, xpRises]) {
                for (let i = list.length - 1; i >= 0; i--) if (list[i].skill === skill) list.splice(i, 1);
            }
        }
    }

    /** XP per base minute of a skill's jobs: measured once there is enough, else assumed */
    function craftRate(skill) {
        const record = data.craftXp?.[skill];
        return record?.minutes >= 10 ? { rate: record.xp / record.minutes, measured: true, ...record } : { rate: ASSUMED_XP[skill], measured: false };
    }

    // Tiers the game gives prints that do not carry one in their name
    const PRINT_TIERS = {
        steel_frame: 2, silver_plated_circuit_board: 2, titanium_steel_frame: 3, gold_plated_circuit_board: 3,
        silicarb_casing: 3, precision_servo: 3, drone_drive_assembly: 3,
    };
    /** The skill level a recipe needs: 1, then 10, 20 and 30 for tiers 2 to 4 */
    const levelNeeded = (id) => Math.max(1, ((PRINT_TIERS[id] ?? (tierOf({ id, kind: 'printed' }) || 1)) - 1) * 10);

    /** XP for making one of something from refined materials: its own job and every part made for it */
    function craftXp(id, skill, count = 1) {
        const recipe = RECIPES[id];
        if (!recipe) return 0;
        const [kind, seconds, inputs] = recipe;
        const own = CRAFT_SKILLS[{ p: 'print', f: 'fabricate' }[kind]] === skill ? (seconds / 60) * craftRate(skill).rate : 0;
        return count * own + Object.entries(inputs).reduce((sum, [input, n]) => sum + craftXp(input, skill, count * n), 0);
    }

    /** Printer and Fabricator on the Skills tab: level, XP to go, and the rate measured from your jobs */
    function craftSkillLines() {
        const lines = [];
        for (const [skill, speedKey] of [['printer', 'printingSpeed'], ['fabricator', 'fabricationSpeed']]) {
            const known = data.craftSkills?.[skill];
            if (!known) continue;
            const { rate, measured, jobs, minutes } = craftRate(skill);
            const next = xpForLevel(known.level + 1) - known.xp;
            const perHour = rate * 60 * (data.mining?.multipliers?.[speedKey] ?? 1);
            lines.push(
                element('h4', { textContent: words(skill) }),
                element('div', { textContent: `Level ${known.level}, ${known.xp.toLocaleString()} XP` }),
                element('div', {
                    textContent:
                        `${next.toLocaleString()} XP to level ${known.level + 1}: about ${duration((next / perHour) * 3600)} ` +
                        'of one lane busy',
                    title: `${perHour.toFixed(0)} XP an hour for each lane kept busy, whatever the recipe. Two lanes, twice as fast.`,
                }),
                element('div', {
                    className: 'explained',
                    textContent: measured
                        ? `${rate.toFixed(2)} XP per minute of job time, measured from ${jobs} job${jobs > 1 ? 's' : ''}`
                        : `${rate} XP per minute of job time, not measured yet`,
                    title: measured
                        ? `${amount(data.craftXp[skill].xp)} XP from ${amount(minutes)} minutes of jobs, at base speed.`
                        : skill === 'printer'
                          ? 'Taken from one log of yours: 16 minutes of prints gave 16 XP. Collect jobs with the game open to measure it.'
                          : 'Taken from the Orefarer Tools wiki. Collect jobs with the game open to measure it.',
                })
            );
        }
        return lines;
    }

    // ---------------------------------------------------------------- Where you have been
    // The game only sends visited tiles for the area in view, so they are remembered as they arrive, and the tiles
    // under your own flights are added.

    /** The tiles a straight flight passes over, without the one it starts on */
    function tilesAlong(from, to) {
        const steps = Math.max(1, Math.ceil(gap(from, to) * 2));
        const keys = new Set();
        for (let i = 1; i <= steps; i++) {
            keys.add(
                `${Math.round(from.x + ((to.x - from.x) * i) / steps)},${Math.round(from.y + ((to.y - from.y) * i) / steps)}`
            );
        }
        keys.delete(`${Math.round(from.x)},${Math.round(from.y)}`);
        return [...keys];
    }

    function markVisited(keys) {
        data.visited ??= {};
        for (const key of keys) data.visited[key] = 1;
    }

    function knownVisited() {
        const known = new Set(Object.keys(data.visited ?? {}));
        for (const { from, to } of [...(data.flights ?? []), ...(data.underway ? [data.underway] : [])]) {
            for (const key of tilesAlong(from, to)) known.add(key);
        }
        return known;
    }

    let routeCache = null; // Looking at every tile in reach is too slow to repeat on each redraw

    /** Up to three destinations in different directions, those crossing the most new space first */
    function flightIdeas(start, leg, home) {
        const known = knownVisited();
        const key = [start.x, start.y, leg, home?.x, home?.y, known.size].join();
        if (routeCache?.key === key) return routeCache.ideas;
        const found = [];
        const x0 = Math.round(start.x);
        const y0 = Math.round(start.y);
        for (let x = x0 - leg; x <= x0 + leg; x++) {
            for (let y = y0 - leg; y <= y0 + leg; y++) {
                const to = { x, y };
                const distance = gap(start, to);
                if (distance > leg || distance < leg / 2) continue;
                const path = tilesAlong(start, to);
                const fresh = path.reduce((count, tile) => count + (known.has(tile) ? 0 : 1), 0);
                found.push({
                    to,
                    distance,
                    tiles: path.length,
                    fresh,
                    share: Math.round((fresh / path.length) * 50) / 50,
                    angle: Math.atan2(y - start.y, x - start.x),
                    homeward: home ? gap(to, home) : 0,
                });
            }
        }
        // As much new space as possible, then the longest flight, then the one ending nearest home
        found.sort((a, b) => b.share - a.share || Math.round(b.distance) - Math.round(a.distance) || a.homeward - b.homeward);
        const apart = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b))) >= Math.PI / 3;
        const ideas = [];
        for (const idea of found) {
            if (ideas.every((other) => apart(other.angle, idea.angle))) ideas.push(idea);
            if (ideas.length === 3) break;
        }
        routeCache = { key, ideas };
        return ideas;
    }

    /** Total XP needed to reach a level, from the game's own curve */
    function xpForLevel(level) {
        let points = 0;
        for (let n = 1; n < level; n++) points += Math.floor(n + 300 * 2 ** (n / 7));
        return Math.round((Math.floor(points / 4) * 100) / 83);
    }

    function levelForXp(xp) {
        let level = 1;
        while (level < 200 && xp >= xpForLevel(level + 1)) level++;
        return level;
    }

    /** Captain XP per distance over some flights, once there is enough distance to average out whole numbers */
    function xpRate(flights) {
        const distance = flights.reduce((sum, flight) => sum + flight.distance, 0);
        const xp = flights.reduce((sum, flight) => sum + flight.captain, 0);
        return distance >= 5 && xp > 0 ? xp / distance : null;
    }

    const LEG_LIMIT = { 1: 50, 2: 75, 3: 100, 4: 100 }; // Longest single flight by ship tier

    function skillsContent() {
        const skills = data.skills;
        if (!skills) return [element('p', { textContent: 'Your experience has not been seen yet. Reload the game.' })];
        const level = levelForXp(skills.captain);
        const target = Math.max(level + 1, Math.floor(Number(ui.skillTarget)) || Math.floor(level / 10) * 10 + 10);
        const needed = xpForLevel(target) - skills.captain;

        const flights = data.flights ?? [];
        // Flights from before 0.10.4 changed the XP rules carry no ship, so they are left out too
        const inShip = flights.filter((flight) => skills.ship && flight.ship === skills.ship);
        const [type, tier] = (skills.ship ?? '').split(':');
        const hull = Object.values(HULLS).find((entry) => entry[0] === type && entry[1] === Number(tier));
        const shipName = hull?.[2] ?? 'this ship';
        const found = xpRate(inShip.filter((flight) => flight.explorer > 0));
        const repeat = xpRate(inShip.filter((flight) => flight.explorer <= 0));
        const measured = [repeat, found].filter((rate) => rate !== null).sort((a, b) => a - b);
        const [low, high] = [measured[0], measured.at(-1)];
        const seconds = data.mining?.flightSeconds;
        const span = (from, to) => (from === to ? from : `${from} to ${to}`);
        const range = (perDistance) => Math.ceil(needed / perDistance);

        const input = element('input', { type: 'number', min: String(level + 1), max: '100', step: '1', value: target });
        input.style.width = '5em';
        input.addEventListener('change', () => setUi({ skillTarget: Number(input.value) }));

        const line = (textContent, title = '') => element('div', { textContent, title });
        const content = [
            element('h4', { textContent: 'Captain' }),
            line(`Level ${level}, ${skills.captain.toLocaleString()} XP`),
            element('label', {}, ['Target level ', input]),
            line(`${needed.toLocaleString()} XP to go`),
            line(
                !measured.length
                    ? `Distance to fly: not measured yet in your ${shipName}. Fly a few times with the game open.`
                    : `About ${span(range(high).toLocaleString(), range(low).toLocaleString())} distance to fly` +
                          (seconds
                              ? `, ${span(duration(range(high) * seconds), duration(range(low) * seconds))} with your engine`
                              : '')
            ),
            line(
                `XP per distance in your ${shipName}: new space ${found?.toFixed(2) ?? 'not measured'}, ` +
                    `repeat space ${repeat?.toFixed(2) ?? 'not measured'}`,
                'Measured from your own flights in this type and tier of ship. A flight counts as new space if your ' +
                    'Explorer XP rose during it. Flights from before game release 0.10.4 are not used.'
            ),
        ];

        content.push(...craftSkillLines());
        content.push(element('h4', { textContent: 'Where to fly next' }));
        const start = skills.to ?? skills.at;
        if (!start || !data.mining) {
            content.push(line('Your ship has not been seen yet.'));
        } else {
            const leg = LEG_LIMIT[data.mining.shipTier] ?? 50;
            const plain = repeat ?? found;
            const newer = found ?? repeat;
            const rows = flightIdeas(start, leg, data.mining.home).map((idea) => {
                const xp = Math.round(idea.distance * (plain + (newer - plain) * (idea.fresh / idea.tiles)));
                return row([
                    coordinates(idea.to),
                    idea.distance.toFixed(0),
                    `${idea.fresh} of ${idea.tiles}`,
                    measured.length ? `~${xp}` : '?',
                    seconds ? duration(idea.distance * seconds) : '?',
                ]);
            });
            content.push(
                line(`${skills.to ? 'After this flight, from' : 'From'} ${+start.x.toFixed(1)}, ${+start.y.toFixed(1)}`),
                table(
                    [
                        ['Fly to', 'Click a destination to outline it on the map.'],
                        'Distance',
                        [
                            'New tiles',
                            'Tiles on the way you have not visited, as far as the tracker knows. It knows your flights ' +
                                'it has seen and the parts of the map you have viewed, so older ground can still count as new.',
                        ],
                        ['Captain XP', '~ means an estimate, from the XP per distance above. ? means not measured in this ship yet.'],
                        'Time',
                    ],
                    rows
                )
            );
            if (found !== null && repeat !== null && newer <= plain) content.push(line('So far new space has not paid more than repeat space.'));
        }

        if (flights.length) {
            const rows = flights
                .slice(-5)
                .reverse()
                .map((flight) =>
                    row([
                        `${+flight.from.x.toFixed(1)}, ${+flight.from.y.toFixed(1)}`,
                        `${+flight.to.x.toFixed(1)}, ${+flight.to.y.toFixed(1)}`,
                        flight.distance.toFixed(1),
                        `+${flight.captain}`,
                        `+${flight.explorer}`,
                    ])
                );
            content.push(
                element('h4', { textContent: `Recent flights (${flights.length} recorded, ${inShip.length} used above)` }),
                table(['From', 'To', 'Distance', 'Captain XP', 'Explorer XP'], rows)
            );
        } else {
            content.push(line('No flights recorded yet. Ones you start while the game is open are measured.'));
        }
        return content;
    }

    // ---------------------------------------------------------------- Drone hauling

    const fleet = () => {
        if (ui.fleet) return ui.fleet;
        const owned = Object.entries(data.mining?.owned ?? {}).map(([id, qty]) => ({ id, qty }));
        return owned.length ? owned : [{ id: 'hauling_drone_t1_capacity', qty: 1 }];
    };

    /** The fastest fitted laser for a material, with your talent applied, or null if none mines it */
    function miningRate(material) {
        const rates = (data.mining?.lasers ?? [])
            .filter((laser) => laser.materials?.includes(material))
            .map((laser) => laser.rate);
        return rates.length ? Math.max(...rates) * (data.mining.multipliers.mining?.[material] ?? 1) : null;
    }

    function fleetStats() {
        const { droneSpeed = 1, droneCapacity = 1, droneFuel = 1 } = data.mining.multipliers;
        return fleet()
            .filter((entry) => DRONES[entry.id] && entry.qty > 0)
            .map(({ id, qty }) => {
                const drone = DRONES[id];
                const burn = drone.burn * droneFuel;
                return {
                    name: drone.name,
                    tier: drone.tier,
                    qty,
                    cargo: drone.cargo * droneCapacity,
                    seconds: drone.seconds / droneSpeed,
                    burn,
                    range: drone.tank / (2 * burn), // Furthest round trip on a full tank
                };
            });
    }

    // Every mining laser in the game: ore lasers in tiers 1 to 4 (tin and nickel from 2), alloy lasers in 3 and 4.
    // Any ore laser also mines water.
    const LASER_RATE = [0, 0.1, 0.15, 0.2, 0.225]; // m³ per second by tier
    const LASER_ORES = ['iron', 'copper', 'silicon', 'carbon', 'titanium', 'silver', 'gold', 'uranium', 'tin', 'nickel'];
    const LASER_LEVEL = [0, 1, 10, 20, 30]; // Mining level needed to operate each tier

    const LASERS = [
        ...LASER_ORES.flatMap((ore) =>
            [1, 2, 3, 4]
                .filter((tier) => tier > 1 || (ore !== 'tin' && ore !== 'nickel'))
                .map((tier) => ({
                    id: `${ore}_mining_laser${tier > 1 ? `_t${tier}` : ''}`,
                    name: `T${tier} ${words(ore)} Mining Laser`,
                    tier,
                    materials: [ore, 'water'],
                }))
        ),
        ...['steel', 'titanium_steel', 'bronze', 'cupronickel', 'invar', 'silicarb'].flatMap((alloy) =>
            [3, 4].map((tier) => ({
                id: `veyran_${alloy}_laser${tier > 3 ? '_t4' : ''}`,
                name: `T${tier} Veyran ${words(alloy)} Laser`,
                tier,
                materials: [`unrefined_${alloy}`],
            }))
        ),
    ];

    /** Where each laser you have but are not using here is kept: id -> places */
    function sparedLasers() {
        const places = new Map();
        const add = (id, place) => {
            if (!places.has(id)) places.set(id, new Set());
            places.get(id).add(place);
        };
        for (const { id, ship } of data.mining?.stowed ?? []) add(id, `fitted to ${ship}`);
        for (const slot of data.mining?.slots ?? []) add(slot.itemId, 'in your cargo');
        for (const station of Object.values(data.stations)) {
            for (const item of station.storage ?? []) add(item.id, `stored at ${station.name ?? 'a station'}`);
        }
        return places;
    }

    const NEARLY = 0.75; // Share of your mining drones must carry for a deposit to be marked ≈∞
    
    /**
     * How long you can mine a deposit drones cannot quite keep up with. Mining stops when the hold is full, and
     * does not start again by itself. Fuel or storage running out stops the drones, after which the hold fills.
     * @returns {{seconds: number, reason: string}} reckoned with your hold, fuel and station as last seen
     */
    function miningLimit(entry, drones, { rate, share, station }, emptyHold = false) {
        const mining = data.mining;
        const material = entry.material.replace(/ /g, '_');
        const slots = mining.slots ?? [];
        const free = emptyHold
            ? mining.slotCapacity * mining.slotVolume
            : slots
                .filter((slot) => slot.itemId === material && slot.kind === 'raw')
                .reduce((sum, slot) => sum + Math.max(0, mining.slotVolume - slot.amount), 0) +
            Math.max(0, mining.slotCapacity - mining.usedSlots) * mining.slotVolume;
        const gaining = rate * (1 - share); // m³ per second left in the hold
        const limits = [{ seconds: free / gaining, reason: 'your hold fills' }];
        // Once drones stop at a given time, the rest of the hold fills at the full mining rate
        const afterDrones = (stopped) => stopped + Math.max(0, free - gaining * stopped) / rate;

        const amountOf = (list) => (list ?? []).reduce((sum, item) => sum + item.amount, 0);
        const stored = data.stations[station.id]?.storage?.filter((item) => item.id === mining.fuelType);
        const fuel =
            amountOf(stored) +
            amountOf(slots.filter((slot) => slot.itemId === mining.fuelType)) +
            (mining.drones ?? []).reduce((sum, drone) => sum + (drone.fuel ?? 0), 0);
        const burn = drones
            .filter((drone) => station.distance <= drone.range)
            .reduce((sum, drone) => sum + (drone.qty * drone.burn) / drone.seconds, 0);
        const flown = share < 1 ? burn : burn * Math.min(1, rate / hauling(drones, station.distance));
        if (flown > 0 && mining.slots) {
            limits.push({ seconds: afterDrones(fuel / flown), reason: 'drone fuel runs out' });
        }
        if (station.room !== undefined) {
            limits.push({ seconds: afterDrones(station.room / (rate * share)), reason: `${station.name} is full` });
        }
        const others = data.mining.asteroidId === entry.asteroidId && data.mining.material === material;
        const drain = others ? Math.max(entry.drain ?? 0, rate) : (entry.drain ?? 0) + rate;
        limits.push({ seconds: entry.mass / drain, reason: 'the asteroid runs out' });
        return limits.sort((a, b) => a.seconds - b.seconds)[0];
    }

    /** What it takes to get going again. Mining never resumes by itself */
    function restartAdvice(reason, reaches) {
        if (reason === 'the asteroid runs out') return 'There is nothing left to restart, so find another spot.';
        if (reason === 'drone fuel runs out') return 'Unload and refuel at a station, then come back.';
        if (reason.endsWith(' is full')) return 'Make room there or change drop-off, then unload and come back.';
        return reaches
            ? 'Once your drones have made room, start mining again, or fly off and unload first.'
            : 'Unload your hold at a station, then come back.';
    }

    /** That limit as a sentence, with what it yields */
    function limitText(entry, drones, option) {
        const { seconds, reason } = miningLimit(entry, drones, option);
        const ore = option.rate * seconds;
        return (
            `Mining stops after about ${duration(seconds)}, when ${reason}: about ` +
            `${Math.round(ore).toLocaleString()} m³ ore, ${Math.round(ore * entry.quality).toLocaleString()} m³ refined. ` +
            restartAdvice(reason, option.share > 0)
        );
    }

    // The stations drones could use, and each tile's choices among them, kept for one pass of drawing: the same for
    // every deposit weighed in it. Dropped once the pass is over, so a change to a station shows next time
    let dropOffPass = null;
    function dropOffCache() {
        if (!dropOffPass) {
            const stations = Object.entries(data.stations)
                .map(([id, station]) => ({ id, ...station }))
                .filter((station) => station.x !== undefined && station.phase !== 'construction' && !station.playerBase);
            dropOffPass = { stations, byTile: new Map() };
            queueMicrotask(() => (dropOffPass = null));
        }
        return dropOffPass;
    }

    /** Stations drones could drop off at: the one set now, then home, then the others, nearest to the deposit first */
    function dropOffChoices(entry) {
        const { stations, byTile } = dropOffCache();
        const tile = `${entry.x},${entry.y}`;
        // Each caller gets its own copy, as some sort it
        if (!byTile.has(tile)) byTile.set(tile, workOutDropOffs(entry, stations));
        return byTile.get(tile).map((station) => ({ ...station }));
    }

    function workOutDropOffs(entry, stations) {
        const away = (station) => Math.hypot(entry.x - station.x, entry.y - station.y);
        const others = stations
            .map((station) => [away(station), station])
            .sort((a, b) => a[0] - b[0])
            .map(([, station]) => station);
        const named = (point) =>
            point && { ...point, ...others.find((station) => station.x === point.x && station.y === point.y) };
        const current = named(dropOff());
        return [current, named(data.mining?.home), ...others]
            .filter(Boolean)
            .map((station) => ({
                id: station.id,
                name: station.name ?? 'a station',
                x: station.x,
                y: station.y,
                room: station.room,
                distance: away(station),
                current: current !== null && station.x === current.x && station.y === current.y,
            }));
    }

    /**
     * How a deposit could be mined nonstop. A laser you own is tried first, at any drop-off station; only if you
     * own none, one you would have to get.
     * Failing that, one where drones carry nearly all of it: your hold fills slowly, and mining then stops.
     * @returns {?{owned: boolean, fitted: boolean, rate: number, share: number, station: object, laser: ?object,
     *     places: ?Set<string>}} share is how much of what you mine the drones carry. null if it is too little
     */
    function nonstopOption(entry, drones, spares) {
        const material = entry.material.replace(/ /g, '_');
        const stations = dropOffChoices(entry);
        const reach = (rate) => {
            const furthest = sustainableDistance(drones, rate);
            return stations.find((station) => station.distance <= furthest);
        };
        const talent = data.mining?.multipliers.mining?.[material] ?? 1;
        const usable = LASERS.filter((laser) => laser.materials.includes(material));
        const fittedRate = miningRate(material);
        const spare = usable
            .filter((laser) => spares.has(laser.id))
            .sort((a, b) => b.tier - a.tier)
            .map((laser) => ({ owned: true, fitted: false, laser, rate: LASER_RATE[laser.tier] * talent }));
        const mine = [...(fittedRate === null ? [] : [{ owned: true, fitted: true, rate: fittedRate }]), ...spare];
        // With none of your own, the slowest there is, which drones keep up with from furthest away
        const unowned = usable
            .sort((a, b) => a.tier - b.tier)
            .slice(0, 1)
            .map((laser) => ({ owned: false, fitted: false, laser, rate: LASER_RATE[laser.tier] * talent }));
        const choices = mine.length ? mine : unowned;
        const made = (choice, station, share) => ({
            ...choice,
            station,
            share,
            places: spares.get(choice.laser?.id) ?? null,
        });
        for (const choice of choices) {
            const station = reach(choice.rate);
            if (station) return made(choice, station, 1);
        }
        // The nearest station carries the most. A stable sort keeps your current one ahead of others as close
        const [nearest] = [...stations].sort((a, b) => a.distance - b.distance);
        if (!nearest) return null;
        for (const choice of choices) {
            const share = hauling(drones, nearest.distance) / choice.rate;
            if (share >= NEARLY) return made(choice, nearest, Math.min(1, share));
        }
        return null;
    }

    /** What would have to change from how you are set up now, in words. Empty if nothing */
    function changesNeeded(option) {
        const changes = [];
        if (!option.fitted) changes.push(`Fit a ${laserNeeded(option)}`);
        if (!option.station.current) {
            const { name, x, y } = option.station;
            changes.push(`Set your drones to drop off at ${name} (${x}, ${y}).`);
        }
        return changes;
    }

    /** What it takes to use a laser that is not fitted */
    function laserNeeded({ laser, places }) {
        const needs = [places ? `You have one ${[...places].join(' and ')}.` : 'The tracker has not seen one you own.'];
        if (laser.tier > (data.mining.shipTier ?? 1)) needs.push(`It needs a T${laser.tier} ship or higher.`);
        if (LASER_LEVEL[laser.tier] > (data.mining.miningLevel ?? 1)) {
            needs.push(`It needs Mining level ${LASER_LEVEL[laser.tier]}.`);
        }
        return `${laser.name}. ${needs.join(' ')}`;
    }

    /** m³ per second the fleet can carry over a distance */
    const hauling = (drones, distance) =>
        drones
            .filter((drone) => distance <= drone.range)
            .reduce((sum, d) => sum + (d.qty * d.cargo) / (2 * Math.max(distance, 1e-9) * d.seconds), 0);

    /** Furthest distance at which the fleet still carries as fast as you mine */
    function sustainableDistance(drones, rate) {
        let best = 0;
        for (const { range } of drones) {
            const reach = drones
                .filter((drone) => drone.range >= range)
                .reduce((sum, d) => sum + (d.qty * d.cargo) / (2 * d.seconds), 0);
            best = Math.max(best, Math.min(range, reach / rate));
        }
        return best;
    }

    /** Where your drones drop off: the station you chose for them, or home */
    const dropOff = () => data.mining?.unload ?? data.mining?.home ?? null;

    const haulDistance = (point) => {
        const station = dropOff();
        return station ? Math.hypot(point.x - station.x, point.y - station.y) : null;
    };

    /** @returns {boolean} Whether the message could have changed anything */
    function readMessage(message) {
        // Cargo and what is being mined also arrive on their own
        if (message?.type === 'inventory_sync' && ownState) {
            ownState = { ...ownState, cargo: message.cargo ?? ownState.cargo, mining: message.mining };
            readSelf(ownState);
            return true;
        }
        if (message?.type !== 'snapshot' && message?.type !== 'world') return false;
        const body = message.data ?? {};
        if (Array.isArray(body.slingshots?.sites)) {
            data.slingshots = body.slingshots.sites.map(({ name, x, y, nextDepartureAt, queueLength }) => ({
                name,
                x,
                y,
                nextDepartureAt,
                queueLength,
            }));
        }
        if (Array.isArray(body.hotspots)) {
            data.hotspots = body.hotspots.map(({ x, y, materialId }) => ({ x, y, materialId }));
        }
        // Radar surveys show a tile without your having been there
        markVisited((body.visits ?? []).filter((visit) => !visit.radarSurvey).map(({ x, y }) => `${x},${y}`));
        if (Number.isFinite(body.now)) data.clockOffset = body.now - Date.now() / 1000;
        if (body.self?.id) data.selfId = body.self.id;
        if (body.self) {
            ownState = body.self;
            readSelf(ownState);
        }
        if (message.selfPatch && ownState) {
            const next = patched(ownState, message.selfPatch);
            if (next) {
                ownState = next;
                readSelf(ownState);
            }
        }

        const origin = body.playerStations?.origin;
        if (origin?.id) data.originId = origin.id;
        // The station in view first: it carries the slot size the others are reckoned with
        if (body.station) {
            data.dockedId = body.station.id;
            readStation(body.station, true);
        }
        for (const station of [...(body.playerStations?.stations ?? []), origin]) {
            if (station) readStation(station, false, message.type === 'snapshot', station.id === body.station?.id);
        }
        readBaseList(body.playerBases?.sites);
        for (const location of Object.values(body.locations ?? {})) readLocation(location);
        if (message.locationPatch) readLocationPatch(message.locationPatch);
        readProjects(body.communalProjects, message.collectionPatch);
        if (Array.isArray(message.collectionPatch)) {
            readJobPatch(message.collectionPatch);
            readMarketPatch(message.collectionPatch);
            readStoragePatch(message.collectionPatch);
        }
        return true;
    }

    // Under the dev loader this runs in Tampermonkey's sandbox, where the game's window is unsafeWindow
    const page = typeof unsafeWindow === 'undefined' ? window : unsafeWindow;

    // Incoming socket messages only. Outgoing ones carry the login token and are never read.
    const NativeWebSocket = page.WebSocket;
    page.WebSocket = new Proxy(NativeWebSocket, {
        construct(target, args, newTarget) {
            const socket = Reflect.construct(target, args, newTarget);
            socket.addEventListener('message', (event) => {
                if (typeof event.data !== 'string') return;
                try {
                    if (!readMessage(JSON.parse(event.data))) return;
                    save(DATA_KEY, data);
                    renderIfChanged();
                } catch (error) {
                    console.warn('[OrefarerTracker] Could not read a message:', error);
                }
            });
            return socket;
        },
    });

    // Market prices, from the answers to the game's own requests. Nothing is requested here, and request headers and
    // bodies are never read. Each station has its own market. The game asks for one station's prices with its x and y,
    // and for the best of all markets without them. Its market search asks for every order of one item, on one side.

    const FRESH = 24 * 3600; // Older prices are left out of the best of all markets
    const KEEP = 7 * 24 * 3600; // and forgotten after this
    data.markets ??= {}; // 'x,y' or 'all' -> { at, prices: { key: { buy, sell } } }
    data.searches ??= {}; // 'key|side' -> { at, orders: [{ price, quantity, x, y, name }] }
    data.marketNames ??= {}; // 'x,y' -> station name, as the market search gives it
    // Before 1.25.0 only the latest list was kept, without saying whose
    if (data.prices && !Object.keys(data.markets).length && data.pricesAt) {
        data.markets.unknown = { at: data.pricesAt, prices: data.prices };
    }

    const urlParameter = (url, name) => {
        try {
            return new URL(url, 'https://play.orefarer.space/').searchParams.get(name);
        } catch {
            return null;
        }
    };

    function readPrices(list, url) {
        if (!Array.isArray(list)) return;
        const [x, y] = ['x', 'y'].map((name) => urlParameter(url, name));
        const where = x !== null && y !== null && Number.isFinite(+x) && Number.isFinite(+y) ? `${+x},${+y}` : 'all';
        data.markets[where] = {
            at: serverNow(),
            prices: Object.fromEntries(
                list.map(({ kind, itemId, buy, sell }) => [`${kind}:${itemId}`, { buy: buy ?? null, sell: sell ?? null }])
            ),
        };
        delete data.markets.unknown;
        resolvePrices();
        save(DATA_KEY, data);
        renderIfChanged();
    }

    function readSearch(list, url) {
        const [itemId, kind, side] = ['itemId', 'kind', 'side'].map((name) => urlParameter(url, name));
        if (!Array.isArray(list) || !itemId || !kind || !['buy', 'sell'].includes(side)) return;
        const orders = list.filter((order) => order.side === side && Number.isFinite(Number(order.price)));
        // An empty answer says something too: nobody anywhere has an order on that side
        const keys = new Set([`${kind}:${itemId}`, ...orders.map((order) => `${order.kind}:${order.itemId}`)]);
        for (const key of keys) {
            data.searches[`${key}|${side}`] = {
                at: serverNow(),
                orders: orders
                    .filter((order) => `${order.kind}:${order.itemId}` === key)
                    .map((order) => ({
                        price: Number(order.price),
                        quantity: Number(order.quantity) || 0,
                        x: order.x,
                        y: order.y,
                    })),
            };
        }
        for (const order of orders) {
            if (order.stationName) data.marketNames[`${order.x},${order.y}`] = order.stationName;
        }
        resolvePrices();
        save(DATA_KEY, data);
        renderIfChanged();
    }

    const isSpot = (where) => /^-?\d+,-?\d+$/.test(where);
    const better = (side) => (a, b) => (side === 'buy' ? b - a : a - b);

    function marketName(where) {
        if (!isSpot(where)) return null;
        const [x, y] = where.split(',').map(Number);
        const station = Object.values(data.stations).find((entry) => entry.x === x && entry.y === y);
        return station?.name ?? data.marketNames[where] ?? `the market at ${x}, ${y}`;
    }

    /** The station whose market "Where I am" means: the one you are docked at, else the nearest seen */
    function hereMarket() {
        const seen = Object.keys(data.markets).filter(isSpot);
        const at = data.position && `${Math.round(data.position.x)},${Math.round(data.position.y)}`;
        if (at && seen.includes(at)) return at;
        const away = (where) => {
            const [x, y] = where.split(',').map(Number);
            return data.position ? Math.hypot(x - data.position.x, y - data.position.y) : 0;
        };
        return seen.sort((a, b) => away(a) - away(b))[0] ?? null;
    }

    /**
     * One station's price for an item: from its own list, or from a market search if that is newer.
     * @returns {{price: ?number, at: number, quantity: ?number, where: string}|null} null if never seen there
     */
    function stationPrice(where, key, side) {
        const list = data.markets[where];
        const search = data.searches[`${key}|${side}`];
        const [x, y] = where.split(',').map(Number);
        if (search && !(list?.at > search.at)) {
            const here = search.orders.filter((order) => order.x === x && order.y === y);
            // A search only covers this station if the station had been seen with a market, or has orders in it
            if (here.length || list) {
                const price = here.map((order) => order.price).sort(better(side))[0] ?? null;
                const quantity = here.filter((order) => order.price === price).reduce((sum, order) => sum + order.quantity, 0);
                return { price, at: search.at, quantity: price === null ? null : quantity, where };
            }
        }
        if (!list) return null;
        return { price: list.prices[key]?.[side] ?? null, at: list.at, quantity: null, where };
    }

    /**
     * The best price across every market, from the freshest source that covers them all (the all-markets list or a
     * search), and any station seen since. A price with no station is put down to one that had the same price.
     */
    function bestPrice(key, side) {
        const now = serverNow();
        const search = data.searches[`${key}|${side}`];
        const list = data.markets.all;
        const wide = [
            search && { at: search.at, search: true },
            list && { at: list.at, search: false },
        ].filter((source) => source && now - source.at < FRESH).sort((a, b) => b.at - a.at)[0];
        const found = [];
        if (wide?.search) {
            for (const order of search.orders) {
                found.push({ price: order.price, at: search.at, quantity: null, where: `${order.x},${order.y}` });
            }
        } else if (wide) {
            const price = list.prices[key]?.[side];
            if (price != null) found.push({ price, at: list.at, quantity: null, where: null });
        }
        for (const where of Object.keys(data.markets).filter(isSpot)) {
            const known = stationPrice(where, key, side);
            if (known?.price != null && now - known.at < FRESH && !(wide && known.at <= wide.at)) found.push(known);
        }
        // The old single list, until a market is opened
        const unknown = data.markets.unknown?.prices[key]?.[side];
        if (!wide && unknown != null) found.push({ price: unknown, at: data.markets.unknown.at, quantity: null, where: null });
        if (!found.length) return null;
        const price = found.map((entry) => entry.price).sort(better(side))[0];
        const best = found.filter((entry) => entry.price === price);
        const placed = best.find((entry) => entry.where);
        if (placed) {
            const exact = stationPrice(placed.where, key, side);
            return { ...placed, quantity: exact?.price === price ? exact.quantity : null };
        }
        // Which station gave that price, if any seen in the last day did
        const match = Object.keys(data.markets)
            .filter(isSpot)
            .map((where) => stationPrice(where, key, side))
            .find((entry) => entry?.price === price && now - entry.at < FRESH);
        return { ...best[0], where: match?.where ?? null, quantity: match?.quantity ?? null };
    }

    /** Works out the prices everything else uses, for the market chosen. Each remembers where it came from */
    function resolvePrices() {
        const now = serverNow();
        for (const [where, list] of Object.entries(data.markets)) if (now - list.at > KEEP) delete data.markets[where];
        for (const [key, search] of Object.entries(data.searches)) if (now - search.at > KEEP) delete data.searches[key];
        const choice = ui.market === 'here' ? hereMarket() : ui.market;
        const single = isSpot(choice) && data.markets[choice] ? choice : null;
        const keys = new Set([
            ...Object.values(data.markets).flatMap((list) => Object.keys(list.prices)),
            ...Object.keys(data.searches).map((key) => key.split('|')[0]),
        ]);
        const prices = {};
        const from = {};
        let newest = 0;
        for (const key of keys) {
            for (const side of ['buy', 'sell']) {
                const found = single ? stationPrice(single, key, side) : bestPrice(key, side);
                if (found?.price == null) continue;
                (prices[key] ??= { buy: null, sell: null })[side] = found.price;
                (from[key] ??= {})[side] = { where: found.where, at: found.at, quantity: found.quantity };
                newest = Math.max(newest, found.at);
            }
        }
        const any = Object.keys(data.markets).length > 0;
        data.prices = any ? prices : null;
        data.priceFrom = from;
        data.pricesAt = any ? newest || Math.max(...Object.values(data.markets).map((list) => list.at)) : null;
        data.pricesFor = single ?? 'all';
    }

    /** Where one price came from, in words: station, distance and age */
    function priceSource(key, side) {
        const from = data.priceFrom?.[key]?.[side];
        if (!from) return '';
        const age = `${duration(serverNow() - from.at)} ago`;
        if (!from.where) {
            return `From the game's list of the best price in any market, seen ${age}. It does not say which station; ` +
                "search for the item in the game's market to see.";
        }
        const [x, y] = from.where.split(',').map(Number);
        const away = data.position ? `, ${Math.hypot(x - data.position.x, y - data.position.y).toFixed(1)} from you` : '';
        return `At ${marketName(from.where)} (${x}, ${y}${away}), seen ${age}.`;
    }

    resolvePrices();

    /** The new route comes back in the answer to your travel request, well before it shows up on the socket */
    function readTravel(route) {
        const whole = [route?.from?.x, route?.from?.y, route?.to?.x, route?.to?.y, route?.startedAt, route?.arrivesAt];
        if (!ownState || !whole.every(Number.isFinite)) return;
        ownState = { ...ownState, route, position: { x: route.from.x, y: route.from.y } };
        readSelf(ownState);
        save(DATA_KEY, data);
        renderIfChanged();
    }

    if (typeof page.fetch === 'function') {
        const nativeFetch = page.fetch;
        page.fetch = function (...args) {
            const answer = nativeFetch.apply(page, args);
            const url = String(args[0]?.url ?? args[0]);
            if (/\/api\/player-markets(\?|$)/.test(url)) {
                const read = /[?&]itemId=/.test(url) ? readSearch : readPrices;
                answer
                    .then((response) => (response.ok ? response.clone().json() : null))
                    .then((list) => read(list, url))
                    .catch((error) => console.warn('[OrefarerTracker] Could not read market prices:', error));
            }
            if (/\/api\/travel(\/stop-nearby)?(\?|$)/.test(url)) {
                answer
                    .then((response) => (response.ok ? response.clone().json() : null))
                    .then(readTravel)
                    .catch((error) => console.warn('[OrefarerTracker] Could not read your new route:', error));
            }
            // Told apart by what comes back, as the request body is never read
            if (/\/api\/player-stations(\?|$)/.test(url)) {
                answer
                    .then((response) => (response.ok ? response.clone().json() : null))
                    .then((body) => {
                        if (!readBase(body)) return;
                        save(DATA_KEY, data);
                        renderIfChanged();
                    })
                    .catch((error) => console.warn('[OrefarerTracker] Could not read a player station:', error));
            }
            return answer;
        };
    }

    // ---------------------------------------------------------------- Inventory

    /** Everything known to be yours, by item: how much is stored, in use, listed and being made */
    function inventory() {
        const items = new Map();
        // 'at' is where it is for the lines under an item, where the columns already say listed or being made
        const add = (column, place, kind, id, quantity, quality, at = place) => {
            if (!id || !(quantity > 0)) return;
            const key = `${kind}:${id}`;
            if (!items.has(key)) {
                items.set(key, { key, kind, id, stored: 0, used: 0, listed: 0, making: 0, yields: 0, places: [] });
            }
            const item = items.get(key);
            item[column] += quantity;
            if (kind === 'raw') item.yields += quantity * (quality ?? 0);
            item.places.push({ column, place, quantity, quality, at });
        };
        const mining = data.mining ?? {};
        for (const slot of mining.slots ?? []) {
            add('stored', 'Ship cargo', slot.kind, slot.itemId, slot.amount, slot.quality);
        }
        for (const item of mining.equipment ?? []) {
            add('stored', homePlace(), item.kind, item.id, item.amount);
        }
        for (const item of mining.crystals ?? []) add('stored', homePlace(), item.kind, item.id, item.amount);
        for (const item of homeBlueprints()) add('stored', homePlace(), item.kind, item.id, item.amount);
        for (const station of Object.values(data.stations)) {
            const name = station.name ?? 'Unknown station';
            const from = (column, list, place) => {
                for (const item of list ?? []) add(column, place, item.kind, item.id, item.amount, item.quality, name);
            };
            from('stored', station.storage, name);
            from('stored', station.ready, `${name} market, ready to collect`);
            from('listed', station.listed, `${name} market, listed for sale`);
        }
        for (const part of mining.fitted ?? []) add('used', `Fitted to ${part.ship}`, 'printed', part.id, 1);
        for (const drone of mining.drones ?? []) {
            add('used', `Drone bay, ${words(drone.state ?? 'docked').toLowerCase()}`, 'printed', drone.itemId, 1);
        }
        for (const job of Object.values(data.jobs)) {
            const station = data.stations[job.stationId]?.name ?? 'Unknown station';
            const kind = job.kind === 'refine' ? 'refined' : 'printed';
            add('making', `In production at ${station}`, kind, job.itemId, Number(job.amount), undefined, station);
        }
        return [...items.values()];
    }

    const itemName = (item) => (item.kind === 'raw' ? `${words(item.id)} ore` : words(item.id));
    const count = (value) => (value > 0 ? value.toLocaleString(undefined, { maximumFractionDigits: 2 }) : '');
    const credits = (value) => Math.round(value).toLocaleString();

    // Groups in the order they are listed, much as the game names them
    const CATEGORIES = [
        'Ore',
        'Refined materials',
        'Alloys',
        'Fuel',
        'Components',
        'Laser heads',
        'Design packages',
        'Crystals',
        'Blueprints',
        'Mining lasers',
        'Engines',
        'Drones and drone bays',
        'Modules and equipment',
        'Other',
    ];

    function categoryOf({ id, kind }) {
        if (kind === 'raw') return 'Ore';
        if (id === 'fuel' || id === 'methane' || id.includes('cartridge')) return 'Fuel';
        if (kind === 'refined') return ALLOY_SPLITS[id] ? 'Alloys' : 'Refined materials';
        if (id.startsWith('blueprint')) return 'Blueprints';
        if (id.endsWith('_crystal')) return 'Crystals';
        if (id.includes('design')) return 'Design packages';
        if (id.endsWith('_laser_head')) return 'Laser heads';
        if (DRONES[id] || id.startsWith('drone_bay')) return 'Drones and drone bays';
        if (RECIPES[id]?.[0] === 'p') return 'Components';
        if (id.includes('laser')) return 'Mining lasers';
        if (id.startsWith('engine')) return 'Engines';
        return RECIPES[id] ? 'Modules and equipment' : 'Other';
    }

    /** The tier of a piece of equipment, or 0 for goods that have none */
    function tierOf({ id, kind }) {
        if (kind !== 'printed') return 0;
        if (DRONES[id]) return DRONES[id].tier;
        const tier = /_t(\d)(?:_|$)/.exec(id)?.[1];
        if (tier) return Number(tier);
        // Lasers leave the tier off their first one
        if (id.endsWith('_mining_laser')) return 1;
        return /^veyran_.+_laser$/.test(id) ? 3 : 0;
    }

    function inventoryContent() {
        const all = inventory();
        if (!all.length) return [element('p', { textContent: 'Nothing seen yet. Open a station in the game.' })];
        const terms = ui.invSearch.toLowerCase().split(/\s+/).filter(Boolean);
        const found = all.filter((item) =>
            terms.every((term) => `${itemName(item)} ${categoryOf(item)}`.toLowerCase().includes(term))
        );
        const byPlace = ui.invGroup === 'place';

        // By place, each row is what one place holds, so an item can appear under several
        let rows = found.map((item) => ({ ...item, total: item.stored + item.used + item.listed + item.making }));
        if (byPlace) {
            const at = new Map();
            for (const item of found) {
                for (const { column, place, quantity } of item.places) {
                    const key = `${place}|${item.key}`;
                    if (!at.has(key)) {
                        const empty = { total: 0, stored: 0, used: 0, listed: 0, making: 0, yields: 0 };
                        at.set(key, { ...item, ...empty, group: place });
                    }
                    at.get(key).total += quantity;
                    at.get(key)[column] += quantity;
                }
                for (const { place, quantity, quality } of item.places) {
                    if (item.kind === 'raw') at.get(`${place}|${item.key}`).yields += quantity * (quality ?? 0);
                }
            }
            rows = [...at.values()];
        }

        // What could be sold: stored or listed. Not what is fitted or still being made
        const worth = (item, side) => {
            const price = data.prices?.[item.key]?.[side];
            if (price === undefined || price === null) return null;
            // The market prices ore by what it refines into, not by its own volume
            return (item.kind === 'raw' ? item.yields : item.stored + item.listed) * price;
        };
        const sum = (list, side) => list.reduce((total, item) => total + (worth(item, side) ?? 0), 0);

        // Columns with nothing in them are left out
        const extra = ['used', 'listed', 'making'].filter((field) => rows.some((item) => item[field] > 0));
        const split = byPlace || !extra.length ? [] : ['stored', ...extra];
        const LABELS = {
            total: ['Total', 'Stored, in use, listed and being made, added together'],
            stored: ['Stored', 'In your cargo, in stations, or bought and waiting to be collected'],
            used: ['In use', 'Fitted to your ships, and your drones'],
            listed: ['Listed', 'In your unsold sell orders'],
            making: ['Making', 'Output of jobs you have not collected'],
            buy: ['Sell now', 'Credits for your stored and listed amounts at the best buy order'],
            sell: ['At ask', 'Credits for your stored and listed amounts at the lowest asking price'],
        };
        const keys = ['name', 'total', ...split, 'buy', 'sell'];

        const byName = (a, b) => itemName(a).localeCompare(itemName(b)) || tierOf(a) - tierOf(b);
        const order = (a, b) => {
            if (ui.invSort === 'name' || !keys.includes(ui.invSort)) return byName(a, b);
            const of = (item) =>
                ui.invSort === 'buy' || ui.invSort === 'sell' ? (worth(item, ui.invSort) ?? -1) : item[ui.invSort];
            return of(b) - of(a) || byName(a, b);
        };
        rows.sort(order);
        if (ui.invReverse) rows.reverse();

        const heading = (key) => {
            const [text, explanation] = key === 'name' ? ['Item', 'Name. Click one to see where it is'] : LABELS[key];
            const active = key === (keys.includes(ui.invSort) ? ui.invSort : 'name');
            // Names start at A, numbers at the largest
            const down = (key !== 'name') !== ui.invReverse;
            return [
                `${text}${active ? (down ? ' ▼' : ' ▲') : ''}`,
                `${explanation}. Click to sort by this; click again to reverse. ▲ lowest first, ▼ highest first.`,
                () => setUi({ invSort: key, invReverse: active && !ui.invReverse }),
            ];
        };

        const none = (title) => element('span', { className: 'explained muted', textContent: '–', title });
        const money = (item, side) => {
            if (!(item.stored + item.listed > 0)) return '';
            const total = worth(item, side);
            if (total === null) return none('No price seen for this item. Open the market in the game.');
            const each = data.prices[item.key][side];
            const unit = item.kind === 'raw' ? 'per m³ it refines into' : 'each';
            return element('span', {
                textContent: credits(total),
                title: `${each.toLocaleString()} ${unit}. ${priceSource(item.key, side)}`,
            });
        };
        const number = (cell) => element('td', { className: 'number' }, [cell]);

        const itemRows = (item) => {
            const openKey = `${item.group ?? ''}|${item.key}`;
            // By place, the group already says where
            const arrow = byPlace ? '' : openItems.has(openKey) ? '▾ ' : '▸ ';
            const name = element('span', {
                textContent: `${arrow}${itemName(item)}`,
                title: byPlace ? '' : openItems.has(openKey) ? '▾ Click to fold away where it is' : '▸ Click to show where it is',
            });
            name.style.cursor = byPlace ? '' : 'pointer';
            name.addEventListener('click', () => {
                if (!openItems.delete(openKey)) openItems.add(openKey);
                render();
            });
            const tier = tierOf(item);
            const notes = [
                ui.invGroup !== 'tier' && tier && !/^T\d/.test(itemName(item)) ? `T${tier}` : '',
                item.kind === 'raw' ? `refines to ${count(item.yields) || 0} m³` : '',
            ].filter(Boolean);
            const label = element('td', {}, [name]);
            if (notes.length && !byPlace) {
                label.append(element('span', { className: 'muted small', textContent: ` ${notes.join(' · ')}` }));
            }
            const main = element('tr', { className: 'item' }, [
                label,
                number(element('strong', { textContent: count(item.total) })),
                ...split.map((field) => number(count(item[field]))),
                number(money(item, 'buy')),
                number(money(item, 'sell')),
            ]);
            if (byPlace || !openItems.has(openKey)) return [main];
            // A line for each place, under the same columns. Ore of another quality gets its own
            const lines = new Map();
            for (const { column, at, quantity, quality } of item.places) {
                const key = `${at}|${item.kind === 'raw' ? quality : ''}`;
                if (!lines.has(key)) {
                    const empty = { total: 0, stored: 0, used: 0, listed: 0, making: 0, yields: 0 };
                    lines.set(key, { key: item.key, kind: item.kind, at, quality, ...empty });
                }
                const line = lines.get(key);
                line.total += quantity;
                line[column] += quantity;
                if (item.kind === 'raw') line.yields += quantity * (quality ?? 0);
            }
            const places = [...lines.values()]
                .sort((a, b) => b.total - a.total)
                .map((line) =>
                    element('tr', { className: 'where muted' }, [
                        element('td', {
                            textContent:
                                line.at + (item.kind === 'raw' ? ` at ${((line.quality ?? 0) * 100).toFixed(1)}%` : ''),
                        }),
                        number(count(line.total)),
                        ...split.map((field) => number(count(line[field]))),
                        number(money(line, 'buy')),
                        number(money(line, 'sell')),
                    ])
                );
            return [main, ...places];
        };

        const groupOf = {
            category: categoryOf,
            tier: (item) => (tierOf(item) ? `Tier ${tierOf(item)}` : 'No tier'),
            place: (item) => item.group,
        }[ui.invGroup];
        let body = [];
        if (!groupOf) {
            body = rows.flatMap(itemRows);
        } else {
            const groups = new Map();
            for (const item of rows) {
                const group = groupOf(item);
                if (!groups.has(group)) groups.set(group, []);
                groups.get(group).push(item);
            }
            const rank = (group) => (ui.invGroup === 'category' ? CATEGORIES.indexOf(group) : 0);
            const names = [...groups.keys()].sort((a, b) => rank(a) - rank(b) || a.localeCompare(b));
            body = names.flatMap((group) => {
                const items = groups.get(group);
                const key = `${ui.invGroup}:${group}`;
                // A search shows what it found, folded or not
                const closed = !terms.length && ui.invClosed.includes(key);
                const value = (side) =>
                    element('td', {
                        className: 'number',
                        textContent: sum(items, side) ? credits(sum(items, side)) : '',
                    });
                const head = element('tr', { className: 'group', title: 'Click to fold or unfold this group' }, [
                    element('td', { colSpan: keys.length - 2 }, [
                        `${closed ? '▸' : '▾'} ${group} `,
                        element('span', { className: 'muted', textContent: String(items.length) }),
                    ]),
                    value('buy'),
                    value('sell'),
                ]);
                head.addEventListener('click', () =>
                    setUi({
                        invClosed: ui.invClosed.includes(key)
                            ? ui.invClosed.filter((other) => other !== key)
                            : [...ui.invClosed, key],
                    })
                );
                return [head, ...(closed ? [] : items.flatMap(itemRows))];
            });
        }

        const card = (label, value, title) =>
            element('div', { className: 'card', title }, [
                element('div', { className: 'muted small', textContent: label }),
                element('div', { className: 'figure', textContent: value }),
            ]);
        const about =
            'Stored and listed goods only, at the prices last seen. Items without a price are left out. ' +
            'Orders only take so much, so selling everything at once would bring in less.';
        const shownWord = terms.length ? ' (shown)' : '';
        const content = [
            element('div', { className: 'build' }, [element('label', {}, ['Prices from ', marketChoice()])]),
            element('div', { className: 'cards' }, [
                card('Credits', Number.isFinite(data.mining?.credits) ? credits(data.mining.credits) : '–', 'Your balance'),
                card(`Sell now${shownWord}`, data.prices ? credits(sum(rows, 'buy')) : '–', `To buy orders. ${about}`),
                card(`At ask${shownWord}`, data.prices ? credits(sum(rows, 'sell')) : '–', `At asking prices. ${about}`),
            ]),
        ];
        const headings = keys.map(heading);
        const view = table(headings, body);
        view.className = 'inventory';
        content.push(rows.length ? view : element('p', { textContent: 'Nothing matches.' }));

        const checked = Object.values(data.stations)
            .filter((station) => station.storage?.length || station.marketAt !== undefined)
            .map((station) => {
                const parts = [];
                if (station.storage?.length) parts.push(`storage ${duration(serverNow() - station.storageAt)} ago`);
                if (station.marketAt !== undefined) {
                    parts.push(`market ${duration(serverNow() - station.marketAt)} ago`);
                }
                return `${station.name ?? 'Unknown station'} (${parts.join(', ')})`;
            });
        content.push(
            element('p', {
                className: 'muted small',
                textContent:
                    `Checked: ${checked.join('; ') || 'no stations'}. ` +
                    `Prices: ${data.pricesAt ? `${duration(serverNow() - data.pricesAt)} ago` : 'not seen, open the market'}. ` +
                    'Cargo on ships you are not flying is not seen.',
            })
        );
        return content;
    }

    // ---------------------------------------------------------------- Ships

    const hullOf = (ship) => Object.keys(HULLS).find((id) => HULLS[id][0] === ship.type && HULLS[id][1] === ship.tier);

    /** Whether a ship is still at the shipyard. A finished or cancelled project is not */
    const underConstruction = (ship) =>
        Boolean(ship.build) &&
        ship.build.status !== 'cancelled' &&
        !(ship.build.status === 'building' && ship.build.completesAt !== null && ship.build.completesAt <= serverNow());

    /** A line saying how a shipyard project is going, kept up to date */
    function buildProgress(ship) {
        return timed('div', (node) => {
            const { status, completesAt, delivered, requirements } = ship.build;
            const left = completesAt === null ? null : completesAt - serverNow();
            const time = left === null ? '' : left > 0 ? `ready in ${duration(left)}` : 'finished';
            if (status === 'funding') {
                // What the shipyard still waits for. Without its own list, the hull's usual materials
                const needed = requirements ?? RECIPES[hullOf(ship)]?.[2] ?? {};
                const missing = Object.entries(needed)
                    .map(([id, total]) => [id, total - Number(delivered[id] ?? 0)])
                    .filter(([, amountLeft]) => amountLeft > 0.005)
                    .map(([id, amountLeft]) => `${amount(amountLeft)} ${words(id)}`);
                node.textContent = `Shipyard: waiting for ${missing.join(', ') || 'deliveries'}`;
            } else if (status === 'building') {
                node.textContent = `Shipyard: being assembled, ${time || 'time not seen'}`;
            } else {
                node.textContent = `Shipyard: ${words(status).toLowerCase()}${time ? `, ${time}` : ''}`;
            }
        });
    }

    /** Where a ship is, as far as the game has said */
    function shipPlace(ship) {
        const point = ship.active ? data.position : Number.isFinite(ship.x) ? { x: ship.x, y: ship.y } : null;
        if (!point) return [ship.parked ? 'Parked in space' : 'Location not seen'];
        const station = Object.values(data.stations).find((entry) => entry.x === point.x && entry.y === point.y);
        const where = ship.active && data.mining.flying ? 'In flight, at' : ship.parked ? 'Parked in space at' : null;
        const tile = { x: +point.x.toFixed(2), y: +point.y.toFixed(2) };
        const distance = distanceTo(point);
        return [
            where ? `${where} ` : station ? `${station.name} ` : 'At ',
            coordinates(tile),
            !ship.active && distance !== null ? ` · ${distance.toFixed(1)} away` : '',
        ];
    }

    function shipsContent() {
        const ships = data.mining?.ships ?? [];
        if (!ships.length) return [element('p', { textContent: 'Your ships have not been seen yet. Reload the game.' })];
        return [...ships]
            .sort((a, b) => b.active - a.active || String(a.name).localeCompare(String(b.name)))
            .map((ship) => {
                const hull = HULLS[hullOf(ship)]?.[2] ?? `T${ship.tier} ${words(ship.type)}`;
                const notes = [
                    ship.name && ship.name !== hull ? hull : '',
                    ship.active ? 'you are flying this one' : '',
                    ship.packaged ? 'packaged' : '',
                ].filter(Boolean);
                return element('div', { className: 'card ship' }, [
                    element('div', {}, [
                        element('strong', { textContent: ship.name ?? hull }),
                        element('span', { className: 'muted', textContent: ` ${notes.join(' · ')}` }),
                    ]),
                    element('div', {}, shipPlace(ship)),
                    underConstruction(ship) ? buildProgress(ship) : '',
                    element('div', {
                        className: 'muted',
                        textContent: ship.parts.length ? `Fitted: ${ship.parts.map(words).join(', ')}` : 'Nothing fitted',
                    }),
                ]);
            });
    }

    // ---------------------------------------------------------------- Profit

    const priceOf = (key, side) => data.prices?.[key]?.[side] ?? null;
    const noBids = (key) => priceOf(key, 'buy') === null;
    const NO_BIDS =
        'No bids: nobody has a buy order for it, so you could not sell it now. An asking price on its own may only be ' +
        'a player using the market as storage.';

    /** The refined materials it takes to make something from nothing, and the seconds of every job on the way */
    function breakdown(id, speeds, count = 1, into = { materials: {}, seconds: 0 }) {
        const [kind, seconds, inputs] = RECIPES[id];
        into.seconds += (seconds * count) / speeds[kind];
        for (const [input, needed] of Object.entries(inputs)) {
            if (RECIPES[input]) breakdown(input, speeds, needed * count, into);
            else into.materials[input] = (into.materials[input] ?? 0) + needed * count;
        }
        return into;
    }

    const jobSpeeds = () => {
        const { multipliers = {} } = data.mining ?? {};
        return {
            p: multipliers.printingSpeed ?? 1,
            f: multipliers.fabricationSpeed ?? 1,
            s: multipliers.shipyardSpeed ?? 1,
        };
    };

    /**
     * What making one is worth: its price, less what the materials would have fetched at the same kind of price.
     * Profit is null when a price is missing. Fees are not counted.
     */
    function valuation(id) {
        const side = ui.profitAt;
        const { materials, seconds } = breakdown(id, jobSpeeds());
        const missing = [];
        let cost = 0;
        const value = (material, needed) => {
            const price = priceOf(`refined:${material}`, side);
            if (price !== null) cost += price * needed;
            // An alloy nobody is trading is worth what goes into it
            else if (REFINED_FROM[material]) {
                for (const [input, each] of Object.entries(REFINED_FROM[material])) value(input, each * needed);
            } else missing.push(words(material));
        };
        for (const [material, needed] of Object.entries(materials)) value(material, needed);
        const revenue = priceOf(`printed:${id}`, side);
        const profit = revenue === null || missing.length ? null : revenue - cost;
        return {
            materials,
            seconds,
            revenue,
            cost: missing.length ? null : cost,
            missing,
            profit,
            hour: profit === null ? null : profit / (seconds / 3600),
        };
    }

    const sideName = () => (ui.profitAt === 'sell' ? 'asking price' : 'best buy order');
    const signed = (value) => `${value > 0 ? '+' : ''}${credits(value)}`;

    /** The sums behind a profit figure, in words */
    function profitDetails(id, worth) {
        const lines = Object.entries(worth.materials).map(([material, needed]) => `${amount(needed)} ${words(material)}`);
        const parts = [`Materials: ${lines.join(', ')}`];
        if (worth.revenue === null) {
            // With no bids at all, that line below says it
            if (!noBids(`printed:${id}`)) parts.push(`No ${sideName()} seen for ${words(id)}.`);
        } else {
            const top = topOrder(`printed:${id}`, ui.profitAt);
            const size = top ? `, for ${amount(top.quantity)} of them` : '';
            parts.push(`Sells for ${credits(worth.revenue)} at the ${sideName()}${size}. ${priceSource(`printed:${id}`, ui.profitAt)}`);
        }
        if (worth.missing.length) parts.push(`No ${sideName()} seen for ${worth.missing.join(', ')}.`);
        else parts.push(`Materials would fetch ${credits(worth.cost)} at the same kind of price.`);
        if (worth.profit !== null) {
            parts.push(`${signed(worth.profit)} credits, ${signed(worth.hour)} per hour of ${duration(worth.seconds)}.`);
        }
        if (noBids(`printed:${id}`)) parts.push(NO_BIDS);
        parts.push('Before fees' + (HULLS[id] ? ' and the blueprint.' : '.'));
        return parts.join('\n');
    }

    /** Asking prices or buy orders, for every figure in credits. The same choice on the Profit tab and in Settings */
    function priceChoice() {
        const side = element(
            'select',
            {
                title:
                    'Which price profit, materials and drone fuel are valued at, everywhere the tracker shows credits. ' +
                    'The Inventory tab shows both.',
            },
            [
                ['sell', 'At asking prices'],
                ['buy', 'At buy orders (sell now)'],
            ].map(([value, textContent]) => element('option', { value, textContent }))
        );
        side.value = ui.profitAt;
        side.addEventListener('change', () => setUi({ profitAt: side.value }));
        return side;
    }

    /** Whose prices: the best of every market, where you are, or one station. The same choice everywhere */
    function marketChoice() {
        const stations = Object.keys(data.markets)
            .filter(isSpot)
            .map((where) => [where, marketName(where)])
            .sort((a, b) => a[1].localeCompare(b[1]));
        const here = hereMarket();
        const choices = [
            ['all', 'Best of all markets'],
            ['here', `Where I am${here ? ` (${marketName(here)})` : ''}`],
            ...stations,
        ];
        const select = element(
            'select',
            {
                title:
                    'Whose prices to use, everywhere the tracker shows credits. Each station has its own market, and only ' +
                    "markets you have opened, or searched with the game's market search, are known. The best of all " +
                    'leaves out prices more than a day old. Where I am is the station you are at, or else the nearest ' +
                    'one whose market you have seen. Hover a price for where it is from.',
            },
            choices.map(([value, textContent]) => element('option', { value, textContent }))
        );
        select.value = choices.some(([value]) => value === ui.market) ? ui.market : 'all';
        select.addEventListener('change', () => setUi({ market: select.value }));
        return select;
    }

    /** Whose XP the Profit tab counts */
    function xpSkillChoice() {
        const select = element(
            'select',
            { title: 'Which skill the XP and C/XP columns are for' },
            [
                ['printer', 'Printer XP'],
                ['fabricator', 'Fabricator XP'],
            ].map(([value, textContent]) => element('option', { value, textContent }))
        );
        select.value = ui.xpSkill === 'fabricator' ? 'fabricator' : 'printer';
        select.addEventListener('change', () => setUi({ xpSkill: select.value }));
        return select;
    }

    function profitContent() {
        if (!data.prices) {
            return [element('p', { textContent: 'No prices seen yet. Open a market in the game.' })];
        }
        const terms = ui.profitSearch.toLowerCase().split(/\s+/).filter(Boolean);
        const inStock = (id) => craftPlan([{ id, qty: 1 }]).materials.every((entry) => !entry.short);
        const skill = ui.xpSkill === 'fabricator' ? 'fabricator' : 'printer';
        const level = data.craftSkills?.[skill]?.level ?? null;
        const ownSkill = (id) => CRAFT_SKILLS[{ p: 'print', f: 'fabricate' }[RECIPES[id][0]]];
        const byXp = ui.profitSort === 'perXp' || ui.profitSort === 'xp';
        const rows = Object.keys(RECIPES)
            .filter((id) => terms.every((term) => words(id).toLowerCase().includes(term)))
            .filter((id) => !ui.xpLevelOnly || (ownSkill(id) === skill && level !== null && levelNeeded(id) <= level))
            .map((id) => {
                const worth = valuation(id);
                const xp = craftXp(id, skill);
                // What each XP costs: the materials less what the item fetches. Sold for nothing if nobody buys it
                const net = worth.profit !== null ? -worth.profit : worth.revenue === null ? worth.cost : null;
                return { id, ...worth, xp, perXp: xp > 0 && net !== null ? net / xp : null };
            })
            // Without a price for the item itself there is nothing to say, except what its XP costs
            .filter((row) => (row.revenue !== null || (byXp && row.xp > 0)) && (!ui.profitFromStock || inStock(row.id)));

        const columns = {
            name: (a, b) => words(a.id).localeCompare(words(b.id)),
            cost: (a, b) => (b.cost ?? -1) - (a.cost ?? -1),
            revenue: (a, b) => b.revenue - a.revenue,
            profit: (a, b) => (b.profit ?? -Infinity) - (a.profit ?? -Infinity),
            hour: (a, b) => (b.hour ?? -Infinity) - (a.hour ?? -Infinity),
            xp: (a, b) => b.xp - a.xp,
            perXp: (a, b) => (a.perXp ?? Infinity) - (b.perXp ?? Infinity),
        };
        const sortBy = columns[ui.profitSort] ? ui.profitSort : 'hour';
        rows.sort((a, b) => columns[sortBy](a, b) || columns.name(a, b));
        if (ui.profitReverse) rows.reverse();

        const heading = (key, text, explanation) => {
            const active = key === sortBy;
            const down = !['name', 'perXp'].includes(key) !== ui.profitReverse; // Cheapest XP first
            return [
                `${text}${active ? (down ? ' ▼' : ' ▲') : ''}`,
                `${explanation}. Click to sort by this; click again to reverse. ▲ lowest first, ▼ highest first.`,
                () => setUi({ profitSort: key, profitReverse: active && !ui.profitReverse }),
            ];
        };
        const cell = (value, format = credits) =>
            element('td', { className: 'number' }, [
                value === null
                    ? element('span', { className: 'explained muted', textContent: '–', title: 'A price is missing' })
                    : element('span', { textContent: format(value), className: value < 0 ? 'loss' : '' }),
            ]);

        const side = priceChoice();
        const stockOnly = element('input', { type: 'checkbox', checked: ui.profitFromStock });
        stockOnly.addEventListener('change', () => setUi({ profitFromStock: stockOnly.checked }));

        const view = table(
            [
                heading('name', 'Item', 'Hover one for the sums'),
                heading('cost', 'Materials', 'What the materials would fetch if you sold them instead'),
                heading('revenue', 'Sells for', 'Price of the finished item'),
                heading('profit', 'Profit', 'Sells for, less materials. Before fees'),
                heading('hour', 'Per hour', 'Profit for each hour of printing, fabricating and assembly it takes'),
                heading(
                    'xp',
                    'XP',
                    `${words(skill)} XP for making one from refined materials, its parts included. ` +
                        (craftRate(skill).measured ? 'Measured from your own jobs' : 'Not measured yet, so estimated') +
                        ': see the Skills tab'
                ),
                heading(
                    'perXp',
                    'C/XP',
                    'Credits each XP costs: the materials, less what the item sells for (nothing if it has no price). ' +
                        'Negative means it pays you to make it. Before fees'
                ),
            ],
            rows.map((entry) =>
                element('tr', { className: 'item' }, [
                    element('td', {}, [
                        element('span', {
                            className: 'explained',
                            textContent: words(entry.id),
                            title: profitDetails(entry.id, entry),
                        }),
                    ]),
                    cell(entry.cost),
                    element('td', { className: 'number' }, [
                        entry.revenue === null
                            ? element('span', { className: 'explained muted', textContent: '– ', title: 'No price seen for it' })
                            : element('span', { textContent: `${credits(entry.revenue)} ` }),
                        orderSize(`printed:${entry.id}`, ui.profitAt),
                        noBids(`printed:${entry.id}`)
                            ? element('span', { className: 'explained muted', textContent: ' no bids', title: NO_BIDS })
                            : '',
                    ]),
                    cell(entry.profit, signed),
                    cell(entry.hour, signed),
                    element('td', { className: 'number' }, [entry.xp > 0 ? entry.xp.toFixed(1) : '']),
                    element('td', { className: 'number' }, [
                        entry.perXp === null
                            ? entry.xp > 0
                                ? element('span', { className: 'explained muted', textContent: '–', title: 'A price is missing' })
                                : ''
                            : element('span', {
                                  textContent: entry.perXp.toFixed(1),
                                  className: entry.perXp < 0 ? 'ready' : '',
                              }),
                    ]),
                ])
            )
        );
        view.className = 'inventory';

        // Both are priced per m³ of refined material, so the ore's quality makes no difference to which pays more
        const ores = LASER_ORES.concat('water').flatMap((ore) => {
            const raw = priceOf(`raw:${ore}`, ui.profitAt);
            const refined = priceOf(`refined:${ore}`, ui.profitAt);
            if (raw === null || refined === null) return [];
            const better = refined > raw ? 'Refine' : refined < raw ? 'Sell raw' : 'Either';
            const shown = (kind, price) =>
                element('span', {}, [
                    `${price.toLocaleString()} `,
                    orderSize(`${kind}:${ore}`, ui.profitAt),
                    noBids(`${kind}:${ore}`)
                        ? element('span', { className: 'explained muted', textContent: ' no bids', title: NO_BIDS })
                        : '',
                ]);
            return [row([words(ore), shown('raw', raw), shown('refined', refined), better])];
        });

        return [
            element('div', { className: 'build' }, [
                side,
                marketChoice(),
                element('label', { title: 'Only items you hold all the materials for' }, [stockOnly, ' From stock only']),
                xpSkillChoice(),
                (() => {
                    const box = element('input', { type: 'checkbox', checked: ui.xpLevelOnly });
                    box.addEventListener('change', () => setUi({ xpLevelOnly: box.checked }));
                    const title =
                        `Only recipes of that skill your level allows (${level === null ? 'level not seen yet' : `you are level ${level}`}): ` +
                        'level 1 for tier 1, then 10, 20 and 30';
                    return element('label', { title }, [box, ' My level only']);
                })(),
            ]),
            element('p', {
                className: 'muted small',
                textContent:
                    `Prices ${duration(serverNow() - data.pricesAt)} old. Before market and station fees. ` +
                    'Each is the best single order, so selling many would likely fetch less.',
            }),
            rows.length ? view : element('p', { textContent: 'Nothing with a price matches.' }),
            ...(ores.length
                ? [
                      element('h4', { textContent: 'Sell ore raw, or refine it first?' }),
                      table(
                          [
                              'Ore',
                              ['Raw', 'Credits for ore, per m³ it would refine into'],
                              ['Refined', 'Credits for 1 m³ of refined material'],
                              ['Better', 'Which fetches more. Refining fees are not counted'],
                          ],
                          ores
                      ),
                  ]
                : []),
        ];
    }

    // ---- Profit on the recipe tiles of a station's Printing and Fabricating pages

    function showTileProfit() {
        const tiles = document.querySelectorAll('.station-recipe-result');
        if (!tiles.length || !data.prices) return;
        const byName = new Map(Object.keys(RECIPES).map((id) => [words(id).toLowerCase(), id]));
        for (const tile of tiles) {
            // Labels read "Output: Name, …", or "Name, Tier 3, …" on fabricating and on recipes above your level.
            // Cartridges add " · 100% charge" after the name
            const label = tile.getAttribute('aria-label') ?? '';
            const name = label.replace(/^Output: /, '').split(/, | · /)[0];
            const id = byName.get(name.toLowerCase());
            const worth = id ? valuation(id) : null;
            const known = worth && worth.profit !== null;
            note(
                tile.querySelector('.cargo-slot-details') ?? tile,
                // Then how long it takes to make, without a trailing "0s" as tiles are narrow
                worth
                    ? [
                          // "no bids" already says why there is no figure
                          known ? `${signed(worth.profit)} C` : noBids(`printed:${id}`) ? '' : 'no price',
                          duration(worth.seconds).replace(/ 0s$/, ''),
                          noBids(`printed:${id}`) ? 'no bids' : '',
                      ]
                          .filter(Boolean)
                          .join(' · ')
                    : '',
                worth
                    ? `Tracker estimate.\n${profitDetails(id, worth)}\nThe time is for making one with your talents, ` +
                      'including any parts it needs.'
                    : '',
                `font-size:11px;color:${!known ? '#8b95a5' : worth.profit < 0 ? '#e58b8b' : '#86d993'}`
            );
            const added = tile.querySelector('[data-orefarer-note]');
            // The colour can change after the note is made
            if (added) added.style.color = !known ? '#8b95a5' : worth.profit < 0 ? '#e58b8b' : '#86d993';
        }
    }

    const short = (value) =>
        value >= 1000 ? `${(value / 1000).toFixed(2)}K` : value.toLocaleString(undefined, { maximumFractionDigits: 2 });

    /** Adds "@ price = cost" to each ingredient line of a recipe card: the price of one, times what it takes */
    function showIngredientCosts(card) {
        for (const line of card.querySelectorAll('li')) {
            // The game's own words, without anything we added
            const words_ = [...line.childNodes]
                .filter((node) => node.dataset?.orefarerNote === undefined)
                .map((node) => node.textContent)
                .join('');
            // "Iron · 1,050.51/8 m³": what you hold, then what it takes
            const [, name, needed] = /^(.+?) · [\d,.]+\s*\/\s*([\d,.]+)/.exec(words_) ?? [];
            if (!name) continue;
            const matches = (key) => words(key.split(':')[1]).toLowerCase() === name.trim().toLowerCase();
            const key = ['refined', 'printed']
                .map((kind) => Object.keys(data.prices).find((entry) => entry.startsWith(`${kind}:`) && matches(entry)))
                .find(Boolean);
            const price = key ? priceOf(key, ui.profitAt) : null;
            const count = Number(needed.replace(/,/g, ''));
            const text = price === null ? ' @ no price' : ` @ ${price.toLocaleString()} = ${short(price * count)}`;
            const unbid = price !== null && noBids(key) ? ' (no bids)' : '';
            note(line, text + unbid, '', 'opacity:.75;white-space:nowrap');
        }
    }

    /**
     * A box on a recipe card totalling the refined materials of the whole thing, parts and all. Left off where the
     * recipe takes materials only, as the card's own list already says it.
     */
    function showCoreTotals(card, id) {
        let box = card.querySelector('[data-orefarer-core]');
        if (!id || !Object.keys(RECIPES[id][2]).some((input) => RECIPES[input])) {
            box?.remove();
            return;
        }
        const { materials } = breakdown(id, jobSpeeds());
        const lines = Object.entries(materials).map(([material, needed]) => {
            const parts = Object.entries(REFINED_FROM[material] ?? {}).map(
                ([input, each]) => `${amount(each * needed)} ${words(input)}`
            );
            return `${words(material)} · ${amount(needed)} m³` + (parts.length ? ` (from ${parts.join(', ')})` : '');
        });
        const text = ['Materials in all, parts included:', ...lines].join('\n');
        if (!box) {
            box = element('div');
            box.setAttribute('data-orefarer-core', '');
            box.style.cssText =
                'white-space:pre-line;border:1px solid rgba(255,255,255,.25);border-radius:3px;padding:6px 8px;margin-top:6px';
            // Above the profit lines, if those are already there
            const profit = card.querySelector(':scope > [data-orefarer-note]');
            if (profit) profit.before(box);
            else card.append(box);
        }
        if (box.textContent !== text) box.textContent = text;
    }

    /** What a project open on the page pays for each of an item it still needs, or null */
    function projectPays(id) {
        for (const tile of document.querySelectorAll('.project-material.project-material-needed')) {
            const [name] = projectTileItem(tile.querySelector('.cargo-slot'));
            if (name?.toLowerCase() !== words(id).toLowerCase()) continue;
            const shown = tile.querySelector('.project-reward .currency > span:not(.currency-icon)')?.textContent;
            // Always shown to two places
            if (shown) return Number(shown.replace(/\D/g, '')) / 100;
        }
        return null;
    }

    /** Profit on the card that opens over a recipe tile, after the station's fee shown there */
    function showHoverProfit() {
        for (const card of document.querySelectorAll('.station-recipe-hover')) {
            if (data.prices) showIngredientCosts(card);
            // The name, without the tier badge the game puts in front of it
            const title = [...(card.querySelector('strong')?.childNodes ?? [])]
                .filter((node) => !node.classList?.contains('material-symbol'))
                .map((node) => node.textContent)
                .join('')
                .trim()
                .split(' · ')[0]
                .toLowerCase();
            const id = Object.keys(RECIPES).find((recipe) => words(recipe).toLowerCase() === title);
            showCoreTotals(card, id);
            if (!id || !data.prices) continue;
            const worth = valuation(id);
            const feeLine = [...card.querySelectorAll('li')].find((line) => line.textContent.startsWith('Fee'));
            const fee = parseFloat(
                (feeLine?.querySelector('[aria-label]')?.getAttribute('aria-label') ?? '0').replace(/,/g, '')
            );
            const profit = worth.profit === null ? null : worth.profit - (fee || 0);
            const lines = [`Tracker, at ${sideName()}s:`];
            const unbid = noBids(`printed:${id}`);
            if (worth.revenue === null) lines.push(`${unbid ? 'No bids' : 'No price'} for ${words(id)}`);
            else {
                const top = topOrder(`printed:${id}`, ui.profitAt);
                lines.push(`Sells for ${credits(worth.revenue)} C` + (top ? ` (${amount(top.quantity)} at that price)` : ''));
            }
            if (unbid && worth.revenue !== null) lines.push('No bids: an asking price alone may not be real');
            if (worth.missing.length) lines.push(`No price for ${worth.missing.join(', ')}`);
            else lines.push(`Materials worth ${credits(worth.cost)} C`);
            if (profit !== null) lines.push(`Profit after fee: ${signed(profit)} C`);
            // Over a project's requirement, what the project pays stands in for the market
            const pays = projectPays(id);
            const forProject = pays !== null && worth.cost !== null ? pays - worth.cost : null;
            if (pays !== null) {
                const each = pays.toLocaleString(undefined, { maximumFractionDigits: 2 });
                lines.push(`The project pays ${each} C each`);
                if (forProject !== null) lines.push(`Profit for the project: ${signed(forProject)} C each`);
            }
            const shownProfit = forProject ?? profit;
            const colour = shownProfit === null ? '#8b95a5' : shownProfit < 0 ? '#e58b8b' : '#86d993';
            note(card, lines.join('\n'), '', 'display:block;white-space:pre-line;margin-top:4px');
            const added = card.querySelector(':scope > [data-orefarer-note]');
            if (added) added.style.color = colour;
        }
    }

    // ---- How many you have, on the market's list of products

    /** The station your ship is at, or null out in space */
    function stationHere() {
        if (!data.position || destination()) return null;
        return Object.values(data.stations).find((s) => s.x === data.position.x && s.y === data.position.y) ?? null;
    }

    function showMarketStock() {
        const rows = document.querySelectorAll('.market-quote-product');
        if (!rows.length) return;
        // Ores and refined materials share their names, so the list's category says which is meant
        const category = document.querySelector('[aria-label="Filter product categories"]')?.value;
        const wanted = { Ores: 'raw', 'Refined materials': 'refined' }[category];
        const matches = (kind) => (wanted ? kind === wanted : kind !== 'raw' && kind !== 'refined');
        const count = (list) => {
            const totals = new Map();
            for (const { id, kind, amount } of list) {
                if (!id || !matches(kind)) continue;
                const name = words(id).toLowerCase();
                totals.set(name, (totals.get(name) ?? 0) + amount);
            }
            return totals;
        };
        const station = stationHere();
        const stored = count(station?.storage ?? []);
        const carried = count((data.mining?.slots ?? []).map((slot) => ({ ...slot, id: slot.itemId })));
        for (const row of rows) {
            // The game's own name, without "· OWNED" or anything we added
            const name = row.querySelector('span:not([data-orefarer-note])')?.childNodes[0]?.textContent.trim();
            const here = stored.get(name?.toLowerCase()) ?? 0;
            const aboard = carried.get(name?.toLowerCase()) ?? 0;
            const where = [
                here ? `${amount(here)} at ${station.name ?? 'this station'}` : '',
                aboard ? `${amount(aboard)} in your ship's cargo` : '',
            ].filter(Boolean);
            const has = here + aboard > 0;
            // Under the name, as beside it squeezes the name into a few letters a line
            Object.assign(row.style, { flexDirection: has ? 'column' : '', alignItems: has ? 'flex-start' : '', gap: has ? '0' : '' });
            // The count says more than the game's "· OWNED"
            const owned = row.querySelector('small');
            if (owned) owned.style.display = has ? 'none' : '';
            note(
                row,
                has ? `have ${amount(here + aboard)}` : '',
                `Yours, counted by the tracker: ${where.join(', ')}. Station storage is as last seen.`,
                'font-size:11px;opacity:.65;white-space:nowrap;cursor:help'
            );
        }
    }

    // ---- What the materials for one cost, on the market's heading for the item picked

    function showMarketCost() {
        const heading = document.querySelector('.market-identity .market-product-title');
        if (!heading) return;
        const name = heading.querySelector('strong')?.textContent.trim().toLowerCase();
        const id = name ? Object.keys(RECIPES).find((recipe) => words(recipe).toLowerCase() === name) : null;
        if (!id || !data.prices) {
            note(heading, '', '', '');
            return;
        }
        const worth = valuation(id);
        const side = ui.profitAt;
        const lines = Object.entries(worth.materials).map(([material, needed]) => {
            const price = priceOf(`refined:${material}`, side);
            if (price !== null) {
                const each = price.toLocaleString(undefined, { maximumFractionDigits: 2 });
                return `${amount(needed)} ${words(material)} at ${each} = ${credits(price * needed)}`;
            }
            if (REFINED_FROM[material]) return `${amount(needed)} ${words(material)}, valued by what it is refined from`;
            return `${amount(needed)} ${words(material)}: no price seen`;
        });
        const text =
            worth.cost === null
                ? `Materials: no ${sideName()} for ${worth.missing.join(', ')}`
                : `Materials to make one: ${credits(worth.cost)} C`;
        const title = [
            `What the refined materials for one ${words(id)} would fetch at the ${sideName()}, parts included:`,
            ...lines,
            `Making it takes ${duration(worth.seconds)}, at your speeds.`,
            data.pricesAt ? `Prices ${duration(serverNow() - data.pricesAt)} old.` : '',
            "Leaves out the station's fee and the time spent mining and refining. Estimated by the tracker.",
        ]
            .filter(Boolean)
            .join('\n');
        note(heading, text, title, 'display:block;font-size:13px;font-weight:normal;opacity:.75;cursor:help;margin-top:2px');
    }

    // ---- What a project pays against what its goods are worth, on the game's project tiles

    /** Adds profit per item, and per hour of making it, under the payment shown on each tile still needed */
    function showProjectProfit() {
        for (const tile of document.querySelectorAll('.project-material')) {
            const slot = tile.querySelector('.cargo-slot');
            const shown = tile.querySelector('.project-reward .currency > span:not(.currency-icon)')?.textContent;
            const [name, left] = projectTileItem(slot);
            const found =
                name && shown && /project-material-needed/.test(tile.className)
                    ? projectProfit(slot.getAttribute('data-category'), name, shown, left)
                    : null;
            note(
                tile,
                found?.text ?? '',
                found?.title ?? '',
                'display:block;text-align:center;font-size:12px;white-space:pre-line;cursor:help'
            );
            const added = tile.querySelector(':scope > [data-orefarer-note]');
            if (added) added.style.color = found.profit > 0 ? '#6fdc8c' : found.profit < 0 ? '#ff8a80' : '';
        }
    }

    // ---- What a station contract gains, against what its goods are worth

    /** Under each contract, the profit on delivering all it asks for, and per hour of making them */
    function showContractProfit() {
        const number = (text) => Number(String(text).replace(/,/g, ''));
        for (const contract of document.querySelectorAll('.station-contract')) {
            const footer = contract.querySelector('.contract-footer');
            if (!footer) continue;
            const slot = contract.querySelector('.contract-exchange > .cargo-slot');
            const asked = /^(.+?) · Stored \/ Required ([\d.,]+) \/ ([\d.,]+)/.exec(slot?.getAttribute('aria-label') ?? '');
            let found = null;
            if (asked && data.prices) {
                const [, name, , needed] = asked;
                const count = number(needed);
                // Each reward on offer, valued. Where the contract says OR, the best of them is the one counted
                const options = [...contract.querySelectorAll('.contract-reward-action')].map((offer) => {
                    const label = offer.getAttribute('aria-label') ?? '';
                    const paid = /^Get ([\d.,]+) credits for /.exec(label);
                    if (paid) {
                        const value = number(paid[1]);
                        return { value, what: `${credits(value)} C`, lines: [] };
                    }
                    const goods = /^Get ([\d.,]+) (m³ )?(.+?) for [\d.,]+ /.exec(label);
                    if (!goods) return null;
                    const [, quantity, volume, item] = goods;
                    const size = number(quantity);
                    const what = `${amount(size)}${volume ? ' m³' : ''} ${item}`;
                    const kind = offer.querySelector('[data-category]')?.getAttribute('data-category') ?? '';
                    const key = Object.keys(data.prices).find(
                        (entry) =>
                            entry.startsWith(`${kind}:`) &&
                            words(entry.split(':')[1]).toLowerCase() === item.toLowerCase()
                    );
                    const price = key ? anyPrice(key) : null;
                    if (!price) return { value: null, what, lines: [`No price seen for ${item}.`] };
                    const value = size * price.price;
                    const side = price.side === 'buy' ? 'best buy order' : 'asking price';
                    const lines = [];
                    // A buy order only takes so much at its price
                    const top = price.side === 'buy' ? topOrder(key, 'buy') : null;
                    if (top && top.quantity < size - 0.005) {
                        lines.push(
                            `The best bid takes only ${amount(top.quantity)}${volume ? ' m³' : ''} at that price; ` +
                                'the rest would sell for less.'
                        );
                    }
                    return { value, what: `${what}, worth ${credits(value)} C at the ${side}`, lines };
                }).filter(Boolean);
                const priced = options.filter((option) => option.value !== null).sort((a, b) => b.value - a.value);
                const best = priced[0] ?? null;
                const reward = best ? best.value : null;
                const extra = [];
                if (best) {
                    extra.push(`The reward is ${best.what}, for all ${amount(count)}.`, ...best.lines);
                    for (const other of options.filter((option) => option !== best)) {
                        extra.push(
                            other.value === null
                                ? `Or ${other.what}. ${other.lines.join(' ')}`
                                : `Or ${other.what}: ${credits(best.value - other.value)} less.`
                        );
                    }
                } else if (options.length) {
                    extra.push(
                        ...options.map((option) => `The reward is ${option.what}. ${option.lines.join(' ')}`),
                        'So there is no profit figure.'
                    );
                }
                if (reward !== null && count > 0) {
                    found = projectProfit(slot.getAttribute('data-category'), name, (reward / count).toFixed(2), needed, {
                        who: 'contract',
                        extra,
                    });
                    if (found && found.profit !== null) {
                        const all = found.gain(found.profit * count);
                        found.text = found.hour === null ? all : `${all} · ${found.gain(found.hour)}/h`;
                    }
                } else if (extra.length && count > 0) found = { text: '–', title: extra.join('\n'), profit: null };
            }
            const text = found?.text ? `Profit ${found.text.replace(/\n/g, ' ')}` : '';
            note(footer, text, found?.title ?? '', 'cursor:help;margin:0 auto 0 16px;white-space:nowrap');
            const added = footer.querySelector(':scope > [data-orefarer-note]');
            if (!added) continue;
            added.style.color = found.profit > 0 ? '#6fdc8c' : found.profit < 0 ? '#ff8a80' : '';
            // Right after the refresh time, in its size. The auto margin keeps the game's button at the far end
            const time = footer.querySelector('small');
            if (time) {
                if (time.nextSibling !== added) time.after(added);
                const size = getComputedStyle(time).fontSize;
                if (added.style.fontSize !== size) added.style.fontSize = size;
            }
        }
    }

    /**
     * The item on a project tile and how many are still needed, from the game's label: "Iron: 1,200 m³ remaining",
     * or on a manufacturing commission "View commission details for Iron: 300 / 1,500 produced"
     * @returns {Array} [name, still needed as text], or [] when the label is neither
     */
    function projectTileItem(slot) {
        const label = slot?.getAttribute('aria-label') ?? '';
        const commission = /^View commission details for (.+): ([\d.,]+) \/ ([\d.,]+) produced$/.exec(label);
        if (commission) {
            const number = (text) => Number(text.replace(/,/g, ''));
            return [commission[1], String(Math.max(0, number(commission[3]) - number(commission[2])))];
        }
        const [, name, left] = /^(.+?): ([\d.,]+) /.exec(label) ?? [];
        return name ? [name, left] : [];
    }

    /** @param {{who?: string, extra?: string[]}} options Who pays, and lines to add after what it pays */
    function projectProfit(kind, name, shown, left, { who = 'project', extra = [] } = {}) {
        // A price per m³ can be a few credits, where rounding to whole ones would mislead
        const sum = (value) =>
            Math.abs(value) < 100 ? value.toLocaleString(undefined, { maximumFractionDigits: 2 }) : credits(value);
        const gain = (value) => `${value > 0 ? '+' : ''}${sum(value)}`;
        // Raw ore is left alone: whether its payment varies with quality is not known
        if (kind !== 'printed' && kind !== 'refined') return null;
        const printed = kind === 'printed';
        const id = printed
            ? Object.keys(RECIPES).find((key) => words(key).toLowerCase() === name.toLowerCase())
            : name.toLowerCase().replace(/ /g, '_');
        if (!id) return null;
        // Always shown to two places
        const pays = Number(shown.replace(/\D/g, '')) / 100;
        const worth = printed ? valuation(id) : null;
        // With no price on the side you value things at, the other one is better than nothing, and said so
        let stoodIn = false;
        const either = (material) => {
            const found = anyPrice(`refined:${material}`);
            stoodIn ||= found !== null && found.side !== ui.profitAt;
            return found?.price ?? null;
        };
        const parts = printed && worth.cost === null ? Object.entries(worth.materials) : [];
        const fallback = parts.map(([material, needed]) => [either(material), needed]);
        const cost = printed
            ? worth.cost ??
              (fallback.length && fallback.every(([price]) => price !== null)
                  ? fallback.reduce((total, [price, needed]) => total + price * needed, 0)
                  : null)
            : either(id);
        const profit = cost === null ? null : pays - cost;
        const hour = printed && profit !== null ? profit / (worth.seconds / 3600) : null;
        const unit = printed ? 'item' : 'm³';
        const remaining = Number(left.replace(/,/g, ''));
        const lines = [`The ${who} pays ${sum(pays)} for each ${unit}.`, ...extra];
        if (printed) {
            const parts = Object.entries(worth.materials).map(([material, n]) => `${amount(n)} ${words(material)}`);
            lines.push(`Materials: ${parts.join(', ')}`);
        }
        if (cost === null) {
            const missing = printed ? worth.missing.join(', ') : words(id);
            lines.push(`No ${sideName()} seen for ${missing}, so there is no profit figure.`);
        } else {
            const at = stoodIn
                ? `the ${ui.profitAt === 'buy' ? 'asking price, as there is no buy order' : 'best buy order, as none is for sale'}`
                : `the ${sideName()}`;
            lines.push(
                printed ? `The materials would fetch ${sum(cost)} at ${at}.` : `It is priced ${sum(cost)} at ${at}.`,
                `${gain(profit)} for each ${unit}` +
                    (hour === null ? '.' : `, ${gain(hour)} per hour of ${duration(worth.seconds)} making it.`),
                `${gain(profit * remaining)} for all ${amount(remaining)} still needed.`
            );
        }
        if (printed) {
            const asked = priceOf(`printed:${id}`, 'sell');
            const bid = priceOf(`printed:${id}`, 'buy');
            const market = [
                bid === null ? 'no bids' : `best bid ${credits(bid)}`,
                asked === null ? 'none for sale' : `asking ${credits(asked)}`,
            ].join(', ');
            lines.push(`On the market: ${market}.`);
            const held = [
                ...(data.mining?.slots ?? []).map((item) => ({ ...item, id: item.itemId })),
                ...Object.values(data.stations).flatMap((station) => station.storage ?? []),
            ]
                .filter((item) => item.id === id && item.kind === 'printed')
                .reduce((sum, item) => sum + item.amount, 0);
            if (held) lines.push(`You have ${amount(held)}.`);
        }
        if (data.pricesAt) lines.push(`Prices ${duration(serverNow() - data.pricesAt)} old.`);
        lines.push('Leaves out standing, fuel, travel, fees, and time spent mining or refining. Estimated by the tracker.');
        const text = profit === null ? '–' : `${gain(profit)}${hour === null ? '' : `\n${gain(hour)}/h`}`;
        return { text, title: lines.join('\n'), profit, hour, gain };
    }

    // ---- What mining to fill each buy order would earn, on the market's order book

    const buyRates = new Map(); // "material|amount" -> { at, found }. Working one out goes through every asteroid

    /**
     * The best spot seen for mining an amount to sell, by credits for each minute of flying there and mining it,
     * from where you are now. A spot that gets the whole amount is preferred to one that stops short.
     */
    function bestSpot(material, wanted) {
        // A ship with no cargo hold, such as a Wayfarer, has no mining time to give
        if (!(data.mining?.slotCapacity > 0)) return null;
        const key = `${material}|${wanted}`;
        const known = buyRates.get(key);
        if (known && serverNow() - known.at < 10) return known.found;
        const drones = fleetStats();
        const spares = sparedLasers();
        const spots = Object.values(data.asteroids).flatMap((asteroid) =>
            asteroid.deposits
                .filter((deposit) => deposit.material.replace(/ /g, '_') === material && deposit.mass >= MIN_MASS)
                .flatMap((deposit) => {
                    const way = supply(
                        {
                            ...deposit,
                            x: asteroid.x,
                            y: asteroid.y,
                            asteroidId: asteroid.id,
                            distance: distanceTo(asteroid),
                        },
                        wanted,
                        drones,
                        spares
                    );
                    if (!way) return [];
                    const whole = way.runs === 1 ? way.total : finishByHauling(way)?.seconds;
                    // Short of the whole, only what you have when mining stops counts
                    const seconds = whole ?? way.fly + way.stop.seconds;
                    const got = whole ? wanted : wanted * (way.stop.seconds / way.mine);
                    return seconds > 0 ? [{ way, seconds, got, whole: Boolean(whole), seenAt: asteroid.seenAt }] : [];
                })
        );
        const [found = null] = spots.sort((a, b) => b.whole - a.whole || b.got / b.seconds - a.got / a.seconds);
        buyRates.set(key, { at: serverNow(), found });
        return found;
    }

    /** Adds "C/min" and the asteroid's age under each buy order for ore or refined material */
    function showBuyRates() {
        const rows = document.querySelectorAll('.offer-book.market-buy button.offer-line');
        for (const row of rows) {
            const [, name, price, available] =
                /^Prepare sale of (.+?) at ([\d.,]+) credits.*?, ([\d.,]+) available/.exec(
                    row.getAttribute('aria-label') ?? ''
                ) ?? [];
            const plain = name?.toLowerCase().replace(/ ore$/, '').replace(/ /g, '_');
            const material = plain === 'ice' ? 'water' : plain;
            const wanted = figure(available ?? '');
            const spot =
                data.mining && LASER_ORES.concat('water').includes(material) && wanted > 0
                    ? bestSpot(material, wanted)
                    : null;
            let text = '';
            let title = '';
            let stale = false;
            if (spot) {
                const { way, seconds, got, whole } = spot;
                const each = figure(price);
                const age = lastSeen(spot.seenAt);
                stale = age.stale;
                const { x, y, quality } = way.deposit;
                // The age is in the tooltip. A mark, and the colour, say when it is old enough to doubt
                text = `${whole ? '' : 'part · '}${credits((got * each) / (seconds / 60))} C/min${stale ? ' ⚠' : ''}`;
                title = [
                    `Mining for this order: ${credits(got * each)} C for ${duration(seconds)}.`,
                    `Best spot seen: ${x}, ${y} at ${(quality * 100).toFixed(1)}%, from where you are now.`,
                    whole
                        ? way.runs === 1
                            ? 'Gets the whole amount in one go.'
                            : 'Includes going to unload and coming back when your hold fills.'
                        : `Mining stops when ${way.stop.reason}, so this is only ${amount(got)} of the ${amount(wanted)} m³.`,
                    ...(way.setup.fitted ? [] : ['You would need to fit your laser for it first.']),
                    `Asteroid last seen ${age.text}.${stale ? ` ${STALE_NOTE}` : ''}`,
                    'Before fees, fuel and refining time. Ore you already hold is not counted. Estimated by the tracker.',
                ].join('\n');
            }
            note(row, text, title, 'grid-column:1/-1;text-align:right;font-size:11px;white-space:nowrap;cursor:help');
            const added = row.querySelector(':scope > [data-orefarer-note]');
            if (added) added.style.color = stale ? '#ffd98a' : '#8b95a5';
        }
    }

    /** The better buy order for an ore: raw or refined, both per m³ of what it refines into */
    const bestOffer = (material) =>
        ['raw', 'refined']
            .map((kind) => ({ kind, price: priceOf(`${kind}:${material}`, 'buy') }))
            .filter((offer) => offer.price !== null)
            .sort((a, b) => b.price - a.price)[0] ?? null;

    /** The price on the side you value things at, or else the other one: { price, side }, or null */
    function anyPrice(key) {
        const sides = [ui.profitAt, ui.profitAt === 'buy' ? 'sell' : 'buy'];
        for (const side of sides) {
            const price = priceOf(key, side);
            if (price !== null) return { price, side };
        }
        return null;
    }

    // ---- What a new project pays, on the game's notice of it

    /** The open project at the spot a notice names, the newest if there are several */
    const projectAt = (x, y) =>
        (data.projects ?? [])
            .filter((project) => project.x === x && project.y === y && project.status === 'open')
            .sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0))[0];

    /** What one of a required item earns, as the game's tile has it, or null */
    function projectRate(project, item) {
        const listed = project.objectives?.find((objective) => objective.itemId === item)?.rate;
        if (listed !== undefined) return Number(listed);
        const reference = Number(project.referencePrices?.[item]);
        const times = project.payoutMultipliers?.[item] ?? project.payoutMultiplier ?? 1.1;
        return reference > 0 ? reference * times * (project.type === 'maintenance' ? 2 : 1) : null;
    }

    /** Refined material or finished items of yours, in your cargo and station storage */
    const heldGoods = (id, kind) =>
        [
            ...(data.mining?.slots ?? []).map((item) => ({ ...item, id: item.itemId })),
            ...Object.values(data.stations).flatMap((station) => station.storage ?? []),
        ]
            .filter((item) => item.id === id && item.kind === kind)
            .reduce((sum, item) => sum + item.amount, 0);

    const signedCredits = (value) => `${value > 0 ? '+' : value < 0 ? '−' : ''}${credits(Math.abs(value))} C`;

    /**
     * For each thing a project wants: how many, and the profit on delivering them, what it pays less what the goods
     * (or their materials) are worth. The figures behind it go in the tooltip.
     * @returns {{rows: object[], flight: ?string, detail: string[]}}
     */
    function projectNoticeText(project) {
        const two = (value) => value.toLocaleString(undefined, { maximumFractionDigits: 2 });
        const rows = [];
        const detail = [];
        for (const item of Object.keys(project.requirements ?? {}).slice(0, 4)) {
            const pays = projectRate(project, item);
            if (pays === null) continue;
            const kind = project.inputKinds?.[item] ?? (RECIPES[item] ? 'printed' : 'refined');
            const unit = kind === 'printed' ? '' : ' m³';
            const each = kind === 'printed' ? 'each' : 'per m³';
            const remaining = Number(
                project.remaining?.[item] ?? project.requirements[item] - (project.delivered?.[item] ?? 0)
            );
            const incoming = Number(project.incoming?.[item] ?? 0);
            let open = Math.max(0, remaining - incoming);
            if (item === 'uranium' && project.uraniumPilotLimit > 0) {
                open = Math.min(open, Math.max(0, project.uraniumPilotLimit - (project.pilotUraniumDelivered ?? 0)));
            }
            // The same comparison as on the project's own tiles
            const worth = projectProfit(kind, words(item), pays.toFixed(2), String(open));
            const gain = worth?.profit ?? null;
            const instead = gain === null ? null : pays - gain;
            const give = Math.min(open, heldGoods(item, kind));
            const against =
                instead === null
                    ? 'no price to compare with'
                    : kind === 'printed'
                      ? `its materials are worth ${two(instead)} C`
                      : anyPrice(`${kind}:${item}`)?.side === 'buy'
                        ? `buy orders pay ${two(instead)} C`
                        : `it is on sale for ${two(instead)} C`;
            const spot =
                kind === 'refined' && open > 0 && data.mining && LASER_ORES.concat('water').includes(item)
                    ? bestSpot(item, open)
                    : null;
            rows.push({
                verdict: gain === null ? '?' : gain > 0 ? '✓' : '✗',
                name: words(item),
                wanted: `${amount(open)}${unit}`,
                gain,
                total: gain === null ? null : gain * open,
                have: give > 0 ? `have ${amount(give)}${unit}` : '',
            });
            detail.push(
                `${words(item)}: pays ${two(pays)} C ${each}, ${against}` +
                    (gain === null ? '.' : `: ${signedCredits(gain)} ${each}.`) +
                    ` ${amount(open)}${unit} still wanted` +
                    (incoming > 0 ? `, ${amount(incoming)}${unit} more on the way` : '') +
                    (give > 0 ? `; you have ${amount(give)}${unit}, ${credits(give * pays)} C's worth to the project` : '') +
                    '.' +
                    (spot?.whole ? ` Mining it: ${duration(spot.seconds)} at ${spot.way.deposit.x}, ${spot.way.deposit.y}.` : '')
            );
        }
        rows.sort((a, b) => (b.gain > 0) - (a.gain > 0));
        const from = shipNow();
        const flight =
            rows.length && from && data.mining?.flightSeconds > 0 ? duration(travel(from, project).seconds) : null;
        return { rows, flight, detail };
    }

    /** The notice's figures as a small table: what is wanted, and the profit in green or red, lined up */
    function projectNoticeTable({ rows, flight }) {
        const colour = (value) => (value > 0 ? '#6fdc8c' : value < 0 ? '#ff8a80' : '');
        const cell = (text, style = '') => {
            const node = element('span', { textContent: text });
            node.style.cssText = style;
            return node;
        };
        const money = (value) =>
            cell(value === null ? '?' : signedCredits(value), `text-align:right;font-weight:600;color:${colour(value)}`);
        const grid = [];
        for (const row of rows) {
            grid.push(
                cell(`${row.verdict} ${row.name} ×${row.wanted}`),
                money(row.total),
                cell(row.have, 'opacity:.75')
            );
        }
        const worthIt = rows.filter((row) => row.total > 0);
        if (worthIt.length > 1) {
            grid.push(
                cell('Total', 'font-weight:600'),
                money(worthIt.reduce((sum, row) => sum + row.total, 0)),
                cell('')
            );
        }
        const table = element('div', {}, grid);
        table.style.cssText = 'display:grid;grid-template-columns:auto auto 1fr;column-gap:14px;row-gap:1px;';
        return element('div', {}, [table, ...(flight ? [cell(`Flight there ${flight}`, 'display:block;margin-top:3px;opacity:.75')] : [])]);
    }

    function showProjectNotices() {
        for (const copy of document.querySelectorAll('.level-notice-copy')) {
            const title = copy.querySelector(':scope > span')?.textContent ?? '';
            const [, x, y] = /\((-?\d+), (-?\d+)\)/.exec(copy.querySelector(':scope > strong')?.textContent ?? '') ?? [];
            const project = /new .*project/i.test(title) && x !== undefined ? projectAt(Number(x), Number(y)) : null;
            const found = project ? projectNoticeText(project) : { rows: [], flight: null, detail: [] };
            let node = copy.querySelector(':scope > [data-orefarer-note]');
            if (!found.rows.length) {
                node?.remove();
                continue;
            }
            if (!node) {
                node = copy.appendChild(element('div'));
                node.setAttribute('data-orefarer-note', '');
                // Spelled out, as the notice styles its own spans as headings
                node.style.cssText =
                    'margin-top:6px;font-size:12px;font-weight:400;letter-spacing:0;line-height:1.45;' +
                    'text-transform:none;color:var(--color-text-muted);cursor:help';
            }
            const tip = [
                'From the tracker. The profit on delivering all that is still wanted: what the project pays, less what ' +
                    'the goods (or their materials) are worth. ✓ green: deliver. ✗ red: keep or sell them. ? no price to go by.',
                'Total: the ones worth delivering.',
                '',
                ...found.detail,
                '',
                'Prices are the ones you value things at (⚙ Settings), or the other if there is none. Before fees ' +
                    'and fuel; others can deliver first.',
            ].join('\n');
            if (node.title !== tip) node.title = tip;
            // Rebuilt only when what it says changes
            const key = JSON.stringify([found.rows, found.flight]);
            if (node.dataset.key !== key) {
                node.dataset.key = key;
                node.replaceChildren(projectNoticeTable(found));
            }
        }
    }

    // ---------------------------------------------------------------- Map
    // Our own overview, drawn from what the tracker has seen, so it can zoom out as far as you like. It asks the
    // game for nothing.

    const ORE_COLOURS = {
        iron: '#d9775c', copper: '#e09a45', silicon: '#b8a98c', carbon: '#8a8f98', tin: '#a9c4d6',
        titanium: '#8fd6d0', nickel: '#a8c686', silver: '#e8edf5', gold: '#f2d154', uranium: '#9be24a', water: '#57a8ff',
    };
    const MAP_ZOOM = { least: 0.4, most: 40, grid: 6 }; // Pixels for one tile. Grid lines from 'grid' up
    let redrawMap = null; // Set while the Map tab is showing
    let panning = false;
    let mapPicked = null; // The tile last clicked on the Map tab

    function shape(tag, attributes, title, text) {
        const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
        for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
        if (title) {
            const tip = document.createElementNS('http://www.w3.org/2000/svg', 'title');
            tip.textContent = title;
            node.append(tip);
        }
        if (text) node.append(text);
        return node;
    }

    /** What to draw for one asteroid: the chosen material if it has it, or its best one */
    function asteroidMark(asteroid, material) {
        const deposits = asteroid.deposits.filter(
            (deposit) => deposit.mass >= MIN_MASS && (!material || deposit.material === material)
        );
        if (!deposits.length) return null;
        const best = deposits.reduce((a, b) => (b.quality > a.quality ? b : a));
        const lines = asteroid.deposits
            .filter((deposit) => deposit.mass >= MIN_MASS)
            .map((d) => `${words(d.material)} ${(d.quality * 100).toFixed(1)}%, ${Math.round(d.mass).toLocaleString()} m³`);
        return {
            colour: ORE_COLOURS[best.material] ?? '#c9a7ff',
            quality: best.quality,
            title: [`Asteroid (${asteroid.x}, ${asteroid.y})`, ...lines, `Seen ${duration(serverNow() - asteroid.seenAt)} ago`]
                .join('\n'),
        };
    }

    /** Everything the tracker knows about one tile, as lines of text */
    function describeTile({ x, y }) {
        const here = (point) => point.x === x && point.y === y;
        const away = distanceTo({ x, y });
        const lines = [`(${x}, ${y})${away === null ? '' : `, ${away.toFixed(1)} from you`}`];
        for (const station of Object.values(data.stations).filter(here)) {
            const services = (station.machines ?? []).map((machine) => SERVICES[machine] ?? words(machine));
            lines.push(
                `Station: ${station.name ?? 'name not seen'}` +
                    (services.length ? ` · ${services.join(', ')}` : '') +
                    (station.specialty ? ` (${words(station.specialty)})` : '')
            );
        }
        for (const spot of (data.hotspots ?? []).filter(here)) lines.push(`${words(spot.materialId)} hotspot`);
        const asteroid = Object.values(data.asteroids).find(here);
        for (const deposit of (asteroid?.deposits ?? []).filter((d) => d.mass >= MIN_MASS)) {
            lines.push(
                `${words(deposit.material)}: ${(deposit.quality * 100).toFixed(1)}%, ` +
                    `${Math.round(deposit.mass).toLocaleString()} m³`
            );
        }
        if (asteroid) {
            const by = asteroid.seenBy ? ` by ${asteroid.seenBy} (shared map)` : '';
            lines.push(`Asteroid seen ${duration(serverNow() - asteroid.seenAt)} ago${by}`);
        }
        if (lines.length === 1) lines.push('Nothing the tracker has seen here.');
        return lines;
    }

    function mapContent() {
        const ship = () => shipNow() ?? data.mining?.home ?? { x: 0, y: 0 };
        const width = Math.max(300, (view.body.clientWidth || 500) - 4);
        const height = Math.max(260, (ui.height ?? 420) - 90);
        const picture = shape('svg', { width, height });
        picture.style.cssText = 'display:block;background:#0e1116;border:1px solid #2b313b;cursor:grab;touch-action:none';
        let zoom = Math.min(MAP_ZOOM.most, Math.max(MAP_ZOOM.least, ui.mapZoom));
        let centre = ui.mapCentre ?? ship();
        const picked = element('div', { className: 'card' });
        const showPicked = () => {
            picked.hidden = !mapPicked;
            if (mapPicked) picked.replaceChildren(...describeTile(mapPicked).map((text) => element('div', { textContent: text })));
        };

        // Map y runs up, screen y down
        const draw = () => {
            const [w, h] = [width / zoom, height / zoom];
            picture.setAttribute('viewBox', `${centre.x - w / 2} ${-centre.y - h / 2} ${w} ${h}`);
            const px = (pixels) => pixels / zoom; // A size on screen, in tiles
            const near = (p) => Math.abs(p.x - centre.x) < w / 2 + 5 && Math.abs(p.y - centre.y) < h / 2 + 5;
            const marks = [];

            if (zoom >= MAP_ZOOM.grid) {
                // Tiles are centred on whole numbers, so their sides are half way between
                const [left, right] = [centre.x - w / 2, centre.x + w / 2];
                const [top, bottom] = [-centre.y - h / 2, -centre.y + h / 2];
                let lines = '';
                for (let x = Math.ceil(left - 0.5) + 0.5; x <= right; x++) lines += `M${x} ${top}V${bottom}`;
                for (let y = Math.ceil(top - 0.5) + 0.5; y <= bottom; y++) lines += `M${left} ${y}H${right}`;
                marks.push(
                    shape('path', {
                        d: lines, fill: 'none', stroke: '#232a34', 'stroke-width': '1',
                        'vector-effect': 'non-scaling-stroke', 'data-grid': '',
                    })
                );
            }
            if (data.position) {
                const from = ship();
                marks.push(
                    shape('path', {
                        d: reachOutline(from, FLIGHT_LIMIT[data.mining?.shipTier] ?? 50),
                        transform: `translate(${from.x} ${-from.y})`,
                        fill: 'none',
                        stroke: '#6fc3ff',
                        'stroke-width': '1',
                        'stroke-dasharray': '6 4',
                        'vector-effect': 'non-scaling-stroke',
                    })
                );
            }
            for (const asteroid of Object.values(data.asteroids).filter(near)) {
                const mark = asteroidMark(asteroid, ui.mapMaterial);
                if (!mark) continue;
                marks.push(
                    shape('circle', {
                        cx: asteroid.x,
                        cy: -asteroid.y,
                        r: px(Math.max(2, Math.min(6, zoom * 0.4))),
                        fill: mark.colour,
                        // For one material, the richer the deposit the more solid the dot
                        'fill-opacity': ui.mapMaterial ? 0.25 + 0.75 * mark.quality : 0.9,
                    }, mark.title)
                );
            }
            for (const station of Object.values(data.stations)) {
                if (station.x === undefined || !near(station)) continue;
                const side = px(7);
                marks.push(
                    shape('rect', {
                        x: station.x - side / 2,
                        y: -station.y - side / 2,
                        width: side,
                        height: side,
                        fill: 'none',
                        stroke: '#f0f3f7',
                        'stroke-width': '1.5',
                        'vector-effect': 'non-scaling-stroke',
                        'pointer-events': 'all',
                    }, `${station.name ?? 'Station'} (${station.x}, ${station.y})`)
                );
            }
            for (const spot of (data.hotspots ?? []).filter(near)) {
                if (ui.mapMaterial && spot.materialId !== ui.mapMaterial) continue;
                const colour = ORE_COLOURS[spot.materialId] ?? '#c9a7ff';
                marks.push(
                    shape('circle', {
                        cx: spot.x,
                        cy: -spot.y,
                        r: px(10),
                        fill: colour,
                        'fill-opacity': 0.18,
                        stroke: colour,
                        'stroke-width': '1',
                        'vector-effect': 'non-scaling-stroke',
                    }, `${words(spot.materialId)} hotspot (${spot.x}, ${spot.y})`),
                    shape(
                        'text',
                        { x: spot.x, y: -spot.y - px(12), fill: colour, 'font-size': px(10), 'text-anchor': 'middle' },
                        null,
                        words(spot.materialId)
                    )
                );
            }
            const to = destination();
            if (to) {
                marks.push(
                    shape('circle', {
                        cx: to.x, cy: -to.y, r: px(8), fill: 'none', stroke: '#7dffc4', 'stroke-width': '2',
                        'vector-effect': 'non-scaling-stroke', 'pointer-events': 'all',
                    }, `Flying to (${to.x}, ${to.y})`)
                );
            }
            if (data.position) {
                const at = ship();
                marks.push(
                    shape('circle', {
                        cx: at.x, cy: -at.y, r: px(5), fill: '#ffd54a', stroke: '#000', 'stroke-width': '1',
                        'vector-effect': 'non-scaling-stroke',
                    }, `Your ship (${+at.x.toFixed(1)}, ${+at.y.toFixed(1)})`)
                );
            }
            if (mapPicked) {
                marks.push(
                    shape('rect', {
                        x: mapPicked.x - px(8), y: -mapPicked.y - px(8), width: px(16), height: px(16),
                        fill: 'none', stroke: '#ffd54a', 'stroke-width': '2', 'vector-effect': 'non-scaling-stroke',
                    })
                );
            }
            picture.replaceChildren(...marks);
        };

        /** The thing drawn closest to a click, if it is within a few pixels, or else the tile clicked */
        const pickedAt = (at) => {
            const things = [...Object.values(data.stations), ...(data.hotspots ?? []), ...Object.values(data.asteroids)];
            let best = null;
            for (const thing of things) {
                const pixels = Math.hypot(thing.x - at.x, thing.y - at.y) * zoom;
                if (pixels <= 9 && (!best || pixels < best.pixels)) best = { pixels, x: thing.x, y: thing.y };
            }
            return best ? { x: best.x, y: best.y } : { x: Math.round(at.x), y: Math.round(at.y) };
        };

        /** The tile under a pointer event */
        const tileAt = (event) => {
            const box = picture.getBoundingClientRect();
            return {
                x: centre.x + (event.clientX - box.left - box.width / 2) / zoom,
                y: centre.y - (event.clientY - box.top - box.height / 2) / zoom,
            };
        };
        const remember = () => {
            Object.assign(ui, { mapZoom: zoom, mapCentre: centre });
            save(UI_KEY, ui);
        };
        const zoomBy = (factor, at = centre) => {
            const next = Math.min(MAP_ZOOM.most, Math.max(MAP_ZOOM.least, zoom * factor));
            // Keeps the spot under the pointer where it is
            centre = { x: at.x + ((centre.x - at.x) * zoom) / next, y: at.y + ((centre.y - at.y) * zoom) / next };
            zoom = next;
            remember();
            draw();
        };
        picture.addEventListener('wheel', (event) => {
            event.preventDefault();
            event.stopPropagation();
            zoomBy(Math.exp(-event.deltaY * 0.002), tileAt(event));
        });
        picture.addEventListener('pointerdown', (down) => {
            if (down.button !== 0) return;
            down.preventDefault();
            panning = true;
            const start = { x: down.clientX, y: down.clientY, centre };
            let moved = false;
            const move = (event) => {
                const [dx, dy] = [event.clientX - start.x, event.clientY - start.y];
                if (!moved && Math.hypot(dx, dy) < 5) return;
                moved = true;
                centre = { x: start.centre.x - dx / zoom, y: start.centre.y + dy / zoom };
                draw();
            };
            const up = (event) => {
                window.removeEventListener('pointermove', move);
                window.removeEventListener('pointerup', up);
                panning = false;
                if (moved) return remember();
                // A click picks what is there: described below, and outlined on the game's map
                const tile = pickedAt(tileAt(event));
                mapPicked = mapPicked?.x === tile.x && mapPicked?.y === tile.y ? null : tile;
                setTarget(mapPicked);
                showPicked();
                draw();
            };
            window.addEventListener('pointermove', move);
            window.addEventListener('pointerup', up);
        });

        const press = (textContent, title, onClick) => {
            const node = element('button', { type: 'button', textContent, title });
            node.addEventListener('click', onClick);
            return node;
        };
        const material = element(
            'select',
            { title: 'Show only asteroids and hotspots with one material' },
            [['', 'All materials'], ...Object.keys(ORE_COLOURS).map((id) => [id, words(id)])].map(([value, textContent]) =>
                element('option', { value, textContent })
            )
        );
        material.value = ui.mapMaterial;
        material.addEventListener('change', () => setUi({ mapMaterial: material.value }));

        redrawMap = () => {
            if (ui.mapCentre === null) centre = ship();
            draw();
        };
        draw();
        showPicked();
        return [
            element('div', { className: 'build' }, [
                press('+', 'Zoom in', () => zoomBy(1.5)),
                press('−', 'Zoom out', () => zoomBy(1 / 1.5)),
                press('My ship', 'Centre on your ship, and keep following it', () => setUi({ mapCentre: null })),
                material,
            ]),
            picture,
            picked,
            element('div', {
                className: 'muted small',
                textContent: 'Yellow: you · green ring: destination · square: station · large circle: hotspot · dot: asteroid',
                title:
                    'Scroll to zoom, drag to move, click to see what is there and outline it on the game map. A dot takes the colour of ' +
                    'its best material. The dashed line is how far one flight reaches. Only what the tracker has seen is drawn.',
            }),
        ];
    }

    // ---------------------------------------------------------------- Panel

    const STYLE = `
        .panel { position: fixed; z-index: 2147483646; width: 610px; max-width: 95vw; background: #15181d; color: #dde3ea;
            border: 1px solid #4a5260; border-radius: 6px; font: 12px/1.4 sans-serif; box-shadow: 0 4px 16px #0008; }
        .bar { display: flex; gap: 4px; align-items: center; padding: 4px 6px; cursor: move; user-select: none; }
        .title { flex: 1; font-weight: bold; }
        button, input, select { font: inherit; color: inherit; background: #242a33; border: 1px solid #4a5260;
            border-radius: 4px; padding: 2px 8px; }
        button { cursor: pointer; }
        button.active { background: #3b5b88; }
        .filters { display: flex; gap: 4px; padding: 4px 6px; }
        .filters input { flex: 1; min-width: 0; }
        /* Tabs run down the side, so adding one never pushes anything onto another line */
        .panel.collapsed { width: max-content; }
        .build { display: flex; gap: 4px; align-items: flex-start; margin: 6px 0; }
        .picker { flex: 1; min-width: 0; }
        .picker input { width: 100%; box-sizing: border-box; }
        .options { max-height: 220px; overflow: auto; border: 1px solid #4a5260; border-radius: 4px; padding: 2px 6px; }
        .option { cursor: pointer; padding: 1px 4px; border-radius: 3px; }
        .option:hover, .option.on { background: #3b5b88; }
        .grip { position: absolute; right: 1px; bottom: 0; font-size: 10px; line-height: 12px; color: #6b7585;
            cursor: nwse-resize; user-select: none; touch-action: none; }
        .collapsed .title { margin-right: 24px; }
        .main { display: flex; border-top: 1px solid #2b313b; }
        .nav { display: flex; flex-direction: column; gap: 4px; padding: 6px; border-right: 1px solid #2b313b; }
        .nav button { text-align: left; }
        .content { flex: 1; min-width: 0; padding-left: 6px; }
        .body { max-height: 50vh; overflow: auto; padding: 0 6px 6px; }
        table { width: 100%; border-collapse: collapse; }
        th, td { text-align: left; padding: 2px 6px 2px 0; border-bottom: 1px solid #2b313b; }
        /* A narrow panel scrolls tables sideways rather than breaking their lines. Detail rows still wrap */
        th, td { white-space: nowrap; }
        th { user-select: none; } /* Shift-clicking a heading would otherwise select text */
        td[colspan] { white-space: normal; }
        /* Column headings stay put while their table scrolls. A shadow, as collapsed borders do not move with them */
        th { position: sticky; top: 0; background: #15181d; box-shadow: 0 1px 0 #2b313b; }
        h4 { margin: 8px 0 2px; }
        .small { font-size: 11px; }
        .cards { display: flex; gap: 6px; margin: 6px 0; }
        .card { flex: 1; background: #1c2129; border: 1px solid #2b313b; border-radius: 6px; padding: 4px 8px; }
        .loss { color: #e58b8b; }
        .figure { font-size: 15px; font-weight: bold; }
        .ship { margin: 6px 0; }
        .inventory { font-variant-numeric: tabular-nums; }
        .inventory th:not(:first-child), .number { text-align: right; }
        .inventory th:first-child, .inventory td:first-child { padding-left: 6px; }
        .inventory th:last-child, .inventory td:last-child { padding-right: 6px; }
        .inventory tr.item:hover td { background: #1f252e; }
        .inventory tr.item td:first-child { padding-left: 18px; }
        .inventory tr.where td:first-child { padding-left: 34px; }
        .inventory tr.group td { background: #222a36; font-weight: bold; cursor: pointer; padding-top: 4px; padding-bottom: 4px; }
        .inventory td.detail { padding-left: 30px; }
        .explained { text-decoration: underline dotted; cursor: help; }
        table.plain { width: auto; }
        .plain th, .plain td { padding-right: 16px; }
        .plain .explained { text-decoration: none; }
        .plain .spot { color: #8ab4f8; cursor: pointer; }
        .plain tr.joined td { border-bottom: 0; }
        .card { display: inline-block; margin: 2px 0 6px; padding: 6px 12px; background: #1d222b; border: 1px solid #2b313b; border-radius: 6px; }
        .card table { width: auto; }
        .card th, .card td { position: static; padding: 2px 20px 2px 0; border: 0; box-shadow: none; background: none; }
        .card th { border-bottom: 1px solid #39414f; }
        .card td:first-child { color: #9aa3ae; }
        .card tr.lead td { font-weight: bold; }
        .card ul { margin: 2px 0; padding-left: 18px; }
        .status { padding: 2px 6px 4px; border-bottom: 1px solid #2b313b; }
        .muted { color: #8d98a6; font-weight: normal; }
        .ready { color: #6fdc8c; font-weight: bold; }
        .stale { color: #ffd98a; }
        ol { margin: 4px 0; padding-left: 20px; }
        .outline { position: fixed; z-index: 2147483645; box-sizing: border-box; border: 4px solid #ffd54a;
            pointer-events: none; }
        [hidden] { display: none !important; }
    `;

    let view = null; // Panel elements, once the page is ready
    let shownSignature = '';
    let timers = []; // Functions that refresh a time on screen

    function element(tag, properties = {}, children = []) {
        const node = Object.assign(document.createElement(tag), properties);
        node.append(...children);
        return node;
    }

    function words(id) {
        const [, kind, tier, model] = /^(drone_bay|engine)_t(\d)_(\d)$/.exec(id) ?? [];
        if (kind) return `T${tier} ${kind === 'engine' ? 'Engine' : 'Drone Bay'} ${model}`;
        if (NAMES[id]) return NAMES[id];
        if (HULLS[id]) return HULLS[id][2];
        if (DRONES[id]) return DRONES[id].name;
        const titled = (text) => text.replace(/_/g, ' ').replace(/\b[a-z]/g, (letter) => letter.toUpperCase());
        // As the game names them: blueprint_<model>[__<specialisation>] is "<Specialisation> <Model> Blueprint"
        const [, design, focus] = /^blueprint_(.+?)(?:__(.+))?$/.exec(id ?? '') ?? [];
        if (design) {
            const special = (kind) =>
                ({ ore_silo: 'Ore Silo', industrial_warehouse: 'Refined Materials Depot', water: 'Ice' })[kind] ??
                (kind.startsWith('fuelless_') ? `${special(kind.slice(9))} Fuelless` : titled(kind));
            return `${focus ? `${special(focus)} ` : ''}${words(design)} Blueprint`;
        }
        const [, base, level] = /^(.+)_t(\d)$/.exec(id) ?? [];
        if (base) return `T${level} ${titled(base.replace(/^drone_design/, 'shuttle_design'))}`;
        return titled(String(id ?? 'unknown'));
    }

    function duration(seconds) {
        const total = Math.max(0, Math.floor(seconds));
        const days = Math.floor(total / 86400);
        const hours = Math.floor((total % 86400) / 3600);
        const minutes = Math.floor((total % 3600) / 60);
        if (days) return `${days}d ${hours}h`;
        if (hours) return `${hours}h ${minutes}m`;
        return minutes ? `${minutes}m ${total % 60}s` : `${total}s`;
    }

    /** A node whose text is recalculated every second */
    function timed(tag, update) {
        const node = element(tag);
        const refresh = () => update(node);
        refresh();
        timers.push(refresh);
        return node;
    }

    /** How long ago, and who saw it if it came from the shared map */
    function sharedAge(entry) {
        const cell = ageCell(entry.seenAt);
        if (entry.seenBy) {
            cell.className = 'explained';
            cell.title = `Seen by ${entry.seenBy}, from the shared map.`;
        }
        return cell;
    }

    const ageCell = (at) =>
        timed('span', (node) => {
            node.textContent = at ? `${duration(serverNow() - at)} ago` : 'never';
        });

    function table(headings, rows) {
        const head = element(
            'tr',
            {},
            headings.map((heading) => {
                const [textContent, title, onClick] = [].concat(heading);
                if (!title) return element('th', {}, [textContent]);
                const label = element('span', { className: 'explained', title, textContent });
                if (onClick) {
                    label.style.cursor = 'pointer';
                    label.addEventListener('click', onClick);
                }
                return element('th', {}, [label]);
            })
        );
        return element('table', {}, [head, ...rows]);
    }

    const row = (cells) =>
        element(
            'tr',
            {},
            cells.map((cell) => element('td', {}, [cell]))
        );

    /** A tick box that shows or hides one kind of the game's pop-ups */
    function noticeSetting(kind, label) {
        const box = element('input', { type: 'checkbox', checked: !ui.hiddenNotices.includes(kind) });
        box.addEventListener('change', () => {
            const others = ui.hiddenNotices.filter((other) => other !== kind);
            setUi({ hiddenNotices: box.checked ? others : [...others, kind] });
            filterNotices();
        });
        const title = `Untick to hide the game's "${label}" pop-up. It is only hidden on screen: nothing is dismissed.`;
        return element('div', {}, [element('label', { title }, [box, ` ${label}`])]);
    }

    /** How many lanes the amounts above are split across */
    function laneChoice() {
        const title =
            'With 1, the whole of what you can make is filled in. With more, it is divided by the lanes that have no ' +
            'job of yours at that facility. A job waiting for a lane counts as filling one.';
        const count = element(
            'select',
            { title },
            Array.from({ length: 10 }, (_, index) =>
                element('option', { value: String(index + 1), textContent: String(index + 1) })
            )
        );
        count.value = String(ui.lanes);
        count.addEventListener('change', () => setUi({ lanes: Number(count.value) }));
        return element('label', { title }, ['Lanes to use ', count]);
    }

    /** The shared asteroid map: off, or a server and your key for it */
    function mapSettings() {
        const field = (key, label, type, placeholder, title) => {
            const input = element('input', { type, value: ui[key] ?? '', placeholder, title });
            input.style.width = '22em';
            input.addEventListener('change', () => {
                setUi({ [key]: input.value.trim() });
                syncMap();
            });
            return element('div', {}, [element('label', { title }, [`${label} `, input])]);
        };
        const box = element('input', { type: 'checkbox', checked: ui.mapShare });
        box.addEventListener('change', () => {
            setUi({ mapShare: box.checked });
            syncMap();
        });
        // Kept up to date each second, as syncing does not redraw the tab
        const status = timed('p', (node) => {
            node.className = 'muted small';
            node.textContent = !ui.mapShare
                ? 'Off.'
                : !sharing()
                  ? 'Needs your key.'
                  : mapStatus.error
                    ? `Not working: ${mapStatus.error}.`
                    : mapStatus.at
                      ? `Last checked ${duration(serverNow() - mapStatus.at)} ago. This session: ${mapStatus.sent} sent, ` +
                        `${mapStatus.received} received.`
                      : 'Connecting…';
        });
        return [
            element('h4', { textContent: 'Shared asteroid map' }),
            element('div', {}, [
                element(
                    'label',
                    {
                        title:
                            'Sends the asteroids you see to the shared map, and adds the ones others have seen ' +
                            'to your Asteroids and Map tabs. Only the tile, its deposits and when it was seen are sent, with ' +
                            "the game's station and hotspot lists, which every player gets alike: never your position, route, " +
                            'cargo or anything else. Nothing goes to the game.',
                    },
                    [box, ' Share asteroids on the shared map']
                ),
            ]),
            element('div', {}, [
                element('a', {
                    href: MAP_SERVER,
                    target: '_blank',
                    rel: 'noopener noreferrer',
                    textContent: 'Open the shared map',
                    title:
                        'Anyone can look. Finds show there 12 hours after they are made; a member key or a trial code ' +
                        'shows them live.',
                }),
            ]),
            field('mapKey', 'Your key', 'password', '', 'Your own member key for the shared map. Ask Celasha for one, and keep it to yourself'),
            status,
        ];
    }

    function settingsContent() {
        const setting = (key, label, explanation) => {
            const box = element('input', { type: 'checkbox', checked: ui[key] });
            box.addEventListener('change', () => setUi({ [key]: box.checked }));
            return element('div', {}, [element('label', { title: explanation }, [box, ` ${label}`])]);
        };
        const prices = priceChoice();
        const markets = marketChoice();
        return [
            element('h4', { textContent: 'Travel' }),
            setting(
                'planSlingshots',
                'Plan trips by slingshot',
                'Off: Craft, Now and project notices reckon every trip flying straight, and show what a slingshot ' +
                    'would save beside it. On: where one is at least a fifth quicker and saves a minute or more, and you ' +
                    'have a silver coin, trips are reckoned by slingshot. The Asteroids tab always shows both.'
            ),
            element('h4', { textContent: 'Now tab' }),
            setting(
                'nowIdle',
                'Show idle facilities',
                'Lists, under Could be doing, each refinery, printer and fabricator with nothing of yours running, ' +
                    'at stations where you have had a job. As of your last visit there.'
            ),
            ...mapSettings(),
            element('h4', { textContent: 'Prices' }),
            element('label', { title: prices.title }, ['Value things ', prices]),
            element('div', {}, [element('label', { title: markets.title }, ['Prices from ', markets])]),
            element('h4', { textContent: 'Craft tab: what counts as yours' }),
            setting(
                'countReady',
                'Count market goods ready to collect',
                'Includes them in Have, so they are not reported as short. ' +
                    "Only markets you have opened are known, as of your last visit."
            ),
            setting(
                'countListed',
                'Count goods listed for sale',
                'Includes your unsold listings in Have, for when you use the market as storage. ' +
                    'You would need to cancel the order to use them. Only markets you have opened are known.'
            ),
            element('h4', { textContent: 'Asteroids tab' }),
            setting(
                'showAlloys',
                'Show alloy deposits',
                'Adds a row wherever an asteroid has both metals of an alloy. No alloy laser is needed to see them.'
            ),
            element('h4', { textContent: 'Map' }),
            setting(
                'showHotspots',
                'Name the hotspots',
                'Writes the material on each hotspot the game has sent, over the map.'
            ),
            ...(sharing()
                ? [
                      setting(
                          'showShared',
                          'Ring asteroids others found',
                          'A dashed ring, in the colour of its best material, on each asteroid another member reported ' +
                              'to the shared map that the game is not showing you. Fainter the older the report. ' +
                              "Hover the tile for what it holds and who saw it. Clicks go to the game's map as usual."
                      ),
                  ]
                : []),
            setting(
                'showDestination',
                'Glow on where you are flying to',
                'A soft pulse on your destination while you are in flight, at any zoom and whatever tile is selected.'
            ),
            setting(
                'showRange',
                'Outline how far one flight can go',
                'A dashed line around the tiles one flight can reach from your ship: beyond it the game says Too far. ' +
                    'It moves with you as you fly. Pan or zoom out to see it.'
            ),
            element('h4', { textContent: 'Mining' }),
            setting(
                'warnLaser',
                'Warn when your laser cannot mine where you are flying',
                'Only when no fitted laser can mine anything on that asteroid. Names what your craft log is short of or your daily tasks want there, or else its main ore. Only asteroids you saw in the 12 hours before setting off.'
            ),
            setting(
                'hideTimeUntilFull',
                "Hide the game's time until full while drones are carrying",
                'Only while your launched drones are carrying what you mine, so the tracker has a better figure to show. ' +
                    "The game's figure does not count them."
            ),
            element('h4', { textContent: 'Pop-up notices for finished station jobs' }),
            ...JOB_NOTICES.map(([kind, label]) => noticeSetting(kind, label)),
            element('h4', { textContent: 'Other pop-up notices' }),
            ...OTHER_NOTICES.map(([kind, label]) => noticeSetting(kind, label)),
            element('h4', { textContent: 'Game dialogs' }),
            setting(
                'autoMax',
                'Fill in amounts in the refine, print and fabricate dialogs',
                "Fills the refine dialog when it opens, and adds time buttons under it that type in the ore for a job " +
                    'of that length. Adds a button to print and fabricate that types in the quantity. It never queues or submits. This operates the game, so it goes beyond a read-only script: use it at your own risk.'
            ),
            laneChoice(),
            element('p', { className: 'muted small', textContent: `Orefarer Tracker ${VERSION}` }),
        ];
    }

    // ---------------------------------------------------------------- Now: what wants doing

    const SOON = 3600; // Seconds within which something about to stop your mining is worth saying

    // The game's own daily tasks, in short. %n is the target, %m the material
    const TASKS = {
        mine: 'Mine %n m³ of %m',
        refine: 'Refine %n m³ of %m and collect it',
        alloy: 'Produce and collect %n m³ of %m',
        liquid_fuel: 'Produce and collect %n m³ of %m',
        print: 'Print and collect %n components',
        buy_order: 'Post buy orders for %n m³ of refined materials',
        buy_ore: 'Post buy orders for %n m³ of ore yield',
        sell_ore: 'Post sell orders for %n m³ of %m yield',
        sell_printed: 'Post a sell order for a printed component',
        slingshot: 'Complete a slingshot trip',
        asteroids: 'Discover %n asteroids',
        asteroid_ages: 'Scan the ages of %n asteroids',
        coordinates: 'Survey %n new or outdated coordinates',
        stations: 'Dock at %n different stations',
        drone: 'Deliver %n m³ of ore by drone',
        porter: 'Ship %n m³ with a Porter or Boomerang',
        boomerang: 'Deliver %n m³ to a project with a Boomerang',
        project: 'Contribute %n m³ to communal projects',
        contract: 'Complete %n Directorate contracts',
        chat: 'Send a chat message',
    };

    const taskText = ({ type, target, materialId }) =>
        (TASKS[type] ?? words(type ?? 'task'))
            .replace('%n', Number(target).toLocaleString())
            .replace('%m', materialId ? words(materialId) : 'material');

    // Why the game says a drone is waiting, other than for a full load
    const STUCK = { fuel: 'no fuel', ore: 'nothing for it to carry', range: 'too far', storage: 'storage is full' };

    const NOW_GROUPS = [
        ['needs', 'Needs you', 'Something has stopped, or will within the hour.'],
        ['collect', 'Ready to collect', 'Finished and waiting for you.'],
        ['underway', 'Under way', 'Queued already. Nothing to do until it finishes.'],
        ['could', 'Could be doing', 'Nothing is wrong: daily tasks still open, and machines with no work if Settings shows them.'],
    ];

    /**
     * Everything that wants doing, from what the tracker last saw.
     * @returns {{group: string, what: string, title?: string, station?: object, point?: object, seen?: number}[]}
     */
    function nowItems() {
        const items = [];
        const mining = data.mining;
        const now = serverNow();
        const here = data.position && !destination() ? data.position : null;

        if (mining?.paused) {
            items.push({
                group: 'needs',
                what: 'Mining has stopped: no room in your hold',
                title: 'It does not start again by itself. Make room, then start mining.',
                point: here,
            });
        }
        const stuck = (mining?.drones ?? []).filter(
            (drone) => drone.enabled && drone.state === 'docked' && drone.waitReason && drone.waitReason !== 'cargo'
        );
        for (const reason of new Set(stuck.map((drone) => drone.waitReason))) {
            const count = stuck.filter((drone) => drone.waitReason === reason).length;
            items.push({
                group: 'needs',
                what: `${count} drone${count > 1 ? 's are' : ' is'} not leaving: ${STUCK[reason] ?? reason}`,
                point: here,
            });
        }
        for (const cause of (mining && miningOutlook()?.causes) || []) {
            if (!(cause.stops > 0 && cause.stops < SOON)) continue;
            // Worked out again every second, as the tab is not rebuilt just because the time changed
            const latest = () => miningOutlook()?.causes.find((entry) => entry.name === cause.name) ?? null;
            items.push({
                group: 'needs',
                what: `${cause.name} in `,
                key: cause.name, // The time changes every second, which is no reason to rebuild
                live: () => {
                    const current = latest();
                    return current ? `~${duration(Math.max(0, current.stops))}` : '—';
                },
                liveTitle: () => {
                    const current = latest();
                    return current
                        ? `${current.detail}. Mining stops then and does not start again by itself.`
                        : 'No longer expected. It will go from this list when the tab next updates.';
                },
                point: here,
            });
        }

        const jobs = Object.values(data.jobs);
        for (const [id, station] of Object.entries(data.stations)) {
            const mine = jobs.filter((job) => job.stationId === id);
            const done = mine.filter((job) => job.completesAt !== null && job.completesAt <= now);
            if (done.length) {
                const named = [...new Set(done.map((job) => words(job.itemId)))];
                items.push({
                    group: 'collect',
                    what: `${done.length} finished job${done.length > 1 ? 's' : ''}: ${named.join(', ')}`,
                    station,
                    seen: station.checkedAt,
                });
            }
            if (station.ready?.length) {
                const named = [...new Set(station.ready.map((item) => words(item.id)))];
                items.push({
                    group: 'collect',
                    what: `Market deliveries: ${named.join(', ')}`,
                    station,
                    seen: station.marketAt,
                });
            }
            // Idle is only claimed where you work, and where every job the game counts is on record
            if (!ui.nowIdle || !station.used || !station.checkedAt || station.jobCount > mine.length) continue;
            for (const machine of station.machines ?? []) {
                const service = SERVICES[machine];
                if (!service) continue;
                const busy = mine.some(
                    (job) => job.kind === service.toLowerCase() && !(job.completesAt !== null && job.completesAt <= now)
                );
                if (busy) continue;
                items.push({
                    group: 'could',
                    what: `${service}: nothing of yours running`,
                    title: 'As of your last visit. Jobs you started since would not be known here.',
                    station,
                    seen: station.checkedAt,
                });
            }
        }

        if (data.daily?.resetsAt > now) {
            for (const task of data.daily.tasks) {
                if (!(task.progress < task.target)) continue;
                const what = `Daily: ${taskText(task)} (${+Number(task.progress).toFixed(1)}/${task.target})`;
                const refine = () =>
                    refineTask(words(task.materialId), task.target - task.progress, null, null);
                const state = task.type === 'refine' && task.materialId ? refine().state : null;
                const selling =
                    task.type === 'sell_ore' && task.materialId
                        ? sellPlan(task.materialId.replace(/ /g, '_'), task.target - task.progress)
                        : null;
                items.push({
                    group: state === 'collect' ? 'collect' : state === 'queued' ? 'underway' : 'could',
                    what,
                    live: state ? () => refine().text : null,
                    ...(selling?.text && { what: `${what} · ${selling.text}`, title: selling.lines.join('\n') }),
                });
            }
        }
        return items;
    }

    function nowContent() {
        const items = nowItems();
        const content = [];
        for (const [group, heading, title] of NOW_GROUPS) {
            const listed = items.filter((item) => item.group === group);
            if (!listed.length) continue;
            const rows = listed.map((item) => {
                const point = item.station?.x !== undefined ? item.station : item.point;
                const distance = point ? distanceTo(point) : null;
                const where = point
                    ? element('span', {}, [item.station?.name ? `${item.station.name} ` : '', coordinates(point)])
                    : '';
                const titled = !item.live && item.title;
                const what = titled
                    ? element('span', { className: 'explained', textContent: item.what, title: item.title })
                    : null;
                linkSpot(what); // A sell task says where to dig
                return row([
                    item.live
                        ? timed('span', (node) => {
                              node.textContent = item.what + item.live();
                              if (item.liveTitle) {
                                  node.className = 'explained';
                                  node.title = item.liveTitle();
                              }
                          })
                        : what ?? item.what,
                    where,
                    distance > 0 ? duration(travel(data.position, point).seconds) : distance === 0 ? 'here' : '',
                    item.seen ? ageCell(item.seen) : '',
                ]);
            });
            content.push(
                element('h4', {}, [element('span', { className: 'explained', textContent: heading, title })]),
                table(['What', 'Where', ['Flight', 'From where you are now'], ['Seen', 'How old this is']], rows)
            );
        }
        if (data.daily?.resetsAt > serverNow()) {
            content.push(
                timed('p', (node) => {
                    node.className = 'muted';
                    node.textContent = `Daily tasks reset in ${duration(Math.max(0, data.daily.resetsAt - serverNow()))}.`;
                })
            );
        }
        return content.length ? content : [element('p', { textContent: 'Nothing needs you.' })];
    }

    function productionContent() {
        const jobs = Object.values(data.jobs);
        const ships = (data.mining?.ships ?? []).filter(underConstruction);
        const shipyard = ships.length
            ? [
                  element('h4', { textContent: 'Ships at the shipyard' }),
                  ...ships.map((ship) =>
                      element('div', { className: 'card ship' }, [
                          element('strong', { textContent: ship.name ?? words(hullOf(ship) ?? ship.type) }),
                          element('div', {}, shipPlace(ship)),
                          buildProgress(ship),
                      ])
                  ),
              ]
            : [];
        if (!jobs.length) {
            if (ships.length) return shipyard;
            return [element('p', { textContent: "No jobs seen yet. Open a station's panel in the game." })];
        }
        const soonest = (a, b) => (a.completesAt ?? Infinity) - (b.completesAt ?? Infinity);
        const byStation = new Map();
        for (const job of jobs.sort(soonest)) {
            if (!byStation.has(job.stationId)) byStation.set(job.stationId, []);
            byStation.get(job.stationId).push(job);
        }
        const sections = [...byStation].flatMap(([stationId, stationJobs]) => {
            const station = data.stations[stationId] ?? {};
            const where = station.x === undefined ? '' : ` (${station.x}, ${station.y})`;
            const heading = element('h4', {}, [
                `${station.name ?? 'Unknown station'}${where} `,
                element('span', { className: 'muted' }, ['checked ', ageCell(station.checkedAt)]),
            ]);
            const rows = stationJobs.map((job) => {
                const remaining = timed('span', (node) => {
                    const left = job.completesAt === null ? null : job.completesAt - serverNow();
                    node.textContent = left === null ? 'queued' : left > 0 ? duration(left) : 'ready to collect';
                    node.className = left !== null && left <= 0 ? 'ready' : '';
                });
                const dismiss = element('button', { textContent: '✕', title: 'Remove from this list' });
                dismiss.addEventListener('click', () => {
                    delete data.jobs[job.id];
                    save(DATA_KEY, data);
                    renderIfChanged();
                });
                return row([words(job.kind), `${words(job.itemId)} × ${job.amount}`, remaining, dismiss]);
            });
            return [heading, table(['Kind', 'Output', 'Time left', ''], rows)];
        });
        return [...shipyard, ...sections];
    }

    const unknown = (title) => element('span', { className: 'explained', textContent: '?', title });
    const distanceTo = (point) =>
        data.position && point.x !== undefined ? Math.hypot(point.x - data.position.x, point.y - data.position.y) : null;
    const distanceCell = (distance) =>
        distance === null ? unknown('Your position has not been seen yet') : distance.toFixed(1);
    const flightCell = (distance) =>
        data.mining?.flightSeconds && distance !== null
            ? duration(Math.ceil(distance * data.mining.flightSeconds))
            : unknown('Your position or engine has not been seen yet');

    function stationContent() {
        const terms = ui.stationSearch.toLowerCase().split(/\s+/).filter(Boolean);
        const list = Object.entries(data.stations)
            .filter(([, station]) => station.name !== undefined)
            .map(([id, station]) => {
                const services = (station.machines ?? []).map((machine) => SERVICES[machine] ?? words(machine));
                const specialty = station.specialty ? words(station.specialty) : '';
                return { ...station, id, services, specialty, distance: distanceTo(station) };
            })
            .filter((station) => {
                const text = `${station.name} ${station.services.join(' ')} ${station.specialty} ${station.x},${station.y}`;
                return terms.every((term) => text.toLowerCase().includes(term));
            })
            .sort((a, b) =>
                ui.stationSort === 'name'
                    ? a.name.localeCompare(b.name)
                    : (a.distance ?? 0) - (b.distance ?? 0) || a.name.localeCompare(b.name)
            );
        if (!list.length) {
            return [element('p', { textContent: terms.length ? 'No matching stations.' : 'No stations seen yet.' })];
        }

        const rows = list.flatMap((station) => {
            const name = element('span', {
                className: 'explained',
                textContent: station.name,
                title: station.playerBase
                    ? "A player's station. Your jobs and storage here update when you open its panel in the game. " +
                      'Click to show your storage here.'
                    : `${station.faction ?? 'Unknown faction'}. Click to show your storage here.`,
            });
            name.addEventListener('click', () => {
                if (!openStations.delete(station.id)) openStations.add(station.id);
                render();
            });
            const jobs = Object.values(data.jobs).filter((job) => job.stationId === station.id);
            const yours = timed('span', (node) => {
                const ready = jobs.filter((job) => job.completesAt !== null && job.completesAt <= serverNow()).length;
                node.textContent = jobs.length ? `${jobs.length} job${jobs.length > 1 ? 's' : ''}` : '';
                if (ready) node.textContent += `, ${ready} ready`;
                node.className = ready ? 'ready' : '';
            });
            const services = [station.services.join(', ') || (station.playerBase ? '' : 'None')];
            if (station.playerBase) {
                const lanes = (station.lanes ?? []).map((lane) => `${words(lane).toLowerCase()} refining`).join(', ');
                services.push(`Player station${lanes ? `: ${lanes}` : ''}`);
            }
            if (station.specialty) services.push(` (${station.specialty})`);
            if (station.phase && station.phase !== 'active') services.push(` · ${words(station.phase)}`);
            const main = row([
                name,
                services.join(''),
                coordinates(station),
                distanceCell(station.distance),
                flightCell(station.distance),
                yours,
            ]);
            if (!openStations.has(station.id)) return [main];

            const stored = !station.storage
                ? 'Storage not checked. Open this station in the game.'
                : station.storage.length
                  ? station.storage
                        .map((item) => {
                            const quality = item.quality == null ? '' : ` (${(item.quality * 100).toFixed(1)}% quality)`;
                            return `${words(item.id)}: ${item.amount.toLocaleString()}${item.kind === 'printed' ? '' : ' m³'}${quality}`;
                        })
                        .join(' · ')
                  : 'Nothing stored.';
            const cell = element('td', { colSpan: 6, className: 'muted' }, [stored]);
            if (station.storage) cell.append(' Checked ', ageCell(station.storageAt));
            return [main, element('tr', {}, [cell])];
        });
        const headings = [
            'Name',
            'Services',
            ['At', 'Map coordinates (x, y)'],
            ['Dist', 'Distance from where you are now'],
            ['Flight', 'Flying time from where you are now with your current engine'],
            ['Yours', 'Your production jobs at this station'],
        ];
        return [table(headings, rows)];
    }

    // ---------------------------------------------------------------- Crafting planner

    const amount = (value) => Math.max(0, Math.ceil(value * 100 - 1e-6) / 100).toLocaleString();

    /** Everything seen in station storage and your cargo, in total and by place */
    function stock() {
        const held = { printed: {}, refined: {}, ore: {} };
        const where = {}; // item -> place -> { printed, refined, ore }
        const skipped = {}; // item -> notes on goods the settings leave out
        const add = (place, kind, id, quantity, quality) => {
            const type = kind === 'raw' ? 'ore' : kind;
            if (!held[type]) return;
            const worth = kind === 'raw' ? quantity * (quality ?? 0) : quantity;
            held[type][id] = (held[type][id] ?? 0) + worth;
            const here = ((where[id] ??= {})[place] ??= { printed: 0, refined: 0, ore: 0 });
            here[type] += worth;
        };
        for (const slot of data.mining?.slots ?? []) {
            add('Ship cargo', slot.kind, slot.itemId, slot.amount, slot.quality);
        }
        const places = ['your cargo'];
        // Fitted modules count too: an upgrade uses the one you have, once you take it off
        if (data.mining?.fitted?.length) {
            for (const part of data.mining.fitted) add(`Fitted to ${part.ship}`, 'printed', part.id, 1);
            places.push("your ships' fitted modules");
        }
        if (data.mining?.equipment?.length) {
            for (const item of data.mining.equipment) add(homePlace(), item.kind, item.id, item.amount);
            places.push('your home equipment hold');
        }
        if (data.mining?.crystals?.length) {
            for (const item of data.mining.crystals) add(homePlace(), item.kind, item.id, item.amount);
            places.push('your home crystal hold');
        }
        if (homeBlueprints().length) {
            for (const item of homeBlueprints()) add(homePlace(), item.kind, item.id, item.amount);
            places.push('your home blueprint hold');
        }
        for (const station of Object.values(data.stations)) {
            const name = station.name ?? 'Unknown station';
            if (station.storage?.length) {
                for (const item of station.storage) add(name, item.kind, item.id, item.amount, item.quality);
                places.push(`${name} (checked ${duration(serverNow() - station.storageAt)} ago)`);
            }
            if (station.marketAt === undefined) continue;
            for (const [items, counted, label] of [
                [station.ready, ui.countReady, 'ready to collect'],
                [station.listed, ui.countListed, 'listed for sale'],
            ]) {
                for (const item of items ?? []) {
                    if (counted) add(`${name} market, ${label}`, item.kind, item.id, item.amount, item.quality);
                    else {
                        const what = item.kind === 'raw' ? ' of raw ore' : '';
                        (skipped[item.id] ??= []).push(
                            `Not counted: ${amount(item.amount)}${what} ${label} at ${name}`
                        );
                    }
                }
            }
            places.push(`${name} market (checked ${duration(serverNow() - station.marketAt)} ago)`);
        }
        return { held, where, places, skipped };
    }

    /** Output of your jobs that has not been collected yet: totals, and each job by item */
    function producing() {
        const made = { printed: {}, refined: {}, jobs: {} };
        for (const job of Object.values(data.jobs)) {
            const into = job.kind === 'refine' ? made.refined : made.printed;
            into[job.itemId] = (into[job.itemId] ?? 0) + Number(job.amount);
            (made.jobs[job.itemId] ??= []).push(job);
        }
        return made;
    }

    /** The hover text for a "Have" figure: one line for each place and job */
    function whereabouts(id, type, where, made, skipped) {
        const lines = Object.entries(where[id] ?? {}).flatMap(([place, here]) => {
            if (type === 'printed') return here.printed > 0 ? [`${place}: ${amount(here.printed)}`] : [];
            const parts = [];
            if (here.refined > 0) parts.push(`${amount(here.refined)} refined`);
            if (here.ore > 0) parts.push(`${amount(here.ore)} from raw ore once refined`);
            return parts.length ? [`${place}: ${parts.join(', ')}`] : [];
        });
        for (const job of made.jobs[id] ?? []) {
            if ((job.kind === 'refine') !== (type === 'refined')) continue;
            const left = job.completesAt === null ? null : job.completesAt - serverNow();
            const when = left === null ? 'queued' : left > 0 ? `ready in ${duration(left)}` : 'ready to collect';
            const place = data.stations[job.stationId]?.name ?? 'Unknown station';
            lines.push(`In production at ${place}: ${amount(Number(job.amount))}, ${when}`);
        }
        lines.push(...(skipped[id] ?? []));
        return lines.join('\n') || 'None seen in your cargo, station storage, markets or jobs';
    }

    /**
     * Break an item down into the jobs to run and the refined materials to find, using up what you hold.
     * The item asked for is always built; only its parts are taken from stock.
     */
    // Captain level for each tier of ship, from the game's level table
    const PILOT_LEVEL = [1, 1, 10, 20, 30];
    const BLUEPRINT_FEE = 6250; // For each tier of the ship the blueprint is for
    const BLUEPRINT_PACKAGES = 25;

    /**
     * What the blueprints for the ships on a build list take. Each assembly uses one. Past the first tier, one can be
     * made from a ship of the tier before, with design packages of the new tier.
     */
    function blueprintNeeds(list) {
        const counts = {};
        for (const { id, qty } of list) if (HULLS[id]) counts[id] = (counts[id] ?? 0) + qty;
        if (!Object.keys(counts).length) return [];
        const owned = inventory();
        return Object.entries(counts).map(([hull, count]) => {
            // Possibly specialised: blueprint_<hull>__<kind>
            const isBlueprint = (id) => id === `blueprint_${hull}` || id?.startsWith(`blueprint_${hull}__`);
            // The home blueprint hold is part of the inventory
            const have = owned
                .filter((item) => isBlueprint(item.id))
                .reduce((sum, item) => sum + item.stored + item.listed, 0);
            const [type, tier] = HULLS[hull];
            const source = Object.keys(HULLS).find((id) => HULLS[id][0] === type && HULLS[id][1] === tier - 1);
            const family = ['porter', 'boomerang', 'tender'].includes(type) ? 'drone' : 'ship';
            const need = Math.max(0, count - have);
            return {
                hull,
                tier,
                need,
                source,
                remote: family === 'drone',
                package: `${family}_design_package_t${tier}`,
                fee: BLUEPRINT_FEE * tier * need,
                make: need > 0 && Boolean(source) && ui.makeBlueprint,
            };
        });
    }

    /**
     * One plan for everything on the build list, so stock is only counted once.
     * Each need is kept as { listed item: amount }, which says what it is for.
     */
    function craftPlan(list, fromScratch = false) {
        const { where, places, skipped, ...owned } = stock();
        // From scratch is the same plan with nothing in hand and nothing in production
        const held = fromScratch ? { printed: {}, refined: {}, ore: {} } : owned.held;
        const made = fromScratch ? { printed: {}, refined: {}, jobs: {} } : producing();
        const asked = {};
        const targets = {}; // Of those, Craft log entries: how many to have, counting what you hold and are making
        for (const { id, qty, target } of list) {
            asked[id] = (asked[id] ?? 0) + qty;
            if (target) targets[id] = (targets[id] ?? 0) + qty;
        }
        // Order parts so each is handled after everything that uses it
        const order = [];
        const visited = new Set();
        const visit = (id) => {
            if (visited.has(id) || !RECIPES[id]) return;
            visited.add(id);
            Object.keys(RECIPES[id][2]).forEach(visit);
            order.unshift(id);
        };
        // Design packages for blueprints to be made. Needed as parts are, so ones you hold are used. Visited first,
        // which puts them ahead of the ships in the order to make things: a blueprint comes before its assembly
        const packages = blueprintNeeds(list).filter((blueprint) => blueprint.make);
        for (const blueprint of packages) visit(blueprint.package);
        Object.keys(asked).forEach(visit);

        const total = (shares) => Object.values(shares ?? {}).reduce((sum, value) => sum + value, 0);
        const addShares = (into, key, shares, factor) => {
            const target = (into[key] ??= {});
            for (const [item, value] of Object.entries(shares)) target[item] = (target[item] ?? 0) + value * factor;
        };
        const wanted = {}; // Parts needed by other things on the list
        for (const { hull, need, package: parcel } of packages) {
            (wanted[parcel] ??= {})[hull] = BLUEPRINT_PACKAGES * need;
        }
        const materials = {};
        const jobs = [];
        for (const id of order) {
            const [kind, seconds, inputs] = RECIPES[id];
            const direct = asked[id] ?? 0;
            const asPart = Math.ceil(total(wanted[id]) - 1e-9);
            const needed = direct + asPart;
            if (!needed) continue;
            const have = held.printed[id] ?? 0;
            const coming = made.printed[id] ?? 0;
            // What you hold or are making covers Craft log entries first, then parts. Anything else asked for, such
            // as one item looked at on the Craft tab, is always built
            const own = Math.floor(have + coming);
            const forTargets = Math.min(targets[id] ?? 0, own);
            const forParts = Math.min(asPart, own - forTargets);
            const used = forTargets + forParts;
            const make = needed - used;
            const fromJobs = Math.max(0, used - Math.floor(have)); // Parts this build is waiting on
            jobs.push({ id, kind, needed, have, coming, fromJobs, make, seconds: seconds * make });
            // What is being made is for: the items asked for, and the share of the parts not already on hand
            const making = {};
            if (direct - forTargets) making[id] = direct - forTargets;
            if (asPart) addShares({ making }, 'making', wanted[id], (asPart - forParts) / total(wanted[id]));
            for (const [input, amount] of Object.entries(inputs)) {
                addShares(RECIPES[input] ? wanted : materials, input, making, amount);
            }
        }

        // Alloys and fuel first, since what is short of them becomes a need for other materials
        const rows = [];
        const names = [...Object.keys(REFINED_FROM), ...Object.keys(materials).filter((id) => !REFINED_FROM[id])];
        for (const id of new Set(names)) {
            const needed = total(materials[id]);
            if (needed <= 0) continue;
            const refined = held.refined[id] ?? 0;
            const ore = held.ore[id] ?? 0;
            const coming = made.refined[id] ?? 0;
            const short = Math.max(0, needed - refined - ore - coming);
            if (short > 0.005 && REFINED_FROM[id]) {
                for (const [input, amount] of Object.entries(REFINED_FROM[id])) {
                    addShares(materials, input, materials[id], (amount * short) / needed);
                }
            }
            rows.push({ id, needed, uses: materials[id], refined, ore, coming, short: short > 0.005 ? short : 0 });
        }
        // Parts are listed in the order to make them
        return { jobs: jobs.reverse(), materials: rows, places, where, made, skipped };
    }

    /** Seconds until the jobs already running have made the parts of one kind that a plan counts on */
    function waitingOn(plan, part, speeds) {
        const running = (plan.made.jobs[part.id] ?? [])
            .filter((job) => job.kind !== 'refine')
            .sort((a, b) => (a.completesAt ?? Infinity) - (b.completesAt ?? Infinity));
        let wanted = part.fromJobs;
        let total = 0;
        for (const job of running) {
            if (wanted <= 0) break;
            wanted -= Number(job.amount);
            total +=
                job.completesAt === null // Queued, so it has all of its time to run
                    ? (RECIPES[part.id][1] * Number(job.amount)) / speeds[part.kind]
                    : Math.max(0, job.completesAt - serverNow());
        }
        return total;
    }

    /** m³ per second you could mine a material at: the fitted laser, or else your fastest one kept elsewhere */
    function ownRate(material) {
        const fitted = miningRate(material);
        if (fitted !== null || !data.mining) return fitted;
        const spares = sparedLasers();
        const tiers = LASERS.filter((laser) => laser.materials.includes(material) && spares.has(laser.id)).map(
            (laser) => laser.tier
        );
        return tiers.length
            ? LASER_RATE[Math.max(...tiers)] * (data.mining.multipliers.mining?.[material] ?? 1)
            : null;
    }

    const countdowns = new Map(); // What a countdown was started from -> { start, atStart }

    /**
     * How much more ore of what you are mining now has to be dug to cover a shortfall, or null if you are not
     * mining that. The returned left() counts down at the laser's rate.
     */
    function oreStillToMine(material, short) {
        const mining = data.mining;
        if (!mining || mining.material !== material || mining.paused || mining.lasersMining > 1) return null;
        const asteroid = Object.values(data.asteroids).find((entry) => entry.id && entry.id === mining.asteroidId);
        const quality = asteroid?.deposits.find((deposit) => deposit.material.replace(/ /g, '_') === material)?.quality;
        const rate = miningRate(material);
        if (!(rate > 0) || !(quality > 0)) return null;

        // Station figures are as old as your last visit, so allow for what drones have delivered since
        const carries = mining.haulOre === 'all' || mining.haulOre === material;
        const drones = (mining.drones ?? []).filter((drone) => carries && drone.enabled);
        const station = mining.unload ? data.stations[mining.unload.id] : null;
        const since =
            drones.length && station?.storageAt
                ? Math.max(station.storageAt, Math.min(...drones.map((drone) => drone.enabledAt ?? serverNow())))
                : null;
        const inHold = (mining.slots ?? [])
            .filter((slot) => slot.itemId === material && slot.kind === 'raw')
            .reduce((sum, slot) => sum + slot.amount, 0);

        // Started again only when the figures change, so that redrawing does not reset the count
        const key = `${material}|${mining.asteroidId}|${short.toFixed(3)}|${station?.storageAt}`;
        if (!countdowns.has(key)) {
            const start = serverNow();
            const unseen = since === null ? 0 : Math.max(0, rate * (start - since) - inHold);
            countdowns.set(key, { start, atStart: Math.max(0, short / quality - unseen) });
        }
        const { start, atStart } = countdowns.get(key);
        return { left: () => Math.max(0, atStart - rate * (serverNow() - start)), rate, quality };
    }

    const MINED_ENOUGH =
        '~ means about. Until you have mined enough ore to refine into what you are short. ' +
        'The last of it may still be on its way by drone, and it needs refining.';

    /** How long to stay where you are for the craft log, or null if it does not need what you are mining */
    function logCountdown() {
        const material = data.mining?.material;
        const list = craftLog();
        if (!material || !list.length) return null;
        const needed = craftPlan(list).materials.find((entry) => entry.id === material);
        if (!needed) return null;
        const ore = needed.short ? oreStillToMine(material, needed.short) : null;
        if (needed.short && !ore) return null;
        const left = ore?.left() ?? 0;
        return element('div', {
            className: left > 0 ? 'title' : 'title ready',
            textContent:
                left > 0
                    ? `Craft log: enough ${words(material)} in ~${duration(left / ore.rate)}`
                    : `Craft log: you have enough ${words(material)}`,
            title: MINED_ENOUGH,
        });
    }

    /** How a deposit would be mined with your own lasers and drones, or null if you have no laser for it */
    function miningSetup(entry, drones, spares) {
        const material = entry.material.replace(/ /g, '_');
        const nonstop = nonstopOption(entry, drones, spares);
        if (nonstop?.owned) return nonstop;
        const rate = ownRate(material);
        if (!(rate > 0)) return null;
        // Drones carry too little to count as nonstop, but what they do carry still puts off the full hold
        const [nearest] = dropOffChoices(entry).sort((a, b) => a.distance - b.distance);
        const station = nearest ?? { name: 'a station', distance: Infinity, current: true };
        const laser = LASERS.filter((one) => one.materials.includes(material) && spares.has(one.id)).sort(
            (a, b) => b.tier - a.tier
        )[0];
        return {
            fitted: miningRate(material) !== null,
            laser,
            places: spares.get(laser?.id) ?? null,
            rate,
            station,
            share: nearest ? Math.min(1, hauling(drones, nearest.distance) / rate) : 0,
        };
    }

    /** One deposit as a way to get an amount of refined material: how long, and whether it stops before then */
    function supply(deposit, short, drones, spares, emptyHold = true) {
        const ore = short / deposit.quality;
        let setup = miningSetup(deposit, drones, spares);
        if (!setup) return null;
        const mine = ore / setup.rate;
        // Drones only where they help: if your hold takes it all anyway, they would burn fuel for nothing
        if (setup.share > 0) {
            const alone = { ...setup, share: 0 };
            if (miningLimit(deposit, [], alone, emptyHold).seconds >= mine) setup = { ...alone, dronesIdle: true };
        }
        // For a trip you have yet to make, you can unload first
        const stop = miningLimit(deposit, setup.dronesIdle ? [] : drones, setup, emptyHold);
        const trip = travel(data.position, deposit);
        const fly = deposit.distance > 0 ? trip.seconds : 0;
        const runs = stop.seconds >= mine ? 1 : Math.ceil(mine / Math.max(stop.seconds, 1));
        return { deposit, ore, setup, mine, stop, trip, fly, total: fly + mine, runs };
    }

    const mark = (textContent, title, className = 'explained') => element('span', { className, textContent, title });

    /** What share the drones take, and the fuel they burn doing it over that long */
    function carrying({ share, station, rate, dronesIdle }, seconds, drones) {
        if (dronesIdle) {
            return mark('not needed', 'Your hold takes all of it, so drones would only burn fuel. Leave them docked.');
        }
        if (!(share > 0)) {
            const reach = Math.max(0, ...drones.map((drone) => drone.range));
            return mark(
                'none',
                `Too far for your drones: they reach ${+reach.toFixed(1)} distance, and ${station.name} is ` +
                    `${station.distance.toFixed(1)} from here.`
            );
        }
        const burn = drones
            .filter((drone) => station.distance <= drone.range)
            .reduce((sum, drone) => sum + (drone.qty * drone.burn) / drone.seconds, 0);
        // Drones that keep up only fly as often as the digging needs
        const fuel = burn * (share < 1 ? 1 : Math.min(1, rate / hauling(drones, station.distance))) * seconds;
        const name = words(data.mining.fuelType);
        const price = priceOf(`refined:${data.mining.fuelType}`, ui.profitAt);
        const cost = price === null ? '' : `, about ${credits(fuel * price)} C`;
        return mark(
            `${Math.round(share * 100)}% · ${fuel.toFixed(1)} m³ fuel${cost}`,
            `Share of what you mine that they carry, and the ${name} they burn while you mine. ` +
                (price === null
                    ? `No ${sideName()} seen for ${name}. Open the market in the game.`
                    : `${name} at ${price.toLocaleString()} C per m³, the last ${sideName()} seen.`)
        );
    }

    /** Refined m³ you would still lack when mining stops */
    const stillShort = ({ deposit, ore, mine, stop }) =>
        Math.ceil(ore * deposit.quality * (1 - stop.seconds / mine)).toLocaleString();

    /**
     * Whether drones keep up and nothing but the drop-off's storage stops it before you have all of it. A full store
     * is yours to clear, so it still counts as nonstop; drone fuel or the asteroid running out does not
     */
    const endless = ({ setup, stop, mine }) =>
        setup.share >= 1 && (stop.seconds >= mine || stop.reason.endsWith(' is full'));

    /** Whether you get the amount before mining stops, and ∞ where drones keep up */
    function verdict({ deposit, ore, setup, mine, stop, runs }, mining, drones) {
        const material = deposit.material.replace(/ /g, '_');
        // Where they cannot reach the nearest station, moving their drop-off there would do nothing
        const changes = changesNeeded(
            setup.share > 0 ? setup : { ...setup, station: { ...setup.station, current: true } }
        );
        const hauls = data.mining.haulOre;
        if (setup.share > 0 && hauls && hauls !== 'all' && hauls !== material) {
            changes.push(`Set your drones to carry ${words(material)}.`);
        }
        const carried =
            setup.dronesIdle
                ? 'Your hold takes all of it: no drones needed.'
                : setup.share >= 1
                  ? `Drones can carry all of it to ${setup.station.name}.`
                  : setup.share > 0
                    ? `Drones carry about ${Math.round(setup.share * 100)}% of it to ${setup.station.name}.`
                    : 'Your drones cannot reach a drop-off station from here.';
        const unchecked =
            setup.share > 0 && setup.station.room === undefined
                ? [`Room at ${setup.station.name} is not checked. Open it in the game.`]
                : [];
        const basis = mining
            ? 'Reckoned with your hold and drone fuel as last seen.'
            : 'Reckoned with an empty hold, so unload before you go. Drone fuel is as last seen.';
        const detail = [...changes, carried, ...unchecked, basis];
        const sentence =
            runs === 1
                ? 'You get the whole amount before anything stops the mining.'
                : (mining
                      ? `Mining stops in ${duration(stop.seconds)}, when ${stop.reason}, `
                      : `Mining stops after about ${duration(stop.seconds)}, when ${stop.reason}, `) +
                  `${stillShort({ deposit, ore, mine, stop })} m³ short. ${restartAdvice(stop.reason, setup.share > 0)}`;
        const spare = setup.fitted ? null : setup.laser;
        const fit = spare
            ? `Fit your ${spare.name} first: your fitted laser cannot mine ${words(material)}. You have one ` +
              `${[...setup.places].join(' and ')}. Lasers are changed at a station.`
            : '';
        const marks = [
            ' ',
            mark(runs === 1 ? '✓' : '⚠', [sentence, ...detail].join('\n'), runs === 1 ? 'explained ready' : 'explained'),
            // Not where drone fuel or the asteroid would end it first; a full drop-off you can clear
            endless({ setup, stop, mine }) ? ' ' : '',
            endless({ setup, stop, mine })
                ? mark(
                      '∞',
                      runs === 1
                          ? 'Drones can keep up, so you can leave it mining past what you need.'
                          : `Drones can keep up. Only room at ${setup.station.name} stops it: make room there and it ` +
                                'keeps going.'
                  )
                : '',
            spare ? ' · ' : '',
            spare ? mark('fit laser', fit) : '',
        ];
        const reason = stop.reason.charAt(0).toUpperCase() + stop.reason.slice(1);
        const facts = {
            carry: carrying(setup, runs === 1 ? mine : stop.seconds, drones),
            drop: setup.share > 0 ? setup.station.name : '—',
            stops: runs === 1 ? 'No' : `${reason} at ${duration(stop.seconds)}`,
        };
        const notes = [...changes, ...unchecked];
        return { marks, sentence, facts, notes };
    }

    /** Your best laser for a material that is not fitted, and where it is */
    function spareLaser(material, spares = sparedLasers()) {
        const [laser] = LASERS.filter((one) => one.materials.includes(material) && spares.has(one.id)).sort(
            (a, b) => b.tier - a.tier
        );
        return laser && { ...laser, places: [...spares.get(laser.id)] };
    }

    // ---- A warning when you set off for something your fitted laser cannot mine

    /** What you are likely flying there for, if nothing fitted can mine it: a shortage on your craft log, or the main ore */
    // Ship types the game gives no laser mount, so there is nothing to have forgotten
    const NO_LASER = ['personnel', 'hauling', 'swarmkeeper', 'pioneer', 'tender', 'porter'];

    function missingLaser(to) {
        if (NO_LASER.includes((data.mining?.ships ?? []).find((ship) => ship.active)?.type)) return null;
        const asteroid = Object.values(data.asteroids).find((entry) => entry.x === to.x && entry.y === to.y);
        // Not seen for this long before you set off, it may well be gone, and you may just be exploring. The game sends
        // the tile again as you leave, so a sighting since then does not count
        const started = data.mining?.route?.startedAt ?? serverNow();
        const known = asteroid && (asteroid.seenAt < started - 60 ? asteroid.seenAt : asteroid.seenBefore);
        if (asteroid && !(serverNow() - known <= STALE)) return null;
        const deposits = (asteroid?.deposits ?? [])
            .filter((deposit) => deposit.mass >= MIN_MASS)
            .map((deposit) => ({ ...deposit, id: deposit.material.replace(/ /g, '_') }))
            .filter((deposit) => LASERS.some((laser) => laser.materials.includes(deposit.id)));
        if (!deposits.length) return null;
        // Able to mine something there already, you are likely going for that
        if (deposits.some((deposit) => miningRate(deposit.id) !== null)) return null;
        const list = craftLog();
        const short = list.length ? craftPlan(list).materials.filter((entry) => entry.short > 0) : [];
        const open = data.daily?.resetsAt > serverNow() ? data.daily.tasks : [];
        const daily = open.filter(
            (task) => ['mine', 'refine', 'sell_ore'].includes(task.type) && task.progress < task.target
        );
        let wanted = deposits.filter(
            (deposit) =>
                short.some((entry) => entry.id === deposit.id) ||
                daily.some((task) => task.materialId?.replace(/ /g, '_') === deposit.id)
        );
        const listed = wanted.some((deposit) => short.some((entry) => entry.id === deposit.id));
        const tasked = wanted.length > 0 && !listed;
        if (!wanted.length) wanted = [[...deposits].sort((a, b) => b.mass * b.quality - a.mass * a.quality)[0]];
        // Able to mine any one of them, you are likely going for that
        if (wanted.some((deposit) => miningRate(deposit.id) !== null)) return null;
        return { materials: wanted.map((deposit) => deposit.id), listed, tasked };
    }

    let warning = null; // { host, text }
    let dismissed = null; // The flight whose warning you closed

    function showLaserWarning() {
        const to = ui.warnLaser && data.mining ? destination() : null;
        const flight = data.mining?.route?.startedAt;
        const missing = to && flight !== dismissed ? missingLaser(to) : null;
        if (!missing) {
            if (warning) warning.host.style.display = 'none';
            return;
        }
        if (!warning) {
            const host = element('div');
            const text = element('span');
            const close = element('button', { textContent: '✕', title: 'Close this warning for this flight' });
            close.style.cssText = 'margin-left:10px;background:none;border:0;color:inherit;cursor:pointer;font:inherit';
            close.addEventListener('click', () => {
                dismissed = data.mining?.route?.startedAt;
                showLaserWarning();
            });
            const box = element('div', {}, [text, close]);
            box.style.cssText =
                'position:fixed;top:64px;left:50%;transform:translateX(-50%);z-index:60;max-width:90vw;' +
                'background:#2b2112;color:#ffd98a;border:1px solid #d9a441;border-radius:6px;padding:8px 12px;' +
                'font:13px sans-serif;cursor:help';
            box.title =
                'From the tracker. ⚠ means none of your fitted lasers can mine anything on the asteroid you are flying ' +
                'to. It names what you are likely going there for: something your craft log is short of or a daily ' +
                'task wants, or else the main ore. Lasers are changed at a station. ' +
                '⚙ Settings can turn this off.';
            host.attachShadow({ mode: 'open' }).append(box);
            document.body.appendChild(host);
            warning = { host, text };
        }
        const spares = sparedLasers();
        const advice = missing.materials.map((material) => {
            const laser = spareLaser(material, spares);
            return laser
                ? `You have a ${laser.name} ${laser.places.join(' and ')}.`
                : `No ${words(material)} laser of yours has been seen.`;
        });
        const text =
            `⚠ Your laser cannot mine ${missing.materials.map(words).join(' or ')} at ${to.x}, ${to.y}` +
            `${missing.listed ? ', which your craft log needs' : missing.tasked ? ', which a daily task needs' : ''}. ` +
            advice.join(' ');
        if (warning.text.textContent !== text) warning.text.textContent = text;
        warning.host.style.display = '';
    }

    const openSources = new Set(); // Materials whose details are showing

    /** Coordinates that outline their tile without also opening the row they are in */
    function spotPlace(deposit) {
        const node = coordinates(deposit);
        node.className = 'explained spot';
        node.addEventListener('click', (event) => event.stopPropagation());
        return node;
    }

    /** One line of the table for a spot, and the sentences shown when its row is opened */
    function supplyLine(way, drones, note = '', why = '') {
        const { deposit, fly, stop, runs } = way;
        // Only what you would have when mining stops, if that is before you have enough
        const mine = runs === 1 ? way.mine : stop.seconds;
        const ore = way.ore * (mine / way.mine);
        const refined = (runs === 1 ? Math.ceil : Math.floor)(ore * deposit.quality);
        const { marks, sentence, facts, notes } = verdict(way, false, drones);
        const split = `Fly ${duration(fly)}, mine ${duration(mine)}`;
        const { cell, notes: slingNotes } = flying(way.trip);
        const whole = Math.ceil(way.ore * deposit.quality).toLocaleString();
        return {
            way,
            where: [note ? mark('↳ ', why) : '', spotPlace(deposit), ...marks],
            refined:
                runs === 1
                    ? refined.toLocaleString()
                    : `${refined.toLocaleString()} of ${whole}`,
            time: mark(
                duration(fly + mine),
                `${split}, from where you are now` +
                    (way.trip.planned ? ', by slingshot.' : '.')
            ),
            card: {
                deposit,
                note: note.replace(': ', ''),
                why,
                get: mark(
                    runs === 1 ? `✓ all ${whole} m³` : `⚠ ${refined.toLocaleString()} of ${whole} m³`,
                    sentence,
                    runs === 1 ? 'explained ready' : 'explained'
                ),
                total: duration(fly + mine),
                fly: fly > 0 ? cell : duration(0),
                mine: duration(mine),
                quality: `${(deposit.quality * 100).toFixed(1)}%`,
                ore: `${Math.ceil(ore).toLocaleString()} m³`,
                ...facts,
                notes: [...notes, ...(fly > 0 ? slingNotes : [])],
            },
        };
    }

    /**
     * Seconds to get everything by mining one spot until it stops, unloading, and finishing at another that does not
     * stop. null unless that is how the two stand.
     */
    function finishVia(first, rest) {
        if (!(first.runs > 1) || rest.runs !== 1) return null;
        const [station] = dropOffChoices(first.deposit).sort((a, b) => a.distance - b.distance);
        const legs = station
            ? [travel(first.deposit, station), travel(station, rest.deposit)]
            : [travel(first.deposit, rest.deposit)];
        const onward = legs.reduce((sum, leg) => sum + leg.seconds, 0);
        const slung = legs.filter((leg) => leg.planned).length;
        const could = legs.filter((leg) => slingSaving(leg) > 0);
        const missing = first.ore * first.deposit.quality * (1 - first.stop.seconds / first.mine);
        const digging = missing / rest.deposit.quality / rest.setup.rate;
        return {
            seconds: first.fly + first.stop.seconds + onward + digging,
            end: rest.deposit,
            ore: first.ore * (first.stop.seconds / first.mine) + missing / rest.deposit.quality,
            holds: 2,
            slung,
            saving: could.reduce((sum, leg) => sum + slingSaving(leg), 0),
            slings: could,
            title:
                `Mine at ${first.deposit.x}, ${first.deposit.y} until it stops, ` +
                (station ? `unload at ${station.name}, ` : '') +
                (slung ? `using a slingshot on the way (${slung} silver coin${slung > 1 ? 's' : ''}), ` : '') +
                `then get the other ${Math.ceil(missing).toLocaleString()} m³ at ` +
                `${rest.deposit.x}, ${rest.deposit.y} (${duration(digging)} of mining).`,
        };
    }

    /**
     * Seconds to get everything from one spot by unloading each time mining stops and coming back for more.
     * null unless a full hold, or drones out of fuel (and then a full hold), is what stops you, and the asteroid and
     * the drop-off can take the whole amount. Drone fuel is as last seen, though you refuel on each visit
     */
    function finishByHauling(way, to = null) {
        const drones = data.mining ? fleetStats() : [];
        const { deposit, setup, mine, stop, fly, runs } = way;
        const refilled = (reason) => reason === 'your hold fills' || reason === 'drone fuel runs out';
        if (!(runs > 1) || !refilled(stop.reason)) return null;
        const station = to ?? dropOffChoices(deposit).sort((a, b) => a.distance - b.distance)[0];
        if (!station) return null;
        // A later load starts with an empty hold, whatever you have aboard for the first
        const fill = miningLimit(deposit, drones, setup, true);
        if (!refilled(fill.reason) || !(fill.seconds > 0)) return null; // No hold to fill and come back with
        const trips = Math.ceil((mine - stop.seconds) / fill.seconds);
        const legs = [travel(deposit, station), travel(station, deposit)];
        const away = trips * legs.reduce((sum, leg) => sum + leg.seconds, 0);
        // Others may be mining it while you are gone
        const material = deposit.material.replace(/ /g, '_');
        const own = data.mining.asteroidId === deposit.asteroidId && data.mining.material === material;
        const drain = own ? Math.max(deposit.drain ?? 0, setup.rate) : (deposit.drain ?? 0) + setup.rate;
        if (deposit.mass < mine * drain + away * (deposit.drain ?? 0)) return null;
        if (setup.station.room !== undefined && setup.station.room < mine * setup.rate * setup.share) return null;
        const slung = trips * legs.filter((leg) => leg.planned).length;
        const could = legs.filter((leg) => slingSaving(leg) > 0);
        const missing = Math.ceil(way.ore * deposit.quality * (1 - stop.seconds / mine));
        // Each visit to unload, with the ore brought (drones' share included): refining can start then
        const round = legs[0].seconds + legs[1].seconds;
        const visits = Array.from({ length: trips }, (_, index) => ({
            at: fly + stop.seconds + index * (round + fill.seconds) + legs[0].seconds,
            ore: setup.rate * (index ? fill.seconds : stop.seconds),
        }));
        return {
            seconds: fly + mine + away,
            end: deposit,
            ore: way.ore,
            holds: trips + 1,
            slung,
            visits,
            saving: trips * could.reduce((sum, leg) => sum + slingSaving(leg), 0),
            slings: Array.from({ length: trips }, () => could).flat(),
            title:
                `Stay with ${deposit.x}, ${deposit.y}: each time mining stops, unload (and refuel) at ${station.name} and come ` +
                `back. ${trips} more trip${trips > 1 ? 's' : ''}, ${duration(away)} of flying, for the other ` +
                `${missing.toLocaleString()} m³. Mining does not start again by itself.` +
                (slung ? ` Uses slingshots (${slung} silver coin${slung > 1 ? 's' : ''}).` : ''),
        };
    }

    /**
     * Adds to each spot that stops early how long it takes to get all of it: by going on to one that does not, or by
     * unloading and coming back, whichever is quicker.
     */
    function addTimeForAll(lines, ways) {
        const rest = ways.find((way) => way && way.runs === 1);
        lines.forEach((line, index) => {
            const way = ways[index];
            if (!way) return;
            if (way.runs === 1) {
                line.card.all = line.card.total;
                line.card.sling = slingAlternative(way, way.total);
                Object.assign(line.card, wholeJob(way, null));
                return;
            }
            const [via] = [rest && finishVia(way, rest), finishByHauling(way)]
                .filter(Boolean)
                .sort((a, b) => a.seconds - b.seconds);
            // Without a way to get all of it, only the time here can be quicker
            line.card.sling = via
                ? slingAlternative(way, via.seconds, via)
                : slingAlternative(way, way.fly + way.stop.seconds, null, 'here');
            if (!via) return;
            Object.assign(line.card, wholeJob(way, via));
            line.card.all = mark(duration(via.seconds), via.title);
            line.time = element('span', {}, [line.time, mark(` (${duration(via.seconds)})`, `In brackets, the time to get all of it. ${via.title}`)]);
        });
        return lines;
    }

    /** "All of it mined" by slingshot, where flying there, or any trip after, could be quicker by one */
    function slingAlternative(way, seconds, via = null, what = 'for all') {
        const trips = [...(way.fly > 0 && slingSaving(way.trip) > 0 ? [way.trip] : []), ...(via?.slings ?? [])];
        const saving = trips.reduce((sum, trip) => sum + slingSaving(trip), 0);
        if (!(saving >= 60)) return undefined;
        const coins = trips.length;
        const title = trips.map((trip, index) => (trips.length > 1 ? `Slingshot ${index + 1}. ` : '') + slingTitle(trip));
        return mark(
            `${duration(seconds - saving)} ${what}, saves ${duration(saving)}, ${coins} coin${coins > 1 ? 's' : ''}`,
            title.join('\n\n')
        );
    }

    const SLING_BOOST = 5; // What one silver coin buys. Faster launches cost 3 and 6

    /** What a silver coin is worth: its market price, or else the 5 Silver it is printed from. null if unpriced */
    function coinWorth() {
        const coin = priceOf('printed:silver_coin', ui.profitAt);
        if (coin !== null) return { each: coin, from: `a Silver Coin at ${credits(coin)} C, the last ${sideName()} seen` };
        const silver = priceOf('refined:silver', ui.profitAt);
        const made = RECIPES.silver_coin?.[2]?.silver ?? 5;
        return silver === null
            ? null
            : { each: silver * made, from: `the ${made} m³ Silver a coin is printed from, at ${credits(silver)} C per m³` };
    }

    /**
     * The whole job from one spot, for weighing a far, rich spot against a near one: flying there, mining, every
     * hold flown back, refining, and the metal at your home station, where the rest of the build is. Two ways:
     * unload and refine at the station nearest the spot and carry the metal home, or carry every hold of ore home
     * and refine it there. The quicker counts. Empty unless the spot can give all of it.
     */
    function wholeJob(way, via) {
        const { deposit, setup } = way;
        const mining = data.mining;
        const speed = refineSpeed();
        const refine = (ore) => Math.ceil(ore * orePerSecond(deposit.material.replace(/ /g, '_'))) / speed;
        const hold = (mining?.slotCapacity ?? 0) * (mining?.slotVolume ?? 0); // m³, reckoned empty
        const homeAt = mining?.home ? { ...mining.home, name: homePlace() } : null;
        const isHome = (station) => Boolean(homeAt && station && station.x === homeAt.x && station.y === homeAt.y);
        const out = way.fly > 0 && way.trip.planned ? 1 : 0; // A coin for the flight there
        const plans = [];
        /**
         * Refining in one lane: each batch starts on the visit that brings it, behind any still running, and the
         * rest when you arrive at the end. So it runs while you go back for more
         */
        const refineQueue = (visits, lastAt, total) => {
            let done = 0;
            let left = total;
            let batches = 0;
            for (const visit of visits ?? []) {
                const ore = Math.min(left, visit.ore);
                if (!(ore > 0.005)) continue;
                left -= ore;
                batches += 1;
                done = Math.max(done, visit.at) + refine(ore);
            }
            if (left > 0.005) batches += 1;
            done = Math.max(done, lastAt) + refine(left);
            return { done, batches, wait: done - lastAt };
        };

        // Refine near the spot, then as many trips with the metal as your hold needs
        const end = via?.end ?? deposit;
        const [station] = dropOffChoices(end).sort((a, b) => a.distance - b.distance);
        if (station) {
            const drop = travel(end, station);
            const got = via ? via.seconds : way.total;
            const ore = via ? via.ore : way.ore;
            const metal = way.ore * deposit.quality; // What you were short of
            const trips = !homeAt || isHome(station) ? 0 : hold > 0 ? Math.ceil(metal / hold) : 1;
            const there = trips ? travel(station, homeAt) : null;
            const back = trips > 1 ? travel(homeAt, station) : null;
            const carry = trips ? trips * there.seconds + (back ? (trips - 1) * back.seconds : 0) : 0;
            // Batches can start on earlier visits only where you unloaded here, not at another spot's station
            const queue = refineQueue(via?.end === deposit ? via.visits : [], got + drop.seconds, ore);
            plans.push({
                seconds: queue.done + carry,
                refining: { place: station.name, ore, metal, queue },
                holds: (via ? via.holds : setup.share >= 1 ? 0 : 1) + trips,
                coins:
                    out + (via?.slung ?? 0) + Number(drop.planned) +
                    (trips ? trips * Number(there.planned) + (trips - 1) * Number(back?.planned ?? false) : 0),
                text:
                    `Refine at ${station.name}: ${duration(got)} to get the ore, ${duration(drop.seconds)} to ${station.name}, ` +
                    `${duration(refine(ore))} refining ${amount(ore)} m³` +
                    (queue.batches > 1 ? ` in ${queue.batches} batches, ${duration(queue.wait)} of it after the last hold` : '') +
                    (trips
                        ? `, then ${trips} trip${trips > 1 ? 's' : ''} (${duration(carry)}) taking ${amount(metal)} m³ of ` +
                          `metal to ${homeAt.name}` + (hold > 0 ? '' : ', hold size not seen')
                        : '') +
                    '.',
            });
        }

        // Bring the ore home and refine it there. Your ship carries it all: drones would take theirs elsewhere
        if (homeAt && !(station && isHome(station)) && (!via || via.end === deposit)) {
            const solo = { ...way, setup: { ...setup, share: 0, station: homeAt } };
            solo.stop = miningLimit(deposit, [], solo.setup, way.fly > 0);
            solo.runs = solo.stop.seconds >= way.mine ? 1 : Math.ceil(way.mine / Math.max(solo.stop.seconds, 1));
            const haul = solo.runs > 1 ? finishByHauling(solo, homeAt) : null;
            if (solo.runs === 1 || haul) {
                const last = travel(deposit, homeAt);
                const got = haul ? haul.seconds : way.total;
                const queue = refineQueue(haul?.visits, got + last.seconds, way.ore);
                plans.push({
                    seconds: queue.done,
                    refining: { place: homeAt.name, ore: way.ore, metal: way.ore * deposit.quality, queue },
                    holds: haul ? haul.holds : 1,
                    coins: out + (haul?.slung ?? 0) + Number(last.planned),
                    text:
                        `Refine at ${homeAt.name}: carry every hold of ore there yourself, ${duration(got + last.seconds)} ` +
                        `to get it home, ${duration(refine(way.ore))} refining ${amount(way.ore)} m³` +
                        (queue.batches > 1 ? ` in ${queue.batches} batches, ${duration(queue.wait)} of it after the last hold` : '') +
                        '.',
                });
            }
        }
        if (!plans.length) return {};
        plans.sort((a, b) => a.seconds - b.seconds);
        const [best] = plans;
        const worth = best.coins ? coinWorth() : null;
        const { place, ore, metal, queue } = best.refining;
        const refiningTitle = [
            `Refine ${amount(ore)} m³ of ore into ${amount(metal)} m³ at ${place}: ${duration(refine(ore))} in one lane` +
                (speed !== 1 ? ', with your talent.' : '.'),
            queue.batches > 1
                ? `Start a job each time you unload (${queue.batches} batches), so it runs while you go back to mine. ` +
                  `You wait ${duration(queue.wait)} after the last hold.`
                : 'Start it when you unload the ore.',
            'At whichever station makes All done quicker. Half the time at an outpost that specialises in it.',
        ].join('\n');
        const title = [
            'From where you are now until it is all refined and at your home station, the quicker way:',
            ...plans.map((plan, index) => `${index ? 'Or' : '✓'} ${duration(plan.seconds)}. ${plan.text}`),
            `Refining in one lane${speed !== 1 ? ', with your talent' : ''}. Lower quality means more ore to mine, carry ` +
                'and refine. Slingshots count only if Settings plans with them.',
        ].join('\n');
        return {
            whole: mark(duration(best.seconds), title),
            refining: mark(
                `${amount(ore)} → ${amount(metal)} m³ · ${duration(refine(ore))}` +
                    (queue.batches > 1 ? ` · ${queue.batches} batches` : ''),
                refiningTitle
            ),
            holds: mark(
                String(best.holds),
                'Times you fly a full hold somewhere to unload, ore and metal, the last one included. ' +
                    'Reckoned with an empty hold each time, and fewer where drones carry some.'
            ),
            coins: best.coins
                ? mark(
                      worth ? `${best.coins} · ~${credits(best.coins * worth.each)} C` : String(best.coins),
                      worth
                          ? `${best.coins} silver coin${best.coins > 1 ? 's' : ''}, valued at ${worth.from}.`
                          : 'No price seen for a silver coin or Silver.'
                  )
                : '0',
        };
    }

    /**
     * The time to fly somewhere: straight there, or to a slingshot, across to another and on from it, when that is
     * clearly quicker. Departure waits are as last seen; others joining the queue are not allowed for.
     * Slingshots cost a coin, so trips are reckoned flying straight unless Settings says to plan with them.
     * @returns {{seconds: number, direct: number, sling: ?object, planned: boolean}} sling is set whether or not you
     *   hold a coin; planned is whether seconds is by slingshot
     */
    function travel(from, to) {
        const mining = data.mining;
        const pace = mining?.flightSeconds ?? 0;
        if (!from || !(pace > 0)) return { seconds: 0, direct: 0, sling: null };
        const direct = gap(from, to) * pace;
        const reach = (FLIGHT_LIMIT[mining.shipTier] ?? 50) * SLING_BOOST;
        let sling = null;
        for (const board of data.slingshots ?? []) {
            const approach = gap(from, board) * pace;
            if (approach >= direct) continue;
            const wait = Math.max(0, (board.nextDepartureAt ?? 0) - (serverNow() + approach));
            for (const arrive of data.slingshots) {
                const across = gap(board, arrive);
                if (!(across > 0) || across > reach) continue;
                const launch = Math.ceil(Math.ceil(across * mining.slingSeconds) / SLING_BOOST);
                const seconds = approach + wait + launch + gap(arrive, to) * pace;
                if (!sling || seconds < sling.seconds) sling = { seconds, wait, board, arrive };
            }
        }
        // Worth a coin only if it saves a fifth of the time, and at least a minute
        if (sling && !(sling.seconds < direct * 0.8 && direct - sling.seconds >= 60)) sling = null;
        const planned = Boolean(sling && ui.planSlingshots && mining.coins >= 1);
        return { seconds: planned ? sling.seconds : direct, direct, sling, planned };
    }

    function slingRoute({ board, arrive, wait }) {
        return (
            `board ${board.name} at (${board.x}, ${board.y}), launch to ${arrive.name} at (${arrive.x}, ${arrive.y})` +
            (wait > 0 ? `, after a wait of about ${duration(wait)} for its departure` : '')
        );
    }

    /** Time a slingshot would save on a trip that is reckoned flying straight. 0 if none, or it is already counted */
    const slingSaving = (trip) => (trip.sling && !trip.planned ? trip.direct - trip.sling.seconds : 0);

    /** Where a slingshot goes and what it costs, for the tooltip on any mention of one */
    function slingTitle(trip) {
        const { board, arrive, wait } = trip.sling;
        return [
            `Depart: ${board.name} at (${board.x}, ${board.y})` +
                (wait > 0 ? `, after a wait of about ${duration(wait)} for its departure` : ''),
            `Arrive: ${arrive.name} at (${arrive.x}, ${arrive.y}), then fly on`,
            `${duration(trip.sling.seconds)} in all, against ${duration(trip.direct)} flying straight, for 1 silver coin.`,
            ...(data.mining.coins >= 1 ? [] : ['Your wallet had no silver coin when last seen.']),
        ].join('\n');
    }

    /** The flying time as shown, with a quicker slingshot beside it, and what to know before going */
    function flying(trip) {
        const { sling } = trip;
        if (!sling) return { cell: duration(trip.seconds), notes: [] };
        const route = slingRoute(sling);
        const by = mark(`${duration(sling.seconds)} by slingshot`, slingTitle(trip));
        if (trip.planned) {
            return {
                cell: element('span', {}, [by, ` · ${duration(trip.direct)} straight`]),
                notes: [`Slingshot: ${route}. It costs 1 silver coin.`],
            };
        }
        return {
            cell: element('span', {}, [`${duration(trip.direct)} · `, by]),
            notes: [`To save ${duration(trip.direct - sling.seconds)} by slingshot: ${route}. It costs 1 silver coin.`],
        };
    }

    /** A spot you are mining now, with its time counting down */
    function minedLine(deposit, material, short, drones, spares) {
        const ore = oreStillToMine(material, short);
        const left = ore.left();
        const here = left > 0 ? supply(deposit, left * deposit.quality, drones, spares, false) : null;
        const { marks, sentence, facts, notes } = here ? verdict(here, true, drones) : { marks: [], notes: [] };
        const countdown = () => {
            const node = timed('span', (span) => {
                const seconds = ore.left() / ore.rate;
                span.textContent = seconds > 0 ? duration(seconds) : 'mined';
                span.className = 'ready explained';
            });
            node.title = MINED_ENOUGH;
            return node;
        };
        const amountLeft = Math.ceil(left * ore.quality).toLocaleString();
        return {
            here,
            line: {
                way: here,
                where: [spotPlace(deposit), ' ', mark('mining', MINED_ENOUGH, 'explained ready'), ...marks],
                refined: amountLeft,
                time: countdown(),
                card: {
                    deposit,
                    note: 'Mining now',
                    why: MINED_ENOUGH,
                    get: here
                        ? mark(
                              `${here.runs === 1 ? '✓' : '⚠'} ${amountLeft} m³ more`,
                              sentence,
                              here.runs === 1 ? 'explained ready' : 'explained'
                          )
                        : 'Enough mined',
                    total: countdown(),
                    mined: (() => {
                        const node = timed('span', (span) => {
                            const so = minedSoFar();
                            span.textContent = so ? minedText(so) : '—';
                        });
                        node.title = MINED_SO_FAR;
                        return node;
                    })(),
                    fly: 'here',
                    mine: countdown(),
                    quality: `${(ore.quality * 100).toFixed(1)}%`,
                    ore: `${Math.ceil(left).toLocaleString()} m³ more`,
                    ...(facts ?? { carry: '—', drop: '—', stops: '—' }),
                    notes,
                },
            },
        };
    }

    const withAll = (lines) => addTimeForAll(lines, lines.map((line) => line.way));

    /**
     * Adds, for the opened comparison only, the spot nearest a station and the richest one, where they are not shown
     * already: whether to go far for quality, or stay close and fly back and forth.
     */
    function withChoices(lines, ways, drones) {
        const spot = (way) => `${way.deposit.x},${way.deposit.y}`;
        const shown = new Set(lines.filter((line) => line.way).map((line) => spot(line.way)));
        const toStation = (way) => Math.min(Infinity, ...dropOffChoices(way.deposit).map((station) => station.distance));
        // Worked out once for each spot, not again at every comparison of the sort
        const closeness = new Map(ways.map((way) => [way, toStation(way)]));
        const [near] = [...ways].sort((a, b) => closeness.get(a) - closeness.get(b) || b.deposit.quality - a.deposit.quality);
        const [rich] = [...ways].sort((a, b) => b.deposit.quality - a.deposit.quality || a.total - b.total);
        // For leaving it mining overnight: drones keep up and neither drone fuel nor the asteroid stops it first (a full
        // drop-off you can clear). Of those, the one closest to home, then the one that lasts longest
        const home = data.mining?.home;
        const [overnight] = home
            ? ways
                  .filter(endless)
                  .sort((a, b) => gap(a.deposit, home) - gap(b.deposit, home) || b.stop.seconds - a.stop.seconds)
            : [];
        const extra = [
            [
                overnight,
                'Nonstop near home: ',
                'The closest spot to your home station where drones keep up (∞), for leaving it running, such as ' +
                    'overnight. Neither drone fuel nor the asteroid runs out first; if the drop-off fills, Stops early? ' +
                    'says when, so make room there.',
            ],
            [near, 'Near a station: ', 'The spot closest to a station, for unloading and coming back.'],
            [rich, 'Best quality: ', 'The highest quality seen: less ore to mine, carry and refine.'],
        ];
        for (const [way, note, why] of extra) {
            if (!way || shown.has(spot(way))) continue;
            shown.add(spot(way));
            lines.push({ ...supplyLine(way, drones, note, why), cardOnly: true });
        }
        return withAll(lines);
    }

    // The game's refining times: alloys by the m³ made, Liquid Hydrogen by the m³ of Water put in, ore by the m³ of ore
    const REFINE_TIME = { steel: [30, 'm³ made'], titanium_steel: [30, 'm³ made'], fuel: [10, 'm³ of Water put in'] };
    const refineSpeed = () => data.mining?.multipliers?.refiningSpeed ?? 1;

    /** Seconds to refine what an alloy or fuel row is short of, with your refining talent */
    function alloySeconds(row) {
        const [each] = REFINE_TIME[row.id] ?? [30];
        const units = row.id === 'fuel' ? row.short * REFINED_FROM.fuel.water : row.short;
        return REFINED_FROM[row.id] && row.short > 0 ? Math.max(1, Math.ceil(units * each)) / refineSpeed() : 0;
    }

    /** The ore you hold that a material row counts on: m³ of ore, and the m³ it refines into */
    function oreUse(row) {
        if (REFINED_FROM[row.id] || MINED_ALLOYS[row.id] || !(row.ore > 0)) return { raw: 0, refined: 0, held: 0 };
        const held = oreHeld(row.id).total;
        const share = Math.min(1, Math.max(0, row.needed - row.refined - row.coming) / row.ore);
        return { raw: held * share, refined: row.ore * share, held };
    }

    const orePerSecond = (id) => (id === 'water' ? 5 : 10);

    /**
     * Seconds to refine the ore a material row counts on: what you hold that it uses, and what the first spot it
     * suggests would have you mine. 10 s a m³ of ore, 5 for ice.
     */
    function oreSeconds(row) {
        if (REFINED_FROM[row.id] || MINED_ALLOYS[row.id]) return 0;
        const used = oreUse(row).raw;
        const mined = row.short > 0 ? (sources(row)[0]?.way?.ore ?? 0) : 0;
        const ore = used + mined;
        return ore > 0 ? Math.ceil(ore * orePerSecond(row.id)) / refineSpeed() : 0;
    }

    /** A line for refining the ore you hold that a row counts on, or null when there is none */
    function heldOreLine(row) {
        const { raw, refined, held } = oreUse(row);
        if (!(raw > 0.005)) return null;
        const name = words(row.id);
        const speed = refineSpeed();
        const seconds = Math.ceil(raw * orePerSecond(row.id)) / speed;
        const places = oreHeld(row.id).places.map((entry) => `${amount(entry.total)} m³ ${entry.place}`);
        const title = [
            `Have counts your ${name} ore as the ${name} it refines into. Refining ${amount(raw)} m³ of it makes ` +
                `${amount(refined)} m³.`,
            `Your ${name} ore: ${places.join(', ')}.` + (raw < held - 0.005 ? ` This build needs ${amount(raw)} m³ of it.` : ''),
            `${orePerSecond(row.id)} s per m³ of ore` +
                (speed !== 1 ? `, ${Math.round((speed - 1) * 100)}% faster with your talent` : '') +
                `. Half that at a ${name} outpost. Included in the build time above, under refining.`,
        ].join('\n');
        return {
            where: [mark(`Refine ${amount(raw)} ore`, title)],
            refined: amount(refined),
            time: mark(duration(seconds), title),
            keep: true,
        };
    }

    /** How long refining what a row is short of takes, with your refining talent */
    function refineTime(row) {
        const [each, per] = REFINE_TIME[row.id] ?? [30, 'm³ made'];
        const speed = refineSpeed();
        const seconds = alloySeconds(row);
        return mark(
            duration(seconds),
            `Refining ${amount(row.short)} m³ of ${words(row.id)}: ${each} s per ${per}` +
                (speed !== 1 ? `, ${Math.round((speed - 1) * 100)}% faster with your talent` : '') +
                '. Half that at an outpost that specialises in it. Included in the build time above, under refining.'
        );
    }

    // Each plan's rows are new objects, so this only saves working out the same row twice in one drawing
    const sourceCache = new WeakMap();

    /** Where to mine a material, from the asteroids seen so far. The first line is the one to go by */
    function sources(row) {
        if (!sourceCache.has(row)) {
            const lines = findSources(row);
            // The ore you hold still needs refining: in place of a plain "Enough", or under the other lines
            const refine = heldOreLine(row);
            const plain = !row.short && !row.move;
            sourceCache.set(row, refine ? (plain ? [refine] : [...lines, refine]) : lines);
        }
        return sourceCache.get(row);
    }

    function findSources(row) {
        const only = (text) => [{ where: [text], refined: '', time: '' }];
        if (!row.short) {
            if (!row.move) return only('Enough');
            const { station, bring, title } = row.move;
            const cell = station
                ? element('span', { className: 'explained', title }, [`Enough · bring ${amount(bring)} from `, stationLink(station)])
                : mark(row.move.text, title);
            return [{ where: [cell], refined: '', time: '' }];
        }
        if (REFINED_FROM[row.id]) {
            const inputs = Object.keys(REFINED_FROM[row.id]).map(words).join(', ');
            return [{ where: [`Refine from ${inputs} (added below)`], refined: amount(row.short), time: refineTime(row) }];
        }
        if (MINED_ALLOYS[row.id]) return only(`Mine as an unrefined alloy (${MINED_ALLOYS[row.id]})`);
        const found = Object.values(data.asteroids).flatMap((asteroid) =>
            asteroid.deposits
                .filter((deposit) => deposit.material.replace(/ /g, '_') === row.id && deposit.mass >= MIN_MASS)
                .map((deposit) => ({
                    ...deposit,
                    x: asteroid.x,
                    y: asteroid.y,
                    asteroidId: asteroid.id,
                    distance: distanceTo(asteroid),
                    seenAt: asteroid.seenAt,
                }))
        );
        if (!found.length) return only('No deposit seen yet');

        const drones = data.mining ? fleetStats() : [];
        const spares = data.mining ? sparedLasers() : new Map();
        const ways = found.map((deposit) => supply(deposit, row.short, drones, spares)).filter(Boolean);
        const mined = oreStillToMine(row.id, row.short)
            ? found.find((deposit) => deposit.asteroidId === data.mining.asteroidId)
            : null;
        const fewer = 'Another spot that needs fewer restarts than the one above.';
        const part = 'A faster spot, but mining stops there before you have enough.';
        if (mined) {
            // The spot being mined comes first, with its countdown. Others only if they are better
            const { here, line } = minedLine(mined, row.id, row.short, drones, spares);
            const others = here ? ways.filter((way) => way.deposit.asteroidId !== mined.asteroidId) : [];
            const [steadier] = [...others].sort((a, b) => a.runs - b.runs || a.total - b.total);
            const [soonest] = [...others].sort((a, b) => a.total - b.total);
            if (steadier && steadier.runs < here.runs) return withChoices([line, supplyLine(steadier, drones, 'Instead: ', fewer)], ways, drones);
            if (soonest && soonest.total < (here.total * 2) / 3) {
                const why = soonest.runs > 1 ? part : 'A spot that would be done sooner.';
                return withChoices([line, supplyLine(soonest, drones, 'Sooner: ', why)], ways, drones);
            }
            return withChoices([line], ways, drones);
        }
        if (ways.length) {
            // The fewest restarts first, then the soonest done. A much sooner one that needs more is offered too
            const [pick] = [...ways].sort((a, b) => a.runs - b.runs || a.total - b.total);
            const [soonest] = [...ways].sort((a, b) => a.total - b.total);
            const lines = [supplyLine(pick, drones)];
            if (soonest.runs > pick.runs && soonest.total < (pick.total * 2) / 3) {
                lines.push(supplyLine(soonest, drones, 'Faster for part: ', part));
            }
            return withChoices(lines, ways, drones);
        }
        const nearest = [...found].sort((a, b) => (a.distance ?? 0) - (b.distance ?? 0) || b.quality - a.quality)[0];
        const best = [...found].sort((a, b) => b.quality - a.quality)[0];
        const none = data.mining && ownRate(row.id) === null;
        const describe = (deposit, note, why) => ({
            where: [
                note ? mark('↳ ', why) : '',
                spotPlace(deposit),
                none ? ' · ' : '',
                none ? mark('no laser', `No ${words(row.id)} laser fitted, and the tracker has not seen one you own.`) : '',
            ],
            refined: Math.ceil(row.short).toLocaleString(),
            time: mark('—', 'No time without a laser to reckon it by.'),
            card: {
                deposit,
                note: note.replace(': ', ''),
                why,
                get: `${Math.ceil(row.short).toLocaleString()} m³`,
                total: '—',
                fly: data.mining?.flightSeconds ? duration((deposit.distance ?? 0) * data.mining.flightSeconds) : '—',
                mine: '—',
                quality: `${(deposit.quality * 100).toFixed(1)}%`,
                ore: `${Math.ceil(row.short / deposit.quality).toLocaleString()} m³`,
                carry: '—',
                drop: '—',
                stops: '—',
                notes: none ? [`No ${words(row.id)} laser of yours has been seen.`] : [],
            },
        });
        const same = nearest.x === best.x && nearest.y === best.y;
        return same
            ? [describe(nearest, '')]
            : [describe(nearest, ''), describe(best, 'Best quality: ', 'The highest quality seen.')];
    }

    const CARD_ROWS = [
        ['get', 'You get'],
        ['mined', 'Mined so far'],
        ['total', 'Out and mining', 'Flying there from where you are now, then mining until you have enough or mining stops. One way: the flight back is in All done.'],
        ['all', 'All of it mined', 'Until all the ore is mined, with any trips to unload and come back when mining stops. You are still out at the spot: the flight back is in All done.'],
        ['whole', 'All done', 'Until it is all refined and at your home station: the flight back, refining, and carrying it home included.'],
        ['refining', 'Refining', 'Ore in, refined out, and the time, at the station the All done reckoning uses. Hover for where and when.'],
        ['holds', 'Holds to unload'],
        ['coins', 'Slingshot coins'],
        ['sling', 'By slingshot', 'All of it mined, if you took the slingshots that would help. Each costs a silver coin.'],
        ['fly', 'Flying'],
        ['mine', 'Mining'],
        ['quality', 'Quality'],
        ['ore', 'Ore to mine'],
        ['carry', 'Drones carry'],
        ['drop', 'Drop-off'],
        ['stops', 'Stops early?'],
        ['seen', 'Last seen'],
    ];

    const STALE = 12 * 3600; // Past this, what was on an asteroid may well have changed

    /** How long since the game last sent an asteroid, to the hour, and whether that is long enough to doubt it */
    function lastSeen(seenAt) {
        const age = serverNow() - seenAt;
        const hours = Math.floor(age / 3600);
        const text = hours < 1 ? '<1h ago' : hours < 48 ? `${hours}h ago` : `${Math.floor(hours / 24)}d ago`;
        return { text, stale: age > STALE };
    }

    const STALE_NOTE =
        'Not seen for over 12 hours: others may have mined it, or it may be gone. Fly near it to see it again.';

    function seenCell(seenAt) {
        const { text, stale } = lastSeen(seenAt);
        return stale ? mark(`⚠ ${text}`, STALE_NOTE, 'explained stale') : text;
    }

    /** The spots side by side, one column each, then what to do first */
    function comparison(cards) {
        const head = cards.map((card) =>
            element('th', {}, [
                spotPlace(card.deposit),
                card.note ? mark(` ${card.note.toLowerCase()}`, card.why, 'muted') : '',
            ])
        );
        for (const card of cards) {
            const { seenAt, x, y } = card.deposit;
            // Others' names come only from the shared map, with a member key. A sighting without one is your own
            const by = data.asteroids[`${x},${y}`]?.seenBy;
            const who = by ? mark(by, `Seen by ${by}, from the shared map.`) : mark('you', 'Seen by you: your own tracker saw it.');
            card.seen = seenAt ? element('span', {}, [seenCell(seenAt), ' · ', who]) : undefined;
        }
        // A row no spot has anything for is left out
        const body = CARD_ROWS.filter(([key]) => cards.some((card) => card[key] !== undefined)).map(([key, label, tip]) =>
            element(
                'tr',
                { className: key === 'get' || key === 'whole' ? 'lead' : '' },
                [tip ? mark(label, tip) : label, ...cards.map((card) => card[key] ?? '—')].map((value) =>
                    element('td', {}, [value])
                )
            )
        );
        const grid = element('table', {}, [element('tr', {}, [element('th'), ...head]), ...body]);

        // Each thing to do once: what every spot needs, then each spot's own under its name, as they are choices
        const shared = [...new Set(cards.flatMap((card) => card.notes))].filter((note) =>
            cards.every((card) => card.notes.includes(note))
        );
        const groups = [
            ...(shared.length ? [[cards.length > 1 ? 'Whichever you choose' : '', shared]] : []),
            ...cards
                .map((card) => [
                    `If you go to ${card.deposit.x}, ${card.deposit.y}`,
                    card.notes.filter((note) => !shared.includes(note)),
                ])
                .filter(([, notes]) => notes.length),
        ];
        const todo = groups.length
            ? [
                  element('div', { className: 'title', textContent: 'Before you go' }),
                  ...groups.flatMap(([heading, notes]) => [
                      ...(heading && cards.length > 1 ? [element('div', { className: 'muted', textContent: heading })] : []),
                      element('ul', {}, notes.map((note) => element('li', { textContent: note }))),
                  ]),
              ]
            : [];
        return element('div', { className: 'card' }, [grid, ...todo]);
    }

    /** A material's rows: the spot to go by, any other worth knowing, and the details once opened */
    function materialRows(entry, cells) {
        const lines = sources(entry);
        const cards = lines.map((line) => line.card).filter(Boolean);
        const open = cards.length > 0 && openSources.has(entry.id);
        // An arrow before the name says the row opens, as on the Inventory tab
        if (cards.length) {
            const arrow = mark(
                open ? '▾' : '▸',
                open ? 'Click the row to close the comparison' : 'Click the row to compare spots for this material side by side',
                'explained'
            );
            cells = [element('span', {}, [arrow, ' ', cells[0]]), ...cells.slice(1)];
        }
        // Opened, the box below covers every spot, so only the first line stays, and refining what you hold.
        // Spots added only for comparing are never a line of their own
        const rows = (open ? lines.filter((line, index) => !index || line.keep) : lines.filter((line) => !line.cardOnly)).map((line, index) =>
            row([
                ...(index ? ['', '', '', ''] : cells),
                element('span', {}, line.where),
                line.refined,
                line.time,
            ])
        );
        // No rule between the lines of one material
        for (const node of open ? rows : rows.slice(0, -1)) node.className = 'joined';
        if (!cards.length) return rows;
        for (const node of rows) {
            node.style.cursor = 'pointer';
            node.addEventListener('click', () => {
                if (!openSources.delete(entry.id)) openSources.add(entry.id);
                render();
            });
        }
        if (open) {
            const cell = element('td', { colSpan: 7 }, [comparison(cards)]);
            rows.push(element('tr', {}, [cell]));
        }
        return rows;
    }

    // ---- A list you can type into, for choosing what to build

    const GROUPS = [
        ['p', 'Printed'],
        ['f', 'Fabricated'],
        ['s', 'Ships'],
    ];

    /** A text box that lists the recipes matching what you type. Enter takes the highlighted one */
    function picker(current, choose) {
        const chosen = RECIPES[current] ? words(current) : '';
        const input = element('input', { type: 'search', placeholder: 'Type to find what to build', value: chosen });
        input.setAttribute('data-picker', '');
        input.setAttribute('autocomplete', 'off');
        const list = element('div', { className: 'options', hidden: true });
        let matches = [];
        let at = 0;

        const show = (query) => {
            const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
            matches = [];
            const nodes = GROUPS.flatMap(([kind, label]) => {
                const found = Object.keys(RECIPES)
                    .filter((id) => RECIPES[id][0] === kind)
                    .filter((id) => terms.every((term) => `${words(id)} ${label}`.toLowerCase().includes(term)))
                    .sort((a, b) => words(a).localeCompare(words(b)));
                if (!found.length) return [];
                const options = found.map((id) => {
                    const option = element('div', { className: 'option', textContent: words(id) });
                    // Before the box loses focus and closes the list
                    option.addEventListener('mousedown', (event) => {
                        event.preventDefault();
                        choose(id);
                    });
                    matches.push({ id, option });
                    return option;
                });
                return [element('div', { className: 'muted small', textContent: label }), ...options];
            });
            list.replaceChildren(...(nodes.length ? nodes : [element('div', { textContent: 'Nothing matches.' })]));
            list.hidden = false;
            // Enter should take a name that starts with what you typed: "wayf" is the Wayfarer, not a Wayfarer Bay
            const typed = query.trim().toLowerCase();
            highlight(Math.max(0, matches.findIndex(({ id }) => typed && words(id).toLowerCase().startsWith(typed))));
        };
        const highlight = (index) => {
            if (!matches.length) return;
            at = (index + matches.length) % matches.length;
            matches.forEach(({ option }, i) => (option.className = i === at ? 'option on' : 'option'));
            matches[at].option.scrollIntoView?.({ block: 'nearest' });
        };

        input.addEventListener('focus', () => {
            input.select?.();
            show('');
        });
        input.addEventListener('input', () => show(input.value));
        input.addEventListener('keydown', (event) => {
            if (event.key === 'ArrowDown' || event.key === 'ArrowUp') highlight(at + (event.key === 'ArrowDown' ? 1 : -1));
            else if (event.key === 'Enter' && matches[at]) choose(matches[at].id);
            else if (event.key === 'Escape') input.blur();
            else return;
            event.preventDefault();
        });
        input.addEventListener('blur', () => {
            list.hidden = true;
            input.value = chosen;
        });
        return element('div', { className: 'picker' }, [input, list]);
    }

    const quantityInput = (value, onChange) => {
        const input = element('input', { type: 'number', min: '1', step: '1', value });
        input.style.width = '5em';
        input.addEventListener('change', () => onChange(Math.max(1, Math.floor(Number(input.value) || 1))));
        return input;
    };

    // Each entry is how many to have: what you hold and are making counts toward it
    const craftLog = () =>
        (ui.craftList ?? []).filter((entry) => RECIPES[entry.id]).map(({ id, qty }) => ({ id, qty, target: true }));
    const saved = (list) => list.map(({ id, qty }) => ({ id, qty }));

    /** One item, to look at before deciding to build it */
    function craftContent() {
        const item = ui.craftItem;
        const choose = picker(item, (id) => setUi({ craftItem: id }));
        const quantity = quantityInput(ui.craftQty, (craftQty) => setUi({ craftQty }));
        if (!RECIPES[item]) return [element('div', { className: 'build' }, [choose, quantity])];

        const logged = craftLog().find((entry) => entry.id === item)?.qty ?? 0;
        const add = element('button', {
            type: 'button',
            textContent: 'Add to craft log',
            title:
                'The Craft log tab adds up everything you want to build. There, the number is how many to have: ' +
                'ones you hold or are making count toward it.',
        });
        add.addEventListener('click', () => {
            const rest = saved(craftLog().filter((entry) => entry.id !== item));
            setUi({ craftList: [...rest, { id: item, qty: logged + ui.craftQty }] });
        });
        return [
            element('div', { className: 'build' }, [choose, ' × ', quantity, ' ', add]),
            ...(logged ? [element('div', { className: 'ready', textContent: `In your craft log: × ${logged}` })] : []),
            ...planContent([{ id: item, qty: ui.craftQty }]),
        ];
    }

    /** Everything you have said you want to build, planned together */
    function logContent() {
        const list = craftLog();
        if (!list.length) {
            return [element('p', { textContent: 'Nothing yet. Choose an item on the Craft tab and add it.' })];
        }
        const entries = list.map((entry, index) => {
            const quantity = quantityInput(entry.qty, (qty) =>
                setUi({ craftList: saved(list.map((other, at) => (at === index ? { ...other, qty } : other))) })
            );
            quantity.title =
                'How many to have. Ones you hold, have fitted or are making count toward it, so to make more of ' +
                'something you own, enter the total you want.';
            const remove = element('button', { type: 'button', textContent: '✕', title: 'Take off the craft log' });
            remove.addEventListener('click', () => setUi({ craftList: saved(list.filter((_, at) => at !== index)) }));
            const name = element('span', { className: 'title', textContent: words(entry.id) });
            // Only as wide as the name, so the amount and ✕ sit right beside it rather than across the panel
            name.style.flex = '0 1 auto';
            const line = element('div', { className: 'build' }, [name, ' × ', quantity, remove]);
            line.style.alignItems = 'center';
            return line;
        });
        return [...entries, ...planContent(list)];
    }

    /** A table no wider than what is in it, without dotted underlines */
    function narrow(node) {
        node.className = 'plain';
        return node;
    }

    /** Whether you have a ship's blueprint, and if not what making one takes, step by step */
    function blueprintContent(blueprint, plan) {
        const { hull, tier, need, source, make, fee, remote } = blueprint;
        const name = words(hull);
        const about =
            'Assembly at a shipyard needs the matching blueprint, one for each. Engines, lasers and bays are built ' +
            'separately.';
        if (!need) {
            return [element('div', { className: 'ready', textContent: `${name} blueprint: you have one.`, title: about })];
        }
        const none = element('div', {
            textContent: `${name} blueprint: none seen.`,
            title: `${about} Check the Blueprints tab of your home station's inventory, or the station market.`,
        });
        if (!source) return [none];
        const choose = element('input', { type: 'checkbox', checked: ui.makeBlueprint });
        choose.addEventListener('change', () => setUi({ makeBlueprint: choose.checked }));
        const toggle = element(
            'label',
            {
                title:
                    'Adds the design packages to the materials and jobs below. Untick it if you will buy the ' +
                    'blueprint, or have already started making one.',
            },
            [choose, ` Make it from a ${words(source)}`]
        );
        if (!make) return [none, element('div', {}, [toggle])];

        const count = BLUEPRINT_PACKAGES * need;
        const job = plan.jobs.find((entry) => entry.id === blueprint.package);
        const held = job ? count - Math.min(count, job.make) : 0;
        const short = Number.isFinite(data.mining?.credits) && data.mining.credits < fee;
        // Copying time at base speed, by the game's own rule
        const hours = remote || /^(wayfarer|dart)/.test(hull) ? tier * 2 : [0, 2, 6, 12, 24][tier];
        const steps = [
            `Print ${count} ${words(blueprint.package)}s${held ? ` (${held} held or printing)` : ''}.`,
            remote
                ? `Leave your ${words(source)} at a shipyard that builds the ${name}.`
                : `Switch ships, leaving your ${words(source)} at a shipyard that builds the ${name}.`,
            `Shipyard → Blueprints → Create next-tier blueprint. Deliver all the packages at once: the ` +
                `${words(source)} is unavailable from the start, and the timer waits for the last one.`,
            `Redeem it when the timer ends: ${hours}h at base speed without your ${words(source)}. Then it is back.`,
            `Build the ${name} with “Upgrade existing ship” unticked. It takes ${duration(RECIPES[hull][1])} at base ` +
                `speed, and you can fly your ${words(source)} all that time.`,
        ];
        const level = PILOT_LEVEL[tier];
        const after = remote
            ? []
            : [`The new ship arrives with no engine fitted. Flying it takes Captain level ${level}.`];
        return [
            none,
            element('div', {}, [toggle]),
            element('div', {
                className: short ? 'stale' : '',
                textContent:
                    `Fee: ${credits(fee)} C` +
                    (Number.isFinite(data.mining?.credits) ? ` · you have ${credits(data.mining.credits)} C` : ''),
                title: 'What the shipyard charges to make the blueprint. Buying one is a different price.',
            }),
            element(
                'ol',
                {
                    title:
                        'Using “Upgrade existing ship” instead takes fewer materials, but consumes the old ship as ' +
                        'construction starts, leaving you without it until the new one is built.',
                },
                steps.map((textContent) => element('li', { textContent }))
            ),
            ...after.map((textContent) => element('div', { className: 'muted', textContent })),
        ];
    }

    /** A station's name that outlines it on the map when clicked, as coordinates do. Plain text if its place is unknown */
    function stationLink(name) {
        const station = Object.values(data.stations).find((entry) => entry.name === name && entry.x !== undefined);
        if (!station) return name;
        const node = coordinates(station);
        node.textContent = name;
        node.title = `${name} at ${station.x}, ${station.y}. Click to outline it on the map; click again to remove the outline.`;
        node.addEventListener('click', (event) => event.stopPropagation());
        return node;
    }

    /** Your home blueprint hold. Data saved before 1.25.1 kept only the ids */
    function homeBlueprints() {
        return (data.mining?.blueprints ?? [])
            .map((entry) => (typeof entry === 'string' ? { kind: 'printed', id: entry, amount: 1 } : entry))
            .filter((entry) => entry?.id);
    }

    /** Your home station's name, where its equipment, crystal and blueprint holds are */
    function homePlace() {
        const home = data.mining?.home;
        return Object.values(data.stations).find((s) => s.x === home?.x && s.y === home?.y)?.name ?? 'Home station';
    }

    /** The station a place in the stock list is at. null for your ship's cargo, which goes where you go */
    function stationOfPlace(place) {
        if (place === 'Ship cargo') return null;
        return place.replace(/ market, (ready to collect|listed for sale)$/, '');
    }

    /**
     * Where you would likely build: the station holding the most of what the plan needs. Each material row it does
     * not cover gets a note of what to bring, and from where.
     * @returns {?string} The station's name, or null when no stock is seen anywhere
     */
    function buildPlace(plan) {
        const at = (row, place) => {
            const here = plan.where[row.id]?.[place];
            return here ? here.refined + here.ore : 0;
        };
        const score = new Map();
        for (const row of plan.materials) {
            const by = new Map();
            for (const place of Object.keys(plan.where[row.id] ?? {})) {
                const station = stationOfPlace(place);
                if (station) by.set(station, (by.get(station) ?? 0) + at(row, place));
            }
            for (const [station, held] of by) score.set(station, (score.get(station) ?? 0) + Math.min(row.needed, held));
        }
        const [hub] = [...score.entries()].sort((a, b) => b[1] - a[1])[0] ?? [];
        if (!hub) return null;
        for (const row of plan.materials) {
            if (row.short) continue;
            const places = Object.keys(plan.where[row.id] ?? {});
            const near = places
                .filter((place) => [hub, null].includes(stationOfPlace(place)))
                .reduce((sum, place) => sum + at(row, place), 0);
            const bring = row.needed - row.coming - near;
            if (!(bring > 0.005)) continue;
            const others = new Map();
            for (const place of places) {
                const station = stationOfPlace(place);
                if (station && station !== hub) others.set(station, (others.get(station) ?? 0) + at(row, place));
            }
            const from = [...others.entries()].filter(([, held]) => held > 0).sort((a, b) => b[1] - a[1]);
            if (!from.length) continue;
            const one = from[0][1] >= bring - 0.005;
            // The stations to call at: the one with the most, then others until there is enough
            const stops = [];
            let left = bring;
            for (const [station, held] of from) {
                if (!(left > 0.005)) break;
                stops.push(station);
                left -= held;
            }
            row.move = {
                stops,
                bring,
                station: one ? from[0][0] : null,
                text: `Enough · bring ${amount(bring)} from ${one ? from[0][0] : 'other stations'}`,
                title: [
                    `${amount(near)} of the ${amount(row.needed)} needed is at ${hub}${near > 0 ? ' or in your cargo' : ''}.`,
                    ...from.map(([station, held]) => `${station}: ${amount(held)}`),
                    `${hub} is taken as where you build, as it holds the most of what this needs.`,
                    ...(pickupTrip(hub, stops)?.lines ?? []),
                ].join('\n'),
            };
        }
        return hub;
    }

    /**
     * One trip to fetch what is elsewhere: from where you are to each station, nearest first, and back to where you
     * build. Flying straight unless Settings plans by slingshot; a slingshot that would save time is shown beside.
     * @returns {?{seconds: number, saving: number, lines: string[], legs: object[]}}
     */
    function pickupTrip(hub, stops) {
        const find = (name) => Object.values(data.stations).find((station) => station.name === name && station.x !== undefined);
        const end = find(hub);
        let at = data.position ?? end;
        if (!end || !at || !(data.mining?.flightSeconds > 0)) return null;
        const todo = stops.map(find).filter(Boolean);
        const legs = [];
        while (todo.length) {
            todo.sort((a, b) => gap(at, a) - gap(at, b));
            const next = todo.shift();
            legs.push({ to: next, trip: travel(at, next), distance: gap(at, next) });
            at = next;
        }
        if (gap(at, end) > 0) legs.push({ to: end, trip: travel(at, end), distance: gap(at, end) });
        const limit = FLIGHT_LIMIT[data.mining.shipTier] ?? 50;
        const seconds = legs.reduce((sum, leg) => sum + leg.trip.seconds, 0);
        const saving = legs.reduce((sum, leg) => sum + slingSaving(leg.trip), 0);
        const lines = [
            'Pickup trip, from where you are now:',
            ...legs.map((leg, index) => {
                const sling = leg.trip.sling
                    ? ` (${duration(leg.trip.sling.seconds)} by slingshot, ${leg.trip.sling.board.name} → ${leg.trip.sling.arrive.name})`
                    : '';
                const far = leg.distance > limit ? ', too far for one flight' : '';
                return `${index + 1}. ${leg.to.name} at ${leg.to.x}, ${leg.to.y}: ${duration(leg.trip.direct)}${sling}${far}`;
            }),
            `${duration(seconds)} of flying in all` + (saving >= 60 ? `, or ${duration(seconds - saving)} using slingshots.` : '.'),
        ];
        return { seconds, saving, lines, legs };
    }

    /** The pickup trip for everything a plan has to bring, as a line under "Building at", with its legs */
    function pickupContent(hub, plan) {
        const stops = [...new Set(plan.materials.flatMap((row) => row.move?.stops ?? []))];
        const route = stops.length ? pickupTrip(hub, stops) : null;
        if (!route) return [];
        const what = (station) =>
            plan.materials
                .filter((row) => row.move?.stops.includes(station))
                .map((row) => words(row.id))
                .join(', ');
        const legs = route.legs.map((leg, index) => {
            const parts = [index ? ' → ' : '', stationLink(leg.to.name), ' (', coordinates(leg.to), `) ${duration(leg.trip.direct)}`];
            if (leg.distance > (FLIGHT_LIMIT[data.mining.shipTier] ?? 50)) {
                parts.push(mark(' ⚠', `⚠ = ${leg.distance.toFixed(0)} away, too far for one flight: stop on the way, or take the slingshot`));
            }
            if (leg.trip.sling) parts.push(' · ', mark(`${duration(leg.trip.sling.seconds)} by slingshot`, slingTitle(leg.trip)));
            const items = stops.includes(leg.to.name) ? what(leg.to.name) : '';
            if (items) parts.push(mark(` [${items}]`, `Pick up ${items} here`, 'explained muted'));
            return element('span', {}, parts);
        });
        const total =
            ` · ${duration(route.seconds)} in all` +
            (route.saving >= 60 ? `, ${duration(route.seconds - route.saving)} with slingshots` : '');
        return [
            element('p', {}, [
                mark('Pickup trip: ', route.lines.join('\n'), 'explained'),
                ...legs,
                total,
            ]),
        ];
    }

    /** Blueprints, time, materials and jobs for a list of things to build */
    function planContent(list) {
        const content = [];
        const plan = craftPlan(list);
        const hub = buildPlace(plan);
        const { multipliers = {} } = data.mining ?? {};
        const speeds = {
            p: multipliers.printingSpeed ?? 1,
            f: multipliers.fabricationSpeed ?? 1,
            s: multipliers.shipyardSpeed ?? 1,
        };
        const work = (jobs, kind) =>
            jobs.filter((job) => job.kind === kind).reduce((sum, job) => sum + job.seconds, 0) / speeds[kind];
        const printing = work(plan.jobs, 'p');
        const fabricating = work(plan.jobs, 'f');
        const assembling = work(plan.jobs, 's'); // At a shipyard
        const scratch = craftPlan(list, true).jobs;
        // Refining the ore and alloys still needed. Not in the total, which starts from refined materials
        const refining = plan.materials.reduce((sum, row) => sum + alloySeconds(row) + oreSeconds(row), 0);
        const total = work(scratch, 'p') + work(scratch, 'f') + work(scratch, 's');
        // What you hold, with anything still in production in parentheses. Hovering says where it is. Ore you hold is
        // shown apart, as the m³ it refines into
        const holding = (id, type, total, coming, ore = 0) => {
            const held = ore > 0.005 ? `${amount(total - ore)} + ${amount(ore)} ore` : amount(total);
            const where = whereabouts(id, type, plan.where, plan.made, plan.skipped);
            return element('span', {
                className: 'explained',
                textContent: coming > 0 ? `${held} (+${amount(coming)})` : held,
                title:
                    ore > 0.005
                        ? `${where}\n\n"ore" is ${words(id)} ore you hold, as the m³ it refines into. It still needs refining.`
                        : where,
            });
        };
        const waiting = () => plan.jobs.reduce((sum, part) => sum + waitingOn(plan, part, speeds), 0);
        // Remaining and total for one row of the jobs table
        const jobTime = (part) =>
            timed('span', (node) => {
                const left = part.seconds / speeds[part.kind] + waitingOn(plan, part, speeds);
                const whole = scratch.find((other) => other.id === part.id)?.seconds ?? 0;
                node.textContent = `${left > 0 ? duration(left) : 'done'} / ${duration(whole / speeds[part.kind])}`;
                node.className = left > 0 ? '' : 'ready';
            });
        const heading = timed('h4', (node) => {
            const left = refining + printing + fabricating + assembling + waiting();
            node.textContent = `Build time: ${duration(left)} remaining / ${duration(total)} total`;
        });
        heading.title =
            'Remaining: refining what is still needed, the jobs still to start, and the time left on running jobs ' +
            'whose parts this needs. Total: making every part from refined materials. Jobs are counted one after ' +
            'another. Refining counts the ore you hold that this uses and the ore the first spot for each material ' +
            'has you mine, at a normal station (half that at a specialised outpost). Flying, mining and the ' +
            'blueprint timer are not included.';
        const owned = (hull) => {
            const ships = (data.mining?.ships ?? []).filter((ship) => hullOf(ship) === hull);
            const coming = ships.filter(underConstruction).length;
            return coming ? `${ships.length - coming} (+${coming})` : String(ships.length);
        };
        for (const blueprint of blueprintNeeds(list)) content.push(...blueprintContent(blueprint, plan));
        content.push(
            heading,
            timed('div', (node) => {
                node.className = 'muted';
                const toQueue = [
                    refining > 0 ? `refining ${duration(refining)}` : '',
                    printing > 0 ? `printing ${duration(printing)}` : '',
                    fabricating > 0 ? `fabricating ${duration(fabricating)}` : '',
                    assembling > 0 ? `assembling ${duration(assembling)}` : '',
                ].filter(Boolean);
                const running = waiting();
                node.textContent = [
                    toQueue.length ? `Still to queue: ${toQueue.join(', ')}` : 'Everything is queued',
                    running > 0 ? `Waiting on running jobs: ${duration(running)}` : '',
                ]
                    .filter(Boolean)
                    .join(' · ');
            }),
            element('h4', { textContent: 'Materials (refined m³)' }),
            ...(hub
                ? [
                      element('p', {
                          className: 'muted explained',
                          textContent: `Building at ${hub}, which holds the most of these.`,
                          title:
                              'Have counts your stock everywhere. Where a material is enough only with what is at other ' +
                              'stations, Where says how much to bring and from where. Your ship\'s cargo counts as with you.',
                      }),
                      ...pickupContent(hub, plan),
                  ]
                : []),
            !plan.materials.length
                ? element('p', {
                      className: 'ready',
                      textContent: 'None needed: the parts are already made or in production.',
                  })
                : narrow(table(
                [
                    'Material',
                    'Need',
                    ['Have', 'Everything you hold. "+ N ore" is ore you hold, as the m³ it refines into. (+ ) is in your jobs, not collected yet'],
                    ['Short', 'Need, less what you have and what is in production'],
                    ['Where', 'Click a row for the ore, the flying and mining time, and why mining would stop.'],
                    ['Refined', 'm³ that spot, or refining the ore you hold, gets you'],
                    ['Time', 'Flying there and mining that much, or refining it'],
                ],
                plan.materials.flatMap((entry) => {
                    return materialRows(entry, [
                        words(entry.id),
                        list.length > 1
                            ? element('span', {
                                  className: 'explained',
                                  textContent: amount(entry.needed),
                                  title: Object.entries(entry.uses)
                                      .filter(([, value]) => value > 0.005)
                                      .map(([item, value]) => `${words(item)}: ${amount(value)}`)
                                      .join('\n'),
                              })
                            : amount(entry.needed),
                        holding(entry.id, 'refined', entry.refined + entry.ore, entry.coming, entry.ore),
                        element('span', { textContent: amount(entry.short), className: entry.short ? '' : 'ready' }),
                    ]);
                })
            )),
            element('h4', { textContent: 'Jobs, in order' }),
            table(
                [
                    'Item',
                    ['Type', 'Printed or fabricated'],
                    ['Need', 'How many this build uses'],
                    ['Make', 'How many are still to be made'],
                    'Have',
                    ['Time', 'Remaining / total. Remaining counts running jobs this needs; total is making them all from nothing'],
                ],
                plan.jobs.map((job) =>
                    row([
                        words(job.id),
                        { p: 'Print', f: 'Fabricate', s: 'Assemble' }[job.kind],
                        String(job.needed),
                        String(job.make),
                        job.kind === 's'
                            ? element('span', {
                                  className: 'explained',
                                  textContent: owned(job.id),
                                  title: 'Ships of this kind you own. (+ ) is at the shipyard',
                              })
                            : holding(job.id, 'printed', job.have, job.coming),
                        jobTime(job),
                    ])
                )
            ),
            element('p', { className: 'muted', textContent: `Counted: ${plan.places.join(', ')}.` }),
            element('p', {
                className: 'muted',
                textContent: list.every((entry) => HULLS[entry.id])
                    ? 'Skill levels and fees are not checked.'
                    : 'Skill levels, design packages, blueprints and fees are not checked.',
            })
        );
        return content;
    }

    function droneContent() {
        const mining = data.mining;
        if (!mining?.lasers.length) {
            return [element('p', { textContent: 'No mining laser seen yet. Reload the game with a laser fitted.' })];
        }
        const materials = [...new Set(mining.lasers.flatMap((laser) => laser.materials ?? []))];
        const material = materials.includes(ui.material)
            ? ui.material
            : materials.includes(mining.material)
              ? mining.material
              : materials[0];
        const rate = miningRate(material);
        const drones = fleetStats();
        const limit = Math.min(2 + Math.floor(mining.operatorLevel / 10), mining.bayCapacity);
        const max = sustainableDistance(drones, rate);

        const choose = (options, value, onChange) => {
            const select = element(
                'select',
                {},
                options.map(([key, textContent]) => element('option', { value: key, textContent }))
            );
            select.value = value;
            select.addEventListener('change', () => onChange(select.value));
            return select;
        };
        const number = (value, properties, onChange) => {
            const input = element('input', { type: 'number', min: '0', value, ...properties });
            input.style.width = '6em';
            input.addEventListener('change', () => onChange(input.value));
            return input;
        };
        const changeFleet = (change) => {
            const next = fleet().map((entry) => ({ ...entry }));
            change(next);
            setUi({ fleet: next });
        };

        // Drops your what-if choices, so the fleet, distance and material follow the game again
        const reset = element('button', { textContent: 'Use my current stats' });
        reset.addEventListener('click', () => setUi({ fleet: null, distance: '', material: null }));

        const fleetRowsShown = fleet().map((entry, index) => {
            const remove = element('button', { textContent: '✕', title: 'Remove' });
            remove.addEventListener('click', () => changeFleet((next) => next.splice(index, 1)));
            return row([
                choose(
                    Object.entries(DRONES).map(([id, drone]) => [id, drone.name]),
                    entry.id,
                    (id) => changeFleet((next) => (next[index].id = id))
                ),
                number(entry.qty, { step: '1' }, (qty) =>
                    changeFleet((next) => (next[index].qty = Math.max(0, Math.floor(Number(qty) || 0))))
                ),
                remove,
            ]);
        });
        const add = element('button', { textContent: '+ Add drone type' });
        add.addEventListener('click', () =>
            changeFleet((next) => next.push({ id: 'hauling_drone_t1_capacity', qty: 1 }))
        );

        const automatic = haulDistance(data.position ?? dropOff() ?? { x: 0, y: 0 });
        const distance = ui.distance === '' ? (automatic ?? 0) : Math.max(0, Number(ui.distance) || 0);
        const carried = hauling(drones, distance);
        const flying = drones.filter((drone) => distance > 0 && distance <= drone.range);
        const fuel = flying.reduce((sum, drone) => sum + ((drone.qty * drone.burn) / drone.seconds) * 3600, 0);
        const line = (textContent, className = '') => element('p', { textContent, className });
        const results = [
            element('h4', { textContent: `Sustainable up to ${max.toFixed(2)} distance` }),
            line(`Mining ${words(material)}: ${rate.toFixed(3)} m³/s`),
            element('p', {}, [
                'At distance ',
                number(ui.distance, { step: 'any', placeholder: distance.toFixed(2) }, (value) =>
                    setUi({ distance: value })
                ),
                ` hauling ${carried.toFixed(3)} m³/s, fuel ${fuel.toFixed(2)} m³/h flying nonstop`,
            ]),
        ];
        if (carried >= rate || distance === 0) results.push(line('Drones keep up.', 'ready'));
        else if (mining.cargo) results.push(line(`An empty hold fills in ${duration(mining.cargo / (rate - carried))}.`));
        results.push(
            table(
                ['Drone', 'Load m³', 'Round trip', 'Fuel/trip m³'],
                drones.map((drone) =>
                    row([
                        `${drone.name} × ${drone.qty}`,
                        drone.cargo.toFixed(1),
                        distance <= drone.range ? duration(2 * distance * drone.seconds) : 'out of range',
                        (2 * distance * drone.burn).toFixed(2),
                    ])
                )
            )
        );

        const count = drones.reduce((sum, drone) => sum + drone.qty, 0);
        if (!mining.bayCapacity) results.push(line('You have no drone bay fitted. This is a plan.', 'muted'));
        else if (count > limit) results.push(line(`You can run ${limit} drones at most right now.`, 'muted'));
        if (drones.some((drone) => drone.tier > mining.shipTier)) {
            results.push(line('Some drones are above your ship tier.', 'muted'));
        }

        // Drones that keep up only fly as often as there is a load
        const burnt = carried > rate ? (fuel * rate) / carried : fuel;
        results.push(...fuelComparison(burnt));

        return [
            reset,
            element('p', {}, [
                `${mining.lasers.map((laser) => laser.name).join(', ')}, mining `,
                choose(
                    materials.map((id) => [id, words(id)]),
                    material,
                    (value) => setUi({ material: value })
                ),
            ]),
            table(['Drone type', 'Quantity', ''], fleetRowsShown),
            add,
            ...results,
        ];
    }

    /** What the two drone fuels cost at each market seen. Both give the same range, so a m³ of either goes as far */
    function fuelComparison(perHour) {
        const content = [element('h4', { textContent: 'Fuel: Methane or Liquid Hydrogen' })];
        const note = (textContent) => element('p', { textContent, className: 'muted' });
        const dropped = dropOff();
        const away = (quote) => distanceTo(quote) ?? Infinity;
        const atDropOff = (quote) => dropped && quote.x === dropped.x && quote.y === dropped.y;
        // Stations whose fuel prices are known: markets opened, and ones a search for either fuel found
        const searched = ['fuel', 'methane'].flatMap(
            (id) => data.searches[`refined:${id}|sell`]?.orders.map((order) => `${order.x},${order.y}`) ?? []
        );
        const quotes = [...new Set([...Object.keys(data.markets).filter(isSpot), ...searched])]
            .map((where) => {
                const [x, y] = where.split(',').map(Number);
                const fuel = stationPrice(where, 'refined:fuel', 'sell');
                const methane = stationPrice(where, 'refined:methane', 'sell');
                const at = Math.max(fuel?.at ?? 0, methane?.at ?? 0);
                return { x, y, at, fuel: fuel?.price ?? null, methane: methane?.price ?? null };
            })
            .sort((a, b) => atDropOff(b) - atDropOff(a) || away(a) - away(b));
        const price = (quote, id) => {
            if (quote[id] === null) {
                return element('span', { className: 'explained muted', textContent: '–', title: 'No sell order when seen.' });
            }
            const other = quote[id === 'fuel' ? 'methane' : 'fuel'];
            return element('span', {
                className: other !== null && quote[id] < other ? 'ready explained' : 'explained',
                textContent: `${quote[id].toLocaleString()} C/m³` + (perHour > 0 ? ` · ${credits(quote[id] * perHour)} C/h` : ''),
                title:
                    'The cheapest sell order, which may be for only a little. ' +
                    (other === null
                        ? 'The other fuel had none on sale.'
                        : quote[id] < other
                          ? `Green = cheaper here, by ${Math.round((1 - quote[id] / other) * 100)}%.`
                          : ''),
            });
        };
        const rows = quotes.map((quote) => {
            const name = element('span', {}, [
                `${marketName(`${quote.x},${quote.y}`)}${atDropOff(quote) ? ' (drop-off)' : ''}`,
            ]);
            return row([name, price(quote, 'fuel'), price(quote, 'methane'), `${duration(serverNow() - quote.at)} ago`]);
        });
        content.push(
            note(
                (perHour > 0
                    ? `At the distance above your drones burn ${perHour.toFixed(2)} m³ an hour of either. `
                    : 'No drones would be flying at the distance above: type a shorter one to see the cost an hour. ') +
                    `They are set to ${words(data.mining.fuelType)}.`
            ),
            table(['Market', 'Liquid Hydrogen', 'Methane', 'Seen'], rows),
            note('Each station has its own market, and you collect what you buy there.')
        );
        return content;
    }

    // Alloys are not deposits of their own. The game works them out from two metals on the same asteroid, and only
    // shows them with the alloy laser fitted. Each is [first metal, second metal, share of the first].
    const ALLOY_SPLITS = {
        steel: ['iron', 'carbon', 5 / 6],
        titanium_steel: ['iron', 'titanium', 10 / 13],
        bronze: ['copper', 'tin', 0.88],
        cupronickel: ['copper', 'nickel', 0.75],
        invar: ['iron', 'nickel', 0.64],
        silicarb: ['silicon', 'carbon', 0.7],
    };

    /** The alloy deposits an asteroid has, by the game's own formula */
    function alloyDeposits(deposits) {
        return Object.entries(ALLOY_SPLITS).flatMap(([alloy, [first, second, share]]) => {
            const a = deposits.find((deposit) => deposit.material === first);
            const b = deposits.find((deposit) => deposit.material === second);
            if (!a || !b) return [];
            // Each metal loses quality for every point it is away from its share of the alloy
            const quality = Number(Math.max(0, 1 - Math.abs(a.quality - share) - Math.abs(b.quality - (1 - share))).toFixed(4));
            const mass = Math.floor(Math.min(a.mass / share, b.mass / (1 - share)) * 100 + 1e-8) / 100;
            if (quality <= 0) return [];
            const part = (deposit, portion) =>
                `${words(deposit.material)} ${+(portion * 100).toFixed(1)}% (here ${(deposit.quality * 100).toFixed(1)}%)`;
            return [
                {
                    material: `unrefined_${alloy}`,
                    mass,
                    quality,
                    drain: Math.max((a.drain ?? 0) / share, (b.drain ?? 0) / (1 - share)),
                    recipe:
                        `${words(alloy)} is ${part(a, share)} and ${part(b, 1 - share)}. ` +
                        'Quality is 100% less how far each metal is from its share. Worked out by the tracker.',
                },
            ];
        });
    }

    function asteroidRows() {
        const terms = ui.search.toLowerCase().split(/\s+/).filter(Boolean);
        const rows = Object.values(data.asteroids).flatMap((asteroid) =>
            [...asteroid.deposits, ...(ui.showAlloys ? alloyDeposits(asteroid.deposits) : [])]
                .filter((deposit) => deposit.mass >= MIN_MASS)
                .map((deposit) => ({
                    ...deposit,
                    x: asteroid.x,
                    y: asteroid.y,
                    asteroidId: asteroid.id,
                    seenAt: asteroid.seenAt,
                    seenBy: asteroid.seenBy,
                    distance: data.position
                        ? Math.hypot(asteroid.x - data.position.x, asteroid.y - data.position.y)
                        : null,
                }))
        );
        return rows.filter((entry) =>
            terms.every((term) => `${entry.material} ${entry.x},${entry.y}`.includes(term))
        );
    }

    /** Output, how long it lasts, fuel and storage for mining one deposit nonstop from your drop-off station */
    function nonstopFigures(entry, drones, option) {
        const id = entry.material.replace(/ /g, '_');
        const { rate, station } = option;
        const nearly = option.share < 1;
        const perHour = rate * 3600;
        const { distance } = station;

        const already = data.mining.asteroidId === entry.asteroidId && data.mining.material === id;
        const drain = already ? Math.max(entry.drain ?? 0, rate) : (entry.drain ?? 0) + rate;
        const lasts = entry.mass / drain;

        const flying = drones.filter((drone) => distance <= drone.range);
        const burnPerSecond = flying.reduce((sum, drone) => sum + (drone.qty * drone.burn) / drone.seconds, 0);
        // Fuel is only spent on the trips needed to carry what you dig
        const fuelPerHour = nearly
            ? burnPerSecond * 3600
            : distance > 0
              ? (burnPerSecond / hauling(drones, distance)) * perHour
              : 0;

        const fuelPrice = anyPrice(`refined:${data.mining.fuelType}`)?.price ?? null;
        const fuelCost = fuelPrice === null ? null : fuelPerHour * fuelPrice;
        const spent = fuelCost === null ? '' : `, about ${credits(fuelCost)} C an hour`;
        const ore = bestOffer(id);
        const clear =
            ore && fuelCost !== null
                ? [
                      `Clear of fuel: about ${credits(perHour * entry.quality * ore.price - fuelCost)} C an hour, at the best ` +
                          `buy order (${ore.price.toLocaleString()} C per m³)`,
                  ]
                : [];
        const lines = [
            ...changesNeeded(option),
            `Per hour: ${Math.round(perHour).toLocaleString()} m³ ore, ${(perHour * entry.quality).toFixed(1)} m³ refined`,
            `Lasts: ${duration(lasts)}${drain - rate > 0.001 ? ', counting other miners' : ''}` +
                ` (${Math.round(rate * lasts).toLocaleString()} m³ for you)`,
            `Drone fuel: ${fuelPerHour.toFixed(2)} m³ per hour${spent}, ${((fuelPerHour * lasts) / 3600).toFixed(1)} m³ in all`,
            ...clear,
        ];
        if (station.room === undefined) {
            lines.push(`Storage: not checked. Open ${station.name} in the game.`);
        } else {
            const fills = station.room / rate;
            lines.push(
                `Storage at ${station.name}: room for ${Math.round(station.room).toLocaleString()} m³, ` +
                    (fills < lasts ? `full in ${duration(fills)}, then drones wait` : 'enough for all of it')
            );
        }
        if (nearly) {
            return [
                ...changesNeeded(option),
                limitText(entry, drones, option),
                `Per hour: ${Math.round(perHour).toLocaleString()} m³ ore, of which drones carry ${Math.round(perHour * option.share).toLocaleString()}`,
                `Drone fuel: ${fuelPerHour.toFixed(2)} m³ per hour${spent}`,
                ...clear,
                station.room === undefined
                    ? `Storage: not checked. Open ${station.name} in the game.`
                    : `Storage at ${station.name}: room for ${Math.round(station.room).toLocaleString()} m³`,
            ];
        }
        return lines;
    }

    // ---------------------------------------------------------------- How long mining will last

    /** Seconds until each thing that can end the current mining run, worked out fresh each time */
    function miningOutlook() {
        const mining = data.mining;
        const material = mining?.material;
        const rate = material ? miningRate(material) : null;
        if (!(rate > 0) || mining.paused || mining.lasersMining > 1 || /^(unrefined|derelict)/.test(material)) return null;
        const now = serverNow();

        const sameOre = (mining.slots ?? []).filter((slot) => slot.itemId === material && slot.kind === 'raw');
        // Less what has been mined since the cargo was sent, as the game's own time until full counts it
        const sentAgo = mining.cargoFrom === null || mining.cargoFrom === undefined
            ? 0
            : Math.min(Math.max(0, now - mining.cargoFrom), mining.cargoFor ?? 0);
        const holdFree = Math.max(
            0,
            sameOre.reduce((sum, slot) => sum + Math.max(0, mining.slotVolume - slot.amount), 0) +
                Math.max(0, mining.slotCapacity - mining.usedSlots) * mining.slotVolume -
                rate * sentAgo
        );

        // Drones that are really set to carry this ore, and are not stuck
        const { droneSpeed = 1, droneCapacity = 1, droneFuel = 1 } = mining.multipliers;
        const carries = mining.haulOre === 'all' || mining.haulOre === material;
        const enabled = (mining.drones ?? []).filter((drone) => carries && drone.enabled && DRONES[drone.itemId]);
        const notes = [];
        const station = mining.unload ? data.stations[mining.unload.id] : null;
        const distance =
            data.position && mining.unload
                ? Math.hypot(mining.unload.x - data.position.x, mining.unload.y - data.position.y)
                : null;
        const held = sameOre.reduce((sum, slot) => sum + slot.amount, 0);
        const running = enabled.filter((drone) => {
            const spec = DRONES[drone.itemId];
            // Waiting for a load is normal. Any other wait means it is not carrying, wherever it is
            if (drone.waitReason && drone.waitReason !== 'cargo') {
                notes.push(`A drone is not leaving: ${words(drone.waitReason)}`);
                return false;
            }
            if (drone.state !== 'docked') return true;
            if (drone.waitReason !== 'cargo') {
                notes.push('A drone is not leaving: unknown reason');
            } else if (distance !== null && 2 * distance * spec.burn * droneFuel > spec.tank) {
                notes.push('A drone cannot make this round trip on one tank');
            } else if (held + holdFree < spec.cargo * droneCapacity) {
                notes.push('Your hold cannot fit a full drone load, so that drone never leaves');
            } else return true;
            return false;
        });
        if (mining.lasers.some((laser) => laser.power)) notes.push('Laser fuel cartridges are not counted');
        let haul = 0;
        let burn = 0; // m³ of fuel per second while flying without a pause
        if (distance !== null) {
            for (const { itemId } of running) {
                const drone = DRONES[itemId];
                const seconds = drone.seconds / droneSpeed;
                haul += (drone.cargo * droneCapacity) / (2 * Math.max(distance, 1e-9) * seconds);
                burn += (drone.burn * droneFuel) / seconds;
            }
        }
        const hauling = haul > 0;
        // How long the hold lasts once nothing, or not enough, is being carried away
        const overflow = hauling && haul < rate ? holdFree / (rate - haul) : null;

        // Drones that keep up only fly when there is a load; ones that cannot keep up fly without a pause
        const fuelPerHour = hauling ? (haul > rate ? (burn * rate) / haul : burn) * 3600 : 0;
        const causes = [];
        let blocked = false; // Storage full or out of fuel, so enabled drones are not carrying any more
        const asteroid = Object.values(data.asteroids).find((entry) => entry.id && entry.id === mining.asteroidId);
        const deposit = asteroid?.deposits.find((entry) => entry.material.replace(/ /g, '_') === material);
        if (deposit) {
            const drain = Math.max(deposit.drain ?? 0, rate);
            const left = deposit.mass - drain * Math.max(0, now - (asteroid.sampledAt ?? asteroid.seenAt));
            causes.push({
                name: 'Asteroid runs out',
                stops: Math.max(0, left / drain),
                detail: `${Math.max(0, Math.round(left)).toLocaleString()} m³ ${words(material)} left`,
            });
        }

        if (!hauling) {
            causes.push({ name: 'Cargo hold full', stops: holdFree / rate, detail: `${holdFree.toFixed(1)} m³ free` });
        } else {
            // After the drones stop, mining carries on until the hold is full
            const holdAfter = holdFree / rate;
            if (overflow !== null) {
                causes.push({ name: 'Cargo hold full', stops: overflow, detail: 'your drones carry less than you mine' });
            }
            if (station?.storage) {
                // Station figures only arrive when the game sends them, so count down from then
                const since = Math.min(...running.map((drone) => drone.enabledAt ?? now));
                const elapsed = Math.max(0, now - Math.max(station.storageAt, since));
                const perSecond = haul > rate ? (burn * rate) / haul : burn;
                const stationFuel = station.storage
                    .filter((item) => item.id === mining.fuelType && item.kind === 'refined')
                    .reduce((sum, item) => sum + item.amount, 0);
                const shipFuel = (mining.slots ?? [])
                    .filter((slot) => slot.itemId === mining.fuelType)
                    .reduce((sum, slot) => sum + slot.amount, 0);
                const tanks = running.reduce((sum, drone) => sum + (drone.fuel ?? 0), 0);
                const fuel = Math.max(0, stationFuel - perSecond * elapsed) + shipFuel + tanks;
                if (perSecond > 0) {
                    blocked ||= fuel <= 0;
                    causes.push({
                        name: `Drones run out of ${words(mining.fuelType)}`,
                        stops: fuel / perSecond + holdAfter,
                        detail: `about ${fuel.toFixed(1)} m³ left, used up in ${duration(fuel / perSecond)}, then the hold fills`,
                    });
                }
                if (station.room !== undefined) {
                    const room = Math.max(0, station.room - Math.min(haul, rate) * elapsed);
                    blocked ||= room <= 0;
                    causes.push({
                        name: `${station.name ?? 'Station'} storage full`,
                        stops: room / Math.min(haul, rate) + holdAfter,
                        detail: `room for about ${Math.round(room).toLocaleString()} m³, then the hold fills`,
                    });
                }
            }
        }
        causes.sort((a, b) => a.stops - b.stops);
        return {
            material, causes, notes, station: hauling ? station : null, hauling, carrying: hauling && !blocked, share: Math.min(1, haul / rate), nonstop: hauling && haul >= rate && !blocked,
            fuelPerHour,
            delivered: Math.min(haul, rate) * 3600, // m³ of ore an hour
            rate,
            distance,
            hold: holdFree + held, // What an emptied hold takes of this ore
            quality: deposit?.quality ?? null,
        };
    }

    const taskStarts = new Map(); // "task|progress" -> when that progress was first on screen

    /** Raw ore of a material that is yours, by where it is */
    function oreHeld(material) {
        const places = [];
        const add = (place, list, id) => {
            const total = (list ?? [])
                .filter((item) => item[id] === material && item.kind === 'raw')
                .reduce((sum, item) => sum + item.amount, 0);
            if (total > 0) places.push({ place, total });
        };
        add("in your ship's cargo", data.mining?.slots, 'itemId');
        for (const station of Object.values(data.stations)) add(`at ${station.name ?? 'a station'}`, station.storage, 'id');
        return { total: places.reduce((sum, entry) => sum + entry.total, 0), places };
    }

    /** How to get to a station from where you are: flying straight, and by slingshot where that is clearly quicker */
    function wayThere(station) {
        if (!station || station.x === undefined || !data.position) return [];
        const distance = gap(data.position, station);
        if (distance < 0.5) return [`${station.name} is where you are.`];
        const trip = travel(data.position, station);
        const far = distance > (FLIGHT_LIMIT[data.mining?.shipTier] ?? 50) ? ', too far for one flight: stop on the way' : '';
        const lines = [
            '',
            `${station.name} is at ${station.x}, ${station.y}, ${distance.toFixed(1)} from you.`,
            `Flying straight: ${duration(trip.direct)}${far}.`,
        ];
        if (trip.sling) {
            const { board, arrive, wait } = trip.sling;
            lines.push(
                `By slingshot: ${duration(trip.sling.seconds)}, 1 silver coin. Depart ${board.name} at ${board.x}, ${board.y}` +
                    (wait > 0 ? ` (a wait of about ${duration(wait)})` : '') +
                    `, arrive ${arrive.name} at ${arrive.x}, ${arrive.y}, then fly on.` +
                    (data.mining.coins >= 1 ? '' : ' Your wallet had no silver coin when last seen.')
            );
        }
        return lines;
    }

    /**
     * Beside a refine task: ✓ once enough is queued or held, or else the time to mine what is still missing.
     * @returns {{text: string, title: string, ready: boolean}}
     */
    function refineTask(name, need, rate, outlook) {
        const material = name.toLowerCase() === 'ice' ? 'water' : name.toLowerCase().replace(/ /g, '_');
        const { total, places } = oreHeld(material);
        // Soonest first; a job with no time yet goes last
        const running = Object.values(data.jobs)
            .filter((job) => job.kind === 'refine' && job.itemId === material)
            .sort((a, b) => (a.completesAt ?? Infinity) - (b.completesAt ?? Infinity));
        let queued = 0;
        let covering = null; // The job that, once done, brings what is queued up to what the task still wants
        const counted = []; // The jobs that make up what the task wants
        for (const job of running) {
            queued += Number(job.input) || 0;
            counted.push(job);
            if (queued >= need) {
                covering = job;
                break;
            }
        }
        if (covering) {
            const left = covering.completesAt === null ? null : covering.completesAt - serverNow();
            const stations = [...new Set(counted.map((job) => data.stations[job.stationId]?.name ?? 'a station'))];
            const ways = [...new Set(counted.map((job) => job.stationId))].flatMap((id) => wayThere(data.stations[id]));
            const at = ` at ${stations.join(' and ')}`;
            const when = left === null ? `queued${at}` : left > 0 ? `queued${at}, collect in ${duration(left)}` : `collect it now${at}`;
            return {
                text: ` ✓ ${when}`,
                state: left !== null && left <= 0 ? 'collect' : 'queued',
                title: [
                    `Your refine jobs of ${words(material)} hold the ${amount(need)} m³ of ore the task still wants. ` +
                        'It counts once you collect the output. Estimated by the tracker.',
                    ...ways,
                ].join('\n'),
                ready: true,
            };
        }
        // A job noted before input amounts were kept, so how much of the task it covers is not known
        if (running.some((job) => !job.input)) {
            return {
                text: ' · refining queued, open the station to check the amount',
                state: 'queued',
                title:
                    `You have a refine job of ${words(material)}, but the tracker has not seen how much ore went into it. ` +
                    "Open that station's panel.",
                ready: false,
            };
        }
        const short = Math.max(0, need - queued - total);
        const held = places.map((entry) => `${amount(entry.total)} ${entry.place}`).join(', ') || 'none seen';
        const lines = [
            `Still to refine: ${amount(need)} m³ of ${name} ore. You have ${held}.`,
            short > 0
                ? `So mine ${amount(short)} m³ more, then queue the refining job and collect the output.`
                : 'That is enough: queue it, then collect the output.',
            ...(queued > 0 ? [`${amount(queued)} m³ is already in your refine jobs.`] : []),
            'Station storage is as the tracker last saw it. Estimated by the tracker.',
        ];
        if (!(short > 0)) {
            // Where most of the ore is, which is where to queue it
            const [most] = [...places].sort((a, b) => b.total - a.total);
            const where = most && most.place !== "in your ship's cargo" ? ` ${most.place}` : '';
            const station = where && Object.values(data.stations).find((entry) => `at ${entry.name}` === most.place);
            return { text: ` ✓ queue it${where}`, title: [...lines, ...wayThere(station)].join('\n'), ready: true };
        }
        // How long the rest would take with your laser for it, whether or not you are mining it now
        const own = ownRate(material);
        let text = ` · mine ${amount(short)} more ore` + (own ? ` (~${duration(short / own)})` : '');
        if (rate && data.mining.material === material) {
            const left = stillToDig(`refine|${need}|${queued}`, short) / rate;
            const first = outlook?.causes[0];
            text =
                first && first.stops < left
                    ? ` · mining stops first, in ~${duration(first.stops)}`
                    : ` · enough ore in ~${duration(left)}`;
        }
        return { text, title: lines.join('\n'), ready: false };
    }

    /** The quality of the deposit you are mining, or null */
    function minedQuality() {
        const material = data.mining?.material;
        const asteroid = Object.values(data.asteroids).find((entry) => entry.id === data.mining?.asteroidId);
        return asteroid?.deposits.find((deposit) => deposit.material.replace(/ /g, '_') === material)?.quality ?? null;
    }

    const oreStarts = new Map(); // Spot and task -> what was missing, and what you had mined, when first worked out

    /**
     * Ore still to dig for a task, counting down with "Mined here". What you hold is only read at the start: it moves
     * to stations as your drones carry it, and those are seen only now and then.
     */
    function stillToDig(key, ore) {
        const run = minedSoFar();
        if (!run) return ore;
        const full = `${data.run.key}|${key}`;
        if (!oreStarts.has(full)) oreStarts.set(full, { ore, mined: run.ore });
        const start = oreStarts.get(full);
        return Math.max(0, start.ore - (run.ore - start.mined));
    }

    /**
     * The most yield a station's ore makes, and the raw ore the game takes to list an amount of it: the order form
     * asks for yield, and takes your lowest quality first. Worked in the game's own units, ore in hundredths and
     * quality in ten-thousandths, so the figures match the form's.
     */
    function oreListing(lots, wanted) {
        const parts = lots
            .map((lot) => [Math.round(lot.amount * 100), Math.round(lot.quality * 1e4)])
            .filter(([ore, quality]) => ore > 0 && quality > 0)
            .sort((a, b) => a[1] - b[1]);
        const most = Math.floor((parts.reduce((sum, [ore, quality]) => sum + ore * quality, 0) + 5000) / 1e4);
        const list = Math.min(most, Math.ceil(wanted * 100 - 1e-6));
        let left = list * 1e4;
        let raw = 0;
        for (const [ore, quality] of parts) {
            const taken = list === most ? ore : Math.min(ore, Math.max(0, Math.round(left / quality)));
            raw += taken;
            left -= taken * quality;
        }
        return { list: list / 100, raw: raw / 100 };
    }

    /** What digging an amount of yield means: the ore, how long and where, at the best spot seen. null if none is */
    function digAdvice(material, short) {
        const spot = data.mining && short > 0 ? bestSpot(material, short) : null;
        if (!spot?.whole) return null;
        const { x, y, quality } = spot.way.deposit;
        return `mine ${Math.ceil(short / quality).toLocaleString()} m³ ore at ${x}, ${y} (~${duration(spot.seconds)})`;
    }

    /**
     * Where to post a sell order for the yield a task still wants, from what you hold. One station with enough if
     * there is one, the nearest first; or else one order at each until it is covered.
     * @returns {{text: string, lines: string[], covered: boolean}}
     */
    function sellPlan(material, need) {
        const isOre = (item) => (item.itemId ?? item.id) === material && item.kind === 'raw';
        const far = (station) =>
            data.position && station.x !== undefined
                ? Math.hypot(station.x - data.position.x, station.y - data.position.y)
                : Infinity;
        const places = Object.values(data.stations)
            .map((station) => {
                const lots = (station.storage ?? []).filter(isOre);
                const name = station.name ?? 'a station';
                return { name, lots, far: far(station), ...oreListing(lots, need) };
            })
            .filter((place) => place.list > 0)
            .sort((a, b) => a.far - b.far);
        const whole = places.find((place) => place.list >= need - 0.005);
        const orders = [];
        let left = need;
        for (const place of whole ? [whole] : [...places].sort((a, b) => b.list - a.list)) {
            if (!(left > 0.005)) break;
            const order = { name: place.name, ...oreListing(place.lots, left) };
            orders.push(order);
            left -= order.list;
        }
        const aboard = oreListing((data.mining?.slots ?? []).filter(isOre), Math.max(0, left)).list;
        const covered = !(left > 0.005);
        const short = Math.max(0, left - aboard);
        const parts = orders.map((order) => `list ${amount(order.list)} at ${order.name} (${amount(order.raw)} ore)`);
        if (aboard > 0) parts.push(`unload your cargo's ${amount(aboard)} of yield`);
        if (short > 0.005) parts.push(digAdvice(material, short) ?? `mine ${amount(short)} more yield`);
        const lines = [
            `In the sell order form, type the yield: ${amount(need)} m³ is still wanted. The ore figure is what the ` +
                'game will take from storage there, lowest quality first.',
            ...orders.map((order) => `${order.name}: ${amount(order.list)} m³ of yield = ${amount(order.raw)} m³ of ore.`),
            ...(aboard > 0 ? ["Ore in your ship's cargo has to be unloaded at a station before you can list it."] : []),
            'Only ore in station storage can be listed. Storage is as the tracker last saw it.',
        ];
        return { text: parts.join(', then '), lines, covered };
    }

    /**
     * A task to sell ore, which counts by yield: ore times its quality. What you already hold counts.
     * @returns {{text: string, title: string, ready: boolean, ore: ?number}} ore is what is left to dig here
     */
    function sellTask(name, need, rate) {
        const material = name.toLowerCase() === 'ice' ? 'water' : name.toLowerCase().replace(/ /g, '_');
        const lists = [data.mining?.slots, ...Object.values(data.stations).map((station) => station.storage)];
        const held = lists
            .flatMap((list) => list ?? [])
            .filter((item) => (item.itemId ?? item.id) === material && item.kind === 'raw')
            .reduce((sum, item) => sum + item.amount * (item.quality ?? 0), 0);
        const short = Math.max(0, need - held);
        const quality = data.mining?.material === material ? minedQuality() : null;
        const ore = quality > 0 ? stillToDig(`sell|${need}`, short / quality) : null;
        const lines = [
            `This task counts yield: ore times its quality. ${amount(need)} m³ is still wanted, and the ore you hold ` +
                `would yield ${amount(held)} m³.`,
            ...(ore > 0 ? [`At ${(quality * 100).toFixed(1)}% here, that is about ${Math.ceil(ore)} m³ more ore.`] : []),
            'Station storage is as the tracker last saw it. Estimated by the tracker.',
        ];
        const plan = sellPlan(material, need);
        const title = [...lines, '', ...plan.lines].join('\n');
        if (!(short > 0) || (ore !== null && !(ore > 0))) return { text: ' ✓ enough ore to sell', title, ready: true, ore: 0 };
        // Not mining it now. With no spot to reckon by, only say something if it is not just the task over again
        const elsewhere = ore === null ? digAdvice(material, short) : null;
        const text =
            ore !== null
                ? ` · mine ${Math.ceil(ore)} m³ more ore` + (rate ? ` (~${duration(ore / rate)})` : '')
                : elsewhere
                  ? ` · ${elsewhere}`
                  : held > 0
                    ? ` · ${amount(short)} m³ of yield short`
                    : '';
        return { text, title, ready: false, ore };
    }

    /** For the mining box: how much more of this ore each open daily task wants */
    function taskGoals() {
        const material = data.mining?.material;
        const rate = material && !data.mining.paused ? miningRate(material) : null;
        if (!(rate > 0) || !(data.daily?.resetsAt > serverNow())) return [];
        return data.daily.tasks.flatMap((task) => {
            if (task.materialId !== material || !(task.progress < task.target)) return [];
            const left = task.target - task.progress;
            let ore = null;
            if (task.type === 'mine') ore = stillToDig(`mine|${left}`, left);
            else if (task.type === 'sell_ore') ore = sellTask(words(material), left, rate).ore;
            else if (task.type === 'refine') {
                const queued = Object.values(data.jobs)
                    .filter((job) => job.kind === 'refine' && job.itemId === material)
                    .reduce((sum, job) => sum + (Number(job.input) || 0), 0);
                ore = stillToDig(`refine|${left}|${queued}`, Math.max(0, left - queued - oreHeld(material).total));
            }
            if (ore === null) return [];
            const label = { mine: 'Mine task', sell_ore: 'Sell task', refine: 'Refine task' }[task.type];
            return [[label, ore > 0 ? `${Math.ceil(ore)} m³ more ore · ~${duration(ore / rate)}` : '✓ enough ore']];
        });
    }

    /** Puts the time left beside a daily task for the ore you are mining now, in the game's own task list */
    function showTaskTimes() {
        const rows = document.querySelectorAll('.daily-task-list li');
        if (!rows.length) {
            taskStarts.clear(); // Start again from what the list says when it is next opened
            return;
        }
        const mining = data.mining;
        const material = mining?.material;
        const rate = material && !mining.paused && !(mining.lasersMining > 1) ? miningRate(material) : null;
        const outlook = rate ? miningOutlook() : null;
        for (const row of rows) {
            const objective = row.querySelector('.daily-task-objective');
            if (!objective) continue;
            const title = objective.firstChild?.textContent ?? '';
            const ore = /^Mine [\d,.]+ m³ of (.+) ore$/.exec(title)?.[1];
            const [done, target] = (row.querySelector('.daily-task-progress')?.textContent ?? '')
                .split('/')
                .map((part) => Number(part.replace(/,/g, '')));
            const refine = /^Refine [\d,.]+ m³ of (.+?)(?: ore)? and collect/.exec(title)?.[1];
            if (refine && target > done) {
                const { text, title: detail, ready } = refineTask(refine, target - done, rate, outlook);
                note(objective, text, detail, 'cursor:help');
                const added = objective.querySelector(':scope > [data-orefarer-note]');
                if (added) Object.assign(added.style, { color: ready ? '#6fdc8c' : '', opacity: ready ? '' : '.75' });
                continue;
            }
            const selling = /^Post sell orders for [\d,.]+ m³ of (.+?) ore yield/.exec(title)?.[1];
            if (selling && target > done) {
                const { text, title: detail, ready } = sellTask(selling, target - done, rate);
                note(objective, text, detail, 'cursor:help');
                const added = objective.querySelector(':scope > [data-orefarer-note]');
                if (added) Object.assign(added.style, { color: ready ? '#6fdc8c' : '', opacity: ready ? '' : '.75' });
                linkSpot(added);
                continue;
            }
            let text = '';
            if (rate && ore?.toLowerCase() === words(material).toLowerCase() && target > done) {
                const key = `${title}|${done}`;
                if (!taskStarts.has(key)) taskStarts.set(key, serverNow());
                const left = Math.max(0, (target - done) / rate - (serverNow() - taskStarts.get(key)));
                const first = outlook?.causes[0];
                text =
                    first && first.stops < left
                        ? ` · mining stops first, in ~${duration(first.stops)}`
                        : ` · ~${duration(left)}`;
            }
            note(
                objective,
                text,
                "Estimated by the tracker: the time to mine the rest at your laser's rate. ~ means about.",
                'cursor:help;opacity:.75'
            );
        }
    }

    /** Adds to the game's own mining box what it leaves out: drones carrying ore off while you mine */
    function showNonstop(outlook) {
        const box = document.querySelector('aside[aria-label="Mining"] .hud-details');
        // The game reuses this box for travel and more, so take back whatever we did to it before
        for (const stale of document.querySelectorAll('.map-hud [data-orefarer-note]')) {
            if (stale.parentElement !== box) stale.remove();
        }
        for (const hidden of document.querySelectorAll('[data-orefarer-hidden]')) {
            hidden.style.display = '';
            hidden.removeAttribute('data-orefarer-hidden');
        }
        if (!box) return;
        const lines = [];
        const details = [];
        if (outlook?.carrying && outlook.causes.length) {
            const [first] = outlook.causes; // Soonest first
            const short = /storage full$/.test(first.name)
                ? 'Storage full'
                : /^Drones run out/.test(first.name)
                  ? 'Drone fuel out'
                  : first.name === 'Cargo hold full'
                    ? 'Hold full'
                    : 'Runs out';
            lines.push(
                outlook.nonstop
                    ? [`∞ ${short}`, `in ~${duration(first.stops)}`]
                    : [
                          'Mining stops',
                          `in ~${duration(first.stops)} (${(short === 'Runs out' ? 'asteroid' : short.replace(/ out$/, '')).toLowerCase()})`,
                      ]
            );
            details.push(
                ...outlook.causes.map(
                    (cause) => `${cause.name}: mining would stop in ~${duration(cause.stops)} (${cause.detail})`
                )
            );
        }
        if (lines.length) {
            // What the drones cost to run, against what they bring in
            const { fuelPerHour, delivered, quality, material } = outlook;
            const fuel = data.mining.fuelType;
            const price = priceOf(`refined:${fuel}`, ui.profitAt);
            const cost = price === null ? '' : `, about ${credits(fuelPerHour * price)} C/h`;
            lines.push(['Drone fuel', `${fuelPerHour.toFixed(1)} m³/h${cost}`]);
            details.push(
                '',
                price === null
                    ? `No ${sideName()} seen for ${words(fuel)}. Open the market in the game.`
                    : `${words(fuel)} at ${price.toLocaleString()} C per m³, the ${sideName()} ${duration(serverNow() - data.pricesAt)} ago.`
            );
            // Ore sells by what it refines into, so both are counted that way
            const refined = delivered * (quality ?? 0);
            const value = priceOf(`refined:${material}`, ui.profitAt);
            if (refined > 0) {
                const worth = value === null ? '' : `, about ${credits(refined * value)} C at the ${sideName()}`;
                details.push(`Drones deliver ore for ${refined.toFixed(1)} m³ of ${words(material)} an hour${worth}.`);
            }
        }
        const { rate, distance, hold, quality, material, fuelPerHour } = outlook ?? {};
        const flight = data.mining?.flightSeconds;
        if (lines.length && distance > 0 && hold > 0 && flight > 0) {
            // By hand: fill the hold, fly there and back, and fill it again. Mining stops while you fly
            const cycle = hold / rate + 2 * distance * flight;
            const stops = outlook.causes[0].stops;
            const extra = rate * stops - hold; // Beyond the one holdful you get by walking away
            details.push(
                '',
                `By hand instead: about ${Math.round((hold / cycle) * 3600).toLocaleString()} m³/h, ` +
                    `with a round trip every ${duration(cycle)}.`
            );
            if (extra > 0) {
                const fuelUsed = (fuelPerHour * stops) / 3600;
                const value = priceOf(`refined:${material}`, ui.profitAt);
                const cost = priceOf(`refined:${data.mining.fuelType}`, ui.profitAt);
                const gain =
                    value !== null && quality > 0
                        ? `${credits(extra * quality * value)} C`
                        : `${Math.round(extra).toLocaleString()} m³ of ore`;
                const spent = cost !== null ? `${credits(fuelUsed * cost)} C of fuel` : `${fuelUsed.toFixed(1)} m³ of fuel`;
                details.push(
                    `Before mining stops, drones bring about ${gain} more than one holdful left unattended, for ${spent}.`
                );
            }
        }
        // The game's figure does not count drones. Put back as soon as ours is not there to replace it
        const full = [...box.querySelectorAll(':scope > span:not([data-orefarer-note])')].find((span) =>
            span.textContent.startsWith('Time until full')
        );
        if (full && ui.hideTimeUntilFull && lines.length) {
            full.style.display = 'none';
            full.setAttribute('data-orefarer-hidden', '');
        }
        const mined = minedSoFar();
        figures(
            box,
            [...(mined ? [['Mined here', minedText(mined)]] : []), ...taskGoals(), ...lines],
            [
                ...(mined ? [MINED_SO_FAR, ''] : []),
                ...details,
                '',
                outlook?.nonstop
                    ? '∞ = nonstop: your drones carry ore away as fast as you mine it. ~ means about, at the current rates.'
                    : `Your drones carry about ${Math.floor((outlook?.share ?? 0) * 100)}% of what you mine. ~ means about, at the current rates.`,
                "The game's own time until full does not count drones. Estimated by the tracker.",
            ].join('\n')
        );
    }

    /** The live block at the top of the panel */
    function showMining() {
        if (!view) return;
        const outlook = miningOutlook();
        showNonstop(outlook);
        view.miningBar.hidden = !outlook?.causes.length;
        if (view.miningBar.hidden) return;
        const [first, ...rest] = outlook.causes;
        const line = (textContent, className = '') => element('div', { textContent, className });
        const lines = [
            line(
                first.stops > 0
                    ? `Mining ${words(outlook.material)} stops in ${duration(first.stops)}: ${first.name}`
                    : `Mining ${words(outlook.material)} should have stopped: ${first.name}`,
                'title'
            ),
        ];
        const logged = logCountdown();
        if (logged) lines.push(logged);
        if (!ui.collapsed) {
            lines.push(line(first.detail, 'muted'));
            for (const cause of rest) {
                lines.push(line(`${cause.name}: mining would stop in ${duration(cause.stops)} (${cause.detail})`, 'muted'));
            }
            lines.push(...outlook.notes.map((note) => line(note, 'muted')));
            if (outlook.hauling) {
                const { station } = outlook;
                lines.push(
                    line(
                        station?.storage
                            ? `Station figures estimated from ${duration(serverNow() - station.storageAt)} ago`
                            : 'Open your drop-off station to include fuel and storage',
                        'muted'
                    )
                );
            }
        }
        view.miningBar.replaceChildren(...lines);
    }

    // ---------------------------------------------------------------- Map highlight
    // Only draws an outline over the map. Moving the map and clicking are left to you.

    let target = null; // { x, y } being highlighted
    let framing = false; // Whether the outline is being redrawn each frame

    function setTarget(point) {
        target = point;
        showTarget();
        if (target && !framing) follow();
    }

    /** Redraws every frame while there is a target, so that the outline stays on its tile as you drag */
    function follow() {
        framing = Boolean(target);
        if (!framing) return;
        showTarget();
        requestAnimationFrame(follow);
    }

    /**
     * The map is a picture on a canvas, so where a tile is drawn has to be worked out. This reads (never changes)
     * the centre, drag amount and tile size the game's map component is using.
     * @returns {object|null} Null when the map is not on screen or cannot be read
     */
    function mapView() {
        const canvas = page.document.querySelector('.map-viewport canvas');
        if (!canvas?.clientWidth) return null;
        let fiber = canvas[Object.keys(canvas).find((key) => key.startsWith('__reactFiber$'))];
        while (fiber && !(fiber.memoizedProps?.center && fiber.memoizedProps.dragOffset)) fiber = fiber.return;
        const props = fiber?.memoizedProps;
        const camera = props?.mapCamera?.current ?? props;
        const size = camera?.cellSize ?? props?.cellSize;
        if (!size) return null;
        const box = canvas.getBoundingClientRect();
        const scale = box.width / canvas.clientWidth; // The game can zoom its whole interface
        return { box, center: camera.center, offset: camera.dragOffset, size, scale };
    }

    /** Whether any of the tile has something of the game's, or our panel, over it. The outline would draw over that */
    function covered(x, y, side) {
        const reach = side / 2 - 6;
        return [[0, 0], [-1, -1], [1, -1], [-1, 1], [1, 1]].some(([dx, dy]) => {
            const top = page.document.elementFromPoint(x + dx * reach, y + dy * reach);
            return Boolean(top) && (!top.closest('.map-viewport') || Boolean(top.closest(OVER_MAP)));
        });
    }

    // The game's notices and boxes that sit on its map
    const OVER_MAP = '.level-notice, .map-hud';

    /**
     * A clip that leaves those out of our drawing. Layers cannot do it: the game keeps them inside its map's own
     * stacking group, so anything of ours outside it is painted over them.
     */
    function mapHoles(box) {
        const holes = [...page.document.querySelectorAll(OVER_MAP)].flatMap((node) => {
            const { left, top, width, height } = node.getBoundingClientRect();
            if (!(width > 0 && height > 0)) return [];
            const [x, y] = [left - box.left, top - box.top].map(Math.round);
            return [`M${x} ${y}h${Math.round(width)}v${Math.round(height)}h${-Math.round(width)}Z`];
        });
        if (!holes.length) return '';
        return `path(evenodd, "M0 0H${Math.ceil(box.width)}V${Math.ceil(box.height)}H0Z${holes.join('')}")`;
    }

    // ---- Hotspot names and the flight limit, drawn over the game's map
    // The game's map sits in layer 0 and its windows in 40 and up, so layer 10 is over the map and under them.
    // What the game puts on the map itself is cut out: see mapHoles

    const FLIGHT_LIMIT = { 1: 50, 2: 75, 3: 100, 4: 100 }; // Longest single flight by ship tier, as the game has it
    let overlay = null; // { frame, range, edge, labels, goal, rings }

    /** The bottom edge was gathered column by column, each as right then left. Walk the columns backwards */
    const reversedPairs = (points) =>
        points.reduce((out, point, index) => (index % 2 ? out : [point, points[index + 1], ...out]), []);

    /**
     * The edge of the tiles within one flight, following tile sides, so none is left half in and half out.
     * In tiles from the starting point, with down positive. The game's test is the straight distance to a tile.
     */
    function reachOutline(from, limit) {
        const top = [];
        const bottom = [];
        for (let x = Math.ceil(from.x - limit); x <= Math.floor(from.x + limit); x++) {
            const reach = Math.sqrt(limit * limit - (x - from.x) ** 2);
            const highest = Math.floor(from.y + reach);
            const lowest = Math.ceil(from.y - reach);
            if (highest < lowest) continue;
            const [left, right] = [x - 0.5 - from.x, x + 0.5 - from.x];
            const up = from.y - (highest + 0.5);
            const down = from.y - (lowest - 0.5);
            top.push(`${left} ${up}`, `${right} ${up}`);
            bottom.push(`${right} ${down}`, `${left} ${down}`);
        }
        // Along the top from left to right, then back along the bottom
        return `M${[...top, ...reversedPairs(bottom)].join('L')}Z`;
    }
    let mapping = false;

    /** Where the ship is this moment, which is where the game measures Too far from. In flight it moves evenly */
    function shipNow() {
        const route = data.mining?.route;
        if (!route || !(route.arrivesAt > route.startedAt)) return data.position;
        const along = Math.min(1, Math.max(0, (serverNow() - route.startedAt) / (route.arrivesAt - route.startedAt)));
        return {
            x: route.from.x + (route.to.x - route.from.x) * along,
            y: route.from.y + (route.to.y - route.from.y) * along,
        };
    }

    /** The tile you are flying to, or null once you have arrived */
    const destination = () => {
        const route = data.mining?.route;
        return route && route.arrivesAt > serverNow() ? route.to : null;
    };

    const GLOW = `
        .goal { position: absolute; box-sizing: border-box; border: 2px solid #7dffc4; border-radius: 4px;
            animation: orefarer-glow 2s ease-in-out infinite; }
        @keyframes orefarer-glow {
            0%, 100% { box-shadow: 0 0 4px 1px #7dffc455, inset 0 0 4px #7dffc433; opacity: .65; }
            50% { box-shadow: 0 0 14px 5px #7dffc499, inset 0 0 12px #7dffc466; opacity: 1; }
        }
        @media (prefers-reduced-motion: reduce) { .goal { animation: none; box-shadow: 0 0 8px 3px #7dffc477; } }
    `;

    function mapOverlay() {
        if (overlay) return overlay;
        const host = element('div');
        const node = (style) => {
            const made = element('div');
            made.style.cssText = style;
            return made;
        };
        const frame = node('position:fixed;overflow:hidden;pointer-events:none;z-index:10');
        const svg = (name) => document.createElementNS('http://www.w3.org/2000/svg', name);
        const range = svg('svg');
        range.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;overflow:visible';
        const edge = svg('path');
        for (const [key, value] of Object.entries({
            fill: 'none',
            stroke: '#6fc3ff',
            'stroke-width': '2',
            'stroke-dasharray': '6 4',
            'vector-effect': 'non-scaling-stroke', // The line stays 2 px however far the map is zoomed
        })) {
            edge.setAttribute(key, value);
        }
        range.append(edge);
        const labels = node('position:absolute;inset:0');
        const rings = node('position:absolute;inset:0');
        const goal = element('div', { className: 'goal' });
        frame.append(range, rings, goal, labels);
        host.setAttribute('data-orefarer-map', '');
        host.attachShadow({ mode: 'open' }).append(element('style', { textContent: GLOW }), frame);
        document.body.appendChild(host);
        overlay = { frame, range, edge, labels, goal, rings };
        return overlay;
    }

    const showingShared = () => Boolean(ui.showShared && sharing());

    /** An asteroid another member reported, on a tile the game is not showing you: the one to ring. Else null */
    function sharedReport(x, y) {
        const key = `${x},${y}`;
        const asteroid = data.asteroids[key];
        return asteroid?.seenBy && !locations.has(key) ? asteroid : null;
    }

    const RING_FADE = 7 * 86400; // A report this old is drawn at its faintest

    // The game stops drawing asteroids when a tile is smaller than this, in its own pixels, and so do the rings
    const ASTEROID_ZOOM = 38;

    /** Dashed rings on others' reports within the map's view */
    function drawSharedRings(rings, spot, box, size, scale) {
        const now = serverNow();
        const side = Math.min(40, Math.max(6, size * scale * 0.7));
        const shown = !showingShared() || size < ASTEROID_ZOOM
            ? []
            : Object.values(data.asteroids)
                  .filter((asteroid) => sharedReport(asteroid.x, asteroid.y))
                  .map((asteroid) => ({ asteroid, ...spot(asteroid) }))
                  .filter(({ x, y }) => x > -side && x < box.width + side && y > -side && y < box.height + side);
        while (rings.children.length < shown.length) {
            const ring = element('div');
            ring.style.cssText =
                'position:absolute;box-sizing:border-box;border:2px dashed;border-radius:50%;transform:translate(-50%,-50%)';
            rings.append(ring);
        }
        [...rings.children].forEach((ring, index) => {
            const entry = shown[index];
            ring.style.display = entry ? '' : 'none';
            if (!entry) return;
            const best = [...entry.asteroid.deposits].sort((a, b) => b.quality - a.quality)[0];
            const age = Math.max(0, now - entry.asteroid.seenAt);
            Object.assign(ring.style, {
                left: `${entry.x}px`,
                top: `${entry.y}px`,
                width: `${side}px`,
                height: `${side}px`,
                borderColor: ORE_COLOURS[best?.material] ?? '#c9a7ff',
                opacity: String(Math.max(0.35, 1 - (0.65 * age) / RING_FADE)),
            });
        });
    }

    /** What another member reported on a tile, for the game's tooltip. '' where there is nothing to add */
    function sharedTipText(x, y) {
        if (!showingShared()) return '';
        const asteroid = sharedReport(x, y);
        if (!asteroid) return '';
        const held = [...asteroid.deposits]
            .sort((a, b) => b.quality - a.quality)
            .map((deposit) => `${words(deposit.material)} ${(deposit.quality * 100).toFixed(0)}%`)
            .join(', ');
        const ringed = (mapView()?.size ?? 0) >= ASTEROID_ZOOM ? ' (dashed ring)' : '';
        return `Shared map${ringed}: ${held} · seen ${lastSeen(asteroid.seenAt).text} by ${asteroid.seenBy}`;
    }

    function drawMapExtras() {
        const to = ui.showDestination ? destination() : null;
        const map = (ui.showHotspots || ui.showRange || showingShared() || to) && mapView();
        if (!map) {
            if (overlay) overlay.frame.hidden = true;
            if (overlay) overlay.frame.style.display = 'none';
            return;
        }
        const { frame, range, edge, labels, goal, rings } = mapOverlay();
        const { box, center, offset, size, scale } = map;
        Object.assign(frame.style, {
            display: '',
            left: `${box.left}px`,
            top: `${box.top}px`,
            width: `${box.width}px`,
            height: `${box.height}px`,
        });
        frame.hidden = false;
        const clip = mapHoles(box);
        if (frame.style.clipPath !== clip) frame.style.clipPath = clip;
        // Where a tile's middle is, measured from the map's top left corner
        const spot = (point) => ({
            x: box.width / 2 + (offset.x + (point.x - center.x) * size) * scale,
            y: box.height / 2 + (offset.y - (point.y - center.y) * size) * scale,
        });

        const ship = shipNow();
        // To a hundredth of a tile, so the path is only worked out again once the ship has moved that far
        const from = ship && { x: Math.round(ship.x * 100) / 100, y: Math.round(ship.y * 100) / 100 };
        range.style.display = ui.showRange && from ? '' : 'none';
        if (ui.showRange && from) {
            const limit = FLIGHT_LIMIT[data.mining?.shipTier] ?? 50;
            const key = `${from.x},${from.y},${limit}`;
            if (overlay.key !== key) {
                overlay.key = key;
                edge.setAttribute('d', reachOutline(from, limit));
            }
            const { x, y } = spot(from);
            edge.setAttribute('transform', `translate(${x} ${y}) scale(${size * scale})`);
        }

        goal.style.display = to ? '' : 'none';
        if (to) {
            const { x, y } = spot(to);
            // Never smaller than this, so it can still be picked out when zoomed far out
            const side = Math.max(size * scale, 16);
            Object.assign(goal.style, {
                left: `${x - side / 2}px`,
                top: `${y - side / 2}px`,
                width: `${side}px`,
                height: `${side}px`,
            });
        }

        drawSharedRings(rings, spot, box, size, scale);

        const shown = (ui.showHotspots ? (data.hotspots ?? []) : [])
            .map((hotspot) => ({ ...spot(hotspot), name: words(hotspot.materialId) }))
            .filter(({ x, y }) => x > -40 && x < box.width + 40 && y > -20 && y < box.height + 20);
        while (labels.children.length < shown.length) {
            const label = element('div');
            label.style.cssText =
                'position:absolute;transform:translate(-50%,-50%);font:bold 11px sans-serif;color:#ffe08a;' +
                'background:#15181dcc;border-radius:3px;padding:0 4px;white-space:nowrap';
            labels.append(label);
        }
        [...labels.children].forEach((label, index) => {
            const hotspot = shown[index];
            label.style.display = hotspot ? '' : 'none';
            if (!hotspot) return;
            label.style.left = `${hotspot.x}px`;
            label.style.top = `${hotspot.y}px`;
            if (label.textContent !== hotspot.name) label.textContent = hotspot.name;
        });
    }

    /** Redraws every frame while either is switched on, so they stay put as the map is dragged */
    function followMap() {
        mapping = ui.showHotspots || ui.showRange || showingShared() || (ui.showDestination && Boolean(destination()));
        drawMapExtras();
        if (mapping) requestAnimationFrame(followMap);
    }

    /** Adds the flying time from where the ship is to the game's tooltip for the tile under the cursor */
    function showFlightTime() {
        for (const tip of document.querySelectorAll('.map-hover-dialog')) {
            // The game's own words, without ours
            const words_ = [...tip.childNodes]
                .filter((node) => node.dataset?.orefarerNote === undefined)
                .map((node) => node.textContent)
                .join(' ');
            const [, x, y] = /\((-?\d+), (-?\d+)\)/.exec(words_) ?? [];
            const from = shipNow();
            let text = '';
            if (x !== undefined && from && data.mining?.flightSeconds > 0) {
                const to = { x: Number(x), y: Number(y) };
                const distance = Math.hypot(to.x - from.x, to.y - from.y);
                const { direct, sling } = travel(from, to);
                if (distance > 0) {
                    text = `Flight: ${duration(direct)}`;
                    if (distance > (FLIGHT_LIMIT[data.mining.shipTier] ?? 50)) text += ', too far for one flight';
                    if (sling) {
                        const coin = data.mining.coins >= 1 ? '' : ', needs a silver coin';
                        const short = (name) => name.replace(/ Slingshot$/, '');
                        text +=
                            `\n${duration(sling.seconds)} by slingshot${coin}: ` +
                            `${short(sling.board.name)} (${sling.board.x}, ${sling.board.y}) → ` +
                            `${short(sling.arrive.name)} (${sling.arrive.x}, ${sling.arrive.y})`;
                    }
                }
            }
            if (x !== undefined) text = [text, sharedTipText(Number(x), Number(y))].filter(Boolean).join('\n');
            note(tip, text, '', 'display:block;white-space:pre-line;opacity:.85');
        }
    }

    /** Outlines the target tile, or says which way to move the map to reach it */
    function showTarget() {
        if (!view) return;
        view.targetBar.hidden = !target;
        view.outline.hidden = true;
        if (!target) return;
        const map = mapView();
        let where = 'open the map to see it';
        if (map) {
            const { box, center, offset, size, scale } = map;
            const side = size * scale;
            const x = box.left + box.width / 2 + (offset.x + (target.x - center.x) * size) * scale;
            const y = box.top + box.height / 2 + (offset.y - (target.y - center.y) * size) * scale;
            if (x > box.left && x < box.right && y > box.top && y < box.bottom) {
                view.outline.hidden = covered(x, y, side);
                where = view.outline.hidden ? 'behind an open window' : 'outlined on the map';
                Object.assign(view.outline.style, {
                    left: `${x - side / 2}px`,
                    top: `${y - side / 2}px`,
                    width: `${side}px`,
                    height: `${side}px`,
                });
            } else {
                const middleX = center.x + Math.floor(-offset.x / size + 0.5);
                const middleY = center.y - Math.floor(-offset.y / size + 0.5);
                const moves = [];
                const [dx, dy] = [target.x - middleX, target.y - middleY];
                if (dx) moves.push(`${Math.abs(dx)} ${dx > 0 ? 'right' : 'left'}`);
                if (dy) moves.push(`${Math.abs(dy)} ${dy > 0 ? 'up' : 'down'}`);
                where = `move the map ${moves.join(', ')}`;
            }
        }
        // When the asteroid there was last seen, by you or through the shared map
        const asteroid = data.asteroids[`${target.x},${target.y}`];
        const seen = asteroid?.seenAt ? lastSeen(asteroid.seenAt) : null;
        const text =
            `(${target.x}, ${target.y}): ${where}` + (seen ? ` · ${seen.stale ? '⚠ ' : ''}seen ${seen.text}` : '');
        const title = seen
            ? `Last seen ${seen.text}${asteroid.seenBy ? ` by ${asteroid.seenBy}, through the shared map` : ''}.` +
              (seen.stale ? ` ⚠ ${STALE_NOTE}` : '')
            : '';
        if (view.targetText.textContent !== text) view.targetText.textContent = text;
        if (view.targetText.title !== title) view.targetText.title = title;
    }

    let press = null; // Where a press on the outlined tile began

    const onTarget = (event) => {
        const map = target && event.target.closest?.('.map-viewport') && mapView();
        if (!map) return false;
        const { box, center, offset, size, scale } = map;
        const x = center.x + Math.floor(((event.clientX - box.left - box.width / 2) / scale - offset.x) / size + 0.5);
        const y = center.y - Math.floor(((event.clientY - box.top - box.height / 2) / scale - offset.y) / size + 0.5);
        return x === target.x && y === target.y;
    };

    /** Clicking the outlined tile removes the outline. Dragging the map from it does not. Events are only watched. */
    function watchTileClicks() {
        const listen = (type, handler) => window.addEventListener(type, handler, true);
        listen('pointerdown', (event) => {
            press = event.button === 0 && onTarget(event) ? { x: event.clientX, y: event.clientY } : null;
        });
        listen('pointerup', (event) => {
            if (press && Math.hypot(event.clientX - press.x, event.clientY - press.y) < 6) setTarget(null);
            press = null;
        });
    }

    /** Makes "at x, y" inside a line of text outline that tile when clicked, as coordinates elsewhere do */
    function linkSpot(node) {
        if (!node || node.querySelector('[data-orefarer-spot]')) return;
        const text = node.textContent;
        const found = /(?<= at )(-?\d+), (-?\d+)/.exec(text);
        if (!found) return;
        const spot = coordinates({ x: Number(found[1]), y: Number(found[2]) });
        spot.setAttribute('data-orefarer-spot', '');
        // Spelled out, as our stylesheet does not reach into the game's page
        spot.style.cssText = 'text-decoration:underline dotted;cursor:pointer';
        // Not to be taken by the game as a click on whatever it sits in
        spot.addEventListener('click', (event) => {
            event.preventDefault();
            event.stopPropagation();
        });
        node.textContent = '';
        node.append(text.slice(0, found.index), spot, text.slice(found.index + found[0].length));
    }

    /** Coordinates that highlight their tile when clicked */
    function coordinates({ x, y }) {
        const node = element('span', {
            className: 'explained',
            textContent: `${x}, ${y}`,
            title: 'Click to outline this tile on the map. Click here or the tile to remove the outline.',
        });
        node.addEventListener('click', () => setTarget(target?.x === x && target?.y === y ? null : { x, y }));
        return node;
    }

    // The game does not say how far a hotspot reaches. The community wiki puts it at 5 to 10 tiles across
    const HOTSPOT_REACH = 5;

    /** The nearest hotspot of a deposit's own material that it is within reach of, if any */
    function hotspotOver({ x, y, material }) {
        const id = material.replace(/ /g, '_');
        const away = (spot) => Math.hypot(spot.x - x, spot.y - y);
        return (data.hotspots ?? [])
            .filter((spot) => spot.materialId === id && away(spot) <= HOTSPOT_REACH)
            .sort((a, b) => away(a) - away(b))[0];
    }

    function hotspotMark(spot) {
        return element('span', {
            className: 'explained',
            textContent: '◎',
            title:
                `◎ = in a ${words(spot.materialId)} hotspot: within ${HOTSPOT_REACH} tiles of its centre at ` +
                `(${spot.x}, ${spot.y}). The reach is an estimate, as the game does not give one.`,
        });
    }

    function asteroidContent() {
        const rows = asteroidRows();
        if (!rows.length) {
            return [element('p', { textContent: ui.search ? 'No matching deposits.' : 'No asteroids seen yet.' })];
        }
        const drones = data.mining ? fleetStats() : [];
        const spares = data.mining ? sparedLasers() : new Map();
        const options = new Map(rows.map((entry) => [entry, data.mining ? nonstopOption(entry, drones, spares) : null]));
        // Ready as you are first, then with a change, then needing a laser you do not have
        const rank = (entry) => {
            const option = options.get(entry);
            if (!option) return 0;
            const ready = !option.owned ? 1 : changesNeeded(option).length ? 2 : 3;
            return option.share < 1 ? ready : ready + 3;
        };
        let marked = false;
        const depositKey = (entry) => `${entry.x},${entry.y},${entry.material}`;
        const nonstop = (entry, option) => {
            marked = true;
            const full = option.share >= 1;
            const symbol = element('span', { textContent: full ? '∞' : '≈∞' });
            if (!option.owned) symbol.style.opacity = '0.45';
            const name = element('span', { className: 'ready explained' }, [symbol, ` ${words(entry.material)}`]);
            const changes = changesNeeded(option);
            name.title = [
                full
                    ? option.owned
                        ? '∞ = you can mine this nonstop with a laser you own.'
                        : 'Dim ∞ = nonstop mining is possible, but with a laser you do not own.'
                    : `≈∞ = lasts a long while, but not forever${option.owned ? '' : ' (dim: you do not own the laser)'}. ` +
                      `Drones carry about ${Math.floor(option.share * 100)}% of what you mine.`,
                ...(full ? [] : [limitText(entry, drones, option)]),
                ...(changes.length ? changes : ['You are set up for it now.']),
                `Your drone plan (Drones tab), ${option.station.distance.toFixed(1)} from ${option.station.name}.`,
                'Click for output per hour and how long it lasts.',
                ...(entry.recipe ? [entry.recipe] : []),
            ].join('\n');
            name.addEventListener('click', () => {
                if (!openDeposits.delete(depositKey(entry))) openDeposits.add(depositKey(entry));
                render();
            });
            return name;
        };
        const { cargo } = data.mining ?? {};
        // Refining returns the ore's quality as a share of its volume
        const yielded = (entry) =>
            cargo
                ? (Math.min(cargo, entry.mass) * entry.quality).toFixed(1)
                : unknown('Your cargo size has not been seen yet');
        // Credits for each minute of flying there and mining one hold of it, sold to the best buy order, less the
        // drones' fuel while you do
        const lasers = new Map(); // Material -> your best laser's rate for it, fitted or not
        const fuelPrice = anyPrice(`refined:${data.mining?.fuelType}`)?.price ?? null;
        const stationsFor = new Map(); // Spot -> the nearest drop-off and its distance
        const fuelFor = (entry, rate, seconds) => {
            const option = options.get(entry);
            const key = `${entry.x},${entry.y}`;
            if (!option && !stationsFor.has(key)) {
                stationsFor.set(key, dropOffChoices(entry).sort((a, b) => a.distance - b.distance)[0] ?? null);
            }
            const station = option?.station ?? stationsFor.get(key);
            if (!station) return 0;
            const burn = drones
                .filter((drone) => station.distance <= drone.range)
                .reduce((total, drone) => total + (drone.qty * drone.burn) / drone.seconds, 0);
            const carried = hauling(drones, station.distance);
            // Drones that keep up only fly as often as the digging needs
            return burn && carried > 0 ? burn * Math.min(1, rate / carried) * seconds : 0;
        };
        const earnings = new Map(
            rows.map((entry) => {
                const material = entry.material.replace(/ /g, '_');
                if (entry.recipe) return [entry, { why: 'Not worked out for alloys.' }];
                if (!(cargo > 0) || !(data.mining?.flightSeconds > 0)) {
                    return [entry, { why: 'The ship you are flying has no cargo hold, or has not been seen yet.' }];
                }
                if (!lasers.has(material)) lasers.set(material, ownRate(material));
                const rate = lasers.get(material);
                if (!(rate > 0)) return [entry, { why: `No ${words(material)} laser of yours has been seen.` }];
                const best = bestOffer(material);
                if (!best) return [entry, { why: `No buy order seen for ${words(material)}. Open the market in the game.` }];
                const ore = Math.min(cargo, entry.mass);
                const { direct: fly, sling } = entry.distance > 0 ? travel(data.position, entry) : { direct: 0, sling: null };
                const seconds = fly + ore / rate;
                const value = ore * entry.quality * best.price;
                const fuel = fuelFor(entry, rate, ore / rate);
                const cost = fuelPrice === null ? null : fuel * fuelPrice;
                const perMinute = (value - (cost ?? 0)) / (seconds / 60);
                const slung = sling ? (value - (cost ?? 0)) / ((sling.seconds + ore / rate) / 60) : null;
                return [entry, { ...best, material, fly, seconds, value, fuel, cost, perMinute, slung }];
            })
        );
        const earningCell = (entry) => {
            const found = earnings.get(entry);
            if (found.why) return element('span', { className: 'explained muted', textContent: '–', title: found.why });
            const top = topOrder(`${found.kind}:${found.material}`, 'buy');
            const sold = found.kind === 'raw' ? 'raw ore' : 'refined';
            return element('span', {
                className: 'explained',
                textContent: credits(found.perMinute),
                title: [
                    `${credits(found.value)} C for one hold, sold as ${sold} at ${found.price.toLocaleString()} C per m³, ` +
                        'the best buy order.',
                    `${duration(found.fly)} flying from where you are now, then ${duration(found.seconds - found.fly)} mining.`,
                    priceSource(`${found.kind}:${found.material}`, 'buy'),
                    top
                        ? `That order was for ${amount(top.quantity)} m³ when seen, ${duration(top.age)} ago.` +
                          (top.quantity < found.value / found.price ? ' That is less than a hold.' : '')
                        : 'How much that order is for is not known; it may be less than a hold.',
                    found.fuel > 0
                        ? found.cost === null
                            ? `Drone fuel, ${found.fuel.toFixed(2)} m³, is not taken off: no price seen for it.`
                            : `Less ${credits(found.cost)} C of drone fuel (${found.fuel.toFixed(2)} m³).`
                        : 'No drone fuel: none would be carrying it.',
                    ...(found.slung === null
                        ? []
                        : [`By slingshot it would be ${credits(found.slung)} C/min, not counting the silver coin.`]),
                    'Before fees and refining time. Estimated by the tracker.',
                ].join('\n'),
            });
        };
        // Flying straight, with the slingshot time under it rather than in place of it, as a launch costs a coin
        const slingFlightCell = (entry) => {
            const straight = flightCell(entry.distance);
            const trip = entry.distance > 0 && data.mining ? travel(data.position, entry) : null;
            if (!trip?.sling) return straight;
            const note = element('div', {
                className: 'explained muted',
                textContent: `sling ${duration(trip.sling.seconds)}`,
                title: `${slingTitle(trip)}\nYou had ${data.mining.coins} silver coin${data.mining.coins === 1 ? '' : 's'} when last seen.`,
            });
            return element('span', {}, [element('div', {}, [straight]), note]);
        };
        const nearest = (a, b) => (a.distance ?? 0) - (b.distance ?? 0) || b.quality - a.quality;
        const refined = (entry) => (cargo ? Math.min(cargo, entry.mass) * entry.quality : 0);
        // Each column's order on the first click. A second click reverses it.
        const columns = {
            material: {
                arrow: '▲',
                order: (a, b) => rank(b) - rank(a) || a.material.localeCompare(b.material),
            },
            mass: { arrow: '▼', order: (a, b) => b.mass - a.mass },
            quality: { arrow: '▼', order: (a, b) => b.quality - a.quality },
            at: { arrow: '▲', order: nearest },
            distance: { arrow: '▲', order: nearest },
            flight: { arrow: '▲', order: nearest },
            yield: { arrow: '▼', order: (a, b) => refined(b) - refined(a) },
            rate: {
                arrow: '▼',
                order: (a, b) => (earnings.get(b).perMinute ?? -1) - (earnings.get(a).perMinute ?? -1),
            },
            seen: { arrow: '▲', order: (a, b) => b.seenAt - a.seenAt },
        };
        // Each level only settles what the levels before it leave level. Earlier versions saved just one
        const saved = (ui.sorts ?? [{ key: ui.sort, reverse: ui.sortReverse }]).filter((sort) => columns[sort.key]);
        const sorts = saved.length ? saved : [{ key: 'distance', reverse: false }];
        rows.sort((a, b) => {
            for (const { key, reverse } of sorts) {
                const difference = columns[key].order(a, b);
                if (difference) return reverse ? -difference : difference;
            }
            return nearest(a, b);
        });
        // A click sorts by that column alone. With Shift it becomes the next level, or turns that level around
        const sortBy = (key, adding) => {
            const at = sorts.findIndex((sort) => sort.key === key);
            const flipped = { key, reverse: !sorts[at]?.reverse };
            if (!adding) return at === 0 && sorts.length === 1 ? [flipped] : [{ key, reverse: false }];
            return at < 0 ? [...sorts, { key, reverse: false }] : sorts.map((sort, i) => (i === at ? flipped : sort));
        };

        const shown = rows.slice(0, MAX_ROWS).flatMap((entry) => {
            const option = options.get(entry);
            const name = option
                ? nonstop(entry, option)
                : entry.recipe
                  ? element('span', { className: 'explained', textContent: words(entry.material), title: entry.recipe })
                  : words(entry.material);
            const spot = hotspotOver(entry);
            const main = row([
                spot ? element('span', {}, [name, ' ', hotspotMark(spot)]) : name,
                Math.round(entry.mass).toLocaleString(),
                `${(entry.quality * 100).toFixed(1)}%`,
                coordinates(entry),
                distanceCell(entry.distance),
                slingFlightCell(entry),
                yielded(entry),
                earningCell(entry),
                sharedAge(entry),
            ]);
            if (!option || !openDeposits.has(depositKey(entry))) return [main];
            const figures = nonstopFigures(entry, drones, option).map((textContent) => element('div', { textContent }));
            return [main, element('tr', {}, [element('td', { colSpan: 9, className: 'muted' }, figures)])];
        });
        const heading = (key, text, explanation) => {
            const level = sorts.findIndex((sort) => sort.key === key);
            let arrow = '';
            if (level >= 0) {
                const flipped = { '▲': '▼', '▼': '▲' }[columns[key].arrow];
                const number = sorts.length > 1 ? level + 1 : '';
                arrow = ` ${sorts[level].reverse ? flipped : columns[key].arrow}${number}`;
            }
            return [
                `${text}${arrow}`,
                `${explanation}. Click to sort by this; click again to reverse. Shift-click to add it as the next ` +
                    'level. ▲ lowest first, ▼ highest first; a number is the order the levels apply in.',
                (event) => setUi({ sorts: sortBy(key, event.shiftKey) }),
            ];
        };
        const headings = [
            heading('material', 'Material', 'Sorts ∞ (nonstop) deposits to the top, then ≈∞, each with those ready now first and dim last. Then by name'),
            heading('mass', 'Mass', 'm³ left in the deposit'),
            heading('quality', 'Quality', 'Share of the ore that refines into material'),
            heading('at', 'At', 'Map coordinates (x, y). Sorts by distance from where you are now'),
            heading('distance', 'Dist', 'Distance from where you are now'),
            heading(
                'flight',
                'Flight',
                'Flying time straight from where you are now with your current engine. A second figure is by slingshot, ' +
                    'for 1 silver coin, shown when that is clearly quicker'
            ),
            heading('yield', 'Yield', `Refined m³ from filling an empty hold (${cargo ?? '?'} m³) with this ore`),
            heading(
                'rate',
                'C/min',
                'Credits a minute: flying there and mining one hold, sold to the best buy order, raw or refined, less drone fuel'
            ),
            heading('seen', 'Seen', 'How long since the game last sent this asteroid'),
        ];
        const content = [table(headings, shown)];
        if (marked) {
            content.unshift(element('p', { className: 'muted', textContent: '∞ = drones keep up, ≈∞ = lasts a long while (dim: you do not own the laser). Hover for details, click for figures.' }));
        }
        if (rows.length > shown.length) {
            content.push(element('p', { textContent: `Showing ${shown.length} of ${rows.length}. Search to narrow.` }));
        }
        return content;
    }

    function render() {
        if (!view) return;
        timers = [];
        for (const [name, button] of Object.entries(view.tabs)) button.className = ui.tab === name ? 'active' : '';
        view.toggle.textContent = ui.collapsed ? '+' : '–';
        view.toggle.title = ui.collapsed ? 'Expand the panel' : 'Collapse the panel';
        view.filters.hidden = ui.collapsed || ui.tab !== 'asteroids';
        view.stationFilters.hidden = ui.collapsed || ui.tab !== 'stations';
        view.inventoryFilters.hidden = ui.collapsed || ui.tab !== 'inventory';
        view.profitFilters.hidden = ui.collapsed || ui.tab !== 'profit';
        view.panel.className = ui.collapsed ? 'panel collapsed' : 'panel'; // Collapsed, it fits its contents
        view.main.hidden = ui.collapsed;
        view.grip.hidden = ui.collapsed;
        applySize();
        view.body.hidden = ui.collapsed;
        const content = { now: nowContent, production: productionContent, asteroids: asteroidContent, stations: stationContent, drones: droneContent, craft: craftContent, skills: skillsContent, log: logContent, settings: settingsContent, inventory: inventoryContent, ships: shipsContent, profit: profitContent, map: mapContent };
        redrawMap = null;
        view.body.replaceChildren(...(content[ui.tab] ?? productionContent)());
        const { host } = view;
        if (!host.shadowRoot?.activeElement) host.removeAttribute('role');
        showMining();
    }

    /** Rebuilding on every message would interrupt scrolling and clicks, so only do it on a real change */
    function renderIfChanged() {
        if (panning) return; // Rebuilding would drop the drag on the Map tab
        // Rebuilding would close the list while you are choosing from it
        if (view?.host.shadowRoot?.activeElement?.hasAttribute?.('data-picker')) return;
        // Only what the open tab shows, so that mining updates do not take focus from the drone inputs.
        // Rounded so that routine mining and clock updates do not rebuild the table every time.
        const shownData = {
            now: ui.tab === 'now' && [nowItems().map((item) => [item.key ?? item.what, item.station?.name]), data.position],
            production: [data.jobs, data.mining?.ships],
            inventory: [
                data.jobs,
                data.prices,
                data.mining?.credits,
                (data.mining?.slots ?? []).map((slot) => [slot.itemId, Math.round(slot.amount)]),
                (data.mining?.fitted ?? []).map((part) => part.id),
                data.mining?.equipment,
                data.mining?.crystals,
                Object.values(data.stations).map((station) => [station.storage, station.ready, station.listed]),
            ],
            ships: [
                data.position,
                data.mining?.ships,
                data.mining?.flying,
                Object.values(data.stations).map((station) => station.name),
            ],
            profit: [data.prices, data.priceFrom, data.books, Object.values(data.stations).map((station) => station.storage)],
            map: [
                data.hotspots,
                Object.keys(data.asteroids).length,
                Object.keys(data.stations).length,
                data.position && [Math.round(data.position.x), Math.round(data.position.y)],
                data.mining?.route?.arrivesAt,
            ],
            skills: [
                data.skills,
                data.craftSkills,
                data.craftXp,
                data.flights?.length,
                data.mining?.flightSeconds,
                data.mining?.home,
                data.mining?.shipTier,
            ],
            asteroids: [
                data.position,
                data.asteroids,
                data.mining,
                Object.values(data.stations).map((station) => station.storage),
            ],
            drones: [data.position, data.mining, data.markets, data.searches],
            stations: [data.position, data.stations, data.jobs, data.mining?.flightSeconds],
            // Leaves out routine mining changes
            craft: [
                data.position,
                data.jobs,
                Object.values(data.stations).map((station) => [station.storage, station.ready, station.listed]),
                Object.keys(data.asteroids),
                data.mining?.blueprints,
                data.mining?.equipment,
                data.mining?.crystals,
                data.mining?.material,
                data.mining?.asteroidId,
                data.mining?.ships,
            ],
            log: [
                data.position,
                data.jobs,
                Object.values(data.stations).map((station) => [station.storage, station.ready, station.listed]),
                Object.keys(data.asteroids),
                data.mining?.blueprints,
                data.mining?.equipment,
                data.mining?.crystals,
                data.mining?.material,
                data.mining?.asteroidId,
                data.mining?.ships,
            ],
        };
        const signature = JSON.stringify([ui.tab, shownData[ui.tab]], (key, value) => {
            if (key === 'slots' || key === 'usedSlots' || key === 'drones') return undefined;
            if (['seenAt', 'checkedAt', 'storageAt'].includes(key)) return Math.floor(value / 60);
            return key === 'mass' ? Math.round(value / 10) : value;
        });
        if (signature === shownSignature) return;
        shownSignature = signature;
        render();
    }

    function setUi(changes) {
        Object.assign(ui, changes);
        save(UI_KEY, ui);
        if ('market' in changes) {
            resolvePrices();
            save(DATA_KEY, data);
        }
        render();
    }

    function place(panel) {
        const clamp = (value, max) => Math.min(Math.max(0, value), Math.max(0, max));
        panel.style.left = `${clamp(ui.x, window.innerWidth - 100)}px`;
        panel.style.top = `${clamp(ui.y, window.innerHeight - 30)}px`;
    }

    const MIN_WIDTH = 420;
    const MIN_HEIGHT = 150;

    /** The size you chose, kept within the window. Collapsed, the panel fits its contents instead */
    function applySize() {
        const width = !ui.collapsed && ui.width ? `${Math.min(ui.width, window.innerWidth - 16)}px` : '';
        const height = ui.height ? `${Math.min(ui.height, window.innerHeight - 80)}px` : '';
        Object.assign(view.panel.style, { width, maxWidth: width ? 'none' : '' });
        Object.assign(view.body.style, { height, maxHeight: height });
    }

    function makeResizable(panel, body, grip) {
        grip.addEventListener('pointerdown', (down) => {
            if (down.button !== 0) return;
            const start = { x: down.clientX, y: down.clientY, width: panel.offsetWidth, height: body.offsetHeight };
            const move = (event) => {
                ui.width = Math.max(MIN_WIDTH, start.width + event.clientX - start.x);
                ui.height = Math.max(MIN_HEIGHT, start.height + event.clientY - start.y);
                applySize();
            };
            const up = () => {
                window.removeEventListener('pointermove', move);
                window.removeEventListener('pointerup', up);
                save(UI_KEY, ui);
            };
            window.addEventListener('pointermove', move);
            window.addEventListener('pointerup', up);
            down.preventDefault();
        });
        grip.addEventListener('dblclick', () => setUi({ width: null, height: null }));
    }

    function makeMovable(panel, handle) {
        handle.addEventListener('pointerdown', (down) => {
            if (down.button !== 0 || down.target.tagName === 'BUTTON') return;
            const startX = down.clientX - panel.offsetLeft;
            const startY = down.clientY - panel.offsetTop;
            const move = (event) => {
                ui.x = event.clientX - startX;
                ui.y = event.clientY - startY;
                place(panel);
            };
            const up = () => {
                window.removeEventListener('pointermove', move);
                window.removeEventListener('pointerup', up);
                Object.assign(ui, { x: panel.offsetLeft, y: panel.offsetTop });
                save(UI_KEY, ui);
            };
            window.addEventListener('pointermove', move);
            window.addEventListener('pointerup', up);
            down.preventDefault();
        });
    }

    // What operates the game rather than reading it, here and below: filling in the amount in its dialogs.
    // Queuing the job is always left to you.
    const maxedInputs = new WeakSet();

    /**
     * How many of the lanes you use at a facility here have no job of yours. A job counts from when it is queued,
     * waiting or running, until it is done.
     */
    function freeLanes(kind) {
        const here = stationHere();
        const id = Object.keys(data.stations).find((key) => data.stations[key] === here);
        const busy = Object.values(data.jobs).filter(
            (job) =>
                job.stationId === id &&
                job.kind === kind &&
                !(job.completesAt !== null && job.completesAt <= serverNow())
        ).length;
        return Math.max(0, ui.lanes - busy);
    }

    /** One free lane's part of the most you can make, rounded up so that the last lane takes what is left */
    const laneShare = (most, free, step) => Math.ceil(most / free / step - 1e-6) * step;

    const laneLabel = (free) => (free > 0 ? `1 of ${free} lane${free > 1 ? 's' : ''}` : 'lanes full');

    const laneTitle = (free) =>
        free > 0
            ? `Added by the tracker. Fills in what you can make divided by your ${free} unfilled lane` +
              `${free > 1 ? 's' : ''}, of the ${ui.lanes} you use (⚙ Settings). It does not queue anything.`
            : `Added by the tracker. You have jobs in all ${ui.lanes} lanes you use here (⚙ Settings), so it fills ` +
              'in nothing.';

    /** Types one lane's share of the stored ore into the refine dialog */
    function fillLaneShare(input) {
        const most = refineMost(input.closest('.station-form'));
        const free = freeLanes('refine');
        if (free > 0 && most > 0 && Number.isFinite(most)) {
            typeInto(input, Math.min(most, laneShare(most, free, 0.01)).toFixed(2));
        }
    }

    function pressMaxOnRefine() {
        if (!ui.autoMax) return;
        const input = document.querySelector('input[data-crafting-amount]');
        if (!input || maxedInputs.has(input) || Number(input.value) !== 0) return;
        const button = input.closest('label')?.parentElement?.querySelector('.station-amount-slider button');
        if (!button || button.disabled) return;
        maxedInputs.add(input); // Once per dialog, so you can still clear or change the amount
        if (ui.lanes > 1) fillLaneShare(input);
        else button.click();
    }

    // ---- Which finished station jobs pop up a notice. Hides it on screen only: nothing is dismissed or sent

    // [key, label, how the game's notice begins]. Tuning has a title of its own instead
    const JOB_NOTICES = [
        ['refine', 'Refining', 'Refining complete:'],
        ['print', 'Printing', 'Printing complete:'],
        ['fabricate', 'Fabrication', 'Fabrication complete:'],
        ['tuning', 'Tuning', null],
        ['shipyard', 'Shipyard', 'Ship construction complete:'],
    ];

    // Pop-ups that are not about station jobs: [key, label]
    const OTHER_NOTICES = [
        ['level', 'Skill level up'],
        ['talent', 'New talent points'],
        ['commissionDone', 'Commission complete'],
        ['commissionNew', 'New commission'],
        ['projectDone', 'Project complete'],
    ];

    /** A commission notice by its title, such as "Manufacturing commission complete" */
    const commissionKind = (title = '') =>
        /commission complete$/i.test(title)
            ? 'commissionDone'
            : /^new .*commission$/i.test(title)
              ? 'commissionNew'
              : /project complete$/i.test(title)
                ? 'projectDone'
                : null;

    function filterNotices() {
        const show = (node, kind) => {
            const display = kind && ui.hiddenNotices.includes(kind) ? 'none' : '';
            if (node.style.display !== display) node.style.display = display;
        };
        for (const notice of document.querySelectorAll('.level-notice')) {
            const title = notice.querySelector('.level-notice-copy > span')?.textContent;
            const message = notice.querySelector('.level-notice-copy > strong')?.textContent ?? '';
            // A notice of a kind we do not recognise is always shown
            const job = JOB_NOTICES.find(([, , start]) =>
                start ? title === 'Station Job Complete' && message.startsWith(start) : title === 'Tuning complete'
            )?.[0];
            show(notice, job ?? (title === 'Skill Level Up' ? 'level' : commissionKind(title)));
        }
        // The reminder by your name. The game's own marker on the button stays
        for (const reminder of document.querySelectorAll('.talent-reminder')) show(reminder, 'talent');
    }

    // ---- A max button on the print and fabricate dialogs. It only fills the quantity box, when you press it

    const figure = (text) => Number(String(text).replace(/,/g, ''));

    /** The most that the stored ingredients, and your credits for the fee, allow. null if the dialog does not say */
    function mostMakeable(form, quantity) {
        if (!(quantity >= 1)) return null;
        // Each ingredient is labelled "Silver: Stored 97.14 m³, Cost 95 m³. Ready", the cost being for this quantity
        const limits = [...form.querySelectorAll('.station-recipe-resource-grid [aria-label]')].flatMap((slot) => {
            const found = /Stored ([\d,.]+).*?Cost ([\d,.]+)/.exec(slot.getAttribute('aria-label'));
            const each = found ? figure(found[2]) / quantity : 0;
            return each > 0 ? [figure(found[1]) / each] : [];
        });
        if (!limits.length) return null;
        const fee = [...form.querySelectorAll('.data-row')]
            .find((line) => line.textContent.startsWith('TOTAL STATION FEE'))
            ?.querySelector('[aria-label$="credits"]');
        const eachFee = fee ? parseFloat(fee.getAttribute('aria-label').replace(/,/g, '')) / quantity : 0;
        if (eachFee > 0 && Number.isFinite(data.mining?.credits)) limits.push(data.mining.credits / eachFee);
        return Math.floor(Math.min(...limits) + 1e-9);
    }

    /** Types into one of the game's own boxes, in the way its interface notices */
    function typeInto(input, value) {
        const { set } = Object.getOwnPropertyDescriptor(page.HTMLInputElement.prototype, 'value');
        set.call(input, String(value));
        input.dispatchEvent(new page.Event('input', { bubbles: true }));
    }

    /** 'print' or 'fabricate', from the name on the dialog. null for anything else, which has no lanes to split */
    function dialogKind(box) {
        const name = box.closest('dialog')?.getAttribute('aria-label')?.trim().toLowerCase();
        const id = name && Object.keys(RECIPES).find((key) => words(key).toLowerCase() === name);
        return { p: 'print', f: 'fabricate' }[RECIPES[id]?.[0]] ?? null;
    }

    /** What the quantity button says and does now: all you can make, or one lane's share of it */
    function quantityButton(box) {
        const kind = ui.lanes > 1 ? dialogKind(box) : null;
        if (!kind) {
            return {
                label: 'max',
                title:
                    'Added by the tracker. Fills in the most your stored ingredients and credits allow. ' +
                    'It does not queue anything.',
                part: (most) => most,
            };
        }
        const free = freeLanes(kind);
        return {
            label: laneLabel(free),
            title: laneTitle(free),
            full: !free,
            part: (most) => laneShare(most, free, 1),
        };
    }

    function showMaxButton() {
        for (const box of document.querySelectorAll('.station-print-quantity')) {
            let press = box.querySelector('[data-orefarer-max]');
            if (!ui.autoMax) {
                press?.remove();
                continue;
            }
            const input = box.querySelector('input[data-production-amount]');
            if (!input) continue;
            const now = quantityButton(box);
            if (!press) {
                press = element('button', { type: 'button', className: 'secondary' });
                press.setAttribute('data-orefarer-max', '');
                press.addEventListener('click', () => {
                    const { full, part } = quantityButton(box);
                    const most = mostMakeable(box.closest('.station-form'), figure(input.value));
                    // With nothing to work from, or not enough for one, the box is left as it is
                    if (most >= 1 && !full) typeInto(input, part(most));
                    else if (!full) press.title = most === 0 ? 'Not enough for one.' : 'Enter a quantity of at least 1 first.';
                });
                box.append(press);
                press.title = now.title;
            }
            // Only on a change, so that watching the page for changes does not set itself off
            if (press.textContent !== now.label) {
                press.textContent = now.label;
                press.title = now.title;
            }
            if (press.disabled !== Boolean(now.full)) press.disabled = Boolean(now.full);
        }
    }

    /** The same share on the refine dialog, for filling it in again after queuing a lane */
    function showLaneButton(form, input, after) {
        let press = form.querySelector('[data-orefarer-lanes]');
        if (!ui.autoMax || !(ui.lanes > 1)) {
            press?.remove();
            return;
        }
        if (!press) {
            press = element('button', { type: 'button', className: 'secondary' });
            press.setAttribute('data-orefarer-lanes', '');
            press.addEventListener('click', () => fillLaneShare(input));
            after.after(press);
        }
        const free = freeLanes('refine');
        const label = laneLabel(free);
        if (press.textContent !== label) press.textContent = label;
        if (press.title !== laneTitle(free)) press.title = laneTitle(free);
        if (press.disabled !== !free) press.disabled = !free;
    }

    // ---- Buttons on the refine dialog that fill in enough ore for a job of a chosen length

    const REFINE_TIMES = [
        ['30m', 1800],
        ['1h', 3600],
        ['1h 30m', 5400],
        ['2h', 7200],
        ['4h', 14400],
        ['8h', 28800],
    ];

    /** Seconds from the game's own "1d 2h 3m 4s", or null */
    function secondsIn(text) {
        const parts = [...String(text).matchAll(/([\d.]+)\s*([dhms])/g)];
        if (!parts.length) return null;
        return parts.reduce((sum, [, value, unit]) => sum + Number(value) * { d: 86400, h: 3600, m: 60, s: 1 }[unit], 0);
    }

    /** A first reckoning of the m³ to refine in that long: 10 s a m³, 5 for ice, 30 a m³ of alloy made */
    function refineAmountFor(seconds, material) {
        const each = material === 'water' || material === 'ice' ? 5 : REFINED_FROM[material] ? 30 : 10;
        // Specialised outposts refine in half the time
        const factor = stationHere()?.stationType === 'outpost' ? 0.5 : 1;
        return (seconds * (data.mining?.multipliers?.refiningSpeed ?? 1)) / (each * factor);
    }

    const refineMaterial = (input) =>
        input.closest('dialog')?.getAttribute('aria-label')?.trim().toLowerCase().replace(/ /g, '_');

    /** The most the dialog's slider goes to, which is what your stored ore allows */
    function refineMost(form) {
        const max = form?.querySelector('.station-amount-slider input[type="range"]')?.getAttribute('max');
        return max === null || max === undefined ? Infinity : Number(max);
    }

    function fillForTime(input, seconds) {
        const form = input.closest('.station-form');
        const material = refineMaterial(input);
        const most = refineMost(form);
        const fit = (value) => Math.min(most, Math.floor(value * 100) / 100);
        const amount = fit(refineAmountFor(seconds, material));
        typeInto(input, amount);
        // Then go by the job time the game shows, which knows of any bonus the reckoning does not
        setTimeout(() => {
            const row = [...form.querySelectorAll('.data-row')].find(
                (line) => line.querySelector('span')?.textContent === 'Job time'
            );
            const shown = secondsIn(row?.querySelector('strong')?.textContent ?? '');
            if (!shown || Math.abs(shown - seconds) <= seconds * 0.01) return;
            const better = fit((amount * seconds) / shown);
            if (better !== amount) typeInto(input, better);
        }, 200);
    }

    /** Greys out the lengths your stored ore cannot fill. The amount stored can change while the dialog is open */
    function markRefineTimes(bar, input, form) {
        const material = refineMaterial(input);
        const most = refineMost(form);
        [...bar.children].forEach((press, index) => {
            const [label, seconds] = REFINE_TIMES[index];
            const needed = Math.floor(refineAmountFor(seconds, material) * 100) / 100;
            const short = needed > most;
            const title = short
                ? `Added by the tracker. Not enough ore: ${label} takes about ${needed.toLocaleString()} m³, and you ` +
                  `have ${most.toLocaleString()} m³ stored.`
                : `Added by the tracker. Fills in the ore that takes about ${label} to refine here, ` +
                  `${needed.toLocaleString()} m³. It does not queue anything.`;
            // Only on a change, so that watching the page for changes does not set itself off
            if (press.disabled !== short) press.disabled = short;
            const look = short ? '0.35' : '';
            if (press.style.opacity !== look) {
                press.style.opacity = look;
                press.style.cursor = short ? 'not-allowed' : '';
            }
            if (press.title !== title) press.title = title;
        });
    }

    function showRefineTimes() {
        for (const slider of document.querySelectorAll('.station-amount-slider')) {
            const form = slider.closest('.station-form');
            const existing = form?.querySelector('[data-orefarer-times]');
            if (!ui.autoMax) {
                existing?.remove();
                form?.querySelector('[data-orefarer-lanes]')?.remove();
                continue;
            }
            const input = form?.querySelector('input[data-crafting-amount]');
            if (existing) {
                markRefineTimes(existing, input, form);
                showLaneButton(form, input, existing);
            }
            if (existing || !input) continue;
            const buttons = REFINE_TIMES.map(([label]) => {
                const press = element('button', { type: 'button', className: 'secondary', textContent: label });
                press.style.cssText = 'flex:1;min-width:0;padding:2px 4px';
                const [, seconds] = REFINE_TIMES.find(([name]) => name === label);
                press.addEventListener('click', () => fillForTime(input, seconds));
                return press;
            });
            const bar = element('div', {}, buttons);
            bar.setAttribute('data-orefarer-times', '');
            bar.style.cssText = 'display:flex;gap:4px';
            slider.after(bar);
            markRefineTimes(bar, input, form);
            showLaneButton(form, input, bar);
        }
    }

    // ---------------------------------------------------------------- Time to fill, on the ship's cargo tiles
    // Adds text to the Inventory screen. Amounts are read from the tiles, so the times match what they show.

    /** Our rows in the game's mining box, as labels and figures in two columns. With no rows, takes them away */
    function figures(parent, rows, title) {
        let node = parent.querySelector(':scope > [data-orefarer-note]');
        if (!rows.length) {
            node?.remove();
            return;
        }
        if (!node) {
            node = parent.appendChild(element('div'));
            node.setAttribute('data-orefarer-note', '');
            // Its own row. The box ignores the mouse except on buttons, so the tooltip needs it switched back on
            node.style.cssText =
                'flex-basis:100%;max-width:100%;box-sizing:border-box;display:grid;grid-template-columns:max-content 1fr;gap:2px 14px;margin:4px 0;' +
                'padding:6px 10px;border:1px solid #39414f;border-radius:4px;pointer-events:auto;cursor:help';
        }
        // Rebuilt only on a change, so that the tooltip is not lost while you read it
        const key = JSON.stringify(rows);
        if (node.dataset.orefarerRows !== key) {
            node.dataset.orefarerRows = key;
            node.replaceChildren(
                ...rows.flatMap(([label, value]) => {
                    const name = element('span', { textContent: label });
                    name.style.opacity = '.6';
                    return [name, element('span', { textContent: value })];
                })
            );
        }
        if (node.title !== title) node.title = title;
    }

    /** Adds, updates or (with no text) removes a note of ours inside a game element */
    function note(parent, text, title, style) {
        let node = parent.querySelector(':scope > [data-orefarer-note]');
        if (!text) {
            node?.remove();
            return;
        }
        if (!node) {
            node = parent.appendChild(element('span', { title }));
            node.setAttribute('data-orefarer-note', '');
            node.style.cssText = style;
        }
        if (node.textContent !== text) node.textContent = text;
        if (node.title !== title) node.title = title;
    }

    /** What the drones mean for the hold: whether they are emptying it, and anything worth saying about that */
    function droneOutlook(material, held, rate) {
        const mining = data.mining;
        if (mining.haulOre !== 'all' && mining.haulOre !== material) return { hauling: false, line: '' };
        const running = (mining.drones ?? []).filter((drone) => drone.enabled && DRONES[drone.itemId]);
        const blocked = running.find((drone) => drone.state === 'docked' && drone.waitReason !== 'cargo');
        const hauling = running.some((drone) => drone.state !== 'docked' || drone.waitReason === 'cargo');
        const waiting = running.find((drone) => drone.state === 'docked' && drone.waitReason === 'cargo');
        if (waiting) {
            const load = DRONES[waiting.itemId].cargo * (mining.multipliers.droneCapacity ?? 1);
            return { hauling, line: `Drone leaves in ${duration(Math.ceil(Math.max(0, load - held) / rate))}` };
        }
        if (hauling) return { hauling, line: 'Drone hauling' };
        return { hauling, line: blocked?.waitReason ? `Drone not leaving: ${words(blocked.waitReason)}` : '' };
    }

    function showFillTimes() {
        const grid = document.querySelector('.cargo-slot-grid[aria-label="Ship inventory slots"]');
        if (!grid) return;
        const tiles = [...grid.querySelectorAll(':scope > .cargo-slot')];
        const material = data.mining?.material;
        const rate = material ? miningRate(material) : null;
        // Only the cases that have been checked: one laser mining a plain ore
        const known =
            rate > 0 && !data.mining.paused && data.mining.lasersMining <= 1 && !/^(unrefined|derelict)/.test(material);
        const oreName = material === 'water' ? 'ice' : `${words(material).toLowerCase()} ore`;

        let held = 0;
        const matching = [];
        const empty = [];
        for (const tile of tiles) {
            const text = tile.querySelector('.cargo-slot-amount')?.textContent ?? '';
            const [amount, size] = (text.match(/[\d.,]+/g) ?? []).map((part) => Number(part.replace(/,/g, '')));
            const slot = { tile, amount, size };
            const label = (tile.getAttribute('aria-label') ?? '').toLowerCase();
            if (!tile.dataset.category && amount === 0) empty.push(slot);
            else if (tile.dataset.category === 'raw' && label.includes(`: ${oreName},`)) {
                held += amount;
                matching.push(slot);
            }
        }

        const drone = known ? droneOutlook(material, held, rate) : { hauling: false, line: '' };
        // The game tops up stacks of the same ore first, then takes empty slots in order
        const order = known ? [...matching, ...empty].filter((slot) => slot.size > slot.amount) : [];
        const times = new Map();
        let seconds = 0;
        for (const slot of order) {
            seconds += (slot.size - slot.amount) / rate;
            times.set(slot.tile, duration(Math.ceil(seconds)));
        }
        const tileStyle = 'position:absolute;left:6px;top:32px;font-size:9px;color:#ffd54a;';
        for (const tile of tiles) {
            const time = times.get(tile);
            note(
                tile,
                time && (drone.hauling ? 'Drone hauling' : `full ${time}`),
                drone.hauling
                    ? 'Your drone is taking this ore, so no fill time is shown'
                    : `Time from now until this slot is full of ${oreName}`,
                tileStyle
            );
        }

        const heading = grid.parentElement.querySelector('.inventory-heading');
        if (!heading) return;
        const total = !known
            ? ''
            : drone.hauling
              ? drone.line
              : [order.length ? `Hold full in ${duration(Math.ceil(seconds))}` : 'Hold full', drone.line]
                    .filter(Boolean)
                    .join(' · ');
        note(
            heading,
            total,
            `Mining ${oreName} at ${rate?.toFixed(3)} m³/s. A drone leaves once you hold a full load for it.`,
            'flex-basis:100%;font-size:12px;color:#ffd54a;'
        );
    }

    // ---------------------------------------------------------------- Page snapshot (Alt+Shift+D)

    // Chat, access keys and email, by the game's own class names, plus anything that is not layout
    const LEAVE_OUT =
        'script, style, noscript, iframe, [data-orefarer-tracker], [class*="chat-"], .player-access-key, ' +
        '.access-key-help, .account-email, .pro-email-tooltip, .email-auth-form';

    /** A copy of the screen's markup for troubleshooting. Saved to your computer only. */
    function snapshotText() {
        const copy = document.body.cloneNode(true);
        copy.querySelectorAll(LEAVE_OUT).forEach((node) => node.remove());
        const live = [...document.body.querySelectorAll('input, textarea')].filter((node) => !node.closest(LEAVE_OUT));
        copy.querySelectorAll('input, textarea').forEach((node, index) => {
            // Only amounts are kept. Anything else typed is dropped.
            const source = live[index];
            const amount =
                source && (source.matches('[data-production-amount]') || ['number', 'range'].includes(source.type));
            node.textContent = '';
            if (amount) node.setAttribute('value', source.value);
            else node.removeAttribute('value');
        });
        const focused = document.activeElement?.tagName ?? 'none';
        const header = `<!-- ${new Date().toISOString()} ${window.innerWidth}x${window.innerHeight} focus:${focused} -->`;
        return `${header}\n${copy.outerHTML}`
            .replace(/data:[^"')\s]{40,}/g, 'data:[removed]')
            .replace(/[^\s"'<>@]+@[^\s"'<>@]+\.[a-z]{2,}/gi, '[email removed]')
            .replace(/[A-Za-z0-9_+=]{32,}/g, '[long value removed]');
    }

    function saveSnapshot(event) {
        if (!event.altKey || !event.shiftKey || event.code !== 'KeyD') return;
        event.preventDefault();
        event.stopPropagation();
        const link = document.createElement('a');
        link.href = URL.createObjectURL(new Blob([snapshotText()], { type: 'text/html' }));
        link.download = `orefarer-page-${new Date().toISOString().replace(/[:.]/g, '-')}.txt`;
        link.click();
        setTimeout(() => URL.revokeObjectURL(link.href), 10000);
    }

    function buildPanel() {
        window.addEventListener('keydown', saveSnapshot, true);
        watchTileClicks();
        new MutationObserver(pressMaxOnRefine).observe(document.body, { childList: true, subtree: true });
        new MutationObserver(showMaxButton).observe(document.body, { childList: true, subtree: true });
        new MutationObserver(filterNotices).observe(document.body, { childList: true, subtree: true });
        // As soon as a card opens, or changes to another recipe
        new MutationObserver(() => {
            showHoverProfit();
            showMarketStock();
            showMarketCost();
            showRefineTimes();
            showProjectProfit();
            showContractProfit();
            showBuyRates();
            showFlightTime();
            showProjectNotices();
        }).observe(document.body, {
            childList: true,
            subtree: true,
            characterData: true,
        });
        const button = (textContent, onClick) => {
            const node = element('button', { type: 'button', textContent });
            node.addEventListener('click', onClick);
            return node;
        };
        const productionTab = button('Production', () => setUi({ tab: 'production', collapsed: false }));
        const asteroidTab = button('Asteroids', () => setUi({ tab: 'asteroids', collapsed: false }));
        const stationTab = button('Stations', () => setUi({ tab: 'stations', collapsed: false }));
        const craftTab = button('Craft', () => setUi({ tab: 'craft', collapsed: false }));
        const droneTab = button('Drones', () => setUi({ tab: 'drones', collapsed: false }));
        const shipTab = button('Ships', () => setUi({ tab: 'ships', collapsed: false }));
        const logTab = button('Craft log', () => setUi({ tab: 'log', collapsed: false }));
        const mapTab = button('Map', () => setUi({ tab: 'map', collapsed: false }));
        const profitTab = button('Profit', () => setUi({ tab: 'profit', collapsed: false }));
        const nowTab = button('Now', () => setUi({ tab: 'now', collapsed: false }));
        nowTab.title = 'What wants doing';
        const inventoryTab = button('Inventory', () => setUi({ tab: 'inventory', collapsed: false }));
        const skillTab = button('Skills', () => setUi({ tab: 'skills', collapsed: false }));
        // A second press goes back to the tab you were on
        const settingsTab = button('⚙', () =>
            setUi(
                ui.tab === 'settings'
                    ? { tab: ui.lastTab, collapsed: false }
                    : { tab: 'settings', lastTab: ui.tab, collapsed: false }
            )
        );
        settingsTab.title = 'Settings';
        const toggle = button('–', () => setUi({ collapsed: !ui.collapsed }));
        const bar = element('div', { className: 'bar' }, [
            element('span', { className: 'title', textContent: 'Tracker', title: 'Option (⌥)+Shift+D on a Mac (Alt+Shift+D elsewhere) saves a snapshot of the page' }),
            settingsTab,
            toggle,
        ]);

        const search = element('input', { type: 'search', placeholder: 'Material or x,y', value: ui.search });
        search.addEventListener('input', () => setUi({ search: search.value }));
        const filters = element('div', { className: 'filters' }, [search]);
        const body = element('div', { className: 'body' });
        const miningBar = element('div', {
            className: 'status',
            hidden: true,
            title: 'Estimate from your current laser, drones, fuel, storage and asteroid. Storage counts empty slots only.',
        });
        const targetText = element('span', { className: 'title' });
        const clearTarget = button('✕', () => setTarget(null));
        clearTarget.title = 'Remove the outline';
        const targetBar = element('div', { className: 'filters', hidden: true }, [targetText, clearTarget]);
        const stationSearch = element('input', {
            type: 'search',
            placeholder: 'Name, service or x,y',
            value: ui.stationSearch,
        });
        stationSearch.addEventListener('input', () => setUi({ stationSearch: stationSearch.value }));
        const stationSort = element(
            'select',
            {},
            [
                ['distance', 'Nearest'],
                ['name', 'Name'],
            ].map(([value, textContent]) => element('option', { value, textContent }))
        );
        stationSort.value = ui.stationSort;
        stationSort.addEventListener('change', () => setUi({ stationSort: stationSort.value }));
        const stationFilters = element('div', { className: 'filters' }, [stationSearch, stationSort]);
        const invSearch = element('input', { type: 'search', placeholder: 'Item or type', value: ui.invSearch });
        invSearch.addEventListener('input', () => setUi({ invSearch: invSearch.value }));
        const invGroup = element(
            'select',
            { title: 'How to group the list' },
            [
                ['category', 'By type'],
                ['tier', 'By tier'],
                ['place', 'By place'],
                ['none', 'No groups'],
            ].map(([value, textContent]) => element('option', { value, textContent }))
        );
        invGroup.value = ui.invGroup;
        invGroup.addEventListener('change', () => setUi({ invGroup: invGroup.value }));
        const inventoryFilters = element('div', { className: 'filters' }, [invSearch, invGroup]);
        const profitSearch = element('input', { type: 'search', placeholder: 'Item', value: ui.profitSearch });
        profitSearch.addEventListener('input', () => setUi({ profitSearch: profitSearch.value }));
        const profitFilters = element('div', { className: 'filters' }, [profitSearch]);

        // A shadow root keeps the game's styles and ours apart
        const host = element('div');
        const nav = element('div', { className: 'nav' }, [
            nowTab,
            productionTab,
            asteroidTab,
            mapTab,
            stationTab,
            droneTab,
            craftTab,
            logTab,
            inventoryTab,
            profitTab,
            shipTab,
            skillTab,
        ]);
        const column = element('div', { className: 'content' }, [filters, stationFilters, inventoryFilters, profitFilters, body]);
        const main = element('div', { className: 'main' }, [nav, column]);
        const grip = element('div', {
            className: 'grip',
            textContent: '◢',
            title: 'Drag to resize the panel. Double-click to go back to the usual size.',
        });
        const panel = element('div', { className: 'panel' }, [bar, miningBar, main, targetBar, grip]);
        const outline = element('div', { className: 'outline', hidden: true });
        host.attachShadow({ mode: 'open' }).append(element('style', { textContent: STYLE }), panel, outline);
        host.setAttribute('data-orefarer-tracker', '');
        // The game skips its shortcuts for keys from a text field, but from outside the shadow root it only sees the
        // host. It reads keys before we could stop them, so the host says it is a text box while one of ours has focus.
        panel.addEventListener('focusin', (event) => {
            if (event.target.matches('input, select, textarea')) host.setAttribute('role', 'textbox');
        });
        panel.addEventListener('focusout', () => host.removeAttribute('role'));
        for (const type of ['keydown', 'keyup', 'keypress']) {
            host.addEventListener(type, (event) => event.stopPropagation());
        }
        document.body.appendChild(host);

        view = { tabs: { now: nowTab, production: productionTab, asteroids: asteroidTab, stations: stationTab, drones: droneTab, craft: craftTab, skills: skillTab, settings: settingsTab, inventory: inventoryTab, ships: shipTab, log: logTab, profit: profitTab, map: mapTab }, panel, grip, toggle, main, filters, stationFilters, inventoryFilters, profitFilters, body, targetBar, targetText, outline, miningBar, host };
        place(panel);
        makeMovable(panel, bar);
        makeResizable(panel, body, grip);
        window.addEventListener('resize', () => place(panel));
        render();
        setInterval(() => {
            timers.forEach((refresh) => refresh());
            showFillTimes();
            showTaskTimes();
            showTileProfit();
            showProjectProfit();
            showContractProfit();
            showBuyRates();
            showFlightTime();
            showProjectNotices();
            showMarketStock();
            showMarketCost();
            showMaxButton();
            showRefineTimes();
            filterNotices();
            if (!mapping) followMap();
            if (!panning && !ui.collapsed && destination()) redrawMap?.();
            showMining();
            showLaserWarning();
            closeSettledFlight();
            renderIfChanged();
        }, 1000);
    }

    // The dev loader can run this after the page has already loaded
    if (document.readyState === 'loading') window.addEventListener('DOMContentLoaded', buildPanel);
    else buildPanel();
})();
