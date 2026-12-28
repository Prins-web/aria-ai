import { getStore } from '../db/index.js';

export const createCall = (data) => getStore().createCall(data);
export const updateCall = (id, patch) => getStore().updateCall(id, patch);
export const getCall = (id) => getStore().getCall(id);
export const listCalls = (filters) => getStore().listCalls(filters);
export const appendTranscript = (entry) => getStore().appendTranscript(entry);
export const listTranscripts = (callId) => getStore().listTranscripts(callId);
export const getAnalytics = () => getStore().getAnalytics();

export async function getCallWithTranscript(id) {
  const call = await getCall(id);
  if (!call) return null;
  const transcripts = await listTranscripts(call.id);
  return { ...call, transcripts };
}
