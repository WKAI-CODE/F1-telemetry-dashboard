import { buildFieldCar } from './replay-field-map.mjs';

/** A worker is an optimisation, never a requirement for loading the field. */
export function createFieldBuilder({ reference, WorkerClass = globalThis.Worker,
  workerUrl = new URL('./replay-field-worker.mjs', import.meta.url),
  build = buildFieldCar, timeoutMs = 15000 } = {}) {
  let worker = null, disabled = false, sequence = 0;
  const pending = new Map();
  function stopWorker() {
    disabled = true;
    const failed = worker; worker = null;
    if (failed) {
      failed.onmessage = failed.onerror = failed.onmessageerror = null;
      try { failed.terminate(); } catch { /* fallback is still available */ }
    }
    for (const job of pending.values()) { clearTimeout(job.timer); job.resolve({ error: true }); }
    pending.clear();
  }
  function ensureWorker() {
    if (worker || disabled || typeof WorkerClass !== 'function') return worker;
    try {
      worker = new WorkerClass(workerUrl, { type: 'module' });
      worker.onmessage = ({ data }) => {
        const job = pending.get(data.jobId);
        if (!job) return;
        clearTimeout(job.timer); pending.delete(data.jobId); job.resolve(data);
      };
      worker.onerror = event => { event?.preventDefault?.(); stopWorker(); };
      worker.onmessageerror = stopWorker;
      worker.postMessage({ type: 'init', reference });
    } catch { stopWorker(); }
    return worker;
  }
  return {
    async build(snapshot, metadata) {
      const active = ensureWorker();
      if (!active) return build(snapshot, metadata, reference);
      const jobId = ++sequence;
      const result = await new Promise(resolve => {
        const timer = setTimeout(stopWorker, timeoutMs);
        pending.set(jobId, { resolve, timer });
        try { active.postMessage({ jobId, snapshot, metadata }); }
        catch { stopWorker(); }
      });
      return result.error || !result.car ? build(snapshot, metadata, reference) : result.car;
    },
    dispose: stopWorker,
  };
}
