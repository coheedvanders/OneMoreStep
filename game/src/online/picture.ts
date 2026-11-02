import { ONLINE } from '../config/apiConfig.ts';
import type { ApiFailure, ApiResult } from './apiCall.ts';

// The profile picture: asks for an upload address, posts the file straight there (never
// through the API), queues the resize, then looks at the profile a limited number of times
// until the picture changes. A failed image reports no error: the picture just doesn't
// change, so running out of looks means "try another picture".

export interface PictureUploadTicket {
  uploadUrl?: string;
  fields?: { [key: string]: string };
  objectKey?: string;
  maxFileSizeBytes?: number;
}

export interface PictureApi {
  createUpload(contentType: string): Promise<ApiResult<PictureUploadTicket | null>>;
  queuePicture(objectKey: string): Promise<ApiResult<unknown>>;
  // What changes when the picture does. The stored key alone doesn't: it's the same for
  // every picture a player uploads (seen on dev, 2026-11-02).
  pictureVersion(): Promise<ApiResult<string | null>>;
}

export type PictureOutcome = 'done' | 'tryAnother' | 'badFile' | 'tooBig' | 'unusable' | 'failed';

export function pictureProblem(file: Pick<File, 'type' | 'size'>): PictureOutcome | null {
  if (!(ONLINE.picture.types as readonly string[]).includes(file.type)) return 'badFile';
  return file.size > ONLINE.picture.maxBytes ? 'tooBig' : null;
}

// The upload's form: every field given, then the file, which must come last.
export function uploadForm(fields: { [key: string]: string }, file: Blob): FormData {
  const form = new FormData();
  for (const [name, value] of Object.entries(fields)) form.append(name, value);
  form.append('file', file);
  return form;
}

function outcomeOf(failure: ApiFailure): PictureOutcome {
  return failure.kind === 'mismatch' || failure.kind === 'notFound' ? 'unusable' : 'failed';
}

export async function uploadPicture(api: PictureApi, file: File, post: typeof fetch, sleep: (ms: number) => Promise<void>): Promise<PictureOutcome> {
  const problem = pictureProblem(file);
  if (problem) return problem;

  const before = await api.pictureVersion();
  if (!before.ok) return outcomeOf(before.failure);

  const ticket = await api.createUpload(file.type);
  if (!ticket.ok) return outcomeOf(ticket.failure);
  const { uploadUrl, fields, objectKey, maxFileSizeBytes } = ticket.value ?? {};
  if (!uploadUrl || !fields || !objectKey) return 'failed';
  if (maxFileSizeBytes && file.size > maxFileSizeBytes) return 'tooBig';

  try {
    const response = await post(uploadUrl, { method: 'POST', body: uploadForm(fields, file) });
    if (!response.ok) return 'failed';
  } catch {
    return 'failed';
  }

  const queued = await api.queuePicture(objectKey);
  if (!queued.ok) return outcomeOf(queued.failure);

  for (let i = 0; i < ONLINE.picture.pollTimes; i++) {
    await sleep(ONLINE.picture.pollDelayMs);
    const now = await api.pictureVersion();
    if (now.ok && now.value && now.value !== before.value) return 'done';
  }
  return 'tryAnother';
}
