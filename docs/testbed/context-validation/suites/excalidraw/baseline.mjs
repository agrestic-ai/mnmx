// Adapt the pinned original's unlabeled main menu, without altering assertions.
process.env.EXCALIDRAW_ORIGINAL_ADAPTER='1';
if(!['visible','heldout'].includes(process.argv[3]))throw Error('Expected candidate and split');
await import('./'+process.argv[3]+'.mjs');
