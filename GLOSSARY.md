# Glossary

**Inverter**: The Fronius device on the local network whose Solar API is the only source of data. Never written to.

**Reading**: One snapshot of the power flow taken from the Inverter at a moment in time.

**Power flow**: The four flows in a Reading: Solar, Battery, Home and Grid, each in watts.

**Charge**: The battery's state of charge, as a percentage.

**Reserve**: The minimum Charge set on the Inverter. The battery stops discharging when it reaches the Reserve, so the Estimate counts down to it rather than to 0%.

**Estimate**: How long until the battery is full (while charging) or reaches the Reserve (while discharging). Based on the Sample window, not on a single Reading.

**Sample window**: The battery power from the last five minutes of Readings. Averaging over it keeps the Estimate from jumping with brief changes in load or sun.

**Idle**: A flow below 50 W. Too small to call charging, discharging, importing or exporting.

**Battery details**: Capacity, cell temperature and model of the battery. Optional: not every Inverter reports them.

**Theme**: The set of colours the page is drawn in: Tokyo Night (the default) or Ristretto, after the Omarchy themes of the same names. Chosen per browser and remembered by it.
