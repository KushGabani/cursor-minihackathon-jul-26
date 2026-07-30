export interface WorkerSummary {
  workerId: string;
  alias: string;
  occupation: string;
  city: string;
  province: string;
  /** One-line reason this worker is worth looking at. */
  note: string;
}
