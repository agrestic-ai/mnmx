import {goal} from '@mnmx/engine';
import {visualLegibilityInUse, ordinaryEndToEndOutcome} from '@mnmx/engine/stdlib';

const owned = goal.with({owner:'role:station-operator', nextReview:{on:'dispatch change'}});
const trip = {
  person:'A passenger', entry:'the station board command with a station name',
  surface:'the exported departure sign', anchor:'Central at its posted departure',
};
export default {
  version:1, source:'.', budget:1, goal:'board.legibility',
  loopCheck:['{node}','check-delivery.mjs'],
  scope:{include:['check-delivery.mjs','board.mjs','dispatch.json','captures','critique.config.mjs']},
  goals:[
    owned(visualLegibilityInUse({...trip, id:'board.legibility', viewing:'320 × 96 pixels',
      observation:'the destination and platform number can both be read',
      compositing:'the destination and platform badge occupy separate rows with fully visible lettering',
      exceptions:'the platform uses a solid yellow backing'})),
    owned(ordinaryEndToEndOutcome({...trip, id:'board.delivery',
      initial:'the supplied dispatch sheet and an empty output directory',
      observation:'the sign for the requested station contains its current destination and platform',
      budget:'one invocation per station'})),
  ],
};
