A boiler stack puts out sulfur dioxide, nitrogen oxides, ash and CO₂. The first three do not vanish: they settle on the chunks around it.

## The plume

Smoke rises above the stack the higher the hotter and faster it leaves (Briggs plume rise), then spreads downwind as a cone (Gaussian plume). Ground-level concentration peaks where the cone meets the ground. Distances in the game are compressed twenty times, so for a 30 m stack the peak sits around the sixth chunk downwind. A taller stack dilutes the smoke; it does not remove it.

## What builds up

Sulfur, nitrogen and dust settle on leaves and soil, and rain washes them out of the air faster. A chunk cleans itself: about two thirds of the load goes into the soil within a day, rain washes it off, and trees take it up. Wind slowly carries it further. The acid load index Φ shows when plants are already suffering.

| Level | When | What happens |
|---|---|---|
| Haze | PM₁₀ ≥ 45 µg/m³ | message |
| Smog | PM₁₀ ≥ 150 or SO₂ ≥ 350 | message |
| Plants suffer | Φ ≥ 1 or daily SO₂ ≥ 30 | message |
| Cough | SO₂ ≥ 500 or PM₁₀ ≥ 150 | slowness without a respirator or gas mask |
| Weakness | SO₂ ≥ 2620 (1 ppm) or PM₁₀ ≥ 500 | weakness and slowness |
| Acid rain | rain at pH ≤ 4.5 | message |

The thresholds follow WHO and UNECE guidance. 100 µg/m³ of SO₂ makes rain of about pH 4.2.

## Cleaning

A cleaner works if it stands within 8 blocks of the stack or furnace.

- The [electrostatic precipitator](item:promptcritical:electrostatic_precipitator) catches ash by Deutsch–Anderson: 5000 m² of plates on 100 m³/s of gas give 99.3 %. It needs grid power. Without it the boiler keeps running and keeps dusting.
- The [scrubber](item:promptcritical:fgd_absorber) sprays limestone slurry through the gas and takes about 97 % of the SO₂, using 1.6 kg of limestone (calcite) per kilogram caught.
- A [CEMS analyzer](item:promptcritical:cems_analyzer) at the stack top measures the emissions. Without one, reporting uses the model value plus a 20 % margin.

## Watching the air

An [air quality station](item:promptcritical:air_quality_station) shows what the chunk it stands in is breathing. Its panel has six gauges: PM₁₀, SO₂ and NO₂ at ground level in µg/m³, the acid load Φ of the chunk, the pH of the last rain and the wind on its 10 m mast. A rain collector on the roof keeps the six-hour mean of the air, and each rain over the station is measured by it; the reading stays on the gauge until the next rain. The status line names the effect level from the table above, using the daily mean SO₂ for plants.

The station draws about 1 kW from a socket, board or UPS nearby. Without power the analyzers stop and the gauges drop to zero. A computer sees it as a `pc_analyzer` of subtype `AMBIENT` and reads the gauges as tags: `env.air.pm`, `env.air.so2`, `env.air.no2`, `env.air.acid_index`, `env.rain.ph`, `env.wind`.

Put the station downwind of your stacks, where the plume comes down: in the stack's own chunk the air stays clean.
