/** Chạy động cơ xếp ca ở luồng riêng. Chỉ gọi qua run.ts. */
import { smartSchedule, type SchedulerInput } from './engine';

self.onmessage = (e: MessageEvent<SchedulerInput>) => {
  try {
    self.postMessage({ result: smartSchedule(e.data) });
  } catch (err) {
    self.postMessage({ error: err instanceof Error ? err.message : String(err) });
  }
};
