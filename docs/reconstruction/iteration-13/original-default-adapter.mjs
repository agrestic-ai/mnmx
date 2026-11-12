import {createExtraAdapter} from './original-extra-adapter.mjs';
export async function defaultSelection(root) {
  const observation=await (await createExtraAdapter(root)).extra('X21');
  return {mode:'current', selector:{goal:'main',input:'artifact:count'}, values:observation.defaultValues, currentIdentity:{input:'artifact:count',version:2,unit:'seconds'}, actualPublicValues:observation.defaultValues, recordedIdentities:observation.identities};
}
