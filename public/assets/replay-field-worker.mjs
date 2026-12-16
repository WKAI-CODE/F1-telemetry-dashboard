import { buildFieldCar } from "./replay-field-map.mjs";
let reference = [];
self.onmessage = ({ data }) => {
  if (data.type === "init") {
    reference = data.reference;
    return;
  }
  try {
    self.postMessage({
      jobId: data.jobId,
      number: data.snapshot.driver_number,
      car: buildFieldCar(data.snapshot, data.metadata, reference),
    });
  } catch {
    self.postMessage({ jobId: data.jobId, number: data.snapshot.driver_number, error: true });
  }
};
