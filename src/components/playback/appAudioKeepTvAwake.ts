import { playbackManager } from '../playback/playbackmanager';
import { connectAudioTvAwake } from './audioKeepTvAwake';

// index.jsx loads this at startup, so audio keeps the LG TV awake whichever page is open.
connectAudioTvAwake({ playbackManager, element: document.body, input: document });
