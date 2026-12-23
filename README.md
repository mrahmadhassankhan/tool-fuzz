# tool-fuzz

**Test your AI agent's tools against the garbage a language model really sends.**

Models send wrong types, missing fields, 10,000-character strings, `null` instead of a number, extra properties, and sometimes text that tries to attack your server. Your tool handler gets all of it. `tool-fuzz` reads the tool's JSON Schema, generates a few dozen nasty and boundary cases, runs your handler on each one, and tells you which ones crashed it.

Zero dependencies. Works with OpenAI, Anthropic and MCP tool definitions. Node 18+.

```js
import { fuzzTool, formatReport, schemaOf } from 'tool-fuzz';

const tool = { type: 'function', function: { name: 'get_weather', parameters: {
  type: 'object', required: ['city'],
  properties: { city: { type: 'string', maxLength: 40 }, days: { type: 'integer', minimum: 1, maximum: 14 } } } } };

const report = await fuzzTool(async (args) => args.city.toUpperCase(), schemaOf(tool)); // a handler that trusts its input
console.log(formatReport(report, 'get_weather'));
```

```
get_weather: 37/48 cases handled cleanly
  [internal-crash] whole input is not an object (string)
      args: "just a string"
      error: TypeError: Cannot read properties of undefined (reading 'toUpperCase')
      schema says: $: expected object, got string
  [internal-crash] whole input is null
      args: null
      error: TypeError: Cannot read properties of null (reading 'city')
      schema says: $: expected object, got null
  ...
```

## What it generates

For every property: wrong types (null, string, number, boolean, array, object), empty and 10,000-character strings, unicode and control characters, SQL injection, path traversal, shell injection, script tags and a prompt-injection sentence, exact boundaries (`minimum`, `maximum`, `minLength`, `maxLength`, `minItems`, `maxItems`) and one step past each, enum misses, huge and negative numbers, fractions, 1,000-item arrays, deep nesting. For the whole call: not an object, `null`, empty object, a missing required field, an unknown extra property, and a prototype-pollution payload.

Each case is labelled valid or invalid by a built-in JSON Schema checker, so you know what your handler *should* accept.

## What it reports

| Finding | Meaning |
|---|---|
| `crash-on-valid` | valid arguments made your handler throw |
| `internal-crash` | invalid arguments caused a `TypeError`, `ReferenceError` or `RangeError`: a bug, it should be a clean error message the model can read |
| `accepted-invalid` | (with `strict: true`) invalid arguments were accepted without an error |
| `timeout` | the handler did not answer in `timeoutMs` (default 2000) |
| `pollution` | `Object.prototype` was modified |

## API

- `fuzzTool(handler, schema, { timeoutMs, strict, maxCases })` returns `{ total, passed, findings, ok }`
- `fuzzCases(schema)` returns the cases `{ name, args, valid, problems }` if you want to run them yourself
- `validate(schema, value)` returns a list of problems (empty means valid). Supports type, enum, const, required, properties, additionalProperties, items, string length and pattern, number range and multipleOf, array size, anyOf, oneOf, nullable
- `sample(schema)` returns one valid value
- `schemaOf(tool)` extracts the schema from an OpenAI, Anthropic or MCP tool definition
- `formatReport(report, name)` returns readable text

Use it in your tests:

```js
test('get_weather survives bad input', async () => {
  const r = await fuzzTool(getWeather, schemaOf(tool));
  assert.ok(r.ok, formatReport(r, 'get_weather'));
});
```

CLI: `npx tool-fuzz tool.json` lists the generated cases.

## License

MIT
