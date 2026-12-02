A forge weld on the anvil holds two pieces only while both are white hot and there is sand under them. The post welds cold pieces, with an arc from the board or an acetylene flame. A seam comes out sound when the joint gets as much heat as its thickness needs. Too little leaves lack of fusion, too much leaves pores.

## The joint

Both slots of the [welding post](item:promptcritical:welding_post) take pieces of one steel and nearly one section, within a quarter. The joint is as thick as the diameter, side or strip thickness, and the seam runs across the width. The seam takes real time, and striking it counts as hot work: next to flammable media the post will not light without a HOT permit.

## Arc

The welding transformer takes its power from the nearest 0.4 kV board. Arc voltage is U = 20 + 0.04·I. A 4 mm electrode wants about 180 A: below 60 % the arc keeps breaking, above 130 % the coating boils and the seam fills with pores. Without bevelled edges an arc fuses 4 mm per pass, so a 20 mm joint takes five passes. Heat input is q = 0.75·U·I/v. When the board falls short, the current sags with it and the seam keeps a lack of fusion. An electrode lasts about a minute of arc.

## Flame

The [acetylene generator](item:promptcritical:acetylene_generator) lowers [calcium carbide](item:promptcritical:calcium_carbide) into water: CaC₂ + 2H₂O → C₂H₂ + Ca(OH)₂. A kilogram of carbide gives 285 L of gas and takes 5 L of water, and the generator delivers up to 1.25 m³/h. Set it right against the post so the gas goes through a hose. Oxygen comes by pipe from the air separation unit.

Set the acetylene flow by thickness, 100–120 L/h per millimetre, with 1.05–1.25 volumes of oxygen per volume of acetylene for a neutral flame. Less oxygen carburises the seam, more oxidises it, and either way it comes out porous. A flame is slow: the welder moves it at about 12/s m/h, so a thick joint cannot be welded by gas.

## Manipulator

The [welding manipulator](item:promptcritical:welding_manipulator) is the post on automatic: a column with a boom set right against the post. It takes a pair of one steel and section from its four slots (two pieces of one stack are a pair too), clamps it on the post in 12 s, feeds electrodes, strikes the seam and puts the welded piece into its output for a funnel to take. The seam is the post's own: set the current or the flame at the post's panel or from a computer (help pc_welder). The drives take 1.5 kW from the 0.4 kV board and slow down when the board falls short. Run the cycle with the Auto button or a redstone signal. A failed or refused seam stops it until Auto is pressed again. Striking is hot work here too: next to flammable media the manipulator will not light the post without a HOT permit, and the refusal goes into the operations journal.

## Carbide

Carbide is smelted in the [submerged arc furnace](item:promptcritical:submerged_arc_furnace) from two burnt lime and a coke in place of the quartz, at about 3 kWh per kilogram. CaO + 3C → CaC₂ + CO.
