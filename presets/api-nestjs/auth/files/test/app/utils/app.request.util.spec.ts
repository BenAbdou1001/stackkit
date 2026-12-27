import { parseBearer, parseCookies, safeEqual } from '@app/utils/app.request.util';

describe('request utils', () => {
    it('parses cookies, keeping the first value and surviving bad escapes', () => {
        expect(parseCookies('a=1; b=%20x; a=2; c=%')).toEqual({ a: '1', b: ' x', c: '%' });
        expect(parseCookies(undefined)).toEqual({});
    });

    it('reads a bearer token only from a well formed header', () => {
        expect(parseBearer('Bearer abc')).toBe('abc');
        expect(parseBearer('Basic abc')).toBeUndefined();
    });

    it('never matches empty or different strings', () => {
        expect(safeEqual('abc', 'abc')).toBe(true);
        expect(safeEqual('abc', 'abd')).toBe(false);
        expect(safeEqual('', '')).toBe(false);
        expect(safeEqual(undefined, undefined)).toBe(false);
    });
});
