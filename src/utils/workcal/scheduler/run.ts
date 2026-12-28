/**
 * Xếp lịch thông minh ở luồng riêng để màn hình không bị đứng.
 * Máy không mở được luồng riêng thì tính thẳng trên trang. Động cơ chỉ được tải khi gọi hàm này.
 */
import type { CheckedSchedule, SchedulerInput } from './engine';

export async function runSmartSchedule(input: SchedulerInput): Promise<CheckedSchedule> {
  const reply = await askWorker(input);
  if (!reply) return (await import('./engine')).smartSchedule(input);
  if (reply.result) return reply.result;
  throw new Error(reply.error);
}

type Reply = { result?: CheckedSchedule; error?: string };

/** null = không chạy được luồng riêng (trình duyệt cũ, không tải được file). */
function askWorker(input: SchedulerInput): Promise<Reply | null> {
  return new Promise((resolve) => {
    let worker: Worker;
    try {
      worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
    } catch {
      resolve(null);
      return;
    }
    const finish = (reply: Reply | null) => {
      worker.terminate();
      resolve(reply);
    };
    worker.onmessage = (e: MessageEvent<Reply>) => finish(e.data);
    worker.onerror = () => finish(null);
    worker.postMessage(input);
  });
}
