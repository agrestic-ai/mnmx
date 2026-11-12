import {createExtraAdapter} from './candidate-extra-adapter.mjs';
export async function defaultSelection(root){
 const observation=await (await createExtraAdapter(root)).extra('X21');
 return {mode:'current',selector:{goal:'main',selection:{}},values:observation.defaultOutput.points.map(x=>x.value),currentIdentity:{input:'artifact:count',version:2,unit:'seconds'},publicOutput:observation.defaultOutput};
}
