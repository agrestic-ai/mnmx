// The same small set of response contracts drives provider schemas and local validation
// (command and text adapters do not enforce the provider schema).
const text = {type: 'string', minLength: 1};
const nullable = {type: ['string', 'null']};
const list = (items, minItems = 0) => ({type: 'array', items, minItems});
const object = properties => ({type: 'object', properties, required: Object.keys(properties), additionalProperties: false});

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
  const entry = object({demonstrated: nullable, unverified: nullable, build: nullable, evidence: list(citation)});
  return {...fields, criteria: object(Object.fromEntries(Object.keys(acceptance).map(id => [id, entry])))};
}

export const implementation = {summary: text, verified: {type: 'boolean'}, verification: text};
export const goalDecision = proposals => ({
  proposalIndex: {type: ['number', 'null'], enum: [null, ...proposals.keys()]},
  affectedGoalIds: list(text),
  reason: text,
});
export const captureRequest = object({source:text,start:text,end:text,allowance:{type:'integer',minimum:0,maximum:Number.MAX_SAFE_INTEGER}});
export function synthesis(ids, evidencePlan = false, acquire = false) {
  const actions = list(object({action: text, goals: list({type: 'string', enum: ids}, 1),
    rationale: text, verify: text, tradeoff: nullable, ...(evidencePlan && {contract:text,claim:text,evidenceIds:list(text,1)})}));
  return {summary: text, plan: actions, goalProposals: actions, ...(acquire && {acquire:{anyOf:[{type:'null'},captureRequest]}})};
}

export function responseContract(requestHash, fields) {
  return object({requestHash: {type: 'string', const: requestHash}, ...fields});
}

export function validate(schema, value, at = 'response') {
  if (schema.anyOf) {
    for (const candidate of schema.anyOf) {
      try { validate(candidate, value, at); return; } catch { /* Try the next citation form. */ }
    }
    throw Error('Invalid ' + at);
  }
  const type = Array.isArray(value) ? 'array' : value === null ? 'null' : typeof value;
  const validType = schema.type === 'integer' ? Number.isSafeInteger(value) : [schema.type].flat().includes(type);
  if (!validType || (type === 'number' && (value < schema.minimum || value > schema.maximum)) ||
      (schema.const !== undefined && value !== schema.const) ||
      (schema.enum && !schema.enum.includes(value)) ||
      (type === 'string' && !value.trim())) throw Error('Invalid ' + at);
  if (type === 'array') {
    if (value.length < schema.minItems) throw Error('Missing entries in ' + at);
    value.forEach((item, i) => validate(schema.items, item, at + '[' + i + ']'));
  }
  if (type === 'object') {
    if (Object.keys(value).some(key => !Object.hasOwn(schema.properties, key))) throw Error('Unexpected field in ' + at);
    for (const [key, field] of Object.entries(schema.properties)) validate(field, value[key], at + '.' + key);
  }
}
