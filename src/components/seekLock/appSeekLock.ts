import { SeekLock } from './seekLock';

/** The app's one seek lock, kept in this device's storage. */
export const appSeekLock = new SeekLock(window.localStorage);
