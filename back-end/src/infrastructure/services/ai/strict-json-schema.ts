type Schema = Record<string, unknown>;

function isSchema(value: unknown): value is Schema {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function nullable(schema: Schema): Schema {
  const withNull: Schema = { ...schema };
  if (typeof schema.type === "string") withNull.type = [schema.type, "null"];
  if (Array.isArray(schema.enum)) withNull.enum = [...schema.enum, null];
  return withNull;
}

export function strictSchema(schema: Schema): Schema {
  if (schema.type === "array" && isSchema(schema.items)) {
    return { ...schema, items: strictSchema(schema.items) };
  }
  if (schema.type !== "object" || !isSchema(schema.properties)) return schema;

  const required = new Set(Array.isArray(schema.required) ? (schema.required as string[]) : []);
  const properties: Schema = {};
  for (const [name, value] of Object.entries(schema.properties)) {
    const strict = isSchema(value) ? strictSchema(value) : {};
    properties[name] = required.has(name) ? strict : nullable(strict);
  }
  return {
    ...schema,
    properties,
    required: Object.keys(properties),
    additionalProperties: false
  };
}

export function withoutNulls(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(withoutNulls);
  if (!isSchema(value)) return value;
  return Object.fromEntries(
    Object.entries(value)
      .filter(([, entry]) => entry !== null)
      .map(([name, entry]) => [name, withoutNulls(entry)])
  );
}
