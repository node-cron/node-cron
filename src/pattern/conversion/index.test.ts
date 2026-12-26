import conversion from './index';

describe('month-names-conversion', function() {
    it('shuld convert month names', function() {
        const expressions = conversion('* * * * January,February *');
        expect(expressions[4]).toEqual([1,2]);
    });

    it('shuld convert week day names', function() {
      const expressions = conversion('* * * * * Mon,Sun');
      expect(expressions[5]).toEqual([1,0]);
    });
});

describe('weekday 7-to-0 normalization', function() {
    it('should convert standalone 7 to 0', function() {
        const expressions = conversion('* * * * * 7');
        expect(expressions[5]).toEqual([0]);
    });

    it('should convert 7 in a list to 0', function() {
        const expressions = conversion('* * * * * 1,7');
        expect(expressions[5]).toEqual([1,0]);
    });

    it('should deduplicate when both 0 and 7 are present', function() {
        const expressions = conversion('* * * * * 0,7');
        expect(expressions[5]).toEqual([0]);
    });

    it('should expand range 5-7 to Fri,Sat,Sun', function() {
        const expressions = conversion('* * * * * 5-7');
        expect(expressions[5]).toEqual([5,6,0]);
    });

    it('should expand range 1-7 to all days', function() {
        const expressions = conversion('* * * * * 1-7');
        expect(expressions[5]).toEqual([1,2,3,4,5,6,0]);
    });

    it('should expand range 6-7 to Sat,Sun', function() {
        const expressions = conversion('* * * * * 6-7');
        expect(expressions[5]).toEqual([6,0]);
    });

    it('should expand range 0-7 to all days', function() {
        const expressions = conversion('* * * * * 0-7');
        expect(expressions[5]).toEqual([0,1,2,3,4,5,6]);
    });
});

describe('nicknames', function() {
    it('should convert @yearly', function() {
        const expressions = conversion('@yearly');
        expect(expressions[0]).toEqual([0]);
        expect(expressions[1]).toEqual([0]);
        expect(expressions[2]).toEqual([0]);
        expect(expressions[4]).toEqual([1]);
    });

    it('should convert @daily', function() {
        const expressions = conversion('@daily');
        expect(expressions[0]).toEqual([0]);
        expect(expressions[1]).toEqual([0]);
        expect(expressions[2]).toEqual([0]);
    });

    it('should convert @hourly', function() {
        const expressions = conversion('@hourly');
        expect(expressions[0]).toEqual([0]);
        expect(expressions[1]).toEqual([0]);
    });

    it('should not expand an out-of-bounds range built from an asterisk followed by digits', function() {
        // Only whole wildcard tokens are expanded, so `*0` is left for validation
        // to reject instead of becoming `0-590`.
        expect(conversion('*0 * * * *')[1]).toEqual(['*0']);
    });
});
