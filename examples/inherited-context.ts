/** A research project can succeed without being profitable on its own. */
import { goal } from '../src/index.ts';

const define = goal.with({ owner: 'team:company', nextReview: { on: 'quarterly review' } });
const commercial = { goal: 'company', id: 'commercial' };
export default [
  define({ id: 'profitability', statement: 'The company is financially sustainable.' }),
  define({ id: 'learning', statement: 'Research validates useful commercial hypotheses.', serves: ['profitability'] }),
  define({
    id: 'safety', statement: 'Every change passes the approved safety checks.',
    hold: { max: 0 }, measure: { from: 'artifact:safety.failures', version: 1, unit: 'failures', value: (report: { failures: number }) => report.failures },
  }),
  define({
    id: 'company', statement: 'Operate safely and sustainably.',
    context: {
      obligations: ['safety'],
      groups: [{ id: 'commercial', priorities: [{ goal: 'profitability', scope: 'company' }] }],
      grants: [{ id: 'research-mandate', group: commercial, to: { goal: 'research', owner: 'team:research' }, because: 'Fund learning that improves future commercial decisions.' }],
    },
  }),
  define({
    id: 'research', statement: 'Reduce uncertainty through research.', owner: 'team:research', serves: ['company'],
    context: {
      parent: 'company',
      adjustments: [{ group: commercial, using: { goal: 'company', id: 'research-mandate' }, priorities: [{ goal: 'learning', scope: 'research' }], because: 'Research contributes evidence rather than immediate revenue.' }],
    },
  }),
  define({ id: 'experiment', statement: 'Validate the customer hypothesis.', owner: 'team:research', serves: ['research'], workspace: 'main', context: { parent: 'research' } }),
];
