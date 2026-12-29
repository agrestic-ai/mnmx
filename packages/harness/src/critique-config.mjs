import {pathToFileURL} from 'node:url';
import {parentPort, workerData} from 'node:worker_threads';
import {critiqueSettings} from './critique.mjs';

const {default: config} = await import(pathToFileURL(workerData).href).catch(error => {
  throw Error('Cannot load ' + workerData + ' (' + error.message + '). To see where it fails, run node ' + workerData);
});
parentPort.postMessage(await critiqueSettings(workerData, config));
