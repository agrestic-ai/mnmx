import {pathToFileURL} from 'node:url';
import {parentPort, workerData} from 'node:worker_threads';
import {critiqueSettings} from './critique.mjs';

const {default: config} = await import(pathToFileURL(workerData).href);
parentPort.postMessage(await critiqueSettings(workerData, config));
