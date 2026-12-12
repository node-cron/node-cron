
export default (() => {
    // Only expand whole wildcard tokens (`*` or `*/step`). Matching per token
    // (rather than replacing `*` anywhere inside a token) stops malformed forms
    // like `1*` or `1*/5` from being rewritten into valid ranges (`10-59`,
    // `10-59/5`); they are left untouched so validation rejects them.
    const asteriskRegEx = /^\*(?:\/(\d+))?$/;

    function convertAsterisk(expression, replacement){
        // Convert every comma-separated token, not just the first `*`/`*/n`
        // found in the whole field, otherwise later tokens (e.g. `*/3` in
        // `*/2,*/3`) survive as literal text and never match anything.
        return expression
            .split(',')
            .map((token) => {
                const match = asteriskRegEx.exec(token.trim());
                if (!match) return token;
                return match[1] !== undefined ? `${replacement}/${match[1]}` : replacement;
            })
            .join(',');
    }

    function convertAsterisksToRanges(expressions){
        expressions[0] = convertAsterisk(expressions[0], '0-59');
        expressions[1] = convertAsterisk(expressions[1], '0-59');
        expressions[2] = convertAsterisk(expressions[2], '0-23');
        expressions[3] = convertAsterisk(expressions[3], '1-31');
        expressions[4] = convertAsterisk(expressions[4], '1-12');
        expressions[5] = convertAsterisk(expressions[5], '0-6');
        return expressions;
    }

    return convertAsterisksToRanges;
})();
