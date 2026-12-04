// Field names are paths into the loaded JSON, not permission to create new keys.
const RESERVED_KEYS = new Set(["__proto__", "constructor", "prototype"]);

function ownDataProperty(object, key) {
	if (!object || typeof object !== "object" || !key || RESERVED_KEYS.has(key)) {
		return undefined;
	}

	const property = Object.getOwnPropertyDescriptor(object, key);
	return property?.enumerable && Object.hasOwn(property, "value")
		? property
		: undefined;
}

function resolveField(content, path) {
	const keys = path.split(".");
	const key = keys.pop();
	const parent = keys.reduce(
		(current, segment) => ownDataProperty(current, segment)?.value,
		content,
	);
	const property = ownDataProperty(parent, key);
	return property ? { parent, key, property } : undefined;
}

export function readField(content, path) {
	return resolveField(content, path)?.property.value;
}

export function writeField(content, path, value) {
	const field = resolveField(content, path);
	if (!field?.property.writable) return false;
	return Reflect.defineProperty(field.parent, field.key, { value });
}
