/** A query value as one string: a repeated key (?q=a&q=b) gives its first value, as URLSearchParams.get does. */
export function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}
