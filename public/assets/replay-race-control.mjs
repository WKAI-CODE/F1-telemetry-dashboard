import { indexAt } from "./replay-core.mjs";

const unknown = {
  kind: "unknown",
  label: "STATUS UNAVAILABLE",
  detail: "No matching race-control snapshot",
  message: "",
};

/** Resolve recorded messages, keeping global neutralisation separate from local flags. */
export function buildRaceControl(events = []) {
  let started = false,
    red = false,
    chequered = false,
    trackYellow = false,
    safety = null;
  const sectors = new Map(),
    history = [];
  for (const event of events) {
    const message = event.message.trim().toUpperCase(),
      flag = event.flag?.toUpperCase(),
      scope = event.scope;
    let relevant = false;
    if (/^(SESSION STARTED|SESSION RESUMED|RACE START)$/.test(message)) {
      started = true;
      red = false;
      chequered = false;
      relevant = true;
    }
    if (/^(VSC|VIRTUAL SAFETY CAR) DEPLOYED$/.test(message)) {
      safety = "vsc";
      relevant = true;
    }
    if (/^(VSC|VIRTUAL SAFETY CAR) ENDING$/.test(message)) {
      safety = "vsc-ending";
      relevant = true;
    }
    if (message === "SAFETY CAR DEPLOYED") {
      safety = "sc";
      relevant = true;
    }
    if (
      message === "SAFETY CAR IN THIS LAP" ||
      message === "SAFETY CAR LIGHTS OFF"
    ) {
      safety = "sc-returning";
      relevant = true;
    }
    if (scope === "Track" && !message.includes("PIT")) {
      if (flag === "RED") {
        red = true;
        relevant = true;
      }
      if (flag === "YELLOW" || flag === "DOUBLE YELLOW") {
        trackYellow = true;
        relevant = true;
      }
      if (flag === "CHEQUERED") {
        chequered = true;
        relevant = true;
      }
      if (flag === "CLEAR" || flag === "GREEN") {
        started = true;
        red = false;
        trackYellow = false;
        safety = null;
        sectors.clear();
        relevant = true;
      }
    }
    if (scope === "Sector" && event.sector !== null) {
      if (flag === "YELLOW" || flag === "DOUBLE YELLOW") {
        sectors.set(event.sector, flag);
        relevant = true;
      }
      if (flag === "CLEAR" || flag === "GREEN") {
        sectors.delete(event.sector);
        relevant = true;
      }
    }
    if (!relevant) continue;
    let state;
    if (chequered)
      state = {
        kind: "chequered",
        label: "CHEQUERED FLAG",
        detail: "Race-end flag recorded",
      };
    else if (red)
      state = {
        kind: "red",
        label: "RED FLAG",
        detail: "Session stopped / red flag recorded",
      };
    else if (safety === "sc")
      state = {
        kind: "sc",
        label: "SAFETY CAR",
        detail: "Safety car deployed",
      };
    else if (safety === "sc-returning")
      state = {
        kind: "sc",
        label: "SC IN THIS LAP",
        detail: "Restart: Line after SC enters pit entry",
      };
    else if (safety === "vsc")
      state = {
        kind: "vsc",
        label: "VIRTUAL SAFETY CAR",
        detail: "VSC deployed",
      };
    else if (safety === "vsc-ending")
      state = {
        kind: "vsc",
        label: "VSC ENDING",
        detail: "Wait for a recorded release",
      };
    else if (trackYellow)
      state = {
        kind: "yellow",
        label: "YELLOW FLAG",
        detail: "Track-wide caution recorded",
      };
    else if (sectors.size)
      state = {
        kind: "yellow",
        label: "LOCAL YELLOW",
        detail: `Marshal sector${sectors.size > 1 ? "s" : ""}: ${[...sectors.keys()].sort((a, b) => a - b).join(", ")}`,
      };
    else if (started)
      state = {
        kind: "clear",
        label: "TRACK CLEAR",
        detail: "No active cautions in recorded messages",
      };
    else state = { ...unknown, detail: "Waiting for recorded race start" };
    history.push({
      ...state,
      t: event.t,
      message: event.message,
      date_utc: event.date_utc,
    });
  }
  return history;
}

export function raceControlAt(history, t) {
  const i = indexAt(history, t);
  return i < 0 ? unknown : history[i];
}
