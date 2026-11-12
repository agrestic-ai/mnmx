// Only the pinned original uses the coordinate fallback for its unlabeled main menu.
process.env.EXCALIDRAW_ORIGINAL_ADAPTER = '1';
const split = process.argv[3];
if (!['visible', 'heldout', 'independent'].includes(split)) throw Error('Expected original directory and split');
await import('./' + split + '.mjs');
