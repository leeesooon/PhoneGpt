export function formatTimestamp(input: string): string {
  const date = new Date(input);
  return `${date.getHours().toString().padStart(2, "0")}:${date
    .getMinutes()
    .toString()
    .padStart(2, "0")}`;
}

export function truncate(input: string, length = 60): string {
  return input.length <= length ? input : `${input.slice(0, length - 1)}...`;
}
