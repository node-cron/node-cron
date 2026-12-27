import { normalizeExpression } from './normalize';

describe('normalizeExpression', function() {
    it('collapses runs of spaces and tabs into a single space', function() {
        expect(normalizeExpression('0\t0 \t *  *\t*')).toBe('0 0 * * *');
    });

    it('discards surrounding whitespace', function() {
        expect(normalizeExpression('\t * * * * *\r\n')).toBe('* * * * *');
    });

    it('keeps other whitespace between fields', function() {
        expect(normalizeExpression('*\n*\u00a0* * *')).toBe('*\n*\u00a0* * *');
    });
});
