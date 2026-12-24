import validate, { validateDetailed } from './pattern-validation';

describe('pattern-validation', function() {
    it('should succeed with a valid expression', function() {
        expect(() => {
            validate('59 * * * *');
        }).not.toThrow();
    });

    it('should fail with an invalid expression', function() {
        expect(() => {
            validate('60 * * * *');
        }).toThrow('60 is a invalid expression for minute');
    });

    it('should fail with invalid separator character', function() {
        expect(() => {
            validate('1;2;3 * * * *');
        }).toThrow('pattern includes illegal characters!');
    });

    it('should not fail with valid separator character', function() {
        expect(() => {
            validate('1,2,3 * * * *');
        }).not.toThrow();
    });

    it('should fail without a string', function() {
        expect(() => {
            validate(50);
        }).toThrow('pattern must be a string!');
    });

    describe('rejects malformed tokens instead of silently truncating', function() {
        // Previously these slipped through because the parser fell back to a
        // lenient parseInt (`15abc` -> 15, `0x1f` -> 31) or because range
        // expansion mangled multi-dash forms (`1-2-3` -> 1,2,3).
        const garbage = [
            '15abc', '0x1f', '1e2', '15/x', '5/2', '1-', '15--3',
            '1-2-3', '1-2-3-4', '15-L', '1-L', '15L-3', '1-5/0',
        ];

        garbage.forEach((token) => {
            it(`rejects "${token}" in the day-of-month field`, function() {
                expect(() => {
                    validate(`0 0 0 ${token} * *`);
                }).toThrow(/invalid expression|illegal characters/);
            });
        });

        it('rejects garbage in a non-day field too', function() {
            expect(() => {
                validate('0 5min * * * *');
            }).toThrow('5min is a invalid expression for minute');
        });

        it('still accepts the valid forms it resembles', function() {
            ['0 0 0 1-5 * *', '0 0 0 */2 * *', '0 0 0 5-3 * *', '0 0 0 1,15,L * *', '0 0 0 1-10/2 * *']
                .forEach((expr) => expect(() => validate(expr), expr).not.toThrow());
        });
    });

    describe('agreement with validateDetailed', function() {
        it('rejects a 7-field expression, same as validateDetailed', function() {
            expect(() => validate('* * * * * * *')).toThrow(/5 or 6 fields/);
            expect(validateDetailed('* * * * * * *').valid).toBe(false);
        });

        it('rejects a 3-field expression, same as validateDetailed', function() {
            expect(() => validate('* * *')).toThrow(/5 or 6 fields/);
            expect(validateDetailed('* * *').valid).toBe(false);
        });

        it('normalizes double spaces before splitting, so field indexing matches validateDetailed', function() {
            expect(() => validate('60  9 * * *')).toThrow('60 is a invalid expression for minute');
        });
    });

    describe('nicknames', function() {
        const valid = ['@yearly', '@annually', '@monthly', '@weekly', '@daily', '@midnight', '@hourly'];

        valid.forEach((nickname) => {
            it(`accepts ${nickname}`, function() {
                expect(() => validate(nickname)).not.toThrow();
            });
        });

        it('is case-insensitive', function() {
            expect(() => validate('@Daily')).not.toThrow();
            expect(() => validate('@YEARLY')).not.toThrow();
        });

        it('rejects unknown nicknames', function() {
            expect(() => validate('@every_second')).toThrow();
        });
    });

    describe('out-of-bounds ranges', function() {
        it('reports the original range', function() {
            expect(() => validate('0-1000 * * * *')).toThrow('0-1000 is a invalid expression for minute');
            expect(validateDetailed('* * 1-1000 * *').errors).toEqual([
                { field: 'dayOfMonth', value: '1-1000', message: '1-1000 is a invalid expression for day of month' },
            ]);
        });

        it('rejects an out-of-bounds end even when the step skips it', function() {
            expect(() => validate('0-60/7 * * * *')).toThrow('0-60/7 is a invalid expression for minute');
        });

        it.each(['0-7', '1-7', '5-7'])('accepts weekday range %s', function(range) {
            expect(() => validate(`* * * * ${range}`)).not.toThrow();
        });
    });
});

// Names must be complete tokens rather than arbitrary substrings.
describe('complete symbolic names', () => {
    it.each(['JanFeb', '1Jan', 'Jan1', 'MonTue', 'SunSun', '1Mon', 'Mon1'])(
        'rejects concatenated name %s', (token) => {
            const expression = /Jan|Feb/.test(token) ? `0 0 1 ${token} *` : `0 0 * * ${token}`;
            expect(() => validate(expression)).toThrow();
            expect(validateDetailed(expression).valid).toBe(false);
        }
    );
    it.each(['0 0 1 Jan,Feb *', '0 0 1 Jan-Mar *', '0 0 * * Mon-Fri', '0 0 * * Mon#2', '0 0 * * FriL'])(
        'keeps supported names in %s', (expression) => {
            expect(() => validate(expression)).not.toThrow();
            expect(validateDetailed(expression).valid).toBe(true);
        }
    );
});
