// Canned Solar API v1 responses for `just dev-mock` and the tests.
// Each scenario has the raw bodies of the two endpoints:
//   object    -> served with HTTP 200
//   null      -> HTTP 404 (endpoint not offered, e.g. no battery details)
//   undefined -> unreachable

function powerFlow(soc, site) {
  return {
    Body: {
      Data: {
        Inverters: { 1: { DT: 1, P: 0, SOC: soc } },
        Site: {
          BackupMode: false,
          BatteryStandby: false,
          Meter_Location: "grid",
          Mode: "bidirectional",
          ...site,
        },
        Version: "12",
      },
    },
    Head: { RequestArguments: {}, Status: { Code: 0, Reason: "", UserMessage: "" } },
  }
}

const BYD_STORAGE = {
  Body: {
    Data: {
      0: {
        Controller: {
          Capacity_Maximum: 16588,
          DesignedCapacity: 16588,
          Temperature_Cell: 27.5,
          Voltage_DC: 432.1,
          StateOfCharge_Relative: 99,
          Details: { Manufacturer: "BYD", Model: "BYD Battery-Box Premium HV", Serial: "P030T020Z2104272281" },
        },
      },
    },
  },
  Head: { RequestArguments: { Scope: "System" }, Status: { Code: 0, Reason: "", UserMessage: "" } },
}

// P_Akku and P_Grid positive = into the house; P_Load negative = consumption.
export const SCENARIOS = {
  // The widget's preview screenshot: full battery, exporting the surplus.
  exporting: {
    powerFlow: powerFlow(99, { P_PV: 8320, P_Akku: 12, P_Load: -291, P_Grid: -7170 }),
    storage: BYD_STORAGE,
  },
  charging: {
    powerFlow: powerFlow(62.4, { P_PV: 5410, P_Akku: -3850, P_Load: -1180, P_Grid: -380 }),
    storage: BYD_STORAGE,
  },
  discharging: {
    powerFlow: powerFlow(48.0, { P_PV: 0, P_Akku: 1240, P_Load: -1290, P_Grid: 50 }),
    storage: BYD_STORAGE,
  },
  importing: {
    powerFlow: powerFlow(5, { P_PV: 0, P_Akku: 0, P_Load: -2950, P_Grid: 2950, BatteryStandby: true }),
    storage: BYD_STORAGE,
  },
  backup: {
    powerFlow: powerFlow(71, { P_PV: 0, P_Akku: 860, P_Load: -860, P_Grid: 0, BackupMode: true }),
    storage: BYD_STORAGE,
  },
  "no-storage": {
    powerFlow: powerFlow(80, { P_PV: 2200, P_Akku: -1500, P_Load: -700, P_Grid: 0 }),
    storage: null,
  },
  "no-battery": {
    powerFlow: { Body: { Data: { Inverters: { 1: { DT: 1, P: 2100 } }, Site: { P_PV: 2100, P_Load: -500, P_Grid: -1600 } } } },
    storage: null,
  },
  unreachable: {
    powerFlow: undefined,
    storage: undefined,
  },
}
