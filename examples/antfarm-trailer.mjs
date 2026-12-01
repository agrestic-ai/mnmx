import {goal} from '@mnmx/engine';
import {composeProjectGoals} from '@mnmx/engine/project';

// Accept the product owner's existing catalog, including its measures and review criteria.
export function trailerProject(productGoals) {
  const define = goal.with({owner:'team:marketing', nextReview:{on:'screening of the next cut'}});
  const campaign = define({
    id:'antfarm.marketing', statement:'A new player can tell what makes this ant simulator worth exploring.',
    acceptance:{footage:'Each claim about the simulation can be traced to something seen in a recorded play session.'},
    critique:'Which promise in the campaign would give a new player the wrong expectation?',
  });
  const trailer = define({
    id:'antfarm.trailer', statement:'Deliver a roughly five-minute trailer showing how a Flamengo street shapes the life of a colony.',
    acceptance:{
      script:'The script follows one worker from a street-level food source to its nest and names the shots that tell that story.',
      footage:'The cut shows a change on the street and its visible consequence for the colony, with a gameplay capture for each.',
      screening:'An independent viewer watches the cut and describes the connection. The final edit addresses a specific point from that screening.',
    },
    critique:'Where does a first-time viewer lose the connection between the street and the worker? Identify the shot or cut.',
  });
  return composeProjectGoals([
    {project:'AntFarm', outcome:'flamengo', goals:productGoals},
    {project:'Marketing', outcome:campaign.id, goals:[campaign]},
    {project:'Trailer', outcome:trailer.id, goals:[trailer]},
  ]);
}
