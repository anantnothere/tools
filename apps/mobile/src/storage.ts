import AsyncStorage from "@react-native-async-storage/async-storage";
import type { OfflineTransactionInput, QrScanInfo } from "@toolbox/shared";
import type { MobileSession } from "./api";

const SESSION_KEY = "toolbox.mobile.session";
const QUEUE_KEY = "toolbox.mobile.queue";
const CACHE_PREFIX = "toolbox.mobile.qr.";

export async function getSession() {
  const raw = await AsyncStorage.getItem(SESSION_KEY);
  return raw ? (JSON.parse(raw) as MobileSession) : null;
}

export async function setSession(session: MobileSession | null) {
  if (session) {
    await AsyncStorage.setItem(SESSION_KEY, JSON.stringify(session));
  } else {
    await AsyncStorage.removeItem(SESSION_KEY);
  }
}

export async function getQueue() {
  const raw = await AsyncStorage.getItem(QUEUE_KEY);
  return raw ? (JSON.parse(raw) as OfflineTransactionInput[]) : [];
}

export async function setQueue(queue: OfflineTransactionInput[]) {
  await AsyncStorage.setItem(QUEUE_KEY, JSON.stringify(queue));
}

export async function enqueue(transaction: OfflineTransactionInput) {
  const queue = await getQueue();
  queue.push(transaction);
  await setQueue(queue);
  return queue;
}

export async function cacheQrContext(token: string, context: QrScanInfo) {
  await AsyncStorage.setItem(`${CACHE_PREFIX}${token}`, JSON.stringify(context));
}

export async function getCachedQrContext(token: string) {
  const raw = await AsyncStorage.getItem(`${CACHE_PREFIX}${token}`);
  return raw ? (JSON.parse(raw) as QrScanInfo) : null;
}

