import validate from './pattern-validation';

describe('pattern-validation', function() {
    describe('validate day of month', function() {
        it('should fail with invalid day of month', function() {
            expect(() => {
                validate('* * 32 * *');
            }).toThrow('32 is a invalid expression for day of month');
        });

        it('should not fail with valid day of month', function() {
            expect(() => {
                validate('0 * * 15 * *');
            }).not.toThrow();
        });

        it('should not fail with * for day of month', function() {
            expect(() => {
                validate('* * * * * *');
            }).not.toThrow();
        });

        it('should not fail with */2 for day of month', function() {
            expect(() => {
                validate('* * */2 * *');
            }).not.toThrow();
        });

        it('should not fail with L (last day of month)', function() {
            expect(() => {
                validate('0 0 12 L * *');
            }).not.toThrow();
        });

        it('should not fail with lowercase l', function() {
            expect(() => {
                validate('0 0 12 l * *');
            }).not.toThrow();
        });

        it('should not fail with L combined with explicit days', function() {
            expect(() => {
                validate('0 0 12 15,L * *');
            }).not.toThrow();
        });

        it('should fail with L outside the day-of-month field', function() {
            expect(() => {
                validate('0 L * * * *');
            }).toThrow('L is a invalid expression for minute');
        });

        it('should not fail with nW (nearest weekday)', function() {
            expect(() => {
                validate('0 0 12 15W * *');
            }).not.toThrow();
            expect(() => {
                validate('0 0 12 1W * *');
            }).not.toThrow();
        });

        it('should not fail with LW (last weekday of month)', function() {
            expect(() => {
                validate('0 0 12 LW * *');
            }).not.toThrow();
        });

        it('should not fail with lowercase nW / lw', function() {
            expect(() => {
                validate('0 0 12 15w * *');
            }).not.toThrow();
            expect(() => {
                validate('0 0 12 lw * *');
            }).not.toThrow();
        });

        it('should not fail with a list of W tokens', function() {
            expect(() => {
                validate('0 0 12 1W,LW * *');
            }).not.toThrow();
        });

        it('should not fail with mixed W and non-W tokens in a list', function() {
            expect(() => {
                validate('0 0 12 1,15W * *');
            }).not.toThrow();
        });

        it('should fail with W in a range', function() {
            expect(() => {
                validate('0 0 12 1-15W * *');
            }).toThrow('1-15W is a invalid expression for day of month');
        });

        it('should fail with W combined with a step', function() {
            expect(() => {
                validate('0 0 12 15W/2 * *');
            }).toThrow('15W/2 is a invalid expression for day of month');
        });

        it('should fail with an out-of-range nW (0W / 32W)', function() {
            expect(() => {
                validate('0 0 12 0W * *');
            }).toThrow('0W is a invalid expression for day of month');
            expect(() => {
                validate('0 0 12 32W * *');
            }).toThrow('32W is a invalid expression for day of month');
        });

        it('should fail with a malformed W token (bare W / WL / 15WW)', function() {
            expect(() => {
                validate('0 0 12 W * *');
            }).toThrow('W is a invalid expression for day of month');
            expect(() => {
                validate('0 0 12 WL * *');
            }).toThrow('WL is a invalid expression for day of month');
            expect(() => {
                validate('0 0 12 15WW * *');
            }).toThrow('15WW is a invalid expression for day of month');
        });

        it('should fail with W outside the day-of-month field', function() {
            expect(() => {
                validate('0 0 12 * * 5W');
            }).toThrow('5W is a invalid expression for week day');
        });

        it('should not fail with L-n (offset from the last day)', function() {
            expect(() => {
                validate('0 0 12 L-3 * *');
            }).not.toThrow();
            expect(() => {
                validate('0 0 12 L-30 * *');
            }).not.toThrow();
            expect(() => {
                validate('0 0 12 l-1 * *');
            }).not.toThrow();
        });

        it('should not fail with L-n combined with explicit days', function() {
            expect(() => {
                validate('0 0 12 1,L-3 * *');
            }).not.toThrow();
        });

        it('should fail with an out-of-range L-n (L-0 / L-31 / L-40)', function() {
            expect(() => {
                validate('0 0 12 L-0 * *');
            }).toThrow('L-0 is a invalid expression for day of month');
            expect(() => {
                validate('0 0 12 L-31 * *');
            }).toThrow('L-31 is a invalid expression for day of month');
            expect(() => {
                validate('0 0 12 L-40 * *');
            }).toThrow('L-40 is a invalid expression for day of month');
        });

        it('should fail with L-n outside the day-of-month field', function() {
            expect(() => {
                validate('0 0 12 * * L-3');
            }).toThrow('L-3 is a invalid expression for week day');
        });
    });

    describe('validate impossible day-of-month/month combinations', function() {
        it('should fail when the day never occurs in the given month (Feb 30)', function() {
            expect(() => {
                validate('0 0 30 2 *');
            }).toThrow(/30 2 is an impossible day of month for the given month/);
        });

        it('should not fail with Feb 29 (occurs in leap years)', function() {
            expect(() => {
                validate('0 0 29 2 *');
            }).not.toThrow();
        });

        it('should not fail when at least one listed month has the day (Jan/Mar 31)', function() {
            expect(() => {
                validate('0 0 31 1,3 *');
            }).not.toThrow();
        });

        it('should fail when none of several months has the day (Apr/Jun 31)', function() {
            expect(() => {
                validate('0 0 31 4,6 *');
            }).toThrow(/31 4,6 is an impossible day of month for the given month/);
        });

        it.each([
            '30W 2', '31W 2', '31W 4', '31W 4,6',
            'L-29 2', 'L-30 2', 'L-30 4', 'L-30 4,6',
            '31,31W 4', '30W,L-29 2',
        ])('should fail when a W or L-n token never resolves to a day (%s)', function(fields) {
            expect(() => {
                validate(`0 0 ${fields} *`);
            }).toThrow(`${fields} is an impossible day of month for the given month`);
        });

        it.each([
            'L 2', 'LW 2', '29W 2', 'L-28 2',
            '30W 4', 'L-29 4', '31W 1', 'L-30 1',
            '31W 4,5', 'L-30 2,3', '31W,L 4', '15,31W 4',
        ])('should not fail when a W or L-n token resolves to a day in some year (%s)', function(fields) {
            expect(() => {
                validate(`0 0 ${fields} *`);
            }).not.toThrow();
        });

        it('should not check the combination when day-of-month or month is a wildcard', function() {
            expect(() => {
                validate('0 0 30 * *');
            }).not.toThrow();
            expect(() => {
                validate('0 0 * 2 *');
            }).not.toThrow();
        });
    });

    describe('validate ? (no-specific-value alias)', function() {
        it('should accept ? in the day-of-month field', function() {
            expect(() => {
                validate('0 0 12 ? * 1');
            }).not.toThrow();
        });

        it('should accept ? in the day-of-week field', function() {
            expect(() => {
                validate('0 0 12 15 * ?');
            }).not.toThrow();
        });

        it('should accept ? in both day fields', function() {
            expect(() => {
                validate('0 0 12 ? * ?');
            }).not.toThrow();
        });

        it('should fail with ? combined in a list', function() {
            expect(() => {
                validate('0 0 12 1,? * *');
            }).toThrow('1,? is a invalid expression for day of month');
        });

        it('should fail with ? outside the day fields', function() {
            expect(() => {
                validate('0 ? * * * *');
            }).toThrow('? is a invalid expression for minute');
            expect(() => {
                validate('0 0 12 * ? *');
            }).toThrow('? is a invalid expression for month');
        });
    });

    describe('validate week day', function() {
        it('should not fail with <weekday>L (last weekday of month)', function() {
            expect(() => {
                validate('0 0 12 * * 5L');
            }).not.toThrow();
        });

        it('should not fail with 0L / 7L (last Sunday)', function() {
            expect(() => {
                validate('0 0 12 * * 0L');
            }).not.toThrow();
            expect(() => {
                validate('0 0 12 * * 7L');
            }).not.toThrow();
        });

        it('should not fail with a lowercase weekday L', function() {
            expect(() => {
                validate('0 0 12 * * 5l');
            }).not.toThrow();
        });

        it('should not fail with <weekday>L combined with explicit weekdays', function() {
            expect(() => {
                validate('0 0 12 * * 5L,1');
            }).not.toThrow();
        });

        it('should fail with an out-of-range weekday L (8L)', function() {
            expect(() => {
                validate('0 0 12 * * 8L');
            }).toThrow('8L is a invalid expression for week day');
        });

        it('should fail with a reversed token (L5)', function() {
            expect(() => {
                validate('0 0 12 * * L5');
            }).toThrow('L5 is a invalid expression for week day');
        });

        it('should fail with a bare L in the week-day field', function() {
            expect(() => {
                validate('0 0 12 * * L');
            }).toThrow('L is a invalid expression for week day');
        });
    });
});
