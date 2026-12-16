// SQL files that haven't run yet, in filename order.
export function pendingMigrations(files: string[], applied: string[]): string[] {
  return files
    .filter((file) => file.endsWith(".sql") && !applied.includes(file))
    .sort()
}
