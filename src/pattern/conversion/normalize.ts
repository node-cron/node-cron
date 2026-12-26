/**
 * Normalizes the whitespace of an expression. As in crontab(5), fields are
 * separated by spaces or tabs. Whitespace around the expression (e.g. the
 * trailing newline of a value read from a file) is discarded.
 */
export function normalizeExpression(expression: string): string {
    return expression.trim().replace(/[ \t]+/g, ' ');
}
