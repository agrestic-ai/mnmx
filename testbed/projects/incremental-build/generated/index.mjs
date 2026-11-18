export function createBuilder({nodes, compile}) {
  const graph = new Map(nodes.map(n => [n.id, {id:n.id,source:n.source,deps:[...(n.deps ?? [])]}]));
  let cache = new Map(), last = {}, disposed = false;
  const error = code => Object.assign(new Error(code), {code});
  const object = entries => Object.fromEntries(entries);
  return {
    async build(targets) {
      if (disposed) throw error('DISPOSED');
      const state = new Map(), order = [];
      function enter(id) {
        const node = graph.get(id);
        if (!node) throw error('MISSING_NODE');
        if (state.get(id) === 1) throw error('CYCLE');
        state.set(id, 1);
        return {node, nextDependency: 0};
      }
      for (const target of targets) {
        if (state.get(target) === 2) continue;
        const stack = [enter(target)];
        while (stack.length) {
          const frame = stack.at(-1);
          if (frame.nextDependency < frame.node.deps.length) {
            const dependency = frame.node.deps[frame.nextDependency++];
            if (state.get(dependency) !== 2) stack.push(enter(dependency));
          } else {
            state.set(frame.node.id, 2);
            order.push(frame.node.id);
            stack.pop();
          }
        }
      }
      const staged = new Map(cache), outputs = new Map(), built=[], reused=[];
      for (const id of order) {
        const node=graph.get(id), dependencies=node.deps.map(dep => ({id:dep,output:outputs.get(dep)}));
        const key=JSON.stringify([node.source,dependencies.map(d => [d.id,d.output])]);
        const prior=cache.get(id); let output;
        if (prior && prior.key === key) { output=prior.output; reused.push(id); }
        else { output=await compile({id,source:node.source,dependencies:dependencies.map(d => ({...d}))}); staged.set(id,{key,output}); built.push(id); }
        outputs.set(id,output);
      }
      const result=object(targets.map(id => [id,outputs.get(id)])); cache=staged; last=result;
      return {outputs:{...result},built,reused};
    },
    update(id, changes) { const n=graph.get(id); if (Object.hasOwn(changes,'source')) n.source=changes.source; if (Object.hasOwn(changes,'deps')) n.deps=[...changes.deps]; },
    add(n) { graph.set(n.id,{id:n.id,source:n.source,deps:[...(n.deps ?? [])]}); },
    remove(id) { graph.delete(id); cache.delete(id); },
    snapshot() { return {...last}; },
    dispose() { disposed=true; }
  };
}
