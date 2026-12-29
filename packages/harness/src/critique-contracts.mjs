// The same small set of response contracts drives provider schemas and local validation
// (command and text adapters do not enforce the provider schema).
const text = {type: 'string', minLength: 1};
const nullable = {type: ['string', 'null']};
const list = (items, minItems = 0) => ({type: 'array', items, minItems});
const object = (properties, optional = []) => ({type: 'object', properties, required: Object.keys(properties).filter(k => !optional.includes(k)), additionalProperties: false});

const citation = {anyOf: [
  object({artifactId:text, observation:text}),
  object({path: text, quote: text}),
  object({path: text, sha256: text, observation: text}),
]};

export const selection = ids => ({
  goalId: {type: 'string', enum: ids}, reason: text, inspect: text,
});
export const finding = {
  summary: text, evidence: list(citation, 1),
  gap: nullable, nextStep: nullable, readyToPlan: {type: 'boolean'},
};
export function criterionFields(acceptance, assess = false) {
  const fields = {...finding};
  if (assess) fields.assessments = list(object({claim:text,status:{type:'string',enum:['passed','failed','unknown']},basis:text,evidence:list(citation)}));
  if (!Object.keys(acceptance).length) return fields;
  const entry = object({demonstrated: {...nullable, description:'The claim the cited evidence supports. Every criterion needs either demonstrated (with at least one evidence citation) or an unverified question.'},
    unverified: {...nullable, description:'The open question when the criterion is not demonstrated. Use null only when demonstrated is given.'}, build: nullable, evidence: list(citation)});
  return {...fields, criteria: object(Object.fromEntries(Object.keys(acceptance).map(id => [id, entry])))};
}

export const implementation = {summary: text, verified: {type: 'boolean'}, verification: text};
export const acceptance = {accepted: {type: 'boolean'}, findings: list(object({criterion: nullable, problem: text, evidence: list(citation, 1)})), unverified: list(text)};
export const goalDecision = proposals => ({
  proposalIndex: {type: ['number', 'null'], enum: [null, ...proposals.keys()]},
  affectedGoalIds: list(text),
  reason: text,
});
const allowance = {type:'integer',minimum:0,maximum:Number.MAX_SAFE_INTEGER};
const isoDate = {
  type:'string',
  pattern:/^\d{4}-(?:0[1-9]|1[0-2])-(?:0[1-9]|[12]\d|3[01])(?:T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d{1,3})?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d))?$/.source,
  description:'A calendar date (YYYY-MM-DD) or a zoned ISO timestamp to millisecond precision.',
};
export const captureRequest = object({source:text,start:isoDate,end:isoDate,allowance});
const missingWindow = object({windowNeeded:text,source:text,allowance});
export const captureInstruction = 'First look for independently supported work within the assigned goal. Keep missing observations unknown and describe the next useful check in the summary. Set acquire to null when an action can proceed. Request a capture only when the remaining work depends on it. A historical artifact may never have existed. For reproducible behavior, describe a fresh observation with its actual timing. For acquire, leave both action lists empty. Give one source and a nonnegative integer allowance (zero for retained evidence). Use confirmed YYYY-MM-DD dates or zoned ISO timestamps for start and end, earliest first. If the dates are unknown, give windowNeeded describing the event or simulation steps whose calendar bounds the coordinator must confirm. Otherwise use acquire: null when no capture is needed.';

export function validateCapture(request) {
  validate(captureRequest, request, 'capture request');
  for (const field of ['start','end']) {
    const date = request[field].slice(0,10);
    const midnight = new Date(date);
    if (!Number.isFinite(midnight.getTime()) || midnight.toISOString().slice(0,10) !== date) {
      throw Error('Invalid capture request.' + field + ': expected a real calendar date');
    }
  }
  if (Date.parse(request.end) < Date.parse(request.start)) throw Error('Invalid capture request.end: it precedes start');
}
export function synthesis(ids, evidencePlan = false, acquire = false, planChecks = false) {
  const actions = list(object({action: text, goals: list({type: 'string', enum: ids}, 1),
    rationale: text, verify: text, tradeoff: nullable, ...(planChecks && {check:{anyOf:[{type:'null'},object({command:list(text,1),expectBefore:{type:['string','null'],enum:['fail','pass',null]}})]}}), ...(evidencePlan && {contract:text,claim:text,evidenceIds:list(text,1)})}));
  return {summary: text, plan: actions, goalProposals: actions, ...(acquire && {acquire:{anyOf:[{type:'null'},captureRequest,missingWindow],description:captureInstruction}})};
}

// A plan answer may leave out an action's check or its expectBefore; null and absent both mean not given.
// Returns a copy with the missing fields set to null, for validation against the handed-out schema.
export function withPlanChecks(answer) {
  if (!answer || typeof answer !== 'object' || Array.isArray(answer)) return answer;
  const fill = action => {
    if (!action || typeof action !== 'object' || Array.isArray(action)) return action;
    const check = action.check;
    return {...action, check: check && typeof check === 'object' && !Array.isArray(check) ? {...check, expectBefore: check.expectBefore ?? null} : check ?? null};
  };
  return {...answer, ...Array.isArray(answer.plan) && {plan: answer.plan.map(fill)}, ...Array.isArray(answer.goalProposals) && {goalProposals: answer.goalProposals.map(fill)}};
}

export function responseContract(requestHash, fields) {
  return object({requestHash: {type: 'string', const: requestHash}, ...fields});
}

export function validate(schema, value, at = 'response') {
  if (schema.anyOf) {
    // An optional object keeps its own error message.
    const others = schema.anyOf.filter(candidate => candidate.type !== 'null');
    if (value !== null && others.length === 1 && others.length < schema.anyOf.length) return validate(others[0], value, at);
    for (const candidate of schema.anyOf) {
      try { validate(candidate, value, at); return; } catch { /* Try the next citation form. */ }
    }
    throw Error('Invalid ' + at + (schema.description ? ': ' + schema.description : ''));
  }
  const type = Array.isArray(value) ? 'array' : value === null ? 'null' : typeof value;
  const validType = schema.type === 'integer' ? Number.isSafeInteger(value) : [schema.type].flat().includes(type);
  if (!validType || (type === 'number' && (value < schema.minimum || value > schema.maximum)) ||
      (schema.const !== undefined && value !== schema.const) ||
      (schema.enum && !schema.enum.includes(value)) ||
      (type === 'string' && !value.trim())) throw Error('Invalid ' + at);
  if (schema.pattern && !new RegExp(schema.pattern).test(value)) throw Error('Invalid ' + at + ': ' + schema.description);
  if (type === 'array') {
    if (value.length < schema.minItems) throw Error('Missing entries in ' + at);
    value.forEach((item, i) => validate(schema.items, item, at + '[' + i + ']'));
  }
  if (type === 'object') {
    if (Object.keys(value).some(key => !Object.hasOwn(schema.properties, key))) throw Error('Unexpected field in ' + at);
    for (const [key, field] of Object.entries(schema.properties)) if (value[key] !== undefined || schema.required.includes(key)) validate(field, value[key], at + '.' + key);
  }
}
